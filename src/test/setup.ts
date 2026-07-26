import "fake-indexeddb/auto";
import "@testing-library/jest-dom";

// Polyfill Temporal globally for tests.
// temporal-polyfill is ESM-only and may not initialize in happy-dom.
// Provide a minimal mock that format-time.test.ts can override.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = globalThis as any;
if (typeof g.Temporal === "undefined") {
  const mockInstant = {
    epochMilliseconds: Date.now(),
    toZonedDateTimeISO: (_tz: string) => ({
      toPlainDate: () => ({
        toString: () => new Date(mockInstant.epochMilliseconds).toISOString().slice(0, 10),
      }),
    }),
  };
  g.Temporal = {
    Now: {
      instant: () => mockInstant,
      timeZoneId: () => "UTC",
    },
    Instant: {
      fromEpochMilliseconds: (ms: number) => ({
        epochMilliseconds: ms,
        toZonedDateTimeISO: (_tz: string) => ({
          toPlainDate: () => ({
            toString: () => new Date(ms).toISOString().slice(0, 10),
          }),
        }),
      }),
    },
  };
}
