const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const webRoot = path.resolve(__dirname, '../src/web');
const globals = { fetch: global.fetch, localStorage: global.localStorage, log: console.log };
let printer, BLETransport;
before(async () => {
  const constants = `data:text/javascript;base64,${Buffer.from(await fs.readFile(path.join(webRoot, 'constants.js'), 'utf8')).toString('base64')}`;
  const load = async name => {
    const source = (await fs.readFile(path.join(webRoot, name), 'utf8')).replace("'./constants.js'", `'${constants}'`);
    return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  };
  global.fetch = async () => ({ json: async () => JSON.parse(await fs.readFile(path.join(webRoot, 'printers.json'), 'utf8')) });
  global.localStorage = { getItem: () => null };
  console.log = () => {};
  printer = await load('printer.js');
  ({ BLETransport } = await load('ble.js'));
  await printer.loadPrinterDefinitions();
});
after(() => {
  global.fetch = globals.fetch; global.localStorage = globals.localStorage; console.log = globals.log;
});
const options = { deviceName: 'M04AS', printerModel: 'm04s-53', isBLE: true };

test('50x40 raster reaches M04 with the declared height and exact image bytes', async () => {
  const sent = [];
  const data = new Uint8Array(75 * 473); data[0] = 128;
  const transport = {
    send: async bytes => sent.push(bytes), delay: async () => {},
    withPrintJob(callback) { assert.strictEqual(this, transport); return callback(); },
    getWriteDiagnostics: () => ({ writeWithResponse: false }),
  };
  await printer.print(transport, { data, widthBytes: 75, heightLines: 473 }, options);
  assert.deepEqual([...sent[4]], [0x1d, 0x76, 0x30, 0, 75, 0, 217, 1]);
  const chunks = Math.ceil(data.length / 205);
  assert.deepEqual(Buffer.concat(sent.slice(5, 5 + chunks)), Buffer.from(data));
  const report = global.phomymoLastPrintDiagnostic;
  assert.equal(report.status, 'commands-sent');
  assert.equal(report.writes, sent.length);
  assert.equal(report.bytesSent, sent.reduce((sum, chunk) => sum + chunk.byteLength, 0));
  assert.equal(report.nonzeroRasterBytes, 1);
  assert.equal(report.protocol, 'm04');
});

test('invalid raster cannot produce successful print status or send commands', async () => {
  let writes = 0;
  await assert.rejects(printer.print({ send: async () => writes++ }, { data: new Uint8Array(0), widthBytes: 75, heightLines: 473 }, options), /Invalid or empty/);
  assert.equal(writes, 0);
  assert.equal(global.phomymoLastPrintDiagnostic.status, 'failed');
});

test('failed Bluetooth write is reported with zero accepted bytes', async () => {
  await assert.rejects(printer.print({ send: async () => { throw new Error('Disconnected'); }, delay: async () => {} }, { data: new Uint8Array(75), widthBytes: 75, heightLines: 1 }, options), /Disconnected/);
  assert.equal(global.phomymoLastPrintDiagnostic.status, 'failed');
  assert.equal(global.phomymoLastPrintDiagnostic.bytesSent, 0);
  assert.equal(global.phomymoLastPrintDiagnostic.error.message, 'Disconnected');
});

test('queued BLE writes retry GATT busy without switching to confirmed writes', async () => {
  const transport = new BLETransport();
  transport.isConnected = () => true;
  transport.delay = async () => {};
  let calls = 0, active = 0, maximum = 0;
  transport.writeChar = {
    writeValueWithoutResponse: async () => {
      calls++;
      if (calls === 1) throw new Error('GATT operation already in progress.');
      active++; maximum = Math.max(maximum, active);
      await new Promise(resolve => setTimeout(resolve, 1)); active--;
    },
    writeValueWithResponse: async () => { throw new Error('Unexpected slow write'); },
  };
  await Promise.all([transport.send(new Uint8Array(205)), transport.send(new Uint8Array(205))]);
  assert.equal(maximum, 1);
  assert.equal(calls, 3);
  assert.equal(transport._useWriteWithResponse, false);
});

test('both status channels are subscribed and cleaned up on disconnect', async () => {
  const transport = new BLETransport();
  const channels = new Map([0xff03, 0xff01].map(uuid => [uuid, {
    uuid: `0x${uuid.toString(16)}`, handlers: new Set(), stopped: false,
    addEventListener(type, handler) { this.handlers.add(handler); },
    removeEventListener(type, handler) { this.handlers.delete(handler); },
    startNotifications: async () => {},
    async stopNotifications() { this.stopped = true; },
  }]));
  transport.service = { getCharacteristic: async uuid => channels.get(uuid) };
  await transport._subscribeNotifications();
  assert.deepEqual(transport.getReceiveDiagnostics().channels, ['0xff03', '0xff01']);
  await transport.disconnect();
  for (const channel of channels.values()) {
    assert.equal(channel.handlers.size, 0);
    assert.equal(channel.stopped, true);
  }
});

test('notification decoding respects DataView offset and retains raw status', () => {
  const transport = new BLETransport();
  const bytes = new Uint8Array([0xff, 0x1a, 0x06, 0x88, 0xff]);
  transport.handleNotification({ target: { uuid: 'ff01', value: new DataView(bytes.buffer, 1, 3) } });
  assert.equal(transport.printerInfo.paper, 'out');
  const [message] = transport.getReceiveDiagnostics().notifications;
  assert.equal(message.hex, '1a 06 88');
  assert.equal(message.field, 'paper');
  assert.equal(message.value, 'out');
});

test('unverified M04 cover/paper status is recorded without blocking the raster', async () => {
  const transport = new BLETransport();
  transport.delay = async () => {};
  transport.send = async () => {};
  transport.printerInfo.paper = 'out';
  assert.equal((await transport.refreshStatusForPrint()).paper, null);
  let queries = 0;
  const warn = console.warn;
  transport.send = async command => {
    queries++;
    assert.equal(transport._printJobs, 1);
    if (command[2] === 0x11) {
      transport.handleNotification({ target: { value: new DataView(new Uint8Array([0x1a, 0x06, 0x88]).buffer) } });
    }
    if (command[2] === 0x12) {
      transport.handleNotification({ target: { value: new DataView(new Uint8Array([0x1a, 0x05, 0x98]).buffer) } });
    }
  };
  console.warn = () => {};
  try {
    await printer.print(transport, { data: new Uint8Array(75), widthBytes: 75, heightLines: 1 }, options);
  } finally { console.warn = warn; }
  assert.ok(queries > 3);
  assert.ok(global.phomymoLastPrintDiagnostic.writes > 0);
  assert.equal(global.phomymoLastPrintDiagnostic.status, 'commands-sent');
  assert.deepEqual(global.phomymoLastPrintDiagnostic.statusWarnings, ['paper-out', 'cover-open']);
  assert.equal(global.phomymoLastPrintDiagnostic.preflight.interpretation, 'unverified-for-m04');
  assert.equal(transport._printJobs, 0);
  assert.equal(global.phomymoGetPrintDiagnostic().receive.notifications[0].value, 'out');
});
