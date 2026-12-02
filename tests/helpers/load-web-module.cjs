const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '../../src/web');
const urls = new Map();
async function loadWebModule(name) {
  const filename = path.isAbsolute(name) ? name : path.resolve(root, name);
  if (urls.has(filename)) return import(urls.get(filename));
  let source = await fs.readFile(filename, 'utf8');
  for (const match of [...source.matchAll(/from '(\.[^']+)'/g)]) {
    const dependency = path.resolve(path.dirname(filename), match[1].split('?')[0]);
    await loadWebModule(dependency);
    source = source.replace(`'${match[1]}'`, `'${urls.get(dependency)}'`);
  }
  const url = `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
  urls.set(filename, url);
  return import(url);
}
module.exports = { loadWebModule };
