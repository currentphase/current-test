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
  private readonly identity: HTMLElement;
  private readonly message: HTMLElement;
  private readonly previewTime: HTMLTimeElement;
  private readonly name: HTMLElement;
  private readonly avatar: HTMLElement;
  private readonly badge: HTMLElement;
  private readonly actions: HTMLElement;
  private platform?: Platform;

  constructor(
    private readonly root: HTMLElement,
    private readonly title: HTMLElement,
    private readonly text: HTMLElement,
  ) {
    const doc = root.ownerDocument;
    this.identity = doc.createElement("div");
    this.identity.className = "np-identity";
    this.avatar = doc.createElement("span");
    this.avatar.className = "np-avatar";
    this.avatar.setAttribute("aria-hidden", "true");
    this.name = doc.createElement("strong");
    this.name.className = "np-name";
    this.badge = doc.createElement("span");
    this.badge.className = "np-badge";
    this.identity.append(this.avatar, this.name, this.badge);
    this.message = doc.createElement("div");
    this.message.className = "np-telegram-message";
    this.previewTime = doc.createElement("time");
    this.previewTime.className = "np-telegram-time";
    this.previewTime.title = "Preview time";
    this.actions = doc.createElement("div");
    this.actions.className = "np-actions";
    this.actions.setAttribute("aria-hidden", "true");
    root.classList.add("native-preview");
    title.classList.add("np-title");
    text.classList.add("np-text");
    root.replaceChildren(title, this.identity, text, this.actions);
  }

  update(account?: { platform: Platform; name: string }) {
    this.name.textContent = account?.name ?? "Choose an account";
    this.avatar.textContent = Array.from(account?.name.trim() ?? "").slice(0, 2).join("").toUpperCase();
    const platform = account?.platform;
    if (platform === this.platform && this.root.dataset.layout) return;
    if (platform === "telegram") {
      const now = new Date();
      this.previewTime.dateTime = now.toISOString();
      this.previewTime.textContent = new Intl.DateTimeFormat(undefined, {
        hour: "2-digit", minute: "2-digit", hour12: false,
      }).format(now);
      this.message.append(this.identity, this.text, this.previewTime);
      this.root.insertBefore(this.message, this.actions);
    } else if (this.platform === "telegram") {
      this.message.replaceWith(this.identity, this.text);
    }
    this.platform = platform;
    const layout: Layout | undefined = platform && layouts[platform];
    this.root.dataset.layout = layout?.kind ?? "empty";
    this.root.dataset.network = platform ?? "";
    this.title.hidden = layout?.kind !== "article";
    if (this.text.tagName === "TEXTAREA") {
      (this.text as HTMLTextAreaElement).placeholder = layout?.kind === "article"
        ? "Write your article in Markdown"
        : "Write your post";
    }
    this.badge.textContent = layout?.badge ?? "";
    this.badge.hidden = !layout?.badge;
    this.actions.replaceChildren(...(layout?.actions ?? []).map(action => this.icon(action)));
    this.actions.hidden = !layout?.actions?.length;
  }

  private icon(action: Action) {
    const ns = "http://www.w3.org/2000/svg";
    const icon = this.root.ownerDocument.createElementNS(ns, "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    const path = this.root.ownerDocument.createElementNS(ns, "path");
    path.setAttribute("d", paths[action]);
    icon.append(path);
    return icon;
  }
}
