import {
  AudioLines,
  Cpu,
  History,
  LayoutDashboard,
  Library,
  Settings,
  Sliders,
  Sparkles,
  Wand2,
} from "lucide-react";
import { useAppStore } from "../stores/useAppStore";
import type { NavSection } from "../types/studio";

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "library", label: "Music Library", icon: Library },
  { id: "separation", label: "AI Separation", icon: AudioLines },
  { id: "studio", label: "Music Studio", icon: Sliders },
  { id: "intelligence", label: "Music Intelligence", icon: Sparkles },
  { id: "ai-tools", label: "AI Tools", icon: Wand2 },
  { id: "history", label: "History", icon: History },
  { id: "settings", label: "Settings", icon: Settings },
];

export function Sidebar() {
  const { activeNav, setActiveNav, settings } = useAppStore();

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-border-subtle bg-bg-secondary">
      {/* Brand Header */}
      <div className="flex h-14 items-center gap-2.5 border-b border-border-subtle px-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-primary/20 text-accent-primary ring-1 ring-accent-primary/40">
          <AudioLines className="h-4 w-4" />
        </div>
        <div className="leading-tight">
          <div className="text-sm font-bold tracking-wide text-text-primary">
            SONORA <span className="text-accent-primary">AI</span>
          </div>
          <div className="font-mono text-[10px] text-text-secondary">
            LOCAL STUDIO v0.3
          </div>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Main Navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveNav(item.id)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                isActive
                  ? "bg-accent-primary/15 text-text-primary ring-1 ring-accent-primary/40"
                  : "text-text-secondary hover:bg-bg-card hover:text-text-primary"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive ? "text-accent-primary" : "text-text-secondary"
                }`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Local Hardware Footer */}
      <div className="border-t border-border-subtle p-3">
        <div className="rounded-lg border border-border-subtle bg-bg-card px-3 py-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium text-text-primary">
              <Cpu className="h-3.5 w-3.5 text-accent-secondary" />
              Compute Mode
            </span>
            <span className="font-mono text-[11px] uppercase text-accent-secondary">
              {settings.computeDevice}
            </span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-text-secondary">
            100% Offline • Local Only
          </div>
        </div>
      </div>
    </aside>
  );
}
