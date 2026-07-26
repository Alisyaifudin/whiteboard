/**
 * Formats an epoch millisecond timestamp as a relative time string using Temporal.
 * Examples: "just now", "2 minutes ago", "3 hours ago", "yesterday", "5 days ago"
 */

// eslint-disable-next-line @typescript-eslint/no-unused-vars
import type { Temporal as TemporalType } from "temporal-polyfill";

declare global {
  // Temporal is globally available via the polyfill import in main.tsx
  const Temporal: typeof TemporalType;
}

export function formatRelativeTime(epochMs: number): string {
  if (!Number.isFinite(epochMs) || epochMs <= 0) {
    return "unknown";
  }

  const now = Temporal.Now.instant().epochMilliseconds;
  const diffMs = now - epochMs;

  // Future dates
  if (diffMs < 0) {
    return "just now";
  }

  const seconds = Math.floor(diffMs / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (minutes < 1) return "Just now";
  if (minutes === 1) return "1 minute ago";
  if (minutes < 60) return `${minutes} minutes ago`;
  if (hours === 1) return "1 hour ago";
  if (hours < 24) return `${hours} hours ago`;
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;

  // Fall back to date for older items
  try {
    const instant = Temporal.Instant.fromEpochMilliseconds(epochMs);
    const zdt = instant.toZonedDateTimeISO(
      Temporal.Now.timeZoneId()
    );
    return zdt.toPlainDate().toString();
  } catch {
    return "unknown";
  }
}
