const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
let recent;
before(async () => {
  const root = path.resolve(__dirname, '../src/web');
  const constants = `data:text/javascript;base64,${Buffer.from(await fs.readFile(path.join(root, 'constants.js'), 'utf8')).toString('base64')}`;
  const source = (await fs.readFile(path.join(root, 'recent-label-sizes.js'), 'utf8')).replace("'./constants.js?v=108'", `'${constants}'`);
  recent = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
});
const storage = () => {
  const data = new Map();
  return { getItem: key => data.get(key) || null, setItem: (key, value) => data.set(key, value) };
};

test('three most recent distinct sizes include custom sizes and survive reloading', () => {
  const saved = storage();
  for (const [width, height] of [[40, 30], [50, 40], [110, 30]]) recent.rememberLabelSize({ width, height }, false, saved);
  recent.rememberLabelSize({ width: 73, height: 35 }, true, saved);
  assert.deepEqual(recent.loadRecentLabelSizes(saved).map(s => [s.width, s.height, s.custom]), [[73, 35, true], [110, 30, false], [50, 40, false]]);
  recent.rememberLabelSize({ width: 110, height: 30 }, false, saved);
  const sizes = recent.loadRecentLabelSizes(saved);
  assert.deepEqual(sizes.map(s => s.width), [110, 73, 50]);
  assert.equal(new Set(sizes.map(recent.recentSizeValue)).size, 3);
});

test('shape and continuous flags distinguish sizes with identical dimensions', () => {
  const saved = storage();
  recent.rememberLabelSize({ width: 40, height: 40 }, true, saved);
  recent.rememberLabelSize({ width: 40, height: 40, round: true }, true, saved);
  recent.rememberLabelSize({ width: 40, height: 40, continuous: true }, true, saved);
  assert.equal(recent.loadRecentLabelSizes(saved).length, 3);
});

test('corrupt or unavailable storage does not break the size selector', () => {
  const corrupt = { getItem: () => '{broken', setItem: () => { throw Error('full'); } };
  assert.deepEqual(recent.loadRecentLabelSizes(corrupt), []);
  assert.equal(recent.rememberLabelSize({ width: 110, height: 30 }, false, corrupt).length, 1);
  const invalid = { getItem: () => JSON.stringify([null, { width: -1, height: 30 }, { width: 500, height: 30 }, { width: 110, height: 30 }]) };
  assert.deepEqual(recent.loadRecentLabelSizes(invalid).map(s => s.width), [110]);
});
