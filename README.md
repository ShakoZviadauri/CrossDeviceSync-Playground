# ⚡️ CrossDeviceSync

[![License MIT](https://img.shields.io/badge/license-MIT-green.svg)](./LICENSE) [![Status Experimental](https://img.shields.io/badge/status-experimental-orange.svg)](#-roadmap) [![Made with Vanilla JS](https://img.shields.io/badge/made%20with-vanilla%20JS-4C1.svg)](#-architecture-at-a-glance)

> **CrossDeviceSync** — ultra-lightweight JavaScript library for broadcasting state changes across browser tabs and devices.  
> Build real-time cross-context experiences without external dependencies.

---

## 📋 Table of Contents

1. [Overview](#-overview)
2. [Key Features](#-key-features)
3. [Live Demo & Sandbox](#-live-demo--sandbox)
4. [Installation](#-installation)
5. [Quick Start](#-quick-start)
6. [API Essentials](#-api-essentials)
7. [Presets](#-presets)
8. [Lifecycle Hooks](#-lifecycle-hooks)
9. [Configuration Reference](#-configuration-reference)
10. [Architecture at a Glance](#-architecture-at-a-glance)
11. [Advanced Recipes](#-advanced-recipes)
12. [Development Workflow](#-development-workflow)
13. [Roadmap](#-roadmap)
14. [FAQ](#-faq)
15. [License](#-license)

---

## 🌍 Overview

CrossDeviceSync bridges the gap between multiple browser contexts using native browser capabilities. It automatically chooses the best transport available (`BroadcastChannel`, `localStorage`, custom) and guarantees delivery using an offline queue.

**Why it matters**
- Update order statuses in admin panels in real time
- Keep dashboards in sync across large displays or kiosks
- Power collaborative apps that share critical events instantly

---

## 🚀 Key Features

- **Real-Time Sync (Tabs & Devices)** – refresh UI across open tabs within milliseconds  
- **Offline Resilience** – queue messages and deliver them the moment connectivity returns  
- **Composable Hooks** – plug into lifecycle callbacks for complete control  
- **Smart Fallbacks** – automatically swap between `BroadcastChannel` and `localStorage`  
- **Preset Configurations** – ship with ready-to-use configurations for common scenarios  
- **Zero Dependencies** – featherlight footprint powered by vanilla JavaScript

---

## 🧪 Live Demo & Sandbox

Project ships with an interactive playground.

- Open `index.html` in two tabs at the same time  
- Create, cancel, or restock an order  
- Watch the companion tab update instantly  

Want to record a GIF for the README? Use [Screen Studio](https://www.screen.studio/) or [LICEcap](https://www.cockos.com/licecap/) and drop it inside `docs/assets/`.

### Visual Preview

![Sandbox demo preview](docs/assets/sandbox-demo.gif)

> If you prefer a static image, replace the GIF with `docs/assets/sandbox-dashboard.png`.

---

## 📦 Installation

### Option A — Script Tag

```html
<script src="./utils/cross-device-sync.js"></script>
```

### Option B — Bundler (alias suggestion)

```js
import CrossDeviceSync from "./utils/cross-device-sync.js";
```

*(NPM package is on the roadmap; feel free to adapt the bundler path to your project structure.)*

---

## ⚡ Quick Start

```js
import CrossDeviceSync from "./utils/cross-device-sync.js";

const sync = CrossDeviceSync.createBasic({
  userId: "demo-user-123",
  getState: (done) => {
    fetch("/api/state")
      .then((response) => response.json())
      .then((data) => done(data))
      .catch(() => done(null));
  },
  refreshUI: (state) => {
    console.info("UI refreshed:", state);
  },
});

sync.broadcast({ type: "order-created", id: 42 });
sync.refreshImmediate();
```

---

## 🧰 API Essentials

| Method | Description |
|--------|-------------|
| `CrossDeviceSync.create(config)` | Create a fully customized sync instance |
| `CrossDeviceSync.createBasic(config)` | Quick helper with sensible defaults |
| `sync.broadcast(payload)` | Send a message to every connected tab |
| `sync.refreshImmediate()` | Trigger an on-demand refresh (bypass polling) |
| `sync.destroy()` | Clean up listeners and release resources |
| `sync.registerTransport(factory)` | Register a custom transport implementation |

---

## 🧩 Presets

| Preset | Ideal scenario | What it includes |
|--------|----------------|------------------|
| `ajax` | REST API polling + offline queue | Automatic polling, retry logic |
| `realtime` | WebSocket/SignalR environments | Polling disabled, lean broadcast path |
| `dashboard` | Read-only dashboards on big displays | Diff-based refresh and batching |

```js
const ajaxPreset = CrossDeviceSync.presets.ajax({ pollInterval: 7000 });

const sync = CrossDeviceSync.create({
  userId: 42,
  getState,
  ...ajaxPreset,
});
```

---

## 🪄 Lifecycle Hooks

| Hook | When it fires | Example use |
|------|---------------|-------------|
| `getState(done)` | When fetching the latest state | Combine API response with cached data |
| `onStateChange(info)` | After state is refreshed | Trigger UI repaint or show toast notifications |
| `onRemoteEvent(message)` | When a remote tab broadcasts an event | Append entries to an audit log |
| `beforeBroadcast(payload)` | Right before a payload goes out | Validate or enforce rate limits |
| `afterBroadcast(info)` | After attempting to send | Send telemetry or enqueue fallback |
| `beforeRefresh()` / `afterRefresh(snapshot)` | During the polling cycle | Toggle loading indicators |

---

## ⚙️ Configuration Reference

| Parameter | Type | Description |
|-----------|------|-------------|
| `userId` | `string` | Shared identifier across tabs |
| `broadcastChannelName` | `string` | Channel name (`"cross-device-sync"` by default) |
| `storageKey` | `string` | Fallback key for `localStorage` |
| `enableOfflineQueue` | `boolean` | Enable or disable the message queue |
| `pollInterval` | `number` | Polling interval in milliseconds |
| `debug` | `boolean` | Toggle verbose logging for development |

---

## 🏗️ Architecture at a Glance

1. **Transport Layer** – `BroadcastChannel`, `localStorage`, or custom transports  
2. **Serializer** – JSON envelopes with metadata (`origin`, `timestamp`)  
3. **Router** – local dispatch to registered listeners and hooks  
4. **Queue Manager** – offline-first retry pipeline  

```mermaid
flowchart TD
  A[UI Action] --> B[CrossDeviceSync Core]
  B --> C{Transport Available?}
  C -->|Yes| D[BroadcastChannel]
  C -->|No| E[localStorage Queue]
  D --> F[Remote Tab]
  E --> F
  F --> G[refreshUI]
```

*(Mermaid diagram render type resolves automatically on GitHub.)*

---

## 🧪 Advanced Recipes

### Custom Transport (e.g., WebSocket)

```js
sync.registerTransport((context) => ({
  type: "websocket",
  publish: (message) => socket.send(JSON.stringify(message)),
  destroy: () => socket.close(),
}));
```

### Selective Broadcasting

```js
sync.broadcast(
  { type: "order-updated", payload: order },
  { targets: ["admin", "dashboard"] }
);
```

*(Implement target filtering inside your `beforeBroadcast` hook.)*

### Observability

```js
const sync = CrossDeviceSync.create({
  debug: true,
  afterBroadcast: ({ payload, transport }) => {
    analytics.track("sync_broadcast", { transport, payload });
  },
});
```

---

## 🛠️ Development Workflow

- Run `npm install` if you plan to integrate tooling locally  
- Open `index.html` and enable debug mode with the `?debug=true` query param  
- Use DevTools → Application → Storage to observe queued messages  
- Add linting or unit tests to your stack as you extend the project (see Roadmap)

---

## 🗺️ Roadmap

- [ ] TypeScript declaration files  
- [ ] Official npm package + CDN bundle  
- [ ] WebSocket transport (built-in)  
- [ ] ESM build (`import { create } from "cross-device-sync"`)  
- [ ] Automated test suite (Jest / Vitest)  
- [ ] Storybook-style documentation site  

Want to help? Jump to the [Contribution Guidelines](#-contributing) below.

---

## 🤝 Contributing

1. Fork & clone the repository  
2. Create a feature branch (`git checkout -b feature/amazing-idea`)  
3. Add tests or a playground scenario where possible  
4. Run linters/tests (if configured)  
5. Open a Pull Request with a clear description and before/after GIF  

Report issues, feature requests, or questions via GitHub Issues.

---

## ❓ FAQ

**Q: Does it work in Safari?**  
A: Yes. Safari falls back to the `localStorage` transport because it lacks native `BroadcastChannel` support.

**Q: Can I use it on a Node.js server?**  
A: The library targets the browser. Server-side usage requires a custom transport that runs in your backend.

**Q: What if a tab closes unexpectedly?**  
A: Stale listeners are removed when `destroy()` is called or via garbage collection safeguards.

**Q: How large can payloads be?**  
A: We recommend keeping messages below 10 KB. For larger data, implement a custom serializer or persist the payload externally.

---

## 📜 License

MIT License © 2025  
Created with ❤️ by Shako

---

🎉 **CrossDeviceSync** gives you a straight path to real-time synchronization—use it as a micro-framework in modern JS apps and iterate quickly in the sandbox.
