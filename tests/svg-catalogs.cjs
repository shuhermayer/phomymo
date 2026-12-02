// Run with: node --test tests/svg-catalogs.cjs
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL, fileURLToPath } = require('node:url');

const webRoot = path.resolve(__dirname, '../src/web');
const originalFetch = global.fetch;
let catalogs, presets, fields, artwork, presetIcons, presetIconArt;
const moduleUrls = new Map();
async function load(name) {
  if (moduleUrls.has(name)) return import(moduleUrls.get(name));
  const filename = path.join(webRoot, name);
  let source = (await fs.readFile(filename, 'utf8'))
    .replaceAll('import.meta.url', JSON.stringify(pathToFileURL(filename).href));
  for (const match of [...source.matchAll(/from '\.\/([^']+)'/g)]) {
    const dependency = match[1].split('?')[0];
    await load(dependency);
    source = source.replace(`'./${match[1]}'`, `'${moduleUrls.get(dependency)}'`);
  }
  const url = `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
  moduleUrls.set(name, url);
  return import(url);
}
before(async () => {
  global.fetch = async url => {
    const text = await fs.readFile(fileURLToPath(url), 'utf8');
    return { ok: true, json: async () => JSON.parse(text), text: async () => text };
  };
  catalogs = await load('svg-catalogs.js');
  presets = await load('label-presets.js');
  presetIconArt = await load('preset-icon-art.js');
  presetIcons = await load('preset-icons.js');
  fields = await load('templates.js');
  artwork = await catalogs.loadSvgCatalogs();
});
after(() => { global.fetch = originalFetch; });

test('all local catalogs load once with unique ids and source attribution', async () => {
  assert.equal(artwork.length, 6898 + 7447 + 73);
  assert.equal(new Set(artwork.map(item => item.id)).size, artwork.length);
  assert.strictEqual(await catalogs.loadSvgCatalogs(), artwork);
  for (const item of artwork) {
    assert.ok(item.license && item.author && item.sourceUrl, item.id);
  }
});

test('Russian search covers food, mass, children and coloring subjects', () => {
  for (const [id, term] of [['tabler:carrot', 'морковь'], ['mdi:weight', 'масса'], ['tabler:baby-carriage', 'дети'], ['coloring:owl', 'сова']]) {
    const item = artwork.find(item => item.id === id);
    assert.ok(item, id);
    assert.ok(item.keywords.includes(term), `${id}: ${term}`);
  }
});

test('icon wrappers retain attribution and render with the selected color', () => {
  for (const source of ['tabler', 'mdi']) {
    const item = artwork.find(item => item.source === source);
    const svg = catalogs.catalogSvg(item, 'white');
    assert.ok(svg.includes('viewBox="0 0 24 24"'));
    assert.ok(svg.includes(item.license));
    assert.ok(svg.includes('white'));
    assert.ok(!svg.includes('currentColor'));
  }
});

test('every coloring SVG is present locally and has a viewBox', async () => {
  for (const item of artwork.filter(item => item.source === 'coloring')) {
    const svg = await catalogs.svgForItem(item);
    assert.ok(svg.includes('<svg') && svg.includes('viewBox'), item.id);
    assert.ok(item.categories.length, item.id);
  }
});

test('all presets generate matching variable fields and supplied kitchen values', () => {
  assert.equal(presets.LABEL_PRESETS.length, 21);
  for (const item of presets.LABEL_PRESETS) {
    const layout = presets.presetTextLayout(item, {}, true);
    assert.deepEqual(fields.extractFields(layout.texts), item.fields.map(field => field.key));
    assert.ok(layout.texts.every(t => t.x >= 0 && t.y >= 0 && t.x + t.width <= layout.width && t.y + t.height <= layout.height));
  }
  const product = presets.LABEL_PRESETS.find(item => item.id === 'meat-beef');
  const layout = presets.presetTextLayout(product, { Продукт: 'Говядина', Дата: '02.12.2026', Вес: '350' });
  assert.equal(layout.texts[0].text, 'Говядина');
  assert.equal(layout.texts[1].text, 'Упаковано: 02.12.2026');
  assert.equal(layout.texts[2].text, 'Вес: 350 г');
  const preview = presets.presetPreview({ ...product, fields: [{ key: 'name', label: 'name', value: '<script>"&' }] });
  assert.ok(preview.includes('&lt;script&gt;&quot;&amp;'));
  assert.ok(!preview.includes('<script>'));
});

test('kitchen contains only broth and meat presets with identical layout and fields', () => {
  const kitchen = presets.LABEL_PRESETS.filter(item => item.category === 'Кухня');
  assert.equal(kitchen.length, presetIcons.PRESET_ICON_OPTIONS.length);
  assert.deepEqual(kitchen.map(item => item.id), presetIcons.PRESET_ICON_OPTIONS.map(option => option.id));
  const geometry = item => presets.presetTextLayout(item, {}).texts.map(({ text, ...box }) => box);
  for (const item of kitchen) {
    assert.deepEqual(item.fields.map(f => f.key), ['Продукт', 'Дата', 'Вес']);
    assert.equal(item.fields[0].value, item.name);
    assert.equal(item.presetArtwork.id, `preset:${item.id}`);
    assert.deepEqual(item.fields.slice(1), kitchen[0].fields.slice(1));
    assert.deepEqual(geometry(item), geometry(kitchen[0]));
    assert.ok(presets.presetPreview(item).includes(item.presetArtwork.name));
  }
});

test('preset picker provides distinct broth and meat artwork with source credits', () => {
  const options = presetIcons.PRESET_ICON_OPTIONS;
  assert.equal(options.filter(option => option.group === 'Бульоны').length, 4);
  for (const id of ['meat-turkey', 'meat-chicken', 'meat-rabbit', 'meat-beef', 'meat-pork']) {
    assert.ok(options.some(option => option.id === id), id);
  }
  const images = options.map(option => presetIcons.presetIconArtwork(option));
  assert.equal(new Set(images.map(image => image.svg)).size, options.length);
  for (const image of images) {
    assert.ok(image.author && image.license && image.sourceUrl);
    assert.ok(!image.svg.includes('currentColor'));
    assert.ok(image.svg.includes('<metadata>'));
    const preview = presets.presetPreview(presets.LABEL_PRESETS[0], image.svg);
    assert.ok(preview.includes('x="20" y="18"'));
    assert.ok(preview.includes('width="64" height="64"'));
    assert.ok(preview.includes(image.name));
  }
});
