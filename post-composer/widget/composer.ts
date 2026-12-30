import { receiptUpdates, renderEntry } from "../../delivery-report/widget/card.js";
import { deliveryEntry, outcomes, type DeliveryPost } from "../../delivery-report/src/report.js";
import { App } from "@modelcontextprotocol/ext-apps/app-with-deps";
import { capabilities, measureText } from "@current-phase/social-connectors/text";
import { NativePreview } from "@current-phase/native-preview";
import { MultiPlatformPreview } from "@current-phase/multi-platform-preview";
import { renderQualityReport } from "@current-phase/quality-check/view";
import type { QualityReport } from "@current-phase/quality-check";
import type { EditablePost, PostComposer } from "../src/composer.js";

type State = ReturnType<PostComposer<EditablePost>["open"]> & {
  compare_platforms?: boolean;
  can_save: boolean;
  can_publish: boolean;
};

const app = new App({ name: "Current Phase Post Composer", version: "0.1.0" });
const element = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const editor = element("editor");
const account = element<HTMLSelectElement>("account");
const text = element<HTMLTextAreaElement>("text");
const title = element<HTMLInputElement>("title");
const preview = new NativePreview(element("editor").querySelector<HTMLElement>(".publication")!, title, text);
const save = element<HTMLButtonElement>("save");
const schedule = element<HTMLButtonElement>("schedule");
const publish = element<HTMLButtonElement>("publish");
const confirm = element<HTMLButtonElement>("confirm");
const review = element("review");
const when = element<HTMLInputElement>("when");
const feedback = element("feedback");
const receipt = element("publication-delivery");
const updates = receiptUpdates(() => void refreshDelivery());
let receiptId: string | undefined;
let receiptRequest = 0;
const comparison = element("comparison");
const platformPreview = new MultiPlatformPreview(comparison);
const quality = element<HTMLButtonElement>("quality-check");
const qualityReport = element("quality-report");

let state: State;
let busy = false;
let action: "publish_post" | "schedule_post" | undefined;
let requestKey = "";
let checkRequest = 0;

function message(value: string, error = false) {
  feedback.textContent = value;
  feedback.classList.toggle("error", error);
}

function editorMessage() {
  message(state.destination_available === false ? "The original account is disconnected. You can still edit this draft" : "");
}

function selectedAccount() {
  return state.accounts.find(item => item.id === account.value);
}

function render() {
  const selected = selectedAccount();
  quality.disabled = busy || !selected;
  preview.update(selected);
  if (!comparison.hidden) refreshComparison();
  if (!selected) {
    editor.removeAttribute("data-platform");
    element("counter").textContent = "";
    element("limit").textContent = "";
    account.disabled = !state.can_save;
    text.readOnly = !state.can_save;
    save.disabled = schedule.disabled = publish.disabled = true;
    element("status").textContent = state.can_save ? "Unsaved" : "Read only";
    return;
  }
  editor.dataset.platform = selected.platform;
  const { count, limit, valid, bytes } = measureText(selected.platform, text.value);
  const { titleLimit } = capabilities[selected.platform];
  const heading = title.value.trim();
  const titleValid = !titleLimit || (heading.length > 0 && heading.length <= titleLimit);
  const tooLarge = bytes !== undefined && bytes > 3000;
  element("counter").textContent = `${count} / ${limit}`;
  element("limit").textContent = tooLarge ? `${bytes} / 3000 bytes` : count > limit ? "Text too long"
    : titleLimit && heading.length > titleLimit ? "Title too long" : "";
  const saved = state.saved_text === text.value.trim() && (!titleLimit || (state.saved_title ?? "") === heading);
  const locked = busy || !!action || !state.can_save;
  account.disabled = locked || !!state.post_id;
  text.readOnly = locked;
  title.readOnly = locked;
  save.disabled = locked || !valid || !titleValid || saved;
  publish.disabled = schedule.disabled = locked || !valid || !titleValid || !state.can_publish;
  confirm.disabled = busy || !valid || !titleValid;
  element<HTMLButtonElement>("cancel").disabled = busy;
  when.disabled = busy;
  element("status").textContent = !state.can_save ? "Read only" : saved ? "Draft" : "Unsaved";
}

function showComposer(data: State) {
  state = data;
  action = undefined;
  requestKey = "";
  review.hidden = true;
  closeQualityCheck();
  comparison.hidden = !data.compare_platforms;
  element("actions").hidden = !data.can_save;
  account.replaceChildren();
  text.value = data.text;
  title.value = data.title ?? "";
  editor.hidden = !data.accounts.length;
  if (editor.hidden) {
    if (!comparison.hidden) refreshComparison();
    message("Connect a social account using the Current Phase CLI");
    return;
  }
  account.replaceChildren(...data.accounts.map(item => {
    const network = capabilities[item.platform].name;
    return new Option(`${item.name} · ${network}`, item.id);
  }));
  if (!data.account_id) {
    const prompt = new Option("Choose an account", "");
    prompt.disabled = true;
    account.prepend(prompt);
  }
  account.value = data.account_id ?? "";
  editorMessage();
  render();
}

function refreshComparison() {
  platformPreview.update({
    accounts: state.accounts,
    accountId: account.value,
    title: title.value,
    text: text.value,
  });
}

function showReceipt(post: DeliveryPost) {
  receiptId = post.id;
  const destination = state.accounts.find(item => item.id === post.account_id);
  const card = renderEntry(deliveryEntry(post), post, destination?.name, async url => {
    if ((await app.openLink({ url })).isError) throw new Error("Cannot open link");
  }, feedback, element<HTMLButtonElement>("refresh-delivery"));
  element("entries").replaceChildren(card);
  element("status").textContent = outcomes[post.status].label;
  comparison.hidden = true;
  closeQualityCheck();
  receipt.hidden = false;
  message("");
  updates.track(post.status);
}

async function refreshDelivery() {
  if (!receiptId) return;
  updates.cancel();
  const current = ++receiptRequest;
  try {
    const result = await app.callServerTool({ name: "get_publication_delivery", arguments: { post_id: receiptId } });
    if (current !== receiptRequest) return;
    const post = result.structuredContent?.post as DeliveryPost | undefined;
    if (result.isError || !post || post.id !== receiptId) throw new Error("Missing delivery");
    showReceipt(post);
  } catch {
    if (current === receiptRequest) message("Unable to refresh delivery. Try again", true);
  }
}
element("refresh-delivery").onclick = () => { updates.reset(); void refreshDelivery(); };

function closeQualityCheck() {
  checkRequest++;
  qualityReport.hidden = true;
  quality.setAttribute("aria-expanded", "false");
}

async function openQualityCheck() {
  const selected = selectedAccount();
  if (!selected || busy) return;
  if (!qualityReport.hidden) {
    closeQualityCheck();
    return;
  }
  const id = ++checkRequest;
  qualityReport.hidden = false;
  quality.setAttribute("aria-expanded", "true");
  qualityReport.textContent = "Checking post…";
  const content = {
    platform: selected.platform, text: text.value,
    ...(capabilities[selected.platform].titleLimit ? { title: title.value } : {}),
  };
  const date = action === "schedule_post" && when.value ? new Date(when.value) : null;
  try {
    const result = await app.callServerTool({
      name: "validate_publications",
      arguments: {
        account_id: selected.id, content,
        ...(date && Number.isFinite(date.getTime()) ? { publish_at: date.toISOString() } : {}),
      },
    });
    if (id !== checkRequest) return;
    const reports = result.structuredContent?.reports as QualityReport[] | undefined;
    if (result.isError || !reports?.length) throw new Error("Missing quality report");
    renderQualityReport(qualityReport, reports);
  } catch {
    if (id === checkRequest) qualityReport.textContent = "Unable to check this post";
  }
}

function requestApproval(next: typeof action) {
  if (busy) return;
  closeQualityCheck();
  action = next;
  review.hidden = !next;
  element("actions").hidden = !!next;
  message("");
  if (next) {
    const scheduled = next === "schedule_post";
    element("summary").textContent = `${scheduled ? "Schedule" : "Publish"} to ${selectedAccount()?.name}?`;
    element("time").hidden = !scheduled;
    element("timezone").textContent = Intl.DateTimeFormat().resolvedOptions().timeZone;
    confirm.textContent = scheduled ? "Confirm schedule" : "Publish now";
    if (scheduled) when.focus();
    else confirm.focus();
  }
  render();
}

async function submit() {
  const selected = selectedAccount();
  if (!selected || busy || !state.can_save || (action && !state.can_publish)) return;
  const { titleLimit } = capabilities[selected.platform];
  const heading = title.value.trim();
  const content = { platform: selected.platform, text: text.value.trim(), ...(titleLimit ? { title: heading } : {}) };
  if (!measureText(selected.platform, content.text).valid || (titleLimit && (!heading || heading.length > titleLimit))) return;
  const date = action === "schedule_post" ? new Date(when.value) : null;
  if (date && !(date.getTime() > Date.now())) {
    message("Choose a future time", true);
    return;
  }

  busy = true;
  render();
  try {
    if (state.saved_text !== content.text || (state.saved_title ?? "") !== (content.title ?? "")) {
      const result = await app.callServerTool(state.post_id
        ? { name: "edit_draft", arguments: { post_id: state.post_id, expected_revision: state.expected_revision, content } }
        : { name: "create_post", arguments: { account_id: selected.id, idempotency_key: requestKey ||= createKey(), content } });
      const post = result.structuredContent?.post as EditablePost | undefined;
      if (result.isError || !post || post.status !== "draft" || post.account_id !== selected.id ||
          post.content.text !== content.text || post.content.platform !== content.platform || post.content.title !== content.title) {
        message("Could not save this version. Reopen the draft to check for changes", true);
        return;
      }
      state.post_id = post.id;
      state.expected_revision = post.revision;
      state.saved_text = post.content.text;
      state.saved_title = post.content.title ?? "";
    }
    if (!action) {
      message("Draft saved");
      return;
    }
    const result = await app.callServerTool({
      name: action,
      arguments: {
        post_id: state.post_id,
        expected_revision: state.expected_revision,
        confirm_publish: true,
        ...(date ? { publish_at: date.toISOString() } : {}),
      },
    });
    const post = result.structuredContent?.post as DeliveryPost | undefined;
    if (result.isError || !post || post.id !== state.post_id || post.status !== (date ? "scheduled" : "queued")) {
      message("Check the draft status before trying again", true);
      return;
    }
    state.can_save = false;
    action = undefined;
    review.hidden = true;
    if (date) {
      element("status").textContent = "Scheduled";
      message(`Scheduled for ${date.toLocaleString()}`);
    } else {
      showReceipt(post);
    }
  } catch {
    message("Connection interrupted. Check the draft status before trying again", true);
  } finally {
    busy = false;
    if (state.can_save) render();
  }
}

account.onchange = text.oninput = title.oninput = () => {
  closeQualityCheck();
  editorMessage();
  render();
};
when.oninput = closeQualityCheck;
quality.onclick = () => void openQualityCheck();
save.onclick = () => void submit();
publish.onclick = () => requestApproval("publish_post");
schedule.onclick = () => requestApproval("schedule_post");
element("cancel").onclick = () => requestApproval(undefined);
confirm.onclick = () => {
  if (action) void submit();
};

function createKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

app.ontoolresult = result => {
  if (busy) return;
  updates.reset();
  receiptRequest++;
  receiptId = undefined;
  receipt.hidden = true;
  const data = result.structuredContent as State | undefined;
  if (!result.isError && result.structuredContent?.content && !data?.accounts) {
    const content = result.structuredContent.content as EditablePost["content"];
    element("status").textContent = "Read only";
    editor.hidden = comparison.hidden = true;
    message(content.text);
    return;
  }
  if (result.isError || !data?.accounts) {
    message("Unable to open the composer", true);
    return;
  }
  showComposer(data);
};
app.onhostcontextchanged = context => {
  if (context.theme) document.documentElement.dataset.theme = context.theme;
};
app.connect().then(() => {
  document.documentElement.dataset.theme = app.getHostContext()?.theme ?? "dark";
}).catch(() => message("Unable to connect to the MCP host", true));
