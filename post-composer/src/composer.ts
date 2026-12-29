import type { AccountReader } from "@current-phase/account-manager";
import { capabilities, validateContent, type Platform, type PostContent } from "@current-phase/social-connectors";

export type { PostContent };

export interface DraftInput {
  readonly account_id: string;
  readonly content: PostContent;
  readonly idempotency_key: string;
}

export interface EditablePost {
  readonly id: string;
  readonly account_id: string;
  readonly content: PostContent;
  readonly revision: number;
  readonly status: string;
}

export interface DraftStore<T extends EditablePost> {
  get(owner: string, id: string): T;
  create(owner: string, input: DraftInput): T;
  edit(owner: string, id: string, revision: number, content: PostContent): T;
  deleteDraft(owner: string, id: string, revision: number): void;
}

export interface ComposerInput {
  readonly account_id?: string;
  readonly post_id?: string;
  readonly content?: { platform?: Platform; text: string; title?: string };
}

export class ComposerError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

function checkPlatform(actual: Platform, requested?: Platform) {
  if (requested && requested !== actual) {
    throw new ComposerError("PLATFORM_MISMATCH", "Choose an account for the selected platform");
  }
}

export class PostComposer<T extends EditablePost> {
  constructor(
    private readonly owner: string,
    private readonly accounts: AccountReader,
    private readonly drafts: DraftStore<T>,
  ) {}

  open(input: ComposerInput) {
    const accounts = this.accounts.listAccounts(this.owner);
    const post = input.post_id ? this.drafts.get(this.owner, input.post_id) : undefined;
    if (post && post.status !== "draft") {
      throw new ComposerError("POST_CONFLICT", "Only drafts can be edited");
    }
    if (post && input.account_id && input.account_id !== post.account_id) {
      throw new ComposerError("ACCOUNT_MISMATCH", "A saved draft keeps its original account");
    }
    const accountId = post?.account_id ?? input.account_id;
    const candidates = accounts.filter(item => !input.content?.platform || item.platform === input.content.platform);
    if (!accountId && !candidates.length && input.content?.platform) {
      throw new ComposerError("ACCOUNT_NOT_FOUND", "Connect an account for this platform first");
    }
    const active = post ? accounts.find(item => item.id === post.account_id)
      : accountId ? this.accounts.account(this.owner, accountId)
      : candidates.length === 1 ? candidates[0] : undefined;
    const account = active ?? (post ? {
      id: post.account_id, platform: post.content.platform, name: capabilities[post.content.platform].name,
    } : undefined);
    if (account) checkPlatform(account.platform, input.content?.platform);
    return {
      accounts: account && !active ? [...accounts, account] : accounts,
      account_id: account?.id ?? null,
      destination_available: !post || !!active,
      post_id: post?.id ?? null,
      expected_revision: post?.revision ?? null,
      text: input.content?.text ?? post?.content.text ?? "",
      saved_text: post?.content.text ?? null,
      title: input.content?.title ?? post?.content.title ?? "",
      saved_title: post?.content.title ?? "",
    };
  }

  create(input: DraftInput) {
    const account = this.accounts.account(this.owner, input.account_id);
    checkPlatform(account.platform, input.content.platform);
    return this.drafts.create(this.owner, { ...input, content: validateContent(input.content) });
  }

  edit(id: string, revision: number, content: PostContent) {
    const post = this.drafts.get(this.owner, id);
    checkPlatform(post.content.platform, content.platform);
    return this.drafts.edit(this.owner, id, revision, validateContent(content));
  }

  delete(id: string, revision: number) {
    this.drafts.deleteDraft(this.owner, id, revision);
    return { deleted: true, post_id: id };
  }
}
