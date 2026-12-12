const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8').replace(/\r\n/g, '\n');
const json = name => JSON.parse(read(name));
const manifest = json('client/manifest.json');
const scripts = [...manifest.engine, ...manifest.render, ...manifest.client];
function catalog() {
  return {room: json('data/room.json'), courses: json('data/courses.json').map(file => json('data/courses/' + file)), vehicles: json('data/vehicles.json'), drivers: json('data/drivers.json'), formats: json('data/formats.json')};
}
function bundledSource(layout=json('client/manifest.json')) {
  const sources = [...layout.engine,...layout.render,...layout.client];
  return '(function tideglideGame(){\n"use strict";\nconst TideData=' + JSON.stringify(catalog()) + ';\n' + sources.map(read).join('\n') + '\n})();';
}
function offlinePage() {
  const layout=json('client/manifest.json');
  const css = layout.styles.map(read).join('\n');
  const title = read('assets/tideglide-title.svg').trim();
  const code = bundledSource(layout).replace('src="assets/tideglide-title.svg"', 'src="data:image/svg+xml;base64,' + Buffer.from(title).toString('base64') + '"');
  return '<!doctype html><html lang="zh-CN" data-tide><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>掠潮 · TIDEGLIDE</title><style>html,body{margin:0;overflow:hidden;background:#122f39}\n' + css + '</style><main id="tideglide"></main><script>' + code.replace(/<\/script/gi,'<\\/script') + '</script></html>';
}
module.exports = {root, read, manifest, scripts, catalog, bundledSource, offlinePage};
