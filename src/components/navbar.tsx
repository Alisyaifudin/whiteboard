import { useState } from "react";
import { BoardMenu } from "@/components/board-menu";
import { BoardSettings } from "@/components/board-settings";
import { usePersistence, runSync } from "@/services/runtime";
import type { BoardMeta } from "@/services/persistence";

/**
 * Top navbar for the board.
 *  - left:   board menu        (BoardMenu)
 *  - center: editable title     (input, persisted to the active board's meta)
 *  - right:  settings dropdown   (BoardSettings)
 *
 * The bar floats above the canvas (pointer-events auto only on its interactive
 * children) so the empty canvas below stays pannable in the gaps.
 */
type BoardMetaPatch = Partial<Omit<BoardMeta, "id" | "createdAt">>;

export function Navbar({
  boardId,
  onBoardMetaChange,
}: {
  boardId: string | null;
  onBoardMetaChange: (patch: BoardMetaPatch) => void;
}) {
  const persistence = usePersistence();
  const [title, setTitle] = useState(() => {
    if (!boardId) return "Untitled board";
    try {
      return runSync(persistence.loadBoardMeta(boardId)).title;
    } catch {
      return "Untitled board";
    }
  });

  const onTitleChange = (next: string) => {
    setTitle(next);
    if (boardId) onBoardMetaChange({ title: next });
  };

  return (
    <header
      className="absolute inset-x-0 top-0 z-30 flex h-12 items-center px-2 bg-[var(--card)]/80 text-[var(--card-foreground)] backdrop-blur-md border-b border-[var(--border)]"
      style={{ pointerEvents: "none" }}
    >
      {/* Left: menu */}
      <div style={{ pointerEvents: "auto" }}>
        <BoardMenu />
      </div>

      {/* Center: title input */}
      <div className="flex flex-1 justify-center">
        <input
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          aria-label="Board title"
          placeholder="Untitled board"
          className="w-64 max-w-[40vw] rounded-md border border-transparent bg-transparent px-2 py-1 text-center text-sm font-medium text-[var(--foreground)] outline-none transition-colors hover:border-[var(--border)] focus:border-[var(--ring)] focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          style={{ pointerEvents: "auto" }}
        />
      </div>

      {/* Right: settings */}
      <div className="ml-auto" style={{ pointerEvents: "auto" }}>
        <BoardSettings boardId={boardId} onBoardMetaChange={onBoardMetaChange} />
      </div>
    </header>
  );
}