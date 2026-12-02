const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { loadWebModule: load } = require('./helpers/load-web-module.cjs');
const originalLog = console.log;
before(() => { console.log = () => {}; });
after(() => { console.log = originalLog; });

test('Bluefy picker is invoked synchronously, with numeric errors preserved', async () => {
  const { BLETransport } = await load('ble.js');
  const journal = await load('diagnostics.js');
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  let called = false;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
    userAgent: 'iPhone Bluefy', bluetooth: {
      getDevices() { throw new Error('Must never enumerate devices first'); },
      requestDevice(options) { called = true; assert.deepEqual(options.filters, [{ namePrefix: 'M04AS' }]); assert.ok(options.optionalServices.includes(0xff00)); assert.equal('acceptAllDevices' in options, false); return Promise.reject(2); },
    },
  } });
  try {
    const pending = new BLETransport().connect();
    assert.equal(called, true);
    await assert.rejects(pending, error => error.code === 2 && error.bluetooth.rawType === 'number' && error.bluetooth.stage === 'requestDevice');
    assert.equal(journal.diagnosticSnapshot().events.at(-1).detail.code, 2);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'navigator', descriptor);
    else delete globalThis.navigator;
  }
});

test('all browsers filter M04AS and request service permission; show-all retains Bluefy fallback', async () => {
  const { bluetoothRequestOptions: options } = await load('ble.js');
  for (const userAgent of ['Windows Chrome', 'Android Chrome']) {
    const result = options({ userAgent }, 'auto');
    assert.deepEqual(result.filters, [{ namePrefix: 'M04AS' }]);
    assert.equal('acceptAllDevices' in result, false);
    assert.ok(result.optionalServices.includes(0xff00));
    assert.equal(new Set(result.optionalServices).size, result.optionalServices.length);
  }
  for (const browser of [{ userAgent: 'iPhone' }, { platform: 'MacIntel', maxTouchPoints: 5 }]) {
    assert.deepEqual(options(browser, 'auto').filters, [{ namePrefix: 'M04AS' }]);
    assert.deepEqual(options(browser, 'auto', true), { acceptAllDevices: true });
  }
  assert.deepEqual(options({ userAgent: 'unknown' }, 'bluefy', true), { acceptAllDevices: true });
  assert.equal(options({ userAgent: 'Windows Chrome' }, 'auto', true).acceptAllDevices, true);
});

test('M04AS reconnect, background discovery and picker fallback never overlap', async () => {
  const { BLETransport } = await load('ble.js');
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const m04 = { id: 'm04', name: 'Phomemo M04AS' }, other = { id: 'other', name: 'M110' };
  let picker = 0, discovery = 0, devices = [other, m04];
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
    userAgent: 'iPhone Bluefy', bluetooth: {
      getDevices: async () => { discovery++; return devices; },
      requestDevice: async () => { picker++; return m04; },
    },
  } });
  const fakeTransport = () => {
    const transport = new BLETransport();
    transport.isConnected = () => transport.connected;
    transport.connectGATT = async () => { transport.connected = true; };
    return transport;
  };
  try {
    const automatic = fakeTransport();
    await automatic.refreshKnownM04Devices();
    await automatic.connect();
    assert.equal(picker, 0);
    assert.equal(discovery, 1, 'manual Connect uses prefetched devices without awaiting discovery');
    assert.equal(automatic.device, m04);

    const background = fakeTransport();
    const pending = background.connect({ background: true });
    assert.equal(background.connect({ background: true }), pending, 'concurrent calls share one attempt');
    assert.equal(await pending, true);
    assert.equal(picker, 0);
    assert.equal(background.device, m04);

    devices = [other];
    const absent = fakeTransport();
    assert.equal(await absent.connect({ background: true }), false);
    assert.equal(picker, 0, 'background never displays a picker');
    await absent.connect();
    assert.equal(picker, 1, 'no permitted M04 falls back to picker');

    const failed = fakeTransport();
    failed._rememberM04(m04);
    let attempts = 0;
    failed.connectGATT = async () => {
      if (++attempts === 1) throw 2;
      failed.connected = true;
    };
    assert.equal(await failed.connect(), true);
    assert.equal(picker, 2, 'failed known connection falls back to picker');
    assert.equal(attempts, 2);

    devices = [m04];
    const unavailable = fakeTransport();
    unavailable.connectGATT = async () => { throw 2; };
    assert.equal(await unavailable.connect({ background: true }), false);
    assert.equal(picker, 2, 'failed background connection still never opens picker');

    const needsGesture = fakeTransport();
    needsGesture._rememberM04(m04);
    let gattAttempts = 0;
    needsGesture.connectGATT = async () => {
      if (++gattAttempts === 1) throw new Error('Out of range');
      needsGesture.connected = true;
    };
    navigator.bluetooth.requestDevice = async () => { throw 2; };
    await assert.rejects(needsGesture.connect(), error => error.code === 2 && /Connect/.test(error.message));
    navigator.bluetooth.requestDevice = async () => { picker++; return m04; };
    assert.equal(await needsGesture.connect(), true);
    assert.equal(gattAttempts, 2, 'next click goes straight to picker, without another known-device attempt');
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'navigator', descriptor);
    else delete globalThis.navigator;
  }
});

test('unknown write errors never trigger a duplicate confirmed write', async () => {
  const { BLETransport } = await load('ble.js');
  const transport = new BLETransport();
  transport.isConnected = () => true;
  let confirmed = 0;
  transport.writeChar = {
    writeValueWithoutResponse: async () => { throw 2; },
    writeValueWithResponse: async () => { confirmed++; },
  };
  await assert.rejects(transport.send(new Uint8Array(8)), error => error.bluetooth.code === 2);
  assert.equal(confirmed, 0);
  assert.equal(transport.getTransferDiagnostics().errors, 1);
});

test('hung discovery and GATT release the connection lock and ignore late discovery results', async () => {
  const { BLETransport } = await load('ble.js');
  const journal = await load('diagnostics.js');
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  let resolveDiscovery, resolveGatt, cancellations = 0;
  const characteristic = {
    uuid: 'ff02', properties: { writeWithoutResponse: true },
    addEventListener() {}, removeEventListener() {},
    startNotifications: async () => {}, stopNotifications: async () => {},
  };
  const server = {
    connected: false,
    connect: () => new Promise(resolve => { resolveGatt = resolve; }),
    disconnect() { cancellations++; this.connected = false; },
    getPrimaryService: async () => ({ getCharacteristic: async () => characteristic }),
  };
  const device = { id: 'timeout', name: 'M04AS', gatt: server, addEventListener() {} };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
    userAgent: 'Windows Chrome', bluetooth: {
      getDevices: () => new Promise(resolve => { resolveDiscovery = resolve; }),
      requestDevice() { throw new Error('Background picker must not open'); },
    },
  } });
  try {
    const transport = new BLETransport();
    transport._connectionTimeoutMs = 10;
    transport.delay = async () => {};
    assert.equal(await transport.connect({ background: true }), false);
    assert.equal(transport._connecting, null);
    resolveDiscovery([device]);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(transport._knownM04Devices.size, 0, 'late enumeration cannot mutate the next attempt');
    navigator.bluetooth.getDevices = async () => [device];
    assert.equal(await transport.connect({ background: true }), false);
    assert.equal(transport._connecting, null);
    assert.ok(cancellations >= 1, 'GATT cancellation requested on timeout');
    resolveGatt(server);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(transport.server, null, 'late GATT result cannot resume service discovery');
    server.connect = async () => { server.connected = true; return server; };
    assert.equal(await transport.connect({ background: true }), true, 'next timer attempt can succeed');
    const timeouts = journal.diagnosticSnapshot().events.filter(event => event.type === 'ble.auto.step-timeout');
    assert.ok(timeouts.some(event => event.detail.stage === 'getDevices'));
    assert.ok(timeouts.some(event => event.detail.stage === 'gatt.connect'));
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'navigator', descriptor);
    else delete globalThis.navigator;
  }
});

test('unsupported unconfirmed writes retain compatible fallback and buffer boundaries', async () => {
  const { BLETransport } = await load('ble.js');
  const transport = new BLETransport();
  transport.isConnected = () => true;
  const accepted = [];
  transport.writeChar = {
    writeValueWithoutResponse: async () => { throw Object.assign(new Error('Unsupported'), { name: 'NotSupportedError' }); },
    writeValueWithResponse: async bytes => { accepted.push([...new Uint8Array(bytes.buffer || bytes, bytes.byteOffset || 0, bytes.byteLength)]); },
  };
  await transport.send(new Uint8Array([99, 1, 0, 3, 99]).subarray(1, 4));
  assert.deepEqual(accepted, [[1, 0, 3]]);
  assert.equal(transport.getTransferDiagnostics().bytes, 3);
});

test('a queued write from an old connection cannot leak into a new session', async () => {
  const { BLETransport } = await load('ble.js');
  const transport = new BLETransport();
  transport.isConnected = () => true;
  let release, writes = 0;
  transport._sendQueue = new Promise(resolve => { release = resolve; });
  transport.writeChar = { writeValueWithoutResponse: async () => { writes++; } };
  const pending = transport.send(new Uint8Array(5));
  transport._connectionGeneration++;
  release();
  await assert.rejects(pending, /connection|disconnect/i);
  assert.equal(writes, 0);
});

test('all experiments change only one setting and preserve the complete command stream', async () => {
  const config = await load('m04-transfer.js');
  const previous = { fetch: global.fetch, localStorage: global.localStorage };
  global.fetch = async () => ({ json: async () => JSON.parse(await fs.readFile(path.join(__dirname, '../src/web/printers.json'), 'utf8')) });
  global.localStorage = { getItem: () => null };
  try {
    const printer = await load('printer.js');
    await printer.loadPrinterDefinitions();
    const data = new Uint8Array(75 * 355);
    data[75 * 162] = 128; data[75 * 187 + 74] = 1;
    let baseline, checksum;
    for (const [profile, settings] of Object.entries(config.M04_EXPERIMENTS)) {
      assert.equal(Object.keys(settings).filter(key => settings[key] !== config.M04_BASELINE[key]).length, profile === 'baseline' ? 0 : 1);
      config.setM04Experiment(profile);
      const sent = [], pauses = [];
      await printer.print({ send: async bytes => sent.push(Buffer.from(bytes)), delay: async ms => pauses.push(ms) },
        { data, widthBytes: 75, heightLines: 355, preparationMs: 12 }, { deviceName: 'M04AS', printerModel: 'm04s-53', isBLE: true });
      const stream = Buffer.concat(sent), report = global.phomymoLastPrintDiagnostic;
      if (!baseline) { baseline = stream; checksum = report.rasterChecksum; }
      assert.deepEqual(stream, baseline, profile);
      assert.equal(report.rasterChecksum, checksum);
      assert.equal(report.preparationMs, 12);
      assert.equal(report.m04.profile, profile);
      assert.equal(report.artificialRequestedMs, pauses.reduce((sum, ms) => sum + ms, 0));
      assert.equal(report.delayCalls, pauses.length);
    }
  } finally {
    config.setM04Experiment('baseline');
    global.fetch = previous.fetch; global.localStorage = previous.localStorage;
  }
});

test('journal is bounded, subscriber failures are isolated, progress completes', async () => {
  const journal = await load('diagnostics.js');
  journal.clearDiagnostics();
  const unsubscribe = journal.subscribeDiagnostics(() => { throw new Error('Broken UI'); });
  for (let i = 0; i < 1600; i++) journal.logDiagnostic('test', { i });
  unsubscribe();
  assert.equal(journal.diagnosticSnapshot().events.length, 1500);
  for (let i = 0; i < 25; i++) journal.diagnosticReport({ id: String(i), startedPerfMs: performance.now(), preparationMs: 12 });
  assert.equal(journal.diagnosticSnapshot().reports.length, 20);
  assert.ok(journal.markPhysicalPrintEnd().manualPhysicalElapsedMs >= 12);
  const progress = [], throttled = journal.throttlePrintProgress(value => progress.push(value), 60000);
  for (let i = 0; i <= 100; i++) throttled(i);
  assert.deepEqual(progress, [0, 100]);
});
