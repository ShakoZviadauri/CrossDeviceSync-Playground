"use strict";

const assert = require("assert");

// Minimal DOM/storage shims for the library
global.window = {
  addEventListener: function () {},
  removeEventListener: function () {},
};

global.document = {
  addEventListener: function () {},
  removeEventListener: function () {},
  hidden: false,
};

const session = {};
global.sessionStorage = {
  getItem: function (key) {
    return session[key] || null;
  },
  setItem: function (key, value) {
    session[key] = String(value);
  },
  removeItem: function (key) {
    delete session[key];
  },
};

const storageEvents = [];
global.localStorage = {
  setItem: function (key, value) {
    storageEvents.push({ key: key, value: value });
  },
  removeItem: function () {},
};

const CrossDeviceSync = require("../utils/cross-device-sync.js");

// Custom in-memory transport for deterministic tests
function memoryTransportFactory(store) {
  return function memoryTransport(context) {
    return {
      type: "memory",
      publish: function (envelope) {
        store.push(envelope);
        return true;
      },
      destroy: function () {},
    };
  };
}

function createSync(overrides) {
  const received = overrides && overrides.received ? overrides.received : [];
  const config = Object.assign(
    {
      userId: "test-user",
      getState: function (done) {
        done({ foo: "bar" });
      },
      debug: false,
    },
    overrides || {}
  );

  return {
    instance: CrossDeviceSync.create(config),
    received: received,
  };
}

// Test 1: broadcasts reach the in-memory transport
(function testBroadcastDelivery() {
  const received = [];
  const { instance } = createSync({
    transports: [memoryTransportFactory(received)],
  });

  const payload = { hello: "world" };
  const success = instance.broadcast(payload);

  assert.strictEqual(success, true, "broadcast should succeed when transport returns true");
  assert.strictEqual(received.length, 1, "transport should receive one envelope");
  assert.deepStrictEqual(received[0].payload, payload, "payload should be forwarded unchanged");

  instance.destroy();
})();

// Test 2: queue captures messages when no transports are present
(function testOfflineQueue() {
  const { instance } = createSync({
    transports: [],
    enableOfflineQueue: true,
  });

  const success = instance.broadcast({ queued: true });

  assert.strictEqual(success, false, "broadcast should fail when no transports are available");
  assert.strictEqual(instance.getQueueSize(), 1, "queued message should be stored when transports are missing");

  instance.destroy();
})();

// Test 3: updateConfig refreshes transport list
(function testUpdateConfigTransports() {
  const memoryReceived = [];
  const { instance } = createSync({
    transports: [],
    enableOfflineQueue: false,
  });

  assert.strictEqual(instance.getTransports().length, 0, "initially no transports are active");

  instance.updateConfig({
    transports: [memoryTransportFactory(memoryReceived)],
  });

  assert.strictEqual(instance.getTransports().length, 1, "transport should be registered via updateConfig");

  instance.broadcast({ ping: "pong" });

  assert.strictEqual(memoryReceived.length, 1, "new transport should receive broadcasts after updateConfig");

  instance.destroy();
})();

console.log("All CrossDeviceSync core tests passed.");

