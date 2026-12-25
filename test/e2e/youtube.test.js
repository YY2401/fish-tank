'use strict';
/* YouTube 聊天室：用假的 YouTube API 走完整流程（找頻道 → 等開播 → 讀聊天室 → 結束） */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./helpers');

if (!H.chromePath()) {
  test('e2e（找不到 Chrome，略過；可用 CHROME_PATH 指定）', { skip: true }, () => {});
} else {
  let srv, browser;
  before(async () => { srv = await H.serve(); browser = await H.launch(); });
  after(async () => { await browser.close(); srv.server.close(); });

  const CH = 'UC' + 'x'.repeat(22);
  const fail = (status, reason, extra = {}) => ({ status, body: { error: { code: status, message: reason, errors: [{ reason }], ...extra } } });

  // 假的 YouTube：live 開播沒、queue 等著被讀的訊息、error 下一次讀聊天室回什麼錯
  function fakeYouTube() {
    const yt = { live: true, ended: false, queue: [], error: null, calls: [], key: 'GOOD', n: 0, old: [] };
    yt.say = (name, text, { type = 'textMessageEvent', author = {}, more = {} } = {}) => yt.queue.push({
      id: 'm' + yt.n++,
      snippet: { type, displayMessage: text, textMessageDetails: { messageText: text }, ...more },
      authorDetails: { channelId: 'UC-' + name, displayName: '@' + name, profileImageUrl: 'https://yt3.ggpht.com/' + encodeURIComponent(name), ...author },
    });
    yt.api = (path, q) => {
      yt.calls.push({ path, q });
      if (q.key !== yt.key) return fail(400, 'badRequest', { message: 'API key not valid. Please pass a valid API key.', details: [{ reason: 'API_KEY_INVALID' }] });
      if (path === 'channels') return { items: q.forHandle === '@yy2401' ? [{ id: CH }] : undefined };
      if (path === 'search') return { items: yt.live && q.channelId === CH && q.eventType === 'live' && q.type === 'video' ? [{ id: { videoId: 'dQw4w9WgXcQ' } }] : [] };
      if (path === 'videos') return { items: [{ id: q.id, liveStreamingDetails: yt.live ? { activeLiveChatId: 'CHAT' } : {} }] };
      if (yt.error) return yt.error;
      if (yt.ended) return fail(403, 'liveChatEnded');
      const items = q.pageToken ? yt.queue.splice(0) : yt.old;
      return { pollingIntervalMillis: 1000, nextPageToken: 'p' + yt.calls.length, items };
    };
    return yt;
  }
  async function open(t, yt, query = '&yt=@yy2401&ytkey=GOOD', opts = {}) {
    const page = await H.newPage(browser, { youtube: yt.api, routes: { 'https://yt3.ggpht.com/': {} }, ...opts });
    t.after(() => page.close());
    await page.goto(`${srv.url}/tank.html?event=0&tip=0${query}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.FishTank);
    return page;
  }
  const statusIs = (page, re) => page.waitForFunction((s) => new RegExp(s).test(document.getElementById('status').textContent), { timeout: 5000 }, re.source);
  const fish = (page, login) => page.evaluate((l) => { const f = FishTank.fishes.get(l); return f && { species: f.species, display: f.display, avatar: f.avatar, unlocked: f.unlocked, other: f.other, badges: f.badges, say: f.say }; }, login);
  const until = (page, login, body) => page.waitForFunction((l, b) => { const f = FishTank.fishes.get(l); return f && new Function('f', 'return ' + b)(f); }, { timeout: 5000 }, login, body);

  test('還沒開播會等，開播後自動連上；連上之前的舊訊息不重跑', async (t) => {
    const yt = fakeYouTube();
    yt.live = false;
    yt.say('舊觀眾', '!鯊魚');
    yt.old = yt.queue.splice(0);
    const page = await open(t, yt);
    await statusIs(page, /還沒開播/);
    yt.live = true;
    await statusIs(page, /已連上 YouTube/);
    yt.say('小明', '哈囉大家');
    yt.say('小明', '!河豚');
    await until(page, 'yt:uc-小明', "f.species === 'puffer'");
    const f = await fish(page, 'yt:uc-小明');
    assert.equal(f.display, '小明');
    assert.equal(f.say, '哈囉大家');
    assert.equal(await fish(page, 'yt:uc-舊觀眾'), undefined);
    assert.equal(yt.calls.filter((c) => c.path === 'channels').length, 1, '頻道只查一次');
    assert.deepEqual(page.errors, []);
  });

  test('會員、超級留言解鎖稀有魚；沒解鎖的不能換；大頭貼用 YouTube 的', async (t) => {
    const yt = fakeYouTube();
    const page = await open(t, yt);
    await statusIs(page, /已連上/);
    yt.say('路人', '!鯨魚');
    yt.say('會員', '', { type: 'newSponsorEvent' });
    yt.say('金主', '', { type: 'superChatEvent', more: { superChatDetails: { userComment: '加油 錦鯉' } } });
    yt.say('路人', '!頭像 大頭貼');
    await until(page, 'yt:uc-路人', 'f.avatar');
    assert.notEqual((await fish(page, 'yt:uc-路人')).species, 'whale');
    assert.equal((await fish(page, 'yt:uc-路人')).avatar.url, 'https://yt3.ggpht.com/' + encodeURIComponent('路人'));
    assert.equal((await fish(page, 'yt:uc-會員')).unlocked.length, 1);
    assert.equal((await fish(page, 'yt:uc-金主')).species, 'koi');
    assert.deepEqual(page.errors, []);
  });

  test('Twitch 和 YouTube 同時開：同名不會混在一起，管理員只能核准自己平台的圖', async (t) => {
    const yt = fakeYouTube();
    const page = await open(t, yt, '&channel=yy2401&yt=@yy2401&ytkey=GOOD', { twitch: true, routes: { 'https://yt3.ggpht.com/': {}, 'https://img.example/': {} } });
    await page.waitForFunction(() => window.__twitch.sockets.some((s) => s.sent.some((m) => m.startsWith('JOIN'))));
    const tw = (login, text, tags = '') => page.evaluate((l) => window.__twitch.say(l), `@display-name=${login}${tags} :${login}!${login}@${login}.tmi.twitch.tv PRIVMSG #yy2401 :${text}`);
    await page.waitForFunction(() => /已連上 YouTube/.test(document.getElementById('status').textContent));
    await tw('bob', '!我的魚 https://img.example/tw.png');
    yt.say('bob', '!我的魚 https://img.example/yt.png');
    yt.say('小美', '!抱 @bob');
    await until(page, 'yt:uc-小美', 'f.other');
    assert.equal((await fish(page, 'yt:uc-小美')).other, 'yt:uc-bob', '同名先找同平台的');
    yt.say('觀眾', '!tank ok @bob');
    yt.say('管理員', '!tank ok @bob', { author: { isChatModerator: true } });
    await until(page, 'yt:uc-bob', "f.species === 'u:yt:uc-bob'");
    assert.notEqual((await fish(page, 'bob')).species, 'u:bob', 'Twitch 的還沒核准');
    await tw('mod1', '!tank ok @bob', ';mod=1');
    await until(page, 'bob', "f.species === 'u:bob'");
    assert.deepEqual(page.errors, []);
  });

  test('直播結束後會等下一場；額度用完、金鑰錯誤會說明原因', async (t) => {
    const yt = fakeYouTube();
    const page = await open(t, yt);
    await statusIs(page, /已連上/);
    yt.live = false;
    yt.ended = true;
    await statusIs(page, /結束了|還沒開播/);
    yt.live = true;
    yt.ended = false;
    await statusIs(page, /已連上/);
    yt.error = fail(403, 'quotaExceeded');
    await statusIs(page, /額度用完/);
    const n = yt.calls.length;
    await H.sleep(1000);
    assert.equal(yt.calls.length, n, '額度用完就先停，不要一直試');

    const bad = await open(t, fakeYouTube(), '&yt=@yy2401&ytkey=WRONG');
    await statusIs(bad, /金鑰不對/);
    const none = await open(t, fakeYouTube(), '&yt=@yy2401');
    await statusIs(none, /還缺金鑰/);
    assert.deepEqual([...page.errors, ...bad.errors, ...none.errors], []);
  });

  test('讀取間隔照設定，換頻道會停掉舊的連線', async (t) => {
    const yt = fakeYouTube();
    const page = await open(t, yt, '&yt=v:dQw4w9WgXcQ&ytkey=GOOD&ytsec=30');
    await statusIs(page, /已連上/);
    assert.ok(!yt.calls.some((c) => c.path === 'search'), '指定影片就不用找直播');
    const from = yt.calls.length;
    await H.sleep(1500); // 縮成 1/100：30 秒 → 0.3 秒，大約讀 5 次
    const n = yt.calls.length - from;
    assert.ok(n >= 3 && n <= 6, `讀了 ${n} 次`);
    await page.evaluate(() => FishTank.applyOptions('?channel='));
    await H.sleep(100);
    const stop = yt.calls.length;
    await H.sleep(700);
    assert.equal(yt.calls.length, stop);
  });

  test('設定頁：填頻道才出現金鑰欄位，測試連線、OBS 網址都對，預覽和即時同步不帶金鑰', async (t) => {
    const yt = fakeYouTube();
    yt.live = false;
    const page = await H.newPage(browser, { width: 1280, height: 900, youtube: yt.api });
    t.after(() => page.close());
    await page.goto(`${srv.url}/index.html`, { waitUntil: 'load' });
    const visible = (sel) => page.$eval(sel, (e) => e.offsetParent !== null);
    assert.equal(await visible('#ytBox'), false);
    await page.type('#yt', 'https://www.twitch.tv/yy2401');
    assert.equal(await visible('#ytBad'), true);
    await page.click('#yt', { clickCount: 3 });
    await page.type('#yt', 'https://www.youtube.com/@yy2401');
    assert.equal(await visible('#ytBad'), false);
    await page.type('#ytkey', 'WRONG');
    await page.click('#ytTest');
    await page.waitForFunction(() => /金鑰不對/.test(document.getElementById('ytMsg').textContent));
    await page.click('#ytkey', { clickCount: 3 });
    await page.type('#ytkey', 'GOOD');
    await page.click('#ytTest');
    await page.waitForFunction(() => /金鑰可以用/.test(document.getElementById('ytMsg').textContent));
    await page.select('#ytsec', '15');
    const p = new URL(await page.$eval('#url', (e) => e.value)).searchParams;
    assert.deepEqual([p.get('yt'), p.get('ytkey'), p.get('ytsec'), p.has('channel')], ['@yy2401', 'GOOD', '15', false]);
    await page.waitForFunction(() => document.getElementById('preview').src);
    await H.sleep(500);
    assert.ok(!/yt=|GOOD/.test(await page.$eval('#preview', (e) => e.src)));
    const sent = await page.evaluate(() => new Promise((ok) => { // 即時同步實際送出去的內容
      const s = JSON.parse(localStorage.getItem('fishtank.setup.v1')).state;
      new BroadcastChannel('fishtank:' + s.room).onmessage = (e) => ok(JSON.stringify(e.data));
      const i = document.getElementById('idle'); i.value = 21; i.dispatchEvent(new Event('input'));
    }));
    assert.match(sent, /yt=%40yy2401/);
    assert.ok(!sent.includes('GOOD'), '金鑰不能送出去');
    assert.deepEqual(page.errors, []);
  });
}
