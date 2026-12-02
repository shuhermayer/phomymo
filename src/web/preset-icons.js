import { PRESET_ICON_ART } from './preset-icon-art.js?v=1';

export const PRESET_ICON_OPTIONS = [
  { id: 'broth-fish', name: 'Рыбный бульон', group: 'Бульоны', ingredient: 'tabler:fish' },
  { id: 'broth-beef', name: 'Говяжий бульон', group: 'Бульоны', ingredient: 'mdi:cow' },
  { id: 'broth-chicken', name: 'Куриный бульон', group: 'Бульоны', ingredient: 'mdi:food-drumstick-outline' },
  { id: 'broth-vegetable', name: 'Овощной бульон', group: 'Бульоны', ingredient: 'tabler:carrot' },
  { id: 'meat-turkey', name: 'Индейка', group: 'Мясо и птица', ingredient: 'mdi:turkey' },
  { id: 'meat-chicken', name: 'Курица', group: 'Мясо и птица', ingredient: 'mdi:food-drumstick-outline' },
  { id: 'meat-rabbit', name: 'Кролик', group: 'Мясо и птица', ingredient: 'mdi:rabbit' },
  { id: 'meat-beef', name: 'Говядина', group: 'Мясо и птица', ingredient: 'mdi:cow' },
  { id: 'meat-pork', name: 'Свинина', group: 'Мясо и птица', ingredient: 'mdi:pig-variant-outline' },
  { id: 'meat-lamb', name: 'Баранина', group: 'Мясо и птица', ingredient: 'mdi:sheep' },
  { id: 'meat-duck', name: 'Утка', group: 'Мясо и птица', ingredient: 'mdi:duck' },
  { id: 'meat-venison', name: 'Оленина', group: 'Мясо и птица', ingredient: 'tabler:deer' },
  { id: 'meat-other', name: 'Мясо / фарш', group: 'Мясо и птица', ingredient: 'tabler:meat' },
];

const escapeXml = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[ch]);

export function presetIconArtwork(option) {
  const ingredient = PRESET_ICON_ART[option.ingredient];
  const broth = option.group === 'Бульоны';
  const sources = broth ? [PRESET_ICON_ART['tabler:soup'], ingredient] : [ingredient];
  const unique = key => [...new Set(sources.map(source => source[key]))].join('; ');
  const artwork = {
    id: `preset:${option.id}`, name: option.name,
    author: unique('author'), license: unique('license'), sourceUrl: unique('sourceUrl'),
  };
  const body = broth
    ? `<g transform="translate(0 6) scale(.8)">${sources[0].body}</g><circle cx="18" cy="6" r="6" fill="white"/><g transform="translate(12 0) scale(.5)">${ingredient.body}</g>`
    : ingredient.body;
  artwork.svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 24 24" color="black"><metadata>${escapeXml(`${artwork.name}; ${artwork.author}; ${artwork.license}; ${artwork.sourceUrl}; adapted for preset artwork`)}</metadata>${body.replaceAll('currentColor', 'black')}</svg>`;
  return artwork;
}
