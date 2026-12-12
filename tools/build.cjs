const fs = require('node:fs');
const path = require('node:path');
const {root, manifest, scripts, catalog} = require('../server/assets.cjs');
const target = path.join(root, 'Tideglide.html');
const json = value => JSON.stringify(value).replace(/</g, '\\u003c');
const page = `<!doctype html>
<html lang="zh-CN" data-tide>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>掠潮 · TIDEGLIDE</title>
<style>html,body{margin:0;background:#122f39;overflow:hidden}</style>
${manifest.styles.map(file => '<link rel="stylesheet" href="'+file+'">').join('\n')}
</head>
<body>
<main id="tideglide" aria-label="掠潮"></main>
<script id="local-catalog" type="application/json">${json(catalog())}</script>
<script id="game-files" type="application/json">${json(scripts)}</script>
<script src="client/boot.js"></script>
</body>
</html>
`;
if (process.argv.includes('--check')) {
  if (fs.readFileSync(target, 'utf8').replace(/\r\n/g,'\n') !== page) throw Error('Run node tools/build.cjs to refresh the offline catalog');
  for (const resource of [...scripts, ...manifest.styles]) fs.accessSync(path.join(root, resource));
  const {Script} = require('node:vm');
  for (const file of ['client/boot.js', ...scripts]) new Script(fs.readFileSync(path.join(root, file), 'utf8'), {filename:file});
  new Script(require('../server/assets.cjs').bundledSource(), {filename:'Tideglide-offline.js'});
} else fs.writeFileSync(target, page);
