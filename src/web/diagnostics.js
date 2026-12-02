/** Bounded, local-only diagnostic journal. Never stores raster/image payloads. */
const events = [];
const reports = [];
const listeners = new Set();
let sequence = 0;
let verbose = false;
let connectionMode = 'auto';
export const diagnosticNow = () => performance.now();

export function errorDetails(value, stage = '') {
  if (value?.bluetooth) return { ...value.bluetooth, stage: stage || value.bluetooth.stage };
  let text;
  try { text = value?.message || (typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value)); }
  catch { text = 'Unserializable Bluetooth error'; }
  return {
    stage, name: value?.name || (typeof value === 'number' ? 'BluefyError' : 'Error'),
    message: text || String(value), rawType: typeof value,
    code: typeof value === 'number' ? value : value?.code ?? null,
    rawValue: value == null || ['string', 'number', 'boolean'].includes(typeof value) ? value : null,
  };
}

export function bluetoothError(value, stage) {
  const detail = errorDetails(value, stage);
  const error = new Error(`${stage}: ${detail.message}`);
  error.name = detail.name;
  error.bluetooth = detail;
  if (detail.code !== null) error.code = detail.code;
  return error;
}

export function logDiagnostic(type, detail = {}, level = 'info') {
  const event = { sequence: ++sequence, at: new Date().toISOString(), elapsedMs: diagnosticNow(), type, level, detail };
  events.push(event);
  if (events.length > 1500) events.shift();
  if (type.startsWith('ble.auto.')) {
    console.log(`[BLE auto] ${event.at} ${type}`, detail);
  }
  for (const listener of listeners) { try { listener(event); } catch { /* Logging must never interrupt a write. */ } }
  return event;
}
export function diagnosticReport(report) {
  reports.push(JSON.parse(JSON.stringify(report)));
  if (reports.length > 20) reports.shift();
  logDiagnostic('print.report', { id: report.id, status: report.status });
}
export function diagnosticSnapshot() {
  return {
    version: 1, exportedAt: new Date().toISOString(),
    environment: { userAgent: globalThis.navigator?.userAgent || '', secureContext: globalThis.isSecureContext ?? null, origin: globalThis.location?.origin || '' },
    connectionMode, verbose, events: events.map(event => ({ ...event })), reports: reports.map(report => JSON.parse(JSON.stringify(report))),
  };
}
export function clearDiagnostics() { events.length = 0; reports.length = 0; logDiagnostic('journal.cleared'); }
export function subscribeDiagnostics(listener) { listeners.add(listener); return () => listeners.delete(listener); }
export function setVerboseDiagnostics(value) { verbose = !!value; }
export function verboseDiagnostics() { return verbose; }
export function setConnectionMode(value) { connectionMode = ['auto', 'bluefy', 'standard'].includes(value) ? value : 'auto'; }
export function getConnectionMode() { return connectionMode; }

export function markPhysicalPrintEnd() {
  const report = reports[reports.length - 1];
  if (!report) return null;
  report.physicalEndMarkedAt = new Date().toISOString();
  report.manualPhysicalElapsedMs = diagnosticNow() - report.startedPerfMs + (report.preparationMs || 0);
  logDiagnostic('print.physical-end-marked', { id: report.id, elapsedMs: report.manualPhysicalElapsedMs });
  return { ...report };
}

/** Limits DOM work without changing BLE writes or progress completion. */
export function throttlePrintProgress(callback, intervalMs = 100) {
  let lastTime = -Infinity, lastValue;
  return value => {
    const now = diagnosticNow();
    if (value !== lastValue && (value === 100 || now - lastTime >= intervalMs)) {
      lastTime = now; lastValue = value; callback?.(value);
    }
  };
}
