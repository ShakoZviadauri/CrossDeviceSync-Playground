## CrossDeviceSync Utility

CrossDeviceSync keeps AJAX-driven state in sync across browser tabs, windows, and devices. It wraps BroadcastChannel/localStorage fallbacks, optional polling, offline queuing, and a rich hook system into a single reusable module.

This guide contains a complete technical breakdown: installation, TypeScript support, presets, lifecycle hooks, transport templates, and testing strategies.

---

### Contents

1. [Installation](#installation)
2. [Quick Start](#quick-start)
3. [TypeScript & Tooling](#typescript--tooling)
4. [Distribution Formats](#distribution-formats)
5. [When to Use `create`](#when-to-use-create-instead-of-createbasic)
6. [Configuration Reference](#configuration-reference)
7. [Presets](#presets)
8. [API Reference](#api-reference)
9. [Usage Patterns](#usage-patterns)
10. [Architecture & Message Flow](#architecture--message-flow)
11. [Transports](#transports)
12. [Offline Queue](#offline-queue--recovery)
13. [Lifecycle Timeline](#lifecycle-timeline)
14. [Framework Recipes](#framework-recipes)
15. [Testing & Diagnostics](#testing--diagnostics)
16. [Playground Guide](#playground-guide)
17. [Integration Checklist](#integration-checklist)
18. [FAQ](#faq--troubleshooting)

---

### Installation

Choose the bundle that matches your environment:

- **UMD / Browser global:** `static/assets/js/utils/cross-device-sync.js` – loads `window.CrossDeviceSync`.
- **ES Module:** `static/assets/js/utils/cross-device-sync.esm.js` – `import CrossDeviceSync from './cross-device-sync.esm.js';`
- **CommonJS:** `const CrossDeviceSync = require('./static/assets/js/utils/cross-device-sync');`

The repo also exposes first-class typings at `types/cross-device-sync.d.ts`.

---

### Quick Start

```javascript
// 1) Create a lightweight instance with safe defaults
const sync = CrossDeviceSync.createBasic({
  userId: currentUserId,
  getState(done) {
    fetch('/api/session/state').then((res) => res.json()).then(done);
  },
  onUpdate(snapshot) {
    renderSnapshot(snapshot);
  },
});

// 2) Broadcast after each successful AJAX mutation
submitOrder().then((result) => {
  sync.broadcast({ orderId: result.id });
});

// 3) Clean up on unload / SPA route change
window.addEventListener('beforeunload', () => {
  sync.destroy();
});
```

`createBasic` wires the built-in transports, enables polling, debounces broadcasts, and queues messages offline automatically. Use `sync.updateConfig({...})` to tweak behaviour at runtime.

---

### TypeScript & Tooling

- Typings live at `types/cross-device-sync.d.ts`.
- Add to `tsconfig.json`:

  ```json
  {
    "compilerOptions": {
      "baseUrl": ".",
      "paths": {
        "cross-device-sync": ["./utils/cross-device-sync.esm.js"],
        "cross-device-sync/*": ["./types/cross-device-sync.d.ts"]
      }
    }
  }
  ```

- When publishing, set `"types": "./types/cross-device-sync.d.ts"` in `package.json`.
- The declaration file exports:
  - `CrossDeviceSyncConfig`
  - `CrossDeviceSyncInstance`
  - Transport interfaces
  - Preset signatures

---

### Distribution Formats

- **UMD (`cross-device-sync.js`)** – Works with `<script>` tags, CommonJS `require`.
- **ES Module (`cross-device-sync.esm.js`)** – Native `import` for modern bundlers.
- **Typings (`types/cross-device-sync.d.ts`)** – IntelliSense support.

```javascript
// ESM usage
import CrossDeviceSync, { create, createBasic, presets } from './utils/cross-device-sync.esm.js';

const sync = create({
  userId,
  getState: (done) => fetch('/api/state').then((r) => r.json()).then(done),
  refreshUI: render,
});
```

---

### When to Use `create` Instead of `createBasic`

`CrossDeviceSync.create(config)` gives full control. Combine it with presets to avoid boilerplate:

```javascript
const sync = CrossDeviceSync.create({
  userId: currentUserId,
  getState: fetchDashboardState,
  refreshUI: renderDashboard,
  ...CrossDeviceSync.presets.dashboard({
    onStateChange({ diff }) {
      applyDiff(diff);
    },
    validateInbound(message) {
      return message.type === 'dashboard-sync';
    },
  }),
});
```

`createBasic` is ideal for quick AJAX integrations; `create` is for complex apps requiring transport overrides, validation hooks, or custom diffing.

---

### Configuration Reference

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `userId` | `string` \| `number` | **required** | Shared identifier across clients. |
| `getState(done)` | `function` | **required** | Fetch canonical state and call `done(snapshot)`. |
| `broadcastChannelName` | `string` | `"cross-device-sync"` | BroadcastChannel namespace. |
| `storageKey` | `string` | `"cross-device-sync"` | localStorage fallback key. |
| `sessionStorageKey` | `string` | `"cross-device-sync.tabId"` | Tab identifier storage key. |
| `messageType` | `string` | `"state-change"` | Envelope type when `buildMessage` is not supplied. |
| `buildMessage({ userId, tabId, payload })` | `function` | `null` | Custom outbound envelope. |
| `getBroadcastPayload(payload)` | `function` | `null` | Transform payload before sending. |
| `validateOutbound(payload)` | `function` | `null` | Return false to cancel broadcast. |
| `validateInbound(message, meta)` | `function` | `null` | Gate inbound messages. |
| `shouldProcessMessage(message, meta)` | `function` | `null` | Additional inbound filter. |
| `diffStrategy(previous, current)` | `function` | shallow diff | Custom diff for `onStateChange`. |
| `emitDiffOnly` | `boolean` | `false` | If true, `onStateChange` receives the diff only. |
| `onStateChange(args)` | `function` | `null` | Called after refresh with `{ snapshot, previous, diff, meta }`. |
| `onRemoteEvent(message, meta)` | `function` | `null` | Fires for every accepted inbound message. |
| `refreshUI(message)` | `function` | `null` | UI hook post-refresh. |
| `refreshOnMessage` | `boolean` | `true` | Automatic `refresh()` on inbound messages. |
| `beforeBroadcast(payload)` | `function` | `null` | Return false to bail out. |
| `afterBroadcast(info)` | `function` | `null` | Inspect `{ payload, envelope, success, queued }`. |
| `beforeRefresh()` | `function` | `null` | Return false to skip refresh. |
| `afterRefresh(snapshot)` | `function` | `null` | Fires after successful refresh. |
| `enablePolling` | `boolean` | `true` | Periodic polling fallback. |
| `pollInterval` | `number` | `3000` | Poll frequency in ms. |
| `pollWhenHidden` | `boolean` | `false` | Continue polling when tab hidden. |
| `broadcastThrottle` | `number` | `0` | Throttle broadcasts. |
| `broadcastDebounce` | `number` | `0` | Debounce broadcasts. |
| `refreshDebounce` | `number` | `0` | Debounce manual refresh calls. |
| `transports` | `function[]` \| `function` | built-ins | Custom publish/subscribe transports. |
| `enableOfflineQueue` | `boolean` | `true` | Queue broadcasts when offline. |
| `maxOfflineQueue` | `number` | `100` | Max queued envelope count. |
| `flushQueueOnStart` | `boolean` | `true` | Flush queued envelopes on startup. |
| `flushOnReconnect` | `boolean` | `true` | Flush when browser goes online. |
| `debug` | `boolean` | `false` | Enable verbose logging. |
| `debugLogger(event, detail)` | `function` | `null` | Custom debug handler. |
| `onTransportError(error, message)` | `function` | `null` | Central transport error hook. |
| `logger` | `Console`-like | `console` | Target for `info/warn/error`. |

---

### Presets

```javascript
const ajaxConfig = CrossDeviceSync.presets.ajax({
  broadcastDebounce: 200,
  onRemoteEvent: logInboundEvent,
});

const sync = CrossDeviceSync.create({
  userId,
  getState,
  refreshUI,
  ...ajaxConfig,
});
```

- `presets.ajax` – Debounce broadcasts, polling enabled, offline queue on.
- `presets.realtime` – Broadcast throttling, polling disabled, tuned for live updates.
- `presets.dashboard` – Emits diffs only, 5s polling, ideal for monitoring dashboards.

---

### API Reference

#### Factory Methods

- `CrossDeviceSync.create(config)` – Full control; throws if `userId` or `getState` missing.
- `CrossDeviceSync.createBasic(options)` – Quick setup; wires `onUpdate` to `onStateChange`.
- `CrossDeviceSync.presets` – `{ ajax, realtime, dashboard }`.

#### Instance Methods

| Method | Returns | Description |
| --- | --- | --- |
| `broadcast(payload?)` | `boolean` | Debounced/throttled broadcast. |
| `broadcastImmediate(payload?)` | `boolean` | Skip rate limiting. |
| `broadcast.flush()` | `boolean` | Flush debounced job immediately. |
| `refresh(callback?)` | `void` | Debounced refresh. |
| `refreshImmediate(callback?)` | `void` | Immediate `getState`. |
| `start()` | `void` | Reinitialise transports/polling. |
| `stop()` | `void` | Stop polling. |
| `destroy()` | `void` | Tear down transports, timers, listeners. |
| `updateConfig(patch)` | `void` | Merge new options and reinitialise where needed. |
| `registerTransport(factory)` | `boolean` | Append custom transport. |
| `flushBroadcastQueue()` | `number` | Flush queued envelopes. |
| `getQueueSize()` | `number` | Current queue length. |
| `getLastSnapshot()` | `any` | Last snapshot returned by `getState`. |
| `getTransports()` | `string[]` | Active transport identifiers. |
| `getDebugState()` | `object` | Diagnostics (snapshot, queue, transports, debug event). |
| `getTabId()` | `string` | Current tab identifier. |

---

### Usage Patterns

#### Pattern 1 – Broadcast after AJAX success

```javascript
function saveProfile(data) {
  return api.updateProfile(data).then((result) => {
    sync.broadcast({ type: 'profile-update', payload: result });
    return result;
  });
}
```

#### Pattern 2 – Guard inbound messages

```javascript
const sync = CrossDeviceSync.create({
  userId,
  getState,
  refreshUI,
  validateInbound(message) {
    return message && message.type === 'cart-update';
  },
  shouldProcessMessage(message) {
    return message.payload.storeId === currentStoreId;
  },
});
```

#### Pattern 3 – Custom diff strategy

```javascript
const sync = CrossDeviceSync.create({
  userId,
  getState: fetchReduxState,
  diffStrategy(prev, next) {
    return calculatePatchedChanges(prev, next);
  },
  emitDiffOnly: true,
  onStateChange({ diff }) {
    store.dispatch(applyRemoteDiff(diff));
  },
});
```

#### Pattern 4 – Replace transports

```javascript
function socketTransport(context) {
  const socket = new WebSocket(SYNC_ENDPOINT);

  socket.onmessage = (event) => {
    context.onMessage(JSON.parse(event.data), { transport: 'websocket' });
  };

  return {
    type: 'websocket',
    publish(envelope) {
      socket.send(JSON.stringify(envelope));
      return true;
    },
    destroy() {
      socket.close();
    },
  };
}

const sync = CrossDeviceSync.create({
  userId,
  getState,
  refreshUI,
  transports: [socketTransport],
});
```

---

### Architecture & Message Flow

1. **Local mutation** – call `sync.broadcast(payload)` after successful AJAX call.
2. **Envelope creation** – user id, tab id, timestamp, payload combined via `buildMessage`.
3. **Transport fan-out** – BroadcastChannel delivers instantly; localStorage triggers `storage` events.
4. **Validation** – remote tabs run `validateInbound` and `shouldProcessMessage`.
5. **Lifecycle hooks** – `onRemoteEvent`, optional `refresh()`, then `onStateChange` and `refreshUI`.
6. **Snapshot sync** – `getState` hydrates canonical state for all tabs.

Use the playground timeline to observe each step in real time.

---

### Transports

Built-in transports cover modern and legacy browsers:

| Transport | Availability | Notes |
| --- | --- | --- |
| BroadcastChannel | Chromium, Firefox, Safari | Near-zero latency, channel-scoped. |
| localStorage | All evergreen browsers, IE11 | Serialises JSON, clears after 100ms, relies on `storage` events. |

#### Custom transport template

```javascript
function memoryTransport(context) {
  const store = [];
  return {
    type: 'memory',
    publish(envelope) {
      store.push(envelope);
      return true;
    },
    destroy() {
      store.length = 0;
    },
  };
}
```

#### Service Worker bridge

```javascript
// main thread transport
function serviceWorkerTransport(context) {
  if (!navigator.serviceWorker?.controller) return null;

  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data?.type === 'sync-envelope') {
      context.onMessage(event.data.payload, { transport: 'service-worker' });
    }
  });

  return {
    type: 'service-worker',
    publish(envelope) {
      navigator.serviceWorker.controller.postMessage({ type: 'sync-envelope', payload: envelope });
      return true;
    },
    destroy() {},
  };
}
```

```javascript
// inside service worker
self.addEventListener('message', (event) => {
  if (event.data?.type === 'sync-envelope') {
    self.clients.matchAll({ includeUncontrolled: true }).then((clients) => {
      clients.forEach((client) => client.postMessage(event.data));
    });
  }
});
```

Disable built-ins by providing a `transports` array during creation. If `publish()` returns `false`, the envelope is queued for retry when offline queueing is enabled.

---

### Offline Queue & Recovery

- **Enqueue** – messages store in memory when transports fail or offline.
- **Boundaries** – default `maxOfflineQueue` is 100; oldest entries drop when full.
- **Flush** – `sync.flushBroadcastQueue()` sends queued items; auto-trigger with `flushOnReconnect`.
- **Inspect** – `sync.getQueueSize()` surfaces queue length for UX decisions.

```javascript
console.log('Queued envelopes', sync.getQueueSize());
const flushed = sync.flushBroadcastQueue();
console.log('Flushed', flushed, 'messages');
```

---

### Lifecycle Timeline

Typical inbound message (with refresh enabled) fires hooks in this order:

1. `validateInbound(message, meta)`
2. `shouldProcessMessage(message, meta)`
3. `onRemoteEvent(message, meta)`
4. `beforeRefresh()`
5. `getState(done)` ⇒ `handleStateUpdate()`
6. `onStateChange({ snapshot, previous, diff, meta })`
7. `refreshUI(message)`
8. `afterRefresh(snapshot)`

---

### Framework Recipes

#### React hook

```javascript
import { useEffect, useRef } from 'react';

function useCrossDeviceSync(userId, onSnapshot) {
  const syncRef = useRef(null);

  useEffect(() => {
    if (!userId) return;

    syncRef.current = CrossDeviceSync.create({
      userId,
      getState(done) {
        fetch('/api/state').then((res) => res.json()).then(done);
      },
      onStateChange({ snapshot }) {
        onSnapshot(snapshot);
      },
      ...CrossDeviceSync.presets.ajax(),
    });

    return () => {
      syncRef.current?.destroy();
      syncRef.current = null;
    };
  }, [userId, onSnapshot]);

  return {
    broadcast: (payload) => syncRef.current?.broadcast(payload),
  };
}
```

#### Vue composable

```javascript
import { onMounted, onBeforeUnmount, ref } from 'vue';

export function useCrossDeviceSync(userId) {
  const state = ref(null);
  let sync = null;

  onMounted(() => {
    sync = CrossDeviceSync.create({
      userId,
      getState(done) {
        fetch('/api/state').then((res) => res.json()).then(done);
      },
      onStateChange({ snapshot }) {
        state.value = snapshot;
      },
    });
  });

  onBeforeUnmount(() => {
    sync?.destroy();
  });

  return { state, broadcast: (payload) => sync?.broadcast(payload) };
}
```

#### Angular service

```typescript
import { Injectable, NgZone } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class CrossDeviceSyncService {
  private state$ = new BehaviorSubject<any>(null);
  private sync: any = null;

  constructor(private zone: NgZone) {}

  connect(userId: string) {
    if (!userId) return;

    this.sync = CrossDeviceSync.create({
      userId,
      getState: (done) => {
        fetch('/api/state')
          .then((res) => res.json())
          .then((snapshot) => this.zone.run(() => done(snapshot)));
      },
      onStateChange: ({ snapshot }) => {
        this.zone.run(() => this.state$.next(snapshot));
      },
    });
  }

  broadcast(payload: any) {
    this.sync?.broadcast(payload);
  }

  destroy() {
    this.sync?.destroy();
    this.sync = null;
  }

  selectState() {
    return this.state$.asObservable();
  }
}
```

#### Svelte store

```javascript
import { writable } from 'svelte/store';

export function createCrossDeviceStore(userId) {
  const state = writable(null);
  let sync = null;

  if (typeof window !== 'undefined' && userId) {
    sync = CrossDeviceSync.create({
      userId,
      getState(done) {
        fetch('/api/state').then((res) => res.json()).then(done);
      },
      onStateChange({ snapshot }) {
        state.set(snapshot);
      },
    });
  }

  return {
    subscribe: state.subscribe,
    broadcast: (payload) => sync?.broadcast(payload),
    destroy: () => sync?.destroy(),
  };
}
```

#### Node integration test (JSDOM)

```javascript
const { JSDOM } = require('jsdom');
const { create } = require('../utils/cross-device-sync');

test('broadcast propagates between tabs', async () => {
  const domA = new JSDOM('<!doctype html><html></html>', { url: 'https://example.test' });
  const domB = new JSDOM('<!doctype html><html></html>', { url: 'https://example.test' });

  const syncA = create({
    userId: 1,
    getState(done) { done({ from: 'A' }); },
    window: domA.window,
  });

  const syncB = create({
    userId: 1,
    getState(done) { done({ from: 'B' }); },
    window: domB.window,
    onRemoteEvent(message) {
      expect(message.payload.type).toBe('hello');
    },
  });

  syncA.broadcast({ type: 'hello' });
});
```

---

### Testing & Diagnostics

- **Enable debug tracing**

  ```javascript
  sync.updateConfig({
    debug: true,
    debugLogger(event, detail) {
      console.log('[sync]', event, detail);
    },
  });
  ```

- **Inspect internals**

  ```javascript
  console.table(sync.getDebugState());
  ```

- **Mock transport for unit tests**

  ```javascript
  sync.registerTransport(function mockTransport(context) {
    return {
      type: 'mock',
      publish(envelope) {
        capturedMessages.push(envelope);
        return true;
      },
      destroy() {},
    };
  });
  ```

- **Node smoke tests** – run `node tests/cross-device-sync.test.js` to execute in-repo queue and transport checks.
- **Playground timeline** – inspect outbound, queued, inbound events visually.

---

### Playground Guide

- **Device Monitor** – open multiple tabs; “This Tab” vs remote tabs update live with payload previews.
- **Timeline** – outbound/queued/inbound entries show transport used and payload snippet.
- **Simulate Remote Broadcast** – triggers synthetic envelope to test inbound flow.
- **Offline queue** – toggle network offline via DevTools; actions queue and flush automatically on reconnect.

---

### Integration Checklist

1. `getState` must fetch canonical state (no stale caches).
2. Broadcast after each successful mutation.
3. Destroy the instance on page unload or SPA route change.
4. Start with presets; tweak via `updateConfig` sparingly.
5. Combine `broadcastDebounce`/`broadcastThrottle` with `refreshOnMessage` for high traffic.
6. If using state stores (Redux, Vuex, Pinia), set `emitDiffOnly` and dispatch diffs directly.
7. Monitor queue length with `getQueueSize()` in offline-critical UX.

CrossDeviceSync is backend-agnostic: use it for SaaS dashboards, e-commerce carts, loyalty programs, live leaderboards, or any UI that must mirror state quickly across tabs/devices.

---

### FAQ & Troubleshooting

**Why do I see duplicate messages?**  
Use the same `userId` across tabs. Ensure `validateInbound` filters out legacy message types during migrations.

**How do I secure payload contents?**  
Encrypt/hash sensitive payloads before broadcasting; the library leaves payloads untouched.

**Can I persist the queue across reloads?**  
Built-in queue is in-memory. Serialise `sync.getDebugState()` before unload if persistence is required.

**What about message ordering?**  
BroadcastChannel preserves order per sender. Include a `sequence` or `timestamp` in payloads and resolve in `onStateChange`.

**How do I monitor transport health?**  
Provide `onTransportError`; review queue/flush events in the playground timeline.

**How can I throttle noisy broadcasts?**  
Set `broadcastDebounce`/`broadcastThrottle`, or wrap `sync.broadcast` in your own rate limiter.

**Does it work in embedded webviews?**  
Yes, provided BroadcastChannel or localStorage events exist. Otherwise register a custom bridge transport.

**Is there a payload size limit?**  
BroadcastChannel handles large payloads; localStorage is quota-bound. For heavy diffs, send minimal deltas and fetch the rest via `getState`.

**What’s the recommended CI strategy?**  
Use the provided smoke tests or create two JSDOM/Puppeteer pages sharing the same origin to test cross-tab propagation.

---

For further questions or advanced integrations, review `static/assets/js/utils/cross-device-sync.js` and the enriched playground/documentation pages. Contributions (typings, transports, tests) are encouraged.