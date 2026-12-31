import { App } from "@modelcontextprotocol/ext-apps/app-with-deps";
import { postStatuses, type LibraryAccount, type LibraryPost, type LibraryQuery } from "../src/library.js";

type Entry = Pick<LibraryPost, "id" | "account_id" | "content" | "status" | "scheduled_at" | "published_at">;
interface Page {
  accounts: LibraryAccount[];
  platforms: { id: string; name: string }[];
  filters: Omit<LibraryQuery<string>, "limit">;
  posts: Entry[];
  next_before: string | null;
}

const app = new App({ name: "Current Phase Post Library", version: "0.1.0" });
const element = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const search = element<HTMLInputElement>("search");
const platforms = element<HTMLSelectElement>("platform");
const accounts = element<HTMLSelectElement>("account");
const status = element<HTMLSelectElement>("status");
const posts = element("posts");
const feedback = element("feedback");
const library = element("library");
const detail = element("detail");
const link = element<HTMLButtonElement>("link");
const more = element<HTMLButtonElement>("more");
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

let query: Page["filters"] = {};
let nextBefore: string | null = null;
let listRequest = 0;
let detailRequest = 0;
let lastOpened: string | undefined;
let knownAccounts = new Map<string, LibraryAccount>();
let networkNames = new Map<string, string>();

function statusLabel(value: string) {
  return value === "uncertain" ? "Delivery uncertain" : value.charAt(0).toUpperCase() + value.slice(1);
}

function destination(post: Entry) {
  const name = networkNames.get(post.content.platform) ?? post.content.platform;
  const account = knownAccounts.get(post.account_id);
  return account ? `${account.name} · ${name}` : name;
}

function timeLabel(post: Entry) {
  const stamp = post.published_at ?? post.scheduled_at;
  return stamp ? dateFormat.format(new Date(stamp)) : "";
}

function buttonRow(post: Entry) {
  const row = document.createElement("li");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "entry";
  button.dataset.post = post.id;

  const meta = document.createElement("span");
  meta.className = "entry-meta";
  const name = document.createElement("span");
  name.textContent = destination(post);
  const state = document.createElement("span");
  state.className = "entry-status";
  state.dataset.status = post.status;
  state.textContent = statusLabel(post.status);
  name.dataset.platform = post.content.platform;
  name.prepend(platformIcon());
  meta.append(name, state);

  const text = document.createElement("span");
  text.className = "entry-text";
  text.textContent = post.content.title ?? post.content.text;
  button.append(meta, text);
  const time = timeLabel(post);
  if (time) {
    const date = document.createElement("span");
    date.className = "entry-meta";
    date.textContent = time;
    button.append(date);
  }
  const open = document.createElement("span");
  open.className = "open-post";
  open.textContent = "Open post";
  button.append(open);
  button.onclick = () => void openPost(post.id);
  row.append(button);
  return row;
}

function renderPage(page: Page, append: boolean) {
  if (!append) {
    query = page.filters;
    knownAccounts = new Map(page.accounts.map(account => [account.id, account]));
    networkNames = new Map(page.platforms.map(platform => [platform.id, platform.name]));
    platforms.replaceChildren(new Option("All platforms", ""), ...page.platforms.map(item => new Option(item.name, item.id)));
    accounts.replaceChildren(new Option("All accounts", ""), ...page.accounts.map(item =>
      new Option(`${item.name} · ${networkNames.get(item.platform) ?? item.platform}`, item.id)));
    status.replaceChildren(new Option("Any status", ""), ...postStatuses.map(item => new Option(statusLabel(item), item)));
    search.value = query.search ?? "";
    accounts.value = query.account_id ?? "";
    platforms.value = query.platform ?? "";
    status.value = query.status ?? "";
    const count = [platforms, accounts, status].filter(field => field.value).length;
    element("filter-count").textContent = count ? " " + count : "";
    element("filter-toggle").classList.toggle("filtered", count > 0);
    posts.replaceChildren();
  }
  const visible = new Set(Array.from(posts.querySelectorAll<HTMLButtonElement>(".entry"), item => item.dataset.post));
  posts.append(...page.posts.filter(post => !visible.has(post.id)).map(buttonRow));
  nextBefore = page.next_before;
  more.hidden = !nextBefore;
  if (detail.hidden) feedback.textContent = posts.children.length ? "" : "No matching posts";
}

async function load(before?: string) {
  detailRequest++;
  library.removeAttribute("aria-busy");
  const id = ++listRequest;
  const filters = before ? query : {
    search: search.value.trim() || undefined,
    platform: platforms.value || undefined,
    account_id: accounts.value || undefined,
    status: status.value || undefined,
  };
  feedback.setAttribute("aria-busy", "true");
  more.disabled = true;
  try {
    const result = await app.callServerTool({
      name: "open_post_library",
      arguments: { ...filters, ...(before && { before }) },
    });
    if (id !== listRequest) return;
    const page = result.structuredContent as unknown as Page | undefined;
    if (result.isError || !page?.posts) throw new Error("Missing posts");
    renderPage(page, Boolean(before));
  } catch {
    if (id === listRequest) feedback.textContent = "Unable to load posts. Try again";
  } finally {
    if (id === listRequest) {
      more.disabled = false;
      feedback.removeAttribute("aria-busy");
    }
  }
}

async function openPost(postId: string) {
  const id = ++detailRequest;
  lastOpened = postId;
  library.setAttribute("aria-busy", "true");
  try {
    const result = await app.callServerTool({ name: "get_publication_delivery", arguments: { post_id: postId } });
    if (id !== detailRequest) return;
    const post = result.structuredContent?.post as LibraryPost | undefined;
    if (result.isError || !post || post.id !== postId) throw new Error("Missing post");
    library.hidden = true;
    detail.hidden = false;
    link.hidden = true;
    element("back").focus({ preventScroll: true });
    element("detail-heading").textContent = post.content.title ?? "Post";
    element("detail-meta").textContent = [destination(post), statusLabel(post.status), timeLabel(post)].filter(Boolean).join(" · ");
    element("body").textContent = post.content.text;
    element("draft-actions").hidden = post.status !== "draft";
    element("edit-post").onclick = () => workspacePrompt("Open open_post_composer for post_id " + post.id);
    element("plan-post").onclick = () => workspacePrompt("Open open_publication_calendar for post_id " + post.id);
    element("receipt").textContent = post.error_code ?? "";
    const url = post.external_url && URL.canParse(post.external_url) ? new URL(post.external_url) : null;
    if (post.status === "published" && url?.protocol === "https:" && !url.username && !url.password) {
      link.hidden = false;
      link.onclick = async () => {
        try {
          const result = await app.openLink({ url: url.href });
          if (result.isError) feedback.textContent = "Unable to open the publication link";
        } catch {
          feedback.textContent = "Unable to open the publication link";
        }
      };
    }
    feedback.textContent = "";
  } catch {
    if (id === detailRequest) feedback.textContent = "Unable to open this post";
  } finally {
    if (id === detailRequest) library.removeAttribute("aria-busy");
  }
}

  element("filter-toggle").onclick=()=>{
    element("filter-fields").hidden=!element("filter-fields").hidden;
    element("filter-toggle").setAttribute("aria-expanded",String(!element("filter-fields").hidden));
  };
element("reset-filters").onclick = () => {
  platforms.value = accounts.value = status.value = search.value = "";
  void load();
};
element("submit").onclick = () => void load();
search.onkeydown = event => {
  if (event.key === "Enter") void load();
};
platforms.onchange = accounts.onchange = status.onchange = () => void load();
more.onclick = () => { if (nextBefore) void load(nextBefore); };
element("back").onclick = () => {
  detailRequest++;
  detail.hidden = true;
  library.hidden = false;
  feedback.textContent = "";
  Array.from(posts.querySelectorAll<HTMLButtonElement>(".entry"))
    .find(button => button.dataset.post === lastOpened)?.focus({ preventScroll: true });
};

interface Workspace extends Pick<Page, "accounts" | "platforms"> {
  view: "accounts";
  intent?: string;
  can_save?: boolean;
  can_publish?: boolean;
}

function platformIcon() {
  const icon = document.createElement("span");
  icon.className = "platform-icon";
  icon.setAttribute("aria-hidden", "true");
  return icon;
}

async function workspacePrompt(prompt: string) {
  try {
    const result = await app.sendMessage({ role:"user", content:[{type:"text", text:prompt}] });
    if (result.isError) throw new Error();
  } catch {
    feedback.textContent = "Send this request in chat — " + prompt;
  }
}

const credentials: Record<string, [string, string]> = {
  x: ["", "User access token with tweet.read, tweet.write and users.read"],
  bluesky: ["HANDLE", "Bluesky app password"],
  mastodon: ["INSTANCE_HOSTNAME", "User access token with account read and status write access"],
  telegram: ["CHANNEL", "Telegram bot token"],
  discord: ["", "Discord incoming webhook URL"],
  slack: ["CHANNEL_LABEL", "Channel-bound incoming webhook URL"],
  wordpress: ["SITE_ID", "WordPress.com OAuth token with publishing access"],
  devto: ["", "Personal API key"],
  hashnode: ["PUBLICATION_ID", "Personal access token with publishing access"],
  tumblr: ["BLOG_NAME", "User OAuth token with write access"],
  medium: ["", "Existing legacy integration token"],
  ghost: ["GHOST_ADMIN_URL", "Admin API key"],
};

function showWorkspace(data: Workspace) {
  const overview = element("account-list");
  const picker = element("connect-help");
  const provider = element("workspace-connect-provider");
  overview.hidden = false;
  provider.hidden = element("workspace-profile").hidden = true;
  picker.hidden = data.intent !== "connect" && data.accounts.length > 0;
  element("picker-back").hidden = !data.accounts.length;
  element("picker-back").onclick = () => { picker.hidden = true; overview.hidden = false; };
  element("workspace-add").hidden = !data.accounts.length;
  element("workspace-add").onclick = () => {
    overview.hidden = true;
    picker.hidden = false;
    element("picker-back").focus({ preventScroll: true });
  };
  element("provider-back").onclick = () => {
    provider.hidden = true;
    overview.hidden = !!data.accounts.length;
    picker.hidden = false;
  };
  element("check-connection").onclick = () => element("workspace-refresh").click();
  const networksList = element("connect-networks");
  networksList.replaceChildren();
  for (const option of data.platforms) {
    const setup = credentials[option.id];
    if (!setup) continue;
    const [target, credential] = setup;
    const item = document.createElement("li");
    const card = document.createElement("button");
    card.type = "button";
    card.className = "connect-network";
    card.dataset.platform = option.id;
    const identity = document.createElement("span");
    identity.className = "workspace-identity";
    const name = document.createElement("strong");
    name.textContent = option.name;
    const description = document.createElement("small");
    const count = data.accounts.filter(account => account.platform === option.id).length;
    description.textContent = count ? count + " connected" : "Connect account";
    identity.append(name, description);
    const chevron = document.createElement("span");
    chevron.className = "workspace-chevron";
    card.append(platformIcon(), identity, chevron);
    card.onclick = () => {
      picker.hidden = overview.hidden = true;
      provider.hidden = false;
      const heading = element("connect-provider-heading");
      heading.dataset.platform = option.id;
      const title = document.createElement("h2");
      title.textContent = "Add " + option.name;
      heading.replaceChildren(platformIcon(), title);
      const guide = element("connect-guide");
      const steps = [credential, "Replace YOUR_USER_ID with the sub from your OAuth provider", ...(target ? ["Replace " + target + " with your " + target.toLowerCase().replaceAll("_", " ")] : [])];
      guide.replaceChildren(...steps.map((step, index) => {
        const row = document.createElement("li");
        const number = document.createElement("span");
        number.className = "connect-step-index";
        number.textContent = String(index + 1);
        row.append(number, index ? step : "Get your " + step);
        return row;
      }));
      element("connect-command").textContent =
        ["docker compose exec -e CP_OIDC_SUBJECT='YOUR_USER_ID' mcp node mcp-server/dist/accounts.js connect", option.id, target].filter(Boolean).join(" ");
      element("provider-back").focus({ preventScroll: true });
    };
    item.append(card);
    networksList.append(item);
  }
  element("workspace-refresh").onclick = async () => {
    const id = ++listRequest;
    try {
      const result = await app.callServerTool({name: "open_current_phase_workspace", arguments: {intent:"refresh"}});
      if (id !== listRequest) return;
      if (result.isError || result.structuredContent?.view !== "accounts") throw new Error("Missing accounts");
      showWorkspace(result.structuredContent as unknown as Workspace);
    } catch {
      if (id === listRequest) feedback.textContent = "Unable to refresh accounts";
    }
  };
  feedback.removeAttribute("aria-busy");
  library.removeAttribute("aria-busy");
  listRequest++;
  detailRequest++;
  library.hidden = detail.hidden = element("title").hidden = element("all-accounts").hidden = true;
  element("workspace").hidden = false;
  feedback.textContent = "";
  const count = data.accounts.length;
  element("count").hidden = !count;
  element("count").textContent = "Connected";
  element("hint").textContent = count ? "Select an account to see available actions" :
    "No accounts yet. Connect your first account on the server, then reopen this view";
  const networks = new Map(data.platforms.map(platform => [platform.id, platform.name]));
  const rows = data.accounts.map(account => {
    const row = document.createElement("li");
    const button = document.createElement("button");
    button.className = "workspace-account";
    button.dataset.platform = account.platform;
    const identity = document.createElement("span");
    identity.className = "workspace-identity";
    const name = document.createElement("strong");
    name.textContent = account.name;
    const platform = document.createElement("small");
    platform.textContent = networks.get(account.platform) ?? account.platform;
    identity.append(name, platform);
    const arrow = document.createElement("span");
    arrow.className = "workspace-chevron";
    const avatar = document.createElement("span");
    avatar.className = "workspace-avatar";
    const face = document.createElement("span");
    face.className = "workspace-avatar-face";
    face.textContent = Array.from(account.name.replace(/^@/, ""))[0]?.toUpperCase() ?? "";
    avatar.append(face, platformIcon());
    button.append(avatar, identity, arrow);
    button.onclick = () => {
      element("account-list").hidden = true;
      element("workspace-profile").hidden = false;
      const back = element("profile-back");
      back.onclick = () => {
        element("workspace-profile").hidden = true;
        element("account-list").hidden = false;
        feedback.textContent = "";
        button.focus({ preventScroll: true });
      };
      const heading = element("profile-heading");
      heading.dataset.platform = account.platform;
      const title = document.createElement("h2");
      title.textContent = account.name;
      const info = identity.cloneNode(false) as HTMLElement;
      info.append(title, platform.cloneNode(true));
      heading.replaceChildren(avatar.cloneNode(true), info, element("count").cloneNode(true));
      heading.lastElementChild!.removeAttribute("id");
      const actions = element("profile-actions");
      actions.replaceChildren();
      function add(icon: string, label: string, detail: string, invoke: () => void) {
        const button = document.createElement("button");
        button.className = "profile-action";
        const symbol = document.createElement("span");
        symbol.className = "action-icon " + icon;
        symbol.setAttribute("aria-hidden", "true");
        const copy = document.createElement("span");
        copy.className = "workspace-identity";
        const name = document.createElement("strong");
        name.textContent = label;
        const description = document.createElement("small");
        description.textContent = detail;
        copy.append(name, description);
        button.append(symbol, copy);
        button.onclick = invoke;
        actions.append(button);
      }
      const target = "account_id " + account.id;
      if (data.can_save) add("create", "Create a post", "Draft and edit new content", () =>
        workspacePrompt("Open open_post_composer for " + target));
      if (data.can_publish) add("calendar", "Plan a post", "Choose content and a time", () =>
        workspacePrompt("Prepare a post with open_post_composer for " + target + " and open its calendar for confirmation"));
      add("posts", "Drafts", "View saved posts", () => browse("draft"));
      add("calendar", "Calendar", "Plan the week", () =>
        workspacePrompt("Open the weekly calendar using open_publication_calendar for " + target));
      add("posts", "Published posts", "Review publication history", () => browse("published"));
      back.focus({ preventScroll: true });
    };
    const browse = async (status: string) => {
      const id = ++listRequest;
      feedback.setAttribute("aria-busy", "true");
      try {
        const result = await app.callServerTool({ name: "open_post_library", arguments: { account_id: account.id, status } });
        if (id !== listRequest) return;
        const page = result.structuredContent as unknown as Page;
        if (result.isError || !page?.posts || page.filters.account_id !== account.id) throw new Error("Missing page");
        renderPage(page, false);
        element("workspace").hidden = true;
        element("title").hidden = element("all-accounts").hidden = library.hidden = false;
        element("all-accounts").onclick = () => showWorkspace(data);
        element("all-accounts").focus({ preventScroll: true });
      } catch {
        if (id === listRequest) feedback.textContent = "Unable to load posts. Try again";
      } finally {
        if (id === listRequest) feedback.removeAttribute("aria-busy");
      }
    };
    row.append(button);
    return row;
  });
  element("destinations").replaceChildren(...rows);
}

app.ontoolresult = result => {
  if (!result.isError && result.structuredContent?.view === "accounts") {
    return showWorkspace(result.structuredContent as unknown as Workspace);
  }
  element("workspace").hidden = element("all-accounts").hidden = true;
  element("title").hidden = false;
  const page = result.structuredContent as unknown as Page | undefined;
  if (result.isError || !page?.posts) {
    feedback.textContent = "Unable to open the library";
    return;
  }
  feedback.removeAttribute("aria-busy");
  library.removeAttribute("aria-busy");
  listRequest++;
  detailRequest++;
  library.hidden = false;
  detail.hidden = true;
  more.disabled = false;
  renderPage(page, false);
};
void app.connect().catch(() => { feedback.textContent = "Unable to connect to the MCP host"; });
