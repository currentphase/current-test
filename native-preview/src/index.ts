import type { Platform } from "@current-phase/social-connectors";

type Action = "reply" | "repost" | "like" | "star" | "bookmark" | "share" | "more";
interface Layout {
  kind: "feed" | "message" | "article";
  actions?: readonly Action[];
  badge?: string;
}

export const layouts = {
  x: { kind: "feed", actions: ["reply", "repost", "like", "bookmark", "share"] },
  bluesky: { kind: "feed", actions: ["reply", "repost", "like", "bookmark", "more"] },
  mastodon: { kind: "feed", actions: ["reply", "repost", "star", "bookmark", "more"] },
  tumblr: { kind: "feed", actions: ["reply", "share", "repost", "like"] },
  slack: { kind: "message", badge: "APP" },
  telegram: { kind: "message" },
  discord: { kind: "message", badge: "BOT" },
  wordpress: { kind: "article" },
  devto: { kind: "article" },
  hashnode: { kind: "article" },
  medium: { kind: "article" },
  ghost: { kind: "article" },
} satisfies Record<Platform, Layout>;

const paths: Record<Action, string> = {
  reply: "M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l2.5-3.5A7.5 7.5 0 1 1 20 11.5Z",
  repost: "m4 8 3-3 3 3M7 5v10a3 3 0 0 0 3 3h7m3-2-3 3-3-3m3 3V9a3 3 0 0 0-3-3h-3",
  like: "M12 20 4.8 12.8C-1 7 7 2 12 8c5-6 13-1 7.2 4.8L12 20Z",
  star: "m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9L12 3Z",
  bookmark: "M6 4h12v16l-6-4-6 4V4Z",
  share: "M12 15V3m-4 4 4-4 4 4M5 11v9h14v-9",
  more: "M5 12h.1m6.9 0h.1m6.9 0h.1",
};

export class NativePreview {
  private platform?: Platform;
  private name = "";
  private readonly doc: Document;

  constructor(
    private readonly root: HTMLElement,
    private readonly title: HTMLElement,
    private readonly text: HTMLElement,
  ) {
    const doc = root.ownerDocument;
    this.doc = doc;
    root.classList.add("native-preview", "publication");
    title.classList.add("np-title");
    text.classList.add("np-text");
  }

  private make(tag: string, style: string, ...children: (Node | string)[]) {
    const node = this.doc.createElement(tag);
    node.className = style;
    node.append(...children);
    return node;
  }

  private avatar(platform: Platform) {
    const initials = Array.from(this.name).slice(0, 2).join("").toUpperCase();
    const avatar = this.make("span", "native-avatar np-avatar", this.make("span", "avatar-initials", initials));
    avatar.setAttribute("aria-hidden", "true");
    if (platform === "slack") {
      avatar.dataset.platform = platform;
      avatar.replaceChildren(this.make("span", "platform-symbol"));
    }
    return avatar;
  }

  private identity(platform: Platform, badge?: string) {
    const name = this.make("strong", "np-name", platform === "slack" ? "Current Phase" : this.name);
    const copy = this.make("div", "identity-copy", name);
    if (badge) copy.append(this.make("span", "app-label np-badge", badge));
    if (platform === "slack") copy.append(this.make("small", "", this.name));
    if (["x", "bluesky", "mastodon"].includes(platform) && this.name) {
      copy.append(this.make("small", "", this.name.startsWith("@") ? this.name : "@" + this.name));
    }
    return copy;
  }

  private telegramMeta() {
    const views = this.make("span", "telegram-views");
    views.setAttribute("aria-label", "Views available after publishing");
    const ns = "http://www.w3.org/2000/svg";
    const eye = this.doc.createElementNS(ns, "svg");
    eye.setAttribute("viewBox", "0 0 24 24");
    eye.setAttribute("width", "15");
    eye.setAttribute("height", "15");
    eye.setAttribute("fill", "none");
    eye.setAttribute("stroke", "currentColor");
    eye.setAttribute("stroke-width", "1.6");
    eye.setAttribute("aria-hidden", "true");
    const outline = this.doc.createElementNS(ns, "path");
    outline.setAttribute("d", "M2 12s3.7-6 10-6 10 6 10 6-3.7 6-10 6S2 12 2 12Z");
    const pupil = this.doc.createElementNS(ns, "circle");
    pupil.setAttribute("cx", "12");
    pupil.setAttribute("cy", "12");
    pupil.setAttribute("r", "2.5");
    eye.append(outline, pupil);
    views.append(eye, "—");
    const now = new Date();
    const time = this.doc.createElement("time");
    time.title = "Preview time";
    time.dateTime = now.toISOString();
    time.textContent = new Intl.DateTimeFormat(undefined, {hour:"2-digit", minute:"2-digit", hour12:false}).format(now);
    return this.make("div", "telegram-post-meta", views, time);
  }

  update(account?: { platform: Platform; name: string }) {
    const platform = account?.platform;
    const name = account?.name ?? "";
    if (platform === this.platform && this.name === name && this.root.dataset.layout) return;
    this.platform = platform;
    this.name = name;
    const layout: Layout | undefined = platform && layouts[platform];
    this.root.dataset.layout = layout?.kind ?? "empty";
    this.root.dataset.network = platform ?? "";
    this.title.hidden = layout?.kind !== "article";
    const body = this.make("div", "native-body", this.text);
    const placeholder = (value: string) => {
      if (this.text.tagName === "TEXTAREA") this.text.setAttribute("placeholder", value);
    };
    if (!platform || !layout) {
      this.root.replaceChildren(this.title, this.make("article", "native", body));
      return;
    }
    const identity = this.identity(platform, layout.badge);
    let node: HTMLElement;
    if (platform === "telegram") {
      placeholder("Write a channel message");
      const bubble = this.make("div", "telegram-bubble np-telegram-message", identity, body, this.telegramMeta());
      node = this.make("article", "native message-telegram", bubble);
    } else if (layout.kind === "message") {
      placeholder("Write a message");
      node = this.make("article", "native message-" + platform, this.avatar(platform), this.make("div", "", identity, body));
    } else {
      const header = this.make("div", "native-identity np-identity", this.avatar(platform), identity);
      if (layout.kind === "article") {
        placeholder(platform === "wordpress" ? "Start writing your article" : platform === "devto" ?
          "Write your article in Markdown" : platform === "ghost" ? "Start writing your post" : "Tell your story");
        const title = this.make("div", "article-title", this.title);
        body.className = "article-body";
        node = this.make("article", "native article article-" + platform);
        if (platform === "devto") node.append(header, title, body);
        else node.append(title, header, body);
      } else {
        placeholder("Write your post");
        const actions = this.make("div", "publication-interactions np-actions", ...(layout.actions ?? []).map(action => this.icon(action)));
        actions.setAttribute("aria-hidden", "true");
        node = this.make("article", "native feed-" + platform, header, body, actions);
      }
    }
    this.root.replaceChildren(node);
    if (this.title.hidden) this.root.prepend(this.title);
  }

  private icon(action: Action) {
    const ns = "http://www.w3.org/2000/svg";
    const icon = this.root.ownerDocument.createElementNS(ns, "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("fill", "none");
    icon.setAttribute("stroke", "currentColor");
    icon.setAttribute("stroke-width", "1.6");
    icon.setAttribute("stroke-linecap", "round");
    icon.setAttribute("stroke-linejoin", "round");
    const path = this.root.ownerDocument.createElementNS(ns, "path");
    path.setAttribute("d", paths[action]);
    icon.append(path);
    return icon;
  }
}
