# SynAck — Interactive Network Protocol Visualizer

**SynAck** is a 100% client-side, dark-mode network telemetry console that visualizes how internet protocols exchange packets in real time—built for engineers, students, and systems enthusiasts.

**Live Demo:** [https://syn-ack.vercel.app/](https://syn-ack.vercel.app/)  
**GitHub Pages Mirror:** [https://briansager.github.io/SynAck/](https://briansager.github.io/SynAck/)

---

## Key Features

- **8 Interactive Protocols:** Step-by-step packet simulations for **HTTP/1.1**, **HTTPS (TLS 1.3)**, **DNS**, **WebSocket (RFC 6455)**, **TCP (RFC 9293)**, **QUIC (HTTP/3)**, **WebRTC (P2P)**, and **SSH (SSH-2.0)** with OSI Layer 1–7 highlighting.
- **Tri-Mode Stage (`NETWORK` | `SEQUENCE` | `RACE`):**
  - **Network:** Animated SVG hardware topology with glowing node states and traveling packet pills.
  - **Sequence:** Live UML-style sequence diagram with vertical node lifelines and directional arrows.
  - **Split-Screen Race Mode:** Side-by-side protocol comparison (`HTTPS vs QUIC`, `HTTP vs HTTPS`, `WebSocket vs HTTP`, or any custom pair) on a shared clock with Finish-Line Delta telemetry and victory chime.
- **Live Lab Controls & URL Composer:** Toggle **DNS Cache (`MISS` | `HIT` 0ms)** and **TLS Resumption (`1-RTT` | `0-RTT` Early Data)** in real time, and customize the **HTTP Method (`GET`/`POST`/`DELETE`)**, **Host & Path**, and **Status Code (`200`/`404`/`500`)**—dynamically updating packet pills, headers, and Hex/ASCII dumps.
- **Click-to-X-Ray Packet Dissector:** Click any traveling packet pill, sequence arrow, race frame, or Packet Flow row to pause playback and inspect encapsulated OSI headers (`L2 Ethernet` → `L3 IPv4` → `L4 TCP/UDP` → `L7 Payload`) with a live monospace **Hex / ASCII dump**.
- **Fault Injection (`NORMAL` | `LATENCY` | `DROP`):** Simulate `+300ms JITTER` high-latency links or mid-flight packet drops with red error logging and automatic visual retransmission.
- **Shareable Telemetry & Capture Export:** Live URL hash deep-linking with a one-click **Share / Copy Link** button, plus **`.JSON`** (full L2–L7 capture) and **`.TXT`** (Wireshark/tcpdump-style trace) export directly from the Packet Flow panel.
- **Procedural Web Audio & Keyboard Shortcuts:** Zero-asset Web Audio API synthesizer (muted by default), `Ctrl+K` / `Cmd+K` Command Palette, `Space` (Play/Pause), `←`/`→` (Step), `R` (Reset), `M` (Mute), `?` (Shortcuts), and `Esc` (Close).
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

SynAck is dual-host ready for zero-cost static deployment:
- **Vercel (Primary):** Automatically builds with `base: '/'` (`VERCEL=1`) and SPA rewrites via [`vercel.json`](vercel.json) at [https://syn-ack.vercel.app/](https://syn-ack.vercel.app/).
- **GitHub Pages (Mirror):** Automatically builds with `base: '/SynAck/'` and deploys `./dist` on push to `main` via [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).
