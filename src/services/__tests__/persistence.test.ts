import { describe, it, expect, beforeEach } from "vitest";
import { Context, Effect } from "effect";
import {
  Persistence,
  PersistenceTest,
  makeTestPersistence,
  makeTestState,
  DEFAULT_PREFS,
  DEFAULT_BOARD_COLOR,
  DEFAULT_GRID_PATTERN,
} from "../persistence";
import { makeRuntime } from "../runtime";

describe("persistence (test layer, direct service)", () => {
  let svc: ReturnType<typeof makeTestPersistence>["service"];
  let state: ReturnType<typeof makeTestState>;

  beforeEach(() => {
    const built = makeTestPersistence();
    state = built.state;
    svc = built.service;
  });

  describe("prefs", () => {
    it("returns defaults when empty", async () => {
      expect(await Effect.runPromise(svc.loadPrefs)).toEqual(DEFAULT_PREFS);
    });

    it("merges partial updates onto existing prefs", async () => {
      await Effect.runPromise(svc.savePrefs({ enhanceInk: true }));
      expect((await Effect.runPromise(svc.loadPrefs)).enhanceInk).toBe(true);
      expect((await Effect.runPromise(svc.loadPrefs)).theme).toBe(DEFAULT_PREFS.theme);

      await Effect.runPromise(svc.savePrefs({ theme: "dark" }));
      expect((await Effect.runPromise(svc.loadPrefs)).theme).toBe("dark");
      expect((await Effect.runPromise(svc.loadPrefs)).enhanceInk).toBe(true);
    });
  });

  describe("boards", () => {
    it("creates a board with meta + index entry", async () => {
      const b = await Effect.runPromise(svc.createBoard("My board"));
      expect(b.title).toBe("My board");
      expect(b.id).toBeTruthy();
      expect(await Effect.runPromise(svc.loadBoardIndex)).toHaveLength(1);
      expect((await Effect.runPromise(svc.loadBoardIndex))[0].id).toBe(b.id);
      expect((await Effect.runPromise(svc.loadBoardMeta(b.id))).title).toBe("My board");
    });

    it("patches title and bumps updatedAt", async () => {
      const b = await Effect.runPromise(svc.createBoard("A"));
      const before = b.updatedAt;
      const realNow = Date.now;
      let t = before + 10;
      Date.now = () => t;
      const next = await Effect.runPromise(svc.patchBoardMeta(b.id, { title: "B" }));
      Date.now = realNow;
      expect(next.title).toBe("B");
      expect(next.updatedAt).toBeGreaterThan(before);
      expect((await Effect.runPromise(svc.loadBoardMeta(b.id))).title).toBe("B");
      expect((await Effect.runPromise(svc.loadBoardIndex)).find((x) => x.id === b.id)?.title).toBe("B");
    });

    it("persists and reads camera", async () => {
      const b = await Effect.runPromise(svc.createBoard());
      await Effect.runPromise(svc.saveBoardMeta({ ...b, camera: { pan: { x: 10, y: 20 }, scale: 2 } }));
      expect((await Effect.runPromise(svc.loadBoardMeta(b.id))).camera).toEqual({ pan: { x: 10, y: 20 }, scale: 2 });
    });

    it("new boards get default boardColor + gridPattern", async () => {
      const b = await Effect.runPromise(svc.createBoard());
      expect(b.boardColor).toBe(DEFAULT_BOARD_COLOR);
      expect(b.gridPattern).toBe(DEFAULT_GRID_PATTERN);
    });

    it("patches boardColor + gridPattern per board", async () => {
      const b = await Effect.runPromise(svc.createBoard());
      const next = await Effect.runPromise(svc.patchBoardMeta(b.id, { boardColor: "#000000", gridPattern: "lines" }));
      expect(next.boardColor).toBe("#000000");
      expect(next.gridPattern).toBe("lines");
      const reloaded = await Effect.runPromise(svc.loadBoardMeta(b.id));
      expect(reloaded.boardColor).toBe("#000000");
      expect(reloaded.gridPattern).toBe("lines");
    });

    it("upgrades old meta missing boardColor/gridPattern to defaults", async () => {
      // Simulate a board persisted before the format-background fields existed.
      const b = await Effect.runPromise(svc.createBoard());
      const legacy = { ...b } as unknown as Partial<typeof b>;
      delete legacy.boardColor;
      delete legacy.gridPattern;
      await Effect.runPromise(svc.saveBoardMeta(legacy as typeof b));
      const reloaded = await Effect.runPromise(svc.loadBoardMeta(b.id));
      expect(reloaded.boardColor).toBe(DEFAULT_BOARD_COLOR);
      expect(reloaded.gridPattern).toBe(DEFAULT_GRID_PATTERN);
    });

    it("fails with BoardNotFoundError for a missing id", async () => {
      const exit = await Effect.runPromiseExit(svc.loadBoardMeta("nope"));
      expect(exit._tag).toBe("Failure");
      if (exit._tag === "Failure") {
        expect(JSON.stringify(exit.cause)).toContain("BoardNotFoundError");
      }
    });

    it("deletes a board, its shapes, and clears active if it was active", async () => {
      const b = await Effect.runPromise(svc.createBoard());
      await Effect.runPromise(svc.saveShapes(b.id, [{ id: "s1", type: "pen" }]));
      await Effect.runPromise(svc.setActiveBoardId(b.id));
      expect(await Effect.runPromise(svc.getActiveBoardId)).toBe(b.id);

      await Effect.runPromise(svc.deleteBoard(b.id));
      expect(await Effect.runPromise(svc.loadBoardIndex)).toHaveLength(0);
      expect(state.meta[b.id]).toBeUndefined();
      expect(await Effect.runPromise(svc.loadShapes(b.id))).toEqual([]);
      expect(await Effect.runPromise(svc.getActiveBoardId)).toBeNull();
    });
  });

  describe("active board", () => {
    it("stores and clears the active id", async () => {
      await Effect.runPromise(svc.setActiveBoardId("abc"));
      expect(await Effect.runPromise(svc.getActiveBoardId)).toBe("abc");
      await Effect.runPromise(svc.setActiveBoardId(null));
      expect(await Effect.runPromise(svc.getActiveBoardId)).toBeNull();
    });
  });

  describe("shapes", () => {
    it("defaults to [] and round-trips an array", async () => {
      const b = await Effect.runPromise(svc.createBoard());
      expect(await Effect.runPromise(svc.loadShapes(b.id))).toEqual([]);
      await Effect.runPromise(svc.saveShapes(b.id, [
        { id: "s1", type: "pen" },
        { id: "s2", type: "text" },
      ]));
      expect(await Effect.runPromise(svc.loadShapes(b.id))).toHaveLength(2);
    });
  });

  // Verify dependency injection through the React runtime: makeRuntime builds a
  // Runtime<Persistence> from the test layer, and Context.get pulls the same
  // in-memory service instance back out — proving the provider wiring works.
  describe("dependency injection (runtime)", () => {
    it("resolves the test service instance from a PersistenceTest layer", () => {
      const testState = makeTestState();
      const runtime = makeRuntime(PersistenceTest(testState));
      const resolved = Context.get(runtime.context, Persistence);
      // loadPrefs is an Effect (object), methods taking args are functions.
      expect(typeof resolved.loadPrefs).toBe("object"); // it's an Effect
      expect(typeof resolved.savePrefs).toBe("function");
      expect(typeof resolved.createBoard).toBe("function");
    });
  });
});