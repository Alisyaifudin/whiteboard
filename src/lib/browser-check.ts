/**
 * Checks if IndexedDB is available in the current browser.
 */
export function checkIndexedDB(): boolean {
  try {
    return typeof indexedDB !== "undefined" && indexedDB !== null;
  } catch {
    return false;
  }
}
