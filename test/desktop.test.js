'use strict';
/* Windows 應用程式的本機伺服器：網頁用到的檔案都有、其他檔案都不給 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const S = require('../desktop/server.js');

const ROOT = path.join(__dirname, '..');
const get = (port, url, method = 'GET') => new Promise((ok, fail) => {
  http.request({ host: '127.0.0.1', port, path: url, method }, (r) => { r.resume(); r.on('end', () => ok(r)); }).on('error', fail).end();
});

test('網頁用到的檔案，伺服器和安裝檔都有放', () => {
  const packed = require('../desktop/package.json').build.files.find((f) => f.to === 'web').filter;
  assert.deepEqual([...packed].sort(), Object.keys(S.FILES).sort());
  for (const page of ['index.html', 'tank.html']) {
    const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
    const used = [...html.matchAll(/<(?:script|link)[^>]*(?:src|href)="([^":]+)"/g)].map((m) => m[1]);
    assert.ok(used.length > 3);
    for (const f of used) assert.ok(S.FILES[f], `${page} 用到 ${f}`);
  }
  assert.ok(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').includes(`location.port !== '${S.PORT}'`), '設定頁認得應用程式的連接埠');
});

test('只給清單裡的檔案，不快取', async (t) => {
  const s = await S.start(ROOT, 0);
  t.after(() => s.close());
  const ok = await get(s.port, '/tank.html?yt=@a&ytkey=k');
  assert.equal(ok.statusCode, 200);
  assert.equal(ok.headers['cache-control'], 'no-store');
  assert.equal((await get(s.port, '/')).headers['content-type'], 'text/html; charset=utf-8');
  for (const bad of ['/package.json', '/desktop/main.js', '/../package.json', '/..%5cpackage.json', '/constructor', '/__proto__']) assert.equal((await get(s.port, bad)).statusCode, 404, bad);
  assert.equal((await get(s.port, '/index.html', 'POST')).statusCode, 405);
});
