import type { Email, InboxTab } from "./types";

// Tabs are filters calculated from an email's status, so each email is in exactly one.
export function inboxTab(email: Email): InboxTab {
  if (email.replyState === "needed" || email.linkState === "undecided" || email.timeBar?.status === "open") {
    return "action";
  }
  return email.linkState === "linked" ? "filed" : "not_relevant";
}
