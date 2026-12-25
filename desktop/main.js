'use strict';
/* 直播水族箱的 Windows 應用程式：視窗顯示設定頁，同時開本機伺服器給 OBS 讀水族箱畫面。
   所以直播時程式要開著；關視窗時會問要留在背景還是完全關閉 */
const { app, BrowserWindow, Menu, Tray, dialog, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const server = require('./server');

const TITLE = '直播水族箱';
const ORIGIN = `http://localhost:${server.PORT}`;
const ICON = path.join(__dirname, 'icon.ico');
const packed = path.join(__dirname, 'web');
const WEB = fs.existsSync(packed) ? packed : path.join(__dirname, '..'); // 開發時直接用上一層的網頁檔案

let win = null, tray = null, quitting = false, asking = false;

function show() {
  if (!win) { openWindow(); return; }
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

async function askClose() {
  if (asking) return;
  asking = true;
  const { response } = await dialog.showMessageBox(win, {
    type: 'question',
    title: TITLE,
    message: '要完全關閉水族箱嗎？',
    detail: '正在直播的話請留在背景，OBS 裡的水族箱要靠這個程式才看得到。\n\n留在背景後，點右下角的小魚圖示可以再打開。',
    buttons: ['留在背景', '完全關閉'],
    defaultId: 0,
    cancelId: -1, // 按 X 或 Esc：什麼都不做，視窗留著
    noLink: true,
  });
  asking = false;
  if (response === 0) win.hide();
  if (response === 1) app.quit();
}

function openWindow() {
  win = new BrowserWindow({
    title: TITLE, icon: ICON, width: 1280, height: 860, minWidth: 420, minHeight: 560,
    backgroundColor: '#062338', autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false },
  });
  win.removeMenu();
  // 視窗只顯示水族箱自己的頁面；教學裡的外部連結用平常的瀏覽器開
  win.webContents.on('will-navigate', (e, url) => { if (new URL(url).origin !== ORIGIN) e.preventDefault(); });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('context-menu', (e, p) => { // 右鍵貼上：金鑰、網址都要用貼的
    if (!p.isEditable && !p.selectionText) return;
    Menu.buildFromTemplate([
      { role: 'cut', label: '剪下', enabled: p.editFlags.canCut },
      { role: 'copy', label: '複製', enabled: p.editFlags.canCopy },
      { role: 'paste', label: '貼上', enabled: p.editFlags.canPaste },
      { role: 'selectAll', label: '全選' },
    ]).popup();
  });
  win.on('close', (e) => { if (!quitting) { e.preventDefault(); askClose(); } });
  win.on('closed', () => { win = null; });
  win.loadURL(ORIGIN + '/');
}

if (!app.requestSingleInstanceLock()) app.quit(); // 已經開著：叫出原本的視窗
else {
  app.on('second-instance', show);
  app.on('before-quit', () => { quitting = true; });
  app.on('window-all-closed', () => {}); // 視窗不見了也繼續給 OBS 畫面，只有選「完全關閉」才結束
  app.whenReady().then(async () => {
    app.setAppUserModelId('io.github.yy2401.fish-tank');
    try { await server.start(WEB); } catch (e) {
      dialog.showErrorBox(TITLE, `水族箱打不開：連接埠 ${server.PORT} 被別的程式占用了，請重新開機再試一次。\n\n（${e.message}）`);
      app.quit();
      return;
    }
    openWindow();
    tray = new Tray(ICON);
    tray.setToolTip(TITLE);
    tray.setContextMenu(Menu.buildFromTemplate([{ label: '打開設定頁', click: show }, { label: '完全關閉', click: () => app.quit() }]));
    tray.on('click', show);
  });
}
