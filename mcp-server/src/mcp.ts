import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { DeliveryError, platforms, validateContent } from "@current-phase/social-connectors";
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

export function createServer(service: PublishingService, media: { list(query: MediaQuery): ReturnType<MediaLibrary["list"]> }) {
  const server = new McpServer({ name: "current-phase-community", version: "0.1.0" });

  server.registerResource("quality-check", qualityResource.uri, {
    title: "Current Phase Quality Check",
    mimeType: qualityResource.mimeType,
  }, () => ({
    contents: [{
      ...qualityResource,
      _meta: { ui: { csp: { connectDomains: [], resourceDomains: [] } } },
    }],
  }));
  server.registerTool("validate_publications", {
    description: "Run technical checks without saving or publishing. Provide unsaved content with a destination or up to 20 saved post IDs.",
    inputSchema: z.strictObject({
      post_ids: z.array(z.uuid()).min(1).max(20).optional(),
      content: z.strictObject({ platform: z.enum(platforms), text: z.string().max(100_000), title: z.string().max(4096).optional() }).optional(),
      account_id: z.uuid().optional(),
      publish_at: date.optional(),
    }).refine(input => input.content ? !input.post_ids : !!input.post_ids && !input.account_id && !input.publish_at,
      "Provide either unsaved content or saved post IDs"),
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: { ui: { resourceUri: qualityResource.uri }, "openai/outputTemplate": qualityResource.uri, "openai/widgetAccessible": true },
  }, input => result(() => service.validatePublications(input)));

  server.registerResource("media-library", mediaResource.uri, {
    title: "Current Phase Media Library",
    mimeType: mediaResource.mimeType,
  }, () => ({
    contents: [{
      ...mediaResource,
      _meta: { ui: { csp: { connectDomains: [], resourceDomains: [] } } },
    }],
  }));
  server.registerTool("open_media_library", {
    description: "Browse imported images by file name and format. The interface shows thumbnails and image metadata.",
    inputSchema: z.strictObject({
      search: z.string().trim().max(160).optional(),
      mime_type: z.enum(mediaTypes).optional(),
      before: cursor, limit: z.int().min(1).max(12).default(8),
    }),
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: { ui: { resourceUri: mediaResource.uri }, "openai/outputTemplate": mediaResource.uri, "openai/widgetAccessible": true },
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
      _meta: { ui: { csp: { connectDomains: [], resourceDomains: [] } } },
    }],
  }));
  server.registerTool("open_post_composer", {
    description: "Open a text editor for a new post or a saved draft. Optional content is staged without saving. Use text_only to read a saved post instead.",
    inputSchema: z.strictObject({
      account_id: z.uuid().optional(),
      post_id: z.uuid().optional(),
      content: content.partial({ platform: true }).optional(),
      text_only: z.literal(true).optional(),
    }),
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: {
      ui: { resourceUri: composerResource.uri },
      "openai/outputTemplate": composerResource.uri,
    },
  }, input => result(() => {
    if (input.text_only) {
      if (!input.post_id || input.content || input.account_id) {
        throw new RequestError("INVALID_INPUT", "Use only post_id with text_only");
      }
      const post = service.getPost(input.post_id);
      return { post_id: post.id, content: post.content };
    }
    return service.openComposer(input);
  }));

  function register<T extends z.ZodObject>(
    name: string,
    description: string,
    inputSchema: T,
    action: (input: z.infer<T>) => Record<string, unknown>,
    readOnly = false,
  ) {
    server.registerTool(name, {
      description,
      inputSchema: inputSchema as z.ZodObject,
      _meta: { "openai/widgetAccessible": true },
      annotations: {
        readOnlyHint: readOnly,
        destructiveHint: name === "delete_draft" || name === "edit_draft",
        openWorldHint: name === "publish_post" || name === "schedule_post",
      },
    }, input => result(() => action(input as z.infer<T>)));
  }

  register("list_accounts", "List connected destinations and their IDs", z.strictObject({}),
    () => ({ accounts: service.listAccounts() }), true);
  register("list_posts", "Read drafts and publication history, newest first", z.strictObject({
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
      _meta: { ui: { csp: { connectDomains: [], resourceDomains: [] } } },
    }],
  }));
  server.registerTool("open_post_library", {
    description: "Browse saved drafts and publication history. Filter by platform, account, status or a text fragment in the title or body.",
    inputSchema: z.strictObject({
      ...page, before: cursor, search: z.string().trim().max(160).optional(),
      platform: z.enum(platforms).optional(), status: z.enum(postStatuses).optional(),
    }),
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: {
      ui: { resourceUri: libraryResource.uri },
      "openai/outputTemplate": libraryResource.uri,
      "openai/widgetAccessible": true,
    },
  }, input => result(() => service.openLibrary(input)));
  server.registerResource("publication-calendar", calendarResource.uri, {
    title: "Current Phase Publishing Calendar",
    mimeType: calendarResource.mimeType,
  }, () => ({
    contents: [{
      ...calendarResource,
      _meta: { ui: { csp: { connectDomains: [], resourceDomains: [] } } },
    }],
  }));
  server.registerTool("open_publication_calendar", {
    description: "Open the publishing calendar for the current month or an explicit range. Returns scheduled posts and delivery history. Use next_after to continue reading a range.",
    inputSchema: z.strictObject({
      ...page, after: cursor, from: date.optional(), until: date.optional(),
      summary_only: z.boolean().optional(),
    }),
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: {
      ui: { resourceUri: calendarResource.uri },
      "openai/outputTemplate": calendarResource.uri,
      "openai/widgetAccessible": true,
    },
  }, input => result(() => service.openCalendar(input)));
  server.registerResource("delivery-report", deliveryResource.uri, {
    title: "Current Phase Delivery Report",
    mimeType: deliveryResource.mimeType,
  }, () => ({
    contents: [{
      ...deliveryResource,
      _meta: { ui: { csp: { connectDomains: [], resourceDomains: [] } } },
    }],
  }));
  server.registerTool("open_publication_delivery", {
    description: "Open the delivery report for one post or browse submitted posts by account and delivery status",
    inputSchema: z.strictObject({
      ...page, post_id: z.uuid().optional(), status: z.enum(deliveryStatuses).optional(), before: cursor,
    }).refine(input => !input.post_id || (!input.account_id && !input.status && !input.before),
      "Use only post_id when opening a single post"),
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: { ui: { resourceUri: deliveryResource.uri }, "openai/outputTemplate": deliveryResource.uri, "openai/widgetAccessible": true },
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
  register("publish_post", "Queue the reviewed revision for immediate delivery. Require explicit user approval",
    confirmed.strict(), input => ({ post: service.publish(input.post_id, input.expected_revision) }));
  register("schedule_post", "Schedule an approved draft at a future time with an explicit UTC offset",
    confirmed.extend({ publish_at: date }).strict(),
    input => ({ post: service.publish(input.post_id, input.expected_revision, input.publish_at) }));
  register("cancel_scheduled_post", "Return a pending post to drafts before delivery begins",
    revision.strict(), input => ({ post: service.cancel(input.post_id, input.expected_revision) }));
  return server;
}
