import { capabilities, type Platform, type SocialConnector } from "@current-phase/social-connectors";
import { AccountError, type AccountStore } from "./contracts.js";

export class AccountManager {
  constructor(
    private readonly store: AccountStore,
    private readonly connectors: ReadonlyMap<Platform, Pick<SocialConnector, "connect">>,
  ) {}

  list(owner: string) {
    return this.store.listAccounts(owner);
  }

  async connect(owner: string, platform: Platform, target: string, credential: string) {
    const destination = await this.resolve(platform, target, credential);
    return this.store.saveAccount(owner, platform, destination);
  }

  async reconnect(owner: string, id: string, target: string, credential: string) {
    const account = this.store.account(owner, id);
    const destination = await this.resolve(account.platform, target, credential);
    return this.store.replaceCredentials(owner, id, destination);
  }

  disconnect(owner: string, id: string) {
    this.store.removeAccount(owner, id);
  }

  private async resolve(platform: Platform, target: string, credential: string) {
    const connector = this.connectors.get(platform);
    if (!connector) throw new AccountError("UNSUPPORTED_PLATFORM", "Unknown platform");
    const expected = capabilities[platform].target;
    if (Boolean(expected) !== Boolean(target.trim())) {
      throw new AccountError("INVALID_TARGET", expected ? `Provide ${expected}` : "This connection only needs a credential");
    }
    if (!credential.trim()) throw new AccountError("EMPTY_CREDENTIAL", "Enter a credential");
    return connector.connect(target.trim(), credential);
  }
}
