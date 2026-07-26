import { useNavigate, useLocation } from "react-router-dom";
import { useHotkeys } from "react-hotkeys-hook";
import { useCallback } from "react";
import { useAtomState } from "@xstate/store-react";
import { boardRepoCreate, boardRepoDelete } from "../services/board-repo";
import { focusedBoardIdAtom } from "../stores/settings";

/**
 * App-level keyboard shortcuts with route scoping.
 * Mounted once in App.tsx, always active.
 *
 * Gallery shortcuts (only when pathname === "/"):
 *   - ctrl+n     → Create new board and navigate to it
 *   - delete     → Delete the currently focused board (wired in plan 006)
 *
 * Editor shortcuts (only when pathname starts with "/board/"):
 *   - escape        → Navigate back to gallery
 *   - ctrl+shift+f  → Toggle fullscreen
 *   - ctrl+s        → Trigger export dialog (wired in plan 008)
 */
export function KeyboardShortcuts() {
  const navigate = useNavigate();
  const location = useLocation();
  const [focusedBoardId] = useAtomState(focusedBoardIdAtom);

  const isGallery = location.pathname === "/";
  const isEditor = location.pathname.startsWith("/board/");

  const createBoard = useCallback(async () => {
    try {
      const board = await boardRepoCreate("Untitled Board");
      navigate(`/board/${board.id}`);
    } catch (err) {
      console.error("KeyboardShortcuts: create board failed:", err);
    }
  }, [navigate]);

  // Gallery: ctrl+n creates a new board
  useHotkeys(
    "ctrl+n",
    (e) => {
      e.preventDefault();
      if (isGallery) {
        createBoard();
      }
    },
    { enableOnFormTags: false, enabled: isGallery },
    [isGallery, createBoard]
  );

  // Editor: escape goes back to gallery
  useHotkeys(
    "escape",
    () => {
      if (isEditor) {
        navigate("/");
      }
    },
    { enableOnFormTags: true, enabled: isEditor },
    [isEditor, navigate]
  );

  // Editor: ctrl+shift+f toggles fullscreen
  useHotkeys(
    "ctrl+shift+f",
    (e) => {
      e.preventDefault();
      if (isEditor) {
        if (document.fullscreenElement) {
          void document.exitFullscreen();
        } else {
          void document.documentElement.requestFullscreen();
        }
      }
    },
    { enableOnFormTags: false, enabled: isEditor },
    [isEditor]
  );

  // Gallery: delete removes the focused board
  useHotkeys(
    "delete",
    (e) => {
      e.preventDefault();
      if (isGallery && focusedBoardId) {
        void (async () => {
          try {
            await boardRepoDelete(focusedBoardId);
            focusedBoardIdAtom.set(null);
          } catch (err) {
            console.error("KeyboardShortcuts: delete board failed:", err);
          }
        })();
      }
    },
    { enableOnFormTags: false, enabled: isGallery && focusedBoardId !== null },
    [isGallery, focusedBoardId]
  );

  // Editor: ctrl+s triggers export (handled by board.tsx directly;
  // this is a fallback that prevents browser save dialog)
  useHotkeys(
    "ctrl+s",
    (e) => {
      e.preventDefault();
      // Export is handled by the Board route component directly.
      // This hook just prevents browser's default save-page behavior.
    },
    { enableOnFormTags: false, enabled: isEditor },
    [isEditor]
  );

  return null;
}
