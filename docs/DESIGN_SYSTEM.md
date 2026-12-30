# Design System — SONORA AI

## 1. Visual Philosophy

A focused, low-glare, dark-themed digital audio workstation (DAW) interface designed for long practice and mixing sessions on Windows laptops (1080p / 1440p at 100%–150% display scaling).

## 2. Color Palette

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-main` | `#0B0D12` | Primary application canvas |
| `--bg-secondary` | `#12151C` | Sidebar, top/bottom transport bars, panels |
| `--bg-card` | `#191D27` | Track lanes, mixer strips, cards, modals |
| `--border-subtle` | `#292E3A` | Panel dividers, input borders, card outlines |
| `--accent-primary` | `#8B5CF6` | Primary actions, active playhead, selected state |
| `--accent-secondary` | `#22D3EE` | Waveform highlights, AI progress, secondary badges |
| `--text-primary` | `#F8FAFC` | Headings, primary labels |
| `--text-secondary` | `#94A3B8` | Metadata, hints, inactive labels |
| `--status-success` | `#22C55E` | Completed jobs, safe audio levels |
| `--status-error` | `#EF4444` | Clipping indicators, errors, destructive actions |

## 3. Typography

- **UI Text:** `Inter` (locally bundled via `@fontsource/inter`).
- **Technical Metrics:** `JetBrains Mono` (locally bundled via `@fontsource/jetbrains-mono`) for timestamps (`01:24.350`), BPM (`128.0`), sample rates (`44.1 kHz`), dB meters, and VRAM stats.

## 4. Layout Structure

- **Left Sidebar:** Dashboard, Music Library, AI Separation, Music Studio, Music Intelligence, AI Tools, History, Settings.
- **Main Workspace:** Waveform/multitrack timeline, mixer channels, chord timeline, lyrics panel, and editing toolbar.
- **Right Inspector Panel:** Track properties, AI model settings, audio effects rack, export configuration (collapsible/resizable).
- **Bottom Transport Bar:** Play/Pause/Stop, Seek, Previous/Next Section, Timestamp/Duration, Master Volume, BPM, Key, Loop A-B & Metronome toggles.

## 5. UX Standards

- Every view must implement **Loading**, **Empty**, and **Error** states.
- Keyboard shortcuts (`Space` = Play/Pause, `M` = Mute, `S` = Solo, `L` = Loop, `Ctrl+Z` / `Ctrl+Y` = Undo/Redo).
- Clear visual distinction between **Estimated** AI metadata (BPM/Key/Chords) and **User-Verified** edits.
