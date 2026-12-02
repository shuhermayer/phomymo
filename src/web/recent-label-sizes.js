import { STORAGE_KEYS, LABEL } from './constants.js?v=108';

export function recentSizeValue(size) {
  return `recent:${size.width}x${size.height}:${size.round ? 'round' : 'rect'}:${size.continuous ? 'cont' : 'sheet'}:${size.tapeWidth || ''}`;
}

function normalizeSize(value) {
  if (!value || typeof value !== 'object') return null;
  const width = Number(value.width), height = Number(value.height);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0 || width > LABEL.MAX_WIDTH || height > LABEL.MAX_HEIGHT) return null;
  const size = { width, height, round: value.round === true, continuous: value.continuous === true, custom: value.custom === true };
  if (size.round) { size.height = width; size.continuous = false; }
  if (Number.isFinite(value.tapeWidth) && value.tapeWidth > 0) size.tapeWidth = value.tapeWidth;
  return size;
}

export function loadRecentLabelSizes(storage) {
  try {
    const data = JSON.parse((storage || globalThis.localStorage).getItem(STORAGE_KEYS.RECENT_LABEL_SIZES) || '[]');
    if (!Array.isArray(data)) return [];
    const seen = new Set();
    return data.map(normalizeSize).filter(size => {
      if (!size || seen.has(recentSizeValue(size))) return false;
      seen.add(recentSizeValue(size)); return true;
    }).slice(0, 3);
  } catch { return []; }
}

export function rememberLabelSize(size, custom = false, storage) {
  const entry = normalizeSize({ ...size, custom });
  if (!entry) return loadRecentLabelSizes(storage);
  const recent = [entry, ...loadRecentLabelSizes(storage).filter(item => recentSizeValue(item) !== recentSizeValue(entry))].slice(0, 3);
  try { (storage || globalThis.localStorage).setItem(STORAGE_KEYS.RECENT_LABEL_SIZES, JSON.stringify(recent)); } catch { /* Storage is optional. */ }
  return recent;
}

/** Use identical native optgroups on desktop and mobile, without duplicate recents. */
export function groupLabelSizeOptions(select, recent) {
  if (!select) return;
  const current = select.value;
  const options = [...select.querySelectorAll('option')].filter(option => !option.disabled && !option.value.startsWith('recent:'));
  const groups = new Map();
  const group = name => {
    if (!groups.has(name)) { const el = document.createElement('optgroup'); el.label = name; groups.set(name, el); }
    return groups.get(name);
  };
  for (const size of recent) {
    const option = document.createElement('option'); option.value = recentSizeValue(size);
    option.textContent = `${size.width}×${size.height} мм${size.round ? ' · круг' : ''}${size.continuous ? ' · лента' : ''}${size.custom ? ' · свой' : ''}`;
    group('Последние').append(option);
  }
  for (const option of options) {
    const name = ['custom', 'multi-label'].includes(option.value) ? 'Другие размеры'
      : option.value.includes('Round') ? 'Круглые'
      : option.value.includes('cont') ? 'Непрерывная лента' : 'Стандартные размеры';
    group(name).append(option);
  }
  select.replaceChildren(...groups.values());
  if ([...select.options].some(option => option.value === current)) select.value = current;
}
