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
  const id = ++listRequest;
  const filters = before ? query : {
    search: search.value.trim() || undefined,
    platform: platforms.value || undefined,
    account_id: accounts.value || undefined,
    status: status.value || undefined,
  };
  feedback.textContent = "Loading posts…";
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
    if (id === listRequest) more.disabled = false;
  }
}

async function openPost(postId: string) {
  const id = ++detailRequest;
  lastOpened = postId;
  library.hidden = true;
  detail.hidden = false;
  element("back").focus();
  element("detail-heading").textContent = "Post";
  for (const field of ["detail-meta", "body", "receipt"]) element(field).textContent = "";
  link.hidden = true;
  feedback.textContent = "Opening post…";
  try {
    const result = await app.callServerTool({ name: "get_publication_delivery", arguments: { post_id: postId } });
    if (id !== detailRequest) return;
    const post = result.structuredContent?.post as LibraryPost | undefined;
    if (result.isError || !post || post.id !== postId) throw new Error("Missing post");
    element("detail-heading").textContent = post.content.title ?? "Post";
    element("detail-meta").textContent = [destination(post), statusLabel(post.status), timeLabel(post)].filter(Boolean).join(" · ");
    element("body").textContent = post.content.text;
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
    .find(button => button.dataset.post === lastOpened)?.focus();
};

interface Workspace extends Pick<Page, "accounts" | "platforms"> {
  view: "accounts";
  intent?: string;
}

function platformIcon() {
  const icon = document.createElement("span");
  icon.className = "platform-icon";
  icon.setAttribute("aria-hidden", "true");
  return icon;
}

function showWorkspace(data: Workspace) {
  element("connect-help").hidden = data.intent !== "connect" && data.accounts.length > 0;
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
  listRequest++;
  detailRequest++;
  library.hidden = detail.hidden = element("title").hidden = element("all-accounts").hidden = true;
  element("workspace").hidden = false;
  feedback.textContent = "";
  const count = data.accounts.length;
  element("count").hidden = !count;
  element("count").textContent = count + " connected";
  element("hint").textContent = count ? "Select an account to see its posts" :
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
    button.append(platformIcon(), identity, arrow);
    button.onclick = async () => {
      const id = ++listRequest;
      feedback.textContent = "Loading posts…";
      try {
        const result = await app.callServerTool({ name: "open_post_library", arguments: { account_id: account.id } });
        if (id !== listRequest) return;
        const page = result.structuredContent as unknown as Page;
        if (result.isError || !page?.posts || page.filters.account_id !== account.id) throw new Error("Missing page");
        renderPage(page, false);
        element("workspace").hidden = true;
        element("title").hidden = element("all-accounts").hidden = library.hidden = false;
        element("all-accounts").onclick = () => showWorkspace(data);
        element("all-accounts").focus();
      } catch {
        if (id === listRequest) feedback.textContent = "Unable to load posts. Try again";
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
  listRequest++;
  detailRequest++;
  library.hidden = false;
  detail.hidden = true;
  more.disabled = false;
  renderPage(page, false);
};
void app.connect().catch(() => { feedback.textContent = "Unable to connect to the MCP host"; });
