import { PRESET_ICON_OPTIONS, presetIconArtwork } from './preset-icons.js?v=1';

/** Original editable label layouts; artwork is selected from the SVG library. */
const today = () => new Intl.DateTimeFormat('ru-RU').format(new Date());
const field = (key, label, value) => ({ key, label, value });
const preset = (id, name, category, icon, fields) => ({ id, name, category, icon, fields });
export const LABEL_PRESETS = [
  ...PRESET_ICON_OPTIONS.map(option => ({
    ...preset(option.id, option.name, 'Кухня', option.id, [
      field('Продукт', 'Название', option.name),
      field('Дата', 'Упаковано', today()),
      { ...field('Вес', 'Вес', ''), unit: 'г' },
    ]),
    presetArtwork: presetIconArtwork(option),
  })),
  preset('child-name', 'Именная наклейка', 'Дети', 'star', [field('Имя', 'Имя', 'Маша'), field('Группа', 'Группа / класс', 'Ромашки'), field('Телефон', 'Телефон', '+7 ___ ___-__-__')]),
  preset('school', 'Тетрадь или учебник', 'Дети', 'star', [field('Предмет', 'Предмет', 'Математика'), field('Имя', 'Имя', 'Маша Иванова'), field('Класс', 'Класс', '1А')]),
  preset('toys', 'Коробка с игрушками', 'Дети', 'box', [field('Название', 'Название', 'Конструктор'), field('Подпись', 'Подпись', 'Собираем и убираем вместе')]),
  preset('reward', 'Наклейка-награда', 'Дети', 'star', [field('Заголовок', 'Награда', 'Молодец!'), field('Подпись', 'За что', 'Отлично справился!')]),
  preset('birthday', 'День рождения', 'Дети', 'gift', [field('Имя', 'Имя', 'Саша'), field('Возраст', 'Возраст', '5 лет'), field('Подпись', 'Поздравление', 'С днём рождения!')]),
  preset('bookplate', 'Эта книга принадлежит', 'Дети', 'heart', [field('Имя', 'Имя', 'Маша Иванова'), field('Подпись', 'Подпись', 'Эта книга принадлежит')]),
  preset('lunchbox', 'Детский ланчбокс', 'Дети', 'apple', [field('Имя', 'Имя', 'Саша'), field('Блюдо', 'Что внутри', 'Сырники'), field('Масса', 'Масса, г', '150'), field('Дата', 'Дата', today())]),
  preset('learning', 'Карточка для чтения', 'Дети', 'apple', [field('Буква', 'Буква', 'Я'), field('Слово', 'Слово', 'ЯБЛОКО')]),
];

export function presetTextLayout(item, values, variable = false) {
  const width = 400, height = 240;
  const value = f => variable ? `{{${f.key}}}` : (values[f.key] ?? f.value);
  const heading = item.fields[0];
  const rows = item.fields.slice(1);
  const rowHeight = Math.min(42, 150 / Math.max(1, rows.length));
  return {
    width, height, frame: item.category !== 'Кухня',
    texts: [
      { text: value(heading), x: 120, y: 30, width: 280, height: 62, fontSize: 38, fontWeight: 'bold' },
      ...rows.map((f, index) => ({
        text: `${f.label}: ${value(f) || (f.unit ? '___' : '')}${f.unit ? ` ${f.unit}` : ''}`, x: 40, y: 130 + index * rowHeight,
        width: 360, height: rowHeight - 3, fontSize: Math.min(25, rowHeight - 5), fontWeight: 'bold',
      })),
    ],
  };
}

export const xmlEscape = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[ch]);
export function presetPreview(item, iconSvg = null) {
  iconSvg = iconSvg || item.presetArtwork?.svg;
  const layout = presetTextLayout(item, {});
  const picture = iconSvg
    ? iconSvg.replace('<svg ', '<svg x="35" y="20" ').replace(/\bwidth="[^"]*"/, 'width="64"').replace(/\bheight="[^"]*"/, 'height="64"')
    : '<path d="m50 24 9 18 21 3-15 15 4 21-19-10-19 10 4-21-15-15 21-3Z" fill="none" stroke="black" stroke-width="3"/>';
  const frame = layout.frame ? '<rect x="4" y="4" width="392" height="232" rx="8" fill="white" stroke="black" stroke-width="5"/>' : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240" viewBox="0 0 400 240">${frame}${picture}${layout.texts.map(t => `<text x="${t.x}" y="${t.y + t.height * .65}" font-family="Arial,sans-serif" font-size="${Math.min(t.fontSize, t.width / (t.text.length * .62))}" font-weight="${t.fontWeight || 'normal'}" fill="black">${xmlEscape(t.text)}</text>`).join('')}</svg>`;
}
