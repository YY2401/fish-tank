/* 設定頁的「組裝魚種」視窗：每個部位挑零件，調顏色、大小、位置，存成新魚種 */
(function (root) {
  const C = root.FishCore, P = root.FishParts;
  const el = (id) => document.getElementById(id);
  const clone = (k) => ({ ...k, parts: k.parts.map((q) => ({ ...q })) });
  const fromSpecies = (id) => ({ name: '', color: C.RECIPES[id].color, scale: C.SPECIES[id].scale, speed: C.SPECIES[id].speed, parts: C.RECIPES[id].parts.map((q) => ({ ...q })) });

  const HEAD_ONLY = ['eye', 'feature', 'wear']; // 這些部位的縮圖拍近一點

  // 把一隻魚畫滿一個畫布（清單縮圖、零件按鈕、大預覽共用）；face：只拍頭部，小零件才看得清楚。回傳身長，拖曳時換算用
  function paint(canvas, fish, t = 0, face = false) {
    const dpr = Math.min(root.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || +canvas.dataset.w, h = canvas.clientHeight || +canvas.dataset.h;
    if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
    if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const e = P.extent(fish.parts);
    const L = face ? w * 1.35 : Math.min((w * 0.9) / (e.left + e.right), (h * 0.86) / (e.up + e.down));
    const top = face && P.extent([fish.parts.find((q) => q.slot === 'body')]).up;
    const x = face ? w / 2 - 0.24 * L : w / 2 + ((e.left - e.right) / 2) * L;
    const y = face ? h * 0.42 + top * 0.5 * L : h / 2 + ((e.up - e.down) / 2) * L;
    g.save();
    g.translate(x, y);
    P.drawFish(g, { parts: fish.parts, own: fish.color, L, sw: Math.sin(t * 5) * L * 0.09, t, now: t * 1000, S: L / 60, hue: 137, puff: 0, state: 'swim' });
    g.restore();
    return L;
  }

  // field(host, { value, onChange, empty }) 是設定頁的色碼元件；check(名字, 正在改的那隻) 回傳錯誤訊息或 ''
  function setup({ field, check, save }) {
    const dlg = el('builder'), stage = el('bStage'), msg = el('bMsg');
    let fish = null, editing = null, slot = 'body', active = null, saved = '', raf = 0, stageL = 1;
    const say = (text, cls = '') => { msg.className = 'msg ' + cls; msg.textContent = text; };
    const dirty = () => JSON.stringify(fish) !== saved;
    const inSlot = (s) => fish.parts.filter((q) => q.slot === s);

    const base = field(el('bColor'), { value: '', onChange: (v) => { fish.color = v; renderGrid(); } });
    const partColor = field(el('bPartColor'), { value: '', empty: '自動', onChange: (v) => { if (active) active.c = v; renderGrid(); } });

    for (const [id, x] of Object.entries(C.PART_SLOTS)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.slot = id;
      b.textContent = x.name;
      b.addEventListener('click', () => { slot = id; active = inSlot(id)[0] || null; say(''); renderGrid(); renderTune(); });
      el('bSlots').append(b);
    }
    for (const id of C.SPECIES_IDS) el('bFrom').append(new Option(C.SPECIES[id].name, id));

    // 選一個零件：身體一定要有；只能一個的部位直接換掉；特徵、花紋、配件最多三個，再按一次拿掉
    function choose(id) {
      const { max, name } = C.PART_SLOTS[slot];
      const list = inSlot(slot), has = list.find((q) => q.id === id);
      const drop = (qs) => { fish.parts = fish.parts.filter((q) => !qs.includes(q)); };
      say('');
      if (!id) { drop(list); active = null; }
      else if (max === 1) {
        if (!has) {
          active = { ...C.newPart(slot, id), c: list[0] ? list[0].c : '' }; // 換零件時留著選過的顏色
          drop(list);
          fish.parts.push(active);
        }
      } else if (has) { drop([has]); active = inSlot(slot).at(-1) || null; }
      else if (list.length >= max) { say(`${name}最多選 ${max} 個，先按一下已選的拿掉`, 'bad'); return; }
      else { active = C.newPart(slot, id); fish.parts.push(active); }
      renderGrid();
      renderTune();
    }

    function renderGrid() {
      for (const b of el('bSlots').children) b.setAttribute('aria-pressed', b.dataset.slot === slot);
      const grid = el('bGrid'), cur = inSlot(slot);
      const ids = [...(slot === 'body' ? [] : ['']), ...Object.keys(C.PARTS[slot])];
      if (grid.dataset.slot !== slot) {
        grid.dataset.slot = slot;
        grid.innerHTML = '';
        for (const id of ids) {
          const b = document.createElement('button');
          b.type = 'button';
          b.dataset.part = id;
          b.innerHTML = id ? '<canvas data-w="92" data-h="62"></canvas><span></span>' : '<i>✕</i><span></span>';
          b.querySelector('span').textContent = id ? C.PARTS[slot][id].name : '不要';
          b.addEventListener('click', () => choose(id));
          grid.append(b);
        }
      }
      const rest = fish.parts.filter((q) => q.slot !== slot);
      for (const b of grid.children) {
        const id = b.dataset.part;
        b.setAttribute('aria-pressed', id ? cur.some((q) => q.id === id) : !cur.length);
        // 縮圖：目前這隻魚換上那個零件的樣子
        if (id) paint(b.querySelector('canvas'), { ...fish, parts: [...rest, cur.find((q) => q.id === id) || C.newPart(slot, id)] }, 0, HEAD_ONLY.includes(slot) && id !== 'lure');
      }
    }

    const TUNE = [['s', 'bS', (v) => Math.round(v * 100) + '%'], ['x', 'bX', (v) => Math.round(v * 100)], ['y', 'bY', (v) => Math.round(v * 100)], ['r', 'bR', (v) => v + '°']];
    function renderTune() {
      const list = inSlot(slot), body = slot === 'body';
      el('bTune').hidden = !active;
      el('bPick').innerHTML = '';
      if (!active) return;
      for (const q of list) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = C.PARTS[slot][q.id].name;
        b.setAttribute('aria-pressed', q === active);
        b.addEventListener('click', () => { active = q; renderTune(); });
        el('bPick').append(b);
      }
      for (const [k, id, fmt] of TUNE) { el(id).value = active[k]; el(id + 'V').textContent = fmt(active[k]); }
      el('bSName').textContent = body ? '胖瘦' : '大小';
      for (const id of ['bXRow', 'bYRow', 'bRRow', 'bPartColorRow']) el(id).hidden = body; // 身體：只調胖瘦，顏色用底色
      partColor.set(active.c);
    }
    for (const [k, id] of TUNE) el(id).addEventListener('input', () => { active[k] = +el(id).value; renderTune(); renderGrid(); });
    el('bReset').addEventListener('click', () => { Object.assign(active, C.newPart(active.slot, active.id)); renderTune(); renderGrid(); });

    function renderInfo() {
      el('bName').value = fish.name;
      base.set(fish.color);
      el('bScale').value = fish.scale;
      el('bScaleV').textContent = fish.scale + ' 倍';
      el('bSpeed').value = fish.speed;
      el('bSpeedV').textContent = fish.speed < 40 ? '慢' : fish.speed < 70 ? '普通' : '快';
    }
    el('bName').addEventListener('input', () => { fish.name = el('bName').value; say(''); });
    for (const [k, id] of [['scale', 'bScale'], ['speed', 'bSpeed']]) el(id).addEventListener('input', () => { fish[k] = +el(id).value; renderInfo(); });
    function load(k) { // 換成另一隻的零件，名字留著
      fish = { ...clone(k), name: fish ? fish.name : k.name };
      active = inSlot(slot)[0] || null;
      renderInfo(); renderGrid(); renderTune();
    }
    el('bFrom').addEventListener('change', () => { if (el('bFrom').value) load(fromSpecies(el('bFrom').value)); el('bFrom').value = ''; });
    el('bRandom').addEventListener('click', () => {
      const pick = (o) => { const ids = Object.keys(o); return ids[Math.floor(Math.random() * ids.length)]; };
      const swap = C.randomSwap(Math.random, () => true);
      if (Math.random() < 0.6) swap.mark = pick(C.PARTS.mark);
      load({ ...fish, color: P.hslHex(Math.random() * 360, 75, 62), parts: C.swapParts({ parts: [] }, swap).parts });
    });

    // 在大預覽上拖曳正在調的零件
    let drag = null;
    stage.addEventListener('pointerdown', (e) => {
      if (!active || slot === 'body') return;
      drag = { x: e.clientX, y: e.clientY, px: active.x, py: active.y };
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const lim = (v) => Math.max(-1, Math.min(1, +v.toFixed(3)));
      active.x = lim(drag.px + (e.clientX - drag.x) / stageL);
      active.y = lim(drag.py + (e.clientY - drag.y) / stageL);
      renderTune();
    });
    const drop = () => { if (drag) { drag = null; renderGrid(); } };
    stage.addEventListener('pointerup', drop);
    stage.addEventListener('pointercancel', drop);

    function loop(ts) {
      if (!dlg.open) return;
      if (!drag) stageL = paint(stage, fish, ts / 1000);
      else { // 拖曳時縮放固定，零件才會跟著手
        const keep = stageL;
        paint(stage, fish, ts / 1000);
        stageL = keep;
      }
      raf = requestAnimationFrame(loop);
    }
    function open(k = null) {
      editing = k;
      fish = null;
      slot = 'body';
      load(k || fromSpecies('goldfish'));
      saved = JSON.stringify(fish);
      el('bTitle').textContent = k ? `修改「${k.name}」` : '組一隻新魚';
      el('bAsk').hidden = true;
      el('bFoot').hidden = false;
      say('');
      dlg.showModal();
      renderGrid();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    }
    // 關掉前：改過還沒存就先問
    const leave = () => { if (!dirty()) { dlg.close(); return; } el('bAsk').hidden = false; el('bFoot').hidden = true; el('bStay').focus(); };
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); leave(); });
    el('bCancel').addEventListener('click', leave);
    el('bStay').addEventListener('click', () => { el('bAsk').hidden = true; el('bFoot').hidden = false; });
    el('bDrop').addEventListener('click', () => dlg.close());
    el('bSave').addEventListener('click', () => {
      const name = fish.name.trim().replace(/^[!！]/, '');
      const err = check(name, editing);
      if (err) { say(err, 'bad'); el('bName').focus(); return; }
      // 存進網址再讀回來的樣子，跟直播畫面看到的一樣
      const { id, ...clean } = C.parseFishes([C.stringifyFish({ ...fish, name })])[0];
      save(clean, editing);
      dlg.close();
    });
    return { open };
  }

  root.FishBuilder = { setup, paint };
})(self);
