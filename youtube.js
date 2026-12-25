/* 讀 YouTube 直播聊天室（官方 YouTube Data API v3）：只要 API 金鑰、不用登入，只能讀不能發。
   每讀一次用 5 點額度，每把金鑰的專案每天預設 10,000 點，所以隔幾秒讀一次由設定頁決定 */
(function (root) {
  const API = 'https://youtube.googleapis.com/youtube/v3/';
  const MIN = 60000;

  class YtError extends Error {
    constructor(reason, status) { super(reason); this.reason = reason; this.status = status; }
  }

  async function get(path, params, key, signal) {
    const url = new URL(API + path);
    for (const [k, v] of Object.entries({ ...params, key })) if (v) url.searchParams.set(k, v);
    let r;
    try { r = await fetch(url, { signal }); } catch (e) { throw new YtError(signal && signal.aborted ? 'aborted' : 'network', 0); }
    let body = null;
    try { body = await r.json(); } catch { /* 不是 JSON：當成伺服器錯誤 */ }
    if (r.ok && body) return body;
    throw new YtError(FishCore.youTubeErrorReason(body), r.status);
  }

  // '@帳號' → 頻道 ID；本來就是頻道 ID 就直接用
  async function channelId(source, key, signal) {
    if (!source.startsWith('@')) return source;
    const r = await get('channels', { part: 'id', forHandle: source }, key, signal);
    if (!r.items || !r.items.length) throw new YtError('channelNotFound', 404);
    return r.items[0].id;
  }

  // 正在直播的影片 ID；沒有在直播就是空字串
  async function liveVideo(channel, key, signal) {
    const r = await get('search', { part: 'id', channelId: channel, eventType: 'live', type: 'video', maxResults: '1' }, key, signal);
    const it = (r.items || [])[0];
    return (it && it.id && it.id.videoId) || '';
  }

  // 影片 → 聊天室 ID；還沒開播或沒有聊天室就是空字串
  async function chatId(video, key, signal) {
    const r = await get('videos', { part: 'liveStreamingDetails', id: video }, key, signal);
    if (!r.items || !r.items.length) throw new YtError('videoNotFound', 404);
    const d = r.items[0].liveStreamingDetails;
    return (d && d.activeLiveChatId) || '';
  }

  // source：FishCore.parseYouTube 的結果（'@帳號'、'UC…'、'v:影片ID'）；every：隔幾秒讀一次
  // onMessage 跟 connectChat 同樣的格式；onStatus(狀態, 說明)：'joined' 連上、'wait' 等開播、'error' 要處理的問題
  function connectYouTube({ source, key, every }, onMessage, onStatus) {
    const ctl = new AbortController();
    const { signal } = ctl;
    const seen = new Set();
    let channel = '';
    let lastStatus = '';
    const say = (state) => {
      if (signal.aborted || state === lastStatus) return;
      lastStatus = state;
      onStatus && onStatus(FishCore.youTubeStatus(state).kind, FishCore.youTubeStatus(state).text);
    };
    const sleep = (ms) => new Promise((ok) => {
      const t = setTimeout(ok, ms);
      signal.addEventListener('abort', () => { clearTimeout(t); ok(); }, { once: true });
    });

    // 讀到直播結束才回來；第一次讀到的是開啟之前的舊訊息，不處理（重新整理 OBS 時才不會重跑一遍）
    async function read(chat) {
      let page = '';
      let fails = 0;
      while (!signal.aborted) {
        let wait = every * 1000;
        try {
          const r = await get('liveChat/messages', { part: 'snippet,authorDetails', liveChatId: chat, pageToken: page }, key, signal);
          fails = 0;
          say('joined');
          for (const it of r.items || []) {
            if (seen.has(it.id)) continue;
            seen.add(it.id);
            if (seen.size > 5000) seen.delete(seen.values().next().value);
            const m = page && FishCore.youTubeMessage(it);
            if (m) onMessage(m);
          }
          if (r.offlineAt) return;
          page = r.nextPageToken || page;
          wait = Math.max(wait, r.pollingIntervalMillis || 0);
        } catch (e) {
          if (e.reason === 'liveChatEnded' || e.reason === 'liveChatNotFound') return;
          if (e.reason === 'pageTokenInvalid') page = '';
          else if (e.reason !== 'rateLimitExceeded' && e.reason !== 'network' && e.status < 500) throw e;
          else if (e.reason === 'network') say('network');
          fails++;
          wait = Math.min(MIN, wait * 2 ** Math.min(fails, 4));
        }
        await sleep(wait);
      }
    }

    async function run() {
      let tries = 0; // 找直播：每天最多 100 次，先每分鐘找一次，10 次後改成每 5 分鐘
      while (!signal.aborted) {
        let wait = MIN;
        try {
          const fixed = source.startsWith('v:') ? source.slice(2) : '';
          if (!fixed && !channel) channel = await channelId(source, key, signal);
          const video = fixed || await liveVideo(channel, key, signal);
          const chat = video && await chatId(video, key, signal);
          if (chat) {
            await read(chat);
            say(fixed ? 'endedVideo' : 'ended');
            tries = 0;
          } else {
            say('wait');
            if (!fixed && ++tries >= 10) wait = 5 * MIN;
          }
        } catch (e) {
          if (signal.aborted) return;
          say(e.reason);
          wait = e.reason === 'quotaExceeded' ? 30 * MIN : e.reason === 'network' || e.status >= 500 ? MIN / 2 : 5 * MIN;
        }
        await sleep(wait);
      }
    }

    run();
    return { stop() { ctl.abort(); } };
  }

  // 設定頁的「測試連線」：走一遍找頻道 → 找直播 → 找聊天室，回傳 { ok, text }
  async function checkYouTube(source, key) {
    try {
      const fixed = source.startsWith('v:') ? source.slice(2) : '';
      const video = fixed || await liveVideo(await channelId(source, key), key);
      const chat = video && await chatId(video, key);
      return { ok: true, text: chat ? '連上了，現在正在直播，聊天室讀得到' : '金鑰可以用。現在沒有在直播，開播後水族箱會自動連上' };
    } catch (e) {
      return { ok: false, text: FishCore.youTubeStatus(e.reason).text };
    }
  }

  root.connectYouTube = connectYouTube;
  root.checkYouTube = checkYouTube;
})(self);
