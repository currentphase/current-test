import { App } from "@modelcontextprotocol/ext-apps/app-with-deps";
import { mountPublicationCalendar, type Page, type Proposal } from "./mount.js";

interface Selection extends Page, Proposal {
  draft?: { account_id: string; post_id: string; expected_revision: number; text: string; can_publish: boolean };
}
const app = new App({ name: "Current Phase Publishing Calendar", version: "0.1.0" }, {}, { autoResize: false });
let resizeObserver: (() => void) | undefined;

let disposeCalendar: (() => void) | undefined;
app.ontoolresult = result => {
  disposeCalendar?.();
  // The host should size the first real screen, not the opening message.
  resizeObserver ??= app.setupSizeChangedNotifications();
  const page = result.structuredContent as unknown as Selection | undefined;
  if (result.isError || !page?.posts) {
    document.getElementById("feedback")!.textContent = "Unable to open the calendar";
    return;
  }
  const draft = page.draft;
  const target = page.accounts.find(account => account.id === draft?.account_id);
  document.getElementById("panel")!.hidden = true;
  disposeCalendar = mountPublicationCalendar(document, app, page, draft && target ? {
    name: target.name, platform: target.platform, text: draft.text, allowed: draft.can_publish,
    async confirm(date) {
      const result = await app.callServerTool({name: "schedule_post", arguments: {
        post_id: draft.post_id, expected_revision: draft.expected_revision,
        publish_at: date.toISOString(), confirm_publish: true,
      }});
      const post = result.structuredContent?.post as {id: string; status: string} | undefined;
      if (result.isError || post?.id !== draft.post_id || post.status !== "scheduled") throw new Error("Schedule failed");
    },
  } : undefined, page);
};
void app.connect().catch(() => { document.getElementById("feedback")!.textContent = "Unable to connect to the MCP host"; });
