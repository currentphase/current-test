import express, { type Express, type Response } from "express";
import type { OAuthClientInformationFull as Client } from "@modelcontextprotocol/sdk/shared/auth.js";
import type { OAuthServerProvider, AuthorizationParams } from "@modelcontextprotocol/sdk/server/auth/provider.js";
import type { OAuthRegisteredClientsStore } from "@modelcontextprotocol/sdk/server/auth/clients.js";
import { InvalidClientMetadataError, InvalidGrantError, InvalidRequestError, InvalidScopeError, InvalidTargetError, InvalidTokenError } from "@modelcontextprotocol/sdk/server/auth/errors.js";
import { mcpAuthRouter } from "@modelcontextprotocol/sdk/server/auth/router.js";
import { consent } from "./consent.js";
import { GrantStore, secret } from "./store.js";
import { localIdentity } from "./owner.js";

const permissions = ["mcp:read", "mcp:write", "mcp:publish"];
const scopesSupported = [...permissions, "offline_access"];
const month = 30 * 86400;

interface Grant {
  clientId: string;
  scopes: string[];
  family: string;
  expiresAt: number;
}
interface RequestGrant extends Grant {
  redirect: string;
  challenge: string;
  state?: string;
}

function allowedCallback(uri: string) {
  return /^https:\/\/chatgpt\.com\/(?:connector_platform_oauth_redirect|connector\/oauth\/[A-Za-z0-9_-]+)$/.test(uri)
    || uri === "https://claude.ai/api/mcp/auth_callback"
    || /^http:\/\/(?:localhost|127\.0\.0\.1):\d{1,5}\/callback$/.test(uri);
}

export class OwnerOAuth implements OAuthServerProvider, OAuthRegisteredClientsStore {
  readonly identity = localIdentity();
  readonly resource = this.identity.resource;
  readonly issuer = new URL("/", this.resource).href;
  private readonly store = new GrantStore(this.identity);
  get clientsStore() { return this; }

  mount(app: Express) {
    app.set("trust proxy", 1);
    app.use(mcpAuthRouter({
      provider: this, issuerUrl: new URL(this.issuer), resourceServerUrl: new URL(this.resource),
      scopesSupported, resourceName: "Current Phase Community Edition",
      clientRegistrationOptions: { clientSecretExpirySeconds: 0 },
    }));
    app.post("/approve", express.urlencoded({ extended: false, limit: "2kb" }), (req, res) => {
      res.set({ "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
      const { request, code } = req.body ?? {};
      if (req.headers.origin !== new URL(this.resource).origin || typeof request !== "string" || typeof code !== "string") {
        res.sendStatus(403);
        return;
      }
      const redirect = this.store.transaction(() => {
        const grant = this.store.lookup<RequestGrant>("request", request);
        if (!grant || !this.store.lookup("pair", code.trim(), true)) return;
        this.store.lookup("request", request, true);
        const value = secret();
        this.store.save("code", value, grant, 60);
        const url = new URL(grant.redirect);
        url.searchParams.set("code", value);
        if (grant.state !== undefined) url.searchParams.set("state", grant.state);
        url.searchParams.set("iss", this.issuer);
        return url.href;
      });
      if (!redirect) {
        res.status(400).send("Invalid or expired code. Restart the connection and generate a new code on your VPS.");
        return;
      }
      res.redirect(303, redirect);
    });
  }

  getClient(id: string) { return this.store.lookup<Client>("client", id); }

  registerClient(input: Omit<Client, "client_id" | "client_id_issued_at">): Client {
    const client = input as Client;
    if (!client.client_id || !client.redirect_uris.length || client.redirect_uris.length > 8 ||
      !client.redirect_uris.every(allowedCallback) ||
      !["none", "client_secret_post"].includes(client.token_endpoint_auth_method ?? "client_secret_post")) {
      throw new InvalidClientMetadataError("Unsupported callback or client authentication method");
    }
    const registration = {
      client_id: client.client_id, client_id_issued_at: client.client_id_issued_at,
      client_secret: client.client_secret, client_secret_expires_at: client.client_secret_expires_at,
      token_endpoint_auth_method: client.token_endpoint_auth_method ?? "client_secret_post",
      redirect_uris: client.redirect_uris, grant_types: ["authorization_code", "refresh_token"], response_types: ["code"],
    };
    this.store.save("client", registration.client_id, registration, 365 * 86400);
    return registration;
  }

  private checkResource(resource?: URL) {
    if (resource && resource.href !== this.resource) throw new InvalidTargetError("Incorrect MCP resource");
  }

  async authorize(client: Client, params: AuthorizationParams, res: Response) {
    this.checkResource(params.resource);
    if (!allowedCallback(params.redirectUri) || !/^[\w-]{43}$/.test(params.codeChallenge)) {
      throw new InvalidRequestError("Invalid callback or PKCE challenge");
    }
    const scopes = params.scopes?.filter(Boolean) ?? [];
    if (!scopes.length) scopes.push(...permissions);
    if (scopes.some(scope => !scopesSupported.includes(scope)) || !scopes.some(scope => permissions.includes(scope))) {
      throw new InvalidScopeError("Select MCP permissions");
    }
    const request = secret();
    const grant: RequestGrant = {
      clientId: client.client_id, redirect: params.redirectUri, state: params.state,
      challenge: params.codeChallenge, scopes, family: secret(), expiresAt: Date.now() + month * 1000,
    };
    this.store.save("request", request, grant, 600);
    consent(res, request, params.redirectUri, scopes);
  }

  private code(client: Client, code: string, consume = false) {
    const grant = this.store.lookup<RequestGrant>("code", code, consume);
    if (!grant || grant.clientId !== client.client_id) throw new InvalidGrantError("Invalid or expired grant");
    return grant;
  }

  async challengeForAuthorizationCode(client: Client, code: string) {
    return this.code(client, code).challenge;
  }

  async exchangeAuthorizationCode(client: Client, code: string, _verifier?: string, redirect?: string, resource?: URL) {
    this.checkResource(resource);
    return this.store.transaction(() => {
      const grant = this.code(client, code, true);
      if (grant.redirect !== redirect) throw new InvalidGrantError("Invalid or expired grant");
      return this.issue(grant);
    });
  }

  private issue({ clientId, scopes, family, expiresAt }: Grant) {
    const remaining = Math.floor((expiresAt - Date.now()) / 1000);
    if (remaining <= 0) throw new InvalidGrantError("Invalid or expired grant");
    const access = secret();
    const refresh = secret();
    const ttl = Math.min(900, remaining);
    this.store.save("access", access, { clientId, scopes, family, expiresAt: Date.now() + ttl * 1000 }, ttl, family);
    this.store.save("refresh", refresh, { clientId, scopes, family, expiresAt }, remaining, family);
    return { access_token: access, token_type: "Bearer", refresh_token: refresh, expires_in: ttl, scope: scopes.join(" ") };
  }

  async exchangeRefreshToken(client: Client, token: string, scopes?: string[], resource?: URL) {
    this.checkResource(resource);
    const result = this.store.transaction(() => {
      const previous = this.store.lookup<Grant>("spent", token);
      if (previous?.clientId === client.client_id) {
        this.store.revoke(previous.family);
        return;
      }
      const grant = this.store.lookup<Grant>("refresh", token, true);
      if (!grant || grant.clientId !== client.client_id) throw new InvalidGrantError("Invalid or expired grant");
      if (scopes?.some(scope => !grant.scopes.includes(scope))) throw new InvalidScopeError("Invalid scope");
      this.store.save("spent", token, grant, month, grant.family);
      return this.issue({ ...grant, scopes: scopes ?? grant.scopes });
    });
    if (!result) throw new InvalidGrantError("Invalid or expired grant");
    return result;
  }

  async verifyAccessToken(token: string) {
    const grant = this.store.lookup<Grant>("access", token);
    if (!grant) throw new InvalidTokenError("Invalid access token");
    return { clientId: grant.clientId, scopes: grant.scopes, token, resource: new URL(this.resource),
      expiresAt: Math.floor(grant.expiresAt / 1000) };
  }

  async verify(token: string) {
    const info = await this.verifyAccessToken(token);
    return { owner: this.identity.owner, permissions: new Set(info.scopes) };
  }

  close() { this.store.close(); }
}
