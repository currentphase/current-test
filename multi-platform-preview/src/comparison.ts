import type { Platform } from "@current-phase/social-connectors";
import { capabilities, measureText, platforms } from "@current-phase/social-connectors/text";

export interface ComparisonInput {
  readonly text: string;
  readonly title: string;
  readonly accountId?: string;
  readonly accounts: readonly { id: string; platform: Platform; name: string }[];
}

export function compareDestinations(input: ComparisonInput) {
  const title = input.title.trim();
  const text = input.text.trim();
  return platforms.map(platform => {
    const { name, titleLimit } = capabilities[platform];
    const matches = input.accounts.filter(account => account.platform === platform);
    const account = matches.find(item => item.id === input.accountId) ??
      (matches.length === 1 ? matches[0] : undefined);
    const { count, limit, valid, bytes } = measureText(platform, text);
    const issues: string[] = [];
    if (!text) issues.push("Add text");
    else if (count > limit) issues.push("Text too long");
    else if (bytes !== undefined && bytes > 3000) issues.push(`${bytes} / 3000 bytes`);
    else if (!valid) issues.push("Text contains unsupported characters");
    if (titleLimit) {
      if (!title) issues.push("Add a title");
      else if (title.length > titleLimit) issues.push(`Title exceeds ${titleLimit} characters`);
      else if (/[\r\n]/.test(title)) issues.push("Use a single-line title");
    }
    return {
      platform,
      name,
      accountName: account?.name ?? name,
      text,
      title: titleLimit ? title : "",
      count,
      limit,
      issues,
    };
  });
}
