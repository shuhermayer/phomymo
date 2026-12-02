/**
 * Web Bluetooth transport for Phomymo
 *
 * Features:
 * - First connection requires user to select device from picker
 * - Once connected, device is remembered for reconnection
 * - Automatic retry with exponential backoff for reliable connections
 * - Handles timing issues common with BLE GATT connections
 */

import { BLE } from './constants.js';
import { logDiagnostic, diagnosticNow, bluetoothError, errorDetails, verboseDiagnostics, getConnectionMode } from './diagnostics.js?v=2';

export function bluetoothRequestOptions(browser = globalThis.navigator, mode = getConnectionMode(), showAllDevices = false) {
  const ios = /Bluefy|iPhone|iPad|iPod/i.test(browser?.userAgent || '')
    || (browser?.platform === 'MacIntel' && browser?.maxTouchPoints > 1);
  if (showAllDevices && (mode === 'bluefy' || (mode === 'auto' && ios))) return { acceptAllDevices: true };
  const seen = new Set();
  const optionalServices = (BLE.ALT_SERVICE_UUIDS || [BLE.SERVICE_UUID]).filter(uuid => {
    const key = typeof uuid === 'number' ? `0000${uuid.toString(16).padStart(4, '0')}-0000-1000-8000-00805f9b34fb` : uuid.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
  return showAllDevices
    ? { acceptAllDevices: true, optionalServices }
    : { filters: [{ namePrefix: 'M04AS' }], optionalServices };
}

// Printer query commands (format: [0x1F, 0x11, X])
const QUERY_COMMANDS = {
  battery: [0x1F, 0x11, 0x08],
  firmware: [0x1F, 0x11, 0x07],
  serial: [0x1F, 0x11, 0x09],
  paper: [0x1F, 0x11, 0x11],
  cover: [0x1F, 0x11, 0x12],
  version: [0x1F, 0x11, 0x33],
  mac: [0x1F, 0x11, 0x20],
  power: [0x1F, 0x11, 0x0E],
  label: [0x1F, 0x11, 0x19],
};

// Singleton instance
let sharedInstance = null;

export class BLETransport {
  constructor() {
    this.device = null;
    this.server = null;
    this.service = null;
    this.writeChar = null;
    this.notifyChar = null;
    this.connected = false;
    this.onDisconnect = null;
    this.onPrinterInfo = null; // Callback for printer info updates
    this._useWriteWithResponse = false; // Some devices need writeValue instead of writeValueWithoutResponse
    this._writeModeReason = null;
    this._lastWriteFallback = null;
    this._sendQueue = Promise.resolve();
    this._printJobs = 0;
    this._gattBusyRetries = 0;
    this._notificationSubscriptions = [];
    this._notificationErrors = [];
    this._receivedNotifications = [];
    this._notificationSequence = 0;
    this._connectionGeneration = 0;
    this._knownM04Devices = new Map();
    this._connecting = null;
    this._connectionTimeoutMs = 4000;
    this._connectionStartedAt = null;
    this._pickerOnNextConnect = false;
    this._transferStats = { writes: 0, bytes: 0, writeMs: 0, queueMs: 0, errors: 0, retryDelayRequestedMs: 0, retryDelayActualMs: 0, retryDelayCalls: 0 };
    this.printerInfo = {
      battery: null,
      paper: null,
      firmware: null,
      serial: null,
      cover: null,
      version: null,
      mac: null,
      power: null,
      label: null,
    };
  }

  static getShared() {
    if (!sharedInstance) {
      sharedInstance = new BLETransport();
    }
    return sharedInstance;
  }

  static isAvailable() {
    return 'bluetooth' in navigator;
  }

  /**
   * Main connect method
   * @param {Object} options - Connection options
   * @param {boolean} options.showAllDevices - If true, show all Bluetooth devices instead of filtering
   */
  connect({ showAllDevices = false, background = false } = {}) {
    if (this._connecting) return this._connecting;
    const operation = this._connect({ showAllDevices, background });
    this._connecting = operation;
    operation.finally(() => { if (this._connecting === operation) this._connecting = null; }).catch(() => {});
    return operation;
  }

  getConnectionDiagnostics() {
    return {
      stage: this._connectionStage || null,
      elapsedMs: this._connecting && this._connectionStartedAt !== null ? Math.round(diagnosticNow() - this._connectionStartedAt) : 0,
      timeoutMs: this._connectionTimeoutMs,
      deviceName: this.device?.name || null,
    };
  }

  /** Bound native operations individually so a late result cannot resume discovery. */
  _connectionStep(stage, operation, onTimeout) {
    this._connectionStage = stage;
    const started = diagnosticNow(), generation = this._connectionGeneration;
    logDiagnostic('ble.auto.step-start', { stage, timeoutMs: this._connectionTimeoutMs });
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        const error = Object.assign(new Error(`Bluetooth ${stage}: тайм-аут ${this._connectionTimeoutMs} мс`), { name: 'TimeoutError' });
        logDiagnostic('ble.auto.step-timeout', { stage, elapsedMs: diagnosticNow() - started }, 'warning');
        try { onTimeout?.(); } catch { /* Native cancellation is best effort. */ }
        reject(error);
      }, this._connectionTimeoutMs);
      const finish = (error, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (!error && generation !== this._connectionGeneration) error = Object.assign(new Error('Bluetooth connection changed during discovery'), { name: 'AbortError' });
        logDiagnostic('ble.auto.step-end', { stage, elapsedMs: diagnosticNow() - started, error: error ? errorDetails(error, stage) : null });
        if (error) reject(error); else resolve(value);
      };
      try { Promise.resolve(operation()).then(value => finish(null, value), error => finish(bluetoothError(error, stage))); }
      catch (error) { finish(bluetoothError(error, stage)); }
    });
  }

  async refreshKnownM04Devices() {
    if (typeof navigator.bluetooth?.getDevices !== 'function') {
      logDiagnostic('ble.auto.discovery-unavailable', {
        reason: 'Браузер не предоставляет getDevices(). После перезагрузки нужен ручной Connect.',
        cachedM04: [...this._knownM04Devices.values()].map(device => device.name),
      }, 'warning');
      return;
    }
    try {
      logDiagnostic('ble.auto.discovery-start', { method: 'navigator.bluetooth.getDevices' });
      const devices = await this._connectionStep('getDevices', () => navigator.bluetooth.getDevices());
      const allDevices = devices.map((device, index) => ({
        index, name: device.name ?? null, id: device.id ?? null,
        connected: device.gatt?.connected ?? null,
        m04as: /M04AS/i.test(device.name || ''),
      }));
      // Print an eager text snapshot: some mobile consoles don't expand objects.
      console.log(`[BLE auto] ${new Date().toISOString()} ALL getDevices (${devices.length}): ${JSON.stringify(allDevices)}`);
      this._knownM04Devices.clear();
      for (const device of devices) this._rememberM04(device);
      logDiagnostic('ble.auto.devices', {
        totalDevices: devices.length, permittedDevices: allDevices,
        count: this._knownM04Devices.size,
      });
    } catch (error) {
      logDiagnostic('ble.auto.discovery-failed', errorDetails(error, 'getDevices'), 'warning');
    }
  }

  _rememberM04(device) {
    if (/M04AS/i.test(device?.name || '')) this._knownM04Devices.set(device.id || device.name, device);
  }

  async _connect({ showAllDevices, background }) {
    if (this.isConnected()) return true;
    const started = diagnosticNow();
    this._connectionStartedAt = started;
    const requestOptions = bluetoothRequestOptions(globalThis.navigator, getConnectionMode(), showAllDevices);
    let autoAttempted = false;
    this._connectionStage = 'requestDevice';
    try {
      if (background) await this.refreshKnownM04Devices();
      const known = !showAllDevices && (background || !this._pickerOnNextConnect) && [...this._knownM04Devices.values()][0];
      if (known) {
        autoAttempted = true;
        this.device = known;
        this._connectionGeneration++;
        logDiagnostic('ble.auto.connecting', { name: known.name, background });
        try {
          await this.connectGATT();
          logDiagnostic('ble.auto.connected', { name: known.name, elapsedMs: diagnosticNow() - started });
          return true;
        } catch (error) {
          logDiagnostic('ble.auto.failed', errorDetails(error, this._connectionStage), 'warning');
          await this.disconnect();
          if (background) return false;
        }
      }
      if (background) {
        logDiagnostic('ble.auto.no-device', { reason: 'Среди разрешённых устройств M04AS не найден. Окно выбора в фоне не открывается.' });
        return false;
      }
      this._connectionStage = 'requestDevice';
      this._pickerOnNextConnect = false;
      // FIRST asynchronous operation: keep Bluefy's user activation intact.
      // When no cached device exists, do not await discovery before this call.
      // Shift+Connect retains Bluefy's original unfiltered picker options.
      const request = navigator.bluetooth.requestDevice(requestOptions);
      logDiagnostic('ble.connect.request', { options: requestOptions, mode: getConnectionMode() });
      this.device = await request;
      this._rememberM04(this.device);
      this._connectionGeneration++;
      logDiagnostic('ble.connect.selected', { name: this.device.name || '', elapsedMs: diagnosticNow() - started });
      await this.connectGATT();
      logDiagnostic('ble.connect.ready', { name: this.device.name || '', elapsedMs: diagnosticNow() - started, write: this.getWriteDiagnostics(), receive: this.getReceiveDiagnostics().channels });
      return true;
    } catch (value) {
      const error = bluetoothError(value, this._connectionStage);
      if (this._connectionStage === 'requestDevice' && (autoAttempted || /NotAllowedError|SecurityError/.test(error.name))) {
        this._pickerOnNextConnect = true;
        error.message += ' — Нажмите Connect ещё раз, чтобы открыть выбор устройства.';
      }
      logDiagnostic('ble.connect.failed', { ...error.bluetooth, elapsedMs: diagnosticNow() - started }, 'error');
      throw error;
    }
  }

  /**
   * Wait for device to be ready by watching for advertisements
   * This helps with first-time pairing where the device isn't immediately usable
   */
  async waitForDeviceReady(timeout = 5000) {
    // Check if watchAdvertisements is supported
    if (!this.device.watchAdvertisements) {
      console.log('watchAdvertisements not supported, using 3s delay for pairing to complete...');
      await this.delay(3000);
      return;
    }

    return new Promise((resolve) => {
      const abortController = new AbortController();
      let resolved = false;

      // Timeout fallback
      const timeoutId = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          abortController.abort();
          console.log('Device ready timeout, proceeding anyway...');
          resolve();
        }
      }, timeout);

      // Listen for advertisement
      this.device.addEventListener('advertisementreceived', () => {
        if (!resolved) {
          resolved = true;
          clearTimeout(timeoutId);
          abortController.abort();
          console.log('Device advertisement received, device is ready');
          resolve();
        }
      }, { once: true });

      // Start watching
      console.log('Waiting for device to be ready...');
      this.device.watchAdvertisements({ signal: abortController.signal })
        .catch((e) => {
          // watchAdvertisements may fail or be aborted, that's okay
          if (!resolved) {
            resolved = true;
            clearTimeout(timeoutId);
            console.log('watchAdvertisements ended:', e.message);
            resolve();
          }
        });
    });
  }

  /**
   * Connect to GATT server and get characteristics
   */
  async connectGATT() {
    // Setup disconnect handler (only once per device)
    if (!this.device._hasDisconnectHandler) {
      const device = this.device;
      this.device.addEventListener('gattserverdisconnected', () => {
        if (this.device !== device) return;
        this._connectionGeneration++;
        logDiagnostic('ble.disconnected', { name: device.name || '', stats: this.getTransferDiagnostics() }, 'warning');
        console.log('Disconnected');
        this.connected = false;
        this.server = null;
        this.service = null;
        this.writeChar = null;
        for (const { characteristic, handler } of this._notificationSubscriptions) characteristic.removeEventListener('characteristicvaluechanged', handler);
        this._notificationSubscriptions = [];
        this.notifyChar = null;
        this._notificationHandler = null;
        if (this.onDisconnect) this.onDisconnect();
      });
      this.device._hasDisconnectHandler = true;
    }

    // Reset state before attempting connection (important for retries)
    this.connected = false;
    this.server = null;
    this.service = null;
    this.writeChar = null;
    this.notifyChar = null;

    console.log('Connecting GATT...');
    this._connectionStage = 'gatt.connect';
    const connectingDevice = this.device;
    this.server = await this._connectionStep('gatt.connect', () => connectingDevice.gatt.connect(), () => connectingDevice.gatt.disconnect());
    logDiagnostic('ble.gatt.connected');

    // Small delay after GATT connect before service discovery
    // This helps with timing issues on some devices
    await this.delay(100);

    // Try to find a working service (some printers use different UUIDs)
    console.log('Getting service...');
    const servicesToTry = BLE.ALT_SERVICE_UUIDS || [BLE.SERVICE_UUID];
    let lastError = null;

    for (const serviceUuid of servicesToTry) {
      try {
        this._connectionStage = 'gatt.getPrimaryService';
        console.log(`Trying service UUID: ${typeof serviceUuid === 'number' ? '0x' + serviceUuid.toString(16) : serviceUuid}`);
        this.service = await this._connectionStep('gatt.getPrimaryService', () => this.server.getPrimaryService(serviceUuid));
        logDiagnostic('ble.service.ready', { uuid: this.service.uuid || serviceUuid });
        console.log('Service found!');
        break;
      } catch (e) {
        if (e.name === 'TimeoutError' || e.name === 'AbortError') throw e;
        lastError = e;
        logDiagnostic('ble.service.failed', { uuid: serviceUuid, error: errorDetails(e, this._connectionStage) }, 'warning');
        console.log(`Service ${typeof serviceUuid === 'number' ? '0x' + serviceUuid.toString(16) : serviceUuid} not found`);
      }
    }

    if (!this.service) {
      throw new Error(`No compatible Bluetooth service found. Last error: ${errorDetails(lastError).message}`);
    }

    console.log('Getting characteristics...');
    this._connectionStage = 'gatt.getWriteCharacteristic';
    this.writeChar = await this._connectionStep('gatt.getWriteCharacteristic', () => this.service.getCharacteristic(BLE.WRITE_CHAR_UUID));

    // Log characteristic properties for debugging
    const props = this.writeChar.properties;
    logDiagnostic('ble.write.characteristic', { uuid: this.writeChar.uuid, write: props.write, writeWithoutResponse: props.writeWithoutResponse });
    console.log('Write characteristic properties:', {
      write: props.write,
      writeWithoutResponse: props.writeWithoutResponse,
      read: props.read,
      notify: props.notify,
    });

    // Determine if we need to use writeValue instead of writeValueWithoutResponse
    this._useWriteWithResponse = !props.writeWithoutResponse && props.write;
    this._writeModeReason = this._useWriteWithResponse
      ? 'characteristic-does-not-support-write-without-response'
      : 'characteristic-supports-write-without-response';
    this._lastWriteFallback = null;
    if (this._useWriteWithResponse) {
      console.log('Device requires writeValue (with response)');
    }

    this._connectionStage = 'gatt.notifications';
    await this._subscribeNotifications();

    this.connected = true;
    console.log('Connected to', this.device.name);
  }

  async _subscribeNotifications() {
    this.notifyChar = null;
    this._notificationSubscriptions = [];
    this._notificationErrors = [];
    this._receivedNotifications = [];
    // FF01 carries M04AS status; keep FF03 for existing printer protocols.
    for (const uuid of [BLE.NOTIFY_CHAR_UUID, 0xff01]) {
      let characteristic, handler;
      try {
        characteristic = await this._connectionStep(`gatt.getNotifyCharacteristic:${uuid.toString(16)}`, () => this.service.getCharacteristic(uuid));
        handler = event => this.handleNotification(event);
        characteristic.addEventListener('characteristicvaluechanged', handler);
        await this._connectionStep(`gatt.startNotifications:${uuid.toString(16)}`, () => characteristic.startNotifications());
        logDiagnostic('ble.notify.subscribed', { uuid: characteristic.uuid || uuid });
        this._notificationSubscriptions.push({ characteristic, handler });
        if (!this.notifyChar) {
          this.notifyChar = characteristic;
          this._notificationHandler = handler;
        }
      } catch (error) {
        if (handler) characteristic.removeEventListener('characteristicvaluechanged', handler);
        if (error.name === 'AbortError') throw error;
        const detail = errorDetails(error, 'gatt.notifications');
        this._notificationErrors.push({ uuid: `0x${uuid.toString(16)}`, ...detail });
        logDiagnostic('ble.notify.unavailable', { uuid, error: detail }, 'warning');
      }
    }
  }

  /**
   * Disconnect from device
   */
  async disconnect() {
    logDiagnostic('ble.disconnect.request', { name: this.device?.name || '', stats: this.getTransferDiagnostics() });
    this._connectionGeneration++;
    this.connected = false;
    // Stop notifications and remove listener before disconnecting
    for (const { characteristic, handler } of this._notificationSubscriptions) {
      try {
        characteristic.removeEventListener('characteristicvaluechanged', handler);
        await this._connectionStep('gatt.stopNotifications', () => characteristic.stopNotifications());
      } catch (e) {
        // Ignore errors during cleanup (device may already be disconnected)
      }
    }
    this._notificationSubscriptions = [];
    if (this.device && this.device.gatt?.connected) {
      this.device.gatt.disconnect();
    }
    this.connected = false;
    this.device = null;
    this.server = null;
    this.service = null;
    this.writeChar = null;
    this.notifyChar = null;
    this._notificationHandler = null;
  }

  /**
   * Send data to the printer
   */
  async send(data) {
    // Status queries and print data share the same GATT connection.
    // A failed operation must not leave the queue rejected for later sends.
    const generation = this._connectionGeneration;
    const queuedAt = diagnosticNow();
    const operation = this._sendQueue.then(() => {
      if (generation !== this._connectionGeneration) throw new Error('Bluetooth connection changed before queued write');
      return this._sendNow(data, queuedAt);
    });
    this._sendQueue = operation.catch(() => {});
    return operation;
  }

  async _retryGattBusy(write) {
    for (let attempt = 0; ; attempt++) {
      try {
        return await write();
      } catch (error) {
        const busy = /GATT operation (?:already )?in progress/i.test(errorDetails(error).message);
        if (!busy || attempt >= 5) throw error;
        this._gattBusyRetries++;
        logDiagnostic('ble.write.busy', { retry: attempt + 1, delayMs: 10 * (attempt + 1) }, 'warning');
        const delayStarted = diagnosticNow();
        this._transferStats.retryDelayRequestedMs += 10 * (attempt + 1);
        this._transferStats.retryDelayCalls++;
        await this.delay(10 * (attempt + 1));
        this._transferStats.retryDelayActualMs += diagnosticNow() - delayStarted;
      }
    }
  }

  async withPrintJob(callback) {
    this._printJobs++;
    try {
      // Finish any status write already queued before the print started.
      await this._sendQueue;
      return await callback();
    } finally {
      this._printJobs--;
    }
  }

  async _sendNow(data, queuedAt = diagnosticNow()) {
    const started = diagnosticNow();
    if (!this.isConnected()) {
      throw new Error('Not connected');
    }

    // Ensure we have a proper ArrayBuffer with only the data we want
    let buffer;
    if (data instanceof ArrayBuffer) {
      buffer = data;
    } else if (data instanceof Uint8Array) {
      // Create a new buffer with just this data (handles slices correctly)
      buffer = new Uint8Array(data).buffer;
    } else {
      buffer = new Uint8Array(data).buffer;
    }

    try {
      // Use the appropriate write method based on characteristic properties
      if (this._useWriteWithResponse) {
        await this._retryGattBusy(() => this._writeWithResponse(buffer));
      } else {
        try {
          await this._retryGattBusy(() => this.writeChar.writeValueWithoutResponse(buffer));
        } catch (e) {
          const detail = errorDetails(e, 'gatt.writeWithoutResponse');
          // A busy connection is temporary, not evidence that fast writes are unsupported.
          if (/GATT operation (?:already )?in progress/i.test(detail.message)) throw e;
          // Unknown/connection errors do not establish that the write was rejected.
          // Avoid resending possibly accepted bytes through a different ATT method.
          if (!this.isConnected() || (detail.name !== 'NotSupportedError' && !/not supported|unsupported/i.test(detail.message))) throw e;
          // Fallback to writeValue if writeValueWithoutResponse fails
          console.warn('writeValueWithoutResponse failed, trying writeValue:', detail.message);
          this._useWriteWithResponse = true;
          this._writeModeReason = 'write-without-response-failed';
          this._lastWriteFallback = {
            ...detail, bytes: buffer.byteLength,
            at: new Date().toISOString(),
          };
          logDiagnostic('ble.write.fallback', this._lastWriteFallback, 'warning');
          await this._retryGattBusy(() => this._writeWithResponse(buffer));
        }
      }
      const writeMs = diagnosticNow() - started;
      this._transferStats.writes++;
      this._transferStats.bytes += buffer.byteLength;
      this._transferStats.writeMs += writeMs;
      this._transferStats.queueMs += started - queuedAt;
      if (verboseDiagnostics()) logDiagnostic('ble.write', { bytes: buffer.byteLength, writeMs, queueMs: started - queuedAt, withResponse: this._useWriteWithResponse });
    } catch (value) {
      this._transferStats.errors++;
      const error = bluetoothError(value, 'gatt.write');
      logDiagnostic('ble.write.failed', { ...error.bluetooth, bytes: buffer.byteLength }, 'error');
      throw error;
    }
  }

  getTransferDiagnostics() { return { ...this._transferStats, gattBusyRetries: this._gattBusyRetries }; }

  async _writeWithResponse(buffer) {
    if (typeof this.writeChar.writeValueWithResponse === 'function') {
      await this.writeChar.writeValueWithResponse(buffer);
    } else {
      await this.writeChar.writeValue(buffer);
    }
  }

  getWriteDiagnostics() {
    const props = this.writeChar?.properties;
    return {
      characteristicUuid: this.writeChar?.uuid ?? null,
      properties: props ? {
        write: props.write,
        writeWithoutResponse: props.writeWithoutResponse,
      } : null,
      writeWithResponse: this._useWriteWithResponse,
      reason: this._writeModeReason,
      fallback: this._lastWriteFallback ? { ...this._lastWriteFallback } : null,
      gattBusyRetries: this._gattBusyRetries,
    };
  }

  getReceiveDiagnostics() {
    return {
      channels: this._notificationSubscriptions.map(({ characteristic }) => characteristic.uuid),
      subscriptionErrors: this._notificationErrors.map(error => ({ ...error })),
      notifications: this._receivedNotifications.map(item => ({ ...item })),
    };
  }

  async refreshStatusForPrint() {
    const sequence = this._notificationSequence;
    let actualDelayMs = 0;
    // Called inside withPrintJob, before the raster header. Background queries
    // stay suspended, while these commands use the same serialized send queue.
    for (const query of ['paper', 'cover', 'battery']) {
      await this.send(new Uint8Array(QUERY_COMMANDS[query]));
      const delayStarted = diagnosticNow();
      await this.delay(80);
      actualDelayMs += diagnosticNow() - delayStarted;
    }
    const fresh = this._receivedNotifications.filter(item => item.sequence > sequence);
    const latest = field => [...fresh].reverse().find(item => item.field === field)?.value ?? null;
    return { paper: latest('paper'), cover: latest('cover'), battery: latest('battery'), requestedDelayMs: 240, actualDelayMs, delayCalls: 3 };
  }

  /**
   * Wait for a response from the printer (BLE notification)
   * Used by P12 protocol to wait for status query responses
   * @param {number} timeout - Maximum time to wait in ms (default 500)
   * @returns {Promise<DataView|null>} Response data or null if timeout
   */
  async waitForResponse(timeout = 500) {
    if (!this.notifyChar) {
      // No notification characteristic, use delay fallback
      await this.delay(timeout);
      return null;
    }

    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.notifyChar.removeEventListener('characteristicvaluechanged', handler);
        resolve(null);
      }, timeout);

      const handler = (event) => {
        clearTimeout(timer);
        this.notifyChar.removeEventListener('characteristicvaluechanged', handler);
        const data = new Uint8Array(event.target.value.buffer);
        console.log('[BLE Response]', Array.from(data).map(b => b.toString(16).padStart(2, '0')).join(' '));
        resolve(event.target.value);
      };

      this.notifyChar.addEventListener('characteristicvaluechanged', handler);
    });
  }

  /**
   * Send data in chunks with delays
   */
  async sendChunked(data, onProgress = null) {
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    const totalChunks = Math.ceil(bytes.length / BLE.CHUNK_SIZE);

    for (let i = 0; i < bytes.length; i += BLE.CHUNK_SIZE) {
      const chunk = bytes.slice(i, Math.min(i + BLE.CHUNK_SIZE, bytes.length));
      await this.send(chunk);
      await this.delay(BLE.CHUNK_DELAY_MS);

      if (onProgress) {
        const chunkNum = Math.floor(i / BLE.CHUNK_SIZE) + 1;
        const progress = Math.round((i + chunk.length) / bytes.length * 100);
        onProgress(chunkNum, totalChunks, progress);
      }
    }
  }

  /**
   * Delay helper
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Retry a function with exponential backoff
   * @param {Function} fn - Async function to retry
   * @param {number} maxRetries - Maximum number of retries
   * @param {number} delay - Initial delay in ms (doubles each retry)
   * @param {Function} onRetry - Optional callback on retry (receives attempt number, error)
   */
  async retryWithBackoff(fn, maxRetries = BLE.MAX_RETRIES, delay = BLE.INITIAL_RETRY_DELAY_MS, onRetry = null) {
    let lastError;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;
        if (attempt < maxRetries) {
          const waitTime = delay * Math.pow(2, attempt);
          console.log(`Attempt ${attempt + 1} failed: ${error.message}. Retrying in ${waitTime}ms...`);
          if (onRetry) onRetry(attempt + 1, error);
          await this.delay(waitTime);
        }
      }
    }
    throw lastError;
  }

  /**
   * Check if connected and ready to send data
   */
  isConnected() {
    return this.connected &&
           this.device?.gatt?.connected &&
           this.writeChar !== null;
  }

  /**
   * Get device name
   */
  getDeviceName() {
    return this.device?.name || 'Unknown';
  }

  /**
   * Handle notification data from printer
   * Response format: 0x1A, type, data...
   */
  handleNotification(event) {
    const view = event.target.value;
    const data = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
    const received = {
      sequence: ++this._notificationSequence,
      at: new Date().toISOString(), uuid: event.target.uuid || null,
      hex: Array.from(data).map(b => b.toString(16).padStart(2, '0')).join(' '),
    };
    this._receivedNotifications.push(received);
    logDiagnostic('ble.notification', { uuid: received.uuid, hex: received.hex });
    if (this._receivedNotifications.length > 32) this._receivedNotifications.shift();
    console.log('[BLE <<<]', Array.from(data).map(b => b.toString(16).padStart(2, '0')).join(' '));

    if (data.length < 2) return;

    // Handle special result/printer type responses (2-3 bytes)
    if (data.length === 2 && data[0] === 0x01) {
      console.log('Result:', data[1]);
      return;
    }
    if (data.length === 3 && data[0] === 0x02) {
      console.log('Printer type:', data[1]);
      return;
    }

    // Standard response format: 0x1A, type, data...
    if (data[0] !== 0x1A) return;
    if (data.length < 3) return; // Need at least 3 bytes for type + value

    const type = data[1];
    let value = null;
    let field = null;

    switch (type) {
      case 0x03: // Hot/heating status
        if (data[2] === 0xA9) value = -1;
        else if (data[2] === 0xA8) value = 0;
        else value = 1;
        field = 'hot';
        break;

      case 0x04: // Battery
        if (data[2] === 0xA4) value = 0;
        else if (data[2] === 0xA3) value = 3;
        else if (data[2] === 0xA2) value = 5;
        else if (data[2] === 0xA1) value = 10;
        else value = data[2];
        field = 'battery';
        this.printerInfo.battery = value;
        break;

      case 0x05: // Cover
        value = data[2] === 0x98 ? 'open' : (data[2] === 0x99 ? 'closed' : 'unknown');
        field = 'cover';
        this.printerInfo.cover = value;
        break;

      case 0x06: // Paper
        value = data[2] === 0x88 ? 'out' : 'ok';
        field = 'paper';
        this.printerInfo.paper = value;
        break;

      case 0x07: // Firmware
        value = this.data2dots(data, 2);
        field = 'firmware';
        this.printerInfo.firmware = value;
        break;

      case 0x08: // Serial
        value = this.data2string(data, 2);
        field = 'serial';
        this.printerInfo.serial = value;
        break;

      case 0x09: // Power
        value = data[2];
        field = 'power';
        this.printerInfo.power = value;
        break;

      case 0x0B: // Print status
        value = data[2] === 0xB8 ? -1 : data[2];
        field = 'print';
        break;

      case 0x0C: // Label
        if (data[2] === 0x0B) value = 0;
        else if (data[2] === 0x26) value = 3;
        else value = 2;
        field = 'label';
        this.printerInfo.label = value;
        break;

      case 0x0D: // MAC
        value = this.data2string(data, 2);
        field = 'mac';
        this.printerInfo.mac = value;
        break;

      case 0x0F: // Print status alt
        value = data[2] === 0x0C ? 1 : data[2];
        field = 'print';
        break;

      case 0x11: // Version
        value = this.data2dots(data, 2);
        field = 'version';
        this.printerInfo.version = value;
        break;

      case 0x17: // Chip
        value = data[2];
        field = 'chip';
        break;

      default:
        console.log('Unknown response type:', type.toString(16));
        return;
    }

    received.field = field;
    received.value = value;
    this.printerInfo[field] = value;
    console.log(`Printer ${field}:`, value);

    // Notify callback if set
    if (this.onPrinterInfo) {
      this.onPrinterInfo(field, value, this.printerInfo);
    }
  }

  /**
   * Convert data bytes to dot-separated string (for firmware/version)
   */
  data2dots(data, start) {
    let str = '';
    for (let i = start; i < data.length; i++) {
      str += data[i];
      if (i < data.length - 1) str += '.';
    }
    return str;
  }

  /**
   * Convert data bytes to ASCII string
   */
  data2string(data, start) {
    let str = '';
    for (let i = start; i < data.length; i++) {
      str += String.fromCharCode(data[i]);
    }
    return str;
  }

  /**
   * Query printer for status information
   * @param {string} queryType - One of: battery, firmware, serial, paper, cover, version, mac, power, label
   */
  async query(queryType) {
    // Commands inserted into a raster stream can be interpreted as image bytes.
    if (this._printJobs > 0) return;
    if (!this.isConnected()) {
      throw new Error('Not connected');
    }

    const command = QUERY_COMMANDS[queryType];
    if (!command) {
      throw new Error(`Unknown query type: ${queryType}`);
    }

    console.log(`Querying ${queryType}...`);
    await this.send(new Uint8Array(command));
  }

  /**
   * Query all available printer info
   */
  async queryAll() {
    if (!this.isConnected()) {
      throw new Error('Not connected');
    }

    console.log('Querying all printer info...');

    // Query each type with a small delay between
    const queries = ['battery', 'paper', 'firmware', 'serial'];
    for (const q of queries) {
      try {
        await this.query(q);
        await this.delay(100);
      } catch (e) {
        console.warn(`Query ${q} failed:`, e.message);
      }
    }
  }

  /**
   * Get current printer info
   */
  getPrinterInfo() {
    return { ...this.printerInfo };
  }

  /**
   * Reset printer info (on disconnect)
   */
  resetPrinterInfo() {
    this.printerInfo = {
      battery: null,
      paper: null,
      firmware: null,
      serial: null,
      cover: null,
      version: null,
      mac: null,
      power: null,
      label: null,
    };
  }
}
