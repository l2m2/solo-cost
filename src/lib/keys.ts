import type { KeyboardEvent } from "react";

// Keycaps are key names, not prose, so they stay out of i18n.
export const SUBMIT_SHORTCUT = navigator.userAgent.includes("Mac") ? "⌘↵" : "Ctrl ↵";

export function isSubmitShortcut(e: KeyboardEvent): boolean {
  return (e.metaKey || e.ctrlKey) && e.key === "Enter";
}
