import { useCallback, useEffect, useRef, useState } from "react";
import { Stage, Layer, Rect, Shape } from "react-konva";
import type Konva from "konva";
import { Navbar } from "./components/navbar";
import { usePersistence, runSync } from "@/services/runtime";
import { useTheme } from "./services/use-theme";
import { type Persistence, type BoardMeta, DEFAULT_BOARD_COLOR, DEFAULT_GRID_PATTERN } from "./services/persistence";

/**
 * Minimal infinite canvas MVP (Plan A, milestone 2): pan + zoom.
 *
 * Camera model
 * ------------
 * We store a camera as { pan, scale } and the Stage renders every world point
 * `w` to the screen point:   screen = (world + pan) * scale
 * ⇒  world = screen / scale - pan
 *
 * Pan  = drag on the background (full-canvas hit Rect owns the gesture).
 * Zoom = mouse wheel / trackpad scroll, anchored at the cursor so the world
 *        point under the pointer stays put (standard infinite-canvas feel).
 *        A bottom-right slider (20%–300%) zooms about the viewport center.
 *
 * The grid is a big fixed region in world coords — enough to feel infinite
 * while panning/zooming around for the MVP. A real infinite canvas draws it
 * windowed around the current camera later.
 */

const GRID_STEP = 40; // world units between grid lines

const MIN_SCALE = 0.2; // 20%
const MAX_SCALE = 3.0; // 300%

/** Grid mark color: a soft contrast against the board color so dots/lines stay
 *  visible on light or dark backgrounds without a hard switch.
 *  We pick a translucent black or white depending on board luminance. */
function gridColorFor(boardColor: string): string {
  // Parse #rgb / #rrggbb quickly; fall back to a neutral grey.
  let hex = boardColor.trim();
  if (hex.startsWith("#")) hex = hex.slice(1);
  if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
  const n = parseInt(hex, 16);
  if (!Number.isFinite(n)) return "rgba(0,0,0,0.08)";
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  // Relative luminance (sRGB approximation) → contrast color.
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  // Dark boards get a stronger white so the pattern stays readable on pure
  // black; light boards get a softer black to avoid harsh grids.
  return lum > 0.5 ? "rgba(0,0,0,0.10)" : "rgba(255,255,255,0.22)";
}

/** Draw the windowed grid for the given pattern into a single Konva canvas path.
 *  Drawing everything in one `sceneFunc` keeps it to one canvas state regardless
 *  of how many marks are visible (vs N individual Konva.Line/Circle nodes). */
function drawGrid(
  ctx: Konva.Context,
  pattern: "dots" | "lines" | "cross" | "none",
  x0: number, y0: number, x1: number, y1: number,
  color: string, worldStrokeW: number,
) {
  if (pattern === "none") return;
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = worldStrokeW;

  if (pattern === "lines") {
    for (let x = x0; x <= x1; x += GRID_STEP) { ctx.moveTo(x, y0); ctx.lineTo(x, y1); }
    for (let y = y0; y <= y1; y += GRID_STEP) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
    ctx.stroke();
  } else if (pattern === "dots") {
    // ~1.5px on screen, regardless of zoom (worldStrokeW = 1/scale).
    const r = worldStrokeW * 1.5;
    for (let x = x0; x <= x1; x += GRID_STEP) {
      for (let y = y0; y <= y1; y += GRID_STEP) {
        ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2);
      }
    }
    ctx.fill();
  } else if (pattern === "cross") {
    const a = worldStrokeW * 3;
    for (let x = x0; x <= x1; x += GRID_STEP) {
      for (let y = y0; y <= y1; y += GRID_STEP) {
        ctx.moveTo(x - a, y); ctx.lineTo(x + a, y);
        ctx.moveTo(x, y - a); ctx.lineTo(x, y + a);
      }
    }
    ctx.stroke();
  }
}

type Camera = { pan: { x: number; y: number }; scale: number };

/**
 * Compute a new camera that changes `scale` from `cam.scale` to `newScale`
 * while keeping the world point under screen point `anchor` fixed.
 *
 * Derivation: world = screen/scale - pan  must not change for `screen = anchor`.
 *   anchor/s0 - pan0 = anchor/s1 - pan1
 * ⇒ pan1 = pan0 + anchor * (1/s1 - 1/s0)
 */
function zoomAbout(cam: Camera, newScale: number, anchor: { x: number; y: number }): Camera {
  const s = Math.min(MAX_SCALE, Math.max(MIN_SCALE, newScale));
  if (s === cam.scale) return cam;
  const k = 1 / s - 1 / cam.scale;
  return {
    pan: { x: cam.pan.x + anchor.x * k, y: cam.pan.y + anchor.y * k },
    scale: s,
  };
}

function useWindowSize() {
  const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight });
  useEffect(() => {
    const onResize = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return size;
}

/** Resolve (or create) the active board on first render so the camera hydrates
 *  from where the user left off. Runs once as a lazy initializer. */
function useActiveBoard(persistence: Persistence): string {
  return useState(() => {
    let id = runSync(persistence.getActiveBoardId);
    if (!id) {
      id = runSync(persistence.createBoard()).id;
      runSync(persistence.setActiveBoardId(id));
    } else {
      // Validate the stored id still exists; otherwise create fresh.
      try { runSync(persistence.loadBoardMeta(id)); } catch {
        id = runSync(persistence.createBoard()).id;
        runSync(persistence.setActiveBoardId(id));
      }
    }
    return id;
  })[0];
}

export default function App() {
  const persistence = usePersistence();
  useTheme();
  const { width, height } = useWindowSize();
  const stageRef = useRef<Konva.Stage>(null);
  const boardId = useActiveBoard(persistence);
  // Hold the full board meta in state so the canvas (background color, grid
  // pattern) and the navbar all share one source of truth that updates live
  // when the Format-background panel patches it.
  const [cam, setCam] = useState<Camera>(() => {
    try { return runSync(persistence.loadBoardMeta(boardId)).camera; } catch { return { pan: { x: 0, y: 0 }, scale: 1 }; }
  });
  const [boardMeta, setBoardMeta] = useState<BoardMeta | null>(() => {
    try { return runSync(persistence.loadBoardMeta(boardId)); } catch { return null; }
  });
  // Persist the camera (debounced). Other board meta fields are mutated via
  // `updateBoardMeta` below (format-background panel, title input) which both
  // persists and updates local state in one step — no polling needed.
  useEffect(() => {
    const t = setTimeout(() => runSync(persistence.patchBoardMeta(boardId, { camera: cam })), 300);
    return () => clearTimeout(t);
  }, [cam, boardId]);

  /** Patch a subset of the active board's meta: persist + update local state at
   *  once so the canvas (background color, grid pattern) and navbar react
   *  instantly. Threaded down to Navbar → BoardSettings → FormatBackground. */
  const updateBoardMeta = useCallback(
    <K extends keyof Omit<BoardMeta, "id" | "createdAt">>(patch: Pick<Partial<BoardMeta>, K>) => {
      const next = runSync(persistence.patchBoardMeta(boardId, patch));
      setBoardMeta(next);
    },
    [persistence, boardId],
  );

  // --- Pan (drag on background) -------------------------------------------
  const startPos = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const onPanStart = () => {
    const stage = stageRef.current;
    if (!stage) return;
    const pos = stage.getPointerPosition();
    if (!pos) return;
    startPos.current = { x: pos.x, y: pos.y, panX: cam.pan.x, panY: cam.pan.y };
  };

  const onPanMove = () => {
    const stage = stageRef.current;
    const start = startPos.current;
    if (!stage || !start) return;
    const pos = stage.getPointerPosition();
    if (!pos) return;
    setCam((c) => ({ ...c, pan: { x: start.panX + (pos.x - start.x), y: start.panY + (pos.y - start.y) } }));
  };

  const onPanEnd = () => {
    startPos.current = null;
  };

  // --- Zoom (scroll, anchored at cursor) -----------------------------------
  const onWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault(); // stop the page from scrolling
    const stage = stageRef.current;
    if (!stage) return;
    const pos = stage.getPointerPosition() ?? { x: width / 2, y: height / 2 };
    // Smooth, exponential zoom. Pinch on trackpads sends many small deltas;
    // a mouse wheel sends larger ones — exp scaling handles both naturally.
    const factor = Math.exp(-e.evt.deltaY * 0.0015);
    setCam((c) => zoomAbout(c, c.scale * factor, pos));
  };

  // --- Slider zoom (anchored at viewport center) --------------------------
  const onSlider = (pct: number) => {
    const center = { x: width / 2, y: height / 2 };
    setCam((c) => zoomAbout(c, pct / 100, center));
  };

  const zoomPct = Math.round(cam.scale * 100);
  const boardColor = boardMeta?.boardColor ?? DEFAULT_BOARD_COLOR;
  const gridPattern = boardMeta?.gridPattern ?? DEFAULT_GRID_PATTERN;
  const gridStrokeW = 1 / cam.scale; // keep ~1px on screen regardless of zoom
  const gridColor = gridColorFor(boardColor);

  // Windowed grid bounds (world coords): only the world-range actually visible
  // is drawn so the grid is *truly* infinite — no fixed world bounds to fly off
  // of.   screen = (world + pan) * scale  ⇒  world = screen / scale - pan
  const gwMin = -cam.pan.x;
  const gwMax = width / cam.scale - cam.pan.x;
  const ghMin = -cam.pan.y;
  const ghMax = height / cam.scale - cam.pan.y;
  // Pad one step so edges never show a gap during fast pan/zoom.
  const x0 = Math.floor((gwMin - GRID_STEP) / GRID_STEP) * GRID_STEP;
  const x1 = Math.ceil((gwMax + GRID_STEP) / GRID_STEP) * GRID_STEP;
  const y0 = Math.floor((ghMin - GRID_STEP) / GRID_STEP) * GRID_STEP;
  const y1 = Math.ceil((ghMax + GRID_STEP) / GRID_STEP) * GRID_STEP;

  return (
    <div style={{ position: "fixed", inset: 0, overflow: "hidden", cursor: "grab" }}>
      <Stage
        ref={stageRef}
        width={width}
        height={height}
        offsetX={-cam.pan.x}
        offsetY={-cam.pan.y}
        scaleX={cam.scale}
        scaleY={cam.scale}
        onMouseDown={onPanStart}
        onTouchStart={onPanStart}
        onMouseMove={onPanMove}
        onTouchMove={onPanMove}
        onMouseUp={onPanEnd}
        onMouseLeave={onPanEnd}
        onTouchEnd={onPanEnd}
        onWheel={onWheel}
      >
        {/* Bottom layer: windowed background fill (board color) + the gesture
            owner for pan. Sized to the visible world rect so there's no fixed
            edge. */}
        <Layer>
          <Rect
            x={x0}
            y={y0}
            width={x1 - x0}
            height={y1 - y0}
            fill={boardColor}
          />
        </Layer>

        {/* Grid in world coords: a single custom Shape whose sceneFunc draws
            all marks for the current pattern in one canvas path. Windowed to
            the visible world rect (x0..x1 / y0..y1) so it stays truly infinite. */}
        <Layer>
          <Shape
            listening={false}
            sceneFunc={(ctx: Konva.Context) => {
              drawGrid(ctx, gridPattern, x0, y0, x1, y1, gridColor, gridStrokeW);
            }}
          />
        </Layer>
      </Stage>

      {/* Top navbar — menu (left) / title (center) / settings (right). */}
      <Navbar boardId={boardId} onBoardMetaChange={updateBoardMeta} />

      {/* Coordinate readout, bottom-left. Uses theme card/foreground colors so
          it stays readable in both light and dark mode. */}
      <div
        style={{
          position: "absolute",
          bottom: 12,
          left: 12,
          padding: "6px 10px",
          background: "color-mix(in srgb, var(--card) 85%, transparent)",
          color: "var(--card-foreground)",
          borderRadius: 8,
          fontSize: 13,
          fontFamily: "ui-monospace, monospace",
          pointerEvents: "none",
          boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
        }}
      >
        {Math.round(cam.pan.x)}, {Math.round(cam.pan.y)}
      </div>

      {/* Zoom slider, bottom-right. Theme-aware like the coordinate readout. */}
      <label
        style={{
          position: "absolute",
          bottom: 12,
          right: 12,
          padding: "6px 12px",
          background: "color-mix(in srgb, var(--card) 90%, transparent)",
          color: "var(--card-foreground)",
          borderRadius: 8,
          fontSize: 13,
          fontFamily: "ui-monospace, monospace",
          display: "flex",
          alignItems: "center",
          gap: 10,
          boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
        }}
      >
        <input
          type="range"
          min={20}
          max={300}
          step={10}
          value={zoomPct}
          onChange={(e) => onSlider(Number(e.target.value))}
          style={{ accentColor: "var(--ring)" }}
        />
        <span style={{ width: 44, textAlign: "right" }}>{zoomPct}%</span>
      </label>
    </div>
  );
}