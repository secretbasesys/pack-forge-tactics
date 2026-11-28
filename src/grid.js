/* 백팩 포지 택틱스 — 가방 그리드 · 시너지 */
(function (global) {
  'use strict';
  const PF = global.PF;
  const { ITEMS, RECIPES, DELTA, DIRS } = PF;

  const W = 7, H = 5;
  const UNLOCKS = [
    { w: 4, h: 4 }, { w: 5, h: 4 }, { w: 5, h: 5 }, { w: 6, h: 5 }, { w: 7, h: 5 }
  ];
  const UNLOCK_COST = [0, 7, 10, 13, 16];

  let uidSeq = 1;
  function nextUid() { return 'i' + (uidSeq++); }

  function def(id) { return ITEMS[id]; }
  /* 폴리오미노: shape 문자열 배열('X.' 등)로 칸 모양 정의.
     특수형은 4방향 회전(0~3), 사각형은 2방향(0~1) */
  function normRot(d, rot) {
    const r = ((rot || 0) % 4 + 4) % 4;
    return d.shape ? r : r % 2;
  }
  function nextRot(d, rot) {
    return d.shape ? (normRot(d, rot) + 1) % 4 : (normRot(d, rot) + 1) % 2;
  }
  function shapeCells(d, rot) {
    if (!d.shape) {
      const [w, h] = normRot(d, rot) % 2 ? [d.h, d.w] : [d.w, d.h];
      const cells = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cells.push([x, y]);
      return { cells, w, h };
    }
    let cells = [];
    let w = d.shape[0].length, h = d.shape.length;
    d.shape.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] !== '.') cells.push([x, y]); });
    const r = normRot(d, rot);
    for (let i = 0; i < r; i++) {
      cells = cells.map(([x, y]) => [h - 1 - y, x]);
      const nh = w; w = h; h = nh;
    }
    return { cells, w, h };
  }
  /* 모양의 바운딩 박스 안에서 비어 있는 칸(다른 아이템을 끼울 수 있는 곳) */
  function notchCells(d, rot) {
    if (!d.shape) return [];
    const sc = shapeCells(d, rot);
    const set = new Set(sc.cells.map(([x, y]) => x + ',' + y));
    const out = [];
    for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) if (!set.has(x + ',' + y)) out.push([x, y]);
    return out;
  }
  function dims(d, rot) { const sc = shapeCells(d, rot); return [sc.w, sc.h]; }
  function cellsOf(item) {
    const sc = shapeCells(ITEMS[item.id], item.rot);
    return sc.cells.map(([x, y]) => [item.x + x, item.y + y]);
  }
  function polyRaw(d, rot) {
    const sc = shapeCells(d, rot);
    const key = (x, y) => x + ',' + y;
    const set = new Set(sc.cells.map(([x, y]) => key(x, y)));
    const edges = [];
    for (const [x, y] of sc.cells) {
      if (!set.has(key(x, y - 1))) edges.push([[x, y], [x + 1, y]]);
      if (!set.has(key(x + 1, y))) edges.push([[x + 1, y], [x + 1, y + 1]]);
      if (!set.has(key(x, y + 1))) edges.push([[x + 1, y + 1], [x, y + 1]]);
      if (!set.has(key(x - 1, y))) edges.push([[x, y + 1], [x, y]]);
    }
    const byStart = new Map();
    for (const e of edges) {
      const k = key(e[0][0], e[0][1]);
      if (!byStart.has(k)) byStart.set(k, []);
      byStart.get(k).push(e);
    }
    let cur = edges[0];
    const poly = [cur[0]];
    for (let i = 0; i < edges.length; i++) {
      poly.push(cur[1]);
      const list = byStart.get(key(cur[1][0], cur[1][1]));
      if (!list || !list.length) break;
      cur = list.shift();
    }
    return poly.map(([x, y]) => x + ',' + y).join(' ');
  }
  function polyPoints(d, rot) {
    const sc = shapeCells(d, rot);
    const key = (x, y) => x + ',' + y;
    const set = new Set(sc.cells.map(([x, y]) => key(x, y)));
    const edges = [];
    for (const [x, y] of sc.cells) {
      if (!set.has(key(x, y - 1))) edges.push([[x, y], [x + 1, y]]);
      if (!set.has(key(x + 1, y))) edges.push([[x + 1, y], [x + 1, y + 1]]);
      if (!set.has(key(x, y + 1))) edges.push([[x + 1, y + 1], [x, y + 1]]);
      if (!set.has(key(x - 1, y))) edges.push([[x, y + 1], [x, y]]);
    }
    const byStart = new Map();
    for (const e of edges) {
      const k = key(e[0][0], e[0][1]);
      if (!byStart.has(k)) byStart.set(k, []);
      byStart.get(k).push(e);
    }
    let cur = edges[0];
    const poly = [cur[0]];
    for (let i = 0; i < edges.length; i++) {
      poly.push(cur[1]);
      const list = byStart.get(key(cur[1][0], cur[1][1]));
      if (!list || !list.length) break;
      cur = list.shift();
    }
    return poly.map(([x, y]) => (x / sc.w * 100).toFixed(2) + '% ' + (y / sc.h * 100).toFixed(2) + '%').join(', ');
  }
  function occMap(items) {
    const m = new Map();
    for (const it of items) for (const [x, y] of cellsOf(it)) m.set(x + ',' + y, it);
    return m;
  }
  function unlockedDims(level) { return UNLOCKS[Math.min(level, UNLOCKS.length - 1)]; }

  function canPlace(items, id, rot, x, y, level, ignoreUid) {
    const d = ITEMS[id];
    const sc = shapeCells(d, rot);
    const u = unlockedDims(level);
    if (x < 0 || y < 0 || x + sc.w > u.w || y + sc.h > u.h) return false;
    const occ = occMap(items.filter(it => it.uid !== ignoreUid));
    for (const [cx, cy] of sc.cells) if (occ.has((x + cx) + ',' + (y + cy))) return false;
    return true;
  }

  function placements(items, id, rot, level, ignoreUid) {
    const d = ITEMS[id];
    const [w, h] = dims(d, rot);
    const u = unlockedDims(level);
    const out = [];
    for (let y = 0; y + h <= u.h; y++) for (let x = 0; x + w <= u.w; x++) {
      if (canPlace(items, id, rot, x, y, level, ignoreUid)) out.push([x, y]);
    }
    return out;
  }

  function autoPlace(items, id, level, preferRot) {
    const d = ITEMS[id];
    const rots = preferRot != null
      ? [preferRot, nextRot(d, preferRot), nextRot(d, nextRot(d, preferRot)), nextRot(d, nextRot(d, nextRot(d, preferRot)))]
      : (d.shape ? [0, 1, 2, 3] : (d.w !== d.h ? [0, 1] : [0]));
    for (const rot of rots) {
      const ps = placements(items, id, rot, level);
      if (ps.length) {
        // 아래쪽/왼쪽부터: 무게중심이 낮은 곳 선호
        ps.sort((a, b) => (a[1] - b[1]) || (a[0] - b[0]));
        return { x: ps[0][0], y: ps[0][1], rot };
      }
    }
    return null;
  }

  /* 시너지 계산: 별이 향한 방향의 이웃 태그 확인 */
  function synergy(items) {
    const occ = occMap(items);
    const bonus = {};   // uid -> effect 합계
    const links = [];   // {a:uid,b:uid,dir}
    const starOn = {};  // uid -> {dir:true}
    const ensure = uid => (bonus[uid] = bonus[uid] || {});
    for (const it of items) {
      const d = ITEMS[it.id];
      ensure(it.uid);
      starOn[it.uid] = {};
      if (!d.stars || !d.stars.length) continue;
      for (const st of d.stars) {
        const [dx, dy] = DELTA[st.dir];
        // 이 아이템이 차지한 칸 중 해당 방향 변에서 이웃 찾기
        let found = null;
        for (const [cx, cy] of cellsOf(it)) {
          const nx = cx + dx, ny = cy + dy;
          const t = occ.get(nx + ',' + ny);
          if (t && t.uid !== it.uid) { found = t; break; }
        }
        if (!found) continue;
        const fd = ITEMS[found.id];
        if (st.tag && fd.tag !== st.tag) continue;
        starOn[it.uid][st.dir] = true;
        const targetUid = st.to === 'other' ? found.uid : it.uid;
        ensure(targetUid);
        const mul = starMul(d.tag);
        for (const k in st.effect) {
          bonus[targetUid][k] = (bonus[targetUid][k] || 0) + st.effect[k] * mul;
        }
        links.push({ a: it.uid, b: found.uid, dir: st.dir, tag: st.tag, to: st.to });
      }
    }
    return { bonus, links, starOn };
  }
  // 유물·클래스 배율 (전역 상태 주입)
  let relicCtx = null;
  function starMul(tag) {
    let m = 1;
    if (relicCtx && relicCtx.hasSigil && tag === 'rune') m *= 2;
    if (relicCtx && relicCtx.cls === 'runesmith' && (tag === 'rune' || tag === 'gem')) m *= 1.7;
    if (relicCtx && relicCtx.cls === 'frostsmith' && (tag === 'rune' || tag === 'gem')) m *= 1.3;
    return m;
  }
  function setRelicCtx(ctx) { relicCtx = ctx; }

  /* 인접 합성 후보 */
  function forgeOptions(items) {
    const occ = occMap(items);
    const out = [];
    const seen = new Set();
    for (const it of items) {
      for (const dir of DIRS) {
        const [dx, dy] = DELTA[dir];
        for (const [cx, cy] of cellsOf(it)) {
          const t = occ.get((cx + dx) + ',' + (cy + dy));
          if (!t || t.uid === it.uid) continue;
          for (const r of RECIPES) {
            const a = it.id, b = t.id;
            if ((r.a === a && r.b === b) || (r.a === b && r.b === a)) {
              const key = [it.uid, t.uid].sort().join('|') + r.into;
              if (seen.has(key)) continue;
              seen.add(key);
              out.push({ a: it, b: t, recipe: r });
            }
          }
        }
      }
    }
    return out;
  }

  /* 아이템 런타임 기본 스탯 (시너지 미적용) */
  function baseStats(id) {
    const d = ITEMS[id];
    const s = d.stats || {};
    return {
      dmg: s.dmg || 0, cd: s.cd || 0, st: s.st || 0,
      block: s.block || 0, heal: s.heal || 0,
      maxHp: s.maxHp || 0, regen: s.regen || 0, mana: s.mana || 0,
      stun: s.stun || 0, once: !!s.once, magic: !!s.magic,
      crit: s.crit || 0, thorns: s.thorns || 0, arc: s.arc || 0,
      poison: s.poison || 0, burn: s.burn || 0, bleed: s.bleed || 0,
      barrier: s.barrier || 0, barrierPotion: s.barrierPotion || 0,
      dodge: s.dodge || 0, lifesteal: s.lifesteal || 0, pierce: s.pierce || 0, gold: s.gold || 0
    };
  }

  /* ── 모루 강화 (v3.0) ── */
  const UP_MAX = 3;
  function upgradeCost(id, up) {
    const d = ITEMS[id];
    return Math.max(4, Math.round((d.price || 3) * 0.6) + (up || 0) * 4);
  }
  function upBonus(id, up) {
    const s = (ITEMS[id] && ITEMS[id].stats) || {};
    const u = Math.max(0, Math.min(UP_MAX, up || 0));
    const out = { dmg: 0, block: 0, heal: 0, maxHp: 0 };
    if (!u) return out;
    if (s.dmg) out.dmg = Math.max(1, Math.round(s.dmg * 0.15 * u));
    if (s.block) out.block = 2 * u;
    if (s.heal) out.heal = Math.round(s.heal * 0.12 * u);
    if (s.maxHp) out.maxHp = 4 * u;
    return out;
  }

  global.PF.grid = {
    W, H, UNLOCKS, UNLOCK_COST, nextUid, dims, cellsOf, occMap, unlockedDims,
    canPlace, placements, autoPlace, synergy, forgeOptions, baseStats, setRelicCtx,
    shapeCells, polyPoints, polyRaw, notchCells, nextRot, normRot,
    UP_MAX, upgradeCost, upBonus
  };
})(window);
