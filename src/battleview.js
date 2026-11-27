/* 백팩 포지 택틱스 — 전투 화면 */
(function (global) {
  'use strict';
  const PF = global.PF;
  const A = PF.audio;

  let raf = 0, running = false, battle = null, speed = 1, onEndCb = null;
  let pSide = null, eSide = null, lastTs = 0, acc = 0, chipMapP = {}, chipMapE = {};
  let ended = false;

  const $ = s => document.querySelector(s);
  const stage = () => $('#bt-stage');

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
    if (side.isPlayer && side.stunned > 0) bits.push(`<span class="pip">기절</span>`);
    sub.innerHTML = bits.join('');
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
      if (it.uses <= 0) { frac = 1; el.classList.add('spent'); }
      else if (it.cd > 0) frac = Math.max(0, Math.min(1, it.timer / it.cd));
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

  function handleEvents(events) {
    let last = '';
    for (const ev of events) {
      if (ev.type === 'hit') {
        const isP = ev.side === 'p';
        floatText(isP, '-' + ev.amount, ev.crit ? 'crit' : '');
        shake(isP);
        A.play(ev.crit ? 'crit' : 'hit');
        last = ev.crit ? `<b>치명타!</b> ${ev.amount} 피해` : `${ev.amount} 피해`;
      } else if (ev.type === 'heal') {
        floatText(ev.side === 'p', '+' + ev.amount, 'heal');
        A.play('heal');
        last = `회복 <b>+${ev.amount}</b>`;
      } else if (ev.type === 'status') {
        floatText(ev.side === 'p', '-' + ev.amount, 'status');
        last = `상태이상 <b>${ev.amount}</b> 피해`;
      } else if (ev.type === 'dodge') {
        floatText(ev.side === 'p', '회피', 'block');
        last = '그림자처럼 흘려보냈다';
      } else if (ev.type === 'stun') {
        floatText(ev.side === 'p', '기절', 'status');
        last = '기절! 잠시 멈춘다';
      } else if (ev.type === 'enrage') {
        floatText(ev.side === 'p', '격노', 'status');
        last = '<b>격노</b> — 공격이 거칠어졌다';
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
    battle.onEvent = e => events.push(e);
    while (acc >= step && !battle.over && guard < 240) {
      battle.step(step);
      acc -= step;
      guard++;
    }
    if (events.length) handleEvents(events.slice(-14));

    // 화면 갱신
    paintSide($('#fp'), pSide);
    paintSide($('#fe'), eSide);
    updateChips(chipMapP, pSide);
    updateChips(chipMapE, eSide);
    $('#bt-timer').textContent = battle.t.toFixed(1);

    if (battle.over) { finish(); return; }
    raf = requestAnimationFrame(loop);
  }

  function finish() {
    running = false;
    cancelAnimationFrame(raf);
    paintSide($('#fp'), pSide);
    paintSide($('#fe'), eSide);
    const win = battle.winner === 'p';
    const res = $('#bt-result');
    res.innerHTML = `
      <h2>${win ? '승리' : '패배'}</h2>
      <p>${win ? (eSide.boss ? '모루가 다시 뜨거워진다' : '적이 쓰러졌다') : '가방이 바닥에 떨어졌다'}</p>
      <div class="stats">
        <div><b class="num">${battle.t.toFixed(1)}초</b>전투 시간</div>
        <div><b class="num">${Math.max(0, Math.round(pSide.hp))}</b>남은 체력</div>
      </div>
      <button class="btn primary big" id="btn-bt-cont">계속</button>`;
    res.classList.add('show');
    A.play(win ? 'win' : 'lose');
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
      speed = 1;
      document.querySelectorAll('.speed-btn').forEach(b => b.classList.toggle('on', b.dataset.sp === '1'));
      pSide = PF.battle.buildPlayer(run);
      pSide.hp = Math.min(pSide.maxHp, run.hp);
      eSide = PF.battle.buildEnemy(enemyDef, act, wave);
      battle = new PF.battle.Battle(pSide, eSide);
      onEndCb = onEnd;

      $('#bt-round').innerHTML = `<span>${PF.ACTS[act - 1].name.split(' · ')[0]}</span> · ${wave}/4 웨이브`;
      buildChips($('#slots-p'), pSide, chipMapP);
      buildChips($('#slots-e'), eSide, chipMapE);
      paintSide($('#fp'), pSide);
      paintSide($('#fe'), eSide);
      $('#bt-result').classList.remove('show');
      log('전투 시작 — <b>' + eSide.name + '</b>');
      $('#bt-timer').textContent = '0.0';

      running = true; lastTs = 0; acc = 0;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    },
    setSpeed(s) { speed = s; },
    stop() { running = false; cancelAnimationFrame(raf); },
    playerSide() { return pSide; }
  };
})(window);
