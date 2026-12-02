import { diagnosticSnapshot, clearDiagnostics, subscribeDiagnostics, setVerboseDiagnostics, setConnectionMode, getConnectionMode, logDiagnostic, markPhysicalPrintEnd } from './diagnostics.js?v=2';
import { getM04Transfer, setM04Experiment } from './m04-transfer.js?v=1';

/** Debug UI usable on iPhone without a desktop Web Inspector. */
export function mountDiagnosticsPanel() {
  if (document.getElementById('bluetooth-debug-dialog')) return;
  const overlay = document.createElement('div');
  overlay.id = 'bluetooth-debug-dialog';
  overlay.className = 'hidden fixed inset-0 bg-black/50 flex items-center justify-center z-[90] p-3';
  overlay.innerHTML = `<section role="dialog" aria-modal="true" aria-labelledby="bluetooth-debug-title" class="bg-white rounded-xl shadow-xl w-full max-w-3xl flex flex-col" style="max-height:92dvh;overflow:auto">
    <header class="flex items-center justify-between p-4 border-b"><h2 id="bluetooth-debug-title" class="font-semibold">Диагностика Bluetooth и печати</h2><button id="bluetooth-debug-close" class="px-3 py-2" aria-label="Закрыть диагностику">✕</button></header>
    <div class="p-4 space-y-3">
      <label class="block text-sm">Подключение<select id="bluetooth-debug-mode" class="block w-full border rounded p-2 mt-1"><option value="auto">Авто: фильтр M04AS, совместимость по браузеру</option><option value="bluefy">Bluefy: M04AS; Shift+Connect — все устройства</option><option value="standard">Chrome: M04AS + optionalServices</option></select></label>
      <label class="block text-sm">Эксперимент M04AS<select id="bluetooth-debug-profile" class="block w-full border rounded p-2 mt-1"><option value="baseline">Рабочие значения: 205 байт · 3 пакета · 50 мс</option><option value="delay-40">Только пауза: 40 мс</option><option value="delay-25">Только пауза: 25 мс</option><option value="delay-75">Только пауза: 75 мс (контроль)</option><option value="chunk-180">Только размер пакета: 180 байт</option><option value="chunk-128">Только размер пакета: 128 байт</option></select></label>
      <p class="text-xs text-gray-500">Один параметр за раз. Изменения действуют для следующего задания; перезагрузка возвращает рабочие значения. Команды, нагрев, сжатие и изображение не меняются.</p>
      <label class="flex items-center gap-2 text-sm"><input id="bluetooth-debug-verbose" type="checkbox">Подробно: время каждой BLE-записи (может замедлять замер)</label>
      <div class="flex flex-wrap gap-2"><button id="bluetooth-debug-reset" class="border rounded px-3 py-2 text-sm">Вернуть рабочие значения</button><button id="bluetooth-debug-copy" class="border rounded px-3 py-2 text-sm">Копировать JSON</button><button id="bluetooth-debug-export" class="border rounded px-3 py-2 text-sm">Сохранить / поделиться</button><button id="bluetooth-debug-clear" class="border rounded px-3 py-2 text-sm">Очистить журнал</button><button id="bluetooth-debug-end" class="border rounded px-3 py-2 text-sm">Бумага остановилась</button></div>
      <p id="bluetooth-debug-status" class="text-xs text-gray-500" role="status">Данные хранятся только в этой вкладке. «Бумага остановилась» — ручная отметка с задержкой реакции.</p>
      <pre id="bluetooth-debug-summary" class="text-xs bg-gray-50 rounded p-2 whitespace-pre-wrap"></pre>
      <details><summary class="text-sm cursor-pointer">Последние 120 событий</summary><pre id="bluetooth-debug-events" class="text-xs whitespace-pre-wrap break-words bg-gray-50 p-2" style="max-height:240px;overflow:auto"></pre></details>
      <details><summary class="text-sm cursor-pointer">Полный отчёт: выделить и скопировать вручную</summary><textarea id="bluetooth-debug-json" readonly class="w-full border rounded p-2 text-xs mt-2" rows="8" aria-label="JSON диагностики"></textarea><button id="bluetooth-debug-select" class="border rounded px-3 py-2 text-sm mt-1">Выделить весь JSON</button></details>
    </div></section>`;
  document.body.append(overlay);
  const q = selector => overlay.querySelector(selector);
  const mode = q('#bluetooth-debug-mode'), profile = q('#bluetooth-debug-profile'), json = q('#bluetooth-debug-json');
  const status = text => { q('#bluetooth-debug-status').textContent = text; };
  let previousFocus, updateTimer;
  const snapshot = () => ({ ...diagnosticSnapshot(), m04Transfer: getM04Transfer() });
  const stringify = () => JSON.stringify(snapshot(), null, 2);
  function render() {
    const data = snapshot(), last = data.reports[data.reports.length - 1];
    const round = value => value == null ? '—' : `${Math.round(value)} мс`;
    q('#bluetooth-debug-summary').textContent = last
      ? `Задание: ${last.id}\nСтатус: ${last.status} (не подтверждение окончания механической печати)\nПодготовка: ${round(last.preparationMs)}\nВыполнение отправки: ${round(last.elapsedMs)}\nПодготовка + отправка: ${round(last.preparationAndSendMs)}\nBLE: ${last.ble?.writes ?? last.writes} записей, ${last.ble?.bytes ?? last.bytesSent} байт\nПаузы: запрошено ${round(last.artificialRequestedMs)}, фактически ${round(last.artificialActualMs)}\nРастр: ${last.widthBytes} байт × ${last.heightLines} строк, checksum ${last.rasterChecksum || '—'}\nПрофиль: ${last.m04?.profile || '—'}\nРучная отметка окончания: ${round(last.manualPhysicalElapsedMs)}`
      : 'Заданий пока нет. Подключитесь и отправьте тестовую этикетку.';
    q('#bluetooth-debug-events').textContent = data.events.slice(-120).map(event => `${event.at} ${event.level} ${event.type} ${JSON.stringify(event.detail)}`).join('\n');
    if (document.activeElement !== json) json.value = stringify();
  }
  const close = () => { overlay.classList.add('hidden'); clearTimeout(updateTimer); updateTimer = null; previousFocus?.focus(); };
  const open = () => { previousFocus = document.activeElement; mode.value = getConnectionMode(); profile.value = getM04Transfer().profile; render(); overlay.classList.remove('hidden'); q('#bluetooth-debug-close').focus(); };
  subscribeDiagnostics(() => {
    if (overlay.classList.contains('hidden') || updateTimer) return;
    updateTimer = setTimeout(() => { updateTimer = null; render(); }, 250);
  });
  q('#bluetooth-debug-close').onclick = close;
  overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
  overlay.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape') { event.preventDefault(); close(); }
    if (event.key === 'Tab') {
      const controls = [...overlay.querySelectorAll('button, select, input, textarea, summary')].filter(el => !el.disabled && el.getClientRects().length);
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  mode.onchange = () => { setConnectionMode(mode.value); logDiagnostic('ble.mode.selected', { mode: mode.value }); status('Режим применится при следующем подключении.'); };
  profile.onchange = () => { const settings = setM04Experiment(profile.value); logDiagnostic('m04.experiment.selected', settings); status('Профиль применится к следующему заданию.'); };
  q('#bluetooth-debug-verbose').onchange = event => { setVerboseDiagnostics(event.target.checked); };
  q('#bluetooth-debug-reset').onclick = () => {
    setM04Experiment('baseline'); setConnectionMode('auto'); profile.value = 'baseline'; mode.value = 'auto';
    setVerboseDiagnostics(false); q('#bluetooth-debug-verbose').checked = false;
    logDiagnostic('debug.baseline.restored', getM04Transfer()); status('Восстановлены рабочие значения.'); render();
  };
  q('#bluetooth-debug-clear').onclick = () => { clearDiagnostics(); render(); };
  q('#bluetooth-debug-end').onclick = () => { status(markPhysicalPrintEnd() ? 'Конец движения бумаги отмечен вручную.' : 'Сначала отправьте задание.'); render(); };
  const selectJson = () => { json.parentElement.open = true; json.value = stringify(); json.focus(); json.select(); json.setSelectionRange(0, json.value.length); };
  q('#bluetooth-debug-select').onclick = selectJson;
  q('#bluetooth-debug-copy').onclick = async () => {
    try { if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable'); await navigator.clipboard.writeText(stringify()); status('JSON скопирован.'); }
    catch { selectJson(); status('JSON выделен. Используйте системное меню «Скопировать».'); }
  };
  q('#bluetooth-debug-export').onclick = async () => {
    const name = `phomymo-diagnostic-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    const file = new File([stringify()], name, { type: 'application/json' });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Phomymo diagnostics' });
      else {
        const url = URL.createObjectURL(file), link = document.createElement('a'); link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      status('Отчёт передан в системное меню / загрузки.');
    } catch { status('Экспорт отменён. Можно скопировать JSON вручную.'); }
  };
  for (const [anchorId, id, mobile] of [['print-settings-btn', 'bluetooth-debug-btn', false], ['mobile-print-settings-btn', 'mobile-bluetooth-debug-btn', true]]) {
    const anchor = document.getElementById(anchorId); if (!anchor) continue;
    const button = document.createElement('button'); button.id = id; button.type = 'button'; button.title = 'Диагностика Bluetooth'; button.setAttribute('aria-label', button.title);
    button.className = mobile ? 'w-full px-3 py-2.5 text-left text-sm hover:bg-gray-100 rounded-lg' : 'p-1.5 sm:p-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-xs';
    button.textContent = mobile ? 'Диагностика Bluetooth и печати' : 'BT log'; button.onclick = open; anchor.after(button);
  }
}
