import { App } from "@modelcontextprotocol/ext-apps/app-with-deps";
import type { MediaAsset, MediaQuery } from "../src/model.js";

interface Page {
  assets: MediaAsset[];
  filters: Pick<MediaQuery, "search" | "mime_type">;
  next_before: string | null;
}

const app = new App({ name: "Current Phase Media Library", version: "0.1.0" });
const element = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const images = element("images");
const search = element<HTMLInputElement>("search");
const format = element<HTMLSelectElement>("format");
const feedback = element("feedback");
const more = element<HTMLButtonElement>("more");
const shortDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

let next: string | null = null;
let query: Page["filters"] = {};
let request = 0;

function card(asset: MediaAsset, thumbnail?: string) {
  const li = document.createElement("li");
  li.dataset.asset = asset.id;
  const details = document.createElement("details");
  details.className = "asset";
  const summary = document.createElement("summary");
  const frame = document.createElement("span");
  frame.className = "preview";
  const type = asset.mime_type.split("/")[1]?.toUpperCase() ?? "Image";
  if (thumbnail && /^[a-zA-Z0-9+/]+={0,2}$/.test(thumbnail)) {
    const img = document.createElement("img");
    img.alt = "";
    img.loading = "lazy";
    img.src = `data:image/webp;base64,${thumbnail}`;
    frame.append(img);
  } else frame.textContent = type;
  const name = document.createElement("span");
  name.className = "asset-name";
  name.textContent = asset.name;
  summary.append(frame, name);

  const metadata = document.createElement("div");
  metadata.className = "metadata";
  const dimensions = document.createElement("p");
  dimensions.textContent = `${type} · ${asset.width} × ${asset.height} · ${Math.max(1, Math.round(asset.size / 1024))} KiB`;
  const added = document.createElement("p");
  added.textContent = shortDate.format(new Date(asset.created_at));
  metadata.append(dimensions, added);
  details.append(summary, metadata);
  li.append(details);
  return li;
}

function render(page: Page, thumbnails: Record<string, string>, append: boolean) {
  if (!append) {
    query = page.filters;
    images.replaceChildren();
  }
  const ids = new Set(Array.from(images.children, child => (child as HTMLElement).dataset.asset));
  images.append(...page.assets.filter(asset => !ids.has(asset.id)).map(asset => card(asset, thumbnails[asset.id])));
  next = page.next_before;
  more.hidden = !next;
  more.disabled = false;
  feedback.textContent = images.children.length ? "" : query.search || query.mime_type
    ? "No matching images" : "Import an image with the Current Phase media CLI";
}

async function load(before?: string) {
  const id = ++request;
  more.setAttribute("aria-busy", "true");
  more.disabled = true;
  try {
    const result = await app.callServerTool({
      name: "open_media_library",
      arguments: before ? { ...query, before } : {
        search: search.value.trim() || undefined, mime_type: format.value || undefined,
      },
    });
    if (id !== request) return;
    const page = result.structuredContent as unknown as Page | undefined;
    if (result.isError || !page?.assets) throw new Error("Missing images");
    render(page, (result._meta?.thumbnails ?? {}) as Record<string, string>, Boolean(before));
  } catch {
    if (id === request) {
      feedback.textContent = "Unable to load images. Try again";
      more.disabled = false;
    }
  } finally {
    if (id === request) more.removeAttribute("aria-busy");
  }
}

element("submit").onclick = () => void load();
search.onkeydown = event => { if (event.key === "Enter") void load(); };
format.onchange = () => void load();
more.onclick = () => { if (next) void load(next); };

app.ontoolresult = result => {
  more.removeAttribute("aria-busy");
  const page = result.structuredContent as unknown as Page | undefined;
  if (result.isError || !page?.assets) {
    feedback.textContent = "Unable to open the media library";
    return;
  }
  request++;
  element("library").hidden = false;
  search.value = page.filters.search ?? "";
  format.value = page.filters.mime_type ?? "";
  render(page, (result._meta?.thumbnails ?? {}) as Record<string, string>, false);
};
void app.connect().catch(() => { feedback.textContent = "Unable to connect to the MCP host"; });
