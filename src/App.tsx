import { KeyboardShortcuts } from "./components/keyboard-shortcuts";
import { ErrorBoundary } from "./components/error-boundary";
import { ScreenReaderAnnouncer } from "./components/screen-reader-announcer";

function App() {
  return (
    <ErrorBoundary>
      <ScreenReaderAnnouncer />
      <KeyboardShortcuts />
    </ErrorBoundary>
  );
}

export default App;
