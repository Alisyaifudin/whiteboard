import { Context, Effect, Layer } from "effect";

/**
 * Persistence service — Effect-based, dependency-injectable storage for the
 * whiteboard. Same key schema and behavior as the previous localStorage module
 * (`src/lib/storage.ts`), now behind a service tag so the UI depends on the
 * *interface* and we can swap Live (localStorage) for Test (in-memory) in tests.
 *
 * Key schema (opaque to consumers):
 *   wb:v    wb:prefs    wb:active-board    wb:boards
 *   wb:board:<id>       wb:board:<id>:shapes
 *
 * All operations are `Effect<..., never, Persistence>` so they never reject —
 * they fail with typed errors instead. Errors are small and flat (storage
 * unavailable, board not found) to keep UI handling trivial.
 */

// ---------------------------------------------------------------------------
// Types (shared across implementations)
// ---------------------------------------------------------------------------

export interface Prefs {
  theme: "light" | "dark";
  textSize: "small" | "medium" | "large" | "xlarge";
  enhanceInk: boolean;
}

export interface Camera {
  pan: { x: number; y: number };
  scale: number;
}

export interface BoardSummary {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

/** Background grid pattern (per-board document property). */
export type GridPattern = "dots" | "lines" | "cross" | "none";

export interface BoardMeta extends BoardSummary {
  camera: Camera;
  /** Canvas background color (hex). Defaults to DEFAULT_BOARD_COLOR. */
  boardColor: string;
  /** Background grid pattern. Defaults to "dots". */
  gridPattern: GridPattern;
}

export interface Shape {
  id: string;
  type: string;
}

export const DEFAULT_PREFS: Prefs = {
  theme: "light",
  textSize: "medium",
  enhanceInk: false,
};

export const DEFAULT_CAMERA: Camera = { pan: { x: 0, y: 0 }, scale: 1 };

/** Default board background color (soft light neutral surface). */
export const DEFAULT_BOARD_COLOR = "#f3f5f7";

/** Default board background grid pattern. */
export const DEFAULT_GRID_PATTERN: GridPattern = "dots";

/** Fill any missing board-level fields with defaults so boards persisted
 *  before `boardColor`/`gridPattern` existed upgrade silently. */
export function normalizeBoardMeta(meta: BoardMeta): BoardMeta {
  return {
    ...meta,
    boardColor: meta.boardColor ?? DEFAULT_BOARD_COLOR,
    gridPattern: meta.gridPattern ?? DEFAULT_GRID_PATTERN,
  };
}

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

/** Storage is unavailable / disabled / over quota and we couldn't recover. */
export class StorageUnavailableError {
  readonly _tag = "StorageUnavailableError";
  constructor(readonly cause: unknown) {}
}

/** A board id was referenced but doesn't exist in the store. */
export class BoardNotFoundError {
  readonly _tag = "BoardNotFoundError";
  constructor(readonly id: string) {}
}

// ---------------------------------------------------------------------------
// Service tag
// ---------------------------------------------------------------------------

/** Public service contract. Every method is an `Effect` so implementations
 *  can be sync (localStorage) or async (network/IndexedDB later) without
 *  changing call sites. */
export interface Persistence {
  readonly migrate: Effect.Effect<void, never, never>; // ()
  readonly loadPrefs: Effect.Effect<Prefs, never, never>;
  readonly savePrefs: (prefs: Partial<Prefs>) => Effect.Effect<Prefs, never, never>;

  readonly getActiveBoardId: Effect.Effect<string | null, never, never>;
  readonly setActiveBoardId: (id: string | null) => Effect.Effect<void, never, never>;

  readonly loadBoardIndex: Effect.Effect<BoardSummary[], never, never>;
  readonly loadBoardMeta: (id: string) => Effect.Effect<BoardMeta, BoardNotFoundError, never>;
  readonly createBoard: (title?: string) => Effect.Effect<BoardMeta, StorageUnavailableError, never>;
  readonly saveBoardMeta: (meta: BoardMeta) => Effect.Effect<void, never, never>;
  readonly patchBoardMeta: (
    id: string,
    patch: Partial<Omit<BoardMeta, "id" | "createdAt">>,
  ) => Effect.Effect<BoardMeta, BoardNotFoundError, never>;
  readonly deleteBoard: (id: string) => Effect.Effect<void, never, never>;

  readonly loadShapes: (boardId: string) => Effect.Effect<Shape[], never, never>;
  readonly saveShapes: (boardId: string, shapes: Shape[]) => Effect.Effect<void, never, never>;
  readonly deleteShapes: (boardId: string) => Effect.Effect<void, never, never>;
}

export const Persistence = Context.GenericTag<Persistence>("Persistence");

// ---------------------------------------------------------------------------
// Live implementation (localStorage)
// ---------------------------------------------------------------------------

const K = {
  version: "wb:v",
  prefs: "wb:prefs",
  activeBoard: "wb:active-board",
  boards: "wb:boards",
  boardMeta: (id: string) => `wb:board:${id}`,
  shapes: (id: string) => `wb:board:${id}:shapes`,
} as const;

const SCHEMA_VERSION = 1;

function isStorageAvailable(): boolean {
  try {
    const t = "__wb_probe__";
    localStorage.setItem(t, "1");
    localStorage.removeItem(t);
    return true;
  } catch {
    return false;
  }
}

// A tiny self-contained env object so the service is easy to inject in tests
// and reads/writes go through a single chokepoint.
type LSEnv = {
  available: boolean;
  read: (k: string) => string | null;
  write: (k: string, v: string) => void;
  remove: (k: string) => void;
};

function makeLiveEnv(): LSEnv {
  return {
    available: isStorageAvailable(),
    read: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    write: (k, v) => { try { localStorage.setItem(k, v); } catch { /* quota */ } },
    remove: (k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } },
  };
}

function readJSON<T>(env: LSEnv, key: string, fallback: T): T {
  const raw = env.read(key);
  if (raw == null) return fallback;
  try { return JSON.parse(raw) as T; } catch { return fallback; }
}

function writeJSON(env: LSEnv, key: string, value: unknown): void {
  env.write(key, JSON.stringify(value));
}

/** Live Persistence layer backed by the browser localStorage. */
export const PersistenceLive = Layer.effect(
  Persistence,
  Effect.sync(() => {
    const env = makeLiveEnv();

    const upsertBoardIndex = (meta: BoardSummary): void => {
      const index = readJSON<BoardSummary[]>(env, K.boards, []).filter((b) => b.id !== meta.id);
      index.unshift({ id: meta.id, title: meta.title, createdAt: meta.createdAt, updatedAt: meta.updatedAt });
      writeJSON(env, K.boards, index);
    };

    const service: Persistence = {
      migrate: Effect.sync(() => {
        const v = env.read(K.version);
        if (v == null) env.write(K.version, String(SCHEMA_VERSION));
      }),

      loadPrefs: Effect.sync(() => ({ ...DEFAULT_PREFS, ...readJSON<Partial<Prefs>>(env, K.prefs, {}) })),

      savePrefs: (prefs) =>
        Effect.sync(() => {
          const next: Prefs = { ...DEFAULT_PREFS, ...readJSON<Partial<Prefs>>(env, K.prefs, {}), ...prefs };
          writeJSON(env, K.prefs, next);
          return next;
        }),

      getActiveBoardId: Effect.sync(() => env.read(K.activeBoard)),

      setActiveBoardId: (id) =>
        Effect.sync(() => {
          if (id == null) env.remove(K.activeBoard);
          else env.write(K.activeBoard, id);
        }),

      loadBoardIndex: Effect.sync(() => readJSON<BoardSummary[]>(env, K.boards, [])),

      loadBoardMeta: (id) =>
        Effect.sync(() => {
          const meta = readJSON<BoardMeta | null>(env, K.boardMeta(id), null);
          if (!meta) throw new BoardNotFoundError(id);
          return normalizeBoardMeta(meta);
        }),

      createBoard: (title = "Untitled board") =>
        Effect.sync(() => {
          if (!env.available) throw new StorageUnavailableError("localStorage not available");
          const id = __makeId();
          const now = Date.now();
          const meta: BoardMeta = {
            id,
            title,
            createdAt: now,
            updatedAt: now,
            camera: DEFAULT_CAMERA,
            boardColor: DEFAULT_BOARD_COLOR,
            gridPattern: DEFAULT_GRID_PATTERN,
          };
          writeJSON(env, K.boardMeta(id), meta);
          upsertBoardIndex(meta);
          return meta;
        }),

      saveBoardMeta: (meta) =>
        Effect.sync(() => {
          writeJSON(env, K.boardMeta(meta.id), meta);
          upsertBoardIndex(meta);
        }),

      patchBoardMeta: (id, patch) =>
        Effect.sync(() => {
          const existing = readJSON<BoardMeta | null>(env, K.boardMeta(id), null);
          if (!existing) throw new BoardNotFoundError(id);
          const next: BoardMeta = { ...existing, ...patch, updatedAt: Date.now() };
          writeJSON(env, K.boardMeta(existing.id), next);
          upsertBoardIndex(next);
          return next;
        }),

      deleteBoard: (id) =>
        Effect.sync(() => {
          const index = readJSON<BoardSummary[]>(env, K.boards, []).filter((b) => b.id !== id);
          writeJSON(env, K.boards, index);
          env.remove(K.boardMeta(id));
          env.remove(K.shapes(id));
          if (env.read(K.activeBoard) === id) env.remove(K.activeBoard);
        }),

      loadShapes: (boardId) => Effect.sync(() => readJSON<Shape[]>(env, K.shapes(boardId), [])),

      saveShapes: (boardId, shapes) => Effect.sync(() => writeJSON(env, K.shapes(boardId), shapes)),

      deleteShapes: (boardId) => Effect.sync(() => env.remove(K.shapes(boardId))),
    };

    return service;
  }),
);

// Avoid circular import of nanoid into the service file; use URL-safe random ids.
function __makeId(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// ---------------------------------------------------------------------------
// Test implementation (in-memory)
// ---------------------------------------------------------------------------

export interface TestState {
  prefs: Prefs;
  activeBoard: string | null;
  boards: BoardSummary[];
  meta: Record<string, BoardMeta>;
  shapes: Record<string, Shape[]>;
}

export function makeTestState(seed?: Partial<TestState>): TestState {
  return {
    prefs: { ...DEFAULT_PREFS },
    activeBoard: null,
    boards: [],
    meta: {},
    shapes: {},
    ...seed,
  };
}

/** Build a Persistence implementation over a mutable piece of TestState.
 *  Returns the service + the state object (for assertions). */
export function makeTestPersistence(state = makeTestState()): { service: Persistence; state: TestState } {
  const upsertBoardIndex = (meta: BoardSummary): void => {
    state.boards = state.boards.filter((b) => b.id !== meta.id);
    state.boards.unshift({ id: meta.id, title: meta.title, createdAt: meta.createdAt, updatedAt: meta.updatedAt });
  };

  const service: Persistence = {
    migrate: Effect.sync(() => undefined), // no-op; test state already initialized
    loadPrefs: Effect.sync(() => ({ ...state.prefs })),
    savePrefs: (prefs) => Effect.sync(() => { state.prefs = { ...state.prefs, ...prefs }; return { ...state.prefs }; }),
    getActiveBoardId: Effect.sync(() => state.activeBoard),
    setActiveBoardId: (id) => Effect.sync(() => { state.activeBoard = id; }),
    loadBoardIndex: Effect.sync(() => [...state.boards]),
    loadBoardMeta: (id) => Effect.sync(() => {
      const meta = state.meta[id];
      if (!meta) throw new BoardNotFoundError(id);
      return normalizeBoardMeta(meta);
    }),
    createBoard: (title = "Untitled board") => Effect.sync(() => {
      const id = __makeId();
      const now = Date.now();
      const meta: BoardMeta = {
        id,
        title,
        createdAt: now,
        updatedAt: now,
        camera: DEFAULT_CAMERA,
        boardColor: DEFAULT_BOARD_COLOR,
        gridPattern: DEFAULT_GRID_PATTERN,
      };
      state.meta[id] = meta;
      upsertBoardIndex(meta);
      return meta;
    }),
    saveBoardMeta: (meta) => Effect.sync(() => { state.meta[meta.id] = meta; upsertBoardIndex(meta); }),
    patchBoardMeta: (id, patch) => Effect.sync(() => {
      const existing = state.meta[id];
      if (!existing) throw new BoardNotFoundError(id);
      const next: BoardMeta = { ...existing, ...patch, updatedAt: Date.now() };
      state.meta[id] = next;
      upsertBoardIndex(next);
      return next;
    }),
    deleteBoard: (id) => Effect.sync(() => {
      state.boards = state.boards.filter((b) => b.id !== id);
      delete state.meta[id];
      delete state.shapes[id];
      if (state.activeBoard === id) state.activeBoard = null;
    }),
    loadShapes: (boardId) => Effect.sync(() => [...(state.shapes[boardId] ?? [])]),
    saveShapes: (boardId, shapes) => Effect.sync(() => { state.shapes[boardId] = [...shapes]; }),
    deleteShapes: (boardId) => Effect.sync(() => { delete state.shapes[boardId]; }),
  };

  return { service, state };
}

export const PersistenceTest = (state = makeTestState()): Layer.Layer<Persistence, never, never> =>
  Layer.succeed(Persistence, makeTestPersistence(state).service);