"use strict";

function createCrossDeviceSync() {
  "use strict";

  /**
   * CrossDeviceSync - trimmed & reorganised single-file implementation
   * - All helpers defined before create()
   * - DEFAULTS provided
   * - BUILTIN_TRANSPORTS (BroadcastChannel + localStorage fallback)
   */

  var DEFAULTS = {
    userId: null,
    broadcastChannelName: "cross-device-sync",
    storageKey: "cross-device-sync",
    sessionStorageKey: "cross-device-sync.tabId",
    messageType: "state-change",
    buildMessage: null,
    shouldProcessMessage: null,
    getBroadcastPayload: null,
    validateOutbound: null,
    validateInbound: null,
    diffStrategy: null,
    emitDiffOnly: false,
    onStateChange: null,
    onRemoteEvent: null,
    onPoll: null,
    refreshUI: null,
    refreshOnMessage: true,
    beforeBroadcast: null,
    afterBroadcast: null,
    beforeRefresh: null,
    afterRefresh: null,
    pollInterval: 3000,
    enablePolling: true,
    pollWhenHidden: false,
    broadcastThrottle: 0,
    broadcastDebounce: 0,
    refreshDebounce: 0,
    transports: null,
    enableOfflineQueue: true,
    maxOfflineQueue: 100,
    flushQueueOnStart: true,
    flushOnReconnect: true,
    logger: typeof console !== "undefined" ? console : null,
    debug: false,
    debugLogger: null,
    onTransportError: null,
    getState: null,
  };

  var BUILTIN_TRANSPORTS = [
    function createBroadcastChannelTransport(context) {
      if (typeof BroadcastChannel === "undefined") {
        return null;
      }

      var channel;
      try {
        channel = new BroadcastChannel(context.config.broadcastChannelName);
      } catch (err) {
        context.debug && context.debug("transport:init-failed", { transport: "broadcast-channel", error: err });
        context.error && context.error(err, "BroadcastChannel init failed");
        return null;
      }

      channel.onmessage = function (event) {
        context.onMessage(event.data, { transport: "broadcast-channel" });
      };

      return {
        type: "broadcast-channel",
        publish: function (message) {
          channel.postMessage(message);
          return true;
        },
        destroy: function () {
          try {
            channel.close();
          } catch (err) {
            context.error && context.error(err, "BroadcastChannel close failed");
          }
        },
      };
    },

    function createLocalStorageTransport(context) {
      if (typeof window === "undefined" || typeof window.addEventListener !== "function") {
        return null;
      }

      var storageKey = context.config.storageKey;

      function handler(event) {
        if (!event || event.key !== storageKey || !event.newValue) {
          return;
        }

        try {
          var parsed = JSON.parse(event.newValue);
          context.onMessage(parsed, { transport: "local-storage" });
        } catch (err) {
          context.debug && context.debug("transport:parse-error", { transport: "local-storage", error: err });
          context.warn && context.warn(err, "localStorage message parse failed");
        }
      }

      try {
        window.addEventListener("storage", handler);
      } catch (err) {
        context.debug && context.debug("transport:init-failed", { transport: "local-storage", error: err });
        context.warn && context.warn(err, "localStorage transport init failed");
        return null;
      }

      return {
        type: "local-storage",
        publish: function (message) {
          try {
            localStorage.setItem(storageKey, JSON.stringify(message));
            setTimeout(function () {
              try {
                localStorage.removeItem(storageKey);
              } catch (e) {
                // ignore
              }
            }, 100);
            return true;
          } catch (err) {
            context.warn && context.warn(err, "localStorage publish failed");
            return false;
          }
        },
        destroy: function () {
          try {
            window.removeEventListener("storage", handler);
          } catch (err) {
            context.warn && context.warn(err, "localStorage transport destroy failed");
          }
        },
      };
    },
  ];

  // mergeInto helper (Object.assign fallback)
  function mergeInto(target) {
    if (typeof Object.assign === "function") {
      return Object.assign.apply(Object, arguments);
    }

    var sources = Array.prototype.slice.call(arguments, 1);
    var i;
    var key;
    var source;

    for (i = 0; i < sources.length; i++) {
      source = sources[i];
      if (!source) {
        continue;
      }
      for (key in source) {
        if (Object.prototype.hasOwnProperty.call(source, key)) {
          target[key] = source[key];
        }
      }
    }

    return target;
  }

  function extend() {
    return mergeInto.apply(null, arguments);
  }

  function merge() {
    return mergeInto.apply(null, arguments);
  }

  function log(logger, type, message, meta) {
    if (!logger) return;
    switch (type) {
      case "warn":
        if (typeof logger.warn === "function") logger.warn(message, meta);
        break;
      case "error":
        if (typeof logger.error === "function") logger.error(message, meta);
        break;
      default:
        if (typeof logger.info === "function") logger.info(message, meta);
    }
  }

  function createUUID() {
    return (
      Date.now().toString(16) +
      "-" +
      Math.random().toString(16).substr(2, 4) +
      "-" +
      Math.random().toString(16).substr(2, 4) +
      "-" +
      Math.random().toString(16).substr(2, 4)
    );
  }

  function createDebounced(fn, wait) {
    if (!wait || wait <= 0) return fn;
    var timeout = null;
    function debounced() {
      var context = this;
      var args = arguments;
      clearTimeout(timeout);
      timeout = setTimeout(function () {
        fn.apply(context, args);
      }, wait);
    }
    debounced.cancel = function () {
      if (timeout) {
        clearTimeout(timeout);
        timeout = null;
      }
    };
    return debounced;
  }

  function createThrottled(fn, wait) {
    if (!wait || wait <= 0) return fn;
    var lastCall = 0;
    var scheduled = null;
    function invoke(context, args) {
      scheduled = null;
      lastCall = Date.now();
      fn.apply(context, args);
    }
    function throttled() {
      var now = Date.now();
      var remaining = wait - (now - lastCall);
      var context = this;
      var args = arguments;
      if (remaining <= 0) {
        if (scheduled) {
          clearTimeout(scheduled);
          scheduled = null;
        }
        lastCall = now;
        fn.apply(context, args);
      } else if (!scheduled) {
        scheduled = setTimeout(function () {
          invoke(context, args);
        }, remaining);
      }
    }
    throttled.cancel = function () {
      if (scheduled) {
        clearTimeout(scheduled);
        scheduled = null;
      }
    };
    return throttled;
  }

  function defaultDiffStrategy(previous, next) {
    if (!previous || typeof previous !== "object" || !next || typeof next !== "object") {
      return next === previous ? null : { value: next };
    }

    var diff = {};
    var changed = false;
    var checkedKeys = {};
    var key;

    for (key in previous) {
      if (!Object.prototype.hasOwnProperty.call(previous, key)) continue;
      checkedKeys[key] = true;
      if (previous[key] !== next[key]) {
        diff[key] = { previous: previous[key], current: next[key] };
        changed = true;
      }
    }

    for (key in next) {
      if (!Object.prototype.hasOwnProperty.call(next, key) || checkedKeys[key]) continue;
      diff[key] = { previous: previous[key], current: next[key] };
      changed = true;
    }

    return changed ? diff : null;
  }

  function isOnline() {
    if (typeof navigator === "undefined") return true;
    if (typeof navigator.onLine === "boolean") return navigator.onLine;
    return true;
  }

  function ensureArray(input) {
    if (!input) return [];
    return Array.isArray(input) ? input.slice() : [input];
  }

  /**
   * Create instance
   */
  function create(config) {
    var cfg = mergeInto({}, DEFAULTS, config || {});

    if (!cfg.userId) {
      throw new Error("CrossDeviceSync: `userId` is required.");
    }

    if (typeof cfg.getState !== "function") {
      throw new Error("CrossDeviceSync: `getState` callback is required.");
    }

    if (cfg.diffStrategy && typeof cfg.diffStrategy !== "function") {
      throw new Error("CrossDeviceSync: `diffStrategy` must be a function.");
    }

    var state = {
      config: cfg,
      transports: [],
      pollingIntervalId: null,
      visibilityListenerBound: false,
      unloadListenerBound: false,
      onlineListenerBound: false,
      pollingInitialized: false,
      lastStateSnapshot: null,
      destroyed: false,
      queue: [],
      broadcastFn: null,
      publicBroadcast: null,
      refreshFn: null,
      publicRefresh: null,
      lastDebugEvent: null,
    };

    function debug(event, detail) {
      if (!cfg.debug) return;
      state.lastDebugEvent = { event: event, detail: detail, timestamp: Date.now() };
      if (typeof cfg.debugLogger === "function") {
        try {
          cfg.debugLogger(event, detail);
          return;
        } catch (err) {
          log(cfg.logger, "warn", "CrossDeviceSync: debug logger failed", err);
        }
      }
      log(cfg.logger, "info", "[CrossDeviceSync] " + event, detail);
    }

    function info(message, meta) {
      log(cfg.logger, "info", message, meta);
    }

    function warn(error, message) {
      log(cfg.logger, "warn", message || error, error || null);
    }

    function error(errorObj, message) {
      log(cfg.logger, "error", message || errorObj, errorObj || null);
      if (typeof cfg.onTransportError === "function") {
        try {
          cfg.onTransportError(errorObj, message);
        } catch (err) {
          warn(err, "CrossDeviceSync: onTransportError callback failed");
        }
      }
    }

    function getTabId() {
      try {
        var tabId = sessionStorage.getItem(cfg.sessionStorageKey);
        if (!tabId) {
          tabId = createUUID();
          sessionStorage.setItem(cfg.sessionStorageKey, tabId);
        }
        return tabId;
      } catch (err) {
        warn(err, "CrossDeviceSync: sessionStorage unavailable");
        return createUUID();
      }
    }

    function invokeHook(name, hook, payload) {
      if (typeof hook !== "function") return undefined;
      try {
        return hook(payload);
      } catch (err) {
        error(err, "CrossDeviceSync: " + name + " hook failed");
        return undefined;
      }
    }

    function buildEnvelope(payload) {
      if (typeof cfg.buildMessage === "function") {
        return cfg.buildMessage({ userId: cfg.userId, tabId: getTabId(), payload: payload });
      }
      return {
        type: cfg.messageType,
        user_id: cfg.userId,
        tabId: getTabId(),
        timestamp: Date.now(),
        payload: payload || null,
      };
    }

    function handleRemoteMessage(message, meta) {
      if (!message || message.user_id !== cfg.userId) return;

      var currentTabId = getTabId();
      if (message.tabId && message.tabId === currentTabId) {
        debug("message:skipped-self", meta);
        return;
      }

      if (typeof cfg.validateInbound === "function") {
        try {
          if (!cfg.validateInbound(message, meta)) {
            debug("message:rejected", { meta: meta, message: message });
            return;
          }
        } catch (err) {
          error(err, "CrossDeviceSync: validateInbound failed");
          return;
        }
      }

      if (typeof cfg.shouldProcessMessage === "function") {
        try {
          if (!cfg.shouldProcessMessage(message, meta)) {
            debug("message:filtered", { meta: meta, message: message });
            return;
          }
        } catch (err) {
          warn(err, "CrossDeviceSync: shouldProcessMessage failed");
          return;
        }
      }

      debug("message:incoming", { meta: meta, message: message });
      invokeHook("onRemoteEvent", cfg.onRemoteEvent, message);

      if (cfg.refreshOnMessage) {
        state.refreshFn();
      }

      if (typeof cfg.refreshUI === "function") {
        invokeHook("refreshUI", cfg.refreshUI, message);
      }
    }

    function createTransportContext() {
      return { config: cfg, onMessage: handleRemoteMessage, debug: debug, info: info, warn: warn, error: error };
    }

    function destroyTransports() {
      while (state.transports.length) {
        var transport = state.transports.pop();
        try {
          transport.destroy();
        } catch (err) {
          warn(err, "CrossDeviceSync: transport destroy failed");
        }
      }
    }

    function initTransports() {
      destroyTransports();
      var factories = cfg.transports ? ensureArray(cfg.transports) : BUILTIN_TRANSPORTS;
      var context = createTransportContext();
      var i;
      for (i = 0; i < factories.length; i++) {
        var factory = factories[i];
        if (typeof factory !== "function") continue;
        var transport = null;
        try {
          transport = factory(context);
        } catch (err) {
          error(err, "CrossDeviceSync: transport factory threw");
          continue;
        }
        if (!transport || typeof transport.publish !== "function" || typeof transport.destroy !== "function") continue;
        state.transports.push(transport);
        debug("transport:activated", { type: transport.type || "custom" });
      }
      if (state.transports.length === 0) {
        warn(null, "CrossDeviceSync: no transports active; messages will be queued only");
      }
    }

    function sendEnvelope(envelope, meta) {
      var anySuccess = false;
      var i;
      var transport;
      if (!state.transports.length) {
        debug("broadcast:no-transport", { envelope: envelope });
        return false;
      }
      for (i = 0; i < state.transports.length; i++) {
        transport = state.transports[i];
        try {
          var result = transport.publish(envelope, meta);
          if (result !== false) anySuccess = true;
        } catch (err) {
          error(err, "CrossDeviceSync: transport publish failed");
        }
      }
      return anySuccess;
    }

    function enqueueEnvelope(envelope) {
      if (!cfg.enableOfflineQueue) return;
      if (state.queue.length >= cfg.maxOfflineQueue) state.queue.shift();
      state.queue.push({ envelope: envelope, timestamp: Date.now() });
      debug("queue:enqueued", { size: state.queue.length });
    }

    function flushQueue() {
      if (!state.queue.length) return 0;
      if (!isOnline()) {
        debug("queue:flush-blocked-offline", {});
        return 0;
      }
      var flushed = 0;
      var items = state.queue.slice();
      state.queue.length = 0;
      while (items.length) {
        var item = items.shift();
        var success = sendEnvelope(item.envelope, { queued: true });
        if (!success) {
          state.queue.unshift(item);
          debug("queue:flush-aborted", { remaining: state.queue.length });
          break;
        }
        flushed++;
      }
      if (flushed) debug("queue:flushed", { flushed: flushed, remaining: state.queue.length });
      return flushed;
    }

    function handleOnline() {
      debug("network:online", {});
      if (cfg.flushOnReconnect) flushQueue();
    }

    function bindOnlineListener() {
      if (!cfg.enableOfflineQueue || state.onlineListenerBound || typeof window === "undefined") return;
      try {
        window.addEventListener("online", handleOnline);
        state.onlineListenerBound = true;
      } catch (err) {
        warn(err, "CrossDeviceSync: online listener init failed");
      }
    }

    function unbindOnlineListener() {
      if (!state.onlineListenerBound || typeof window === "undefined") return;
      try {
        window.removeEventListener("online", handleOnline);
        state.onlineListenerBound = false;
      } catch (err) {
        warn(err, "CrossDeviceSync: online listener remove failed");
      }
    }

    function computeDiff(previous, next) {
      var strategy = cfg.diffStrategy || defaultDiffStrategy;
      try {
        return strategy(previous, next);
      } catch (err) {
        error(err, "CrossDeviceSync: diffStrategy failed");
        return null;
      }
    }

    function handleStateUpdate(snapshot, meta) {
      var previous = state.lastStateSnapshot;
      state.lastStateSnapshot = snapshot;
      var diff = computeDiff(previous, snapshot);

      if (typeof cfg.onStateChange === "function") {
        if (cfg.emitDiffOnly) {
          if (diff) {
            invokeHook("onStateChange", cfg.onStateChange, { snapshot: diff, previous: previous, current: snapshot, diff: diff, meta: meta || {} });
          }
        } else {
          invokeHook("onStateChange", cfg.onStateChange, { snapshot: snapshot, previous: previous, diff: diff, meta: meta || {} });
        }
      }

      if (typeof cfg.onPoll === "function") invokeHook("onPoll", cfg.onPoll, snapshot);
    }

    function refreshState(callback) {
      if (state.destroyed) {
        warn(null, "CrossDeviceSync: refresh called on destroyed instance");
        if (typeof callback === "function") callback(null);
        return;
      }

      var hookResult = invokeHook("beforeRefresh", cfg.beforeRefresh, null);
      if (hookResult === false) {
        debug("refresh:cancelled", {});
        return;
      }

      try {
        cfg.getState(function (snapshot) {
          state.pollingInitialized = true;
          handleStateUpdate(snapshot, { manual: !callback });
          invokeHook("afterRefresh", cfg.afterRefresh, snapshot);
          if (typeof callback === "function") callback(snapshot);
        });
      } catch (err) {
        error(err, "CrossDeviceSync: getState failed");
        if (typeof callback === "function") callback(null);
      }
    }

    function prepareRefreshFunction() {
      var refresh = refreshState;
      if (cfg.refreshDebounce > 0) refresh = createDebounced(refreshState, cfg.refreshDebounce);
      state.publicRefresh = refresh;
      state.refreshFn = refreshState;
    }

    function processBroadcast(payload, meta) {
      if (state.destroyed) {
        warn(null, "CrossDeviceSync: broadcast on destroyed instance");
        return false;
      }

      var hookResult = invokeHook("beforeBroadcast", cfg.beforeBroadcast, payload);
      if (hookResult === false) {
        debug("broadcast:cancelled", { payload: payload });
        return false;
      }

      if (typeof cfg.validateOutbound === "function") {
        try {
          if (!cfg.validateOutbound(payload)) {
            debug("broadcast:validation-failed", { payload: payload });
            return false;
          }
        } catch (err) {
          error(err, "CrossDeviceSync: validateOutbound failed");
          return false;
        }
      }

      var message = payload;
      if (typeof cfg.getBroadcastPayload === "function") {
        try {
          message = cfg.getBroadcastPayload(payload);
        } catch (err) {
          error(err, "CrossDeviceSync: getBroadcastPayload failed");
          return false;
        }
      }

      var envelope = buildEnvelope(message);
      var success = false;

      if (cfg.enableOfflineQueue && !isOnline()) {
        enqueueEnvelope(envelope);
      } else {
        success = sendEnvelope(envelope, meta);
        if (!success) enqueueEnvelope(envelope);
      }

      invokeHook("afterBroadcast", cfg.afterBroadcast, { payload: payload, envelope: envelope, success: success, queued: !success && cfg.enableOfflineQueue });
      debug("broadcast:attempted", { payload: payload, envelope: envelope, success: success, queued: !success && cfg.enableOfflineQueue });

      return success;
    }

    function prepareBroadcastFunction() {
      var broadcast = processBroadcast;
      if (cfg.broadcastDebounce > 0) {
        broadcast = createDebounced(processBroadcast, cfg.broadcastDebounce);
      } else if (cfg.broadcastThrottle > 0) {
        broadcast = createThrottled(processBroadcast, cfg.broadcastThrottle);
      }

      state.broadcastFn = processBroadcast;
      state.publicBroadcast = function (payload) {
        return broadcast(payload, { throttled: broadcast !== processBroadcast });
      };
      state.publicBroadcast.flush = function () {
        if (broadcast.cancel) broadcast.cancel();
        return processBroadcast.apply(null, arguments);
      };
    }

    function initPolling() {
      if (!cfg.enablePolling) return;
      stopPolling();
      state.pollingIntervalId = setInterval(function () {
        if (!cfg.pollWhenHidden && typeof document !== "undefined" && document.hidden) return;
        state.refreshFn();
      }, cfg.pollInterval);
    }

    function stopPolling() {
      if (state.pollingIntervalId) {
        clearInterval(state.pollingIntervalId);
        state.pollingIntervalId = null;
      }
    }

    function visibilityListener() {
      if (!cfg.enablePolling || cfg.pollWhenHidden) return;
      if (document.hidden) stopPolling();
      else {
        state.refreshFn();
        initPolling();
      }
    }

    function bindVisibilityListener() {
      if (state.visibilityListenerBound || typeof document === "undefined") return;
      try {
        document.addEventListener("visibilitychange", visibilityListener);
        state.visibilityListenerBound = true;
      } catch (err) {
        warn(err, "CrossDeviceSync: visibility listener init failed");
      }
    }

    function bindUnloadListener() {
      if (state.unloadListenerBound || typeof window === "undefined") return;
      try {
        window.addEventListener("beforeunload", destroy);
        state.unloadListenerBound = true;
      } catch (err) {
        warn(err, "CrossDeviceSync: beforeunload listener init failed");
      }
    }

    function start() {
      if (state.destroyed) throw new Error("CrossDeviceSync: cannot start destroyed instance.");
      initTransports();
      prepareBroadcastFunction();
      prepareRefreshFunction();
      bindVisibilityListener();
      bindUnloadListener();
      bindOnlineListener();
      initPolling();
      if (cfg.flushQueueOnStart) flushQueue();
    }

    function destroy() {
      if (state.destroyed) return;
      stopPolling();
      destroyTransports();
      unbindOnlineListener();

      if (state.visibilityListenerBound && typeof document !== "undefined") {
        try {
          document.removeEventListener("visibilitychange", visibilityListener);
        } catch (err) {
          warn(err, "CrossDeviceSync: visibility listener remove failed");
        }
        state.visibilityListenerBound = false;
      }

      if (state.unloadListenerBound && typeof window !== "undefined") {
        try {
          window.removeEventListener("beforeunload", destroy);
        } catch (err) {
          warn(err, "CrossDeviceSync: beforeunload listener remove failed");
        }
        state.unloadListenerBound = false;
      }

      state.destroyed = true;
      debug("lifecycle:destroyed", {});
    }

    function updateConfig(patch) {
      if (state.destroyed) throw new Error("CrossDeviceSync: cannot update destroyed instance.");
      mergeInto(cfg, patch || {});

      if (patch && (patch.broadcastDebounce || patch.broadcastThrottle)) prepareBroadcastFunction();
      if (patch && typeof patch.refreshDebounce !== "undefined") prepareRefreshFunction();
      if (patch && (typeof patch.pollInterval !== "undefined" || typeof patch.enablePolling !== "undefined")) initPolling();
      if (patch && typeof patch.transports !== "undefined") initTransports();

      if (patch && typeof patch.enableOfflineQueue !== "undefined") {
        if (!cfg.enableOfflineQueue) {
          state.queue.length = 0;
          unbindOnlineListener();
        } else {
          bindOnlineListener();
        }
      }
    }

    function registerTransport(factory) {
      if (typeof factory !== "function") return false;
      cfg.transports = cfg.transports || [];
      cfg.transports.push(factory);
      initTransports();
      return true;
    }

    function getQueueSize() {
      return state.queue.length;
    }

    start();

    var api = {
      start: start,
      stop: stopPolling,
      destroy: destroy,
      broadcast: function () {
        return state.publicBroadcast.apply(null, arguments);
      },
      broadcastImmediate: function () {
        return state.broadcastFn.apply(null, arguments);
      },
      flushBroadcastQueue: flushQueue,
      updateConfig: updateConfig,
      getTabId: getTabId,
      getLastSnapshot: function () {
        return state.lastStateSnapshot;
      },
      refresh: function () {
        return state.publicRefresh.apply(null, arguments);
      },
      refreshImmediate: function () {
        return state.refreshFn.apply(null, arguments);
      },
      registerTransport: registerTransport,
      getQueueSize: getQueueSize,
      getTransports: function () {
        return state.transports.slice();
      },
      getDebugState: function () {
        return {
          lastStateSnapshot: state.lastStateSnapshot,
          queueSize: state.queue.length,
          transports: state.transports.map(function (t) {
            return t.type || "custom";
          }),
          pollingIntervalId: state.pollingIntervalId,
          destroyed: state.destroyed,
          lastDebugEvent: state.lastDebugEvent,
        };
      },
    };

    return api;
  }

  function createBasic(options) {
    if (!options || typeof options !== "object") throw new Error("CrossDeviceSync.createBasic: options object is required.");

    var userId = options.userId;
    var getState = options.getState;
    var onUpdate = options.onUpdate || options.refreshUI;

    if (!userId) throw new Error("CrossDeviceSync.createBasic: `userId` is required.");
    if (typeof getState !== "function") throw new Error("CrossDeviceSync.createBasic: `getState` callback is required.");

    var instance = create({
      userId: userId,
      getState: getState,
      refreshUI: onUpdate,
      onStateChange:
        typeof onUpdate === "function"
          ? function (info) {
              if (info && info.snapshot !== undefined) onUpdate(info.snapshot);
              else if (info && info.current !== undefined) onUpdate(info.current);
              else onUpdate(info);
            }
          : null,
      diffStrategy: null,
      emitDiffOnly: false,
      broadcastDebounce: 100,
      refreshOnMessage: true,
      enablePolling: true,
      pollInterval: 3000,
      enableOfflineQueue: true,
      debug: false,
    });

    return instance;
  }

  function buildPreset(defaults, options) {
    var result = {};
    var key;
    for (key in defaults) {
      if (Object.prototype.hasOwnProperty.call(defaults, key)) result[key] = defaults[key];
    }
    if (options && typeof options === "object") {
      for (key in options) {
        if (Object.prototype.hasOwnProperty.call(options, key)) result[key] = options[key];
      }
    }
    return result;
  }

  var presets = {
    ajax: function ajaxPreset(options) {
      return buildPreset(
        {
          messageType: "ajax-state-change",
          broadcastDebounce: 150,
          refreshOnMessage: true,
          diffStrategy: null,
          emitDiffOnly: false,
          enableOfflineQueue: true,
          flushQueueOnStart: true,
          flushOnReconnect: true,
        },
        options
      );
    },
    realtime: function realtimePreset(options) {
      return buildPreset(
        {
          messageType: "realtime-state",
          broadcastThrottle: 50,
          enablePolling: false,
          refreshOnMessage: true,
          enableOfflineQueue: false,
        },
        options
      );
    },
    dashboard: function dashboardPreset(options) {
      return buildPreset(
        {
          messageType: "dashboard-sync",
          broadcastDebounce: 200,
          diffStrategy: defaultDiffStrategy,
          emitDiffOnly: true,
          refreshOnMessage: true,
          enablePolling: true,
          pollInterval: 5000,
        },
        options
      );
    },
  };

  create.createBasic = createBasic;
  create.presets = presets;

  return {
    create: create,
    createBasic: createBasic,
    presets: presets,
  };
}

const CrossDeviceSync = createCrossDeviceSync();

export default CrossDeviceSync;
export const create = CrossDeviceSync.create;
export const createBasic = CrossDeviceSync.createBasic;
export const presets = CrossDeviceSync.presets;
export const factory = createCrossDeviceSync;

