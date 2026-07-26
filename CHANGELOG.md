# Changelog

## v0.2.0 — Excalidraw Migration & Enhancements

### Core Change: tldraw → Excalidraw
- Swapped `tldraw` (proprietary, commercial license required for production) with `@excalidraw/excalidraw` (MIT-licensed).
- Excalidraw provides segment-level erasing (matches Microsoft Whiteboard behavior) vs tldraw's stroke-level eraser.
- ~300 KB smaller bundle (~200 KB vs ~500 KB).
- Lost features: frames, sticky notes, pentagon/star/cloud shapes, embeds, custom tools, snap-to-grid. None were critical for v1.

### New Dependencies
- Added `@excalidraw/excalidraw` ^0.18 — MIT-licensed whiteboard component.
- Added `lucide-react` ^1.26 — Consistent SVG icon library, replaces all emoji usage.
- Added `shadcn/ui` — Accessible UI components (Button, Dialog, DropdownMenu, Input, Toast, Tooltip).
- Added `@base-ui/react` ^1.6 — Unstyled accessible primitives.
- Added `class-variance-authority`, `clsx`, `tailwind-merge` — shadcn/ui peer dependencies.

### Bug Fixes (5 bugs)
1. **Export popover z-index** — Fixed export dropdown buried behind canvas UI (z-20 → z-[1001]).
2. **Board title debounce** — Added 750ms debounced save on title change (was only onBlur/Enter).
3. **Eraser behavior** — Segment-level erasing now works correctly via Excalidraw's native eraser.
4. **Duplicate New Board buttons** — Removed redundant header button, kept grid card.
5. **Gallery card gaps** — Increased grid gap from gap-4 to gap-6, added p-0.5 card wrapper.

### Board Appearance
- **Grid patterns**: dots (default), lines (major/minor), cross, none. CSS background patterns behind canvas.
- **Board color**: white, black, cream, green presets + custom color picker with last-4 FIFO persistence.
- **Theme toggle**: Global dark/light mode toggle in AppShell header, persisted to localStorage.

### UI Accessibility
- **Text size scaling**: Small (14px), Medium (16px, default), Large (18px), Extra Large (20px). Via CSS --text-scale custom property. Persisted to localStorage.

### API Changes (tldraw → Excalidraw)
- `onMount` callback → `excalidrawAPI` prop receiving `ExcalidrawImperativeAPI`.
- `editor.store.listen()` → `onChange` prop: `(elements, appState) => {...}`.
- `editor.getSnapshot()` → `excalidrawAPI.getSceneElements()` + `getAppState()`.
- `editor.loadSnapshot()` → `excalidrawAPI.updateScene({ elements, appState })`.
- `editor.getSvgElement()` → `excalidrawAPI.exportToCanvas()` / `exportToSvg()`.
- Snapshot format: `TLEditorSnapshot` → `{ elements: ExcalidrawElement[], appState: Partial<AppState> }`.

### Tests Updated
- All service tests updated for Excalidraw API (snapshot, thumbnail, export).
- Component tests updated: mock `<Excalidraw>` instead of `<Tldraw>`.
- All tests passing with `pnpm test`.

### Documentation
- Updated `specs.xml` to v0.2.0: stack, canvas features, data flow, architecture.
- Updated `README.md`: tech stack, features, future plans.
- Archived `specs-v2.xml` as `archive/specs-v2-completed.xml`.
- Updated `plan-v2/toc.md` — all phases marked completed.
