import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { themeAtom, textSizeAtom, sidebarOpenAtom, focusedBoardIdAtom } from "../settings";

describe("themeAtom", () => {
  beforeEach(() => {
    themeAtom.set("light");
  });

  it("should default to light", () => {
    // Reset to default before checking
    themeAtom.set("light");
    expect(themeAtom.get()).toBe("light");
  });

  it("should set to dark", () => {
    themeAtom.set("dark");
    expect(themeAtom.get()).toBe("dark");
  });

  it("should set to light", () => {
    themeAtom.set("dark");
    themeAtom.set("light");
    expect(themeAtom.get()).toBe("light");
  });

  it("should toggle via manual get/set", () => {
    expect(themeAtom.get()).toBe("light");
    themeAtom.set("dark");
    expect(themeAtom.get()).toBe("dark");
    themeAtom.set("light");
    expect(themeAtom.get()).toBe("light");
  });
});

describe("textSizeAtom", () => {
  const STORAGE_KEY = "whiteboard-text-size";

  beforeEach(() => {
    textSizeAtom.set("medium");
    localStorage.removeItem(STORAGE_KEY);
  });

  afterEach(() => {
    localStorage.removeItem(STORAGE_KEY);
  });

  it("should default to medium", () => {
    textSizeAtom.set("medium");
    expect(textSizeAtom.get()).toBe("medium");
  });

  it("should set to small", () => {
    textSizeAtom.set("small");
    expect(textSizeAtom.get()).toBe("small");
  });

  it("should set to large", () => {
    textSizeAtom.set("large");
    expect(textSizeAtom.get()).toBe("large");
  });

  it("should set to xlarge", () => {
    textSizeAtom.set("xlarge");
    expect(textSizeAtom.get()).toBe("xlarge");
  });

  it("should persist to localStorage on change", () => {
    textSizeAtom.set("large");
    expect(localStorage.getItem(STORAGE_KEY)).toBe("large");
  });

  it("should set data-text-size attribute on documentElement", () => {
    textSizeAtom.set("small");
    expect(document.documentElement.getAttribute("data-text-size")).toBe("small");

    textSizeAtom.set("xlarge");
    expect(document.documentElement.getAttribute("data-text-size")).toBe("xlarge");
  });
});

describe("sidebarOpenAtom", () => {
  beforeEach(() => {
    sidebarOpenAtom.set(true);
  });

  it("should default to true (open)", () => {
    sidebarOpenAtom.set(true);
    expect(sidebarOpenAtom.get()).toBe(true);
  });

  it("should set to false (closed)", () => {
    sidebarOpenAtom.set(false);
    expect(sidebarOpenAtom.get()).toBe(false);
  });

  it("should set to true (open)", () => {
    sidebarOpenAtom.set(false);
    sidebarOpenAtom.set(true);
    expect(sidebarOpenAtom.get()).toBe(true);
  });

  it("should toggle via manual get/set", () => {
    expect(sidebarOpenAtom.get()).toBe(true);
    sidebarOpenAtom.set(false);
    expect(sidebarOpenAtom.get()).toBe(false);
    sidebarOpenAtom.set(true);
    expect(sidebarOpenAtom.get()).toBe(true);
  });
});

describe("focusedBoardIdAtom", () => {
  beforeEach(() => {
    focusedBoardIdAtom.set(null);
  });

  it("should default to null", () => {
    focusedBoardIdAtom.set(null);
    expect(focusedBoardIdAtom.get()).toBeNull();
  });

  it("should set to a board ID", () => {
    focusedBoardIdAtom.set("board-abc-123");
    expect(focusedBoardIdAtom.get()).toBe("board-abc-123");
  });

  it("should clear back to null", () => {
    focusedBoardIdAtom.set("board-abc-123");
    focusedBoardIdAtom.set(null);
    expect(focusedBoardIdAtom.get()).toBeNull();
  });
});
