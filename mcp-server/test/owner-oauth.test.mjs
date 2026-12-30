import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { openRuntime } from "../dist/runtime.js";

test("owner OAuth from DCR to MCP, restart, rotating refresh and revocation", {timeout:30000}, async t => {
  const dir = mkdtempSync(join(tmpdir(),"cp-oauth-"));
  const probe = createServer().listen(0,"127.0.0.1");
  await once(probe, "listening");
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  const env = { CP_CONTAINER:"1", CP_DOMAIN:"mcp.test", CP_AUTH_MODE:"builtin", CP_DATA_DIR:dir, CP_PORT:String(port) };
  const origin = "https://mcp.test";
  const resource = origin + "/mcp";
  const base = "http://127.0.0.1:" + port;
  const legacy = JSON.stringify(["https://previous.test","example"]);
  writeFileSync(join(dir,"owner.json"),legacy);
  const runtime = openRuntime(dir);
  runtime.accounts.saveAccount(legacy,"bluesky",{ name:"owner.test", remoteId:"did:plc:owner", credential:"fixture" });
  runtime.accounts.saveAccount("other","bluesky",{ name:"other.test", remoteId:"did:plc:other", credential:"fixture" });
  runtime.close();
  const cli = (...args) => execFileSync(process.execPath,args,{env,encoding:"utf8"});
  assert.deepEqual(JSON.parse(cli("dist/accounts.js","list")).map(a=>a.name),["owner.test"]);
  let child;
  async function stop() {
    if (child?.exitCode === null && child.signalCode === null) {
      const exited = once(child,"exit");
      child.kill();
      await exited;
    }
  }
  t.after(async()=>{ await stop(); rmSync(dir,{recursive:true,force:true}); });
  async function start() {
    child=spawn(process.execPath,["dist/http.js"],{env,stdio:["ignore","pipe","inherit"]});
    await Promise.race([once(child.stdout,"data"),once(child,"exit").then(()=>{throw Error("startup failed")})]);
  }
  await start();
  const get = path=>fetch(base+path,{redirect:"manual"});
  const form = (path,params,from=origin)=>fetch(base+path,{method:"POST",headers:{origin:from},body:new URLSearchParams(params),redirect:"manual"});
  const meta = await (await get("/.well-known/oauth-protected-resource/mcp")).json();
  assert.equal(meta.resource,resource);
  const as = await (await get("/.well-known/oauth-authorization-server")).json();
  assert.equal(meta.authorization_servers[0],as.issuer);
  assert.equal(as.registration_endpoint,origin+"/register");
  const register = uri => fetch(base+"/register",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({redirect_uris:[uri],token_endpoint_auth_method:"none"})});
  const redirect_uri="https://chatgpt.com/connector/oauth/test_123";
  assert.equal((await register("https://unrelated.test/callback")).status,400);
  const {client_id}=await (await register(redirect_uri)).json();
  assert.ok(client_id);
  const code_verifier=randomBytes(32).toString("base64url");
  const code_challenge=createHash("sha256").update(code_verifier).digest("base64url");
  const params={client_id,redirect_uri,resource,response_type:"code",code_challenge,code_challenge_method:"S256",state:"abc",scope:"mcp:read"};
  const authorize=async values=>get("/authorize?"+new URLSearchParams({...params,...values}));
  assert.equal((await authorize({redirect_uri:"https://other.test"})).status,400);
  assert.match((await authorize({resource:"https://other.test/mcp"})).headers.get("location"),/error=invalid_target/);
  const page=await authorize({});
  assert.equal(page.headers.get("referrer-policy"), "same-origin");
  const request=(await page.text()).match(/name="request" value="([^"]+)"/)?.[1];
  assert.ok(request);
  const pair=cli("dist/pair.js").trim().split("\n").at(-1);
  assert.equal((await form("/approve",{request,code:pair},"https://other.test")).status,403);
  assert.equal((await form("/approve",{request,code:"invalid"})).status,400);
  const approval=await form("/approve",{request,code:pair});
  assert.equal(approval.status,303);
  const returned=new URL(approval.headers.get("location"));
  assert.equal(returned.searchParams.get("state"),"abc");
  assert.equal((await form("/approve",{request,code:pair})).status,400);
  const exchange={grant_type:"authorization_code",code:returned.searchParams.get("code"),client_id,redirect_uri,code_verifier,resource};
  assert.equal((await form("/token",{...exchange,code_verifier:"x".repeat(43)})).status,400);
  const tokens=await (await form("/token",exchange)).json();
  assert.ok(tokens.access_token && tokens.refresh_token);
  assert.equal((await form("/token",exchange)).status,400);
  const rpc=(token,method,params={})=>fetch(base+"/mcp",{method:"POST",headers:{authorization:"Bearer "+token,
    "Content-Type":"application/json",accept:"application/json, text/event-stream"},
    body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})});
  const tools=await (await rpc(tokens.access_token,"tools/list")).json();
  assert.ok(tools.result.tools.some(x=>x.name==="open_post_composer"));
  await stop();
  await start();
  const accounts=await (await rpc(tokens.access_token,"tools/call",{name:"list_accounts",arguments:{}})).json();
  assert.deepEqual(accounts.result.structuredContent.accounts.map(a=>a.name),["owner.test"]);
  const refresh={grant_type:"refresh_token",client_id,refresh_token:tokens.refresh_token,resource};
  assert.equal((await form("/token",{...refresh,scope:"mcp:publish"})).status,400);
  const next=await (await form("/token",refresh)).json();
  assert.ok(next.access_token && next.refresh_token !== tokens.refresh_token);
  assert.equal((await form("/token",refresh)).status,400);
  assert.equal((await rpc(next.access_token,"tools/list")).status,401);
  cli("dist/pair.js","revoke-all");
});
