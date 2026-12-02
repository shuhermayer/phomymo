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
  
async connect() {
  if (this.isConnected()) return true;

  let stage = 'requestDevice';

  try {
    // Именно этот вариант сработал в Bluefy
    this.device = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true
    });

    console.log('[BLE] Selected:', this.device.name);

    stage = 'connectGATT';

    // Используем существующую реализацию Phomymo
    await this.connectGATT();

    console.log('[BLE] Connected successfully');
    return true;

  } catch (e) {
    const message = `${stage}: ${String(e)} ${
      e?.message ?? ''
    }`;

    console.error('[BLE]', message);
    alert(message);

    throw e;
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
      this.device.addEventListener('gattserverdisconnected', () => {
        console.log('Disconnected');
        this.connected = false;
        this.server = null;
        this.service = null;
        this.writeChar = null;
        // Remove notification listener to prevent memory leaks
        if (this.notifyChar && this._notificationHandler) {
          this.notifyChar.removeEventListener('characteristicvaluechanged', this._notificationHandler);
        }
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
    this.server = await this.device.gatt.connect();

    // Small delay after GATT connect before service discovery
    // This helps with timing issues on some devices
    await this.delay(100);

    // Try to find a working service (some printers use different UUIDs)
    console.log('Getting service...');
    const servicesToTry = BLE.ALT_SERVICE_UUIDS || [BLE.SERVICE_UUID];
    let lastError = null;

    for (const serviceUuid of servicesToTry) {
      try {
        console.log(`Trying service UUID: ${typeof serviceUuid === 'number' ? '0x' + serviceUuid.toString(16) : serviceUuid}`);
        this.service = await this.server.getPrimaryService(serviceUuid);
        console.log('Service found!');
        break;
      } catch (e) {
        lastError = e;
        console.log(`Service ${typeof serviceUuid === 'number' ? '0x' + serviceUuid.toString(16) : serviceUuid} not found`);
      }
    }

    if (!this.service) {
      throw new Error(`No compatible Bluetooth service found. Last error: ${lastError?.message}`);
    }

    console.log('Getting characteristics...');
    this.writeChar = await this.service.getCharacteristic(BLE.WRITE_CHAR_UUID);

    // Log characteristic properties for debugging
    const props = this.writeChar.properties;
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
        characteristic = await this.service.getCharacteristic(uuid);
        handler = event => this.handleNotification(event);
        characteristic.addEventListener('characteristicvaluechanged', handler);
        await characteristic.startNotifications();
        this._notificationSubscriptions.push({ characteristic, handler });
        if (!this.notifyChar) {
          this.notifyChar = characteristic;
          this._notificationHandler = handler;
        }
      } catch (error) {
        if (handler) characteristic.removeEventListener('characteristicvaluechanged', handler);
        this._notificationErrors.push({ uuid: `0x${uuid.toString(16)}`, message: error.message });
      }
    }
  }

  /**
   * Disconnect from device
   */
  async disconnect() {
    // Stop notifications and remove listener before disconnecting
    for (const { characteristic, handler } of this._notificationSubscriptions) {
      try {
        characteristic.removeEventListener('characteristicvaluechanged', handler);
        await characteristic.stopNotifications();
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
    const operation = this._sendQueue.then(() => this._sendNow(data));
    this._sendQueue = operation.catch(() => {});
    return operation;
  }

  async _retryGattBusy(write) {
    for (let attempt = 0; ; attempt++) {
      try {
        return await write();
      } catch (error) {
        const busy = /GATT operation (?:already )?in progress/i.test(error.message || '');
        if (!busy || attempt >= 5) throw error;
        this._gattBusyRetries++;
        await this.delay(10 * (attempt + 1));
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

  async _sendNow(data) {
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

    // Use the appropriate write method based on characteristic properties
    if (this._useWriteWithResponse) {
      await this._retryGattBusy(() => this._writeWithResponse(buffer));
    } else {
      try {
        await this._retryGattBusy(() => this.writeChar.writeValueWithoutResponse(buffer));
      } catch (e) {
        // A busy connection is temporary, not evidence that fast writes are unsupported.
        if (/GATT operation (?:already )?in progress/i.test(e.message || '')) throw e;
        // Fallback to writeValue if writeValueWithoutResponse fails
        console.warn('writeValueWithoutResponse failed, trying writeValue:', e.message);
        this._useWriteWithResponse = true;
        this._writeModeReason = 'write-without-response-failed';
        this._lastWriteFallback = {
          name: e.name, message: e.message, bytes: buffer.byteLength,
          at: new Date().toISOString(),
        };
        await this._retryGattBusy(() => this._writeWithResponse(buffer));
      }
    }
  }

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
    // Called inside withPrintJob, before the raster header. Background queries
    // stay suspended, while these commands use the same serialized send queue.
    for (const query of ['paper', 'cover', 'battery']) {
      await this.send(new Uint8Array(QUERY_COMMANDS[query]));
      await this.delay(80);
    }
    const fresh = this._receivedNotifications.filter(item => item.sequence > sequence);
    const latest = field => [...fresh].reverse().find(item => item.field === field)?.value ?? null;
    return { paper: latest('paper'), cover: latest('cover'), battery: latest('battery') };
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
