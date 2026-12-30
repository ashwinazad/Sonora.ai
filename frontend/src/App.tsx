import { PanelRightOpen } from "lucide-react";
import { useEffect } from "react";
import { smartMetronome } from "./audio/Metronome";
import { RightPanel } from "./components/RightPanel";
import { Sidebar } from "./components/Sidebar";
import { TransportBar } from "./components/TransportBar";
import { AIToolsPage } from "./pages/AIToolsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { HistoryPage } from "./pages/HistoryPage";
import { IntelligencePage } from "./pages/IntelligencePage";
import { LibraryPage } from "./pages/LibraryPage";
import { SeparationPage } from "./pages/SeparationPage";
import { SettingsPage } from "./pages/SettingsPage";
import { StudioPage } from "./pages/StudioPage";
import { useAppStore } from "./stores/useAppStore";

export function App() {
  const {
    activeNav,
    rightPanelOpen,
    toggleRightPanel,
    togglePlayPause,
    toggleLoop,
    undoEdit,
    redoEdit,
    transport,
    analysis,
    metronomeEnabled,
    metronomeVolume,
    beatGridOffsetSec,
  } = useAppStore();

  useEffect(() => {
    if (transport.isPlaying && analysis) {
      smartMetronome.syncToTime(
        transport.currentTimeSec,
        analysis.beats,
        metronomeEnabled,
        metronomeVolume,
        beatGridOffsetSec
      );
    } else if (!transport.isPlaying) {
      smartMetronome.reset();
    }
  }, [
    transport.isPlaying,
    transport.currentTimeSec,
    analysis,
    metronomeEnabled,
    metronomeVolume,
    beatGridOffsetSec,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undoEdit();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redoEdit();
      } else if (e.code === "Space") {
        e.preventDefault();
        togglePlayPause();
      } else if (e.key.toLowerCase() === "l") {
        toggleLoop();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [togglePlayPause, toggleLoop, undoEdit, redoEdit]);

  const renderMainContent = () => {
    switch (activeNav) {
      case "dashboard":
        return <DashboardPage />;
      case "settings":
        return <SettingsPage />;
      case "library":
        return <LibraryPage />;
      case "separation":
        return <SeparationPage />;
      case "studio":
        return <StudioPage />;
      case "intelligence":
        return <IntelligencePage />;
      case "ai-tools":
        return <AIToolsPage />;
      case "history":
        return <HistoryPage />;
    }
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-bg-main text-text-primary">
      {/* Main 3-Column Studio Shell */}
      <div className="flex min-h-0 flex-1">
        <Sidebar />

        <main className="relative flex-1 overflow-y-auto p-6">
          {!rightPanelOpen && (
            <button
              type="button"
              onClick={toggleRightPanel}
              title="Open Inspector"
              className="absolute right-6 top-6 inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-card px-2.5 py-1.5 text-xs text-text-secondary hover:text-text-primary"
            >
              <PanelRightOpen className="h-3.5 w-3.5" />
              Inspector
            </button>
          )}
          <div className="mx-auto max-w-6xl">{renderMainContent()}</div>
        </main>

        <RightPanel />
      </div>

      {/* Persistent Bottom Transport Bar */}
      <TransportBar />
    </div>
  );
}

export default App;
