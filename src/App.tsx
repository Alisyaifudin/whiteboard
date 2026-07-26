import { useEffect, useRef, useState } from "react";
import { Stage, Layer, Rect, Line, Text } from "react-konva";
import type Konva from "konva";

/**
 * Minimal infinite canvas MVP (Plan A, milestone 2).
 *
 * Right now it only does ONE thing: pan.
 * - Drag anywhere on the background → pans the whole canvas.
 * - The grid + sample shapes exist only so you can *see* that you panned.
 *
 * The "infinite" part: the Stage is just a viewport. We never bound panning,
 * so you can scroll the content as far as you like in any direction. A real
 * infinite canvas layers content virtually (drawn around the current pan/zoom
 * window); for this MVP, a big fixed grid is enough to feel infinite.
 */

// Grid extent (world coords). Big enough to feel infinite while panning around.
const GRID_MIN = -2000;
const GRID_MAX = 4000;
const GRID_STEP = 40;

/** Precompute static grid lines once. */
const gridLines: { points: number[] }[] = (() => {
  const lines: { points: number[] }[] = [];
  for (let x = GRID_MIN; x <= GRID_MAX; x += GRID_STEP) {
    lines.push({ points: [x, GRID_MIN, x, GRID_MAX] });
  }
  for (let y = GRID_MIN; y <= GRID_MAX; y += GRID_STEP) {
    lines.push({ points: [GRID_MIN, y, GRID_MAX, y] });
  }
  return lines;
})();

function useWindowSize() {
  const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight });
  useEffect(() => {
    const onResize = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return size;
}

export default function App() {
  const { width, height } = useWindowSize();
  const stageRef = useRef<Konva.Stage>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  // Pan by dragging the background. We drive the Stage position from React state
  // so the overlay readout stays in sync; the drag itself is initiated by the
  // full-canvas Rect on the bottom layer (so future shapes can stopPropagation
  // to opt out of panning when clicked).
  const startPos = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const onPanStart = () => {
    const stage = stageRef.current;
    if (!stage) return;
    const pos = stage.getPointerPosition();
    if (!pos) return;
    startPos.current = { x: pos.x, y: pos.y, panX: pan.x, panY: pan.y };
  };

  const onPanMove = () => {
    const stage = stageRef.current;
    const start = startPos.current;
    if (!stage || !start) return;
    const pos = stage.getPointerPosition();
    if (!pos) return;
    setPan({ x: start.panX + (pos.x - start.x), y: start.panY + (pos.y - start.y) });
  };

  const onPanEnd = () => {
    startPos.current = null;
  };

  return (
    <div style={{ position: "fixed", inset: 0, overflow: "hidden", cursor: "grab" }}>
      <Stage
        ref={stageRef}
        width={width}
        height={height}
        offsetX={-pan.x}
        offsetY={-pan.y}
        onMouseDown={onPanStart}
        onTouchStart={onPanStart}
        onMouseMove={onPanMove}
        onTouchMove={onPanMove}
        onMouseUp={onPanEnd}
        onMouseLeave={onPanEnd}
        onTouchEnd={onPanEnd}
      >
        {/* Bottom layer: invisible full-viewport hit area that owns the pan. */}
        <Layer>
          <Rect
            x={GRID_MIN}
            y={GRID_MIN}
            width={GRID_MAX - GRID_MIN}
            height={GRID_MAX - GRID_MIN}
            fill="#f3f5f7"
          />
        </Layer>

        {/* Grid + sample content. These are in *world* coords; the Stage's
            offsetX/offsetY pan moves them all together. */}
        <Layer>
          {gridLines.map((line, i) => (
            <Line
              key={i}
              points={line.points}
              stroke="#dfe3e8"
              strokeWidth={1}
              listening={false}
            />
          ))}

          {/* Sample shapes so panning is visible. */}
          <Text x={0} y={0} text="(0,0) world origin" fill="#2563eb" fontSize={18} listening={false} />
          <Rect x={120} y={60} width={140} height={90} fill="#2563eb" opacity={0.15} cornerRadius={8} listening={false} />
        </Layer>
      </Stage>

      {/* HUD */}
      <div
        style={{
          position: "absolute",
          top: 12,
          left: 12,
          padding: "6px 10px",
          background: "rgba(255,255,255,0.85)",
          borderRadius: 8,
          fontSize: 13,
          fontFamily: "ui-monospace, monospace",
          pointerEvents: "none",
          boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
        }}
      >
        Drag to pan · pan = ({Math.round(pan.x)}, {Math.round(pan.y)})
      </div>
    </div>
  );
}