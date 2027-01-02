import { mountPublicationCalendar, type Proposal } from "../../publishing-calendar/widget/mount.js";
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
  composer_id?: string;
  schedule?: Proposal;
  compare_platforms?: boolean;
  can_save: boolean;
  can_publish: boolean;
};

const app = new App({ name: "Current Phase Post Composer", version: "0.1.0" }, { availableDisplayModes: ["inline", "fullscreen"] }, { autoResize: false });
let resizeObserver: (() => void) | undefined;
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
const controls = element("schedule-controls");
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

let comparisonPending = false;
function render(typing = false) {
  const selected = selectedAccount();
  quality.disabled = busy || !selected;
  preview.update(selected);
  element("logo").dataset.platform = selected?.platform ?? "";
  updateNeighbors(selected);
  element("destination-label").textContent = selected
    ? `${capabilities[selected.platform].name} · ${selected.name}`
    : "Choose an account";
  if (!comparison.hidden) {
    if (!typing) refreshComparison();
    else if (!comparisonPending) {
      comparisonPending = true;
      queueMicrotask(() => {
        comparisonPending = false;
        if (!comparison.hidden) refreshComparison();
      });
    }
  }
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
  if (editor.dataset.platform !== selected.platform) editor.dataset.platform = selected.platform;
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

  element("status").textContent = !state.can_save ? "Read only" : saved ? "Draft" : "Unsaved";
}

function showComposer(data: State) {
  state = data;
  action = undefined;
  requestKey = "";
  review.hidden = true;
  closeQualityCheck();
  comparison.hidden = !data.compare_platforms;
  previewIndex = 0;
  if (!comparison.hidden) arrangePreviews();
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
  if (!views.length) {
    views = Array.from(comparison.querySelectorAll<HTMLElement>(".mp-card"));
    arrangePreviews();
  } else {
    fitPreviews(comparison);
  }
}

const fullscreen = element<HTMLButtonElement>("composer-fullscreen");
const composer = element("composer");
let displayModes: readonly string[] = [];
function displayMode(mode: string) {
  const expanded = mode === "fullscreen";
  composer.dataset.displayMode = mode;
  fullscreen.hidden = !displayModes.includes(expanded ? "inline" : "fullscreen");
  fullscreen.title = expanded ? "Exit full screen" : "Full screen";
  fullscreen.setAttribute("aria-label", fullscreen.title);
  if (state) updateNeighbors(selectedAccount());
  arrangePreviews();
  animatePreview(comparison.hidden ? accountPreviews : comparison, 0);
}
fullscreen.onclick = async () => {
  const mode = composer.dataset.displayMode === "fullscreen" ? "inline" : "fullscreen";
  fullscreen.disabled = true;
  try {
    const result = await app.requestDisplayMode({ mode });
    displayMode(result.mode);
  } catch {
    message("Full screen is unavailable in this view", true);
  } finally {
    fullscreen.disabled = false;
  }
};

let previewIndex = 0;
let views: HTMLElement[] = [];
const accountPreviews = element("account-previews");
const neighbors = [-1, 1].map(direction => {
  const rail = accountPreviews.querySelector<HTMLElement>(direction < 0 ? ".previous" : ".next")!;
  const card = document.createElement("div");
  const heading = document.createElement("div");
  const body = document.createElement("div");
  const native = new NativePreview(card, heading, body);
  card.classList.add("destination-cover");
  card.setAttribute("aria-hidden", "true");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "post-neighbor";
  button.onclick = () => selectPreview(accountPreviews, direction);
  return { direction, rail, card, native, heading, body, button };
});

function updateNeighbors(selected: ReturnType<typeof selectedAccount>) {
  const total = state.accounts.length;
  const show = selected && total > 1 && comparison.hidden && !state.post_id &&
    state.can_save && !busy && !action && composer.dataset.displayMode !== "fullscreen";
  for (const neighbor of neighbors) {
    const { rail, card, native, heading, body, button, direction } = neighbor;
    if (!show || (total === 2 && direction < 0)) {
      if (rail.firstChild) rail.replaceChildren();
      continue;
    }
    const target = state.accounts[(state.accounts.indexOf(selected) + direction + total) % total]!;
    native.update(target);
    heading.textContent = title.value;
    body.textContent = text.value;
    button.setAttribute("aria-label", capabilities[target.platform].name + " · " + target.name);
    if (!rail.firstChild) rail.append(button, card);
  }
  fitPreviews(accountPreviews);
}

const motion = matchMedia("(prefers-reduced-motion: reduce)");
function arrangePreviews() {
  if (!views.length || comparison.hidden) return;
  const current = views[previewIndex]!;
  for (const card of views) {
    card.hidden = card !== current;
    card.classList.toggle("mp-current", card === current);
    card.classList.remove("destination-cover");
  }
  comparison.append(current);
  for (const direction of [-1, 1]) {
    const rail = comparison.querySelector<HTMLElement>(direction < 0 ? ".previous" : ".next")!;
    const index = (previewIndex + direction + views.length) % views.length;
    const card = views[index]!;
    if (composer.dataset.displayMode === "fullscreen") {
      rail.replaceChildren();
      comparison.append(card);
      continue;
    }
    const button = document.createElement("button");
    button.type = "button";
    button.className = "post-neighbor";
    button.setAttribute("aria-label", card.querySelector("h2")!.textContent!);
    button.onclick = () => selectPreview(comparison, direction);
    card.hidden = false;
    card.classList.add("destination-cover");
    rail.replaceChildren(button, card);
  }
  fitPreviews(comparison);
}

function fitPreviews(stack: HTMLElement) {
  const neighbors = stack.querySelectorAll<HTMLElement>(".destination-cover");
  if (!neighbors.length) return;
  const current = stack.querySelector<HTMLElement>(".mp-current")!;
  const width = current.offsetWidth;
  const height = current.offsetHeight;
  if (!width || !height) return;
  for (const card of neighbors) card.style.width = width + "px";
  const heights = Array.from(neighbors, card => card.offsetHeight);
  neighbors.forEach((card, index) => {
    card.style.setProperty("--scale", String(Math.min(.94, height * .94 / heights[index]!)));
  });
}

function selectPreview(stack: HTMLElement, direction: number) {
  if (stack === accountPreviews) {
    if (account.disabled || !account.value) return;
    const total = state.accounts.length;
    const index = state.accounts.findIndex(item => item.id === account.value);
    account.value = state.accounts[(index + direction + total) % total]!.id;
    account.dispatchEvent(new Event("change"));
  } else {
    previewIndex = (previewIndex + direction + views.length) % views.length;
    arrangePreviews();
  }
  animatePreview(stack, direction);
}

function animatePreview(stack: HTMLElement, direction: number) {
  if (motion.matches || stack.hidden) return;
  const current = stack.querySelector(".mp-current");
  current?.getAnimations().forEach(animation => animation.cancel());
  current?.animate([
    { opacity: .72, transform: `translateX(${direction * 24}px) scale(.98)` },
    { opacity: 1, transform: "none" },
  ], { duration: 240, easing: "ease-out" });
}

for (const stack of [accountPreviews, comparison]) {
  new ResizeObserver(() => fitPreviews(stack)).observe(stack);
  let swipe: { x: number; y: number } | undefined;
  let dragged = false;
  stack.addEventListener("click", event => {
    if (dragged && event.detail) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);
  stack.onpointerdown = event => {
    dragged = false;
    if (event.isPrimary && stack.querySelector(".post-neighbor")) {
      swipe = { x: event.clientX, y: event.clientY };
    }
  };
  stack.onpointercancel = () => { swipe = undefined; };
  stack.onpointerup = event => {
    if (!swipe) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    swipe = undefined;
    if (Math.abs(dx) >= 38 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      dragged = true;
      selectPreview(stack, dx < 0 ? 1 : -1);
    }
  };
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
  quality.removeAttribute("aria-busy");
  element("quality-screen").hidden = true;
  qualityReport.hidden = true;
  quality.setAttribute("aria-expanded", "false");
}

async function openQualityCheck(refresh = false) {
  const selected = selectedAccount();
  if (!selected || busy) return;
  if (!refresh && !qualityReport.hidden) {
    closeQualityCheck();
    return;
  }
  if (quality.hasAttribute("aria-busy")) return;
  const id = ++checkRequest;
  quality.setAttribute("aria-busy", "true");
  const content = {
    platform: selected.platform, text: text.value,
    ...(capabilities[selected.platform].titleLimit ? { title: title.value } : {}),
  };

  try {
    const result = await app.callServerTool({
      name: "validate_publications",
      arguments: {
        account_id: selected.id, content,

      },
    });
    if (id !== checkRequest) return;
    const reports = result.structuredContent?.reports as QualityReport[] | undefined;
    if (result.isError || !reports?.length) throw new Error("Missing quality report");
    renderQualityReport(qualityReport, reports.map(report => ({ ...report, preview: content })), {
      open: () => element("back-to-editor").click(),
      recheck: () => void openQualityCheck(true),
    });
    element("quality-screen").hidden = false;
    qualityReport.hidden = false;
    quality.setAttribute("aria-expanded", "true");
    element("back-to-editor").focus({ preventScroll: true });
  } catch {
    if (id === checkRequest) message("Unable to check this post", true);
  } finally {
    if (id === checkRequest) quality.removeAttribute("aria-busy");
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
    element("summary").textContent = "Publish to " + selectedAccount()?.name + "?";
    confirm.textContent = "Publish now";
    confirm.focus({ preventScroll: true });
  }
  render();
}

let disposeCalendar: (() => void) | undefined;
function closeSchedule() {
  disposeCalendar?.();
  disposeCalendar = undefined;
  controls.hidden = true;
  element("composer").hidden = false;
  schedule.setAttribute("aria-expanded", "false");
}

function openSchedule(proposal: Proposal = {}) {
  const target = selectedAccount();
  if (!target || schedule.disabled) return;
  closeQualityCheck();
  const root = controls.shadowRoot ?? controls.attachShadow({mode: "open"});
  if (!root.firstChild) root.append(element<HTMLTemplateElement>("calendar-template").content.cloneNode(true));
  controls.hidden = false;
  element("composer").hidden = true;
  schedule.setAttribute("aria-expanded", "true");
  disposeCalendar = mountPublicationCalendar(root, app, proposal, {
    name: target.name, platform: target.platform, text: title.value || text.value,
    allowed: state.can_publish,
    close() { closeSchedule(); schedule.focus({ preventScroll: true }); },
    async confirm(date) {
      action = "schedule_post";
      await submit(date);
      closeSchedule();
      if (state.can_save) {
        action = undefined;
        render();
      }
    },
  });
}

async function submit(date?: Date) {
  const selected = selectedAccount();
  if (!selected || busy || !state.can_save || (action && !state.can_publish)) return;
  const { titleLimit } = capabilities[selected.platform];
  const heading = title.value.trim();
  const content = { platform: selected.platform, text: text.value.trim(), ...(titleLimit ? { title: heading } : {}) };
  if (!measureText(selected.platform, content.text).valid || (titleLimit && (!heading || heading.length > titleLimit))) return;

  if (date && !(date.getTime() > Date.now())) {
    message("Choose a future time", true);
    return;
  }

  closeQualityCheck();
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
      clearTimeout(editTimer);
      preserveEditor();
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

let editTimer: number;
let sync = Promise.resolve();
let editRevision = 0;
function preserveEditor() {
  const target = selectedAccount();
  const id = state.composer_id;
  if (!id || !target || !state.can_save) return;
  const args = {
    composer_id: id, account_id: target.id, ...(state.post_id && {post_id: state.post_id}),
    content: { platform: target.platform, text: text.value, ...(capabilities[target.platform].titleLimit && {title: title.value}) },
  };
  const revision = ++editRevision;
  sync = sync.then(async () => {
    if (revision !== editRevision || state.composer_id !== id || !state.can_save) return;
    const response = await app.callServerTool({name: "update_post_composer", arguments: args});
    if (response.isError) throw new Error();
  }).catch(() => {
    if (revision === editRevision && state.composer_id === id) message("Could not sync edits. Save your draft before continuing in chat", true);
  });
}

account.onchange = text.oninput = title.oninput = () => {
  closeQualityCheck();
  editorMessage();
  render(true);
  clearTimeout(editTimer);
  editTimer = window.setTimeout(preserveEditor, 250);
};

element("back-to-editor").onclick = () => { closeQualityCheck(); quality.focus({ preventScroll: true }); };
quality.onclick = () => void openQualityCheck();
save.onclick = () => void submit();
publish.onclick = () => requestApproval("publish_post");
schedule.onclick = () => openSchedule();
element("cancel").onclick = () => requestApproval(undefined);
confirm.onclick = () => {
  if (action) void submit();
};

function createKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

app.ontoolresult = result => {
  // The host should size the first real screen, not the opening message.
  resizeObserver ??= app.setupSizeChangedNotifications();
  if (busy) return;
  closeSchedule();
  closeQualityCheck();
  clearTimeout(editTimer);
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
  if (data.composer_id) {
    void app.updateModelContext({ structuredContent: {
      composer_id: data.composer_id, account_id: data.account_id, post_id: data.post_id,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    } }).catch(() => { /* The tool result also carries the editor ID for older hosts. */ });
  }
  if (data.schedule && !editor.hidden) {
    if (schedule.disabled) message("Choose a connected account and check the draft before scheduling", true);
    else openSchedule(data.schedule);
  }
};
app.onhostcontextchanged = context => {
  if (context.availableDisplayModes) displayModes = context.availableDisplayModes;
  if (context.displayMode || context.availableDisplayModes) displayMode(context.displayMode ?? composer.dataset.displayMode ?? "inline");
  if (context.theme) document.documentElement.dataset.theme = context.theme;
};
app.connect().then(() => {
  const context = app.getHostContext();
  displayModes = context?.availableDisplayModes ?? [];
  displayMode(context?.displayMode ?? "inline");
  document.documentElement.dataset.theme = context?.theme ?? "dark";
}).catch(() => message("Unable to connect to the MCP host", true));
