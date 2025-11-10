# ⚡️ CrossDeviceSync

[![License MIT](https://img.shields.io/badge/license-MIT-green.svg)](./LICENSE) [![Status Experimental](https://img.shields.io/badge/status-experimental-orange.svg)](#-roadmap) [![Made with Vanilla JS](https://img.shields.io/badge/made%20with-vanilla%20JS-4C1.svg)](#-architecture-at-a-glance)

> **CrossDeviceSync** — ultra-lightweight JavaScript library for broadcasting state changes across browser tabs and devices.  
> **CrossDeviceSync** — უმარტივესი გზა აპის სტატუსის სინქრონიზაციისთვის მრავალ ტაბსა და მოწყობილობას შორის.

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

**რატომ მნიშვნელოვანია?**
- Admin პანელებში შეკვეთების სტატუსის განახლება რეალურ დროში
- Dashboard-ებში სინქრონული მონაცემები მრავალი მონიტორისთვის
- Collaborative აპებში მნიშვნელოვანი ივენთების შენახვა და განახლება

---

## 🚀 Key Features

- **Real-Time Sync (Tabs & Devices)** – milliseconds-ში განახლებული UI ყველა ღია ტაბში  
- **Offline Resilience** – შეტყობინებების რიგი, რომელიც ინტერნეტის დაბრუნებისთანავე იგზავნება  
- **Composable Hooks** – lifecycle callback-ები სრული კონტროლისთვის  
- **Smart Fallbacks** – ავტომატური გადართვა `BroadcastChannel` ↔ `localStorage`  
- **Preset Configurations** – წინასწარ მომზადებული კონფიგურაციები ყველაზე ხშირი სცენარებისთვის  
- **Zero Dependencies** – ჯავშანივით მსუბუქი ბიბლიოთეკა vanilla JS-ით

---

## 🧪 Live Demo & Sandbox

Project ships with an interactive playground.

- გახსენი `index.html` ერთდროულად ორ ტაბში  
- სცადე შეკვეთის შექმნა, გაუქმება ან მარაგის შეცვლა  
- მეორედ ღია ტაბში UI მყისიერად განახლდება  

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

| Method | აღწერა |
|--------|--------|
| `CrossDeviceSync.create(config)` | ქმნის სრულად მორგებულ instance-ს |
| `CrossDeviceSync.createBasic(config)` | opinionated helper საწყისი პარამეტრებით |
| `sync.broadcast(payload)` | აგზავნის შეტყობინებას ყველა ტაბში |
| `sync.refreshImmediate()` | აიძულებს ახლავე განახლებას (polling bypass) |
| `sync.destroy()` | ასუფთავებს რესურსებს და listener-ებს |
| `sync.registerTransport(factory)` | ამატებს custom transport-ს |

---

## 🧩 Presets

| Preset | რეალური გამოყენება | რა მოაქვს |
|--------|-------------------|-----------|
| `ajax` | REST API polling + offline queue | ავტომატური polling, retry logic |
| `realtime` | WebSocket/SignalR გარემო | polling გამორთულია, სწრაფი broadcast |
| `dashboard` | დიდ ეკრანებზე read-only მონაცემები | diff-based refresh, batching |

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

| Hook | როდის გამოიძახება | სასარგებლო მაგალითი |
|------|-------------------|----------------------|
| `getState(done)` | მდგომარეობის წამოღებისას | API call + cache merge |
| `onStateChange(info)` | refresh-ის შემდეგ | UI repaint / toast |
| `onRemoteEvent(message)` | სხვა ტაბიდან ივენთი მოვიდა | audit log update |
| `beforeBroadcast(payload)` | გაგზავნამდე | validation ან rate-limit |
| `afterBroadcast(info)` | გაგზავნის შემდეგ | telemetry ან fallback queue |
| `beforeRefresh()` / `afterRefresh(snapshot)` | polling ციკლი | loading ინდიკატორები |

---

## ⚙️ Configuration Reference

| პარამეტრი | ტიპი | აღწერა |
|-----------|------|--------|
| `userId` | `string` | საერთო იდენტიფიკატორი ტაბებს შორის |
| `broadcastChannelName` | `string` | არხის სახელი (`"cross-device-sync"` by default) |
| `storageKey` | `string` | `localStorage` fallback-ის გასაღები |
| `enableOfflineQueue` | `boolean` | ჩართე/გამორთე რიგი |
| `pollInterval` | `number` | polling ინტერვალი მილიწამებში |
| `debug` | `boolean` | დამატებითი ლოგები განვითარებისთვის |

---

## 🏗️ Architecture at a Glance

1. **Transport Layer** – `BroadcastChannel`, `localStorage`, ან custom transport  
2. **Serializer** – JSON envelope-ები with metadata (`origin`, `timestamp`)  
3. **Router** – local dispatch to registered listeners და hooks  
4. **Queue Manager** – offline-first retry მექანიზმი  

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

*(Mermaid diagram rendertype განისაზღვრება GitHub-ში ავტომატურად.)*

---

## 🧪 Advanced Recipes

### Custom Transport (მაგ. WebSocket)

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

- `npm install` *(თუ ადგილობრივად იყენებ tooling-ს)*
- გახსენი `index.html` და debug-ს ჩართე `?debug=true` query param-ით  
- გამოიყენე DevTools → Application → Storage რომ ნახო queued შეტყობინებები  
- ლინტინგი ან unit ტესტები? დაამატე შენს stack-ში (იხ. Roadmap)

---

## 🗺️ Roadmap

- [ ] TypeScript declaration files  
- [ ] Official npm package + CDN bundle  
- [ ] WebSocket transport (built-in)  
- [ ] ESM build (`import { create } from "cross-device-sync"`)  
- [ ] Automated test suite (Jest / Vitest)  
- [ ] Storybook-style documentation site  

Want to help? იხილე [Contribution Guidelines](#-contributing) ქვემოთ.

---

## 🤝 Contributing

1. Fork & clone repository  
2. შექმენი feature branch (`git checkout -b feature/amazing-idea`)  
3. დაამატე იდეალურ შემთხვევაში ტესტები ან playground scenario  
4. გაუშვი ლინტერი/ტესტები (თუ არსებობს)  
5. გახსენი Pull Request აღწერითა და before/after GIF-ით  

Issues, Feature Requests, და Questions – გახსენი GitHub Issues-ში.

---

## ❓ FAQ

**Q: მუშაობს თუ არა Safari-ში?**  
A: დიახ. Safari არ უჭერს მხარს `BroadcastChannel`-ს, ამიტომ fallback ხდება `localStorage`-ზე.

**Q: შემიძლია გამოვიყენო Node.js სერვერზე?**  
A: ბიბლიოთეკა ბრაუზერისთვისაა. Server-side ბექენდს დასჭირდება საკუთარი transport.

**Q: რა მოხდება თუ ტაბი დაიხურა?**  
A: გაფილტრავს stale listeners-ს `destroy()`-ის ზარზე ან garbage collection-ის დროს.

**Q: რა ხდება დიდ payload-ებთან?**  
A: რეკომენდირებულია 10KB-მდე შეტყობინებები. მეტი ინფორმაციისთვის გამოიყენე custom serializer.

---

## 📜 License

MIT License © 2025  
Created with ❤️ by Shako

---

🎉 **CrossDeviceSync** გაძლევს მარტივ გზას რეალური სინქრონიზაციის ასაშენებლად — გამოიყენე როგორც micro-framework modern JS აპებში და დატესტე შენი იდეები sandbox-ში.
