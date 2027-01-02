import { Editors } from "./core/editors.js";
import { instructions, commandMetadata, type Command } from "./widget-commands.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { DeliveryError, capabilities, platforms, validateContent } from "@current-phase/social-connectors";
import { ComposerError, composerResource } from "@current-phase/post-composer";
import { CalendarError, calendarResource } from "@current-phase/publishing-calendar";
import { libraryResource, postStatuses } from "@current-phase/post-library";
import { MediaError, mediaResource, mediaTypes, type MediaLibrary, type MediaQuery } from "@current-phase/media-library";
import { qualityResource } from "@current-phase/quality-check";
import { deliveryResource, deliveryStatuses } from "@current-phase/delivery-report";
import { SchedulingError } from "@current-phase/publishing-engine";
import { PostStoreError } from "@current-phase/self-hosted-backend";
import { AccountError } from "@current-phase/account-manager";
import { RequestError } from "./core/model.js";
import type { PublishingService } from "./core/publishing.js";

const content = z.strictObject({
  platform: z.enum(platforms),
  text: z.string().max(40_000),
  title: z.string().max(256).optional(),
});
const postId = z.object({ post_id: z.uuid() });
const revision = postId.extend({ expected_revision: z.int().positive() });
const confirmed = revision.extend({ confirm_publish: z.literal(true) });
const date = z.iso.datetime({ offset: true });
const proposal = z.strictObject({ day: z.iso.date().optional(), publish_at: date.optional() })
  .refine(value => !(value.day && value.publish_at), "Choose either day or publish_at");
const appOnly = (name: Command) => ({
  ...commandMetadata(name), ui: { visibility: ["app"] }, "openai/visibility": "private",
});
const cursor = z.uuid().optional().describe("Last post ID from the previous page");
const page = {
  account_id: z.uuid().optional(),
  limit: z.int().min(1).max(100).default(25),
};

function result(action: (metadata: Record<string, unknown>) => Record<string, unknown>): CallToolResult {
  try {
    const metadata: Record<string, unknown> = {};
    const data = action(metadata);
    return {
      content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data,
      ...(Object.keys(metadata).length ? { _meta: metadata } : {}),
    };
  } catch (error) {
    const message = error instanceof RequestError || error instanceof AccountError ||
      error instanceof ComposerError || error instanceof DeliveryError || error instanceof CalendarError ||
      error instanceof MediaError || error instanceof SchedulingError || error instanceof PostStoreError
      ? `${error.code}: ${error.message}`
      : "INTERNAL_ERROR: The operation could not be completed";
    return { isError: true, content: [{ type: "text", text: message }] };
  }
}

export function createServer(service: PublishingService, media: { list(query: MediaQuery): ReturnType<MediaLibrary["list"]> }, editors = new Editors().forOwner("local")) {
  const server = new McpServer({ name: "current-phase-community", version: "0.1.0" }, { instructions });

  server.registerResource("quality-check", qualityResource.uri, {
    title: "Current Phase Quality Check",
    mimeType: qualityResource.mimeType,
  }, () => ({
    contents: [{
      ...qualityResource,
      _meta: { ui: { prefersBorder: false, csp: { connectDomains: [], resourceDomains: [] } } },
    }],
  }));
  server.registerTool("validate_publications", {
    title: "Quality Check",
    description: "Run technical checks without saving or publishing. Use composer_id for the current editor. Provide unsaved content with a destination or up to 20 saved post IDs.",
    inputSchema: z.strictObject({
      composer_id: z.uuid().optional(),
      post_ids: z.array(z.uuid()).min(1).max(20).optional(),
      content: z.strictObject({ platform: z.enum(platforms), text: z.string().max(100_000), title: z.string().max(4096).optional() }).optional(),
      account_id: z.uuid().optional(),
      publish_at: date.optional(),
    }).refine(input => input.composer_id ? !input.content && !input.post_ids && !input.account_id : input.content ? !input.post_ids : !!input.post_ids && !input.account_id && !input.publish_at,
      "Provide either unsaved content or saved post IDs"),
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: commandMetadata("validate_publications", qualityResource.uri),
  }, input => result(metadata => {
    const report = (query: Parameters<typeof service.validatePublications>[0]) => {
      const { reports } = service.validatePublications(query);
      metadata.previews = reports.map(item => item.preview);
      metadata.query = input;
      return { reports: reports.map(({ preview, ...summary }) => summary) };
    };
    if (!input.composer_id) return report(input);
    const editor = editors.read(input.composer_id);
    const current = service.openComposer(editor.input);
    const account = current.accounts.find(a => a.id === current.account_id);
    if (!account || current.expected_revision !== editor.revision) throw new RequestError("INVALID_INPUT", "Reopen the post and select an account");
    return report({
      content: { platform: account.platform, text: current.text, title: current.title || undefined },
      account_id: account.id, publish_at: input.publish_at,
    });
  }));

  server.registerResource("media-library", mediaResource.uri, {
    title: "Current Phase Media Library",
    mimeType: mediaResource.mimeType,
  }, () => ({
    contents: [{
      ...mediaResource,
      _meta: { ui: { prefersBorder: false, csp: { connectDomains: [], resourceDomains: [] } } },
    }],
  }));
  server.registerTool("open_media_library", {
    title: "Media library",
    description: "Browse imported images by file name and format. The interface shows thumbnails and image metadata.",
    inputSchema: z.strictObject({
      search: z.string().trim().max(160).optional(),
      mime_type: z.enum(mediaTypes).optional(),
      before: cursor, limit: z.int().min(1).max(12).default(8),
    }),
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: commandMetadata("open_media_library", mediaResource.uri),
  }, input => result(metadata => {
    const { thumbnails, ...page } = media.list({ ...input, thumbnails: true });
    metadata.thumbnails = thumbnails;
    return page;
  }));

  server.registerResource("post-composer", composerResource.uri, {
    title: "Current Phase Post Composer",
    mimeType: composerResource.mimeType,
  }, () => ({
    contents: [{
      ...composerResource,
      _meta: {
        ui: { prefersBorder: false, availableDisplayModes: ["inline", "fullscreen"], csp: { connectDomains: [], resourceDomains: [] } },
        "openai/ui": { availableDisplayModes: ["inline", "fullscreen"] },
      },
    }],
  }));
  server.registerTool("open_post_composer", {
    title: "Current Phase post composer",
    description: "Open the interactive composer with a native preview when asked to draft, compare or preview a post. For scheduling an open post always pass composer_id and schedule to show the calendar, even with an exact time. No save or publication until confirmation. Use text_only to read a saved post instead.",
    inputSchema: z.strictObject({
      account_id: z.uuid().optional(),
      post_id: z.uuid().optional(),
      content: content.partial({ platform: true }).optional(),
      text_only: z.literal(true).optional(),
      composer_id: z.uuid().optional(),
      schedule: proposal.optional(),
      compare_platforms: z.literal(true).optional().describe("Only when the user explicitly asks to compare layouts across platforms"),
    }),
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: commandMetadata("open_post_composer", composerResource.uri),
  }, input => result(() => {
    const { compare_platforms, composer_id, schedule, ...draft } = input;
    const previous = composer_id ? editors.read(composer_id) : undefined;
    if (previous && (input.account_id || input.post_id)) throw new RequestError("INVALID_INPUT", "Use composer_id alone to select the editor");
    if (input.text_only && (input.content || input.account_id || compare_platforms || schedule)) {
      throw new RequestError("INVALID_INPUT", "Use only post_id or composer_id with text_only");
    }
    if (!previous && input.text_only) {
      if (!input.post_id) throw new RequestError("INVALID_INPUT", "Provide a post_id or composer_id");
      const post = service.getPost(input.post_id);
      return { post_id: post.id, content: post.content };
    }
    const current = service.openComposer({ ...previous?.input, ...draft });
    if (previous && previous.revision !== current.expected_revision) throw new RequestError("INVALID_INPUT", "Reopen the updated draft");
    if (input.text_only) return { content: previous!.input.content };
    const id = editors.put({
      account_id: current.account_id ?? undefined, post_id: current.post_id ?? undefined,
      content: { text: current.text, title: current.title, platform: draft.content?.platform ?? previous?.input.content?.platform },
    }, current.expected_revision);
    return { ...current, composer_id: id, ...(schedule && { schedule }), ...(compare_platforms && { compare_platforms }) };
  }));

  server.registerTool("update_post_composer", {
    description: "Preserve the editable post for follow-up requests without saving a draft",
    inputSchema: z.strictObject({ composer_id: z.uuid(), account_id: z.uuid(), content, post_id: z.uuid().optional() }),
    _meta: appOnly("update_post_composer"),
  }, ({ composer_id, ...input }) => result(() => {
    const previous = editors.read(composer_id);
    const current = service.openComposer(input);
    if (!current.can_save || (previous.input.post_id && previous.input.post_id !== input.post_id)) throw new RequestError("INVALID_INPUT", "Draft changed");
    editors.put(input, current.expected_revision, composer_id);
    return { updated: true };
  }));

  function register<T extends z.ZodObject>(
    name: Command,
    description: string,
    inputSchema: T,
    action: (input: z.infer<T>) => Record<string, unknown>,
    readOnly = false,
  ) {
    server.registerTool(name, {
      description,
      inputSchema: inputSchema as z.ZodObject,
      _meta: name === "schedule_post" ? appOnly(name) : commandMetadata(name, name === "publish_post" ? deliveryResource.uri : undefined),
      annotations: {
        readOnlyHint: readOnly,
        destructiveHint: name === "delete_draft" || name === "edit_draft",
        openWorldHint: name === "publish_post" || name === "schedule_post",
      },
    }, input => result(() => action(input as z.infer<T>)));
  }

  const destinations = () => ({
    accounts: service.listAccounts(),
    ...service.workspacePermissions(),
    platforms: platforms.map(id => ({ id, name: capabilities[id].name })),
  });
  server.registerTool("open_current_phase_workspace", {
    title: "Open Current Phase",
    description: "Show accounts on explicit request. Pass intent launch for the first explicit launch, accounts to see accounts, connect for account setup, or refresh from the widget.",
    inputSchema: z.strictObject({intent: z.enum(["launch","accounts","connect","refresh"]).optional()}),
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: commandMetadata("open_current_phase_workspace", libraryResource.uri),
  }, input => result(() => ({view: "accounts", intent: input.intent ?? "accounts", ...destinations()})));

  register("list_accounts", "Internal destination ID lookup. To show accounts use open_current_phase_workspace", z.strictObject({}),
    () => ({ accounts: service.listAccounts() }), true);
  register("list_posts", "Internal post lookup, newest first. To show drafts and history use open_post_library", z.strictObject({
    ...page,
    before: cursor,
    status: z.enum(postStatuses).optional(),
  }), input => ({ posts: service.listPosts(input) }), true);
  server.registerResource("post-library", libraryResource.uri, {
    title: "Current Phase Post Library",
    mimeType: libraryResource.mimeType,
  }, () => ({
    contents: [{
      ...libraryResource,
      _meta: { ui: { prefersBorder: false, csp: { connectDomains: [], resourceDomains: [] } } },
    }],
  }));
  const libraryFilters = {
    ...page, before: cursor, platform: z.enum(platforms).optional(), status: z.enum(postStatuses).optional(),
  };
  const search = z.string().trim().min(1).max(160);
  const readOnly = { readOnlyHint: true, openWorldHint: false };
  server.registerTool("open_post_library", {
    description: "Load or paginate the post library using its existing search and filters.",
    inputSchema: z.strictObject({ ...libraryFilters, search: z.string().trim().max(160).optional() }),
    annotations: readOnly,
    _meta: commandMetadata("open_post_library", libraryResource.uri),
  }, input => result(() => service.openLibrary(input)));

  for (const name of ["open_content_library", "search_publications"] as const) {
    server.registerTool(name, {
      description: name === "open_content_library"
        ? "Show saved posts and history. Use status=draft for drafts. Filter by platform or account."
        : "Show posts matching a word or phrase in their title or body. Pass the text in query.",
      inputSchema: z.strictObject({ ...libraryFilters, query: name === "search_publications" ? search : search.optional() }),
      annotations: readOnly,
      _meta: commandMetadata(name, libraryResource.uri),
    }, ({ query, ...filters }) => result(() => service.openLibrary({ ...filters, search: query })));
  }

  server.registerResource("publication-calendar", calendarResource.uri, {
    title: "Current Phase Publishing Calendar",
    mimeType: calendarResource.mimeType,
  }, () => ({
    contents: [{
      ...calendarResource,
      _meta: { ui: { prefersBorder: false, csp: { connectDomains: [], resourceDomains: [] } } },
    }],
  }));
  const openCalendarInput = z.strictObject({
      ...page, after: cursor, from: date.optional(), until: date.optional(),
      summary_only: z.boolean().optional(),
    });
  server.registerTool("open_publication_calendar", {
    title: "Publication calendar",
    description: "Always open this calendar to propose a time for a saved draft with post_id and optional publish_at. Never schedule directly. For scheduling, publication dates or times, planning or a week overview. Use from and until for a specific range.",
    inputSchema: openCalendarInput.extend({ post_id: z.uuid().optional(), ...proposal.shape }),
    annotations: readOnly,
    _meta: commandMetadata("open_publication_calendar", calendarResource.uri),
  }, ({ post_id, day, publish_at, ...query }) => result(() => {
    if (day && publish_at) throw new RequestError("INVALID_INPUT", "Choose either day or publish_at");
    const page = service.openCalendar(query);
    const draft = post_id ? service.openComposer({ post_id, account_id: query.account_id }) : undefined;
    if (draft && !draft.destination_available) throw new RequestError("INVALID_INPUT", "Reconnect the draft account before scheduling");
    return { ...page, ...(draft && { draft }), ...(day && { day }), ...(publish_at && { publish_at }) };
  }));
  server.registerTool("update_publication_calendar", {
    description: "Refresh the publication calendar inside the existing widget",
    inputSchema: openCalendarInput,
    annotations: readOnly,
    _meta: {...commandMetadata("update_publication_calendar"), ui: {visibility: ["app"]}, "openai/visibility": "private"},
  }, input => result(() => service.openCalendar(input)));
  server.registerResource("delivery-report", deliveryResource.uri, {
    title: "Current Phase Delivery Report",
    mimeType: deliveryResource.mimeType,
  }, () => ({
    contents: [{
      ...deliveryResource,
      _meta: { ui: { prefersBorder: false, csp: { connectDomains: [], resourceDomains: [] } } },
    }],
  }));
  const openDeliveryInput = z.strictObject({
      ...page, post_id: z.uuid().optional(), status: z.enum(deliveryStatuses).optional(), before: cursor,
    }).refine(input => !input.post_id || (!input.account_id && !input.status && !input.before),
      "Use only post_id when opening a single post");
  server.registerTool("open_publication_delivery", {
    title: "Publication delivery",
    description: "Open delivery receipts, direct post links and failures. Pass post_id for a particular post or status for a filtered report.",
    inputSchema: openDeliveryInput,
    annotations: readOnly,
    _meta: commandMetadata("open_publication_delivery", deliveryResource.uri),
  }, input => result(() => service.openDelivery(input)));
  server.registerTool("get_publication_delivery", {
    description: "Refresh the publication delivery inside the existing widget",
    inputSchema: openDeliveryInput,
    annotations: readOnly,
    _meta: {...commandMetadata("get_publication_delivery"), ui: {visibility: ["app"]}, "openai/visibility": "private"},
  }, input => result(() => service.openDelivery(input)));
  register("validate_post", "Check text length and formatting limits without saving a draft",
    content, input => ({ valid: true, ...validateContent(input) }), true);
  register("create_post", "Save a draft only. Articles require a title and Markdown text. Use a unique key per intended draft and reuse it for retries",
    z.strictObject({ account_id: z.uuid(), content, idempotency_key: z.string().trim().min(1).max(128) }),
    input => ({ post: service.createDraft(input) }));
  register("edit_draft", "Replace the content of the specified draft revision. Include the title for articles",
    revision.extend({ content }).strict(),
    input => ({ post: service.editDraft(input.post_id, input.expected_revision, input.content) }));
  register("delete_draft", "Delete a draft after user confirmation",
    revision.extend({ confirm_delete: z.literal(true) }).strict(),
    input => service.deleteDraft(input.post_id, input.expected_revision));
  register("publish_post", "Queue the reviewed revision and open its delivery report. Require explicit approval for immediate publication",
    confirmed.strict(), input => ({ post: service.publish(input.post_id, input.expected_revision) }));
  register("schedule_post", "Calendar confirmation only. For future publishing open the interactive calendar first",
    confirmed.extend({ publish_at: date }).strict(),
    input => ({ post: service.publish(input.post_id, input.expected_revision, input.publish_at) }));
  register("cancel_scheduled_post", "Return a pending post to drafts before delivery begins",
    revision.strict(), input => ({ post: service.cancel(input.post_id, input.expected_revision) }));
  return server;
}
