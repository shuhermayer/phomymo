const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const webRoot = path.resolve(__dirname, '../src/web');
const urls = new Map();
async function load(filename) {
  if (urls.has(filename)) return import(urls.get(filename));
  let source = await fs.readFile(filename, 'utf8');
  for (const match of [...source.matchAll(/from '(\.[^']+)'/g)]) {
    const dependency = path.resolve(path.dirname(filename), match[1].split('?')[0]);
    await load(dependency);
    source = source.replace(`'${match[1]}'`, `'${urls.get(dependency)}'`);
  }
  const url = `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
  urls.set(filename, url); return import(url);
}
let renderer;
before(async () => {
  const { CanvasRenderer } = await load(path.join(webRoot, 'canvas.js'));
  renderer = Object.create(CanvasRenderer.prototype);
});

test('wide source rows never overwrite neighboring rows in either packing mode', () => {
  const pixels = new Uint8ClampedArray(24 * 3 * 4).fill(255);
  // Only rightmost byte of middle row is black. It lies outside a 16-dot head.
  for (let x = 16; x < 24; x++) pixels.fill(0, (24 + x) * 4, (24 + x) * 4 + 3);
  for (const alignment of ['left', 'center', 'right']) {
    for (const mode of ['_pixelsToRasterThreshold', '_pixelsToRasterDithered']) {
      const data = renderer[mode](pixels, 24, 3, 2, alignment);
      assert.deepEqual([...data.slice(0, 2)], [0, 0], `${mode}: previous row`);
      assert.deepEqual([...data.slice(4, 6)], [0, 0], `${mode}: next row`);
    }
  }
});

test('110mm layout rejects a 53mm profile before rendering', () => {
  renderer.labelWidth = 110 * 8; renderer.labelHeight = 30 * 8;
  assert.throws(() => renderer.getRasterData([], 75, 300), /Print Settings/);
});

test('native 300 DPI rendering fits paper margins into a 110mm profile', () => {
  renderer.labelWidth = 110 * 8; renderer.labelHeight = 30 * 8;
  let scale;
  const render = renderer._renderToPixels;
  renderer._renderToPixels = (elements, factor) => {
    scale = factor;
    const width = Math.round(renderer.labelWidth * factor), height = Math.round(renderer.labelHeight * factor);
    assert.ok(width <= 154 * 8);
    return { pixels: new Uint8ClampedArray(width * height * 4).fill(255), width, height };
  };
  try {
    const data = renderer.getRasterData([], 154, 300, 'threshold');
    assert.ok(scale > 1);
    assert.equal(data.data.length, 154 * data.heightLines);
    assert.ok(data.data.every(byte => byte === 0));
  } finally { renderer._renderToPixels = render; }
});
