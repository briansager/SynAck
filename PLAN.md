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

### Milestone 4: Split-Screen Race Mode & +2 Advanced Protocols
- Add **WebRTC** (`APPLICATION`, L7: SDP Signaling → STUN Binding → ICE Check → DTLS-SRTP → Direct P2P RTP/UDP) and **SSH** (`SECURITY`, L7: TCP → SSH-2.0 → Curve25519 KEX → Ed25519 USERAUTH → Encrypted Shell) with full L2/L3/L4/L7 X-Ray headers.
- Add a `RACE` third mode to the Center Stage (`NETWORK` | `SEQUENCE` | `RACE`) rendering a split-screen side-by-side comparison arena (`Lane A` vs `Lane B`) with preset matchups (`HTTPS vs QUIC`, `HTTP vs HTTPS`, `WebSocket vs HTTP`), custom protocol selectors, shared simulated clock, Fault Mode support, winner chime, and Finish-Line Delta telemetry.

### Milestone 5: Interactive Lab Controls & Live URL Composer
- Add live **Lab Controls** in the Center Stage header for `DNS Cache` (`MISS` | `HIT`, dynamically skipping external DNS queries with `CACHED (0ms)` badges and recalculated timestamps) and `TLS Resumption` (`1-RTT` | `0-RTT`, compressing TLS/QUIC handshakes with `0-RTT EARLY DATA` indicators).
- Add an **Interactive URL / Request Composer** bar (`GET` | `POST` | `DELETE`, editable Host & Path input, `200 OK` | `404` | `500` status selector) powered by `src/utils/applyLabConfig.ts` to live-inject custom headers, status tints, and payloads into the topology, Packet Flow log, Step Details, and X-Ray Hex/ASCII dump.

### Milestone 6: Shareable Telemetry (URL Deep-Linking & Capture Export)
- Sync active protocol (`p`), stage view (`v`), fault mode (`f`), DNS cache (`dns`), TLS resumption (`tls`), and HTTP method/status (`m`/`st`) to `window.location.hash` via `window.history.replaceState` with safe initial hydration (`src/utils/urlState.ts`) and a Top Bar **Share / Copy Link** button.
- Add `.JSON` (`synack-<protocol>-capture.json` with full L2–L7 headers) and `.TXT` (Wireshark/tcpdump-style aligned `synack-<protocol>-trace.txt`) packet capture exports in `PacketFlowPanel.tsx`.

### Milestone 7: UI Polish — Theme Switcher, Isometric Device Icons & Studio Web Audio
- Add a 3-mode CSS variable theme switcher (`DARK` Telemetry Dark, `NIGHT` Midnight OLED, `DAY` Blueprint Day) persisted in `localStorage` via `data-theme` on `<html>` with a Top Bar cycle button.
- Replace simple node glyphs with custom **isometric SVG hardware illustrations** (`src/components/DeviceIcons.tsx`: Workstation/Laptop, Mobile Phone, Dual-Antenna Router, Stacked DNS Tower, Multi-Blade Server Rack, and Backbone Mesh) across Network Topology and Sequence Diagram lifelines.
- Upgrade `src/audio/telemetrySynth.ts` to a studio-grade 2-oscillator detuned sine/triangle pluck synth with low-pass filter envelope, stereo panning, musical pentatonic pitch mapping, master soft-limiter, tactile UI clicks, damped thud + filtered static drop fault sound, and a 3-note Race Mode victory chord.

### Milestone 8: Cinematic Camera, Dual Parallel Lanes & Dual-Host Deployment
- Add **Progressive Discovery** and a Framer Motion **Cinematic Auto-Camera** (`CINEMATIC` | `FULL MAP`) with safe-zone vertical/horizontal centering and varied 2D spatial layouts.
- Upgrade cables to **Dual Parallel Directional Dashed Lanes** (`±8px` offset quadratic Bézier paths with crisp SVG `<marker>` arrowheads) lighting up only the active Outgoing or Incoming lane.
- Make deployment dual-host ready for **Vercel** (`https://syn-ack.vercel.app/`) and **GitHub Pages** (`https://briansager.github.io/SynAck/`) via environment-aware `vite.config.ts` and `vercel.json`.

### Milestone 9: Modular Protocol Architecture & Core Networking Pack (+9 Protocols)
- Refactor `src/data/protocols.ts` into modular category files (`src/data/protocols/types.ts`, `core.ts`, `application.ts`, `security.ts`, `index.ts`) with a thin backward-compatible re-export.
- Add 9 Core Networking protocols (**UDP**, **IP**, **IPv6**, **BGP**, **DHCP**, **ICMP**, **IGMP**, **Ethernet**, **PPPoE**) bringing the library to 17 protocols, with live category counts in the Left Sidebar.

### Milestone 10 & 11: Full 39-Protocol Library Complete (`securityPack.ts`, `media.ts`, `mailFiles.ts`, `proxyOt.ts`)
- **Security & Modern Pack (+8):** Added **WireGuard**, **IPsec**, **OpenVPN**, **OAuth 2.0 (PKCE)**, **mTLS**, **Wi-Fi (WPA3)**, **gRPC**, and **MQTT**.
- **Media, Mail, File & Proxy/OT Pack (+14):** Added **SIP**, **RTSP**, **RTMP**, **NTP**, **Captive Portal**, **SMTP**, **POP3**, **IMAP**, **FTP**, **SMB**, **HTTP Proxy**, **SOCKS5**, **Reverse Proxy**, and **Modbus** — completing all **39/39 protocols** (`12 CORE`, `19 APPLICATION`, `8 SECURITY`) with full 2D layouts, X-Ray headers, Race Mode, and `Ctrl+K` search.

### Milestone 12: Multi-Language i18n Switcher (22 Languages) & RTL Support
- Built zero-dependency React Context i18n system (`src/i18n/I18nContext.tsx`, `languages.ts`, `translations.ts`) with `localStorage` persistence (`synack_lang`) and browser language auto-detection across all 22 languages (`EN`, `ES`, `PT`, `FR`, `IT`, `DE`, `NL`, `PL`, `SQ`, `TR`, `ID`, `VI`, `EL`, `UK`, `RU`, `ZH-CN`, `ZH-TW`, `JA`, `KO`, `HI`, `AR`, `HE`).
- Added a themed 2-column `LanguageModal.tsx` triggered from the Top Bar globe button, plus automatic `dir="rtl"` layout switching for Arabic and Hebrew with `dir="ltr"` guards on the SVG topology canvas, IP/port columns, and X-Ray Hex/ASCII dump.

### Milestone 13: Sidebar Progress Checkmarks & Polish
- Added `src/hooks/useCompletedProtocols.ts` persisting completed protocol IDs in `localStorage` (`synack_completed_protocols`), automatically marking protocols completed when the final frame is reached during playback or stepping.
- Added uncompleted rings (`○`), animated emerald checkmark badges (`✓`), an `X / 39` exploration progress bar, and an unobtrusive progress reset button in `ProtocolSidebar.tsx` wired through `useI18n()`.

### Milestone 14: "Debug the Outage" Challenge Mode
- Created 5 forensic incident captures in `src/data/challenges.ts` (**Expired TLS Certificate**, **Firewall Drop on Port 443**, **DNS NXDOMAIN**, **TCP Reset Loop**, **BGP Route Leak**) with authentic failing `L2`–`L7` headers and `localStorage` persistence (`synack_solved_challenges`).
- Added a **`DEBUG`** stage mode toggle (`X/5` badge) running captures natively on `NetworkTopology`, `PacketFlowPanel`, and `PacketXRayModal`, paired with `IncidentSelectorBar` and `OutageInspector` (Ticket, collapsible X-Ray Hint, Root Cause diagnosis quiz with chime/shake feedback, and Engineering Post-Mortem).

### Milestone 15: Wireshark Display Filter Bar & 50-Language i18n Expansion
- Upgraded the i18n system to **50 global languages** (English #1, Filipino #2, + 48 ranked by global internet population, 4 RTL languages `ar`/`ur`/`fa`/`he`) with a live-search `LanguageModal.tsx`.
- Built a zero-dependency Wireshark display filter parser & evaluator (`src/utils/packetFilter.ts`) supporting boolean combinators (`&&`/`and`, `||`/`or`, `!`/`not`, parentheses), protocol & `error`/`fault` keywords, field expressions (`src:`, `dst:`, `port:`, `size>`, `size>=`, `size<`, `size<=`, `size==`, `info:`), and plain-text fallback.
- Integrated a themed **Wireshark Display Filter Bar** inside `PacketFlowPanel.tsx` with authentic valid (emerald) / invalid (rose) syntax tints, inline quick-filter chips (`error`, `tcp`, `dns`, `tls`, `size>100`), live filtered row counters (`X / Y`), empty-state Clear Filter action, and seamless X-Ray inspection across Protocol and Debug modes.

### Milestone 16: Live Network Conditions & Custom Scenarios
- Built `src/utils/networkConditions.ts` with live `latencyMs` (`0`–`500ms`), `jitterMs` (`0`–`150ms`), and `lossPct` (`0`–`40%`) controls plus 5 one-click presets (**Ideal**, **Fiber**, **4G LTE**, **Flaky 3G**, **Satellite**).
- Wired conditions into `useSimulation.ts` and `NetworkTopology.tsx` so packet timestamps (`TIME`), animation travel durations, and probabilistic packet drops (with automatic `[RETRANSMIT]` for reliable transports like TCP/TLS/HTTP/QUIC vs. silent `[UDP DROP]` for unreliable transports) respond dynamically.
- Added `src/components/NetworkConditionsPopover.tsx` in the stage Lab Controls bar and extended `src/utils/urlState.ts` (`rtt`, `jitter`, `loss` hash params) so custom flaky-network scenarios can be shared via the **Share** button.