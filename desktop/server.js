'use strict';
/* 本機網頁伺服器：只聽這台電腦、只給水族箱用到的檔案。設定頁視窗和 OBS 的瀏覽器來源都讀這裡 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

// 固定的連接埠：OBS 網址、程式記住的設定、YouTube 金鑰的網站限制都跟著它，改了使用者要全部重設
const PORT = 47810;
const FILES = {
  'index.html': 'text/html', 'tank.html': 'text/html', 'tank.css': 'text/css',
  'tank.js': 'text/javascript', 'fish-core.js': 'text/javascript', 'chat.js': 'text/javascript',
  'youtube.js': 'text/javascript', 'objects.js': 'text/javascript', 'fish-parts.js': 'text/javascript', 'builder.js': 'text/javascript', 'sheet-script.gs': 'text/plain',
};

function handler(root) {
  return (req, res) => {
    const name = req.url.split(/[?#]/)[0].slice(1) || 'index.html';
    if (!Object.hasOwn(FILES, name)) { res.writeHead(404).end(); return; }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    fs.readFile(path.join(root, name), (err, body) => {
      if (err) { res.writeHead(500).end(); return; }
      // 換新版程式後 OBS 要拿到新檔案，不要用快取
      res.writeHead(200, { 'Content-Type': `${FILES[name]}; charset=utf-8`, 'Cache-Control': 'no-store' });
      res.end(body);
    });
  };
}

function listen(root, host, port) {
  return new Promise((ok, fail) => {
    const server = http.createServer(handler(root));
    server.once('error', fail);
    server.listen(port, host, () => ok(server));
  });
}

// localhost 可能先連 IPv6 再連 IPv4，兩個都聽；電腦關掉 IPv6 時只用 IPv4
async function start(root, port = PORT) {
  const v4 = await listen(root, '127.0.0.1', port);
  const v6 = await listen(root, '::1', v4.address().port).catch(() => null);
  return { port: v4.address().port, close: () => { v4.close(); v6 && v6.close(); } };
}

module.exports = { PORT, FILES, start };
