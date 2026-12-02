import { loadSvgCatalogs, catalogSvg, svgForItem } from './svg-catalogs.js?v=1';
import { LABEL_PRESETS, presetPreview } from './label-presets.js?v=6';
import { PRESET_ICON_OPTIONS, presetIconArtwork } from './preset-icons.js?v=1';

/** Built-in, original SVG artwork, supplemented by local third-party catalogs. */
const icon = (id, name, category, keywords, paths) => ({ id, name, category, keywords, paths });
export const SVG_LIBRARY = [
  icon('box', 'Package', 'Shipping', 'коробка посылка доставка', '<path d="m3 7 9-4 9 4v10l-9 4-9-4Z M3 7l9 4 9-4 M12 11v10 M7 5l10 4"/>'),
  icon('fragile', 'Fragile', 'Shipping', 'хрупкое бокал стекло', '<path d="M7 3h10v5a5 5 0 0 1-10 0Z M12 13v8 M8 21h8 M8 7h8"/>'),
  icon('umbrella', 'Keep dry', 'Shipping', 'сухо влага зонт', '<path d="M3 11a9 9 0 0 1 18 0Z M12 11v8a2 2 0 0 0 4 0 M12 2v1"/>'),
  icon('up', 'This side up', 'Shipping', 'верх вверх стрелки', '<path d="M6 17V4 M2 8l4-4 4 4 M18 17V4 M14 8l4-4 4 4 M3 21h18"/>'),
  icon('truck', 'Delivery', 'Shipping', 'доставка грузовик', '<path d="M2 5h12v12H2Z M14 9h4l4 4v4h-8 M18 9v4h4"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>'),
  icon('location', 'Location', 'Shipping', 'адрес место метка', '<path d="M19 9c0 6-7 12-7 12S5 15 5 9a7 7 0 0 1 14 0Z"/><circle cx="12" cy="9" r="2"/>'),
  icon('recycle', 'Recycle', 'Symbols', 'переработка экология', '<path d="m8 7 4-5 5 8 M17 5v5h-5 M18 12l4 7H12 M16 22l-4-3 4-3 M9 19H2l5-9 M3 11l4-1 1 4"/>'),
  icon('warning', 'Warning', 'Symbols', 'внимание опасно предупреждение', '<path d="m12 3 10 18H2Z M12 9v5 M12 17v1"/>'),
  icon('no', 'Prohibited', 'Symbols', 'запрет запрещено нет', '<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>'),
  icon('info', 'Information', 'Symbols', 'информация', '<circle cx="12" cy="12" r="9"/><path d="M12 11v6 M12 7v1"/>'),
  icon('check', 'Approved', 'Symbols', 'галочка проверено да', '<circle cx="12" cy="12" r="9"/><path d="m7 12 3 3 7-7"/>'),
  icon('cross', 'Cross', 'Symbols', 'крест закрыть нет', '<path d="m5 5 14 14 M19 5 5 19"/>'),
  icon('heart', 'Heart', 'Decorations', 'сердце любовь', '<path d="M12 21 4 13C-2 7 7-1 12 6c5-7 14 1 8 7Z"/>'),
  icon('star', 'Star', 'Decorations', 'звезда', '<path d="m12 2 3 6 7 1-5 5 1 8-6-4-6 4 1-8-5-5 7-1Z"/>'),
  icon('gift', 'Gift', 'Decorations', 'подарок праздник', '<path d="M3 10h18v4H3Z M5 14v7h14v-7 M12 10v11 M12 10C3 10 5 1 9 4l3 6c9 0 7-9 3-6Z"/>'),
  icon('flower', 'Flower', 'Decorations', 'цветок', '<path d="M12 7c-5-9-13 0-5 5-9 5 0 13 5 5 5 9 13 0 5-5 9-5 0-13-5-5Z"/><circle cx="12" cy="12" r="2"/>'),
  icon('sun', 'Sun', 'Decorations', 'солнце', '<circle cx="12" cy="12" r="4"/><path d="M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2"/>'),
  icon('moon', 'Moon', 'Decorations', 'луна месяц ночь', '<path d="M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z"/>'),
  icon('leaf', 'Leaf', 'Food & nature', 'лист природа эко', '<path d="M4 20C-2 5 10 3 21 3c0 11-2 23-17 17Z M4 20 17 7 M10 14v-4 M10 14h5"/>'),
  icon('apple', 'Apple', 'Food & nature', 'яблоко фрукт еда', '<path d="M12 7c-10-6-13 6-6 14 2 1 4-1 6-1s4 2 6 1c7-8 4-20-6-14Z M12 7c0-4 2-5 5-5 M12 5 8 2"/>'),
  icon('cup', 'Coffee', 'Food & nature', 'кофе чай кружка', '<path d="M3 8h13v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z M16 9h2a3 3 0 0 1 0 6h-2 M6 2v3 M11 2v3"/>'),
  icon('cutlery', 'Food', 'Food & nature', 'еда кухня вилка нож', '<path d="M3 3v6a3 3 0 0 0 6 0V3 M6 3v18 M17 3v18 M17 3c-5 3-5 10 0 10"/>'),
  icon('fish', 'Fish', 'Food & nature', 'рыба', '<path d="M5 12C9 3 18 3 22 12c-4 9-13 9-17 0Z M5 12 1 7v10Z M16 10v1"/>'),
  icon('paw', 'Paw', 'Food & nature', 'лапа животные кот собака', '<ellipse cx="5" cy="8" rx="2" ry="3"/><ellipse cx="10" cy="5" rx="2" ry="3"/><ellipse cx="16" cy="5" rx="2" ry="3"/><ellipse cx="21" cy="9" rx="2" ry="3"/><path d="M5 19c0-3 4-8 7-8s7 5 7 8c0 4-5 1-7 1s-7 3-7-1Z"/>'),
  icon('scissors', 'Scissors', 'Household', 'ножницы отрезать', '<circle cx="5" cy="6" r="3"/><circle cx="5" cy="18" r="3"/><path d="m7 8 14 13 M7 16 21 3"/>'),
  icon('home', 'Home', 'Household', 'дом', '<path d="m2 11 10-9 10 9 M5 9v13h14V9 M10 22v-8h4v8"/>'),
  icon('phone', 'Phone', 'Household', 'телефон связь', '<path d="m4 2 5 1 1 5-3 2c1 4 3 6 7 7l2-3 5 1 1 5c-1 6-12 0-16-4S-2 3 4 2Z"/>'),
  icon('mail', 'Email', 'Household', 'почта письмо', '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m3 5 9 8 9-8"/>'),
  icon('calendar', 'Date', 'Household', 'дата календарь срок', '<rect x="3" y="5" width="18" height="17" rx="2"/><path d="M7 2v6 M17 2v6 M3 11h18 M7 15h3 M14 15h3 M7 18h3"/>'),
  icon('clock', 'Time', 'Household', 'время часы', '<circle cx="12" cy="12" r="10"/><path d="M12 5v7l5 3"/>'),
  icon('wash', 'Wash', 'Care', 'стирка стирать', '<path d="m2 6 3 15h14l3-15 M3 10c3-4 5 4 9 0s6 4 9 0"/>'),
  icon('iron', 'Iron', 'Care', 'утюг гладить', '<path d="M4 9h12l6 11H2c0-5 2-9 7-9 M8 5h7l3 8"/>'),
  icon('temperature', 'Temperature', 'Care', 'температура холод тепло', '<path d="M9 15V5a3 3 0 0 1 6 0v10a5 5 0 1 1-6 0Z M12 8v10"/><circle cx="12" cy="19" r="1"/>'),
  icon('arrow-right', 'Arrow right', 'Arrows & lines', 'стрелка вправо', '<path d="M2 12h20 M15 5l7 7-7 7"/>'),
  icon('arrow-left', 'Arrow left', 'Arrows & lines', 'стрелка влево', '<path d="M22 12H2 M9 5l-7 7 7 7"/>'),
  icon('arrow-up', 'Arrow up', 'Arrows & lines', 'стрелка вверх', '<path d="M12 22V2 M5 9l7-7 7 7"/>'),
  icon('arrow-down', 'Arrow down', 'Arrows & lines', 'стрелка вниз', '<path d="M12 2v20 M5 15l7 7 7-7"/>'),
  icon('line', 'Line', 'Arrows & lines', 'линия разделитель', '<path d="M2 12h20"/>'),
  icon('dashed-line', 'Dashed line', 'Arrows & lines', 'пунктир линия разделитель', '<path stroke-dasharray="3 3" d="M2 12h20"/>'),
  icon('wave', 'Wave', 'Arrows & lines', 'волна линия разделитель', '<path d="M1 12c4-12 7 12 11 0s7 12 11 0"/>'),
];

export function librarySvg(item, color = 'black', strokeWidth = 1.8) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 24 24" fill="none" stroke="${color === 'white' ? 'white' : 'black'}" stroke-width="${Number(strokeWidth) || 1.8}" stroke-linecap="round" stroke-linejoin="round">${item.paths}</svg>`;
}

export function mountSvgLibrary(onAdd, onAddPreset) {
  const overlay = document.createElement('div');
  overlay.id = 'svg-library-dialog';
  overlay.className = 'hidden fixed inset-0 bg-black/50 flex items-center justify-center z-[80] p-3';
  overlay.innerHTML = `<section role="dialog" aria-modal="true" aria-labelledby="svg-library-title" class="bg-white rounded-xl shadow-xl w-full max-w-3xl flex flex-col" style="max-height:85dvh">
    <header class="flex items-center justify-between p-4 border-b"><div><h2 id="svg-library-title" class="font-semibold">SVG и пресеты</h2><p class="text-xs text-gray-500">Значки, детские раскраски и этикетки для кухни</p></div><button id="svg-library-close" class="px-3 py-2 rounded hover:bg-gray-100" aria-label="Close SVG library">✕</button></header>
    <div id="svg-library-filters" class="p-4 flex flex-wrap gap-2">
      <select id="svg-library-mode" aria-label="Раздел библиотеки" class="border rounded px-2 py-2"><option value="icons">Значки SVG</option><option value="coloring">Раскраски</option><option value="templates">Пресеты</option></select>
      <input id="svg-library-search" type="search" placeholder="Поиск: кот, рис, вес, ребёнок…" aria-label="Search SVG library" class="border rounded px-3 py-2 min-w-0 flex-1">
      <select id="svg-library-category" aria-label="SVG category" class="border rounded px-2 py-2"><option value="">Все категории</option></select>
      <select id="svg-library-source" aria-label="Набор значков" class="border rounded px-2 py-2"><option value="">Все наборы</option><option value="original">Базовые</option><option value="tabler">Tabler</option><option value="mdi">Material Design</option></select>
      <select id="svg-library-color" aria-label="SVG color" class="border rounded px-2 py-2"><option value="black">Чёрный</option><option value="white">Белый</option></select>
    </div>
    <p id="svg-library-count" class="px-4 pb-2 text-xs text-gray-500" aria-live="polite"></p>
    <div id="svg-library-results" class="overflow-y-auto" style="min-height:120px"><div id="svg-library-grid" class="grid grid-cols-3 sm:grid-cols-5 gap-2 px-4 pb-4"></div><button id="svg-library-more" class="hidden block mx-auto mb-4 px-4 py-2 border rounded">Показать ещё</button></div>
    <form id="svg-preset-editor" class="hidden px-4 pb-4 overflow-y-auto"></form>
    <p id="svg-library-error" class="hidden px-4 pb-4 text-sm text-red-600" role="alert"></p>
    <details class="px-4 py-2 border-t text-xs text-gray-500"><summary class="cursor-pointer">Источники и лицензии</summary><p class="py-2">Tabler — Paweł Kuna, MIT. Material Design Icons — Pictogrammers, Apache 2.0. Раскраски — Pavel Kukov и указанные авторы, CC BY-SA 4.0. SVG-раскраски сохранены без изменений.</p><div class="flex flex-wrap gap-3"><a class="underline" href="assets/licenses/tabler-MIT.txt" target="_blank" rel="noopener">Tabler</a><a class="underline" href="assets/licenses/mdi-Apache-2.0.txt" target="_blank" rel="noopener">MDI</a><a class="underline" href="assets/licenses/Apache-2.0.txt" target="_blank" rel="noopener">Apache 2.0</a><a class="underline" href="assets/licenses/coloring-CC-BY-SA-4.0.txt" target="_blank" rel="noopener">CC BY-SA</a><a class="underline" href="assets/licenses/coloring-Acknowledgments.txt" target="_blank" rel="noopener">Авторы раскрасок</a><a class="underline" href="assets/catalogs/sources.json" target="_blank" rel="noopener">Все источники</a></div></details>
  </section>`;
  document.body.append(overlay);
  const search = overlay.querySelector('#svg-library-search');
  const category = overlay.querySelector('#svg-library-category');
  const color = overlay.querySelector('#svg-library-color');
  const mode = overlay.querySelector('#svg-library-mode');
  const source = overlay.querySelector('#svg-library-source');
  const grid = overlay.querySelector('#svg-library-grid');
  const more = overlay.querySelector('#svg-library-more');
  const editor = overlay.querySelector('#svg-preset-editor');
  const errorLabel = overlay.querySelector('#svg-library-error');
  const categories = { Shipping: 'Доставка', Symbols: 'Символы', Decorations: 'Украшения', 'Food & nature': 'Продукты и природа', Household: 'Дом и вещи', Care: 'Уход', 'Arrows & lines': 'Фигуры, стрелки и линии' };
  let artwork = SVG_LIBRARY.map(item => ({ ...item, category: categories[item.category] || item.category, source: 'original' }));
  let loaded = false;
  let loading = false;
  let limit = 60;
  let previousFocus;
  let adding = false;
  let generation = 0;
  const close = () => { generation++; overlay.classList.add('hidden'); previousFocus?.focus(); };
  const showError = error => {
    errorLabel.textContent = error;
    errorLabel.classList.remove('hidden');
  };
  const baseItems = () => mode.value === 'templates' ? LABEL_PRESETS : artwork.filter(item => mode.value === 'coloring' ? item.source === 'coloring' : item.source !== 'coloring');
  function updateCategories() {
    const old = category.value;
    category.replaceChildren(new Option('Все категории', ''));
    const names = new Set(baseItems().flatMap(item => mode.value === 'coloring' ? item.categories : [item.category]));
    for (const name of [...names].sort((a, b) => a.localeCompare(b, 'ru'))) category.add(new Option(name, name));
    category.value = [...names].includes(old) ? old : '';
  }
  function showPreset(item) {
    overlay.querySelector('#svg-library-results').classList.add('hidden');
    overlay.querySelector('#svg-library-filters').classList.add('hidden');
    editor.classList.remove('hidden');
    editor.replaceChildren();
    const back = document.createElement('button');
    back.type = 'button'; back.textContent = '← К пресетам'; back.className = 'my-2 text-sm text-blue-600';
    back.onclick = () => { editor.classList.add('hidden'); overlay.querySelector('#svg-library-results').classList.remove('hidden'); overlay.querySelector('#svg-library-filters').classList.remove('hidden'); search.focus(); };
    editor.append(back);
    const defaultIcon = SVG_LIBRARY.find(entry => entry.id === item.icon);
    const defaultArtwork = item.presetArtwork || (defaultIcon ? { id: defaultIcon.id, name: 'Исходная картинка', svg: librarySvg(defaultIcon) } : null);
    let selectedArtwork = defaultArtwork;
    const inputs = new Map();
    const preview = document.createElement('div');
    const updatePreview = () => {
      const values = Object.fromEntries([...inputs].map(([key, control]) => [key, control.value]));
      const edited = { ...item, fields: item.fields.map(f => ({ ...f, value: values[f.key] ?? f.value })) };
      preview.innerHTML = presetPreview(edited, selectedArtwork?.svg).replace('width="400" height="240"', 'width="100%" height="150"');
    };
    preview.id = 'svg-preset-preview';
    preview.className = 'mx-auto my-2 max-w-sm'; updatePreview();
    editor.append(preview);
    const heading = document.createElement('h3'); heading.textContent = item.name; heading.className = 'font-semibold mb-3'; editor.append(heading);
    const iconPicker = document.createElement('fieldset'); iconPicker.className = 'mb-4';
    const legend = document.createElement('legend'); legend.textContent = 'Картинка-иконка'; legend.className = 'font-medium text-sm mb-2'; iconPicker.append(legend);
    const iconButtons = [];
    function iconButton(artwork, key, container) {
      const button = document.createElement('button'); button.type = 'button'; button.dataset.presetIcon = key;
      button.className = 'flex flex-col items-center justify-center gap-1 p-2 border rounded-lg text-xs hover:bg-blue-50';
      button.setAttribute('aria-label', artwork.name);
      button.setAttribute('aria-pressed', String(selectedArtwork?.id === artwork.id));
      const image = document.createElement('img'); image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(artwork.svg)}`; image.alt = ''; image.width = 40; image.height = 40;
      const label = document.createElement('span'); label.textContent = artwork.name; label.className = 'text-center'; button.append(image, label);
      button.classList.toggle('bg-blue-100', selectedArtwork?.id === artwork.id);
      button.classList.toggle('border-blue-500', selectedArtwork?.id === artwork.id);
      button.addEventListener('click', () => {
        selectedArtwork = artwork;
        for (const [control, id] of iconButtons) {
          const selected = id === artwork.id;
          control.setAttribute('aria-pressed', String(selected));
          control.classList.toggle('bg-blue-100', selected); control.classList.toggle('border-blue-500', selected);
        }
        updatePreview();
      });
      iconButtons.push([button, artwork.id]); container.append(button);
    }
    if (defaultArtwork && !PRESET_ICON_OPTIONS.some(option => `preset:${option.id}` === defaultArtwork.id)) iconButton(defaultArtwork, 'default', iconPicker);
    for (const group of new Set(PRESET_ICON_OPTIONS.map(option => option.group))) {
      const title = document.createElement('p'); title.textContent = group; title.className = 'text-xs text-gray-500 mt-3 mb-2'; iconPicker.append(title);
      const choices = document.createElement('div'); choices.className = 'grid grid-cols-3 sm:grid-cols-4 gap-2';
      for (const option of PRESET_ICON_OPTIONS.filter(option => option.group === group)) iconButton(presetIconArtwork(option), option.id, choices);
      iconPicker.append(choices);
    }
    editor.append(iconPicker);
    for (const field of item.fields) {
      const label = document.createElement('label'); label.className = 'block mb-2 text-sm'; label.textContent = `${field.label}${field.unit ? `, ${field.unit}` : ''}`;
      const input = document.createElement('input'); input.type = 'text'; input.value = field.value; input.name = field.key; input.dataset.presetField = field.key;
      input.className = 'block w-full border rounded px-3 py-2 mt-1'; label.append(input); editor.append(label); inputs.set(field.key, input);
      input.addEventListener('input', updatePreview);
    }
    const variableLabel = document.createElement('label'); variableLabel.className = 'flex items-center gap-2 my-3 text-sm';
    const variable = document.createElement('input'); variable.type = 'checkbox'; variable.id = 'svg-preset-variable'; variableLabel.append(variable, 'Поля шаблона для серийной печати'); editor.append(variableLabel);
    const help = document.createElement('p'); help.className = 'text-xs text-gray-500 mb-3'; help.textContent = 'Пресет заменит всё содержимое этикетки картинкой, названием и полями. Размер этикетки сохранится. Замену можно отменить через Undo.'; editor.append(help);
    const submit = document.createElement('button'); submit.type = 'submit'; submit.id = 'svg-preset-add'; submit.className = 'w-full px-4 py-3 bg-gray-900 text-white rounded-lg'; submit.textContent = 'Применить пресет'; editor.append(submit);
    editor.onsubmit = async event => {
      event.preventDefault(); if (adding || !onAddPreset) return;
      adding = true; submit.disabled = true;
      try { await onAddPreset({ ...item, presetArtwork: selectedArtwork }, Object.fromEntries([...inputs].map(([key, input]) => [key, input.value])), variable.checked); close(); }
      catch (error) { showError('Не удалось добавить шаблон.'); console.error(error); }
      finally { adding = false; submit.disabled = false; }
    };
    back.focus();
  }
  function render() {
    const term = search.value.trim().toLocaleLowerCase();
    const items = baseItems().filter(item => (!category.value || (mode.value === 'coloring' ? item.categories.includes(category.value) : item.category === category.value))
      && (mode.value !== 'icons' || !source.value || item.source === source.value)
      && term.split(/\s+/).every(word => `${item.name} ${item.keywords || ''} ${item.category}`.toLocaleLowerCase().includes(word)));
    const visible = items.slice(0, limit);
    overlay.querySelector('#svg-library-count').textContent = `${loading ? 'Загрузка каталогов… · ' : ''}${items.length ? `Показано ${visible.length} из ${items.length}` : 'Ничего не найдено. Измените поиск.'}`;
    more.classList.toggle('hidden', visible.length >= items.length);
    grid.replaceChildren();
    for (const item of visible) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.svgId = item.id;
      button.className = 'flex flex-col items-center justify-center gap-2 p-3 border rounded-lg hover:border-blue-500 hover:bg-blue-50 focus:ring-2 focus:ring-blue-400';
      button.setAttribute('aria-label', `Add ${item.name}`);
      button.title = `${item.name} · ${item.author || 'Phomymo'} · ${item.license || 'Original'}`;
      const thumbnail = document.createElement('img');
      thumbnail.className = `object-contain ${mode.value === 'templates' ? 'w-full h-20' : mode.value === 'coloring' ? 'w-full h-24' : 'w-10 h-10'} ${mode.value === 'icons' && color.value === 'white' ? 'bg-gray-500 rounded' : ''}`;
      thumbnail.alt = ''; thumbnail.loading = 'lazy';
      const svg = mode.value === 'templates' ? presetPreview(item) : item.body ? catalogSvg(item, color.value) : item.file ? null : librarySvg(item, color.value);
      thumbnail.src = item.file ? new URL(item.file, import.meta.url).href : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      button.append(thumbnail);
      const label = document.createElement('span');
      label.className = 'text-xs text-center';
      label.textContent = item.name;
      button.append(label);
      button.addEventListener('click', async () => {
        if (mode.value === 'templates') { showPreset(item); return; }
        if (adding) return;
        adding = true;
        const selectedGeneration = generation;
        errorLabel.classList.add('hidden');
        try {
          const svg = await svgForItem(item, color.value, librarySvg);
          if (selectedGeneration !== generation) return;
          await onAdd(item, svg); close();
        }
        catch (error) { errorLabel.textContent = 'Could not add SVG. Please try again.'; errorLabel.classList.remove('hidden'); console.error('SVG library:', error); }
        finally { adding = false; }
      });
      grid.append(button);
    }
  }
  async function load() {
    if (loaded || loading) return;
    loading = true; render();
    try { artwork = [...artwork, ...await loadSvgCatalogs()]; loaded = true; updateCategories(); }
    catch (error) { showError('Не удалось загрузить локальные каталоги. Закройте и откройте библиотеку для повтора.'); console.error(error); }
    finally { loading = false; render(); }
  }
  const open = section => {
    generation++; previousFocus = document.activeElement; editor.classList.add('hidden');
    overlay.querySelector('#svg-library-results').classList.remove('hidden'); overlay.querySelector('#svg-library-filters').classList.remove('hidden');
    if (typeof section === 'string') { mode.value = section; mode.dispatchEvent(new Event('change')); }
    errorLabel.classList.add('hidden'); updateCategories(); render(); overlay.classList.remove('hidden'); search.focus(); load();
  };
  overlay.querySelector('#svg-library-close').addEventListener('click', close);
  overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
  overlay.addEventListener('keydown', event => {
    // Keep editor shortcuts from changing the label while browsing artwork.
    event.stopPropagation();
    if (event.key === 'Escape') { event.preventDefault(); close(); }
    if (event.key === 'Tab') {
      const controls = [...overlay.querySelectorAll('button, input, select, a, summary')].filter(el => !el.disabled && el.getClientRects().length);
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  const filter = () => { limit = 60; render(); overlay.querySelector('#svg-library-results').scrollTop = 0; };
  search.addEventListener('input', filter);
  category.addEventListener('change', filter);
  source.addEventListener('change', filter);
  color.addEventListener('change', filter);
  mode.addEventListener('change', () => {
    search.value = ''; category.value = ''; updateCategories();
    source.classList.toggle('hidden', mode.value !== 'icons'); color.classList.toggle('hidden', mode.value !== 'icons');
    grid.classList.toggle('sm:grid-cols-5', mode.value !== 'templates'); grid.classList.toggle('sm:grid-cols-2', mode.value === 'templates');
    grid.classList.toggle('grid-cols-3', mode.value !== 'templates'); grid.classList.toggle('grid-cols-1', mode.value === 'templates'); filter();
  });
  more.addEventListener('click', () => { limit += 60; render(); });
  for (const [anchorId, id, mobile] of [['add-image', 'add-svg', false], ['mobile-add-image', 'mobile-add-svg', true]]) {
    const anchor = document.getElementById(anchorId);
    if (!anchor) continue;
    const button = document.createElement('button');
    button.id = id;
    button.type = 'button';
    button.className = mobile ? 'mobile-tool-btn' : 'toolbar-btn';
    button.title = 'SVG Library';
    button.setAttribute('aria-haspopup', 'dialog');
    button.innerHTML = `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-width="2" stroke-linejoin="round" d="m12 2 3 6 7 1-5 5 1 8-6-4-6 4 1-8-5-5 7-1Z"/></svg><span${mobile ? '' : ' class="hidden sm:inline"'}>SVG</span>`;
    button.addEventListener('click', () => open('icons'));
    anchor.after(button);
    const presetButton = document.createElement('button');
    presetButton.id = mobile ? 'mobile-add-preset' : 'add-preset';
    presetButton.type = 'button';
    presetButton.className = mobile ? 'mobile-tool-btn' : 'toolbar-btn';
    presetButton.title = 'Пресеты';
    presetButton.setAttribute('aria-haspopup', 'dialog');
    presetButton.innerHTML = `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2" stroke-width="2"/><path d="M3 9h18 M9 9v12" stroke-width="2"/></svg><span${mobile ? '' : ' class="hidden sm:inline"'}>Пресеты</span>`;
    presetButton.addEventListener('click', () => open('templates'));
    button.after(presetButton);
  }
}
