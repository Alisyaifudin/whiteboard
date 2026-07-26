import { describe, it, expect } from "vitest";
import { boardListStore } from "../board-list";
import type { Board } from "../../services/db";

const makeBoard = (overrides: Partial<Board> = {}): Board => ({
  id: "b1",
  name: "Test Board",
  snapshot: {},
  thumbnail: "",
  createdAt: 1000,
  updatedAt: 2000,
  ...overrides,
});

describe("boardListStore", () => {
  it("should have initial state", () => {
    const snapshot = boardListStore.getSnapshot();
    expect(snapshot.context.boards).toEqual([]);
    expect(snapshot.context.loading).toBe(true);
    expect(snapshot.context.error).toBeNull();
  });

  describe("setBoards", () => {
    it("should set boards and clear loading/error", () => {
      const boards = [makeBoard({ id: "a" }), makeBoard({ id: "b" })];

      // Set error first
      boardListStore.send({ type: "setError", error: "oops" });

      boardListStore.send({ type: "setBoards", boards });

      const snapshot = boardListStore.getSnapshot();
      expect(snapshot.context.boards).toEqual(boards);
      expect(snapshot.context.loading).toBe(false);
      expect(snapshot.context.error).toBeNull();
    });

    it("should handle empty array", () => {
      boardListStore.send({ type: "setBoards", boards: [] });

      const snapshot = boardListStore.getSnapshot();
      expect(snapshot.context.boards).toEqual([]);
      expect(snapshot.context.loading).toBe(false);
    });
  });

  describe("setLoading", () => {
    it("should set loading to true and clear error", () => {
      boardListStore.send({ type: "setError", error: "err" });
      boardListStore.send({ type: "setLoading" });

      const snapshot = boardListStore.getSnapshot();
      expect(snapshot.context.loading).toBe(true);
      expect(snapshot.context.error).toBeNull();
    });

    it("should preserve boards", () => {
      const boards = [makeBoard()];
      boardListStore.send({ type: "setBoards", boards });
      boardListStore.send({ type: "setLoading" });

      const snapshot = boardListStore.getSnapshot();
      expect(snapshot.context.boards).toEqual(boards);
      expect(snapshot.context.loading).toBe(true);
    });
  });

  describe("setError", () => {
    it("should set error and clear loading", () => {
      boardListStore.send({ type: "setError", error: "Something went wrong" });

      const snapshot = boardListStore.getSnapshot();
      expect(snapshot.context.error).toBe("Something went wrong");
      expect(snapshot.context.loading).toBe(false);
    });

    it("should preserve boards", () => {
      const boards = [makeBoard()];
      boardListStore.send({ type: "setBoards", boards });
      boardListStore.send({ type: "setError", error: "err" });

      const snapshot = boardListStore.getSnapshot();
      expect(snapshot.context.boards).toEqual(boards);
    });
  });

  describe("addBoard", () => {
    it("should prepend a board to the list and reset loading/error", () => {
      boardListStore.send({ type: "setError", error: "err" });
      const existing = [makeBoard({ id: "a", name: "A" })];
      boardListStore.send({ type: "setBoards", boards: existing });

      const newBoard = makeBoard({ id: "b", name: "B" });
      boardListStore.send({ type: "addBoard", board: newBoard });

      const snapshot = boardListStore.getSnapshot();
      expect(snapshot.context.boards).toHaveLength(2);
      expect(snapshot.context.boards[0].id).toBe("b");
      expect(snapshot.context.boards[1].id).toBe("a");
      expect(snapshot.context.loading).toBe(false);
      expect(snapshot.context.error).toBeNull();
    });
  });

  describe("updateBoard", () => {
    it("should update an existing board by id", () => {
      const boards = [makeBoard({ id: "a", name: "A" }), makeBoard({ id: "b", name: "B" })];
      boardListStore.send({ type: "setBoards", boards });

      boardListStore.send({ type: "updateBoard", board: makeBoard({ id: "a", name: "Updated A" }) });

      const snapshot = boardListStore.getSnapshot();
      expect(snapshot.context.boards[0].name).toBe("Updated A");
      expect(snapshot.context.boards[1].name).toBe("B");
      expect(snapshot.context.loading).toBe(false);
      expect(snapshot.context.error).toBeNull();
    });

    it("should not modify if id doesn't match", () => {
      const boards = [makeBoard({ id: "a", name: "A" })];
      boardListStore.send({ type: "setBoards", boards });

      boardListStore.send({ type: "updateBoard", board: makeBoard({ id: "nonexistent", name: "X" }) });

      const snapshot = boardListStore.getSnapshot();
      expect(snapshot.context.boards[0].name).toBe("A");
    });
  });

  describe("removeBoard", () => {
    it("should remove a board by id", () => {
      const boards = [makeBoard({ id: "a" }), makeBoard({ id: "b" })];
      boardListStore.send({ type: "setBoards", boards });

      boardListStore.send({ type: "removeBoard", id: "a" });

      const snapshot = boardListStore.getSnapshot();
      expect(snapshot.context.boards).toHaveLength(1);
      expect(snapshot.context.boards[0].id).toBe("b");
      expect(snapshot.context.loading).toBe(false);
      expect(snapshot.context.error).toBeNull();
    });

    it("should not change if id doesn't match", () => {
      const boards = [makeBoard({ id: "a" })];
      boardListStore.send({ type: "setBoards", boards });

      boardListStore.send({ type: "removeBoard", id: "nonexistent" });

      const snapshot = boardListStore.getSnapshot();
      expect(snapshot.context.boards).toHaveLength(1);
    });
  });

  describe("event transitions (chained)", () => {
    it("should handle full lifecycle", () => {
      // Start in loading state
      boardListStore.send({ type: "setLoading" });

      // Boards load
      boardListStore.send({ type: "setBoards", boards: [makeBoard({ id: "1" })] });

      // Add new board
      boardListStore.send({ type: "addBoard", board: makeBoard({ id: "2" }) });

      // Update board
      boardListStore.send({ type: "updateBoard", board: makeBoard({ id: "1", name: "Renamed" }) });

      // Error occurs
      boardListStore.send({ type: "setError", error: "Network error" });

      // New boards loaded after error
      boardListStore.send({ type: "setBoards", boards: [makeBoard({ id: "1", name: "Renamed" })] });

      // Delete board
      boardListStore.send({ type: "removeBoard", id: "1" });

      const snapshot = boardListStore.getSnapshot();
      expect(snapshot.context.boards).toHaveLength(0);
      expect(snapshot.context.error).toBeNull();
      expect(snapshot.context.loading).toBe(false);
    });
  });
});
