import { DeliveryError, type Platform, type PostContent } from "@current-phase/social-connectors";
import { capabilities, measureText, validateText, validateTitle } from "@current-phase/social-connectors/text";

export interface QualityIssue {
  field: "account" | "text" | "title" | "schedule" | "post";
  code: string;
  message: string;
  severity: "error" | "warning";
}

export interface QualityReport {
  post_id: string | null;
  platform: Platform | null;
  destination: string | null;
  excerpt: string | null;
  ready: boolean;
  text: { count: number; limit: number; bytes?: number } | null;
  title: { count: number; limit: number } | null;
  issues: QualityIssue[];
  preview?: { text: string; title?: string };
}

export interface CheckInput {
  content: PostContent;
  account: { name: string; platform: Platform } | undefined;
  post_id?: string;
  status?: string;
  publish_at?: string;
}

export class TechnicalQualityCheck {
  check(input: CheckInput, now = new Date()): QualityReport {
    const { platform, text, title } = input.content;
    const issues: QualityIssue[] = [];
    if (!input.account) {
      issues.push({ field: "account", code: "ACCOUNT_UNAVAILABLE", message: "Choose an active account", severity: "error" });
    } else if (input.account.platform !== platform) {
      issues.push({ field: "account", code: "PLATFORM_MISMATCH", message: "The account belongs to another platform", severity: "error" });
    }
    const { count, limit, bytes } = measureText(platform, text);
    const titleLimit = capabilities[platform].titleLimit;
    for (const [field, validate] of [
      ["text", () => validateText(platform, text)],
      ["title", () => validateTitle(platform, title)],
    ] as const) {
      try {
        validate();
      } catch (error) {
        if (!(error instanceof DeliveryError)) throw error;
        issues.push({ field, code: error.code, message: error.message, severity: "error" });
      }
    }
    if (input.publish_at && !(Date.parse(input.publish_at) > now.getTime())) {
      issues.push(input.status === "scheduled"
        ? { field: "schedule", code: "SCHEDULE_DUE", message: "The scheduled time has arrived. Check the delivery status", severity: "warning" }
        : { field: "schedule", code: "INVALID_SCHEDULE", message: "Choose a future publication time", severity: "error" });
    }
    if (input.status && input.status !== "draft" && input.status !== "scheduled") {
      issues.push({
        field: "post", code: "POST_NOT_EDITABLE",
        message: "This post is no longer a draft or a scheduled publication", severity: "error",
      });
    }
    return {
      preview: { text, title },
      post_id: input.post_id ?? null,
      platform,
      destination: input.account?.name ?? null,
      excerpt: (title || text).trim().split(/\r?\n/, 1)[0]?.slice(0, 100).toWellFormed() || null,
      ready: !issues.some(issue => issue.severity === "error"),
      text: { count, limit, ...(bytes === undefined ? {} : { bytes }) },
      title: titleLimit ? { count: title?.trim().length ?? 0, limit: titleLimit } : null,
      issues,
    };
  }

  unavailable(id: string): QualityReport {
    return {
      post_id: id, platform: null, destination: null, excerpt: null, ready: false, text: null, title: null,
      issues: [{ field: "post", code: "POST_NOT_FOUND", message: "Post unavailable", severity: "error" }],
    };
  }
}
