import { describe, it, expect, beforeEach } from "vitest";
import { formatRelativeTime } from "../format-time";

// Helper to mock the current time by patching the return value of Temporal.Now.instant()
// The global mock (from test setup) returns the same object every time.
function mockNow(epochMs: number) {
  const instant = Temporal.Now.instant();
  (instant as { epochMilliseconds: number }).epochMilliseconds = epochMs;
}

describe("formatRelativeTime", () => {
  beforeEach(() => {
    // Reset to a known time
    mockNow(Date.now());
  });

  describe("edge cases", () => {
    it("should return 'unknown' for NaN", () => {
      expect(formatRelativeTime(NaN)).toBe("unknown");
    });

    it("should return 'unknown' for Infinity", () => {
      expect(formatRelativeTime(Infinity)).toBe("unknown");
    });

    it("should return 'unknown' for -Infinity", () => {
      expect(formatRelativeTime(-Infinity)).toBe("unknown");
    });

    it("should return 'unknown' for 0", () => {
      expect(formatRelativeTime(0)).toBe("unknown");
    });

    it("should return 'unknown' for negative values", () => {
      expect(formatRelativeTime(-100)).toBe("unknown");
    });

    it("should return 'just now' for future dates", () => {
      mockNow(1000);
      expect(formatRelativeTime(2000)).toBe("just now");
    });
  });

  describe("relative times", () => {
    it("should return 'Just now' for less than 1 minute", () => {
      mockNow(69_000);
      expect(formatRelativeTime(10_000)).toBe("Just now");
    });

    it("should return '1 minute ago'", () => {
      mockNow(70_000);
      expect(formatRelativeTime(10_000)).toBe("1 minute ago");
    });

    it("should return '2 minutes ago'", () => {
      mockNow(130_000);
      expect(formatRelativeTime(10_000)).toBe("2 minutes ago");
    });

    it("should return '59 minutes ago'", () => {
      mockNow(3_550_000);
      expect(formatRelativeTime(10_000)).toBe("59 minutes ago");
    });

    it("should return '1 hour ago'", () => {
      mockNow(3_610_000);
      expect(formatRelativeTime(10_000)).toBe("1 hour ago");
    });

    it("should return '3 hours ago'", () => {
      mockNow(10_810_000);
      expect(formatRelativeTime(10_000)).toBe("3 hours ago");
    });

    it("should return 'yesterday'", () => {
      const oneDayMs = 86_400_000;
      mockNow(oneDayMs + 10_000);
      expect(formatRelativeTime(10_000)).toBe("yesterday");
    });

    it("should return '5 days ago'", () => {
      const fiveDaysMs = 5 * 86_400_000;
      mockNow(fiveDaysMs + 10_000);
      expect(formatRelativeTime(10_000)).toBe("5 days ago");
    });

    it("should return date string for 30+ days ago", () => {
      const thirtyDaysMs = 30 * 86_400_000;
      mockNow(thirtyDaysMs + 10_000);
      const result = formatRelativeTime(10_000);
      expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });

  describe("boundary conditions", () => {
    it("should handle exactly 60 seconds as 1 minute", () => {
      mockNow(70_000);
      expect(formatRelativeTime(10_000)).toBe("1 minute ago");
    });

    it("should handle exactly 3600 seconds as 1 hour", () => {
      mockNow(3_610_000);
      expect(formatRelativeTime(10_000)).toBe("1 hour ago");
    });

    it("should handle exactly 86400 seconds as yesterday", () => {
      const oneDayMs = 86_400_000;
      mockNow(oneDayMs + 10_000);
      expect(formatRelativeTime(10_000)).toBe("yesterday");
    });
  });
});
