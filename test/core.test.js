const test = require('node:test');
const assert = require('node:assert');
const C = require('../fish-core.js');

test('指令解析：中英別名、魚種直打、@對象', () => {
  assert.deepStrictEqual(C.parseCommand('!魚'), { cmd: 'join', arg: '', target: null });
  assert.strictEqual(C.parseCommand('！跳').cmd, 'jump');
  assert.deepStrictEqual(C.parseCommand('!鯊魚'), { cmd: 'skin', arg: 'shark', target: null });
  assert.strictEqual(C.findSpecies(C.parseCommand('!變 河豚').arg), 'puffer');
  assert.strictEqual(C.parseCommand('!抱 @Some_User 你好').target, 'some_user');
  assert.strictEqual(C.parseCommand('哈囉'), null);
  assert.strictEqual(C.parseCommand('!不存在'), null);
});

test('顏色：名稱、#hex、三碼', () => {
  assert.strictEqual(C.findColor('紅色'), '#ff4a4a');
  assert.strictEqual(C.findColor('#66CCFF'), '#66ccff');
  assert.strictEqual(C.findColor('6cf'), '#66ccff');
  assert.strictEqual(C.findColor('彩虹'), 'rainbow');
  assert.strictEqual(C.findColor('不知道'), null);
});

test('冷卻', () => {
  const m = {};
  assert.ok(C.cooldownOk(m, 'a', 'jump', 0));
  assert.ok(!C.cooldownOk(m, 'a', 'jump', 1000));
  assert.ok(C.cooldownOk(m, 'b', 'jump', 1000));
  assert.ok(C.cooldownOk(m, 'a', 'jump', 5000));
});

test('IRC 解析', () => {
  const m = C.parseIrc('@badges=broadcaster/1,subscriber/0;color=#FF0000;display-name=小魚\\s測試;mod=0 :yy2401!yy2401@yy2401.tmi.twitch.tv PRIVMSG #yy2401 :!跳 一下');
  assert.strictEqual(m.command, 'PRIVMSG');
  assert.strictEqual(m.login, 'yy2401');
  assert.strictEqual(m.channel, 'yy2401');
  assert.strictEqual(m.text, '!跳 一下');
  assert.strictEqual(m.tags['display-name'], '小魚 測試');
  assert.deepStrictEqual(C.badgesOf(m.tags), { broadcaster: true, mod: false, vip: false, sub: true });
  assert.strictEqual(C.parseIrc(':a!a@a PRIVMSG #c :\u0001ACTION 揮手\u0001').text, '揮手');
});

test('網址參數', () => {
  const o = C.readOptions('?channel=%23YY2401&auto=0&bg=none&top=0.6&scale=9');
  assert.strictEqual(o.channel, 'yy2401');
  assert.strictEqual(o.auto, false);
  assert.strictEqual(o.bg, 'none');
  assert.strictEqual(o.top, 0.6);
  assert.strictEqual(o.scale, 3);
  assert.ok(o.ignore.includes('nightbot'));
});

test('稀有魚種：挑沒解鎖的、想要的優先、全部有了回傳 null', () => {
  assert.deepStrictEqual(C.RARE_IDS, ['whale', 'narwhal', 'koi']);
  assert.strictEqual(C.pickRare([], 'koi'), 'koi');
  assert.strictEqual(C.pickRare(['koi'], 'koi', () => 0), 'whale');
  assert.strictEqual(C.pickRare(['whale', 'narwhal', 'koi']), null);
  assert.ok(!C.RARE_IDS.includes(C.defaultSpecies('someone')));
  assert.deepStrictEqual(C.parseCommand('!獨角鯨'), { cmd: 'skin', arg: 'narwhal', target: null });
});

test('忠誠點品項對應：解析與還原，不認得的動作丟掉', () => {
  const m = C.parseRewards('abc-1:rare,def-2:shark,bad:nope,:rare');
  assert.deepStrictEqual(m, { 'abc-1': 'rare', 'def-2': 'shark' });
  assert.strictEqual(C.stringifyRewards(m), 'abc-1:rare,def-2:shark');
});

test('訂閱／送訂閱／揪團通知', () => {
  const sub = C.parseIrc('@msg-id=resub;login=fan01;display-name=粉絲 :tmi.twitch.tv USERNOTICE #yy2401 :好久不見');
  assert.deepStrictEqual(C.noticeOf(sub), { kind: 'sub', login: 'fan01', display: '粉絲' });
  const gift = C.parseIrc('@msg-id=subgift;login=boss;msg-param-recipient-user-name=lucky;msg-param-recipient-display-name=Lucky :tmi.twitch.tv USERNOTICE #yy2401');
  assert.deepStrictEqual(C.noticeOf(gift), { kind: 'sub', login: 'lucky', display: 'Lucky' });
  const raid = C.parseIrc('@msg-id=raid;login=friend;msg-param-displayName=Friend;msg-param-login=friend;msg-param-viewerCount=42 :tmi.twitch.tv USERNOTICE #yy2401');
  assert.deepStrictEqual(C.noticeOf(raid), { kind: 'raid', login: 'friend', display: 'Friend', viewers: 42 });
  assert.strictEqual(C.noticeOf(C.parseIrc('@msg-id=announcement :tmi.twitch.tv USERNOTICE #yy2401 :hi')), null);
});

test('新網址參數', () => {
  const o = C.readOptions('?rw=abc:rare&bits=0&subs=0&event=0&deco=castle,nope&store=https://evil.com/x&skey=k');
  assert.deepStrictEqual(o.rewards, { abc: 'rare' });
  assert.strictEqual(o.bits, 0);
  assert.strictEqual(o.subs, false);
  assert.strictEqual(o.event, 0);
  assert.deepStrictEqual(o.deco, ['castle']);
  assert.strictEqual(o.store, ''); // 只接受 Google Apps Script 網址
  const d = C.readOptions('');
  assert.deepStrictEqual(d.deco, ['chest', 'coral', 'bubbler']);
  assert.strictEqual(d.event, 15);
});

test('水族箱範圍：預設全畫面、留白太多時等比例縮小', () => {
  const d = C.readOptions('');
  assert.deepStrictEqual([d.top, d.bottom, d.left, d.right], [0, 0, 0, 0]);
  const o = C.readOptions('?top=0.6&left=0.5&right=0.5');
  assert.strictEqual(o.top, 0.6);
  assert.strictEqual(o.bottom, 0);
  assert.ok(Math.abs(o.left - 0.425) < 1e-9 && Math.abs(o.right - 0.425) < 1e-9);
});

test('背景配色：主題、自訂水色與沙色、可關掉的元素、海草多寡、背景圖片網址', () => {
  const o = C.readOptions('?theme=night&water=%23112233,%23000000&sand=ffeecc&hide=rays,nope,rocks&weed=9&bgimg=https://x.y/a.png');
  assert.strictEqual(o.themeId, 'night');
  assert.deepStrictEqual(o.theme.water, ['#112233', '#09111a', '#000000']);
  assert.strictEqual(o.theme.sand[0], '#ffeecc');
  assert.deepStrictEqual(o.hide, ['rays', 'rocks']);
  assert.strictEqual(o.weed, 3);
  assert.strictEqual(o.bgimg, 'https://x.y/a.png');
  const d = C.readOptions('?theme=nope&water=red,blue&bgimg=javascript:x');
  assert.strictEqual(d.themeId, 'ocean');
  assert.deepStrictEqual(d.theme.water, C.THEMES.ocean.water);
  assert.strictEqual(d.bgimg, '');
  assert.strictEqual(d.weed, 1);
});

test('配件與花紋：中英文都認得，「關」代表拿掉', () => {
  assert.strictEqual(C.findWear('皇冠'), 'crown');
  assert.strictEqual(C.findWear('Glasses'), 'glasses');
  assert.strictEqual(C.findWear('關'), '');
  assert.strictEqual(C.findWear('飛機'), null);
  assert.strictEqual(C.findPattern('點點'), 'spots');
  assert.deepStrictEqual(C.parseCommand('!我的魚 https://a.b/c.png'), { cmd: 'mine', arg: 'https://a.b/c.png', target: null });
  assert.strictEqual(C.parseCommand('!戴 帽子').cmd, 'wear');
});

test('自訂魚種圖片：https 或縮小後的圖片資料，其他（javascript:、非圖片資料）都擋', () => {
  const k = C.parseSkins(['a|https://x.y/a.png', 'b|data:image/webp;base64,UklGRg==', 'c|data:text/html;base64,PGI+', 'd|javascript:alert(1)']);
  assert.deepStrictEqual(k.map((x) => x.name), ['a', 'b']);
});

test('指令可以改叫法、可以關掉；魚種名稱變身不受影響', () => {
  const o = C.readOptions('?c_jump=' + encodeURIComponent('蹦、hop') + '&off=feed,sleep');
  assert.strictEqual(C.parseCommand('!蹦', [], o.aliases).cmd, 'jump');
  assert.strictEqual(C.parseCommand('!hop', [], o.aliases).cmd, 'jump');
  assert.strictEqual(C.parseCommand('!跳', [], o.aliases), null, '改名後舊的叫法不能用');
  assert.strictEqual(C.parseCommand('!餵', [], o.aliases), null, '關掉的指令');
  assert.strictEqual(C.parseCommand('!鯊魚', [], o.aliases).cmd, 'skin');
  assert.strictEqual(C.parseCommand('!tank feed', [], o.aliases).cmd, 'tank', '!tank 不能改也不能關');
  assert.deepStrictEqual(C.splitWords('!蹦, hop、 跳跳'), ['蹦', 'hop', '跳跳']);
});

test('外觀、文字、手感、大事件設定：讀網址、超出範圍會夾住、跟預設一樣就不寫進網址', () => {
  const o = C.readOptions('?nsize=99&ncolor=%23ff0000&font=nope&ev=whirl,bad&glass=0&x_shark=' + encodeURIComponent('來了！') + '&scc=');
  assert.strictEqual(o.ui.nsize, 32);
  assert.strictEqual(o.ui.ncolor, '#ff0000');
  assert.strictEqual(o.ui.font, 'sans');
  assert.deepStrictEqual(o.ui.ev, ['whirl']);
  assert.strictEqual(o.ui.glass, false);
  assert.strictEqual(o.ui.x_shark, '來了！');
  assert.strictEqual(o.ui.scc, '');
  const d = C.readOptions('');
  for (const x of C.SETTINGS) assert.strictEqual(C.writeSetting(x, d.ui[x.k]), null, `${x.k} 預設值不應該寫進網址`);
  assert.strictEqual(C.fillText('{名字} {原因}', { 名字: 'A' }), 'A {原因}');
});

test('即時同步的簽章：對的暗號才收，內容被改或太舊都拒絕', async () => {
  const m = await C.signMessage('k1', { type: 'cfg', q: 'theme=night' });
  assert.ok(await C.verifyMessage('k1', m));
  assert.ok(!(await C.verifyMessage('k2', m)));
  assert.ok(!(await C.verifyMessage('k1', { ...m, q: 'theme=deep' })));
  assert.ok(!(await C.verifyMessage('k1', m, m.ts + 10 * 60 * 1000)));
  assert.ok(C.PRIVATE_PARAMS.includes('key') && C.PRIVATE_PARAMS.includes('skey'), '暗號不能經過中繼伺服器');
});

// ───────── YouTube ─────────
test('YouTube：各種頻道、直播網址都看得懂，看不懂的回傳空字串', () => {
  const id = 'UC' + 'a'.repeat(22);
  const cases = {
    '@yy2401': '@yy2401', yy2401: '@yy2401', 'https://www.youtube.com/@yy2401': '@yy2401', 'youtube.com/@yy2401/live': '@yy2401', 'https://www.youtube.com/@yy2401?si=abc': '@yy2401',
    'https://www.youtube.com/@%E9%AD%9A%E9%AD%9A%E9%A0%BB%E9%81%93': '@魚魚頻道',
    [id]: id, [`https://www.youtube.com/channel/${id}/featured`]: id,
    'https://youtu.be/dQw4w9WgXcQ?si=x': 'v:dQw4w9WgXcQ', 'https://www.youtube.com/watch?app=desktop&v=dQw4w9WgXcQ&t=1': 'v:dQw4w9WgXcQ',
    'https://www.youtube.com/live/dQw4w9WgXcQ?feature=share': 'v:dQw4w9WgXcQ', 'https://studio.youtube.com/video/dQw4w9WgXcQ/livestreaming': 'v:dQw4w9WgXcQ',
    '': '', 'https://www.youtube.com/': '', 'https://www.twitch.tv/yy2401': '', '100%': '',
  };
  for (const [input, want] of Object.entries(cases)) {
    assert.equal(C.parseYouTube(input), want, input);
    assert.equal(C.parseYouTube(want), want, '放進網址再讀出來要一樣：' + want);
  }
});

test('YouTube：訊息換成跟 Twitch 一樣的格式', () => {
  const item = (type, more = {}, author = {}) => ({ id: 'm', snippet: { type, ...more }, authorDetails: { channelId: 'UCabcD', displayName: '@小明.tv', profileImageUrl: 'https://yt3.ggpht.com/a=s88', ...author } });
  const m = C.youTubeMessage(item('textMessageEvent', { textMessageDetails: { messageText: '!鯊魚' } }, { isChatModerator: true }));
  assert.equal(m.login, 'yt:ucabcd');
  assert.equal(m.display, '小明.tv');
  assert.equal(m.text, '!鯊魚');
  assert.equal(m.badges.mod, true);
  assert.equal(m.badges.broadcaster, false);
  assert.equal(m.pfp, 'https://yt3.ggpht.com/a=s88');
  assert.equal(C.youTubeMessage(item('textMessageEvent', {}, { profileImageUrl: 'https://evil.example/yt3.ggpht.com/x' })).pfp, null, '只收 YouTube 的圖');
  const sc = C.youTubeMessage(item('superChatEvent', { superChatDetails: { userComment: '錦鯉' } }));
  assert.deepEqual([sc.notice, sc.kind, sc.text], [true, 'super', '錦鯉']);
  for (const t of ['newSponsorEvent', 'memberMilestoneChatEvent', 'giftMembershipReceivedEvent']) assert.equal(C.youTubeMessage(item(t)).kind, 'sub', t);
  for (const t of ['membershipGiftingEvent', 'tombstone', 'pollEvent']) assert.equal(C.youTubeMessage(item(t)), null, t);
  assert.equal(C.youTubeMessage({ snippet: { type: 'textMessageEvent' } }), null);
});

test('YouTube：錯誤換成看得懂的說明', () => {
  const real = { error: { code: 400, message: 'API key not valid. Please pass a valid API key.', errors: [{ reason: 'badRequest' }], details: [{ reason: 'API_KEY_INVALID' }] } };
  assert.equal(C.youTubeErrorReason(real), 'badKey');
  assert.equal(C.youTubeErrorReason({ error: { errors: [{ reason: 'forbidden' }], details: [{ reason: 'API_KEY_HTTP_REFERRER_BLOCKED' }] } }), 'keyBlocked');
  assert.equal(C.youTubeErrorReason({ error: { errors: [{ reason: 'quotaExceeded' }] } }), 'quotaExceeded');
  assert.equal(C.youTubeErrorReason(null), 'unknown');
  assert.match(C.youTubeStatus('quotaExceeded').text, /額度/);
  assert.match(C.youTubeStatus('奇怪的錯誤').text, /奇怪的錯誤/);
});

test('YouTube：金鑰不經過即時同步；!抱 @中文名字 認得出來', () => {
  assert.ok(C.PRIVATE_PARAMS.includes('ytkey'));
  const o = C.readOptions('?yt=@yy2401&ytkey=K&ytsec=1&supers=0');
  assert.deepEqual([o.yt, o.ytkey, o.ytsec, o.supers], ['@yy2401', 'K', 5, false]);
  assert.equal(C.parseCommand('!抱 @小明.tv').target, '小明.tv');
  assert.equal(C.parseCommand('!抱 @Bob').target, 'bob');
  assert.equal(C.parseCommand('!抱 bob').target, 'bob');
  assert.equal(C.parseCommand('!餵 @小明 吃飯').target, '小明');
});

test('零件：每個零件都有畫法，內建魚種都是用零件組的', () => {
  const P = require('../fish-parts.js');
  for (const [slot, table] of Object.entries({ body: P.BODY, tail: P.TAIL, top: P.TOP, side: P.SIDE, mark: P.MARK, feature: P.FEATURE })) {
    assert.deepStrictEqual(Object.keys(table).sort(), Object.keys(C.PARTS[slot]).sort(), slot);
  }
  assert.deepStrictEqual(Object.keys(C.PARTS.wear), Object.keys(C.WEARS));
  assert.deepStrictEqual(Object.keys(C.RECIPES).sort(), [...C.SPECIES_IDS].sort());
  for (const r of Object.values(C.RECIPES)) for (const v of Object.values(P.extent(r.parts))) assert.ok(v > 0 && v < 1.2);
});

test('零件文字：寫進網址再讀回來一樣；亂填的不會壞掉', () => {
  const text = 'body.box~1.2,tail.shark~1~0~0~1,top.sail~1~0~-0.1,eye.big~1~0~0~0~ff0000,wear.hat~0.5~-0.1,wear.bow~1~0~0~0~rainbow';
  assert.strictEqual(C.stringifyParts(C.parseParts(text)), text);
  for (const r of Object.values(C.RECIPES)) assert.deepStrictEqual(C.parseParts(C.stringifyParts(r.parts)), r.parts);
  const bad = C.parseParts('tail.constructor,__proto__.x,constructor.name,tail.shark~99~-9~x~999~red,tail.koi,mark.spots,mark.spots,mark.stars,mark.hearts,mark.fade');
  assert.deepStrictEqual(bad.map((q) => q.slot + '.' + q.id), ['body.goldfish', 'tail.shark', 'mark.spots', 'mark.stars', 'mark.hearts']);
  assert.deepStrictEqual(bad[1], { slot: 'tail', id: 'shark', s: 3, x: -1, y: 0, r: 180, c: '' });
});

test('組裝的魚種：網址參數 fish，跟上傳的同名就不要，直接打名字能變身', () => {
  const o = C.readOptions('?skin=' + encodeURIComponent('小雞|https://a.example/c.png') + ['火龍|ff0000|1.5|80|body.eel,tail.betta', '小雞|ff0000|1|50|body.box', '壞的', '有 空白|ff0000|1|50|body.box'].map((x) => '&fish=' + encodeURIComponent(x)).join(''));
  assert.deepStrictEqual(o.fishes.map((k) => k.name), ['火龍']);
  assert.strictEqual(C.stringifyFish(o.fishes[0]), '火龍|ff0000|1.5|80|body.eel,tail.betta');
  assert.deepStrictEqual(C.parseCommand('!火龍', o.fishes), { cmd: 'skin', arg: 'b:火龍', target: null });
});

test('換零件指令：部位＋零件或魚種名稱、隨機、還原', () => {
  const part = (t) => C.parsePart(C.parseCommand(t).arg);
  assert.deepStrictEqual(part('!尾巴 鯊魚'), { slot: 'tail', id: 'shark' });
  assert.deepStrictEqual(part('!組裝 眼睛 雙眼'), { slot: 'eye', id: 'twin' });
  assert.deepStrictEqual(part('!特徵 關'), { slot: 'feature', id: '' });
  assert.deepStrictEqual(part('!身體 關'), { slot: 'body', id: null }); // 身體不能拿掉
  assert.deepStrictEqual(part('!尾巴'), { slot: 'tail', id: null });
  assert.deepStrictEqual(part('!組裝 隨機'), { random: true });
  assert.deepStrictEqual(part('!組裝 關'), { reset: true });
  assert.deepStrictEqual(part('!組裝'), {});
  assert.strictEqual(C.parseCommand('!眼睛 開心').cmd, 'face'); // 原本的指令不受影響
  assert.strictEqual(C.buildAliases({}, ['part'])['尾巴'], undefined);
  assert.strictEqual(C.cleanSwap({ tail: 'nope', __proto__x: 'a', body: '' }), null);
  for (let i = 0; i < 50; i++) { const r = C.randomSwap(Math.random, (x) => !x.rare); for (const [s, id] of Object.entries(r)) assert.ok(!id || !C.PARTS[s][id].rare); }
});
