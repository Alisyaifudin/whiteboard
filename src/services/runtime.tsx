import { createContext, useContext, useRef, type ReactNode } from "react";
import { Context, Effect, Layer, Runtime } from "effect";
import { Persistence, PersistenceLive, PersistenceTest, type TestState, makeTestState } from "@/services/persistence";

/**
 * React integration for the Effect Persistence service.
 *
 * One `Runtime<Persistence>` is built per provider mount from a chosen
 * `Layer` (Live for the browser, Test for tests). Components resolve the
 * service via `usePersistence()` and call its Effect methods through the
 * `run()` helpers — sync for trivial reads, and async `runPromise` for writes.
 *
 * Per-mount runtime (not a module global) keeps tests isolated: a test mounts
 * `<PersistenceProvider layer={PersistenceTest(state)}>` and gets an isolated
 * service backed by that state, with no global mutation leaking between tests.
 */

const RuntimeContext = createContext<Runtime.Runtime<Persistence> | null>(null);

/** Build a runtime that resolves `Persistence` from a layer. Synchronous because
 *  our layers are sync (localStorage / in-memory). */
export function makeRuntime(layer: Layer.Layer<Persistence, never, never>): Runtime.Runtime<Persistence> {
  const program = Effect.runtime<Persistence>().pipe(Effect.provide(layer));
  return Runtime.runSync(Runtime.defaultRuntime, program);
}

export function PersistenceProvider({
  layer = PersistenceLive,
  children,
}: {
  layer?: Layer.Layer<Persistence, never, never>;
  children: ReactNode;
}) {
  const runtimeRef = useRef<Runtime.Runtime<Persistence> | null>(null);
  if (runtimeRef.current === null) runtimeRef.current = makeRuntime(layer);
  return <RuntimeContext.Provider value={runtimeRef.current}>{children}</RuntimeContext.Provider>;
}

/** Resolve the Persistence service. Throws if used outside a provider (so
 *  misuse fails loudly rather than silently using a default). */
export function usePersistence(): Persistence {
  const runtime = useContext(RuntimeContext);
  if (!runtime) throw new Error("usePersistence must be used within <PersistenceProvider>");
  // The built runtime's context holds the resolved Persistence instance.
  return Context.get(runtime.context, Persistence);
}

/** Convenience: a provider pre-bound to a fresh Test state, for tests. */
export function TestPersistenceProvider({ state, children }: { state?: TestState; children: ReactNode }) {
  return <PersistenceProvider layer={PersistenceTest(state ?? makeTestState())}>{children}</PersistenceProvider>;
}

// --- Effect -> Promise helpers --------------------------------------------
// Service methods return requirement-free Effects (no `Persistence` on the R
// side), so they run on the default runtime. The UI uses these wrappers so a
// future network backend can stay Effect-shaped without changing call sites.

/** Run a service Effect to completion. Resolves with `A` on success; rejects
 *  with the typed error (`_tag`-discriminated) on failure. */
export function runPromise<A, E>(effect: Effect.Effect<A, E, never>): Promise<A> {
  return Effect.runPromise(effect);
}

/** Run a service Effect synchronously. Use for tiny reads where async overhead
 *  is unwanted; throws on failure. */
export function runSync<A, E>(effect: Effect.Effect<A, E, never>): A {
  return Effect.runSync(effect);
}