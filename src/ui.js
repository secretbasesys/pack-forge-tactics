/* 백팩 포지 택틱스 — 화면 제어 */
(function (global) {
  'use strict';
  const PF = global.PF;
  const { ITEMS, RECIPES, CLASSES, RELICS, ENEMIES, ACTS, RARITY, TAGS, DIR_KO, TAG_COLORS } = PF;
  const G = PF.grid;
  const A = PF.audio;

  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const won = n => n.toLocaleString('ko-KR');

  const SAVE_KEY = 'pft.run.v1';
  const META_KEY = 'pft.meta.v1';
  const PRESET_KEY = 'pft.presets.v1';

  const S = {
    screen: 'title', run: null, sel: null, cell: 44,
    meta: { codex: {}, recipes: {}, history: [], sound: true, shake: 1, speed: 1, fx: true, motion: false, daily: null, ach: {}, stats: { forged: 0, wins: 0, victories: 0, runs: 0 } },
    asc: 0, daily: false, trial: false,
    drag: null
  };

  /* ── 저장 ─────────────────────────────────── */
  function loadMeta() {
    try {
      const raw = localStorage.getItem(META_KEY);
      if (raw) Object.assign(S.meta, JSON.parse(raw));
      if (S.meta.ascLast != null) S.asc = S.meta.ascLast;
    } catch (e) {}
  }
  function saveMeta() {
    try { localStorage.setItem(META_KEY, JSON.stringify(S.meta)); } catch (e) {}
  }
  function saveRun() {
    try {
      if (S.run) localStorage.setItem(SAVE_KEY, JSON.stringify(S.run));
      else localStorage.removeItem(SAVE_KEY);
    } catch (e) {}
  }
  function loadRun() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  /* ── 토스트 ───────────────────────────────── */
  let toastN = 0;
  function toast(msg, kind) {
    const box = $('#toasts');
    const d = document.createElement('div');
    d.className = 'toast ' + (kind || '');
    d.innerHTML = msg;
    box.appendChild(d);
    toastN++;
    setTimeout(() => { d.style.opacity = '0'; d.style.transition = 'opacity .3s'; }, 2000);
    setTimeout(() => { d.remove(); toastN--; }, 2350);
    while (box.children.length > 2) box.firstChild.remove();
  }

  /* ── 화면 전환 ────────────────────────────── */
  function show(id) {
    S.screen = id;
    $$('.screen').forEach(s => s.classList.toggle('active', s.id === 'scr-' + id));
    if (id !== 'shop') closeDetail();
    if (id === 'shop') A.ambient('shop');
    else if (id === 'battle') A.ambient('battle');
    else A.stopAmbient();
    window.scrollTo(0, 0);
  }

  function modal(html, onClose, locked) {
    const m = $('#modal');
    $('#modal-box').innerHTML = html;
    m.classList.add('show');
    m.onclick = e => {
      if (e.target === m && !locked) { m.classList.remove('show'); if (onClose) onClose(); }
    };
    const closeBtn = $('#modal-box').querySelector('[data-close]');
    if (closeBtn) closeBtn.onclick = () => { m.classList.remove('show'); if (onClose) onClose(); };
  }
  function closeModal() { $('#modal').classList.remove('show'); }

  /* ── 아이템 발견 ──────────────────────────── */
  function discover(id) {
    if (!S.meta.codex[id]) { S.meta.codex[id] = 1; saveMeta(); }
  }
  function discoverRecipe(id) {
    if (!S.meta.recipes[id]) { S.meta.recipes[id] = 1; saveMeta(); }
  }

  /* ── 런 상태 ──────────────────────────────── */
  function sellPrice(run, id) {
    const f = (CLASSES[run.cls].sellMul || 0.5) + relicFx(run).sellBonus;
    return Math.max(1, Math.floor((ITEMS[id].price || 2) * f));
  }

  function maxHpOf(run) {
    let hp = CLASSES[run.cls].hp + (run.bonusHp || 0);
    for (const it of run.items) hp += (ITEMS[it.id].stats.maxHp || 0) + (G.upBonus(it.id, it.up || 0).maxHp || 0);
    for (const r of run.relics) {
      const rel = RELICS.find(x => x.id === r);
      if (rel && rel.effect.maxHp) hp += rel.effect.maxHp;
    }
    return hp;
  }
  function relicFx(run) {
    const e = { gold: 0, freeReroll: 0, saleRate: 0, priceDown: 0, sellBonus: 0 };
    for (const r of run.relics) {
      const rel = RELICS.find(x => x.id === r);
      if (!rel) continue;
      if (rel.effect.gold) e.gold += rel.effect.gold;
      if (rel.effect.freeReroll) e.freeReroll += rel.effect.freeReroll;
      if (rel.effect.saleRate) e.saleRate += rel.effect.saleRate;
      if (rel.effect.priceDown) e.priceDown += rel.effect.priceDown;
      if (rel.effect.sellBonus) e.sellBonus += rel.effect.sellBonus;
    }
    return e;
  }

  function dailyKey() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function newRun(clsKey, opts) {
    opts = opts || {};
    const cls = CLASSES[clsKey];
    const asc = Math.max(0, Math.min(8, opts.asc || 0));
    const daily = !!opts.daily;
    const seed = opts.seed != null ? (opts.seed >>> 0) : (daily ? PF.hash32('daily:' + dailyKey()) : (Math.floor(Math.random() * 1e9) >>> 0));
    const trial = !!opts.trial;
    const run = {
      cls: clsKey, act: trial ? 3 : 1, wave: 1, hp: cls.hp, trial,
      trialEnemy: opts.trialEnemy || 'golem',
      gold: trial ? (opts.trialGold || 999) : Math.max(6, cls.gold + 2 - (asc >= 3 ? 4 : 0)),
      trialGold: trial ? (opts.trialGold || 0) : 0,
      level: trial ? 4 : (cls.startLevel || 0), items: [], storage: [], shop: [], locked: [],
      reroll: 0, relics: [], forgeDone: 0,
      asc, daily, seed, rng: seed || 1, dailyKey: daily ? dailyKey() : null,
      stats: { battles: 0, wins: 0, goldSpent: 0, forged: 0, dmg: 0, start: Date.now() },
      enemySeed: Math.floor(Math.random() * 1e6)
    };
    initQuests(run);
    if (trial) run.quests = [];
    for (const id of cls.start) {
      const uid = G.nextUid();
      const ap = G.autoPlace(run.items, id, run.level);
      if (ap) run.items.push({ uid, id, x: ap.x, y: ap.y, rot: ap.rot });
      else run.storage.push({ uid, id, rot: 0 });
      discover(id);
    }
    return run;
  }

  /* ── 시련장 장비 프리셋 ─────────────────── */
  function loadPresets() {
    try { return JSON.parse(localStorage.getItem(PRESET_KEY) || '[]'); } catch (e) { return []; }
  }
  function storePresets(list) {
    try { localStorage.setItem(PRESET_KEY, JSON.stringify(list.slice(0, 8))); } catch (e) {}
  }
  function savePreset() {
    const run = S.run;
    if (!run) return null;
    const p = {
      id: 'p' + Date.now(),
      name: `${CLASSES[run.cls].name} · ${G.UNLOCKS[run.level].w}×${G.UNLOCKS[run.level].h} · ${run.items.length}개`,
      at: Date.now(), cls: run.cls, level: run.level,
      items: run.items.map(it => ({ id: it.id, x: it.x, y: it.y, rot: it.rot || 0, up: it.up || 0 })),
      storage: (run.storage || []).map(it => ({ id: it.id, rot: it.rot || 0, up: it.up || 0 }))
    };
    const list = loadPresets();
    list.unshift(p);
    storePresets(list);
    return p;
  }
  function applyPreset(p) {
    const run = S.run;
    if (!run) return 0;
    run.level = Math.max(run.level, Math.min(4, p.level || 0));
    run.items = [];
    run.storage = [];
    let placed = 0;
    for (const it of p.items || []) {
      discover(it.id);
      const rot = it.rot || 0;
      let spot = null;
      if (G.canPlace(run.items, it.id, rot, it.x, it.y, run.level)) spot = { x: it.x, y: it.y, rot };
      else spot = G.autoPlace(run.items, it.id, run.level, rot);
      if (spot) { run.items.push({ uid: G.nextUid(), id: it.id, x: spot.x, y: spot.y, rot: spot.rot, up: it.up || 0 }); placed++; }
      else run.storage.push({ uid: G.nextUid(), id: it.id, rot: 0, up: it.up || 0 });
    }
    for (const it of p.storage || []) {
      discover(it.id);
      run.storage.push({ uid: G.nextUid(), id: it.id, rot: it.rot || 0, up: it.up || 0 });
    }
    run.hp = Math.min(maxHpOf(run), Math.max(run.hp, 1));
    return placed;
  }
  function showPresets() {
    const list = loadPresets();
    const rows = list.map(p => {
      const d = new Date(p.at || Date.now());
      const dt = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      return `<div class="preset-row">
        <div class="pr-txt"><b>${p.name}</b><span>${dt} · 강화 ${(p.items || []).reduce((n, it) => n + (it.up || 0), 0)}단계</span></div>
        <button class="btn small" data-preset-load="${p.id}">불러오기</button>
        <button class="btn small ghost" data-preset-del="${p.id}">✕</button></div>`;
    }).join('');
    modal(`<h3>장비 프리셋</h3>
      <p class="detail-hint">지금 시련장의 가방과 보관함을 그대로 저장해 두고, 다음에 한 번에 불러옵니다. 최대 8개.</p>
      <div class="preset-list">${rows || '<div class="rec-empty">저장된 프리셋이 없다</div>'}</div>
      <div class="btn-row"><button class="btn primary" id="preset-save">지금 가방 저장</button><button class="btn" data-close>닫기</button></div>`);
    const sv = document.getElementById('preset-save');
    if (sv) sv.onclick = () => {
      if (!S.run) return;
      const p = savePreset();
      A.play('forge');
      toast(`프리셋 저장 · <b>${p.name}</b>`, 'gold');
      closeModal();
      showPresets();
    };
    document.querySelectorAll('[data-preset-load]').forEach(el => {
      el.onclick = () => {
        const p = loadPresets().find(x => x.id === el.dataset.presetLoad);
        if (!p) return;
        const n = applyPreset(p);
        A.play('ui');
        closeModal();
        renderShop();
        toast(`프리셋 불러오기 · ${n}개 배치`, 'gold');
      };
    });
    document.querySelectorAll('[data-preset-del]').forEach(el => {
      el.onclick = () => {
        storePresets(loadPresets().filter(x => x.id !== el.dataset.presetDel));
        A.play('error');
        closeModal();
        showPresets();
      };
    });
  }

  /* ── 시드 난수 (오늘의 도전) ─────────────── */
  function rnd(run) {
    run.rng = (Math.imul(run.rng || 1, 1664525) + 1013904223) >>> 0;
    return run.rng / 4294967296;
  }

  /* ── 클래스 추천 빌드 패널 ─────────────────── */
  function renderBuildPanel() {
    const box = $('#build-panel');
    if (!box) return;
    const run = S.run;
    const b = run && !run.trial ? PF.BUILDS[run.cls] : null;
    if (!b) { box.classList.remove('show'); return; }
    box.classList.add('show');
    const held = new Set(run.items.map(i => i.id).concat(run.storage.map(i => i.id)));
    const n = b.core.filter(id => held.has(id)).length;
    const icons = b.core.map(id => {
      const known = !!S.meta.codex[id];
      const on = held.has(id);
      return `<button class="bp-item${on ? ' on' : ''}${known ? '' : ' unknown'}" data-bp-item="${known ? id : ''}" title="${known ? ITEMS[id].name : '???'}">
        <img src="${PF.asset(id)}" alt=""><i>${on ? '✔' : ''}</i></button>`;
    }).join('');
    const rel = b.relics.map(id => {
      const r = RELICS.find(x => x.id === id);
      return r ? `<span class="tag${run.relics.includes(id) ? ' on' : ''}">${r.name}</span>` : '';
    }).join('');
    box.innerHTML = `<div class="panel-head"><h3>추천 빌드</h3><span class="meta">${b.title} · 핵심 ${n}/${b.core.length}</span></div>
      <div class="bp-row">${icons}</div>
      <div class="bp-relics"><span>유물</span>${rel}</div>
      <p class="bp-tip">${b.tip}</p>`;
    box.querySelectorAll('[data-bp-item]').forEach(el => {
      const id = el.dataset.bpItem;
      if (!id) return;
      el.onclick = () => { A.play('ui'); modal(`<h3>${ITEMS[id].name}</h3>${itemInfoHTML(id)}
        <div class="btn-row"><button class="btn" data-close>닫기</button></div>`); };
    });
  }

  /* ── 런 목표(퀘스트) ─────────────────────────── */
  const QUESTS = [
    { id: 'forge3', name: '모루 단련', desc: '아이템 3회 합성', reward: 8, prog: run => [Math.min(3, run.stats.forged), 3] },
    { id: 'win5', name: '연승', desc: '전투 5승', reward: 8, prog: run => [Math.min(5, run.stats.wins), 5] },
    { id: 'syn6', name: '시너지 장인', desc: '★ 시너지 6개 활성', reward: 9, prog: run => {
        const syn = G.synergy(run.items);
        const n = Object.values(syn.starOn).reduce((a, o) => a + Object.keys(o).length, 0);
        return [Math.min(6, n), 6];
      } },
    { id: 'pot5', name: '약병 수집가', desc: '물약 5회 사용', reward: 7, prog: run => [Math.min(5, (run.qlog && run.qlog.potions) || 0), 5] },
    { id: 'sell2', name: '장사꾼', desc: '아이템 2회 판매', reward: 6, prog: run => [Math.min(2, (run.qlog && run.qlog.sells) || 0), 2] },
    { id: 'sale2', name: '세일 사냥', desc: '세일 아이템 2개 구매', reward: 7, prog: run => [Math.min(2, (run.qlog && run.qlog.saleBuys) || 0), 2] },
    { id: 'expand2', name: '큰 가방', desc: '배낭 2회 확장', reward: 8, prog: run => [Math.min(2, run.level), 2] },
    { id: 'gold40', name: '주머니가 무겁다', desc: '보유 골드 40', reward: 9, prog: run => [Math.min(40, run.gold), 40] },
    { id: 'poly2', name: '공간 퍼즐', desc: '특수형 아이템 2개 배치', reward: 8, prog: run => [Math.min(2, run.items.filter(i => ITEMS[i.id].shape).length), 2] },
    { id: 'abyss', name: '심연의 문', desc: '심연으로 내려가기', reward: 10, prog: run => [run.act > 3 ? 1 : 0, 1] }
  ];

  function initQuests(run) {
    const pool = QUESTS.slice();
    run.quests = [];
    while (run.quests.length < 3 && pool.length) {
      run.quests.push({ id: pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id, done: false });
    }
    run.qlog = { potions: 0, sells: 0, saleBuys: 0 };
  }

  function checkQuests(run) {
    if (!run || !run.quests) return;
    for (const q of run.quests) {
      if (q.done) continue;
      const def = QUESTS.find(x => x.id === q.id);
      if (!def) continue;
      const [cur, need] = def.prog(run);
      if (cur >= need) {
        q.done = true;
        run.gold += def.reward;
        A.play('coin');
        toast(`목표 달성 · <b>${def.name}</b> ◈+${def.reward}`, 'gold');
      }
    }
  }

  /* ── 상점 생성 ────────────────────────────── */
  const SOLD_BASE = Object.keys(ITEMS).filter(id => !RECIPES.some(r => r.into === id));

  function rarityWeights(p) {
    return {
      common: Math.max(14, 86 - p * 7),
      rare: Math.min(34, 12 + p * 2.4),
      epic: Math.max(0, Math.min(28, (p - 3) * 5.5)),
      legendary: Math.max(0, Math.min(18, (p - 7) * 4.5)),
      mythic: 0
    };
  }
  function pickOne(run, exclude) {
    const p = (run.act - 1) * 4 + run.wave;
    const w = rarityWeights(p);
    const pool = SOLD_BASE.filter(id => !exclude.includes(id) && (!ITEMS[id].abyss || run.act > 3) && (!ITEMS[id].hunter || run.cls === 'hunter'));
    let total = 0;
    const arr = pool.map(id => {
      const wt = w[ITEMS[id].rarity] || 0;
      total += wt;
      return { id, wt };
    });
    let r = rnd(run) * total;
    for (const a of arr) { r -= a.wt; if (r <= 0) return a.id; }
    return pool[pool.length - 1];
  }
  function rollShop(run, count) {
    const keep = run.shop.filter(s => s.locked && !s.sold);
    const n = (count || run.shopSize || 5) - keep.length;
    const ids = keep.map(k => k.id);
    const arr = [];
    for (let i = 0; i < n; i++) {
      const id = pickOne(run, ids);
      ids.push(id);
      const base = ITEMS[id].price;
      const sale = rnd(run) < ((CLASSES[run.cls].saleRate || 0.12) + relicFx(run).saleRate);
      const an = PF.actOf(run.act).anomaly;
      const down = ((an && an.priceDown) || 0) + PF.contractsOf(run).priceDown + relicFx(run).priceDown;
      const pm = CLASSES[run.cls].priceMul || 1;
      const price = Math.max(1, Math.round((sale ? Math.max(1, Math.round(base * 0.6)) : base) * pm) - down);
      arr.push({ id, price, sale, locked: false, sold: false });
    }
    run.shop = keep.concat(arr);
    run.reroll = 0;
  }

  /* ── 모루 상인 ──────────────────────────────── */
  const SAY = {
    hello: [
      '어서 오게. 쇠는 아직 뜨거우니 천천히 골라 보게.',
      '오늘도 모루는 식지 않았네. 무엇을 벼리겠나.',
      '가방은 그 자체가 하나의 무기라네. 잘 채워 보게.',
      '이 자리에 앉은 지 오래군. 이번엔 무엇을 들고 갈 텐가.'
    ],
    poor: [
      '주머니가 가벼워 보이는군. 팔 것이 있다면 말하게.',
      '골드가 모자라다면, 하나를 내놓는 것도 재주일세.'
    ],
    forge: [
      '재료 두 개가 서로를 부르고 있네. 모루에 올려 보게.',
      '어, 그 둘은 한 몸이 될 재료일세. 합성해 보게.',
      '지금 합치면 판이 바뀔 걸세. 망설이지 말게.'
    ],
    boss: [
      '다음은 우두머리일세. 방패와 물약을 잊지 말게.',
      '놈들의 두목이 나온다네. 체력을 넉넉히 챙기게.',
      '보스전이야. 지금 가진 것으로 버틸 수 있겠나?'
    ],
    elite: [
      '정예가 나오는군. 보통 놈보다 두 배는 독하다네.',
      '정예 앞에서는 화상과 출혈이 효자라네.'
    ],
    sale: [
      '값이 싼 물건이 섞여 있네. 눈여겨보게.',
      '이런 날은 하나씩 챙기면 남는 장사일세.'
    ],
    storage: [
      '보관함에 넣어 둔 것도 잊지 말게.',
      '보관함은 효과가 없네. 꼭 가방으로 옮기게.',
      '보관함에 쌓아 두면 쇠가 녹슬 뿐일세.'
    ],
    full: [
      '가방이 꽉 찼군. 하나를 팔거나 합치는 게 좋겠네.',
      '자리가 없다면, 합성이 답일세.'
    ],
    buy: [
      '좋은 선택일세. 그건 내가 직접 벼린 것이라네.',
      '잘 고르는군. 쓸모를 아는 눈이야.',
      '그걸로 조금은 버틸 수 있을 걸세.'
    ],
    forgeDone: [
      '보게, 쇠가 스스로 새 모습을 갖추었지.',
      '훌륭한 합성이야. 모루가 기억해 둘 걸세.'
    ],
    expand: [
      '배낭이 넓어졌군. 이제 더 많이 넣을 수 있겠어.',
      '가죽을 잘 골랐네. 어깨가 가벼워질 걸세.'
    ],
    sell: [
      '쓸모를 다한 물건은 미련 없이 보내게.',
      '그 골드로 더 좋은 것을 사게나.'
    ],
    reroll: [
      '새로 꺼내 왔네. 마음에 들었으면 좋겠군.',
      '한 번 더 뒤져 보게.'
    ],
    upgrade: [
      '모루에 한 번 더 올려 보게. 쇠가 조금 더 버틸 걸세.',
      '좋아, 두드려 주지. 같은 물건도 벼리기에 따라 달라지네.',
      '＋ 한 단계는 작아 보여도 전투가 길어지면 크게 벌어지지.'
    ],
    hurt: [
      '피가 마르고 있군. 이대로 보스를 만나면 뼈도 못 추릴 걸세.',
      '얼굴색이 좋지 않네. 물약이나 음식을 챙기게.',
      '그 상처로는 다음 문을 못 넘을 걸세. 회복부터 하게.'
    ],
    hurtDeep: [
      '이 깊이에서 그 몸으로? 자네 용감하군. 아니, 무모하군.',
      '심연은 상처를 안고 가는 자를 먼저 삼킨다네.'
    ],
    rich: [
      '주머니가 무겁군. 골드는 쌓아 두라고 있는 게 아닐세.',
      '그만큼 있으면 배낭을 넓히거나, 비싼 걸 노려 볼 만하지.'
    ],
    asc: [
      '스스로 시련을 더 얹었군. 모루는 그런 자를 기억한다네.',
      '승천의 길은 짧고 가파르지. 유물 하나하나가 목숨일세.'
    ],
    relics: [
      '유물을 여럿 걸쳤군. 그것들끼리도 이야기를 한다네.',
      '유물이 많을수록 가방은 무거워지고, 대신 너를 지켜 주지.'
    ],
    abyss1: [
      '왕좌 아래로 내려왔군. 여기서부터는 지도가 없네.',
      '심연의 첫 층이라… 아직 숨은 쉴 만하지.'
    ],
    abyss3: [
      '심연 세 층을 넘었다고? 자네, 이제 모루의 전설이 될 만하군.',
      '심연 이쯤이면 적도 자네를 알아본다네. 조심하게.'
    ],
    abyssDeep: [
      '심연 여기까지 내려온 자는 손에 꼽히지. 무엇이 기다릴지 나도 모른다네.',
      '더 내려가면 심연이 돌아올 길을 지운다네. 그래도 갈 텐가?'
    ],
    emptyBag: [
      '가방이 텅 비었군. 무엇이든 하나는 걸쳐야지.',
      '빈 칸이 많네. 쇠도 자리를 잡아야 힘을 쓰는 법일세.'
    ],
    hintPotion: [
      '연금술사가 물약 없이 싸운다? 한 병만 챙겨도 판이 뒤집힐 걸세.',
      '물약은 마실 때 터진다네. 빨간 병을 잊지 말게.'
    ],
    hintShield: [
      '기사가 방패를 비웠군. 그건 기사가 아니라 표적일세.',
      '방어도가 낮으면 보스의 한 방에 무너지네. 방패를 보게.'
    ],
    hintRune: [
      '룬술사가 룬을 안 차고 있나? 번개가 시들겠군.',
      '룬과 보석이 모자를수록 번개도 잦아든다네.'
    ],
    hintGem: [
      '암살자는 급소를 노리지. 보석 하나가 치명타를 만든다네.',
      '단검 곁에 보석을 두게. 그림자가 더 빨라질 걸세.'
    ],
    arrange: [
      '쇠를 다시 늘어놓는 것도 벼리는 일일세. 훨씬 나아 보이는군.',
      '자리 하나 바꿨을 뿐인데 가방이 달라졌지. 그게 시너지라네.'
    ],
    beforeAbyss: [
      '왕이 쓰러졌군. 아래로 갈 텐가, 여기서 멈출 텐가.',
      '이제부터는 자네 결정일세. 모루는 내려가는 자를 말리지 않는다네.'
    ]
  };
  let merchantOverride = null;
  const sayOf = arr => arr[Math.floor(Math.random() * arr.length)];

  let lastLine = '';
  function say(arr) {
    if (!arr || !arr.length) return lastLine;
    let pick = arr[Math.floor(Math.random() * arr.length)];
    if (arr.length > 1 && pick === lastLine) pick = arr[(arr.indexOf(pick) + 1) % arr.length];
    lastLine = pick;
    return pick;
  }

  function classHint(run) {
    const owned = run.items.map(i => i.id).concat(run.storage.map(i => i.id));
    const hasTag = t => owned.some(id => ITEMS[id].tag === t) || owned.some(id => ITEMS[id].stats && ITEMS[id].stats.maxHp && t === 'food');
    if (run.cls === 'alchemist' && !hasTag('potion')) return SAY.hintPotion;
    if (run.cls === 'knight' && !hasTag('shield')) return SAY.hintShield;
    if (run.cls === 'runesmith' && !hasTag('rune')) return SAY.hintRune;
    if (run.cls === 'assassin' && !hasTag('gem')) return SAY.hintGem;
    return null;
  }

  function merchantLine(run) {
    if (!run) return SAY.hello[0];
    if (merchantOverride) { const l = merchantOverride; merchantOverride = null; lastLine = l; return l; }
    const wave = PF.actOf(run.act).waves[run.wave - 1];
    const mh = maxHpOf(run);
    const hpR = run.hp / mh;
    const depth = Math.max(0, run.act - 3);
    // 1) 체력 위기 — 가장 먼저
    if (hpR < 0.34) return say(depth > 0 ? SAY.hurtDeep : SAY.hurt);
    // 2) 심연 맥락
    if (depth >= 5) return say(SAY.abyssDeep);
    if (depth >= 3) return say(SAY.abyss3);
    if (depth >= 1) return say(wave.type === 'boss' ? SAY.boss : SAY.abyss1);
    // 3) 승천
    if ((run.asc || 0) >= 3 && Math.random() < 0.55) return say(SAY.asc);
    // 4) 유물
    if (run.relics.length >= 3) return say(SAY.relics);
    // 5) 합성 가능
    if (G.forgeOptions(run.items).length) return say(SAY.forge);
    // 6) 다음 상대
    if (wave.type === 'boss') return say(SAY.boss);
    if (wave.type === 'elite') return say(Math.random() < 0.6 ? SAY.elite : SAY.hello);
    // 7) 경제
    if (run.gold >= 24) return say(SAY.rich);
    if (run.gold <= 1) return say(SAY.poor);
    if (run.shop.some(o => o.sale && !o.sold)) return say(SAY.sale);
    if (run.storage.length) return say(SAY.storage);
    const u = G.UNLOCKS[run.level];
    const used = run.items.reduce((n, it) => n + G.cellsOf(it).length, 0);
    if (used >= u.w * u.h) return say(SAY.full);
    // 8) 클래스 조언
    const hint = classHint(run);
    if (hint && Math.random() < 0.6) return say(hint);
    // 9) 빈 가방
    if (u.w * u.h - used >= Math.ceil(u.w * u.h * 0.5)) return say(SAY.emptyBag);
    if (run.act === 3 && run.wave === 4) return say(SAY.beforeAbyss);
    const i = (run.stats.battles + run.wave + run.act) % SAY.hello.length;
    lastLine = SAY.hello[i];
    return SAY.hello[i];
  }

  function renderMerchant() {
    const img = $('#merchant-face');
    if (img && !img.getAttribute('src')) img.src = PF.asset('merchant');
    const el = $('#merchant-line');
    if (!el) return;
    const line = merchantLine(S.run);
    if (el.textContent !== line) {
      el.textContent = line;
      el.classList.remove('said');
      void el.offsetWidth;
      el.classList.add('said');
    }
  }

  /* ── 상점 화면 렌더 ───────────────────────── */
  function renderShop() {
    const run = S.run;
    if (!run) return;
    G.setRelicCtx({ hasSigil: run.relics.includes('sigil'), cls: run.cls });
    const cls = CLASSES[run.cls];
    $('#tb-gold').textContent = won(run.gold);
    const mh = maxHpOf(run);
    if (run.hp > mh) run.hp = mh;
    $('#tb-hp').textContent = won(Math.round(run.hp));
    $('#tb-hpmax').textContent = '/' + won(mh);
    $('#tb-hpbar').style.width = Math.max(0, Math.min(100, run.hp / mh * 100)) + '%';
    $('#tb-bag').textContent = G.UNLOCKS[run.level].w + '×' + G.UNLOCKS[run.level].h;
    $('#tb-act').textContent = PF.actOf(run.act).name.split(' · ')[0] + (run.asc ? ' · 승천 ' + run.asc : '') + (run.daily ? ' · 도전' : '');
    $('#tb-wave').textContent = run.wave + ' / 4 웨이브';
    const lootBar = $('#loot-bar');
    if (lootBar) {
      const rw = run.act > 3 ? PF.abyssRewardOf(run.act - 3) : null;
      if (rw) { lootBar.style.display = ''; lootBar.innerHTML = `전리품 · <b>${rw.name}</b> — ${rw.desc}`; }
      else lootBar.style.display = 'none';
    }
    const trialBar = $('#trial-bar');
    if (trialBar) {
      trialBar.style.display = run.trial ? '' : 'none';
      if (run.trial) {
        const cur = run.trialEnemy || 'golem';
        const g = run.trialGold || 0;
        trialBar.innerHTML = `<span class="tb-lbl">시련장</span>
          <select id="trial-enemy">${Object.keys(ENEMIES).map(k => `<option value="${k}"${k === cur ? ' selected' : ''}>${ENEMIES[k].name}${ENEMIES[k].boss ? ' · 보스' : ENEMIES[k].elite ? ' · 정예' : ''}</option>`).join('')}</select>
          <select id="trial-gold">${[[0, '골드 ∞'], [30, '골드 30'], [60, '골드 60'], [120, '골드 120']].map(([v, l]) => `<option value="${v}"${g === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
          <button class="btn small" id="trial-preset">프리셋</button>
          <span class="tb-note">연습 · 기록 없음</span>`;
        const tsel = $('#trial-enemy');
        if (tsel) tsel.onchange = () => { run.trialEnemy = tsel.value; A.play('ui'); renderShop(); };
        const gsel = $('#trial-gold');
        if (gsel) gsel.onchange = () => {
          run.trialGold = +gsel.value || 0;
          run.gold = run.trialGold || 999;
          A.play('ui');
          toast(run.trialGold ? `실전 모의전 · 골드 ${run.trialGold}에서 시작` : '연습 모드 · 골드 무한', 'gold');
          renderShop();
        };
        const pb = $('#trial-preset');
        if (pb) pb.onclick = () => { A.play('ui'); showPresets(); };
      }
    }
    const anBar = $('#anomaly-bar');
    if (anBar) {
      const an = PF.actOf(run.act).anomaly;
      if (an) { anBar.style.display = ''; anBar.innerHTML = `변칙 · <b>${an.name}</b> — ${an.desc}`; }
      else anBar.style.display = 'none';
    }
    const cchip = $('#tb-contracts');
    if (cchip) {
      if ((run.contracts || []).length) { cchip.style.display = ''; cchip.querySelector('b').textContent = run.contracts.length; }
      else cchip.style.display = 'none';
    }
    const rc = $('#tb-relics');
    if (rc) {
      if (run.relics.length) {
        rc.style.display = '';
        rc.querySelector('b').textContent = run.relics.length;
        rc.onclick = () => showRelics();
      } else rc.style.display = 'none';
    }
    $('#btn-sound').classList.toggle('on', S.meta.sound);
    $('#btn-sound').textContent = S.meta.sound ? '♪' : '✕';
    const u = G.UNLOCKS[run.level];
    $('#bag-meta').textContent = u.w + ' × ' + u.h + ' · ' + (u.w * u.h) + '칸';
    const nextCost = G.UNLOCK_COST[run.level + 1];
    const ex = $('#btn-expand');
    if (nextCost == null) { ex.style.display = 'none'; }
    else {
      ex.style.display = '';
      ex.textContent = '배낭 확장 ' + nextCost + '골드';
      ex.disabled = run.gold < nextCost;
    }
    const ubBtn = $('#btn-arrange-undo');
    if (ubBtn) ubBtn.style.display = S.lastLayout ? '' : 'none';
    const rrCost = rerollCost(run);
    $('#btn-reroll').textContent = rrCost > 0 ? '리롤 ' + rrCost + '골드' : '리롤 무료';
    $('#btn-reroll').disabled = rrCost > run.gold;

    layoutCell();
    renderGrid();
    renderBagStats();
    renderStorage();
    renderShopCards();
    checkQuests(run);
    renderQuests();
    renderRecipes();
    renderEnemyPanel();
    renderBuildPanel();
    renderTips();
    renderForgeStrip();
    renderDetail();
    renderHint();
    renderMerchant();
    saveRun();
  }

  function rerollCost(run) {
    if (run.trial && !run.trialGold) return 0;
    const free = relicFx(run).freeReroll + (run.freeReroll || 0) + (CLASSES[run.cls].freeReroll || 0);
    if (run.reroll < free) return 0;
    return (run.reroll < free + 2 ? 1 : 2) + (run.asc >= 3 ? 1 : 0);
  }

  function pickEnemy(run) {
    const wave = PF.actOf(run.act).waves[run.wave - 1];
    if (!run.nextEnemy || !wave.enemies.includes(run.nextEnemy)) {
      run.nextEnemy = wave.enemies[Math.floor(rnd(run) * wave.enemies.length)];
    }
    return run.nextEnemy;
  }

  /* 전투 브리핑: 내 화력으로 이 적을 몇 초에 잡는지 + 대비책 */
  function battleBrief(run, d, es) {
    const p = bagParts(run);
    const syn = G.synergy(run.items);
    let mana = 0;
    for (const it of run.items) {
      const st = G.baseStats(it.id), b = syn.bonus[it.uid] || {};
      mana += (st.mana || 0) + (b.mana || 0);
    }
    let dps = p.dps;
    if (run.cls === 'runesmith') dps += (11 + mana * 0.5) / 2.0;
    if (run.cls === 'alchemist') dps += (5 + Math.floor(mana) * 1.6) / 5;
    if (run.cls === 'monk') dps *= 1.10;
    if (run.cls === 'frostsmith') dps *= 1.08;
    if (run.cls === 'assassin') dps *= 1.12;
    if (run.cls === 'knight') dps += p.block / 4 * 0.8;
    const pen = PF.battle.mitigation(es.armor || 0, 0);
    const effHp = (es.hp / Math.max(0.3, 1 - pen)) / Math.max(0.6, 1 - (d.dodge || 0));
    const time = dps > 0.1 ? effHp / dps : 99;
    const lines = [];
    if (run.asc >= 8 && d.boss) lines.push('승천 8 — 보스는 체력 30%에서 <b>두 번째 격노</b>(공속 +25%). 회복과 기절을 그때를 위해 아끼세요.');
    else if (run.asc >= 7) lines.push('승천 7 — 모든 적의 방어도 +4, 공격이 10% 빠릅니다. 관통·마법이 더 값집니다.');
    if ((es.armor || 0) >= 8) lines.push('방어도가 높습니다 — 방어 관통(장창·독침·그림자 송곳니)이나 마법이 유리합니다.');
    if (d.dodge) lines.push(`회피 ${Math.round(d.dodge * 100)}% — 한 방이 큰 무기보다 빠른 다중 타격이 유리합니다.`);
    if (d.bleed) lines.push('공격마다 출혈을 겁니다 — 물약과 회복 아이템을 챙기세요.');
    if (d.burn) lines.push('화상을 겁니다 — 짧게 끝내거나 회복으로 버티세요.');
    if (d.poison) lines.push('중독을 겁니다 — 2초마다 누적 피해가 들어옵니다.');
    if (d.enrage) lines.push('격노 — 체력이 35% 아래로 떨어지면 공격이 빨라집니다.');
    if (!lines.length) lines.push('특별한 기믹은 없습니다. 화력으로 밀어붙이면 됩니다.');
    return { dps, time, lines };
  }

  function renderEnemyPanel() {
    const run = S.run;
    const box = $('#enemy-panel');
    if (!box) return;
    const wave = PF.actOf(run.act).waves[run.wave - 1];
    const id = run.trial ? run.trialEnemy : pickEnemy(run);
    const d = ENEMIES[id];
    const type = wave.type === 'boss' ? '보스' : wave.type === 'elite' ? '정예' : '일반';
    const es = PF.battle.enemyStats(d, run.act, run.wave, run.asc);
    const hp = es.hp, dmg = es.dmg;
    const traits = [];
    if (d.poison) traits.push(`<span class="trait">중독 ${d.poison}</span>`);
    if (d.burn) traits.push(`<span class="trait">화상 ${d.burn}</span>`);
    if (d.bleed) traits.push(`<span class="trait">출혈 ${d.bleed}</span>`);
    if (es.armor) traits.push(`<span class="trait">방어도 ${es.armor}</span>`);
    if (d.dodge) traits.push(`<span class="trait">회피 ${Math.round(d.dodge * 100)}%</span>`);
    if (wave.type !== 'normal') traits.push(`<span class="trait boss">${type}</span>`);
    const brief = battleBrief(run, d, es);
    const tcol = brief.time < 12 ? '#a9d98b' : brief.time < 22 ? '#e8cf8f' : '#e08a7c';
    box.classList.add('show');
    box.innerHTML = `<div class="panel-head"><h3>다음 상대</h3><span class="meta">${run.trial ? '연습 · 3막 기준' : (run.asc ? '승천 ' + run.asc + ' · ' : '') + type + ' · ' + run.wave + '/4'}</span><button class="btn small ghost enemy-codex" id="enemy-codex">적 도감</button></div>
      <div class="enemy-body">
        <img class="enemy-art" src="${PF.asset(d.art)}" alt="">
        <div>
          <div class="enemy-name">${d.name}</div>
          <div class="enemy-desc">${d.desc}</div>
          <div class="enemy-stats"><span>체력 <b class="num">${hp}</b></span><span>공격 <b class="num">${dmg}</b></span>
            <span>주기 <b class="num">${d.cd}초</b></span></div>
          <div class="enemy-traits">${traits.join('')}</div>
        </div>
      </div>
      <div class="brief">
        <div class="brief-head"><span>예상 처치</span><b style="color:${tcol}">${brief.time >= 90 ? '측정 불가' : brief.time.toFixed(1) + '초'}</b>
          <span class="brief-dps">내 화력 ${brief.dps.toFixed(1)}/초</span></div>
        <p class="brief-line">${brief.lines[0]}</p>
        ${brief.lines[1] ? `<p class="brief-line more">${brief.lines[1]}</p>` : ''}
      </div>`;
    const ec = $('#enemy-codex');
    if (ec) ec.onclick = () => { A.play('ui'); enemyFilter = 'all'; renderCodex('enemies'); show('codex'); };
    // 하단 바의 상대 미니 칩 (모바일에서 전투 전에 바로 확인)
    const mini = $('#enemy-mini');
    if (mini) {
      mini.style.display = 'flex';
      mini.innerHTML = `<img src="${PF.asset(d.art)}" alt=""><span><b>${d.name}</b><i>♥${hp} · ⚔${dmg}${wave.type !== 'normal' ? ' · ' + type : ''}</i></span>`;
      mini.onclick = () => {
        A.play('ui');
        const tr = [d.poison ? `중독 ${d.poison}` : '', d.burn ? `화상 ${d.burn}` : '', d.bleed ? `출혈 ${d.bleed}` : '', es.armor ? `방어도 ${es.armor}` : '', d.dodge ? `회피 ${Math.round(d.dodge * 100)}%` : '', d.enrage ? '격노' : ''].filter(Boolean);
        modal(`<h3>${d.name}</h3>
          <div class="brief-modal">
            <img src="${PF.asset(d.art)}" alt="">
            <div><p class="bm-desc">${d.desc}</p>
              <div class="enemy-stats"><span>체력 <b class="num">${hp}</b></span><span>공격 <b class="num">${dmg}</b></span><span>주기 <b class="num">${d.cd}초</b></span></div>
              <div class="enemy-traits">${tr.map(t => `<span class="trait">${t}</span>`).join('') || '<span class="trait">특성 없음</span>'}<span class="trait boss">${type}</span></div>
            </div>
          </div>
          <div class="brief"><div class="brief-head"><span>예상 처치</span><b>${brief.time >= 90 ? '측정 불가' : brief.time.toFixed(1) + '초'}</b><span class="brief-dps">내 화력 ${brief.dps.toFixed(1)}/초</span></div>
            ${brief.lines.map(l => `<p class="brief-line">${l}</p>`).join('')}</div>
          <div class="btn-row"><button class="btn primary" data-close>닫기</button></div>`);
      };
    }
  }

  function bagParts(run) {
    const syn = G.synergy(run.items);
    let dps = 0, block = 0, hp = 0;
    for (const it of run.items) {
      const b = syn.bonus[it.uid] || {}, st = G.baseStats(it.id);
      const up = G.upBonus(it.id, it.up || 0);
      block += (st.block || 0) + (b.block || 0) + (up.block || 0);
      hp += (st.maxHp || 0) + (b.maxHp || 0) + (up.maxHp || 0);
      if (st.dmg > 0 && st.cd > 0 && !st.once) dps += (st.dmg + (up.dmg || 0) + (b.dmg || 0)) / (st.cd / (1 + (b.speed || 0)));
      if (st.once && st.dmg) dps += st.dmg * 0.22;
      if (st.arc || b.arc) dps += ((st.arc || 0) + (b.arc || 0)) * 0.8;
      if (st.heal) dps += 0;
    }
    const stars = Object.values(syn.starOn).reduce((n, o) => n + Object.keys(o).length, 0);
    return { dps, block, hp, stars };
  }
  function bagScore(run) {
    const p = bagParts(run);
    return p.dps * 2 + Math.min(p.block, 55) * 0.34 + p.hp * 0.045 + p.stars * 1.7;
  }

  /* 상점 아이템의 최적 자리 (가방 점수 증가가 가장 큰 배치) */
  function bestSpot(run, id) {
    const base = bagScore(run);
    const d = ITEMS[id];
    if (!d) return null;
    const rots = d.shape ? [0, 1, 2, 3] : (d.w !== d.h ? [0, 1] : [0]);
    let best = null, bestScore = base + 0.001;
    for (const rot of rots) {
      for (const [x, y] of G.placements(run.items, id, rot, run.level)) {
        run.items.push({ uid: '__probe', id, x, y, rot });
        const sc = bagScore(run);
        run.items.pop();
        if (sc > bestScore) { bestScore = sc; best = { x, y, rot, score: sc, gain: sc - base }; }
      }
    }
    return best;
  }

  /* 가방 자동 정리: 각 아이템을 더 나은 자리·회전으로 옮기는 지역 탐색 */
  function autoArrange() {
    const run = S.run;
    if (!run || !run.items.length) return null;
    const before = bagParts(run);
    const beforeScore = bagScore(run);
    S.lastLayout = run.items.map(it => ({ uid: it.uid, x: it.x, y: it.y, rot: it.rot }));
    let best = beforeScore, improved = true, sweeps = 0;
    while (improved && sweeps++ < 4) {
      improved = false;
      for (const it of run.items) {
        const d = ITEMS[it.id];
        const origin = { x: it.x, y: it.y, rot: it.rot };
        const rots = d.shape ? [0, 1, 2, 3] : (d.w !== d.h ? [0, 1] : [0]);
        let bestMove = null, bestLocal = best;
        for (const rot of rots) {
          for (const [x, y] of G.placements(run.items, it.id, rot, run.level, it.uid)) {
            it.x = x; it.y = y; it.rot = rot;
            const sc = bagScore(run);
            if (sc > bestLocal + 0.001) { bestLocal = sc; bestMove = { x, y, rot }; }
          }
        }
        if (bestMove) {
          it.x = bestMove.x; it.y = bestMove.y; it.rot = bestMove.rot;
          best = bestLocal; improved = true;
        } else { it.x = origin.x; it.y = origin.y; it.rot = origin.rot; }
      }
    }
    const after = bagParts(run);
    const moved = run.items.filter((it, i) => S.lastLayout[i] && (S.lastLayout[i].x !== it.x || S.lastLayout[i].y !== it.y || S.lastLayout[i].rot !== it.rot)).length;
    if (moved) {
      S.meta.stats = S.meta.stats || { forged: 0, wins: 0, victories: 0, runs: 0 };
      S.meta.stats.arranged = (S.meta.stats.arranged || 0) + 1;
      checkAchievements();
    }
    return { before, after, moved, gain: Math.round((bagScore(run) - beforeScore) * 10) / 10 };
  }

  function undoArrange() {
    const run = S.run;
    if (!run || !S.lastLayout) return false;
    for (const lay of S.lastLayout) {
      const it = run.items.find(i => i.uid === lay.uid);
      if (it) { it.x = lay.x; it.y = lay.y; it.rot = lay.rot; }
    }
    S.lastLayout = null;
    return true;
  }

  function renderBagStats() {
    const box = $('#bag-stats');
    if (!box) return;
    const run = S.run;
    const syn = G.synergy(run.items);
    let dps = 0, block = 0, cdSum = 0, weapons = 0, gold = 0;
    for (const it of run.items) {
      const d = ITEMS[it.id];
      const b = syn.bonus[it.uid] || {};
      const s = G.baseStats(it.id);
      block += (s.block || 0) + (b.block || 0);
      gold += (s.gold || 0) + (b.gold || 0);
      if (s.dmg > 0 && s.cd > 0 && !s.once) {
        const speed = 1 + (b.speed || 0);
        dps += (s.dmg + (b.dmg || 0)) / (s.cd / speed);
        weapons++;
      }
    }
    const u = G.UNLOCKS[run.level];
    const free = u.w * u.h - run.items.reduce((n, it) => n + G.cellsOf(it).length, 0);
    const mit = Math.round(PF.battle.mitigation(block, 0) * 100);
    const active = Object.values(syn.starOn).reduce((n, o) => n + Object.keys(o).length, 0);
    box.innerHTML = `
      <div class="bag-stat"><span>무기 피해</span><b>${dps.toFixed(1)}<em>/초</em></b></div>
      <div class="bag-stat"><span>방어</span><b>${mit}<em>%</em></b></div>
      <div class="bag-stat"><span>시너지</span><b>${active}<em>개</em></b></div>
      <div class="bag-stat"><span>빈 칸</span><b>${free}<em>칸</em></b></div>${gold > 0 ? `<div class="bag-stat"><span>승리 골드</span><b>+${gold}<em>◈</em></b></div>` : ''}`;
  }

  const TIPS = [
    '<b>★</b>은 아이템마다 붙은 방향이 다릅니다. 그 방향 이웃의 태그가 맞으면 효과가 켜집니다.',
    '아이템을 <b>회전</b>하면 별의 방향도 함께 돕니다. 같은 재료로 다른 시너지를 노려 보세요.',
    '인접한 두 재료가 레시피를 만족하면 상점 단계에서 <b>합성</b>할 수 있습니다.',
    '<b>숫돌</b>은 오른쪽 무기를 강화하고, 철검과 합치면 영웅검이 됩니다.',
    '물약은 체력이 <b>62% 아래</b>로 떨어지면 자동으로 사용됩니다.',
    '연금술사의 물약은 <b>마법 폭발</b>을 일으킵니다. 회복량이 클수록 폭발도 커집니다.',
    '마나 방벽 룬은 <b>마나 1당 방어도 +3</b>. 마법 지팡이와 함께 두면 벽이 됩니다.',
    '보관함의 아이템은 효과가 없습니다. 가방에 넣어야 시너지가 켜집니다.',
    '보스는 막의 마지막 웨이브입니다. 그 전에 <b>배낭 확장</b>과 합성을 마치세요.',
    '도감의 <b>시너지</b> 탭에서 모든 ★ 조건을 표로 볼 수 있습니다.',
    '가방에서 합성 가능한 두 아이템은 금빛 선으로 이어집니다. 오른쪽 아래 <b>합성</b> 단추로 한 번에 합치세요.'
  ];

  function renderQuests() {
    const box = $('#quest-panel');
    const run = S.run;
    if (!box || !run || !run.quests || !run.quests.length) { if (box) box.classList.remove('show'); return; }
    box.classList.add('show');
    const rows = run.quests.map(q => {
      const def = QUESTS.find(x => x.id === q.id);
      if (!def) return '';
      const [cur, need] = def.prog(run);
      return `<div class="quest${q.done ? ' done' : ''}">
        <span class="qm">${q.done ? '✔' : '○'}</span>
        <span class="qn">${def.name}<i>${def.desc}</i></span>
        <span class="qp num">${cur}/${need}</span>
        <span class="qr num">◈${def.reward}</span></div>`;
    }).join('');
    box.innerHTML = `<div class="panel-head"><h3>이번 여정의 목표</h3><span class="meta">${run.quests.filter(q => q.done).length}/3 달성</span></div>${rows}`;
  }

  function renderTips() {
    const box = $('#tips-panel');
    if (!box) return;
    const i = Math.floor(Math.random() * TIPS.length);
    box.classList.add('show');
    box.innerHTML = `<h3>모루의 조언</h3><p>${TIPS[i]}</p>`;
  }

  function renderHint() {
    const run = S.run;
    const wave = PF.actOf(run.act).waves[run.wave - 1];
    if (run.storage.length) {
      $('#run-hint').innerHTML = `보관함에 <b>${run.storage.length}개</b>가 대기 중입니다 · 눌러서 가방에 배치하세요`;
    } else if (wave.type === 'boss') {
      $('#run-hint').innerHTML = `막을 마무리하는 <b>보스전</b>입니다 · 가방을 정비하세요`;
    } else {
      $('#run-hint').innerHTML = `아이템을 눌러 배치 · <b>★</b> 이웃 태그로 시너지`;
    }
    $('#btn-fight').textContent = wave.type === 'boss' ? '보스전 시작' : '전투 시작';
  }

  function layoutCell() {
    if (S.screen !== 'shop') return;
    const wrap = $('#grid-wrap');
    if (!wrap) return;
    const avail = wrap.clientWidth - 12;
    let c = Math.floor(avail / 7) - 2;
    const desktop = window.innerWidth >= 900;
    c = Math.min(c, desktop ? 96 : 48);
    c = Math.max(c, 32);
    S.cell = c;
    document.documentElement.style.setProperty('--cell', c + 'px');
  }

  function renderGrid() {
    const run = S.run;
    const grid = $('#grid');
    const u = G.UNLOCKS[run.level];
    const occ = G.occMap(run.items);
    const sel = S.sel;
    const placing = sel && sel.mode === 'place';
    const valid = {};
    if (placing) {
      const ps = G.placements(run.items, sel.id, sel.rot, run.level, sel.uid);
      for (const [x, y] of ps) {
        const d = ITEMS[sel.id];
        const [w, h] = G.dims(d, sel.rot);
        for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) valid[(x + xx) + ',' + (y + yy)] = true;
      }
    }
    // 상점 아이템을 고르면 최적 자리를 금빛으로 표시
    let hintCells = null, hintSpot = null;
    if (sel && sel.src === 'shop') {
      hintSpot = bestSpot(run, sel.id);
      if (hintSpot) {
        hintCells = {};
        const hd = ITEMS[sel.id];
        const sc = G.shapeCells(hd, hintSpot.rot);
        for (const [cx, cy] of sc.cells) hintCells[(hintSpot.x + cx) + ',' + (hintSpot.y + cy)] = true;
      }
    }
    S.hintSpot = hintSpot;
    grid.style.gridTemplateColumns = `repeat(${u.w}, var(--cell))`;
    let html = '';
    for (let y = 0; y < u.h; y++) {
      for (let x = 0; x < u.w; x++) {
        let cls = 'cell empty';
        if (placing && valid[x + ',' + y]) cls += ' valid';
        if (hintCells && hintCells[x + ',' + y]) cls += ' hint';
        html += `<div class="${cls}" data-x="${x}" data-y="${y}"></div>`;
      }
    }
    grid.innerHTML = html;
    // 아이템 배치
    const syn = G.synergy(run.items);
    const fopts = G.forgeOptions(run.items);
    const forgeUids = new Set();
    for (const o of fopts) { forgeUids.add(o.a.uid); forgeUids.add(o.b.uid); }
    for (const it of run.items) {
      const d = ITEMS[it.id];
      const [w, h] = G.dims(d, it.rot);
      const el = document.createElement('div');
      el.className = 'item rarity-' + d.rarity + (sel && sel.uid === it.uid ? ' selected' + (sel.mode === 'place' ? ' placing' : '') : '');
      el.dataset.uid = it.uid;
      el.style.left = (it.x * S.cell + 2) + 'px';
      el.style.top = (it.y * S.cell + 2) + 'px';
      el.style.width = (w * S.cell - 4) + 'px';
      el.style.height = (h * S.cell - 4) + 'px';
      el.style.setProperty('--tag', TAG_COLORS[d.tag] || '#8d949c');
      el.innerHTML = `<img alt="${d.name}" src="${PF.asset(it.id)}" draggable="false"><span class="tagbar"></span>` +
        ((it.up || 0) > 0 ? `<span class="up-badge">＋${it.up}</span>` : '');
      if (d.shape) {
        el.classList.add('poly');
        el.style.clipPath = 'polygon(' + G.polyPoints(d, it.rot) + ')';
        el.style.webkitClipPath = el.style.clipPath;
        const cw = w * S.cell - 4, ch = h * S.cell - 4;
        const size = Math.max(w, h) * S.cell - 4;
        const img = el.querySelector('img');
        img.style.position = 'absolute';
        img.style.width = size + 'px';
        img.style.height = size + 'px';
        img.style.left = ((cw - size) / 2) + 'px';
        img.style.top = ((ch - size) / 2) + 'px';
        img.style.transform = it.rot ? 'rotate(' + (it.rot * 90) + 'deg)' : 'none';
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'poly-line');
        svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
        svg.setAttribute('preserveAspectRatio', 'none');
        svg.innerHTML = `<polygon points="${G.polyRaw(d, it.rot)}" />`;
        el.appendChild(svg);
      } else if (w > h) {
        // 가로로 긴 아이템은 원화를 눕혀서 긴 축에 맞춘다
        const img = el.querySelector('img');
        const cw = w * S.cell - 4, ch = h * S.cell - 4;
        img.style.position = 'absolute';
        img.style.width = ch + 'px';
        img.style.height = cw + 'px';
        img.style.left = ((cw - ch) / 2) + 'px';
        img.style.top = ((ch - cw) / 2) + 'px';
        img.style.transform = 'rotate(90deg)';
      }
      // 별 표시
      if (d.stars && d.stars.length) {
        const stars = document.createElement('div');
        stars.className = 'stars';
        for (const st of d.stars) {
          const s = document.createElement('span');
          const dir = rotDir(st.dir, it.rot);
          const on = syn.starOn[it.uid] && syn.starOn[it.uid][dir];
          s.className = 'star ' + dir + (on ? ' on' : '');
          s.textContent = '★';
          s.title = st.label;
          stars.appendChild(s);
        }
        el.appendChild(stars);
      }
      if (syn.links.some(l => l.a === it.uid || l.b === it.uid)) el.classList.add('syn-active');
      if (forgeUids.has(it.uid)) el.classList.add('forge-ready');
      grid.appendChild(el);
    }
    drawSynergyLines(syn, fopts);
    // 선택한 특수형 아이템의 오목한 빈 칸을 표시
    if (sel && sel.src === 'grid') {
      const sit = run.items.find(i => i.uid === sel.uid);
      const sd = sit && ITEMS[sit.id];
      if (sd && sd.shape) {
        for (const [nx, ny] of G.notchCells(sd, sit.rot)) {
          const cx = sit.x + nx, cy = sit.y + ny;
          const cel = grid.querySelector(`.cell[data-x="${cx}"][data-y="${cy}"]`);
          if (cel) cel.classList.add('notch');
        }
      }
    }
  }

  function rotDir(dir, rot) {
    if (!rot) return dir;
    const order = ['N', 'E', 'S', 'W'];
    return order[(order.indexOf(dir) + rot) % 4];
  }

  function drawSynergyLines(syn, fopts) {
    const svg = $('#synergy-svg');
    const gridEl = $('#grid');
    const gw = gridEl.offsetWidth, gh = gridEl.offsetHeight;
    svg.style.left = (gridEl.offsetLeft) + 'px';
    svg.style.top = (gridEl.offsetTop) + 'px';
    svg.style.width = gw + 'px';
    svg.style.height = gh + 'px';
    svg.setAttribute('viewBox', `0 0 ${gw} ${gh}`);
    const run = S.run;
    const byUid = {};
    for (const it of run.items) byUid[it.uid] = it;
    const c = S.cell;
    let paths = '';
    for (const l of syn.links) {
      const a = byUid[l.a], b = byUid[l.b];
      if (!a || !b) continue;
      const ca = itemCenter(a, c), cb = itemCenter(b, c);
      const mx = (ca.x + cb.x) / 2 + (Math.random() - 0.5) * 2;
      const my = (ca.y + cb.y) / 2;
      paths += `<path class="syn-line" d="M${ca.x} ${ca.y} Q${mx} ${my} ${cb.x} ${cb.y}" stroke-dasharray="4 4"/>`;
      paths += `<circle cx="${cb.x}" cy="${cb.y}" r="1.8" fill="#ffe9a8"/>`;
    }
    for (const o of (fopts || [])) {
      const a = byUid[o.a.uid], b = byUid[o.b.uid];
      if (!a || !b) continue;
      const ca = itemCenter(a, c), cb = itemCenter(b, c);
      paths += `<path class="forge-link" d="M${ca.x} ${ca.y} L${cb.x} ${cb.y}"/>`;
    }
    svg.innerHTML = `<defs><linearGradient id="goldGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffe9a8"/><stop offset="60%" stop-color="#f0b93c"/>
      <stop offset="100%" stop-color="#c07d15"/></linearGradient></defs>` + paths;
  }

  function itemCenter(it, c) {
    const d = ITEMS[it.id];
    const [w, h] = G.dims(d, it.rot);
    return { x: (it.x + w / 2) * c, y: (it.y + h / 2) * c };
  }

  function renderStorage() {
    const run = S.run;
    const box = $('#storage');
    box.innerHTML = '';
    const slots = Math.max(6, run.storage.length + 1);
    for (let i = 0; i < slots; i++) {
      const it = run.storage[i];
      const d = document.createElement('div');
      if (it) {
        const def = ITEMS[it.id];
        d.className = 'slot filled';
        d.dataset.storage = i;
        d.innerHTML = `<img alt="${def.name}" src="${PF.asset(it.id)}" draggable="false">`;
        if (S.sel && S.sel.src === 'storage' && S.sel.index === i) d.style.outline = '2px solid #f0d27a';
      } else {
        d.className = 'slot';
        d.innerHTML = '<span class="empty-mark">·</span>';
      }
      box.appendChild(d);
    }
    const btn = $('#btn-store-all');
    if (btn) {
      if (!run.storage.length) btn.style.display = 'none';
      else {
        const fit = run.storage.filter(it => G.autoPlace(run.items, it.id, run.level, it.rot)).length;
        btn.style.display = '';
        btn.disabled = !fit;
        btn.textContent = fit ? '전부 배치 ' + fit : '자리 없음';
      }
    }
  }

  function renderShopCards() {
    const run = S.run;
    const box = $('#shop-cards');
    box.innerHTML = '';
    const owned = new Set(run.items.map(i => i.id).concat(run.storage.map(i => i.id)));
    run.shop.forEach((o, i) => {
      const d = ITEMS[o.id];
      const el = document.createElement('div');
      el.className = 'shop-card' + (run.gold >= o.price ? ' afford' : '') +
        (o.locked ? ' locked' : '') + (o.sold ? ' sold' : '') +
        (S.sel && S.sel.src === 'shop' && S.sel.index === i ? ' selected' : '');
      el.dataset.shop = i;
      const rec = RECIPES.find(r => (r.a === o.id && owned.has(r.b)) || (r.b === o.id && owned.has(r.a)));
      const partner = rec ? ITEMS[rec.a === o.id ? rec.b : rec.a].name : '';
      el.innerHTML = `
        <div class="thumb"><img alt="${d.name}" src="${PF.asset(o.id)}" draggable="false">
          <span class="tagline" style="background:${TAG_COLORS[d.tag] || '#8d949c'}"></span>
          ${o.sale ? '<span class="badge">세일</span>' : ''}
          ${rec ? `<span class="fgbadge" title="${partner}와(과) 합성 가능">⚒</span>` : ''}
          ${cardDeltaChip(o.id)}</div>
        <div class="nm">${d.name}</div>
        <div class="st">${statline(d)}</div>
        <div class="pr num">◈ ${o.price}</div>`;
      box.appendChild(el);
    });
    if (!run.shop.length) box.innerHTML = '<div class="shop-empty">상점이 비었다</div>';
  }

  function statline(d) {
    const s = d.stats || {};
    if (s.dmg && s.cd && !s.once) return `${s.dmg} · ${s.cd}초`;
    if (s.crit && s.gold) return `치명 +${Math.round(s.crit * 100)}%·◈+${s.gold}`;
    if (s.gold && !s.dmg) return `◈+${s.gold}`;
    if (s.crit) return `치명 +${Math.round(s.crit * 100)}%`;
    if (s.once && s.dmg) return `한번 ${s.dmg}`;
    if (s.block && s.dodge) return `방어 ${s.block}·회피 ${Math.round(s.dodge * 100)}%`;
    if (s.block && s.maxHp) return `방어 ${s.block}·체력 ${s.maxHp}`;
    if (s.block) return `방어 ${s.block}`;
    if (s.heal && s.cd) return `회복 ${s.heal}·${s.cd}초`;
    if (s.heal) return `회복 ${s.heal}`;
    if (s.maxHp) return `체력 +${s.maxHp}`;
    if (s.mana) return `마나 +${s.mana}`;
    if (s.regen) return `재생 ${s.regen}`;
    return '패시브';
  }

  function renderRecipes() {
    const run = S.run;
    const box = $('#recipe-panel');
    const owned = new Set(run.items.map(i => i.id).concat(run.storage.map(i => i.id)));
    const hints = RECIPES.filter(r => owned.has(r.a) || owned.has(r.b)).slice(0, 3);
    if (!hints.length) { box.style.display = 'none'; return; }
    box.style.display = '';
    const rows = hints.map(r => {
      const hasA = owned.has(r.a), hasB = owned.has(r.b);
      const out = ITEMS[r.into];
      return `<div class="rec-item">
        <span>${ITEMS[r.a].name} <span class="forge-arrow">+</span> ${ITEMS[r.b].name}</span>
        <b style="color:${hasA && hasB ? '#ffe6a8' : '#7d6e5c'}">${hasA && hasB ? '합성 가능' : (hasA ? ITEMS[r.b].name + ' 필요' : ITEMS[r.a].name + ' 필요')}</b>
      </div>`;
    }).join('');
    box.innerHTML = `<div class="panel-head"><h3>합성 목표</h3><span class="meta">${hints.length}개</span></div>
      <div style="padding:4px 10px 8px">${rows}</div>`;
  }

  function renderForgeStrip() {
    const run = S.run;
    const strip = $('#forge-strip');
    const fab = $('#forge-fab');
    const opts = G.forgeOptions(run.items);
    if (!opts.length) {
      strip.classList.remove('show'); strip.innerHTML = '';
      if (fab) fab.classList.remove('show');
      return;
    }
    const o = opts[0];
    const out = ITEMS[o.recipe.into];
    strip.classList.add('show');
    strip.innerHTML = `<span>합성 가능</span>
      <b style="color:#ffe6a8">${ITEMS[o.a.id].name} + ${ITEMS[o.b.id].name} → ${out.name}</b>
      <button class="btn small primary" id="btn-forge">합성</button>`;
    $('#btn-forge').onclick = () => doForge(o);
    if (fab) {
      fab.classList.add('show');
      fab.innerHTML = `⚒ <b>${out.name}</b>` + (opts.length > 1 ? ` <span>+${opts.length - 1}</span>` : '');
      fab.onclick = () => {
        if (opts.length === 1) { doForge(opts[0]); return; }
        showForgeChooser(opts);
      };
    }
  }

  function showForgeChooser(opts) {
    const rows = opts.map((o, i) => {
      const out = ITEMS[o.recipe.into];
      return `<div class="rec-item" style="align-items:center;gap:8px;display:flex;cursor:pointer" data-fo="${i}">
        <img src="${PF.asset(o.recipe.into)}" alt="" style="width:32px;height:32px;border-radius:4px;border:1px solid rgba(201,162,39,.4)">
        <span style="flex:1;text-align:left">${ITEMS[o.a.id].name} + ${ITEMS[o.b.id].name}<br>
          <b style="color:#ffe6a8">→ ${out.name}</b></span></div>`;
    }).join('');
    modal(`<h3>어떤 것을 합성할까</h3>${rows}
      <div class="btn-row"><button class="btn" data-close>닫기</button></div>`);
    document.querySelectorAll('[data-fo]').forEach(el => {
      el.onclick = () => { closeModal(); doForge(opts[+el.dataset.fo]); };
    });
  }

  function doForge(o) {
    const run = S.run;
    const a = o.a, b = o.b;
    const idxA = run.items.findIndex(i => i.uid === a.uid);
    const idxB = run.items.findIndex(i => i.uid === b.uid);
    if (idxA < 0 || idxB < 0) return;
    const pa = { x: a.x, y: a.y, rot: a.rot };
    run.items.splice(Math.max(idxA, idxB), 1);
    run.items.splice(Math.min(idxA, idxB), 1);
    const uid = G.nextUid();
    let placed = null;
    const outDef = ITEMS[o.recipe.into];
    const rots = outDef.shape ? [0, 1, 2, 3] : [0, 1];
    for (const rot of rots) {
      if (G.canPlace(run.items, o.recipe.into, rot, pa.x, pa.y, run.level)) { placed = { x: pa.x, y: pa.y, rot }; break; }
    }
    if (!placed) {
      const ap = G.autoPlace(run.items, o.recipe.into, run.level);
      if (ap) placed = ap;
    }
    if (placed) run.items.push({ uid, id: o.recipe.into, x: placed.x, y: placed.y, rot: placed.rot });
    else run.storage.push({ uid, id: o.recipe.into, rot: 0 });
    run.stats.forged++;
    if (run.relics.includes('corrupt_anvil')) run.forgeAtk = (run.forgeAtk || 0) + 1;
    if (!run.trial) {
      S.meta.stats = S.meta.stats || { forged: 0, wins: 0, victories: 0, runs: 0 };
      S.meta.stats.forged = (S.meta.stats.forged || 0) + 1;
      checkAchievements();
    }
    const rel = relicFx(run);
    const forgeHp = RELICS.find(r => r.id === 'anvil');
    if (run.relics.includes('anvil')) { run.hp += 10; }
    discover(o.recipe.into);
    discoverRecipe(o.recipe.into);
    A.play('forge');
    merchantOverride = sayOf(SAY.forgeDone);
    toast(`<b>${o.recipe.into === null ? '' : ITEMS[o.recipe.into].name}</b> 합성 완료`, 'gold');
    S.sel = null;
    renderShop();
  }

  /* ── 상세 패널 ────────────────────────────── */
  function shapeMini(d) {
    if (!d.shape) return '';
    const w = d.shape[0].length, h = d.shape.length;
    let cells = '';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      cells += d.shape[y][x] === '.' ? '<i class="ms off"></i>' : '<i class="ms on"></i>';
    }
    return `<div class="mini-shape" style="grid-template-columns:repeat(${w},9px)">${cells}</div>`;
  }

  function itemInfoHTML(id, extra) {
    const d = ITEMS[id];
    const s = d.stats || {};
    const bits = [];
    if (s.dmg) bits.push(`공격력 <b>${s.dmg}</b>`);
    if (s.cd) bits.push(`쿨다운 <b>${s.cd}초</b>`);
    if (s.st) bits.push(`스태미나 <b>${s.st}</b>`);
    if (s.block) bits.push(`방어도 <b>${s.block}</b>`);
    if (s.heal) bits.push(`회복 <b>${s.heal}</b>`);
    if (s.maxHp) bits.push(`최대 체력 <b>+${s.maxHp}</b>`);
    if (s.regen) bits.push(`재생 <b>${s.regen}/초</b>`);
    if (s.mana) bits.push(`마나 <b>+${s.mana}</b>`);
    if (s.crit) bits.push(`치명타 <b>+${Math.round(s.crit * 100)}%</b>`);
    if (s.dodge) bits.push(`회피 <b>+${Math.round(s.dodge * 100)}%</b>`);
    if (s.lifesteal) bits.push(`흡혈 <b>${s.lifesteal}</b>`);
    if (s.pierce) bits.push(`방어 무시 <b>${Math.round(s.pierce * 100)}%</b>`);
    if (s.stun) bits.push(`기절 <b>${s.stun}초</b>`);
    if (s.thorns) bits.push(`반사 <b>${s.thorns}</b>`);
    if (s.poison) bits.push(`중독 <b>${s.poison}</b>`);
    if (s.burn) bits.push(`화상 <b>${s.burn}</b>`);
    if (s.bleed) bits.push(`출혈 <b>${s.bleed}</b>`);
    if (s.arc) bits.push(`번개 <b>+${s.arc}</b>`);
    if (s.barrier) bits.push(`마나당 방어도 <b>+${s.barrier}</b>`);
    if (s.barrierPotion) bits.push(`물약 시 방어도 <b>+${s.barrierPotion}</b>`);
    if (s.gold) bits.push(`전투 골드 <b>+${s.gold}</b>`);
    if (s.magic) bits.push(`<b>마법</b>`);
    if (s.once) bits.push(`<b>1회성</b>`);
    const stars = (d.stars || []).map(st =>
      `<span class="${extra && extra.on && extra.on[st.dir] ? 'on' : ''}">★ ${DIR_KO[st.dir]} ${TAGS[st.tag] || '아무'} → ${st.label}</span>`).join('<br>');
    const byDir = {};
    for (const st of (d.stars || [])) byDir[st.dir] = st;
    const starMap = (d.stars && d.stars.length) ? `<div class="star-map">
      ${['N', 'E', 'S', 'W'].map(dr => {
        const st = byDir[dr];
        const ch = { N: '↑', E: '→', S: '↓', W: '←' }[dr];
        return `<div class="sm ${dr.toLowerCase()} ${st ? 'on' : ''}">${st ? (TAGS[st.tag] || '아무') : ch}</div>`;
      }).join('')}
      <div class="sm center"><img src="${PF.asset(id)}" alt=""></div></div>` : '';
    const craft = RECIPES.filter(r => r.a === id || r.b === id).map(r => {
      const nm = x => S.meta.codex[x] ? ITEMS[x].name : '???';
      const out = S.meta.recipes[r.into] ? ITEMS[r.into].name : '???';
      return `${nm(r.a)} + ${nm(r.b)} → <b style="color:#ffe6a8">${out}</b>`;
    });
    const craftHTML = craft.length ? `<div class="detail-craft">합성 · ${craft.join('<br>')}</div>` : '';
    return `
      <div class="detail-body">
        <img class="detail-art" src="${PF.asset(id)}" alt="">
        <div>
          <div class="detail-name">${d.name}</div>
          <div class="detail-tags"><span class="tag" style="color:${RARITY[d.rarity].color};border-color:${RARITY[d.rarity].color}66">${RARITY[d.rarity].name}</span>
            <span class="tag">${TAGS[d.tag]}</span><span class="tag">${shapeLabel(d)}</span>${shapeMini(d)}${d.hunter ? `<span class="tag hunter-only">${CLASSES.hunter.name} 전용</span>` : ''}${d.abyss ? '<span class="tag abyss-only">심연 전용</span>' : ''}</div>
          <div class="detail-stats num">${bits.join('')}</div>
        </div>
      </div>
      ${(starMap || stars) ? `<div class="detail-syn">${starMap}${stars ? `<div class="detail-stars">${stars}</div>` : ''}</div>` : ''}
      ${craftHTML}
      <div class="detail-desc">${d.desc}</div>`;
  }

  function shapeLabel(d) {
    if (!d.shape) return G.dims(d, 0)[0] + '×' + G.dims(d, 0)[1];
    const n = d.shape.join('').split('').filter(c => c !== '.').length;
    return n + '칸 특수형';
  }

  function renderDetail() {
    const panel = $('#detail');
    const sel = S.sel;
    if (sel) hideTip();
    if (!sel) { closeDetail(); return; }
    const run = S.run;
    let html = '';
    if (sel.src === 'shop') {
      const o = run.shop[sel.index];
      if (!o) { S.sel = null; closeDetail(); return; }
      html = itemInfoHTML(o.id) + `
        <div class="bag-mini-wrap"><span>최적 자리</span>${bagMiniHTML(run, o.id, S.hintSpot)}
          <b class="mini-gain">${S.hintSpot ? '방어·피해 +' + (S.hintSpot.gain > 0 ? S.hintSpot.gain.toFixed(1) : '0') : '자리 없음'}</b></div>
        <div class="detail-actions">
          <button class="btn primary" id="d-buy" ${run.gold < o.price ? 'disabled' : ''}>구매 ◈${o.price}</button>
          <button class="btn" id="d-lock">${o.locked ? '잠금 해제' : '잠금'}</button>
        </div>
        ${shopComboHTML(o.id)}
        ${compareHTML(o.id)}
        <div class="detail-hint">구매하면 가방의 <b>금빛 최적 자리</b>에 바로 놓입니다.${S.hintSpot ? '' : ' (지금은 놓을 자리가 없습니다)'}</div>`;
    } else if (sel.src === 'storage') {
      const it = run.storage[sel.index];
      if (!it) { S.sel = null; closeDetail(); return; }
      html = itemInfoHTML(it.id) + `
        <div class="detail-actions">
          <button class="btn primary" id="d-place">배치하기</button>
          <button class="btn danger" id="d-sell">판매 ◈${sellPrice(run, it.id)}</button>
        </div>
        ${compareHTML(it.id)}`;
    } else if (sel.src === 'grid') {
      const it = run.items.find(i => i.uid === sel.uid);
      if (!it) { S.sel = null; closeDetail(); return; }
      const syn = G.synergy(run.items);
      if (sel.mode === 'place') {
        html = itemInfoHTML(it.id) + `
          <div class="detail-actions">
            <button class="btn primary" id="d-rot">회전</button>
            <button class="btn" id="d-cancel">취소</button>
          </div>
          <div class="detail-hint">금빛으로 빛나는 칸을 누르세요.</div>`;
      } else {
        const up = it.up || 0;
        const ucost = G.upgradeCost(it.id, up);
        const ub = G.upBonus(it.id, up);
        const unext = G.upBonus(it.id, Math.min(G.UP_MAX, up + 1));
        const gainTxt = ['dmg', 'block', 'heal', 'maxHp'].filter(k => (unext[k] || 0) > (ub[k] || 0))
          .map(k => ({ dmg: '공격 +', block: '방어 +', heal: '회복 +', maxHp: '체력 +' })[k] + (unext[k] - (ub[k] || 0))).join(' · ');
        const upRow = `<div class="up-row">
          <span class="up-lv">모루 강화 <b>${up} / ${G.UP_MAX}</b>${gainTxt ? ` <i>다음 ${gainTxt}</i>` : ''}</span>
          ${up < G.UP_MAX
            ? `<button class="btn small up-btn${run.gold < ucost ? ' short' : ''}" id="d-up">강화 ◈${ucost}</button>`
            : '<span class="up-max">최대</span>'}
        </div>`;
        html = itemInfoHTML(it.id, { on: syn.starOn[it.uid] }) + upRow + `
          <div class="detail-actions">
            <button class="btn primary" id="d-move">위치 이동</button>
            <button class="btn" id="d-store">보관함</button>
            <button class="btn danger" id="d-sell">판매 ◈${sellPrice(run, it.id)}</button>
          </div>`;
      }
    }
    panel.innerHTML = html;
    panel.classList.add('show');
    document.body.classList.add('has-detail');
    bindDetail();
  }

  function closeDetail() {
    const p = $('#detail');
    p.classList.remove('show');
    p.innerHTML = '';
    document.body.classList.remove('has-detail');
  }

  /* 가방 미니맵: 상세 안에서 최적 자리를 눈으로 보여준다 */
  function bagMiniHTML(run, id, spot, rot) {
    const u = G.UNLOCKS[run.level];
    const occ = G.occMap(run.items);
    const hint = {};
    if (spot && id) {
      const sc = G.shapeCells(ITEMS[id], rot != null ? rot : spot.rot);
      for (const [cx, cy] of sc.cells) hint[(spot.x + cx) + ',' + (spot.y + cy)] = true;
    }
    let cells = '';
    for (let y = 0; y < u.h; y++) {
      for (let x = 0; x < u.w; x++) {
        const it = occ.get(x + ',' + y);
        const d = it ? ITEMS[it.id] : null;
        const col = d ? (TAG_COLORS[d.tag] || '#8d949c') : 'rgba(255,255,255,.05)';
        const cls = 'bm-cell' + (it ? ' filled' : '') + (hint[x + ',' + y] ? ' hint' : '');
        cells += `<i class="${cls}" style="--c:${col}"></i>`;
      }
    }
    return `<div class="bag-mini" style="grid-template-columns:repeat(${u.w},12px)">${cells}</div>`;
  }

  function shopComboHTML(id) {
    const run = S.run;
    const owned = run.items.concat(run.storage).map(i => i.id);
    const now = RECIPES.filter(r => (r.a === id && owned.includes(r.b)) || (r.b === id && owned.includes(r.a)));
    if (!now.length) return '';
    const rows = now.map(r => `${ITEMS[r.a === id ? r.b : r.a].name} → <b style="color:#ffe6a8">${ITEMS[r.into].name}</b>`).join('<br>');
    return `<div class="detail-craft now">지금 바로 합성 가능 · ${rows}</div>`;
  }

  /* 아이템을 가방에 넣었을 때의 변화량 (가장 좋은 자리 기준) */
  function compareInfo(id, limit) {
    const run = S.run;
    if (!run) return null;
    const d = ITEMS[id];
    const cur = bagParts(run);
    const rots = d.shape ? [0, 1, 2, 3] : (d.w !== d.h ? [0, 1] : [0]);
    const tmp = { uid: '__cmp', id, x: 0, y: 0, rot: 0 };
    const cap = limit || 28;
    let best = null, tries = 0;
    for (const rot of rots) {
      for (const [x, y] of G.placements(run.items, id, rot, run.level)) {
        if (tries++ > cap) break;
        tmp.x = x; tmp.y = y; tmp.rot = rot;
        run.items.push(tmp);
        const p = bagParts(run);
        run.items.pop();
        const sc = p.dps * 2 + Math.min(p.block, 55) * 0.34 + p.hp * 0.045 + p.stars * 1.7;
        if (!best || sc > best.sc) best = { sc, p };
      }
      if (tries > cap) break;
    }
    if (!best) return { room: false, bits: [], good: false };
    const dd = best.p.dps - cur.dps;
    const db = PF.battle.mitigation(best.p.block, 0) * 100 - PF.battle.mitigation(cur.block, 0) * 100;
    const ds = best.p.stars - cur.stars;
    const dh = best.p.hp - cur.hp;
    const bits = [];
    if (Math.abs(dd) >= 0.05) bits.push(`피해 ${dd > 0 ? '+' : ''}${dd.toFixed(1)}/초`);
    if (Math.abs(db) >= 0.5) bits.push(`방어 ${db > 0 ? '+' : ''}${Math.round(db)}%`);
    if (ds) bits.push(`시너지 ${ds > 0 ? '+' : ''}${ds}`);
    if (dh) bits.push(`체력 ${dh > 0 ? '+' : ''}${dh}`);
    return { room: true, bits, good: dd > 0.05 || ds > 0 || db > 0.5, dd, ds, db, dh, score: best.sc };
  }

  function compareHTML(id) {
    const c = compareInfo(id);
    if (!c) return '';
    if (!c.room) return `<div class="compare bad">지금 가방에는 자리가 없습니다</div>`;
    const bits = c.bits.length ? c.bits : ['별다른 이득 없음'];
    return `<div class="compare ${c.good ? 'good' : ''}">가방 대비 · ${bits.join(' · ')}</div>`;
  }

  /* 상점 카드 위의 한 줄 손익 배지 */
  function cardDeltaChip(id) {
    const c = compareInfo(id, 12);
    if (!c || !c.room) return '';
    if (c.dd > 0.05) return `<span class="delta up">▲${c.dd.toFixed(1)}</span>`;
    if (c.ds > 0) return `<span class="delta up">★+${c.ds}</span>`;
    if (c.db > 0.5) return `<span class="delta up">▲방어${Math.round(c.db)}%</span>`;
    if (c.dd < -0.1) return `<span class="delta down">▼${Math.abs(c.dd).toFixed(1)}</span>`;
    return '';
  }

  function bindDetail() {
    const sel = S.sel;
    if (!sel) return;
    const run = S.run;
    const on = (id, fn) => { const e = document.getElementById(id); if (e) e.onclick = fn; };
    on('d-buy', () => buyShop(sel.index));
    on('d-lock', () => { const o = run.shop[sel.index]; o.locked = !o.locked; renderShop(); });
    on('d-place', () => { sel.mode = 'place'; sel.uid = null; sel.rot = run.storage[sel.index].rot || 0; renderGrid(); renderDetail(); });
    on('d-move', () => { sel.mode = 'place'; sel.rot = run.items.find(i => i.uid === sel.uid).rot; renderGrid(); renderDetail(); });
    on('d-up', () => upgradeItem(sel.uid));
    on('d-rot', () => { sel.rot = G.nextRot(ITEMS[sel.id], sel.rot); renderGrid(); renderDetail(); });
    on('d-cancel', () => { sel.mode = 'info'; renderGrid(); renderDetail(); });
    on('d-store', () => {
      const i = run.items.findIndex(x => x.uid === sel.uid);
      if (i >= 0) { const it = run.items.splice(i, 1)[0]; run.storage.push({ uid: it.uid, id: it.id, rot: 0 }); }
      S.sel = null; renderShop(); A.play('ui');
    });
    on('d-sell', () => {
      const price = sel.src === 'storage'
        ? sellPrice(run, run.storage[sel.index].id)
        : sellPrice(run, run.items.find(i => i.uid === sel.uid).id);
      if (sel.src === 'storage') run.storage.splice(sel.index, 1);
      else { const i = run.items.findIndex(x => x.uid === sel.uid); run.items.splice(i, 1); }
      run.gold += price;
      if (run.qlog) run.qlog.sells = (run.qlog.sells || 0) + 1;
      S.sel = null; A.play('coin'); toast('◈ ' + price + ' 획득');
      merchantOverride = sayOf(SAY.sell);
      renderShop();
    });
  }

  function upgradeItem(uid) {
    const run = S.run;
    const it = run.items.find(i => i.uid === uid);
    if (!it) return;
    const up = it.up || 0;
    if (up >= G.UP_MAX) return;
    const cost = G.upgradeCost(it.id, up);
    if (run.gold < cost) { A.play('error'); toast('골드가 부족하다', 'warn'); return; }
    run.gold -= cost;
    it.up = up + 1;
    run.stats.upgrades = (run.stats.upgrades || 0) + 1;
    if (!run.trial) {
      S.meta.stats = S.meta.stats || { forged: 0, wins: 0, victories: 0, runs: 0 };
      S.meta.stats.upgrades = (S.meta.stats.upgrades || 0) + 1;
      S.meta.stats.maxUp = Math.max(S.meta.stats.maxUp || 0, it.up);
      S.meta.upTotal = (S.meta.upTotal || 0) + 1;
      checkAchievements();
    }
    A.play('forge');
    merchantOverride = sayOf(SAY.upgrade);
    toast(`<b>${ITEMS[it.id].name}</b> ＋${it.up} 강화`, 'gold');
    renderShop();
  }

  function buyShop(i) {
    const run = S.run;
    const o = run.shop[i];
    if (!o || o.sold) return;
    if (run.gold < o.price) { A.play('error'); toast('골드가 부족하다', 'warn'); return; }
    run.gold -= o.price;
    run.stats.goldSpent += o.price;
    o.sold = true;
    if (o.sale && run.qlog) run.qlog.saleBuys = (run.qlog.saleBuys || 0) + 1;
    const uid = G.nextUid();
    const ap = bestSpot(run, o.id) || G.autoPlace(run.items, o.id, run.level);
    if (ap) { run.items.push({ uid, id: o.id, x: ap.x, y: ap.y, rot: ap.rot, up: 0 }); }
    else { run.storage.push({ uid, id: o.id, rot: 0 }); toast('가방이 가득 차 보관함에 넣었습니다'); }
    discover(o.id);
    A.play('buy');
    merchantOverride = sayOf(SAY.buy);
    S.sel = null;
    renderShop();
  }

  /* ── 그리드 · 상점 상호작용 ──────────────── */
  function handleGridClick(x, y) {
    const run = S.run;
    const sel = S.sel;
    if (sel && sel.mode === 'place') {
      const ok = G.canPlace(run.items, sel.id, sel.rot, x, y, run.level, sel.uid);
      if (!ok) {
        const occItem = G.occMap(run.items).get(x + ',' + y);
        if (occItem && occItem.uid !== sel.uid) { selectGridItem(occItem.uid); }
        return;
      }
      if (sel.src === 'grid') {
        const it = run.items.find(i => i.uid === sel.uid);
        it.x = x; it.y = y; it.rot = sel.rot;
      } else if (sel.src === 'storage') {
        const it = run.storage.splice(sel.index, 1)[0];
        it.x = x; it.y = y; it.rot = sel.rot;
        run.items.push(it);
      } else if (sel.src === 'new') {
        const o = run.shop[sel.index];
        if (run.gold < o.price) { A.play('error'); toast('골드가 부족하다', 'warn'); return; }
        run.gold -= o.price; run.stats.goldSpent += o.price; o.sold = true;
        if (o.sale && run.qlog) run.qlog.saleBuys = (run.qlog.saleBuys || 0) + 1;
        run.items.push({ uid: G.nextUid(), id: o.id, x, y, rot: sel.rot });
        discover(o.id); A.play('buy');
      }
      // 다른 특수형의 오목 칸에 끼워 넣었는지
      try {
        const placed = run.items.find(i => G.cellsOf(i).some(([cx, cy]) => cx === x && cy === y));
        if (placed) {
          for (const other of run.items) {
            const od = ITEMS[other.id];
            if (!od.shape || other.uid === placed.uid) continue;
            const inNotch = G.notchCells(od, other.rot).some(([nx, ny]) => other.x + nx === x && other.y + ny === y);
            if (inNotch) {
              S.meta.stats = S.meta.stats || { forged: 0, wins: 0, victories: 0, runs: 0 };
              S.meta.stats.nested = (S.meta.stats.nested || 0) + 1;
              checkAchievements();
              break;
            }
          }
        }
      } catch (e) {}
      S.sel = null;
      A.play('ui');
      renderShop();
      return;
    }
    const occ = G.occMap(run.items).get(x + ',' + y);
    if (occ) selectGridItem(occ.uid);
    else { S.sel = null; closeDetail(); renderGrid(); }
  }

  function selectGridItem(uid) {
    S.sel = { src: 'grid', uid, id: S.run.items.find(i => i.uid === uid).id, mode: 'info', rot: 0 };
    renderGrid(); renderDetail(); A.play('ui');
  }

  /* ── 아이템 툴팁 ───────────────────────────── */
  let tipEl = null, tipTimer = null, tipHideTimer = null;
  function hideTip() {
    if (tipTimer) { clearTimeout(tipTimer); tipTimer = null; }
    if (tipHideTimer) { clearTimeout(tipHideTimer); tipHideTimer = null; }
    if (tipEl) { tipEl.remove(); tipEl = null; }
  }
  function hideTipSoon(ms) {
    if (tipHideTimer) clearTimeout(tipHideTimer);
    tipHideTimer = setTimeout(hideTip, ms || 1200);
  }
  function tipHTML(id, hint, up) {
    const d = ITEMS[id];
    const st = d.stats || {};
    const ub = G.upBonus(id, up || 0);
    const bits = [];
    if (st.dmg) bits.push('공격 <b>' + st.dmg + '</b>');
    if (st.cd) bits.push('쿨 <b>' + st.cd + '초</b>');
    if (st.block) bits.push('방어 <b>' + st.block + '</b>');
    if (st.heal) bits.push('회복 <b>' + st.heal + '</b>');
    if (st.maxHp) bits.push('체력 <b>+' + st.maxHp + '</b>');
    if (st.regen) bits.push('재생 <b>' + st.regen + '/초</b>');
    if (st.mana) bits.push('마나 <b>+' + st.mana + '</b>');
    if (st.crit) bits.push('치명 <b>+' + Math.round(st.crit * 100) + '%</b>');
    if (st.poison) bits.push('중독 <b>' + st.poison + '</b>');
    if (st.burn) bits.push('화상 <b>' + st.burn + '</b>');
    if (st.bleed) bits.push('출혈 <b>' + st.bleed + '</b>');
    if (st.arc) bits.push('번개 <b>+' + st.arc + '</b>');
    if (st.barrier) bits.push('마나당 방어 <b>+' + st.barrier + '</b>');
    if (st.barrierPotion) bits.push('물약 방어 <b>+' + st.barrierPotion + '</b>');
    if (up) bits.push('강화 <b>＋' + up + '</b>');
    if (ub.dmg) bits.push('강화 공격 <b>+' + ub.dmg + '</b>');
    if (ub.block) bits.push('강화 방어 <b>+' + ub.block + '</b>');
    if (ub.heal) bits.push('강화 회복 <b>+' + ub.heal + '</b>');
    if (ub.maxHp) bits.push('강화 체력 <b>+' + ub.maxHp + '</b>');
    const stars = (d.stars || []).map(x => '★ ' + DIR_KO[x.dir] + ' ' + (TAGS[x.tag] || '아무') + ' → ' + x.label).join('<br>');
    return `<div class="t-nm"><img src="${PF.asset(id)}" alt="">${d.name}</div>
      <div class="t-tag">${TAGS[d.tag]} · ${d.shape ? '특수형 ' + d.shape.join('').split('').filter(c => c !== '.').length + '칸' : d.w + '×' + d.h} · ${RARITY[d.rarity].name}</div>
      <div class="t-st">${bits.join(' · ') || '패시브'}</div>
      ${stars ? '<div class="t-star">' + stars + '</div>' : ''}
      <div class="t-hint">${hint || '탭하여 배치 · 길게 누르면 이 정보'}</div>`;
  }
  function showTip(el, id, hint, up) {
    hideTip();
    const d = document.createElement('div');
    d.className = 'item-tip';
    d.innerHTML = tipHTML(id, hint, up);
    document.body.appendChild(d);
    const r = el.getBoundingClientRect();
    const tw = d.offsetWidth, th = d.offsetHeight;
    let x = r.left + r.width / 2 - tw / 2;
    let y = r.top - th - 8;
    if (y < 8) y = r.bottom + 8;
    x = Math.max(6, Math.min(window.innerWidth - tw - 6, x));
    y = Math.max(6, Math.min(window.innerHeight - th - 6, y));
    d.style.left = x + 'px'; d.style.top = y + 'px';
    tipEl = d;
  }

  /* ── 드래그 배치 ──────────────────────────── */
  const drag = { active: false, pending: null, ghost: null, src: null, id: null, uid: null, rot: 0, moved: false };

  function startDrag(e, info, el) {
    if (S.screen !== 'shop' || !S.run) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag.pending = { x: e.clientX, y: e.clientY, info, el };
    drag.moved = false;
    drag.active = false;
  }

  function onPointerMove(e) {
    if (!drag.pending || drag.active) {
      if (drag.active && drag.ghost) {
        drag.ghost.style.left = (e.clientX - drag.ghostW / 2) + 'px';
        drag.ghost.style.top = (e.clientY - drag.ghostH - 24) + 'px';
      }
      return;
    }
    const dx = e.clientX - drag.pending.x, dy = e.clientY - drag.pending.y;
    if (Math.hypot(dx, dy) < 8) return;
    hideTip();
    beginDrag(e);
  }

  function beginDrag(e) {
    const p = drag.pending;
    const info = p.info;
    drag.active = true;
    drag.moved = true;
    drag.src = info.src;
    drag.uid = info.uid;
    drag.id = info.id;
    drag.rot = info.rot || 0;
    // 고스트
    const def = ITEMS[drag.id];
    const [w, h] = G.dims(def, drag.rot);
    const size = S.cell;
    drag.ghostW = w * size; drag.ghostH = h * size;
    const g = document.createElement('div');
    g.style.cssText = `position:fixed;z-index:80;pointer-events:none;width:${drag.ghostW}px;height:${drag.ghostH}px;
      border-radius:5px;overflow:hidden;opacity:.9;border:1px solid rgba(240,210,122,.9);
      box-shadow:0 10px 24px rgba(0,0,0,.7),0 0 18px rgba(255,180,70,.5);left:${e.clientX - drag.ghostW / 2}px;
      top:${e.clientY - drag.ghostH - 24}px;background:#0e0906`;
    if (def.shape) {
      g.style.border = 'none';
      g.style.background = 'transparent';
      g.style.clipPath = 'polygon(' + G.polyPoints(def, drag.rot) + ')';
      g.style.filter = 'drop-shadow(0 0 3px rgba(255,220,140,.9))';
    }
    g.innerHTML = `<img src="${PF.asset(drag.id)}" style="width:100%;height:100%;object-fit:cover">`;
    document.body.appendChild(g);
    drag.ghost = g;
    p.el.classList.add('dragging');

    S.sel = { src: drag.src, uid: drag.uid, index: info.index, id: drag.id, mode: 'place', rot: drag.rot };
    renderGrid();
    if (navigator.vibrate) { try { navigator.vibrate(8); } catch (_) {} }
  }

  function onPointerUp(e) {
    if (tipEl) hideTipSoon(1100);
    if (!drag.active) { drag.pending = null; return; }
    const g = drag.ghost;
    if (g) g.remove();
    drag.ghost = null;
    drag.active = false;
    const pending = drag.pending;
    drag.pending = null;
    if (pending && pending.el) pending.el.classList.remove('dragging');

    const el = document.elementFromPoint(e.clientX, e.clientY);
    const cell = el && el.closest ? el.closest('.cell') : null;
    if (cell && cell.classList.contains('valid')) {
      handleGridClick(+cell.dataset.x, +cell.dataset.y);
    } else {
      S.sel = null;
      closeDetail();
      renderGrid();
      renderStorage();
    }
    // 클릭 억제
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 60);
  }
  let suppressClick = false;
  document.addEventListener('click', e => {
    if (suppressClick) { e.stopPropagation(); e.preventDefault(); suppressClick = false; }
  }, true);
  document.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerup', onPointerUp);
  document.addEventListener('pointercancel', onPointerUp);

  function setupDrag() {
    $('#grid').addEventListener('pointerdown', e => {
      const el = e.target.closest('.item');
      if (!el) return;
      const uid = el.dataset.uid;
      const it = S.run && S.run.items.find(i => i.uid === uid);
      if (!it) return;
      startDrag(e, { src: 'grid', uid, id: it.id, rot: it.rot }, el);
      hideTip();
      tipTimer = setTimeout(() => { if (!drag.active) showTip(el, it.id, null, it.up); }, 460);
    });
    $('#storage').addEventListener('pointerdown', e => {
      const slot = e.target.closest('.slot.filled');
      if (!slot) return;
      const i = +slot.dataset.storage;
      const it = S.run.storage[i];
      if (!it) return;
      startDrag(e, { src: 'storage', index: i, id: it.id, rot: it.rot || 0 }, slot);
      hideTip();
      tipTimer = setTimeout(() => { if (!drag.active) showTip(slot, it.id); }, 460);
    });
    $('#grid').addEventListener('pointerover', e => {
      if (e.pointerType !== 'mouse' || drag.active) return;
      const el = e.target.closest('.item');
      if (!el) return;
      const from = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('.item') : null;
      if (from === el) return;
      const it = S.run && S.run.items.find(i => i.uid === el.dataset.uid);
      if (it) showTip(el, it.id, null, it.up);
    });
    $('#grid').addEventListener('pointerout', e => {
      if (e.pointerType !== 'mouse') return;
      const el = e.target.closest('.item');
      if (!el) return;
      const to = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('.item') : null;
      if (to === el) return;
      hideTip();
    });
    $('#storage').addEventListener('pointerover', e => {
      if (e.pointerType !== 'mouse' || drag.active) return;
      const slot = e.target.closest('.slot.filled');
      if (!slot) return;
      const it = S.run.storage[+slot.dataset.storage];
      if (it) showTip(slot, it.id);
    });
    $('#storage').addEventListener('pointerout', e => {
      if (e.pointerType !== 'mouse') return;
      if (e.target.closest('.slot.filled')) hideTip();
    });
    const sc = document.querySelector('.shop-main');
    if (sc) sc.addEventListener('scroll', hideTip, { passive: true });
  }

  /* ── 배틀 ─────────────────────────────────── */
  function startBattle() {
    const run = S.run;
    if (!run) return;
    let wave, def;
    if (run.trial) {
      def = ENEMIES[run.trialEnemy] || ENEMIES.golem;
      wave = { type: def.boss ? 'boss' : def.elite ? 'elite' : 'normal', enemies: [run.trialEnemy] };
    } else {
      wave = PF.actOf(run.act).waves[run.wave - 1];
      def = ENEMIES[run.nextEnemy || pickEnemy(run)];
    }
    S.sel = null; closeDetail();
    show('battle');
    if (wave.type === 'boss') A.play('boss');
    run.stats.battles++;
    PF.battleView.start(run, def, run.act, run.wave, (win, side) => onBattleEnd(win, side, wave));
  }

  function onBattleEnd(win, side, wave) {
    const run = S.run;
    run.hp = Math.max(1, Math.round(side.hp));
    if (run.trial) {
      run.stats.battles = (run.stats.battles || 0) + 1;
      run.hp = maxHpOf(run);
      rollShop(run);
      show('shop');
      renderShop();
      toast(win ? '연습 전투 승리 — 가방을 고쳐 보세요' : '연습 전투 패배 — 가방을 고쳐 보세요', win ? 'gold' : 'warn');
      return;
    }
    if (run.qlog) run.qlog.potions = (run.qlog.potions || 0) + (side.potionsUsed || 0);
    if (!win) { endRun(false); return; }
    run.stats.wins++;
    S.meta.stats = S.meta.stats || { forged: 0, wins: 0, victories: 0, runs: 0 };
    S.meta.stats.wins = (S.meta.stats.wins || 0) + 1;
    checkAchievements();
    const an = PF.actOf(run.act).anomaly;
    const ct = PF.contractsOf(run);
    const gold = 6 + run.wave * 2 + (wave.type === 'boss' ? 10 : wave.type === 'elite' ? 4 : 0) + relicFx(run).gold + ((an && an.goldBonus) || 0) + (CLASSES[run.cls].goldBonus || 0) + (side.goldBonus || 0);
    run.gold += gold;
    const healRate = Math.max(0, (run.asc >= 8 ? 0.12 : run.asc >= 5 ? 0.2 : 0.35) * (an && an.healMul != null ? an.healMul : 1) - ct.healDown);
    const heal = Math.round(maxHpOf(run) * healRate);
    run.hp = Math.min(maxHpOf(run), run.hp + heal);
    A.play('coin');
    if (wave.type === 'boss') {
      if (run.act >= 3) {
        const pool = relicPool(run);
        let got = null;
        if (pool.length) { got = pool[Math.floor(Math.random() * pool.length)]; run.relics.push(got.id); }
        showAbyssOffer(gold, heal, got);
        return;
      }
      showReward(gold);
      return;
    }
    run.wave++;
    toast(`승리 · ◈${gold} 획득, 체력 +${heal}`, 'gold');
    rollShop(run);
    show('shop');
    renderShop();
  }

  function relicPool(run) {
    return RELICS.filter(r => !run.relics.includes(r.id) && (!r.abyss || run.act >= 3) && (!r.forCls || r.forCls === run.cls));
  }

  function showReward(gold) {
    const run = S.run;
    const pool = relicPool(run);
    const pick = [];
    while (pick.length < 3 && pool.length) {
      const i = Math.floor(Math.random() * pool.length);
      pick.push(pool.splice(i, 1)[0]);
    }
    if (!pick.length) { advanceAct(); return; }
    $('#reward-gold').innerHTML = `보스 격파 · <b>◈${gold}</b> 획득`;
    $('#relic-list').innerHTML = pick.map(r => `
      <div class="panel relic-card" data-relic="${r.id}">
        <img class="relic-art" src="${PF.asset(r.art)}" alt="">
        <div><h3>${r.name}</h3><p>${r.desc}</p></div>
      </div>`).join('');
    $$('#relic-list .relic-card').forEach(el => {
      el.onclick = () => {
        run.relics.push(el.dataset.relic);
        A.play('relic');
        advanceAct();
      };
    });
    show('reward');
  }

  function advanceAct() {
    const run = S.run;
    run.act++;
    run.wave = 1;
    run.gold += 8;
    run.hp = Math.min(maxHpOf(run), run.hp + Math.round(maxHpOf(run) * (run.asc >= 8 ? 0.2 : run.asc >= 5 ? 0.3 : 0.45)));
    rollShop(run);
    show('shop');
    renderShop();
    toast(`${PF.actOf(run.act).name}에 들어섰다`, 'gold');
  }

  function endRun(victory) {
    const run = S.run;
    const depth = Math.max(0, run.act - 3);
    const entry = {
      date: Date.now(), cls: run.cls, act: Math.min(run.act, 3), wave: run.wave, depth,
      asc: run.asc || 0, daily: !!run.daily, victory,
      forged: run.stats.forged, battles: run.stats.battles, wins: run.stats.wins,
      relics: run.relics.length, contracts: (run.contracts || []).length, upgrades: run.stats.upgrades || 0,
      quests: (run.quests || []).filter(q => q.done).length, ms: Date.now() - run.stats.start,
      seed: run.seed || 0
    };
    const prevSame = S.meta.history.filter(e => e.seed === entry.seed && e !== entry);
    S.meta.history.unshift(entry);
    S.meta.history = S.meta.history.slice(0, 30);
    S.meta.stats = S.meta.stats || { forged: 0, wins: 0, victories: 0, runs: 0 };
    S.meta.stats.runs = (S.meta.stats.runs || 0) + 1;
    if (victory) S.meta.stats.victories = (S.meta.stats.victories || 0) + 1;
    if (run.daily) {
      const key = run.dailyKey || dailyKey();
      const score = (victory ? 1000 : 0) + depth * 100 + Math.min(run.act, 3) * 10 + run.wave;
      if (!S.meta.daily || S.meta.daily.key !== key || score > S.meta.daily.score) {
        S.meta.daily = { key, score, act: Math.min(run.act, 3), wave: run.wave, depth, victory, cls: run.cls };
      }
    }
    saveMeta();
    checkAchievements();
    S.run = null;
    saveRun();
    $('#end-title').textContent = victory
      ? (depth > 0 ? '심연에서 돌아왔다' : '모루가 다시 뜨겁다')
      : '가방이 바닥에 떨어졌다';
    $('#end-badge').textContent = (victory ? '완주' : '패배') + (run.asc ? ' · 승천 ' + run.asc : '') + (run.daily ? ' · 도전' : '');
    $('#end-badge').style.color = victory ? '#f0d27a' : '#c98a80';
    $('#end-portrait').src = PF.asset(CLASSES[run.cls].art);
    $('#end-sub').textContent = victory
      ? (depth > 0 ? `심연 ${depth}층까지 내려가고도 살아 돌아왔다.` : '재의 왕이 쓰러지고, 마지막 불씨가 다시 모루에 깃들었다.')
      : `${PF.actOf(run.act).name} · ${run.wave}웨이브에서 쓰러졌다.`;
    const mins = Math.max(1, Math.round((Date.now() - run.stats.start) / 60000));
    const where = depth > 0 ? `심연 ${depth}층` : PF.actOf(run.act).name.split(' · ')[0];
    $('#end-stats').innerHTML = `
      <div class="end-stat"><span>도달</span><b>${where} ${run.wave}웨이브</b></div>
      <div class="end-stat"><span>합성</span><b>${run.stats.forged}회${(run.stats.upgrades || 0) ? ' · 강화 ' + run.stats.upgrades : ''}</b></div>
      <div class="end-stat"><span>전투</span><b>${run.stats.wins}승 / ${run.stats.battles}전</b></div>
      <div class="end-stat"><span>유물</span><b>${run.relics.length}개 · ${mins}분</b></div>`;
    const scoreOf = e => (e.depth || 0) * 100 + Math.min(e.act, 3) * 10 + e.wave;
    const labelOf = e => (e.depth > 0 ? '심연 ' + e.depth + '층' : PF.actOf(e.act).name.split(' · ')[0]) + ' ' + e.wave + '웨이브';
    const bestEntry = prevSame.reduce((a, e) => (a && scoreOf(a) >= scoreOf(e) ? a : e), null);
    const mine = scoreOf(entry);
    const cmp = $('#end-seed-note');
    if (cmp) {
      if (prevSame.length) {
        cmp.style.display = '';
        const verdict = mine > scoreOf(bestEntry) ? ' · <b>최고 기록 갱신</b>'
          : mine === scoreOf(bestEntry) ? ' · 최고와 동률' : '';
        cmp.innerHTML = `같은 시드 ${prevSame.length + 1}번째 도전 · 이번 ${where} ${run.wave}웨이브 · 최고 ${labelOf(bestEntry)}${verdict}`;
      } else cmp.style.display = 'none';
    }
    S.lastRun = { cls: run.cls, asc: run.asc || 0, daily: !!run.daily, seed: run.seed || 0 };
    const seedBtn = $('#btn-end-seed');
    if (seedBtn) {
      seedBtn.style.display = '';
      seedBtn.onclick = () => {
        const L = S.lastRun;
        if (!L) return;
        if (L.daily) {
          S.run = newRun(L.cls, { asc: L.asc, daily: true, seed: L.seed });
          S.daily = false;
          rollShop(S.run);
          A.play('forge');
          show('shop');
          renderShop();
          maybeTutorial();
          toast(`같은 시드 · <b>#${String(L.seed).slice(-6)}</b> — 같은 상점과 적이 기다린다`, 'gold');
        } else startSeedRun(L.cls, L.asc, L.seed);
      };
    }
    show('end');
  }

  /* 심연 층 전리품 수여 */
  function grantAbyssReward(run) {
    const d = Math.max(1, run.act - 3);
    const rw = PF.abyssRewardOf(d);
    const got = [];
    if (!rw) return got;
    run.shopSize = rw.shopSize || 5;
    if (rw.gold) { run.gold += rw.gold; got.push('◈' + rw.gold); }
    if (rw.maxHp) { run.bonusHp = (run.bonusHp || 0) + rw.maxHp; run.hp += rw.maxHp; got.push('최대 체력 +' + rw.maxHp); }
    if (rw.freeReroll) { run.freeReroll = (run.freeReroll || 0) + rw.freeReroll; got.push('무료 리롤 ' + rw.freeReroll); }
    if (rw.shopSize) got.push('상점 ' + rw.shopSize + '칸');
    if (rw.relic) {
      for (let i = 0; i < rw.relic; i++) {
        const pool = relicPool(run);
        if (!pool.length) break;
        const r = pool[Math.floor(Math.random() * pool.length)];
        run.relics.push(r.id);
        got.push('유물 ' + r.name);
      }
    }
    if (rw.heal) {
      const amt = Math.round(maxHpOf(run) * rw.heal);
      run.hp = Math.min(maxHpOf(run), run.hp + amt);
      got.push('회복 +' + amt);
    }
    if (rw.item) {
      let id = rw.item;
      if (id === true) {
        const pool = SOLD_BASE.filter(x => !ITEMS[x].abyss && (!ITEMS[x].hunter || run.cls === 'hunter'));
        id = pool[Math.floor(Math.random() * pool.length)];
      }
      run.storage.push({ uid: G.nextUid(), id, rot: 0 });
      discover(id);
      got.push(ITEMS[id].name);
    }
    return got;
  }

  function showAbyssOffer(gold, heal, relic) {
    const run = S.run;
    const depth = Math.max(0, run.act - 3);
    const nextAct = run.act + 1;
    const an = PF.actOf(nextAct).anomaly;
    const pool = PF.CONTRACTS.slice();
    const picks = [];
    while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    let chosen = 0;
    modal(`<h3>${depth === 0 ? '재의 왕이 쓰러졌다' : '심연의 주인이 쓰러졌다'}</h3>
      <p>${depth === 0 ? '왕좌 아래에서 끝없이 이어지는 심연이 열린다.' : '더 깊은 어둠이 숨을 고른다.'}
      지금 내려가면 <b>${PF.actOf(nextAct).name}</b>이 기다립니다.</p>
      ${relic ? `<div class="reward-pick"><img src="${PF.asset(relic.art)}" alt=""><div><b>${relic.name}</b><br><span>${relic.desc}</span></div></div>` : ''}
      ${PF.abyssRewardOf(nextAct - 3) ? `<div class="loot-note">다음 층의 전리품 · <b>${PF.abyssRewardOf(nextAct - 3).name}</b><br><span>${PF.abyssRewardOf(nextAct - 3).desc}</span></div>` : ''}
      ${an ? `<div class="anomaly-note">다음 층의 변칙 · <b>${an.name}</b><br><span>${an.desc}</span></div>` : ''}
      <div class="contract-head">심연의 계약 <span>축복과 저주를 함께 받습니다</span></div>
      <div class="contract-list">${picks.map((c, i) => `
        <div class="contract-card${i === 0 ? ' sel' : ''}" data-ct="${i}">
          <b>${c.name}</b>
          <span class="bl">✦ ${c.bless}</span>
          <span class="cu">✖ ${c.curse}</span>
        </div>`).join('')}</div>
      <div class="asc-note">심연은 끝이 없습니다. 내려갈수록 적이 강해지고, 보상도 커집니다.<br>
      지금 멈추면 <b>완주</b>로 기록됩니다.</div>
      <div class="btn-row abyss-actions">
        <button class="btn primary" data-abyss="go">계약하고 내려간다</button>
        <button class="btn" data-abyss="stop">여정을 마친다</button>
      </div>`, null, true);
    const cards = Array.from(document.querySelectorAll('[data-ct]'));
    cards.forEach(el => {
      el.onclick = () => {
        chosen = +el.dataset.ct;
        cards.forEach(x => x.classList.toggle('sel', x === el));
        A.play('ui');
      };
    });
    document.querySelector('[data-abyss="go"]').onclick = () => {
      closeModal();
      const c = picks[chosen];
      run.contracts = run.contracts || [];
      if (c) {
        run.contracts.push(c.id);
        if (c.gold) run.gold += c.gold;
      }
      run.act++;
      run.wave = 1;
      run.gold += 12 + depth * 4;
      const loot = grantAbyssReward(run);
      const ct = PF.contractsOf(run);
      const anNow = PF.actOf(run.act).anomaly;
      const rate = Math.max(0, 0.45 * (anNow && anNow.healMul != null ? anNow.healMul : 1) - ct.healDown);
      run.hp = Math.min(maxHpOf(run), run.hp + Math.round(maxHpOf(run) * rate));
      rollShop(run);
      show('shop');
      renderShop();
      A.play('forge');
      toast(`<b>${PF.actOf(run.act).name}</b>에 발을 들였다`, 'gold');
      if (loot.length) toast(`전리품 · <b>${loot.join(' · ')}</b>`, 'gold');
      if (c) toast(`계약 · <b>${c.name}</b> — ${c.bless} / ${c.curse}`, 'gold');
    };
    document.querySelector('[data-abyss="stop"]').onclick = () => {
      closeModal();
      endRun(true);
    };
  }

  function showContracts() {
    const run = S.run;
    if (!run) return;
    const an = PF.actOf(run.act).anomaly;
    const rows = (run.contracts || []).map(id => {
      const c = PF.CONTRACTS.find(x => x.id === id);
      if (!c) return '';
      return `<div class="contract-row"><b>${c.name}</b><span class="bl">✦ ${c.bless}</span><span class="cu">✖ ${c.curse}</span></div>`;
    }).join('');
    modal(`<h3>심연의 계약</h3>
      ${an ? `<div class="anomaly-note">현재 변칙 · <b>${an.name}</b><br><span>${an.desc}</span></div>` : ''}
      <div class="contract-list">${rows || '<div class="rec-empty">아직 계약이 없다</div>'}</div>
      <div class="detail-hint">계약은 심연에 내려갈 때마다 하나씩 맺습니다. 축복과 저주가 함께 붙습니다.</div>
      <div class="btn-row"><button class="btn" data-close>닫기</button></div>`);
  }

  /* ── 타이틀 ───────────────────────────────── */
  function renderTitle() {
    const has = !!loadRun();
    $('#btn-continue').disabled = !has;
    const h = S.meta.history;
    const dl = $('#title-daily');
    if (dl) {
      const d = S.meta.daily;
      dl.textContent = d && d.key === dailyKey()
        ? `오늘의 도전 최고 · ${CLASSES[d.cls].name} ${d.depth > 0 ? '심연 ' + d.depth + '층' : PF.actOf(d.act).name.split(' · ')[0] + ' ' + d.wave + '웨이브'}`
        : '오늘의 도전 · 모두 같은 상점과 적';
    }
    if (!h.length) { $('#title-record').textContent = ''; return; }
    const wins = h.filter(e => e.victory).length;
    const bestDepth = Math.max(0, ...h.map(e => e.depth || 0));
    const bestAsc = h.filter(e => e.victory).reduce((n, e) => Math.max(n, e.asc || 0), 0);
    const last = h[0];
    const lastWhere = (last.depth > 0 ? '심연 ' + last.depth + '층' : PF.actOf(last.act).name.split(' · ')[0]) + ' ' + last.wave + '웨이브';
    const bits = [];
    if (wins) bits.push('완주 ' + wins + '회');
    if (bestAsc) bits.push('승천 ' + bestAsc + ' 완주');
    if (bestDepth) bits.push('최고 심연 ' + bestDepth + '층');
    bits.push('최근 ' + lastWhere);
    $('#title-record').textContent = bits.join(' · ');
  }

  const ASC_DESC = [
    '기본 난이도',
    '적 체력 +12%',
    '적 체력 +12% · 공격 +8%',
    '시작 골드 -4 · 리롤 +1골드',
    '보스 격노 임계 상향(체력 50%)',
    '전투 후 회복 35% → 20%',
    '정예·보스 체력 +18% · 방어도 +4',
    '모든 적 방어도 +4 · 적 공격속도 +10%',
    '모든 보스 두 번째 격노(체력 30%) · 전투 후 회복 12%'
  ];
  const ASC_MAX = ASC_DESC.length - 1;
  function renderAscBar() {
    const bar = $('#asc-bar');
    if (!bar) return;
    if (S.daily) {
      bar.innerHTML = `<div class="asc-daily"><b>오늘의 도전</b> · ${dailyKey()} · 모두 같은 상점과 적을 받습니다</div>`;
      return;
    }
    const bestAsc = (S.meta.history || []).filter(e => e.victory).reduce((n, e) => Math.max(n, e.asc || 0), 0);
    bar.innerHTML = `<div class="asc-row"><span class="asc-label">승천</span>
      <div class="asc-chips">${Array.from({ length: ASC_MAX + 1 }, (_, n) => n).map(n =>
        `<button class="asc-chip${S.asc === n ? ' on' : ''}${n > 0 && n > bestAsc + 1 ? ' locked' : ''}" data-asc="${n}">${n}</button>`).join('')}</div>
      <span class="asc-desc">${ASC_DESC[S.asc] || ASC_DESC[0]}</span></div>`;
    bar.querySelectorAll('[data-asc]').forEach(el => {
      el.onclick = () => {
        const n = +el.dataset.asc;
        if (n > 0 && n > bestAsc + 1) {
          A.play('error');
          toast(n === bestAsc + 2 ? `승천 ${n}은 <b>승천 ${n - 1} 완주</b> 후 열립니다` : `승천 ${n - 1}부터 차례로 완주해야 열립니다`, 'warn');
          return;
        }
        S.asc = n;
        S.meta.ascLast = S.asc;
        saveMeta();
        A.play('ui');
        renderAscBar();
      };
    });
  }

  function renderClassSelect() {
    renderAscBar();
    const cb = $('#class-trial-note');
    if (cb) cb.style.display = S.trial ? '' : 'none';
    $('#class-list').innerHTML = Object.entries(CLASSES).map(([k, c]) => `
      <div class="panel class-card" data-cls="${k}">
        <img class="class-portrait" src="${PF.asset(c.art)}" alt="">
        <div class="class-info">
          <h3>${c.name}</h3>
          <div class="tagline">${c.tagline}</div>
          <div class="passive">${c.passiveText}</div>
          <div class="class-stats"><span>체력 <b>${c.hp}</b></span><span>골드 <b>${c.gold}</b></span>${c.startLevel ? `<span>가방 <b>${G.UNLOCKS[c.startLevel].w}×${G.UNLOCKS[c.startLevel].h}</b></span>` : ''}</div>
          <div class="class-stats" style="gap:3px">${c.start.map(id => `<span class="tag">${ITEMS[id].name}</span>`).join('')}</div>
        </div>
      </div>`).join('');
    $$('#class-list .class-card').forEach(el => {
      el.onclick = () => {
        S.run = newRun(el.dataset.cls, { asc: S.daily ? 0 : S.asc, daily: S.daily, trial: S.trial });
        S.daily = false;
        if (S.trial) S.trial = false;
        rollShop(S.run);
        A.play('forge');
        show('shop');
        renderShop();
        maybeTutorial();
      };
    });
  }

  function showSettings() {
    const seg = (id, cur) => [0, 1, 2].map(v =>
      `<button class="seg-btn${cur === v ? ' on' : ''}" data-${id}="${v}">${v === 0 ? '끔' : v === 1 ? '약' : '강'}</button>`).join('');
    modal(`<h3>설정</h3>
      <div class="set-row"><span>소리</span><button class="set-switch ${S.meta.sound ? 'on' : ''}" id="set-sound">${S.meta.sound ? '켬' : '끔'}</button></div>
      <div class="set-row"><span>전투 연출</span><button class="set-switch ${S.meta.fx !== false ? 'on' : ''}" id="set-fx">${S.meta.fx !== false ? '켬' : '끔'}</button></div>
      <div class="set-row"><span>모션 줄이기</span><button class="set-switch ${S.meta.motion ? 'on' : ''}" id="set-motion">${S.meta.motion ? '켬' : '끔'}</button></div>
      <div class="set-row col"><span>화면 흔들림</span><div class="seg">${seg('shake', S.meta.shake == null ? 1 : S.meta.shake)}</div></div>
      <div class="set-row col"><span>전투 배속</span><div class="seg">${[1, 2, 4].map(v =>
        `<button class="seg-btn${(+S.meta.speed || 1) === v ? ' on' : ''}" data-speed="${v}">${v}×</button>`).join('')}</div></div>
      <div class="btn-row"><button class="btn" id="set-help">도움말</button><button class="btn primary" data-close>닫기</button></div>`);
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
    on('set-sound', () => { S.meta.sound = !S.meta.sound; A.setEnabled(S.meta.sound); if (S.meta.sound && S.screen === 'shop') A.ambient('shop'); saveMeta(); closeModal(); showSettings(); });
    on('set-fx', () => { S.meta.fx = S.meta.fx === false; PF.battleView.setFx(S.meta.fx !== false); saveMeta(); closeModal(); showSettings(); });
    on('set-motion', () => { S.meta.motion = !S.meta.motion; applyMotion(); saveMeta(); closeModal(); showSettings(); });
    on('set-help', () => { closeModal(); showHelp(); });
    document.querySelectorAll('[data-shake]').forEach(el => el.onclick = () => {
      S.meta.shake = +el.dataset.shake; PF.battleView.setShake(S.meta.shake); renderShakeBtn(); saveMeta(); closeModal(); showSettings();
    });
    document.querySelectorAll('[data-speed]').forEach(el => el.onclick = () => {
      S.meta.speed = +el.dataset.speed; saveMeta(); closeModal(); showSettings();
    });
  }

  function applyMotion() {
    document.body.classList.toggle('reduce-motion', !!S.meta.motion);
  }

  function showHelp() {
    modal(`<h3>모루의 안내서</h3>
      <div class="help-sec"><b>가방</b><p>아이템을 탭해 배치하고, 별이 향한 방향에 맞는 태그가 있으면 시너지가 켜집니다. 아이템을 길게 누르면 상세가 뜹니다.</p></div>
      <div class="help-sec"><b>합성</b><p>인접한 두 재료가 레시피를 만족하면 금빛 선이 이어지고, 오른쪽 아래 <b>합성</b> 단추로 한 번에 합칩니다. 도감의 '합성' 탭에서 계보를 미리 볼 수 있습니다.</p></div>
      <div class="help-sec"><b>특수형 아이템</b><p>L자·T자 아이템은 오목한 빈 칸에 다른 아이템을 끼워 넣을 수 있습니다. 회전하면 모양과 별 방향이 함께 돕니다.</p></div>
      <div class="help-sec"><b>승천과 심연</b><p>승천 0~8은 적이 강해지는 대신 기록이 남습니다. 3막 보스를 넘으면 <b>무한 심연</b>으로 내려가 층마다 더 강한 적과 유물, 그리고 <b>층 전리품</b>이 기다립니다(금고·6칸 상점·유물·최대 체력·아이템·심연 파편이 6층 주기로 돌아갑니다).</p></div>
      <div class="help-sec"><b>시련장(연습)</b><p>타이틀의 [시련장]은 기록에 남지 않는 연습 모드입니다. 7×5 가방으로 아무 클래스나 골라 3막 기준의 적(보스 포함)과 싸워 보며 빌드를 시험합니다. 상단 바에서 <b>상대</b>를 바꾸고, <b>골드 제한(30·60·120)</b>을 걸면 실전처럼 가격·리롤을 치르는 모의전이 됩니다. <b>[프리셋]</b>으로 지금 가방과 보관함을 저장해 두고 다음에 한 번에 불러올 수 있습니다.</p></div>
      <div class="help-sec"><b>오늘의 도전</b><p>날짜 시드로 모두가 같은 상점과 적을 받습니다. 하루 최고 기록이 타이틀에 남습니다.</p></div>
      <div class="help-sec"><b>기록과 시드 재도전</b><p>기록의 각 줄에 있는 <b>↻ 시드</b>를 누르면 그때의 클래스·승천·시드 그대로 새 여정을 시작합니다. 같은 상점과 적이 나오니 같은 판을 다르게 풀어 볼 수 있습니다.</p></div>
      <div class="help-sec"><b>모루 강화</b><p>가방 아이템을 눌러 상세를 열면 [강화]가 있습니다. 골드를 내고 아이템을 ＋1~＋3까지 벼릴 수 있고, 무기는 공격력 15%·방어구는 방어도 2·체력 4·물약은 회복 12%가 단계마다 붙습니다. 합성하면 강화 단계는 초기화됩니다.</p></div>
      <div class="help-sec"><b>자동 배치 · 비교</b><p>[자동 배치]는 모든 회전과 자리를 훑어 시너지·피해가 가장 높은 배치로 정리합니다. [↺]로 한 번 되돌릴 수 있고, 상점 상세에는 지금 가방에 넣었을 때의 변화량이 표시됩니다.</p></div>
      <div class="help-sec"><b>목표와 계약</b><p>여정마다 목표 3개가 주어지고 달성하면 골드를 받습니다. 심연에 내려갈 때는 축복과 저주가 함께 붙는 <b>계약</b>을 하나 고르고, 층마다 <b>변칙</b>이 판을 바꿉니다.</p></div>
      <div class="btn-row"><button class="btn primary" data-close>알겠습니다</button></div>`);
  }

  function maybeTutorial() {
    if (S.meta.tutorial) return;
    S.meta.tutorial = 1;
    saveMeta();
    modal(`<h3>모루에 오신 것을 환영합니다</h3>
      <div class="tut-row"><b>1</b><span>아이템을 눌러 가방에 배치하세요. 끌어다 놓아도 됩니다.</span></div>
      <div class="tut-row"><b>2</b><span><b>★</b> 방향의 이웃 태그가 맞으면 시너지가 켜집니다. 길게 누르면 상세가 보입니다.</span></div>
      <div class="tut-row"><b>3</b><span>인접한 재료는 금빛 선으로 이어집니다. 오른쪽 아래 <b>합성</b> 단추를 누르세요.</span></div>
      <div class="tut-row"><b>4</b><span>전투는 자동입니다. 결과 화면의 <b>피해 기여</b>로 무엇이 강했는지 확인하세요.</span></div>
      <div class="tut-row"><b>5</b><span>오른쪽 위 <b>목표</b> 3개를 달성하면 골드를 받습니다.</span></div>
      <div class="tut-row"><b>6</b><span>가방의 <b>자동 배치</b>를 누르면 시너지가 최대가 되도록 다시 놓아 줍니다.</span></div>
      <div class="tut-row"><b>7</b><span>3막 보스 뒤 <b>무한 심연</b>이 열립니다. 내려갈 때마다 <b>계약</b>을 하나 맺습니다.</span></div>
      <div class="btn-row"><button class="btn" id="tut-help">도움말</button><button class="btn primary" data-close>가방 열기</button></div>`);
    const th = document.getElementById('tut-help');
    if (th) th.onclick = () => { closeModal(); showHelp(); };
  }

  /* ── 도감 ─────────────────────────────────── */
  let codexTab = 'items';
  let relicFilter = 'all';
  const CX_TABS = [['items', '#cx-tab-items'], ['recipes', '#cx-tab-recipes'], ['synergy', '#cx-tab-synergy'], ['relics', '#cx-tab-relics'], ['builds', '#cx-tab-builds'], ['enemies', '#cx-tab-enemies']];

  function renderCodex(tab) {
    codexTab = tab || codexTab;
    for (const [k, sel] of CX_TABS) {
      const b = $(sel);
      if (!b) continue;
      b.classList.toggle('on', codexTab === k);
      b.classList.toggle('ghost', codexTab !== k);
    }
    const box = $('#codex-scroll');
    if (codexTab === 'items') box.innerHTML = codexItemsHTML();
    else if (codexTab === 'recipes') box.innerHTML = codexRecipesHTML();
    else if (codexTab === 'relics') box.innerHTML = codexRelicsHTML();
    else if (codexTab === 'builds') box.innerHTML = codexBuildsHTML();
    else if (codexTab === 'enemies') box.innerHTML = codexEnemiesHTML();
    else box.innerHTML = codexSynergyHTML();
    box.querySelectorAll('[data-cx-item]').forEach(el => {
      const id = el.dataset.cxItem;
      if (id) el.onclick = () => modal(`<h3>${ITEMS[id].name}</h3>${itemInfoHTML(id)}
        <div class="btn-row"><button class="btn" data-close>닫기</button></div>`);
    });
    box.querySelectorAll('[data-relic-filter]').forEach(el => {
      el.onclick = () => { relicFilter = el.dataset.relicFilter; A.play('ui'); renderCodex('relics'); };
    });
    box.querySelectorAll('[data-enemy-filter]').forEach(el => {
      el.onclick = () => { enemyFilter = el.dataset.enemyFilter; A.play('ui'); renderCodex('enemies'); };
    });
    box.querySelectorAll('[data-build-go]').forEach(el => {
      el.onclick = () => {
        const k = el.dataset.buildGo;
        S.run = newRun(k, { asc: 0, daily: false });
        S.daily = false;
        rollShop(S.run);
        A.play('forge');
        show('shop');
        renderShop();
        maybeTutorial();
      };
    });
    box.scrollTop = 0;
  }

  function codexRelicsHTML() {
    const all = RELICS;
    const shown = all.filter(r => relicFilter === 'all' ? true : relicFilter === 'abyss' ? !!r.abyss : relicFilter === 'cls' ? !!r.forCls : (!r.abyss && !r.forCls));
    const chips = [['all', '전체'], ['normal', '일반'], ['abyss', '심연 전용'], ['cls', '클래스 전용']].map(([k, label]) =>
      `<button class="btn small ${relicFilter === k ? '' : 'ghost'}" data-relic-filter="${k}">${label}</button>`).join('');
    const rows = shown.map(r => `
      <div class="relic-row">
        <img src="${PF.asset(r.art)}" alt="">
        <div class="rl-txt"><b>${r.name}</b>${r.abyss ? '<span class="rl-abyss">심연 전용</span>' : ''}${r.forCls ? `<span class="rl-abyss">${CLASSES[r.forCls].name} 전용</span>` : ''}
          <span>${r.desc}</span></div>
      </div>`).join('');
    return `<div class="cx-head"><h3>유물</h3><span>막을 넘을 때 하나를 고릅니다</span>
      <span class="cx-count">${shown.length} / ${all.length}</span></div>
      <div class="cx-filters">${chips}</div>
      <div class="relic-list">${rows || '<p class="cx-note">해당하는 유물이 없습니다.</p>'}</div>
      <p class="cx-note">심연 전용 유물은 3막 보스를 넘긴 뒤 보상에서만, 클래스 전용 유물은 해당 클래스의 보상에서만 나옵니다.</p>`;
  }

  function codexBuildsHTML() {
    const cards = Object.entries(CLASSES).map(([k, c]) => {
      const b = PF.BUILDS[k];
      if (!b) return '';
      const core = b.core.map((id, i) => {
        const has = !!S.meta.codex[id];
        return `<div class="bc-item${has ? '' : ' locked'}" data-cx-item="${has ? id : ''}">
          <img src="${PF.asset(id)}" alt=""><span>${has ? ITEMS[id].name : '???'}</span>${i === 0 ? '<i>시작</i>' : ''}</div>`;
      }).join('');
      const rel = b.relics.map(id => {
        const r = RELICS.find(x => x.id === id);
        return r ? `<span class="tag">${r.name}</span>` : '';
      }).join('');
      return `<div class="build-card">
        <div class="bc-head">
          <img class="bc-portrait" src="${PF.asset(c.art)}" alt="">
          <div><b>${c.name}</b><span class="bc-title">${b.title}</span>
            <div class="bc-tags">${b.tags.map(t => `<span class="tag">${t}</span>`).join('')}</div></div>
          <button class="btn small bc-go" data-build-go="${k}">시작</button>
        </div>
        <div class="bc-core">${core}</div>
        <div class="bc-relics"><span>유물</span>${rel}<span class="bc-prog">핵심 <b>${b.core.filter(id => S.meta.codex[id]).length}/${b.core.length}</b></span></div>
        <p class="bc-tip">${b.tip}</p>
      </div>`;
    }).join('');
    return `<div class="cx-head"><h3>추천 빌드</h3><span>클래스별로 노릴 축이 다릅니다</span></div>
      <div class="build-list">${cards}</div>`;
  }

  function codexItemsHTML() {
    const groups = {};
    for (const id in ITEMS) (groups[ITEMS[id].tag] = groups[ITEMS[id].tag] || []).push(id);
    const total = Object.keys(ITEMS).length;
    const foundAll = Object.keys(ITEMS).filter(id => S.meta.codex[id]).length;
    let html = `<div class="cx-head"><h3>아이템</h3><span>발견하면 이름과 효과가 드러납니다</span>
      <span class="cx-count">${foundAll} / ${total}</span></div>`;
    for (const tag in groups) {
      const found = groups[tag].filter(id => S.meta.codex[id]).length;
      html += `<div class="cx-head"><h3>${TAGS[tag]}</h3><span class="cx-count">${found} / ${groups[tag].length}</span></div>
        <div class="codex-grid">${groups[tag].map(id => {
          const d = ITEMS[id];
          const has = S.meta.codex[id];
          return `<div class="cx ${has ? '' : 'locked'}" data-cx-item="${has ? id : ''}">
            <img src="${PF.asset(id)}" alt="">${d.hunter ? '<i class="cx-gate" title="전리품 사냥꾼 전용">사</i>' : d.abyss ? '<i class="cx-gate abyss" title="심연 전용">심</i>' : ''}<div class="cx-nm">${has ? d.name : '???'}</div></div>`;
        }).join('')}</div>`;
    }
    return html;
  }

  function recipeChains() {
    const producers = {};
    for (const r of RECIPES) producers[r.into] = r;
    const roots = RECIPES.filter(r => !RECIPES.some(x => x.a === r.into || x.b === r.into));
    return roots.map(root => {
      const chain = [root];
      let cur = root, guard = 0;
      while (guard++ < 4) {
        const prev = [producers[cur.a], producers[cur.b]].filter(Boolean);
        if (!prev.length) break;
        chain.unshift(prev[0]);
        cur = prev[0];
      }
      return chain;
    });
  }

  function codexRecipesHTML() {
    const chains = recipeChains();
    const known = RECIPES.filter(r => S.meta.recipes[r.into]).length;
    const part = (id, out) => {
      const has = !!S.meta.codex[id];
      const d = ITEMS[id];
      return `<div class="chain-part${has ? '' : ' locked'}${out ? ' out' : ''}">
        <img src="${PF.asset(id)}" alt=""><span>${has ? d.name : TAGS[d.tag]}</span></div>`;
    };
    let html = `<div class="cx-head"><h3>합성 계보</h3><span>재료를 인접하게 두면 합성</span>
      <span class="cx-count">${known} / ${RECIPES.length}</span></div>
      <p class="cx-note">??? 는 아직 만나지 못한 재료입니다. 합성하면 도감에 기록됩니다.</p>`;
    for (const chain of chains) {
      const last = chain[chain.length - 1];
      const outName = S.meta.recipes[last.into] ? ITEMS[last.into].name : '???';
      const fin = ITEMS[last.into];
      html += `<div class="chain"><div class="chain-row"><b class="chain-title">${outName}</b>
        <span class="chain-tier">${RARITY[fin.rarity].name} · ${TAGS[fin.tag]} · ${chain.length}단계</span></div>`;
      for (const r of chain) {
        html += `<div class="chain-row">${part(r.a)}<span class="chain-op">+</span>${part(r.b)}
          <span class="chain-op">→</span>${part(r.into, true)}</div>`;
      }
      html += `</div>`;
    }
    return html;
  }

  let enemyFilter = 'all';
  function enemyPlaces(id) {
    const out = [];
    ACTS.forEach((a, i) => a.waves.forEach((w, wi) => { if (w.enemies.includes(id)) out.push(`제${i + 1}막 ${wi + 1}`); }));
    if (PF.ABYSS.normal.includes(id)) out.push('심연 일반');
    if (PF.ABYSS.elite.includes(id)) out.push('심연 정예');
    if (PF.ABYSS.boss.includes(id)) out.push('심연 보스');
    return out;
  }
  function codexEnemiesHTML() {
    const keys = Object.keys(ENEMIES);
    const shown = keys.filter(k => {
      const d = ENEMIES[k];
      if (enemyFilter === 'normal') return !d.boss && !d.elite;
      if (enemyFilter === 'elite') return !!d.elite;
      if (enemyFilter === 'boss') return !!d.boss;
      if (enemyFilter === 'abyss') return PF.ABYSS.normal.includes(k) || PF.ABYSS.elite.includes(k) || PF.ABYSS.boss.includes(k);
      return true;
    });
    const chips = [['all', '전체'], ['normal', '일반'], ['elite', '정예'], ['boss', '보스'], ['abyss', '심연']].map(([k, l]) =>
      `<button class="btn small ${enemyFilter === k ? '' : 'ghost'}" data-enemy-filter="${k}">${l}</button>`).join('');
    const rows = shown.map(k => {
      const d = ENEMIES[k];
      const traits = [];
      if (d.poison) traits.push(`중독 ${d.poison}`);
      if (d.burn) traits.push(`화상 ${d.burn}`);
      if (d.bleed) traits.push(`출혈 ${d.bleed}`);
      if (d.armor) traits.push(`방어도 ${d.armor}`);
      if (d.dodge) traits.push(`회피 ${Math.round(d.dodge * 100)}%`);
      if (d.enrage) traits.push('격노');
      const badge = d.boss ? '<span class="rl-abyss">보스</span>' : d.elite ? '<span class="rl-abyss">정예</span>' : '';
      return `<div class="enemy-row">
        <img src="${PF.asset(d.art)}" alt="">
        <div class="rl-txt"><b>${d.name}</b>${badge}
          <span>${d.desc}</span>
          <span class="en-line">체력 <b class="num">${d.hp}</b> · 공격 <b class="num">${d.dmg}</b> · <b class="num">${d.cd}초</b>${traits.length ? ' · ' + traits.join(' · ') : ''}</span>
          <span class="en-where">${enemyPlaces(k).join(' · ') || '—'}</span></div>
      </div>`;
    }).join('');
    return `<div class="cx-head"><h3>적</h3><span>숫자는 기본값 — 막·웨이브·승천·심연 배율로 강해집니다</span>
      <span class="cx-count">${shown.length} / ${keys.length}</span></div>
      <div class="cx-filters">${chips}</div>
      <div class="enemy-list">${rows}</div>`;
  }

  function codexSynergyHTML() {
    const dirs = ['N', 'E', 'S', 'W'];
    const ARROW = { N: '↑ 위', E: '→ 오른쪽', S: '↓ 아래', W: '← 왼쪽' };
    const all = Object.keys(ITEMS).filter(id => (ITEMS[id].stars || []).length);
    const seen = all.filter(id => S.meta.codex[id]);
    let rows = '<div class="syn-cell head">아이템</div>' +
      dirs.map(d => `<div class="syn-cell head">${ARROW[d]}</div>`).join('');
    for (const id of all) {
      const d = ITEMS[id];
      const has = !!S.meta.codex[id];
      rows += `<div class="syn-cell name${has ? '' : ' locked'}"><img src="${PF.asset(id)}" alt="">
        <span>${has ? d.name : '???'}</span></div>`;
      for (const dir of dirs) {
        const st = (d.stars || []).find(x => x.dir === dir);
        rows += st
          ? `<div class="syn-cell on${has ? '' : ' locked'}"><span class="t">${TAGS[st.tag] || '아무'}</span><span class="e">${st.label}</span></div>`
          : '<div class="syn-cell off">·</div>';
      }
    }
    return `<div class="cx-head"><h3>★ 시너지</h3><span>별 방향 이웃에 그 태그가 있으면 발동</span>
      <span class="cx-count">발견 ${seen.length} / ${all.length}</span></div>
      <div class="syn-scroll"><div class="syn-table">${rows}</div></div>
      <p class="cx-note">??? 는 아직 만나지 못한 아이템이지만, 시너지 조건은 미리 볼 수 있습니다.</p>`;
  }

  function renderShakeBtn() {
    const b = $('#btn-shake');
    if (!b) return;
    const v = S.meta.shake == null ? 1 : S.meta.shake;
    b.innerHTML = '흔들<span class="lv"><i class="' + (v >= 1 ? 'on' : '') + '"></i><i class="' + (v >= 2 ? 'on' : '') + '"></i></span>';
    b.classList.toggle('on', v > 0);
    b.title = '화면 흔들림: ' + (v === 0 ? '끔' : v === 1 ? '약' : '강');
  }

  /* ── 이벤트 바인딩 ───────────────────────── */
  function bind() {
    document.addEventListener('click', e => {
      const act = e.target.closest('[data-act]');
      if (act) {
        const a = act.dataset.act;
        A.unlock(); A.play('ui');
        if (a === 'new') { S.run = null; saveRun(); S.daily = false; S.trial = false; renderClassSelect(); show('class'); }
        else if (a === 'continue') {
          const r = loadRun();
          if (!r) { toast('이어할 기록이 없다', 'warn'); return; }
          if (!r.quests) initQuests(r);
          S.run = r; show('shop'); renderShop();
        }
        else if (a === 'daily') { S.daily = true; S.trial = false; S.asc = 0; renderClassSelect(); show('class'); }
        else if (a === 'trial') { S.daily = false; S.trial = true; S.asc = 0; renderClassSelect(); show('class'); }
        else if (a === 'codex') { renderCodex('items'); show('codex'); }
        else if (a === 'records') { showRecords(); }
        else if (a === 'ach') { showAchievements(); }
        else if (a === 'title') { S.run = null; renderTitle(); show('title'); }
        else if (a === 'back-title') { show('title'); }
      }
    });

    $('#grid').addEventListener('click', e => {
      const cell = e.target.closest('.cell');
      if (cell) { handleGridClick(+cell.dataset.x, +cell.dataset.y); return; }
      const item = e.target.closest('.item');
      if (item) { selectGridItem(item.dataset.uid); }
    });

    $('#storage').addEventListener('click', e => {
      const slot = e.target.closest('.slot');
      if (!slot || !slot.classList.contains('filled')) return;
      const i = +slot.dataset.storage;
      S.sel = { src: 'storage', index: i, id: S.run.storage[i].id, mode: 'info', rot: 0 };
      renderStorage(); renderDetail(); A.play('ui');
    });

    $('#shop-cards').addEventListener('click', e => {
      const card = e.target.closest('.shop-card');
      if (!card) return;
      const i = +card.dataset.shop;
      const o = S.run.shop[i];
      if (!o || o.sold) return;
      S.sel = { src: 'shop', index: i, id: o.id, mode: 'info', rot: 0 };
      renderShopCards(); renderGrid(); renderDetail(); A.play('ui');
    });

    const ab = $('#btn-arrange');
    if (ab) ab.onclick = () => {
      const res = autoArrange();
      if (!res) return;
      A.play('forge');
      if (res.moved) {
        merchantOverride = sayOf(SAY.arrange);
        const d = res.after;
        toast(`가방 정리 · ${res.moved}개 이동 · 시너지 <b>${d.stars}</b> · 피해 <b>${d.dps.toFixed(1)}</b>/초`, 'gold');
        S.sel = null;
        renderShop();
      } else {
        toast('이미 잘 짜여 있습니다');
        S.lastLayout = null;
      }
    };
    const ub = $('#btn-arrange-undo');
    if (ub) ub.onclick = () => {
      if (undoArrange()) { A.play('ui'); toast('배치를 되돌렸습니다'); renderShop(); }
    };
    const sa = $('#btn-store-all');
    if (sa) sa.onclick = () => {
      const run = S.run;
      if (!run) return;
      let n = 0;
      for (let i = run.storage.length - 1; i >= 0; i--) {
        const it = run.storage[i];
        const ap = G.autoPlace(run.items, it.id, run.level, it.rot);
        if (!ap) continue;
        run.storage.splice(i, 1);
        run.items.push({ uid: it.uid, id: it.id, x: ap.x, y: ap.y, rot: ap.rot });
        n++;
      }
      if (n) {
        A.play('ui');
        merchantOverride = sayOf(SAY.storage);
        toast(n + '개를 가방에 배치했습니다');
        renderShop();
      } else { A.play('error'); toast('가방에 자리가 부족하다', 'warn'); }
    };
    $('#btn-fight').onclick = () => { A.play('ui'); startBattle(); };
    $('#btn-reroll').onclick = () => {
      const run = S.run;
      const cost = rerollCost(run);
      if (run.gold < cost) { A.play('error'); return; }
      run.gold -= cost; run.reroll++;
      rollShop(run, run.shopSize || 5);
      A.play('buy');
      merchantOverride = sayOf(SAY.reroll);
      renderShop();
    };
    $('#btn-expand').onclick = () => {
      const run = S.run;
      const cost = G.UNLOCK_COST[run.level + 1];
      if (cost == null || run.gold < cost) return;
      run.gold -= cost; run.level++;
      A.play('forge');
      merchantOverride = sayOf(SAY.expand);
      toast('배낭이 넓어졌다 · ' + G.UNLOCKS[run.level].w + '×' + G.UNLOCKS[run.level].h, 'gold');
      renderShop();
    };
    $('#btn-sound').onclick = () => {
      S.meta.sound = !S.meta.sound;
      A.setEnabled(S.meta.sound);
      if (S.meta.sound) A.ambient('shop');
      saveMeta();
      renderShop();
    };
    $('#btn-bt-sound').onclick = () => {
      S.meta.sound = !S.meta.sound;
      A.setEnabled(S.meta.sound);
      if (S.meta.sound) A.ambient('battle');
      $('#btn-bt-sound').classList.toggle('on', S.meta.sound);
      saveMeta();
    };
    const sb = $('#btn-shake');
    if (sb) sb.onclick = () => {
      const v = ((S.meta.shake == null ? 1 : S.meta.shake) + 1) % 3;
      S.meta.shake = v;
      saveMeta();
      PF.battleView.setShake(v);
      renderShakeBtn();
      A.play('ui');
    };
    $$('.speed-btn').forEach(b => {
      b.onclick = () => {
        PF.battleView.setSpeed(+b.dataset.sp);
        S.meta.speed = +b.dataset.sp;
        saveMeta();
        $$('.speed-btn').forEach(x => x.classList.toggle('on', x === b));
        A.play('ui');
      };
    });
    const cc = $('#tb-contracts'); if (cc) cc.onclick = () => { A.play('ui'); showContracts(); };
    const sg = $('#btn-settings'); if (sg) sg.onclick = () => { A.unlock(); showSettings(); };
    const sgs = $('#btn-settings-shop'); if (sgs) sgs.onclick = () => { A.unlock(); showSettings(); };
    const pb = $('#btn-pause');
    if (pb) pb.onclick = () => { PF.battleView.pause(); A.play('ui'); };
    const pov = $('#bt-pause');
    if (pov) pov.onclick = () => PF.battleView.resume();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { try { PF.battleView.pause(); } catch (e) {} }
    });
    $('#cx-tab-items').onclick = () => renderCodex('items');
    $('#cx-tab-recipes').onclick = () => renderCodex('recipes');
    $('#cx-tab-synergy').onclick = () => renderCodex('synergy');
    $('#cx-tab-relics').onclick = () => renderCodex('relics');
    $('#cx-tab-builds').onclick = () => renderCodex('builds');
    $('#cx-tab-enemies').onclick = () => renderCodex('enemies');
    $('#btn-codex-close').onclick = () => show('title');

    window.addEventListener('resize', () => {
      layoutCell();
      if (S.screen === 'shop' && S.run) { renderGrid(); }
    });
    window.addEventListener('orientationchange', () => setTimeout(() => {
      layoutCell();
      if (S.screen === 'shop' && S.run) renderGrid();
    }, 200));

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') { S.sel = null; closeDetail(); if (S.screen === 'shop') renderGrid(); }
      if (S.screen === 'shop' && S.sel && S.sel.mode === 'place' && (e.key === 'r' || e.key === 'R')) {
        S.sel.rot = G.nextRot(ITEMS[S.sel.id], S.sel.rot); renderGrid(); renderDetail();
      }
    });
  }

  function showRelics() {
    const run = S.run;
    if (!run) return;
    const rows = run.relics.map(id => {
      const r = RELICS.find(x => x.id === id);
      return `<div class="rec-item" style="align-items:center;gap:8px;display:flex">
        <img src="${PF.asset(r.art)}" alt="" style="width:32px;height:32px;border-radius:4px;border:1px solid rgba(201,162,39,.4)">
        <span style="flex:1;text-align:left">${r.name}<br><span style="font-size:10.5px;color:#7d6e5c">${r.desc}</span></span></div>`;
    }).join('');
    modal(`<h3>유물</h3>${rows || '<div class="rec-empty">아직 유물이 없다</div>'}
      <div class="btn-row"><button class="btn" data-close>닫기</button></div>`);
  }

  /* ── 업적 ─────────────────────────────────── */
  const bestDepthOf = m => (m.history || []).reduce((n, e) => Math.max(n, e.depth || 0), 0);
  const ACHS = [
    { id: 'first_forge', name: '첫 벼림', desc: '아이템을 처음 합성했다', icon: '⚒', cur: m => m.stats.forged || 0, max: 1 },
    { id: 'forge10', name: '모루 단골', desc: '합성 10회', icon: '⚒', cur: m => m.stats.forged || 0, max: 10 },
    { id: 'first_win', name: '첫 승리', desc: '전투에서 처음 이겼다', icon: '⚔', cur: m => m.stats.wins || 0, max: 1 },
    { id: 'win10', name: '백전노장', desc: '전투 10승', icon: '⚔', cur: m => m.stats.wins || 0, max: 10 },
    { id: 'run_win', name: '완주', desc: '재의 왕을 쓰러뜨렸다', icon: '♛', cur: m => m.stats.victories || 0, max: 1 },
    { id: 'codex20', name: '수집가', desc: '아이템 20종 발견', icon: '▣', cur: m => Object.keys(m.codex).length, max: 20 },
    { id: 'codex_all', name: '박물관', desc: '모든 아이템 발견', icon: '▣', cur: m => Object.keys(m.codex).length, max: Object.keys(ITEMS).length },
    { id: 'recipes_all', name: '연금의 정점', desc: '모든 합성 발견', icon: '⚗', cur: m => Object.keys(m.recipes).length, max: RECIPES.length },
    { id: 'abyss3', name: '심연의 발', desc: '심연 3층 도달', icon: '▼', cur: m => bestDepthOf(m), max: 3 },
    { id: 'asc3', name: '승천자', desc: '승천 3에서 완주', icon: '✦', cur: m => (m.history || []).filter(e => e.victory).reduce((n, e) => Math.max(n, e.asc || 0), 0), max: 3 },
    { id: 'asc5', name: '재의 군주', desc: '승천 5에서 완주', icon: '✦', cur: m => (m.history || []).filter(e => e.victory).reduce((n, e) => Math.max(n, e.asc || 0), 0), max: 5 },
    { id: 'asc6', name: '승천의 끝', desc: '승천 6에서 완주', icon: '✦', cur: m => (m.history || []).filter(e => e.victory).reduce((n, e) => Math.max(n, e.asc || 0), 0), max: 6 },
    { id: 'asc8', name: '모루의 정점', desc: '승천 8에서 완주', icon: '✦', cur: m => (m.history || []).filter(e => e.victory).reduce((n, e) => Math.max(n, e.asc || 0), 0), max: 8 },
    { id: 'daily_win', name: '오늘의 강자', desc: '오늘의 도전 완주', icon: '☀', cur: m => (m.history || []).some(e => e.daily && e.victory) ? 1 : 0, max: 1 },
    { id: 'all_class', name: '다섯 손버릇', desc: '모든 클래스로 완주', icon: '❖', cur: m => new Set((m.history || []).filter(e => e.victory).map(e => e.cls)).size, max: Object.keys(CLASSES).length },
    { id: 'abyss5', name: '심연의 나침반', desc: '심연 5층 도달', icon: '▼', cur: m => bestDepthOf(m), max: 5 },
    { id: 'arrange', name: '정리의 달인', desc: '자동 배치로 가방을 정리했다', icon: '✧', cur: m => m.stats.arranged || 0, max: 1 },
    { id: 'nest', name: '끼워 넣기', desc: '특수형의 오목 칸에 아이템을 끼웠다', icon: '◱', cur: m => m.stats.nested || 0, max: 1 },
    { id: 'contract3', name: '계약자', desc: '심연의 계약 3개를 맺고 완주', icon: '✖', cur: m => (m.history || []).filter(e => e.victory).reduce((n, e) => Math.max(n, e.contracts || 0), 0), max: 3 },
    { id: 'quest_all', name: '목표 달성', desc: '한 여정에서 목표 3개를 모두 달성', icon: '◎', cur: m => (m.history || []).reduce((n, e) => Math.max(n, e.quests || 0), 0), max: 3 },
    { id: 'up3', name: '벼림의 극치', desc: '한 아이템을 ＋3까지 강화', icon: '✷', cur: m => m.stats.maxUp || 0, max: 3 },
    { id: 'up10', name: '모루의 손', desc: '아이템 강화 누적 10회', icon: '✷', cur: m => m.upTotal || 0, max: 10 },
    { id: 'frost3', name: '서리의 자취', desc: '서리 모루지기로 승천 3 완주', icon: '❄', cur: m => (m.history || []).filter(e => e.victory && e.cls === 'frostsmith').reduce((n, e) => Math.max(n, e.asc || 0), 0), max: 3 },
    { id: 'abyss8', name: '심연의 끝', desc: '심연 8층 도달', icon: '▼', cur: m => bestDepthOf(m), max: 8 },
    { id: 'contract5', name: '계약 수집가', desc: '계약 5개를 맺고 완주', icon: '✖', cur: m => (m.history || []).filter(e => e.victory).reduce((n, e) => Math.max(n, e.contracts || 0), 0), max: 5 }
  ];
  function achValue(a, m) {
    let v = 0;
    try { v = a.cur(m) || 0; } catch (e) {}
    return Math.max(0, Math.min(a.max, v));
  }
  function checkAchievements() {
    S.meta.ach = S.meta.ach || {};
    S.meta.stats = S.meta.stats || { forged: 0, wins: 0, victories: 0, runs: 0 };
    const newly = [];
    for (const a of ACHS) {
      if (S.meta.ach[a.id]) continue;
      if (achValue(a, S.meta) >= a.max) { S.meta.ach[a.id] = Date.now(); newly.push(a); }
    }
    if (newly.length) {
      saveMeta();
      A.play('forge');
      newly.forEach((a, i) => setTimeout(() => toast('업적 달성 · <b>' + a.name + '</b>', 'gold'), i * 420));
    }
    return newly;
  }
  let achFilter = 'all';
  function showAchievements() {
    const got = S.meta.ach || {};
    const n = ACHS.filter(a => got[a.id]).length;
    const list = ACHS.filter(a => achFilter === 'all' ? true : achFilter === 'got' ? !!got[a.id] : !got[a.id]);
    const rows = list.map(a => {
      const v = achValue(a, S.meta), done = !!got[a.id];
      const pct = Math.round(v / a.max * 100);
      const date = done ? new Date(got[a.id]) : null;
      const dtxt = date ? `${date.getMonth() + 1}/${date.getDate()} 달성` : '';
      return `<div class="ach ${done ? 'got' : ''}">
        <span class="ach-ico">${a.icon}</span>
        <div class="ach-txt"><b>${a.name}</b><span>${a.desc}</span>
          <div class="ach-bar"><i style="width:${pct}%"></i></div></div>
        <span class="ach-mark">${done ? '✔<br><i class="ach-date">' + dtxt + '</i>' : `${v}/${a.max}`}</span></div>`;
    }).join('');
    const chips = [['all', '전체'], ['got', '달성'], ['todo', '미달성']].map(([k, l]) =>
      `<button class="btn small ${achFilter === k ? '' : 'ghost'}" data-ach-filter="${k}">${l}</button>`).join('');
    modal(`<h3>업적 <span class="ach-count">${n} / ${ACHS.length}</span></h3>
      <div class="cx-filters">${chips}</div>
      <div class="ach-list">${rows || '<div class="rec-empty">해당하는 업적이 없다</div>'}</div>
      <div class="btn-row"><button class="btn" data-close>닫기</button></div>`);
    document.querySelectorAll('[data-ach-filter]').forEach(el => {
      el.onclick = () => { achFilter = el.dataset.achFilter; A.play('ui'); closeModal(); showAchievements(); };
    });
  }

  function startSeedRun(cls, asc, seed) {
    S.run = newRun(cls, { asc: asc || 0, daily: false, seed: seed >>> 0 });
    S.daily = false;
    rollShop(S.run);
    A.play('forge');
    show('shop');
    renderShop();
    maybeTutorial();
    toast(`같은 시드 · <b>#${String(seed).slice(-6)}</b> — 같은 상점과 적이 기다린다`, 'gold');
  }

  function showRecords() {
    const h = S.meta.history;
    const wins = h.filter(e => e.victory).length;
    const bestDepth = h.length ? Math.max(0, ...h.map(e => e.depth || 0)) : 0;
    const bestAsc = h.filter(e => e.victory).reduce((n, e) => Math.max(n, e.asc || 0), 0);
    const rate = h.length ? Math.round(wins / h.length * 100) : 0;
    let byCls = '';
    if (h.length) {
      const rows = Object.keys(CLASSES).map(k => {
        const rs = h.filter(e => e.cls === k);
        const w = rs.filter(e => e.victory).length;
        const dep = rs.reduce((n, e) => Math.max(n, e.depth || 0), 0);
        return { k, n: rs.length, w, dep };
      }).filter(r => r.n > 0);
      byCls = `<div class="rec-cls">${rows.map(r => `<div class="rc-row">
        <img src="${PF.asset(CLASSES[r.k].art)}" alt="">
        <b>${CLASSES[r.k].name}</b>
        <span>${r.n}런 · 완주 ${r.w}${r.dep ? ' · 심연 ' + r.dep + '층' : ''}</span>
        <i style="width:${Math.round(r.w / r.n * 100)}%"></i></div>`).join('')}</div>`;
    }
    const head = h.length
      ? `<div class="rec-sum">총 <b>${h.length}</b>런 · 완주 <b>${wins}</b>(${rate}%) · 최고 승천 <b>${bestAsc}</b> · 최고 심연 <b>${bestDepth}층</b></div>${byCls}`
      : '';
    const body = h.length ? h.map(e => {
      const d = new Date(e.date);
      const md = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      const where = (e.depth > 0 ? '심연 ' + e.depth + '층' : PF.actOf(Math.min(e.act, 3)).name.split(' · ')[0]) + ' ' + e.wave + '웨이브';
      const mins = e.ms ? Math.max(1, Math.round(e.ms / 60000)) + '분 · ' : '';
      return `<div class="rec-item rec-detail">
        <span>${where}<br><span class="rec-meta">${CLASSES[e.cls].name}${e.asc ? ' · 승천 ' + e.asc : ''}${e.daily ? ' · 도전' : ''}${e.seed ? ' · #' + String(e.seed).slice(-6) : ''} · ${md}</span>
          <br><span class="rec-meta">${mins}합성 ${e.forged || 0}회 · 전투 ${e.wins || 0}승${e.quests ? ' · 목표 ' + e.quests + '/3' : ''}</span></span>
        <b style="color:${e.victory ? '#ffe6a8' : '#b8a488'}">${e.victory ? '완주' : '패배'}</b>
        ${e.seed ? `<button class="btn small rec-seed" data-rec-seed="${e.seed}" data-rec-cls="${e.cls}" data-rec-asc="${e.asc || 0}" title="이 시드로 재도전">↻ 시드</button>` : ''}</div>`;
    }).join('') : '<div class="rec-empty">아직 기록이 없다</div>';
    modal(`<h3>기록</h3>${head}${body}
      <div class="btn-row"><button class="btn" data-close>닫기</button></div>`);
    document.querySelectorAll('[data-rec-seed]').forEach(el => {
      el.onclick = () => {
        closeModal();
        startSeedRun(el.dataset.recCls, +el.dataset.recAsc || 0, +el.dataset.recSeed);
      };
    });
  }

  /* ── 시작 ─────────────────────────────────── */
  function init() {
    loadMeta();
    A.setEnabled(S.meta.sound);
    bind();
    setupDrag();
    renderClassSelect();
    renderTitle();
    renderShakeBtn();
    applyMotion();
    if (PF.battleView && PF.battleView.setFx) PF.battleView.setFx(S.meta.fx !== false);
    layoutCell();
    const saved = loadRun();
    if (saved) $('#btn-continue').disabled = false;
    $('#btn-bt-sound').classList.toggle('on', S.meta.sound);
  }

  PF.ui = { S, show, toast, init, renderShop, startBattle, tip: showTip, hideTip, modal, closeModal, api: { newRun, rollShop, maxHpOf, pickEnemy, grantAbyssReward, rerollCost, relicPool, sellPrice } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
