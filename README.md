# SynAck — Interactive Network Protocol Visualizer

**SynAck** is a 100% client-side, dark-mode network telemetry console that visualizes how internet protocols exchange packets in real time—built for engineers, students, and systems enthusiasts.

**Live Demo:** [https://briansager.github.io/SynAck/](https://briansager.github.io/SynAck/)

---

## Key Features

- **6 Interactive Protocols:** Step-by-step packet simulations for **HTTP/1.1**, **HTTPS (TLS 1.3)**, **DNS**, **WebSocket (RFC 6455)**, **TCP (RFC 9293)**, and **QUIC (HTTP/3)** with OSI Layer 1–7 highlighting.
- **Dual-Mode Stage (`NETWORK` | `SEQUENCE`):** Toggle seamlessly between an animated SVG hardware topology and a synchronized UML-style sequence diagram with vertical node lifelines.
- **Click-to-X-Ray Packet Dissector:** Click any traveling packet pill, sequence arrow, or Wireshark-style log row to pause playback and inspect encapsulated OSI headers (`L2 Ethernet` → `L3 IPv4` → `L4 TCP/UDP` → `L7 Payload`) alongside a live monospace **Hex / ASCII dump**.
- **Fault Injection (`NORMAL` | `LATENCY` | `DROP`):** Simulate `+300ms JITTER` high-latency links or mid-flight packet drops with red error logging and automatic visual retransmission.
- **Procedural Web Audio Telemetry:** Zero-asset Web Audio API synthesizer generating subtle pitch-mapped blips per protocol (and a distinct low fault buzz on drops), muted by default.
- **Command Palette & Keyboard Shortcuts:** Press `Ctrl+K` / `Cmd+K` to fuzzy-jump to any protocol or step, plus `Space` (Play/Pause), `←`/`→` (Step), `R` (Reset), `M` (Mute), `?` (Shortcuts), and `Esc` (Close).
- **Responsive Telemetry Console:** Full 4-panel desktop workspace that adapts cleanly into slide-over drawers on tablet and mobile viewports.

---

## Tech Stack

- **Core:** React 19, TypeScript, Vite 6
- **Styling:** Tailwind CSS v4 (CSS custom-property telemetry theme)
- **Animation:** Framer Motion + SVG path interpolation
- **Icons:** Lucide React
- **Audio:** Native Web Audio API (zero external audio files)

---

## Local Development

```bash
# Install dependencies
npm install

# Start the development server
npm run dev

# Type-check and build for production
npm run build
```

---

## Deployment

SynAck is configured for zero-cost static hosting on **GitHub Pages** via [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). Every push to `main` runs `npm ci && npm run build` with `base: '/SynAck/'` and publishes `./dist` automatically.
