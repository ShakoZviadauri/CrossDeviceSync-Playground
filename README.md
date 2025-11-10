# ⚡️ CrossDeviceSync

**CrossDeviceSync** — არის lightweight, dependency-free JavaScript ბიბლიოთეკა,  
რომელიც საშუალებას გაძლევს **სინქრონიზაცია მოახდინო აპის მდგომარეობა მრავალ ტაბსა და მოწყობილობას შორის**,  
`BroadcastChannel`-ის და `localStorage` fallback-ის გამოყენებით.

---

## 🚀 ფუნქციონალი

✅ **Tabs / Devices Sync** – სინქრონიზაცია სხვადასხვა ტაბებს შორის რეალურ დროში  
✅ **Offline Queue** – შეტყობინებები ინახება და იგზავნება ინტერნეტის აღდგენის შემდეგ  
✅ **Hooks System** – სრული lifecycle hook-ები (`beforeBroadcast`, `afterRefresh`, `onRemoteEvent`…)  
✅ **Fallback Mechanisms** – მუშაობს მაშინაც, როცა `BroadcastChannel` მიუწვდომელია  
✅ **Presets System** – მზა კონფიგურაციები (ajax, realtime, dashboard)  
✅ **Zero Dependencies** – მუშაობს მხოლოდ vanilla JavaScript-ზე  

---

## 💡 როგორ მუშაობს

CrossDeviceSync ქმნის შიდა „ტრანსპორტებს“ (`BroadcastChannel` ან `localStorage`)  
და გზავნის JSON envelope-ებს სხვა ტაბებში, რომლებიც შემდეგ ახორციელებენ UI-ს განახლებას.  
თუ ტრანსპორტი მიუწვდომელია, შეტყობინება გადადის Queue-ში და იგზავნება მოგვიანებით.

---

## 🧰 გამოყენება

### 1. დააინკლუდე ბიბლიოთეკა

```html
<script src="./utils/cross-device-sync.js"></script>
```

### 2. შექმენი instance

```js
const sync = CrossDeviceSync.createBasic({
  userId: "demo-user-123",
  getState: (done) => {
    fetch("/api/state")
      .then(res => res.json())
      .then(data => done(data))
      .catch(() => done(null));
  },
  refreshUI: (state) => {
    console.log("UI refreshed:", state);
  }
});
```

### 3. გაუშვი broadcast
```js
sync.broadcast({ type: "order-created", id: 42 });
```

### 4. გაანახლე ხელით
```js
sync.refreshImmediate();
```

---

## 🧩 Presets

| პრესეტი | აღწერა |
|----------|--------|
| `ajax` | polling + offline queue – იდეალურია REST API-ებისთვის |
| `realtime` | დაბალი latency-სთვის, გამორთული polling |
| `dashboard` | მხოლოდ ცვლილებების (diff) სინქი, dashboard სცენარებისთვის |

გამოყენება:
```js
const cfg = CrossDeviceSync.presets.ajax({ pollInterval: 7000 });
const sync = CrossDeviceSync.create({ userId: 42, getState, ...cfg });
```

---

## 🪄 Hooks (მთავარი ქოლბექები)

| Hook | როდის იძახება |
|------|----------------|
| `getState(done)` | სერვერიდან ან cache-იდან მდგომარეობის წამოღება |
| `onStateChange(info)` | როცა მდგომარეობა იცვლება |
| `onRemoteEvent(message)` | როცა სხვა ტაბიდან მოდის შეტყობინება |
| `beforeBroadcast(payload)` | წასვლამდე, შეგიძლია გააუქმო დაბრუნებით `false` |
| `afterBroadcast(info)` | გაგზავნის შემდეგ — წარმატებით თუ რიგში დაეცა |
| `beforeRefresh()` / `afterRefresh(snapshot)` | polling ან refresh-ის დროს |

---

## 🔧 კონფიგურაცია (მოკლედ)

| პარამეტრი | ტიპი | აღწერა |
|------------|------|--------|
| `userId` | `string` | იდენტიფიკატორი ყველა ტაბისთვის |
| `broadcastChannelName` | `string` | არხის სახელი (default: `"cross-device-sync"`) |
| `storageKey` | `string` | fallback key localStorage-სთვის |
| `enableOfflineQueue` | `boolean` | შეტყობინებების რიგის ჩართვა |
| `pollInterval` | `number` | polling ინტერვალი (ms) |
| `debug` | `boolean` | დეტალური ლოგების ჩასართავად |

---

## 🧪 ტესტი Sandbox-ში

პროექტში მოყვება დემო ფაილი:  
📁 `index.html`

გახსენით ორი ტაბი ერთდროულად და სცადეთ:
- შეკვეთის შექმნა
- შეკვეთის გაუქმება
- პროდუქტის მარაგის შეცვლა  

📡 მეორე ტაბი ავტომატურად განახლდება real-time რეჟიმში.

---

## 🧱 სტრუქტურა

```
project-root/
├── utils/
│   └── cross-device-sync.js    # ბიბლიოთეკის ბირთვი
├── index.html                  # დემო UI / Sandbox
└── docs.html                   # დოკუმენტაცია
```

---

## ⚙️ Roadmap / გაუმჯობესება

- [ ] TypeScript typings  
- [ ] WebSocket transport support  
- [ ] ES Module build (`import { create } from 'cross-device-sync'`)  
- [ ] Unit tests (Jest / Vitest)  
- [ ] CDN bundle

---

## 📄 ლიცენზია

MIT License © 2025  
Created with ❤️ by Shako

---

## 🌐 Example Use Case

> როცა admin panel-ში შეკვეთის სტატუსს ცვლი ერთ ტაბში —  
> სხვა ყველა ტაბი ავტომატურად განახლდება `CrossDeviceSync`-ის მეშვეობით.

---

## 🧠 Developer Tip

თუ გინდა საკუთარი transport დაამატო (მაგ. WebSocket):

```js
sync.registerTransport((context) => ({
  type: "websocket",
  publish: (msg) => socket.send(JSON.stringify(msg)),
  destroy: () => socket.close(),
}));
```

---

🎉 **CrossDeviceSync** გაძლევს მარტივ გზას რეალური სინქრონიზაციის ასაშენებლად —  
და შენ შეგიძლია გამოიყენო იგი როგორც micro-framework modern JS აპებში.
