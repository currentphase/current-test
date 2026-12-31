import { requirePermission } from "./model.js";
import { PostStoreError } from "@current-phase/self-hosted-backend";
import { capabilities, platforms, type Platform, type PostContent } from "@current-phase/social-connectors";
import type { DraftInput, Post, PostFilter, Principal } from "./model.js";
import { PostComposer, type ComposerInput } from "@current-phase/post-composer";
import { PublishingCalendar, type CalendarQuery } from "@current-phase/publishing-calendar";
import { PostLibrary, type LibraryQuery } from "@current-phase/post-library";
import { TechnicalQualityCheck } from "@current-phase/quality-check";
import { DeliveryReport, type DeliveryQuery } from "@current-phase/delivery-report";
import { PublicationScheduler } from "@current-phase/publishing-engine";
import type { AccountReader } from "@current-phase/account-manager";
import type { PostStore } from "./ports.js";

export class PublishingService {
  private readonly composer: PostComposer<Post>;
  private readonly calendar: PublishingCalendar<Post>;
  private readonly library: PostLibrary<Platform, Post>;
  private readonly quality = new TechnicalQualityCheck();
  private readonly delivery: DeliveryReport<Post>;
  private readonly scheduler: PublicationScheduler<Post>;

  constructor(
    private readonly principal: Principal,
    private readonly accounts: AccountReader,
    private readonly posts: PostStore,
  ) {
    this.composer = new PostComposer(principal.owner, accounts, posts);
    this.scheduler = new PublicationScheduler(posts, (owner, id) => accounts.account(owner, id));
    this.calendar = new PublishingCalendar(
      filter => posts.list(principal.owner, filter),
      () => accounts.listAccounts(principal.owner),
    );
    this.library = new PostLibrary(
      filter => posts.list(principal.owner, filter),
      () => posts.libraryAccounts(principal.owner),
    );
    this.delivery = new DeliveryReport(
      filter => posts.list(principal.owner, { ...filter, delivery_only: true }),
      id => posts.get(principal.owner, id),
      () => posts.libraryAccounts(principal.owner),
    );
  }

  openCalendar(query: CalendarQuery) {
    requirePermission(this.principal, "mcp:read");
    return this.calendar.read(query);
  }

  openDelivery(query: DeliveryQuery & { post_id?: string }) {
    requirePermission(this.principal, "mcp:read");
    return this.delivery.read(query);
  }

  validatePublications(input: { post_ids?: string[]; content?: PostContent; account_id?: string; publish_at?: string }) {
    requirePermission(this.principal, "mcp:read");
    const accounts = new Map(this.accounts.listAccounts(this.principal.owner).map(item => [item.id, item]));
    const now = new Date();
    if (input.content) {
      return { reports: [this.quality.check({
        content: input.content, account: accounts.get(input.account_id ?? ""), publish_at: input.publish_at,
      }, now)] };
    }

    return { reports: [...new Set(input.post_ids)].map(id => {
      let post: Post;
      try {
        post = this.posts.get(this.principal.owner, id);
      } catch (error) {
        if (error instanceof PostStoreError && error.code === "POST_NOT_FOUND") return this.quality.unavailable(id);
        throw error;
      }
      return this.quality.check({
        content: post.content, account: accounts.get(post.account_id), post_id: post.id, status: post.status,
        publish_at: post.scheduled_at ?? undefined,
      }, now);
    }) };
  }

  openLibrary(query: LibraryQuery<Platform>) {
    requirePermission(this.principal, "mcp:read");
    return {
      ...this.library.read(query),
      platforms: platforms.map(id => ({ id, name: capabilities[id].name })),
    };
  }

  openComposer(input: ComposerInput) {
    requirePermission(this.principal, "mcp:read");
    const canSave = this.principal.permissions.has("mcp:write");
    const composer = this.composer.open(input);
    return {
      ...composer,
      can_save: canSave,
      can_publish: canSave && composer.destination_available && this.principal.permissions.has("mcp:publish"),
    };
  }

  workspacePermissions() {
    const can_save = this.principal.permissions.has("mcp:write");
    return { can_save, can_publish: can_save && this.principal.permissions.has("mcp:publish") };
  }

  listAccounts() {
    requirePermission(this.principal, "mcp:read");
    return this.accounts.listAccounts(this.principal.owner);
  }

  getPost(id: string) {
    requirePermission(this.principal, "mcp:read");
    return this.posts.get(this.principal.owner, id);
  }

  listPosts(filter: PostFilter) {
    requirePermission(this.principal, "mcp:read");
    return this.posts.list(this.principal.owner, filter);
  }

  createDraft(input: DraftInput) {
    requirePermission(this.principal, "mcp:write");
    return this.composer.create(input);
  }

  editDraft(id: string, revision: number, content: DraftInput["content"]) {
    requirePermission(this.principal, "mcp:write");
    return this.composer.edit(id, revision, content);
  }

  deleteDraft(id: string, revision: number) {
    requirePermission(this.principal, "mcp:write");
    return this.composer.delete(id, revision);
  }

  publish(id: string, revision: number, publishAt?: string) {
    requirePermission(this.principal, "mcp:publish");
    return this.scheduler.submit(this.principal.owner, id, revision, publishAt);
  }

  cancel(id: string, revision: number) {
    requirePermission(this.principal, "mcp:write");
    return this.scheduler.cancel(this.principal.owner, id, revision);
  }
}
