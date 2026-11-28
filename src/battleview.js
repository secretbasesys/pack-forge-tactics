/* 백팩 포지 택틱스 — 전투 화면 */
(function (global) {
  'use strict';
  const PF = global.PF;
  const A = PF.audio;

  let raf = 0, running = false, battle = null, speed = 1, onEndCb = null;
  let paused = false, introTimer = 0, fxOn = true;
  let pSide = null, eSide = null, lastTs = 0, acc = 0, chipMapP = {}, chipMapE = {};
  let ended = false;

  const $ = s => document.querySelector(s);
  const stage = () => $('#bt-stage');

  /* ── VFX 캔버스 ─────────────────────────────────── */
  const fx = { cv: null, ctx: null, w: 0, h: 0, dpr: 1, parts: [], arcs: [], projs: [], rings: [], bolts: [], made: 0 };
  let shakeLv = 1, shakeMag = 0;

  function fxInit() {
    fx.cv = $('#bt-fx');
    if (!fx.cv) return;
    fx.ctx = fx.cv.getContext('2d');
    fxResize();
  }
  function fxResize() {
    if (!fx.cv || !fx.ctx) return;
    const r = stage().getBoundingClientRect();
    fx.dpr = Math.min(2, window.devicePixelRatio || 1);
    fx.w = Math.max(1, r.width); fx.h = Math.max(1, r.height);
    fx.cv.width = Math.round(fx.w * fx.dpr);
    fx.cv.height = Math.round(fx.h * fx.dpr);
    fx.ctx.setTransform(fx.dpr, 0, 0, fx.dpr, 0, 0);
  }
  window.addEventListener('resize', () => { if (running) setTimeout(fxResize, 60); });

  function anchor(isP, fy) {
    const el = isP ? $('#fp') : $('#fe');
    if (!el) return { x: fx.w / 2, y: fx.h / 2 };
    const pr = el.querySelector('.portrait').getBoundingClientRect();
    const sr = stage().getBoundingClientRect();
    return {
      x: pr.left - sr.left + pr.width * 0.5,
      y: pr.top - sr.top + pr.height * (fy == null ? 0.52 : fy)
    };
  }

  function burst(x, y, color, n, spd, up) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (spd || 120) * (0.35 + Math.random() * 0.9);
      fx.parts.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (up || 0),
        life: 0.28 + Math.random() * 0.4, t: 0,
        size: 1.5 + Math.random() * 3.2, color
      });
    }
    fx.made += n;
    if (fx.parts.length > 320) fx.parts.splice(0, fx.parts.length - 320);
  }

  function slash(isP, color) {
    const a = anchor(isP, 0.5);
    fx.arcs.push({
      x: a.x, y: a.y, r: Math.min(fx.w, fx.h) * (0.11 + Math.random() * 0.05),
      rot: isP ? -0.5 + Math.random() * 0.3 : Math.PI - 0.5 + Math.random() * 0.3,
      sweep: 1.5 + Math.random() * 0.5, t: 0, dur: 0.24, color, w: 9
    });
    fx.made++;
  }

  function bolt(x, y, color) {
    const steps = 8, pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      pts.push({
        x: x + (i === 0 || i === steps ? 0 : (Math.random() - 0.5) * 30),
        y: y * t
      });
    }
    fx.bolts.push({ pts, t: 0, dur: 0.26, color: color || '#a9dcff' });
    fx.made++; fx.zaps = (fx.zaps || 0) + 1;
    burst(x, y, color || '#a9dcff', 12, 170, 20);
  }

  function ring(x, y, color, r) {
    fx.rings.push({ x, y, r: r || 14, t: 0, dur: 0.36, color });
    fx.made++;
  }

  function proj(isP, color) {
    const a = anchor(isP, 0.52), b = anchor(!isP, 0.52);
    fx.projs.push({
      isP, x: a.x, y: a.y, tx: b.x, ty: b.y, t: 0, dur: 0.17, color,
      px: a.x, py: a.y
    });
    fx.made++;
  }

  function drawFx(dt) {
    const c = fx.ctx;
    if (!c) return;
    c.clearRect(0, 0, fx.w, fx.h);
    c.globalCompositeOperation = 'lighter';

    for (let i = fx.arcs.length - 1; i >= 0; i--) {
      const a = fx.arcs[i];
      a.t += dt;
      const k = a.t / a.dur;
      if (k >= 1) { fx.arcs.splice(i, 1); continue; }
      const al = Math.sin(Math.min(1, k) * Math.PI);
      c.save();
      c.translate(a.x, a.y); c.rotate(a.rot);
      c.globalAlpha = al * 0.55;
      c.strokeStyle = a.color; c.lineWidth = a.w;
      c.beginPath(); c.arc(0, 0, a.r, -a.sweep / 2, a.sweep / 2); c.stroke();
      c.globalAlpha = al * 0.95;
      c.strokeStyle = '#fff4d6'; c.lineWidth = Math.max(1, a.w * 0.3);
      c.beginPath(); c.arc(0, 0, a.r, -a.sweep / 2, a.sweep / 2); c.stroke();
      c.restore();
    }

    for (let i = fx.projs.length - 1; i >= 0; i--) {
      const p = fx.projs[i];
      p.t += dt;
      const k = Math.min(1, p.t / p.dur);
      if (k >= 1) { fx.projs.splice(i, 1); continue; }
      const e = 1 - Math.pow(1 - k, 2.2);
      const x = p.x + (p.tx - p.x) * e, y = p.y + (p.ty - p.y) * e;
      c.globalAlpha = 0.85;
      c.strokeStyle = p.color; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(p.px, p.py); c.lineTo(x, y); c.stroke();
      c.globalAlpha = 1;
      c.fillStyle = '#fff6de';
      c.beginPath(); c.arc(x, y, 2.6, 0, Math.PI * 2); c.fill();
      p.px = x; p.py = y;
    }

    for (let i = fx.bolts.length - 1; i >= 0; i--) {
      const b = fx.bolts[i];
      b.t += dt;
      const k = b.t / b.dur;
      if (k >= 1) { fx.bolts.splice(i, 1); continue; }
      const al = 1 - k;
      c.globalAlpha = al * 0.5;
      c.strokeStyle = b.color; c.lineWidth = 7; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(b.pts[0].x, b.pts[0].y);
      for (const pt of b.pts) c.lineTo(pt.x, pt.y);
      c.stroke();
      c.globalAlpha = al;
      c.strokeStyle = '#f4fbff'; c.lineWidth = 2.2;
      c.stroke();
    }

    for (let i = fx.rings.length - 1; i >= 0; i--) {
      const r = fx.rings[i];
      r.t += dt;
      const k = r.t / r.dur;
      if (k >= 1) { fx.rings.splice(i, 1); continue; }
      c.globalAlpha = (1 - k) * 0.8;
      c.strokeStyle = r.color; c.lineWidth = 2.4 * (1 - k) + 0.6;
      c.beginPath(); c.arc(r.x, r.y, r.r + k * r.r * 2.6, 0, Math.PI * 2); c.stroke();
    }

    for (let i = fx.parts.length - 1; i >= 0; i--) {
      const p = fx.parts[i];
      p.t += dt;
      if (p.t >= p.life) { fx.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.94; p.vy = p.vy * 0.94 + 40 * dt;
      const k = p.t / p.life;
      c.globalAlpha = (1 - k) * 0.9;
      c.fillStyle = p.color;
      c.beginPath(); c.arc(p.x, p.y, p.size * (1 - k * 0.5), 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }

  function applyShake(dt) {
    const s = stage();
    if (!s) return;
    shakeMag = Math.max(0, shakeMag - dt * 46);
    if (shakeLv > 0 && shakeMag > 0.35) {
      const m = Math.min(9, shakeMag) * (shakeLv === 2 ? 1.45 : 1);
      s.style.transform = `translate(${((Math.random() - 0.5) * m).toFixed(1)}px,${((Math.random() - 0.5) * m * 0.6).toFixed(1)}px)`;
    } else if (s.style.transform) s.style.transform = '';
  }
  function kick(amount) { shakeMag = Math.min(11, shakeMag + amount); }

  function fighterHTML(imgSrc, side) {
    return '';
  }

  function paintSide(el, side) {
    const img = el.querySelector('img');
    if (img && img.getAttribute('src') !== imgSrc(side)) img.src = imgSrc(side);
    el.querySelector('.f-name').textContent = side.name;
    el.querySelector('.hp-text').textContent = Math.max(0, Math.ceil(side.hp)) + ' / ' + Math.round(side.maxHp);
    const pct = Math.max(0, Math.min(100, side.hp / side.maxHp * 100));
    el.querySelector('.hp-fill').style.width = pct + '%';
    el.querySelector('.post-hp').style.width = pct + '%';
    const cdb = el.querySelector('.f-cd i');
    if (cdb) {
      const atk = side.items && side.items.find(i => !i.passive && i.cd > 0 && (!isFinite(i.uses) || i.uses > 0));
      let frac = 0;
      if (atk) frac = Math.max(0, Math.min(1, 1 - atk.timer / atk.cd));
      if (side.stunned > 0) frac = 0;
      cdb.style.width = (frac * 100).toFixed(1) + '%';
      cdb.classList.toggle('ready', frac > 0.97);
    }
    const sub = el.querySelector('.f-sub');
    const bits = [];
    if (side.blockRating > 0) {
      const mit = Math.round(PF.battle.mitigation(side.blockRating, 0) * 100);
      bits.push(`<span class="pip armor">방어 ${mit}%</span>`);
    }
    if (side.statuses.poison > 0) bits.push(`<span class="pip poison">중독 ${side.statuses.poison}</span>`);
    if (side.statuses.burn > 0) bits.push(`<span class="pip burn">화상 ${side.statuses.burn}</span>`);
    if (side.statuses.bleed > 0) bits.push(`<span class="pip bleed">출혈 ${side.statuses.bleed}</span>`);
    if (side.isPlayer && side.mana > 0) bits.push(`<span class="pip mana">마나 ${Math.floor(side.mana)}</span>`);
    if (side.isPlayer && side.comboMax && side.combo > 0) bits.push(`<span class="pip combo">연격 ${side.combo}</span>`);
    if (side.isPlayer && side.dodge > 0.02) bits.push(`<span class="pip dodge">회피 ${Math.round(side.dodge * 100)}%</span>`);
    if (!side.isPlayer && side.chill > 0) bits.push(`<span class="pip chill">냉기 ${Math.round(side.chill * 100)}%</span>`);
    if (side.isPlayer && side.stunned > 0) bits.push(`<span class="pip">기절</span>`);
    sub.innerHTML = bits.join('');
  }

  function rotDirOf(dir, rot) {
    if (!rot) return dir;
    const order = ['N', 'E', 'S', 'W'];
    return order[(order.indexOf(dir) + (rot || 0)) % 4];
  }

  function imgSrc(side) {
    return PF.asset(side.art);
  }

  function buildChips(row, side, map) {
    row.innerHTML = '';
    for (const k in map) delete map[k];
    for (const it of side.items) {
      const d = document.createElement('div');
      d.className = 'bchip' + (it.passive ? ' passive' : '');
      d.innerHTML = `<img src="${PF.asset(it.art)}" alt=""><div class="cd"></div>`;
      d.addEventListener('pointerdown', ev => { ev.stopPropagation(); if (PF.ui && PF.ui.tip) PF.ui.tip(d, it.id, '전투 중 발동 주기와 효과'); });
      d.addEventListener('pointerup', () => { if (PF.ui && PF.ui.hideTip) setTimeout(PF.ui.hideTip, 1400); });
      d.addEventListener('pointerleave', () => { if (PF.ui && PF.ui.hideTip) PF.ui.hideTip(); });
      row.appendChild(d);
      map[it.uid] = d;
    }
  }

  function updateChips(map, side) {
    for (const it of side.items) {
      const el = map[it.uid];
      if (!el) continue;
      const cdEl = el.querySelector('.cd');
      if (it.passive) { cdEl.style.transform = 'scaleY(0)'; el.classList.add('ready'); continue; }
      let frac = 0;
      if (it.uses <= 0) {
        el.classList.add('spent');
        if (it.rechTime > 0) {
          el.classList.remove('spent'); el.classList.add('charging');
          frac = Math.max(0, Math.min(1, (it.rech || 0) / it.rechTime));
        }
      } else {
        el.classList.remove('spent', 'charging');
        if (it.cd > 0) frac = Math.max(0, Math.min(1, it.timer / it.cd));
      }
      if (isFinite(it.maxUses) && it.maxUses > 1 && it.uses > 0) el.dataset.uses = '×' + it.uses; else delete el.dataset.uses;
      cdEl.style.transform = 'scaleY(' + frac + ')';
      if (frac <= 0.02 && it.uses > 0) el.classList.add('ready'); else el.classList.remove('ready');
    }
  }

  function floatText(sideIsPlayer, text, cls) {
    const el = sideIsPlayer ? $('#fp') : $('#fe');
    const rect = el.querySelector('.portrait').getBoundingClientRect();
    const srect = stage().getBoundingClientRect();
    const x = rect.left - srect.left + rect.width * (0.35 + Math.random() * 0.3);
    const y = rect.top - srect.top + rect.height * (0.3 + Math.random() * 0.25);
    const d = document.createElement('div');
    d.className = 'float ' + (cls || '');
    d.textContent = text;
    d.style.left = x + 'px';
    d.style.top = y + 'px';
    stage().appendChild(d);
    setTimeout(() => d.remove(), 1000);
  }

  function shake(sideIsPlayer) {
    const p = (sideIsPlayer ? $('#fp') : $('#fe')).querySelector('.portrait img');
    if (!p) return;
    p.classList.remove('hit');
    void p.offsetWidth;
    p.classList.add('hit');
  }

  let logLines = [];
  function log(html, keep) {
    if (keep) logLines.push(html); else logLines = [html];
    if (logLines.length > 3) logLines = logLines.slice(-3);
    $('#bt-log').innerHTML = logLines.map(l => '<div>' + l + '</div>').join('');
  }

  let lastSwing = '';
  let rawEv = [];
  function handleEvents(events) {
    let last = '';
    for (const ev of events) {
      last = '';
      if (ev.type === 'swing') {
        lastSwing = ev.name || '';
        const isP = ev.side === 'p';
          if (!fxOn) { /* 연출 끔 */ } else if (ev.ranged || ev.magic) proj(isP, ev.magic ? '#9a8cff' : '#ffc46b');
        else slash(isP, '#ffb066');
      } else if (ev.type === 'hit') {
        const isP = ev.side === 'p';
        floatText(isP, '-' + ev.amount, ev.crit ? 'crit' : '');
        const a = anchor(isP, 0.5);
        const col = ev.crit ? '#ffe08a' : ev.kind === 'magic' ? '#a99bff' : '#ff9d5c';
        if (fxOn) burst(a.x, a.y, col, ev.crit ? 30 : 16, ev.crit ? 240 : 165, 30);
        if (ev.crit) { if (fxOn) ring(a.x, a.y, 'rgba(255,220,140,.9)', 22); kick(6); }
        else kick(3.2);
        shake(isP);
        A.play(ev.crit ? 'crit' : 'hit');
        const who = lastSwing && ev.side === 'e' ? lastSwing + ' · ' : '';
        last = ev.crit ? `${who}<b>치명타!</b> ${ev.amount} 피해` : `${who}${ev.amount} 피해`;
      } else if (ev.type === 'heal') {
        floatText(ev.side === 'p', '+' + ev.amount, 'heal');
        const a = anchor(ev.side === 'p', 0.55);
        if (fxOn) burst(a.x, a.y, '#9be07a', 10, 60, 70);
        A.play('heal');
        last = `회복 <b>+${ev.amount}</b>`;
      } else if (ev.type === 'potion') {
        A.play('potion');
      } else if (ev.type === 'burst') {
        // 물약이 터져 마법 피해
        const a = anchor(ev.side === 'p', 0.5);
        if (fxOn) { ring(a.x, a.y, 'rgba(255,196,110,.95)', 20); burst(a.x, a.y, '#ffc46b', 26, 210, 40); }
        kick(5); A.play('arcane');
        floatText(ev.side === 'p', '폭발 ' + ev.amount, 'crit');
        last = `<b>${ev.name || '물약'}</b>이 터졌다 · <b>${ev.amount}</b> 피해`;
      } else if (ev.type === 'arcane') {
        const a = anchor(ev.side === 'p', 0.5);
        if (fxOn) { ring(a.x, a.y, 'rgba(160,140,255,.95)', 26); burst(a.x, a.y, '#b9a4ff', 22, 190, 50); }
        kick(4.5); A.play('arcane');
        last = `<b>비전 폭발</b> · ${ev.amount} 마법 피해`;
      } else if (ev.type === 'barrier') {
        floatText(ev.side === 'p', '방벽 +' + ev.amount, 'block');
        const a = anchor(ev.side === 'p', 0.62);
        if (fxOn) ring(a.x, a.y, 'rgba(140,190,255,.8)', 16);
        last = `마나 방벽 — 방어도 +${ev.amount}`;
      } else if (ev.type === 'recharge') {
        floatText(ev.side === 'p', ev.name + ' 충전', 'block');
        last = `<b>${ev.name}</b> 다시 채워졌다`;
      } else if (ev.type === 'status') {
        floatText(ev.side === 'p', '-' + ev.amount, 'status');
        A.play('status');
        const a = anchor(ev.side === 'p', 0.45);
        if (fxOn) burst(a.x, a.y, '#8fce4f', 7, 55, 34);
        last = `상태이상 <b>${ev.amount}</b> 피해`;
      } else if (ev.type === 'counter') {
        floatText(ev.side === 'p', '반격 ' + ev.amount, 'crit');
        const a = anchor(ev.side === 'p', 0.5);
        if (fxOn) { slash(ev.side === 'p', '#f7d488'); burst(a.x, a.y, '#ffd88a', 10, 120, 20); }
        last = `그림자가 흘리며 <b>${ev.amount}</b> 반격`;
      } else if (ev.type === 'dodge') {
        floatText(ev.side === 'p', '회피', 'block');
        A.play('whoosh');
        const a = anchor(ev.side === 'p', 0.5);
        if (fxOn) ring(a.x, a.y, 'rgba(207,214,221,.7)', 10);
        last = '그림자처럼 흘려보냈다';
      } else if (ev.type === 'dodgeheal') {
        floatText(ev.side === 'p', '+' + ev.amount, 'heal');
        last = `그림자 서약 — 회피하며 <b>${ev.amount}</b> 회복`;
      } else if (ev.type === 'leech') {
        floatText(ev.side === 'p', '+' + ev.amount, 'heal');
        const a = anchor(ev.side === 'p', 0.58);
        if (fxOn) burst(a.x, a.y, '#c2564f', 8, 50, 60);
        last = `흘린 피가 돌아온다 · <b>${ev.amount}</b> 회복`;
      } else if (ev.type === 'stun') {
        floatText(ev.side === 'p', '기절', 'status');
        const a = anchor(ev.side === 'p', 0.35);
        if (fxOn) { ring(a.x, a.y, 'rgba(255,214,120,.85)', 16); burst(a.x, a.y, '#ffe08a', 8, 60, 50); }
        last = '기절! 잠시 멈춘다';
      } else if (ev.type === 'zap') {
        const a = anchor(ev.side === 'p', 0.5);
        if (fxOn) bolt(a.x, a.y);
        A.play('zap');
        kick(2.4);
        last = `<b>번개</b> ${ev.amount} 피해`;
      } else if (ev.type === 'chill') {
        const a = anchor(ev.side === 'p', 0.55);
        if (fxOn && ev.amount % 8 === 0) burst(a.x, a.y, '#9fd7ff', 6, 45, 30);
      } else if (ev.type === 'enrage') {
        floatText(ev.side === 'p', ev.second ? '격노 II' : '격노', 'status');
        const a = anchor(ev.side === 'p', 0.5);
        if (fxOn) { ring(a.x, a.y, 'rgba(224,82,74,.95)', ev.second ? 32 : 24); burst(a.x, a.y, '#e0524a', ev.second ? 32 : 22, ev.second ? 220 : 170, 40); }
        kick(ev.second ? 7 : 5);
        A.play(ev.second ? 'roar' : 'boss');
        last = ev.second ? '<b>두 번째 격노</b> — 보스의 숨이 더 거칠어졌다' : '<b>격노</b> — 공격이 거칠어졌다';
      } else if (ev.type === 'end') {
        ended = true;
      }
    }
    if (last && !battle.over) log(last, true);
  }

  function loop(ts) {
    if (!running) return;
    if (!lastTs) lastTs = ts;
    let dtReal = (ts - lastTs) / 1000;
    lastTs = ts;
    if (dtReal > 0.25) dtReal = 0.25;
    acc += dtReal * speed;
    const step = 1 / 60;
    let guard = 0;
    const events = [];
    battle.onEvent = e => { events.push(e); if (rawEv.length < 900) rawEv.push({ t: battle.t, e }); };
    while (acc >= step && !battle.over && guard < 240) {
      battle.step(step);
      acc -= step;
      guard++;
    }
    if (events.length) handleEvents(events.slice(-14));
    drawFx(dtReal);
    applyShake(dtReal);

    // 화면 갱신
    paintSide($('#fp'), pSide);
    paintSide($('#fe'), eSide);
    updateChips(chipMapP, pSide);
    updateChips(chipMapE, eSide);
    $('#bt-timer').textContent = battle.t.toFixed(1);

    if (battle.over) { finish(); return; }
    raf = requestAnimationFrame(loop);
  }

  const TL_ICON = { crit: '✦', zap: '⚡', status: '☠', heal: '＋', dodge: '↯', potion: '◍', burst: '✹', arcane: '✶' };
  function tlLines() {
    const out = [];
    let swing = { p: '', e: '' };
    for (const { t, e } of rawEv) {
      let txt = '', cls = '', ico = '';
      if (e.type === 'swing') { swing[e.side] = e.name || ''; }
      if (e.type === 'hit') {
        const who = swing[e.side] ? `<span class="tl-n">${swing[e.side]}</span> ` : '';
        if (e.side === 'e') { txt = `${who}적에게 <b>${e.amount}</b> 피해`; cls = 'p'; if (e.crit) { txt = `${who}<b>치명타!</b> ${e.amount} 피해`; ico = TL_ICON.crit; } }
        else { txt = `${who}피격 <b>${e.amount}</b>`; cls = 'e'; }
      } else if (e.type === 'status') {
        txt = e.side === 'e' ? `적 상태이상 ${e.amount} 피해` : `상태이상 ${e.amount} 피해`;
        cls = e.side === 'e' ? 'p' : 'e'; ico = TL_ICON.status;
      } else if (e.type === 'zap') {
        txt = `번개 ${e.amount} 피해`; cls = e.side === 'e' ? 'p' : 'e'; ico = TL_ICON.zap;
      } else if (e.type === 'heal') {
        txt = `회복 <b>+${e.amount}</b>`; cls = e.side === 'p' ? 'p' : 'e'; ico = TL_ICON.heal;
      } else if (e.type === 'leech') {
        txt = `출혈 흡혈 <b>+${e.amount}</b>`; cls = 'p'; ico = TL_ICON.heal;
      } else if (e.type === 'dodgeheal') {
        txt = `회피하며 회복 <b>+${e.amount}</b>`; cls = 'p'; ico = TL_ICON.dodge;
      } else if (e.type === 'dodge') {
        txt = e.side === 'p' ? '공격을 회피했다' : '적이 흘려보냈다'; cls = e.side === 'p' ? 'p' : 'e'; ico = TL_ICON.dodge;
      } else if (e.type === 'counter') {
        txt = `반격 <b>${e.amount}</b>`; cls = 'p'; ico = TL_ICON.crit;
      } else if (e.type === 'potion') {
        txt = `물약 사용`; cls = 'p'; ico = TL_ICON.potion;
      } else if (e.type === 'burst') {
        txt = `물약 폭발 <b>${e.amount}</b>`; cls = 'p'; ico = TL_ICON.burst;
      } else if (e.type === 'arcane') {
        txt = `비전 폭발 <b>${e.amount}</b>`; cls = 'p'; ico = TL_ICON.arcane;
      } else if (e.type === 'barrier') {
        txt = `방어도 +${e.amount}`; cls = 'p'; ico = '▣';
      } else if (e.type === 'recharge') {
        txt = `${e.name} 재충전`; cls = 'p'; ico = TL_ICON.potion;
      } else if (e.type === 'stun') {
        txt = e.side === 'p' ? '기절했다' : '적이 기절했다'; cls = e.side === 'p' ? 'e' : 'p'; ico = '✸';
      } else if (e.type === 'enrage') {
        txt = e.side === 'e' ? (e.second ? '보스가 <b>두 번째 격노</b>' : '적이 격노했다') : (e.second ? '두 번째 격노' : '격노'); cls = 'e'; ico = '▲';
      } else if (e.type === 'end') {
        txt = e.winner === 'p' ? '<b>승리</b>' : '<b>패배</b>'; cls = 'end';
      }
      if (txt) out.push({ t, txt, cls, ico });
    }
    return out;
  }

  function openTimeline() {
    const lines = tlLines();
    const p = pSide;
    const crits = rawEv.filter(x => x.e.type === 'hit' && x.e.crit && x.e.side === 'e').length;
    const dodges = rawEv.filter(x => x.e.type === 'dodge' && x.e.side === 'p').length;
    const dealt = Math.round(p.items.reduce((n, i) => n + (i.dealt || 0), 0) + (p.zapDealt || 0) + (p.arcaneDealt || 0) + (p.burstDealt || 0));
    const rows = lines.map(l => `<div class="tl-row ${l.cls}"><span class="tl-t">${l.t.toFixed(1)}s</span>
        <span class="tl-ico">${l.ico || ''}</span><span class="tl-x">${l.txt}</span></div>`).join('');
    PF.ui.modal(`<h3>전투 기록</h3>
      <div class="tl-sum">
        <span>${battle.winner === 'p' ? '승리' : '패배'} · ${battle.t.toFixed(1)}초</span>
        <span>치명타 <b>${crits}</b></span><span>회피 <b>${dodges}</b></span>
        <span>가한 피해 <b>${dealt}</b></span><span>받은 피해 <b>${Math.round(p.taken)}</b></span>
      </div>
      <div class="tl-box">${rows || '<p class="cx-note">기록이 없습니다.</p>'}</div>
      <div class="btn-row"><button class="btn" data-close>닫기</button></div>`);
  }

  function finish() {
    running = false;
    paused = false;
    cancelAnimationFrame(raf);
    paintSide($('#fp'), pSide);
    paintSide($('#fe'), eSide);
    // 남은 이펙트를 잠깐 더 그린다
    let tailT = 0;
    const tail = () => {
      drawFx(1 / 60); applyShake(1 / 60);
      tailT += 1 / 60;
      if (tailT < 0.55) requestAnimationFrame(tail);
    };
    requestAnimationFrame(tail);
    const win = battle.winner === 'p';
    const res = $('#bt-result');
    const list = pSide.items.filter(i => i.dealt > 0).sort((a, b) => b.dealt - a.dealt).slice(0, 3);
    const tops = list.length ? list : [];
    const maxDeal = Math.max(1, ...tops.map(i => i.dealt), pSide.zapDealt || 0);
    const rows = tops.map(i => `<div class="dmg-row"><img src="${PF.asset(i.art)}" alt="">
        <span class="n">${i.name}</span><span class="bar"><i style="width:${Math.round(i.dealt / maxDeal * 100)}%"></i></span>
        <b class="num">${Math.round(i.dealt)}</b></div>`).join('');
    const zapRow = (pSide.zapDealt || 0) > 0
      ? `<div class="dmg-row"><span class="zap-ico">⚡</span><span class="n">번개</span>
          <span class="bar"><i class="magic" style="width:${Math.round(pSide.zapDealt / maxDeal * 100)}%"></i></span>
          <b class="num">${Math.round(pSide.zapDealt)}</b></div>` : '';
    const arcRow = (pSide.arcaneDealt || 0) > 0
      ? `<div class="dmg-row"><span class="zap-ico">✦</span><span class="n">비전</span>
          <span class="bar"><i class="magic" style="width:${Math.round(pSide.arcaneDealt / maxDeal * 100)}%"></i></span>
          <b class="num">${Math.round(pSide.arcaneDealt)}</b></div>` : '';
    // 발동한 시너지 요약
    const synRows = [];
    try {
      for (const it of pSide.items) {
        const on = pSide.syn.starOn[it.uid] || {};
        for (const dir in on) {
          const d = PF.ITEMS[it.id];
          const st = (d.stars || []).find(x => rotDirOf(x.dir, it.rot) === dir);
          if (st) synRows.push(`${d.name} ★${st.label}`);
        }
      }
    } catch (e) {}
    const synHTML = synRows.length
      ? `<div class="syn-sum"><span class="ss-head">발동한 시너지 ${synRows.length}</span>${synRows.slice(0, 4).map(t => `<span class="ss">${t}</span>`).join('')}${synRows.length > 4 ? `<span class="ss more">+${synRows.length - 4}</span>` : ''}</div>`
      : '';
    res.innerHTML = `
      <h2>${win ? '승리' : '패배'}</h2>
      <p>${win ? (eSide.boss ? '모루가 다시 뜨거워진다' : '적이 쓰러졌다') : '가방이 바닥에 떨어졌다'}</p>
      <div class="stats">
        <div><b class="num">${battle.t.toFixed(1)}초</b>전투 시간</div>
        <div><b class="num">${Math.max(0, Math.round(pSide.hp))}</b>남은 체력</div>
        <div><b class="num">${Math.round(pSide.taken)}</b>받은 피해</div>
      </div>
      ${(rows || zapRow || arcRow) ? `<div class="dmg-box"><div class="dmg-head">피해 기여</div>${rows}${zapRow}${arcRow}</div>` : ''}
      ${synHTML}
      <button class="btn ghost tl-open" id="btn-bt-log">전투 기록 ${tlLines().length}줄</button>
      <button class="btn primary big" id="btn-bt-cont">계속</button>`;
    res.classList.add('show');
    A.play(win ? 'win' : 'lose');
    const tlBtn = $('#btn-bt-log');
    if (tlBtn) tlBtn.onclick = () => openTimeline();
    $('#btn-bt-cont').onclick = () => {
      res.classList.remove('show');
      const cb = onEndCb;
      onEndCb = null;
      if (cb) cb(win, pSide);
    };
  }

  PF.battleView = {
    start(run, enemyDef, act, wave, onEnd) {
      ended = false;
      paused = false;
      rawEv = [];
      logLines = [];
      lastSwing = '';
      const sp = (PF.ui && PF.ui.S && PF.ui.S.meta && PF.ui.S.meta.speed) || 1;
      speed = sp;
      shakeLv = (PF.ui && PF.ui.S && PF.ui.S.meta && PF.ui.S.meta.shake != null) ? PF.ui.S.meta.shake : 1;
      shakeMag = 0;
      if (stage()) stage().style.transform = '';
      document.querySelectorAll('.speed-btn').forEach(b => b.classList.toggle('on', +b.dataset.sp === sp));
      const pov = $('#bt-pause'); if (pov) pov.classList.remove('show');
      pSide = PF.battle.buildPlayer(run);
      pSide.hp = Math.min(pSide.maxHp, run.hp);
      eSide = PF.battle.buildEnemy(enemyDef, act, wave, (run && run.asc) || 0, run);
      battle = new PF.battle.Battle(pSide, eSide);
      onEndCb = onEnd;

      $('#bt-round').innerHTML = `<span>${PF.actOf(act).name.split(' · ')[0]}</span> · ${wave}/4 웨이브`;
      buildChips($('#slots-p'), pSide, chipMapP);
      buildChips($('#slots-e'), eSide, chipMapE);
      paintSide($('#fp'), pSide);
      paintSide($('#fe'), eSide);
      $('#bt-result').classList.remove('show');
      log('전투 시작 — <b>' + eSide.name + '</b>');
      $('#bt-timer').textContent = '0.0';

      running = true; lastTs = 0; acc = 0;
      cancelAnimationFrame(raf);
      fxOn = (PF.ui && PF.ui.S && PF.ui.S.meta && PF.ui.S.meta.fx !== false);
      fxInit();
      fx.parts.length = 0; fx.arcs.length = 0; fx.projs.length = 0; fx.rings.length = 0; fx.bolts.length = 0; fx.made = 0; fx.zaps = 0;
      if (fx.ctx) fx.ctx.clearRect(0, 0, fx.w, fx.h);

      // 보스·정예 등장 연출
      const intro = $('#bt-intro');
      clearTimeout(introTimer);
      if (intro) intro.classList.remove('show');
      const big = enemyDef.boss || enemyDef.elite;
      if (intro && big) {
        intro.innerHTML = `<div class="intro-art"><img src="${PF.asset(enemyDef.art)}" alt=""></div>
          <div class="intro-eyebrow">${enemyDef.boss ? 'BOSS' : 'ELITE'}</div>
          <h2>${enemyDef.name}</h2><p>${enemyDef.desc || ''}</p>
          <button class="btn primary small" id="btn-intro-go">싸운다</button>`;
        intro.classList.add('show');
        running = false;
        const go = () => {
          if (!intro.classList.contains('show')) return;
          intro.classList.remove('show');
          running = true; lastTs = 0; acc = 0;
          raf = requestAnimationFrame(loop);
        };
        intro.onclick = go;
        introTimer = setTimeout(go, enemyDef.boss ? 1700 : 1200);
        return;
      }
      raf = requestAnimationFrame(loop);
    },
    setSpeed(s) { speed = s; },
    pause() {
      if (!running || paused) return false;
      paused = true; running = false;
      cancelAnimationFrame(raf);
      const ov = $('#bt-pause'); if (ov) ov.classList.add('show');
      return true;
    },
    resume() {
      if (!paused) return;
      paused = false; running = true; lastTs = 0;
      const ov = $('#bt-pause'); if (ov) ov.classList.remove('show');
      raf = requestAnimationFrame(loop);
    },
    isPaused() { return paused; },
    setShake(v) { shakeLv = v; if (!v && stage()) stage().style.transform = ''; },
    setFx(v) { fxOn = v !== false; if (!fxOn && fx.ctx) fx.ctx.clearRect(0, 0, fx.w, fx.h); },
    shakeLevel() { return shakeLv; },
    fxCount() { return fx.parts.length + fx.arcs.length + fx.projs.length + fx.rings.length + fx.bolts.length; },
    fxTotal() { return fx.made; },
    zapCount() { return fx.zaps || 0; },
    stop() { running = false; cancelAnimationFrame(raf); },
    playerSide() { return pSide; }
  };
})(window);
