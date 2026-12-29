import { NativePreview } from "@current-phase/native-preview";
import { compareDestinations, type ComparisonInput } from "./comparison.js";

export { compareDestinations, type ComparisonInput };

export class MultiPlatformPreview {
  private cards?: Map<string, ComparisonCard>;

  constructor(private readonly root: HTMLElement) {}

  update(input: ComparisonInput) {
    const destinations = compareDestinations(input);
    if (!this.cards) {
      this.cards = new Map(destinations.map(item =>
        [item.platform, new ComparisonCard(this.root, item.platform, item.name)]));
    }
    for (const item of destinations) this.cards.get(item.platform)?.update(item);
  }
}

class ComparisonCard {
  private readonly native: NativePreview;
  private readonly title: HTMLElement;
  private readonly text: HTMLElement;
  private readonly counter: HTMLElement;
  private readonly warning: HTMLElement;

  constructor(root: HTMLElement, platform: string, label: string) {
    const doc = root.ownerDocument;
    const card = doc.createElement("article");
    card.className = "mp-card";
    card.dataset.platform = platform;
    const header = doc.createElement("div");
    header.className = "mp-header";
    const mark = doc.createElement("span");
    mark.className = "mp-mark";
    mark.setAttribute("aria-hidden", "true");
    const name = doc.createElement("h2");
    name.textContent = label;
    this.counter = doc.createElement("span");
    this.counter.className = "mp-counter";
    header.append(mark, name, this.counter);

    const publication = doc.createElement("div");
    this.title = doc.createElement("div");
    this.text = doc.createElement("div");
    this.native = new NativePreview(publication, this.title, this.text);
    this.warning = doc.createElement("p");
    this.warning.className = "mp-warning";
    card.append(header, publication, this.warning);
    root.append(card);
  }

  update(item: ReturnType<typeof compareDestinations>[number]) {
    this.native.update({ platform: item.platform, name: item.accountName });
    this.title.textContent = item.title || "Article title";
    this.text.textContent = item.text || "Post text";
    this.counter.textContent = `${item.count} / ${item.limit}`;
    this.warning.hidden = item.issues.length === 0;
    this.warning.textContent = item.issues.join(" · ");
  }
}
