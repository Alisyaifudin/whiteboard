import { createStore } from "@xstate/store";
import { createStoreHook } from "@xstate/store-react";
import type { Board } from "../services/db";

// --- Board List Store ---

const boardListStoreConfig = {
  context: {
    boards: [] as Board[],
    loading: true,
    error: null as string | null,
  },
  on: {
    setBoards: (_ctx: { boards: Board[]; loading: boolean; error: string | null }, event: { boards: Board[] }) => ({
      boards: event.boards,
      loading: false,
      error: null,
    }),
    addBoard: (ctx: { boards: Board[]; loading: boolean; error: string | null }, event: { board: Board }) => ({
      boards: [event.board, ...ctx.boards],
      loading: false,
      error: null,
    }),
    removeBoard: (ctx: { boards: Board[]; loading: boolean; error: string | null }, event: { id: string }) => ({
      boards: ctx.boards.filter((b) => b.id !== event.id),
      loading: false,
      error: null,
    }),
    updateBoard: (ctx: { boards: Board[]; loading: boolean; error: string | null }, event: { board: Board }) => ({
      boards: ctx.boards.map((b) =>
        b.id === event.board.id ? event.board : b,
      ),
      loading: false,
      error: null,
    }),
    setLoading: (ctx: { boards: Board[]; loading: boolean; error: string | null }) => ({
      ...ctx,
      loading: true,
      error: null,
    }),
    setError: (ctx: { boards: Board[]; loading: boolean; error: string | null }, event: { error: string }) => ({
      ...ctx,
      loading: false,
      error: event.error,
    }),
  },
};

/** Module-level store instance for testing and direct access. */
export const boardListStore = createStore(boardListStoreConfig);

/** React hook for subscribing to the board list store. */
export const useBoardList = createStoreHook(boardListStoreConfig);

// --- Selector Hooks ---

/**
 * Returns the number of boards in the store.
 */
export function useBoardCount(): number {
  const [count] = useBoardList((s) => s.context.boards.length);
  return count;
}

/**
 * Returns whether there are any boards in the store.
 */
export function useHasBoards(): boolean {
  const [hasBoards] = useBoardList((s) => s.context.boards.length > 0);
  return hasBoards;
}
