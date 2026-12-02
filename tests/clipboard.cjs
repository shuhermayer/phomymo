const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
let cloneElementsForPaste;
before(async () => {
  const source = await fs.readFile(path.join(__dirname, '../src/web/elements.js'), 'utf8');
  ({ cloneElementsForPaste } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`));
});

test('pasting preserves separate groups with fresh element and group ids', () => {
  const original = [
    { id: 'a', groupId: 'one', x: 1, y: 2, zone: 0, svgLibraryId: 'preset:broth-fish', nested: { value: 1 } },
    { id: 'b', groupId: 'one', x: 3, y: 4, zone: 0 },
    { id: 'c', groupId: 'two', x: 5, y: 6, zone: 0 },
    { id: 'd', groupId: 'two', x: 7, y: 8, zone: 0 },
    { id: 'e', x: 9, y: 10, zone: 0 },
  ];
  const copy = cloneElementsForPaste(original, { offset: 10, zone: 2 });
  assert.equal(new Set(copy.map(e => e.id)).size, original.length);
  assert.ok(copy.every(e => !original.some(source => source.id === e.id)));
  assert.equal(copy[0].groupId, copy[1].groupId);
  assert.equal(copy[2].groupId, copy[3].groupId);
  assert.notEqual(copy[0].groupId, copy[2].groupId);
  assert.ok(!['one', 'two'].includes(copy[0].groupId));
  assert.equal(copy[4].groupId, undefined);
  assert.equal(copy[0].svgLibraryId, original[0].svgLibraryId);
  for (let i = 0; i < original.length; i++) {
    assert.equal(copy[i].x, original[i].x + 10);
    assert.equal(copy[i].y, original[i].y + 10);
    assert.equal(copy[i].zone, 2);
  }
  copy[0].nested.value = 99;
  assert.equal(original[0].nested.value, 1);
  const second = cloneElementsForPaste(original, { offset: 20 });
  assert.notEqual(second[0].groupId, copy[0].groupId);
  assert.ok(second.every(e => !copy.some(first => first.id === e.id)));
  assert.equal(second[0].x, original[0].x + 20);
});
