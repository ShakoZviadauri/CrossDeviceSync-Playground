export interface CrossDeviceSyncMeta {
  transport?: string;
  queued?: boolean;
  throttled?: boolean;
  [key: string]: any;
}

export interface CrossDeviceSyncAfterBroadcastInfo {
  payload: any;
  envelope: any;
  success: boolean;
  queued: boolean;
}

export interface CrossDeviceSyncTransport {
  type?: string;
  publish: (message: any, meta?: CrossDeviceSyncMeta) => boolean | void;
  destroy: () => void;
}

export interface CrossDeviceSyncTransportContext {
  config: CrossDeviceSyncConfig;
  onMessage: (message: any, meta: CrossDeviceSyncMeta) => void;
  debug: (event: string, detail?: any) => void;
  info: (message: string, meta?: any) => void;
  warn: (error: unknown, message?: string) => void;
  error: (error: unknown, message?: string) => void;
}

export type CrossDeviceSyncTransportFactory =
  | ((context: CrossDeviceSyncTransportContext) => CrossDeviceSyncTransport | null | false)
  | null;

export interface CrossDeviceSyncConfig {
  userId: string | number;
  getState: (done: (snapshot: any) => void) => void;

  broadcastChannelName?: string;
  storageKey?: string;
  sessionStorageKey?: string;
  messageType?: string;

  buildMessage?: (args: { userId: string | number; tabId: string; payload: any }) => any;
  shouldProcessMessage?: (message: any, meta: CrossDeviceSyncMeta) => boolean;
  getBroadcastPayload?: (payload: any) => any;
  validateOutbound?: (payload: any) => boolean;
  validateInbound?: (message: any, meta: CrossDeviceSyncMeta) => boolean;
  diffStrategy?: (previous: any, current: any) => any;
  emitDiffOnly?: boolean;

  onStateChange?: (args: {
    snapshot: any;
    previous: any;
    current?: any;
    diff: any;
    meta: CrossDeviceSyncMeta;
  }) => void;
  onRemoteEvent?: (message: any, meta: CrossDeviceSyncMeta) => void;
  onPoll?: (snapshot: any) => void;
  refreshUI?: (message: any) => void;
  refreshOnMessage?: boolean;

  beforeBroadcast?: (payload: any) => boolean | void;
  afterBroadcast?: (info: CrossDeviceSyncAfterBroadcastInfo) => void;
  beforeRefresh?: () => boolean | void;
  afterRefresh?: (snapshot: any) => void;

  enablePolling?: boolean;
  pollInterval?: number;
  pollWhenHidden?: boolean;
  broadcastThrottle?: number;
  broadcastDebounce?: number;
  refreshDebounce?: number;

  transports?: CrossDeviceSyncTransportFactory | CrossDeviceSyncTransportFactory[];

  enableOfflineQueue?: boolean;
  maxOfflineQueue?: number;
  flushQueueOnStart?: boolean;
  flushOnReconnect?: boolean;

  logger?: Console;
  debug?: boolean;
  debugLogger?: (event: string, detail?: any) => void;
  onTransportError?: (error: unknown, message?: string) => void;

  window?: Window;
  document?: Document;
}

export interface CrossDeviceSyncBasicOptions {
  userId: string | number;
  getState: (done: (snapshot: any) => void) => void;
  onUpdate?: (snapshot: any) => void;
  refreshUI?: (snapshot: any) => void;
}

export interface CrossDeviceSyncInstance {
  start(): void;
  stop(): void;
  destroy(): void;
  broadcast(payload?: any): boolean;
  broadcastImmediate(payload?: any): boolean;
  refresh(callback?: (snapshot: any) => void): void;
  refreshImmediate(callback?: (snapshot: any) => void): void;
  flushBroadcastQueue(): number;
  updateConfig(patch: Partial<CrossDeviceSyncConfig>): void;
  getTabId(): string;
  getLastSnapshot(): any;
  registerTransport(factory: CrossDeviceSyncTransportFactory): boolean;
  getQueueSize(): number;
  getTransports(): string[];
  getDebugState(): {
    lastStateSnapshot: any;
    queueSize: number;
    transports: string[];
    pollingIntervalId: any;
    destroyed: boolean;
    lastDebugEvent: { event: string; detail: any; timestamp: number } | null;
  };
}

export interface CrossDeviceSyncPresets {
  ajax(options?: Partial<CrossDeviceSyncConfig>): Partial<CrossDeviceSyncConfig>;
  realtime(options?: Partial<CrossDeviceSyncConfig>): Partial<CrossDeviceSyncConfig>;
  dashboard(options?: Partial<CrossDeviceSyncConfig>): Partial<CrossDeviceSyncConfig>;
}

export interface CrossDeviceSyncFactory {
  create(config: CrossDeviceSyncConfig): CrossDeviceSyncInstance;
  createBasic(options: CrossDeviceSyncBasicOptions): CrossDeviceSyncInstance;
  presets: CrossDeviceSyncPresets;
}

declare const CrossDeviceSync: CrossDeviceSyncFactory;

export default CrossDeviceSync;
export const create: CrossDeviceSyncFactory["create"];
export const createBasic: CrossDeviceSyncFactory["createBasic"];
export const presets: CrossDeviceSyncFactory["presets"];
export const factory: () => CrossDeviceSyncFactory;

