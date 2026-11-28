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
  function dims(d, rot) { return (rot || 0) % 2 ? [d.h, d.w] : [d.w, d.h]; }
  function cellsOf(item) {
    const d = ITEMS[item.id];
    const [w, h] = dims(d, item.rot);
    const out = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.push([item.x + x, item.y + y]);
    return out;
  }
  function occMap(items) {
    const m = new Map();
    for (const it of items) for (const [x, y] of cellsOf(it)) m.set(x + ',' + y, it);
    return m;
  }
  function unlockedDims(level) { return UNLOCKS[Math.min(level, UNLOCKS.length - 1)]; }

  function canPlace(items, id, rot, x, y, level, ignoreUid) {
    const d = ITEMS[id];
    const [w, h] = dims(d, rot);
    const u = unlockedDims(level);
    if (x < 0 || y < 0 || x + w > u.w || y + h > u.h) return false;
    const occ = occMap(items.filter(it => it.uid !== ignoreUid));
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
      if (occ.has(xx + ',' + yy)) return false;
    }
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
    const rots = preferRot != null ? [preferRot, (preferRot + 1) % 2] : (d.w !== d.h ? [0, 1] : [0]);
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
    if (relicCtx && relicCtx.cls === 'runesmith' && (tag === 'rune' || tag === 'gem')) m *= 1.5;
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
      poison: s.poison || 0, burn: s.burn || 0, bleed: s.bleed || 0
    };
  }

  global.PF.grid = {
    W, H, UNLOCKS, UNLOCK_COST, nextUid, dims, cellsOf, occMap, unlockedDims,
    canPlace, placements, autoPlace, synergy, forgeOptions, baseStats, setRelicCtx
  };
})(window);
