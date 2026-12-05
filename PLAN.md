# PLAN.md — Protocol Explorer (Telemetry Edition)

## 1. Vision & Aesthetic Direction
An interactive, browser-based network protocol visualizer that shows how data travels across the internet in real time.
- **Visual Style:** Tactile dark-mode telemetry console (`#090B10` canvas, `#11151E` panels, crisp `1px` borders, monospace data readouts, glowing accent traces for DNS/TCP/TLS/HTTP). All colors defined as CSS variables in `src/index.css` for easy theming.
- **Zero-Cost Constraint:** 100% client-side static app. No paid APIs, no backend, no external audio/image assets.

## 2. Tech Stack
- **Core:** React 19, TypeScript, Vite
- **Styling:** Tailwind CSS v4
- **Animation:** Framer Motion + SVG path interpolation
- **Audio:** Native Web Audio API (procedural telemetry blips, muted by default or toggleable)
- **Icons:** Lucide React

## 3. Architecture & Data Model
- `src/data/protocols.ts`: Declarative protocol definitions. Each protocol contains:
  - `id`, `name`, `category` (`CORE` | `APPLICATION` | `SECURITY`), `osiLayer` (1–7), `summary`
  - `nodes`: Topology entities (`client`, `router`, `internet`, `dns`, `server`) with normalized coordinates and IP labels
  - `steps`: Ordered steps with `title`, `description`, `packets[]` (`from`, `to`, `protocol`, `label`, `sizeBytes`, `headers`, `payload`, `timeOffsetMs`)
- `src/hooks/useSimulation.ts`: Deterministic playback controller managing `currentStepIndex`, `currentPacketIndex`, `isPlaying`, `speed`, `faultMode` (`none` | `latency` | `drop`), and `packetLog[]`.
- `src/audio/telemetrySynth.ts`: Lightweight Web Audio API synthesizer with distinct short tones for `DNS`, `TCP`, `TLS`, `HTTP`, and `ERROR`.

## 4. Milestones

### Milestone 1: Core Shell & Simulation Engine
- Scaffold Vite + React + TypeScript + Tailwind CSS v4 + Framer Motion + Lucide React.
- Build the 4-panel desktop workspace:
  1. **Top Bar:** App title, OSI Layer 1–7 indicator (highlights active protocol layer), `Ctrl+K` search trigger, Audio toggle.
  2. **Left Sidebar:** Protocol list with category filter tabs (`ALL`, `CORE`, `APPLICATION`, `SECURITY`) and expandable step list.
  3. **Center Stage:** Interactive SVG `Network` topology with animated dashed links and smooth traveling packet badges.
  4. **Bottom Panel:** `Packet Flow` table (No., Time, Source, Destination, Protocol, Info, Size) + playback controls (`Speed`, `Play/Pause`, `Step`, `Reset`).
  5. **Right Sidebar:** `Step Details` inspector with plain-English explanation and structured key-value metadata.
- Implement full step & packet data for **HTTP**, **HTTPS (TLS 1.3)**, and **DNS**.

### Milestone 2: Signature Interactions & Polish
- Add `Network` / `Sequence` view toggle in the Center Stage (rendering a live UML-style sequence diagram synced to the same simulation state).
- Implement **Click-to-X-Ray**: Clicking any packet pill or `Packet Flow` row pauses playback and reveals an encapsulated OSI header breakdown.
- Add **Fault Injection** controls (`Normal`, `High Latency`, `Packet Drop` with visual drop + TCP retransmit).
- Wire up procedural Web Audio telemetry (`telemetrySynth.ts`) with a top-bar mute/unmute button.
- Add `Ctrl+K` / `Cmd+K` command palette for instant protocol jumping.
- Add 3 additional protocols: **WebSocket**, **TCP**, and **QUIC (HTTP/3)**.

### Milestone 3: Responsive QA, SEO & Deployment
- Make layout fully responsive for mobile/tablet (collapsible drawers for Protocol List and Step Details, touch-friendly playback bar).
- Add keyboard shortcuts (`Space`: Play/Pause, `ArrowRight`: Step, `R`: Reset, `Escape`: Close modals).
- Add SEO meta tags, OpenGraph tags, and custom SVG favicon.
- Configure zero-cost deployment (GitHub Pages workflow / `vite.config.ts` base handling) and write a portfolio-ready `README.md`.