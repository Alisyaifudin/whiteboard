import { useEffect, useRef, useState } from "react";
import { useAtomState } from "@xstate/store-react";
import { announcementAtom } from "../stores/settings";

/**
 * Screen reader announcer using aria-live region.
 * Components can announce messages by setting the announcementAtom.
 * The message is cleared after it's been read out.
 */
export function ScreenReaderAnnouncer() {
  const [message] = useAtomState(announcementAtom);
  const [displayedMessage, setDisplayedMessage] = useState("");
  const clearRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (message) {
      // Clear previous timeout
      if (clearRef.current) clearTimeout(clearRef.current);

      // Temporarily clear and re-set to force re-read
      setDisplayedMessage("");
      requestAnimationFrame(() => {
        setDisplayedMessage(message);
      });

      // Clear after a short delay
      clearRef.current = setTimeout(() => {
        setDisplayedMessage("");
        announcementAtom.set(null);
      }, 100);
    }
  }, [message]);

  if (!displayedMessage) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
    >
      {displayedMessage}
    </div>
  );
}
