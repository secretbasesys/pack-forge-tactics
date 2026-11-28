/* 백팩 포지 택틱스 — 전투 엔진 */
(function (global) {
  'use strict';
  const PF = global.PF;
  const { ITEMS, RELICS, CLASSES } = PF;
  const G = PF.grid;

  const MAX_HP_CAP = 9999;

  function relicSet(run) {
    const set = new Set(run.relics || []);
    const e = { cdMul: 1, gold: 0, maxHp: 0, potionMul: 1, runeMul: 1, forgeHp: 0, freeReroll: 0, dmg: 0, zapBoost: 1, zapEvery: 0, stunStart: 0, potionMana: 0, abyssDmg: 0, forgeAtk: 0, dodge: 0, dodgeHeal: 0, critAdd: 0, critMulBonus: 0, burnAdd: 0, blockStart: 0, takenMul: 1, saleRate: 0, priceDown: 0, sellBonus: 0 };
    for (const id of run.relics || []) {
      const r = RELICS.find(x => x.id === id);
      if (!r) continue;
      const ef = r.effect;
      if (ef.cdMul) e.cdMul *= ef.cdMul;
      if (ef.gold) e.gold += ef.gold;
      if (ef.maxHp) e.maxHp += ef.maxHp;
      if (ef.potionMul) e.potionMul *= ef.potionMul;
      if (ef.runeMul) e.runeMul *= ef.runeMul;
      if (ef.forgeHp) e.forgeHp += ef.forgeHp;
      if (ef.freeReroll) e.freeReroll += ef.freeReroll;
      if (ef.dmg) e.dmg += ef.dmg;
      if (ef.zapBoost) e.zapBoost *= ef.zapBoost;
      if (ef.zapEvery) e.zapEvery = Math.min(e.zapEvery || 99, ef.zapEvery);
      if (ef.stunStart) e.stunStart += ef.stunStart;
      if (ef.potionMana) e.potionMana += ef.potionMana;
      if (ef.abyssDmg) e.abyssDmg += ef.abyssDmg;
      if (ef.forgeAtk) e.forgeAtk += ef.forgeAtk;
      if (ef.dodge) e.dodge += ef.dodge;
      if (ef.dodgeHeal) e.dodgeHeal += ef.dodgeHeal;
      if (ef.critAdd) e.critAdd += ef.critAdd;
      if (ef.critMulBonus) e.critMulBonus += ef.critMulBonus;
      if (ef.burnAdd) e.burnAdd += ef.burnAdd;
      if (ef.blockStart) e.blockStart += ef.blockStart;
      if (ef.takenMul) e.takenMul *= ef.takenMul;
      if (ef.saleRate) e.saleRate += ef.saleRate;
      if (ef.priceDown) e.priceDown += ef.priceDown;
      if (ef.sellBonus) e.sellBonus += ef.sellBonus;
    }
    return e;
  }

  function buildPlayer(run) {
    G.setRelicCtx({ hasSigil: (run.relics || []).includes('sigil'), cls: run.cls });
    const syn = G.synergy(run.items);
    const rel = relicSet(run);
    const cls = CLASSES[run.cls];
    const ct = PF.contractsOf(run);
    const depthNow = Math.max(0, (run.act || 1) - 3);
    const abyssDmg = rel.abyssDmg ? rel.abyssDmg * depthNow : 0;
    const forgeAtk = rel.forgeAtk ? (run.forgeAtk || 0) : 0;
    const items = [];
    let maxHp = cls.hp + rel.maxHp + (run.bonusHp || 0);
    let block = 0, regen = 0, stRegen = 9, manaStart = 0, crit = 0, goldBonus = 0;
    let barrierPerMana = 0, barrierPotion = 0, dodgeSum = 0; 

    for (const it of run.items) {
      const d = ITEMS[it.id];
      const b = syn.bonus[it.uid] || {};
      const s = G.baseStats(it.id);
      const up = G.upBonus(it.id, it.up || 0);
      maxHp += (s.maxHp || 0) + (b.maxHp || 0) + (up.maxHp || 0);
      block += (s.block || 0) + (b.block || 0) + (up.block || 0);
      regen += (s.regen || 0) + (b.regen || 0);
      manaStart += (s.mana || 0) + (b.mana || 0);
      crit += (s.crit || 0) + (b.crit || 0);
      stRegen += b.stRegen || 0;
      dodgeSum += (s.dodge || 0) + (b.dodge || 0);
      goldBonus += (s.gold || 0) + (b.gold || 0);
      barrierPerMana += (s.barrier || 0) + (b.barrier || 0);
      barrierPotion += (s.barrierPotion || 0) + (b.barrierPotion || 0);

      const rt = {
        uid: it.uid, id: it.id, name: d.name, tag: d.tag, art: it.id, rot: it.rot || 0,
        up: it.up || 0,
        dmg: (s.dmg || 0) + (up.dmg || 0) + (b.dmg || 0) + (d.stats && d.stats.dmg ? rel.dmg : 0) + (s.dmg ? ct.atk + abyssDmg + forgeAtk : 0),
        cd: s.cd, st: s.st, once: s.once, magic: s.magic,
        crit: (s.crit || 0) + (b.crit || 0) + crit * 0,
        poison: (s.poison || 0) + (b.poison || 0),
        burn: (s.burn || 0) + (b.burn || 0),
        bleed: (s.bleed || 0) + (b.bleed || 0),
        arc: (s.arc || 0) + (b.arc || 0),
        pierce: (s.pierce || 0) + (b.pierce || 0), lifesteal: (s.lifesteal || 0) + (b.lifesteal || 0),
        slow: b.slow || 0, thorns: (s.thorns || 0) + (b.thorns || 0),
        heal: ((s.heal || 0) + (up.heal || 0)) * (d.tag === 'potion' ? rel.potionMul * ct.potion : 1) + (b.heal || 0),
        stun: s.stun || 0, speed: 1 + (b.speed || 0),
        uses: s.once ? 1 : Infinity, maxUses: s.once ? 1 : Infinity, rech: 0, rechTime: 0, timer: 0, ready: false, dealt: 0
      };
      // 물약 충전: 연금술사는 2회 충전 후 6.5초마다 다시 찬다
      if (rt.heal > 0 && !rt.once) {
        const charges = run.cls === 'alchemist' ? 2 : 1;
        rt.uses = charges; rt.maxUses = charges;
        if (run.cls === 'alchemist') { rt.rechTime = 6.5; rt.potion = true; }
      }
      if (rt.cd > 0) rt.cd = rt.cd * (1 / rt.speed) * rel.cdMul * (cls.cdMul || 1);
      if (rt.dmg > 0 || rt.heal > 0 || rt.stun > 0) {
        if (rt.heal > 0) { rt.timer = 0; rt.cond = run.cls === 'alchemist' ? 0.72 : 0.62; }
        else if (rt.stun > 0 || (rt.once && rt.dmg > 0)) rt.timer = 0.15 + Math.random() * 0.1;
        else if (rt.cd > 0) rt.timer = 0.25 + Math.random() * 0.35;
      } else {
        rt.passive = true; rt.timer = 999999;
      }
      items.push(rt);
    }
    // 계약·유물: 방어도
    block += ct.block || 0;
    block += rel.blockStart || 0;
    // 클래스 패시브
    const side = {
      isPlayer: true, cls: run.cls, name: CLASSES[run.cls].name, art: CLASSES[run.cls].art,
      hp: Math.min(maxHp, run.hp), maxHp: maxHp,
      baseMaxHp: maxHp,
      block, regen, stRegen, mana: manaStart, manaMax: 10,
      st: 60, stMax: 100,
      items, statuses: { poison: 0, burn: 0, bleed: 0 },
      relics: rel, syn, crit: 0.05 + crit,
      speedMul: 1, stunned: 0, t: 0, dealt: 0, taken: 0, healed: 0, blockRating: block,
      barrierPotion, burstDealt: 0, arcaneDealt: 0, contract: ct,
      anomaly: PF.actOf(run.act).anomaly || null,
      guard: 0, zapBoost: (rel.zapBoost || 1) * ct.zap, _zapAcc: 0, asc: run.asc || 0,
      goldBonus
    };
    if (rel.zapEvery) {
      side.zapEvery = rel.zapEvery; side.zapBase = 5; side.zapManaMul = 0;
    }
    applyClass(side, run, rel);
    if (rel.takenMul && rel.takenMul !== 1) side.takenMul = (side.takenMul || 1) * rel.takenMul;
    side.critBonus = (side.critBonus || 0) + (rel.critAdd || 0);
    side.critMulBonus = rel.critMulBonus || 0;
    side.burnAdd = rel.burnAdd || 0;
    // 회피: 클래스 + 아이템 + 유물 (최대 45%)
    side.dodge = Math.min(0.45, (side.dodge || 0) + dodgeSum + (rel.dodge || 0));
    side.dodgeHeal = rel.dodgeHeal || 0;
    // 마나 방벽: 마나가 방어도로 변한다
    if (barrierPerMana) side.blockRating += barrierPerMana * side.mana;
    if (side.manaBarrier) side.blockRating += side.manaBarrier * side.mana;
    side.block = side.blockRating;
    return side;
  }

  function applyClass(side, run, rel) {
    if (run.cls === 'knight') {
      side.takenMul = 0.90;
      side.clsDmgBonus = () => Math.floor(side.block / 4);
    } else if (run.cls === 'alchemist') {
      side.potionMana = 3;
      side.potionBoost = 1.6;
      side.takenMul = 0.9;
      side.mana += 2;
      side.potionRecharge = 7;
      side.magicMul = () => 1 + Math.floor(side.mana / 2) * 0.2;
      side.manaBarrier = 1.5;        // 마나 1당 방어도 +1.5
      side.potionBurst = 0.4;        // 물약 회복량의 40%를 마법 피해로
      side.manaBurstEvery = 5;       // 5초마다 마나 3을 태워 비전 폭발
      side.manaBurstCost = 3;
      side.manaBurstBase = 5;
      side.manaBurstMul = 1.6;
    } else if (run.cls === 'assassin') {
      side.critBleed = 3;
      side.openingSpeed = 4;
      side.dodge = 0.22;
      side.critMul = 2.3;
      side.counter = 5;
      side.bleedLeech = 0.6;     // 적이 출혈로 잃는 체력의 60%를 되찾는다
      side.markCrit = 0.03;      // 출혈 중첩당 치명타 +3% (최대 +15%)
    } else if (run.cls === 'hunter') {
      side.critBonus = 0.12;      // 약점 사냥
      side.critMul = 2.3;
    } else if (run.cls === 'monk') {
      side.stRegen += 3;
      side.combo = 0;
      side.comboMax = 10;
      side.comboStep = 0.03;
      side.comboGuard = 0.012;   // 연격 1당 받는 피해 -1.2% (최대 -12%)
      side.stMul = 0.8;          // 스태미나 소모 -20%
    } else if (run.cls === 'frostsmith') {
      side.slowAdd = 0.04;        // 타격마다 적 공속 -4%
      side.chillMax = 0.45;
      side.chillDmg = 0.7;        // 냉기 1%p당 피해 +0.7%
    } else if (run.cls === 'runesmith') {
      side.zapEvery = 2.0;
      side.zapBase = 11;
      side.zapManaMul = 0.5;
    }
  }

  function enemyStats(def, act, wave, asc) {
    const depth = Math.max(0, (act || 1) - 3);
    const an = depth > 0 ? PF.anomalyOf(depth) : null;
    let scale = (1 + (wave - 1) * 0.06) * (1 + depth * 0.38);
    let dmgMul = (1 + (wave - 1) * 0.05) * (1 + depth * 0.24);
    const a = asc || 0;
    if (a >= 1) scale *= 1.12;
    if (a >= 2) dmgMul *= 1.08;
    if (a >= 4 && (def.boss || def.elite)) dmgMul *= 1.10;
    if (a >= 6 && (def.boss || def.elite)) scale *= 1.18;
    if (an) {
      if (an.hpMul) scale *= an.hpMul;
      if (an.dmgMul) dmgMul *= an.dmgMul;
    }
    let armorAdd = 0;
    if (a >= 6 && (def.boss || def.elite)) armorAdd += 4;
    if (a >= 7) armorAdd += 4;
    return {
      hp: Math.round(def.hp * scale * 1.05),
      dmg: Math.round(def.dmg * dmgMul * 1.16),
      armor: def.armor ? Math.round(def.armor * (1 + depth * 0.15 + (a >= 1 ? 0.1 : 0))) + ((an && an.armorAdd) || 0) + armorAdd : ((an && an.armorAdd) || 0) + armorAdd
    };
  }

  function buildEnemy(def, act, wave, asc, run) {
    const es = enemyStats(def, act, wave, asc);
    const ct = PF.contractsOf(run || {});
    const hp = Math.round(es.hp * ct.eHp), dmg = Math.round(es.dmg * ct.eDmg);
    const armor = es.armor + ct.eArmor;
    // 승천 7+: 적의 손이 빨라진다
    const cd = def.cd * ((asc || 0) >= 7 ? 0.9 : 1);
    const items = [{
      uid: 'e1', id: def.art, name: def.name, art: def.art,
      dmg, cd, st: 0, once: false, magic: false,
      crit: 0.05, poison: def.poison || 0, burn: def.burn || 0, bleed: def.bleed || 0,
      pierce: 0, lifesteal: 0, slow: 0, thorns: 0, heal: 0, stun: 0, speed: 1,
      uses: Infinity, timer: 0.6 + Math.random() * 0.4
    }];
    return {
      isPlayer: false, name: def.name, art: def.art, boss: !!def.boss, elite: !!def.elite,
      desc: def.desc,
      hp, maxHp: hp, block: armor, regen: 0, stRegen: 0, mana: 0, manaMax: 0,
      st: 100, stMax: 100, items, statuses: { poison: 0, burn: 0, bleed: 0 },
      crit: 0.05, speedMul: 1, stunned: 0, t: 0, dealt: 0, taken: 0, healed: 0,
      blockRating: armor, enrage: !!def.enrage, enraged: false, dodge: def.dodge || 0, asc: asc || 0
    };
  }

  const MAX_STACK = 8;
  function addStatus(side, key, n) {
    side.statuses[key] = Math.min(MAX_STACK, (side.statuses[key] || 0) + n);
  }

  function mitigation(block, pierce) {
    const eff = block * (1 - (pierce || 0));
    if (eff <= 0) return 0;
    return Math.min(0.7, eff / (eff + 42));
  }

  class Battle {
    constructor(player, enemy, onEvent) {
      this.p = player; this.e = enemy;
      this.t = 0; this.over = false; this.winner = null;
      this.onEvent = onEvent || function () {};
      this.cd = {}; this.fatigue = 0;
      this.log = [];
      const ss = (player.relics && player.relics.stunStart) || 0;
      if (ss > 0) enemy.stunned = Math.max(enemy.stunned, ss);
      const an = player.anomaly;
      if (an) {
        if (an.startPoison) { addStatus(player, 'poison', an.startPoison); addStatus(enemy, 'poison', an.startPoison); }
        if (an.critAdd) { player.crit += an.critAdd; enemy.crit += an.critAdd; }
        if (an.stunStart) enemy.stunned = Math.max(enemy.stunned, an.stunStart);
        if (an.zapBoth) {
          const setZap = s => { s.zapEvery = Math.min(s.zapEvery || 99, an.zapBoth); s.zapBase = s.zapBase || 4; s.zapManaMul = s.zapManaMul || 0; };
          setZap(player); setZap(enemy);
        }
      }
    }
    emit(ev) { this.onEvent(ev); }

    hurt(target, amount, opts) {
      opts = opts || {};
      if (target.dodge && Math.random() < target.dodge) {
        this.emit({ type: 'dodge', side: target.isPlayer ? 'p' : 'e' });
        if (target.dodgeHeal) {
          const before = target.hp;
          target.hp = Math.min(target.maxHp, target.hp + target.dodgeHeal);
          const got = Math.round(target.hp - before);
          target.healed += got;
          if (got > 0) this.emit({ type: 'dodgeheal', side: target.isPlayer ? 'p' : 'e', amount: got });
        }
        // 암살자: 흘려보내며 반격한다
        if (target.counter && !opts.noCounter) {
          const foe = target.isPlayer ? this.e : this.p;
          this.emit({ type: 'counter', side: foe.isPlayer ? 'p' : 'e', amount: target.counter });
          this.hurt(foe, target.counter, { kind: 'phys', pierce: 0.2, noCounter: true });
          target.counterDealt = (target.counterDealt || 0) + target.counter;
        }
        return 0;
      }
      const mit = mitigation(target.blockRating || target.block, opts.pierce);
      let dmg = amount * (1 - mit);
      if (target.takenMul) dmg *= target.takenMul;
      if (target.comboGuard && target.combo) dmg *= 1 - Math.min(0.12, target.combo * target.comboGuard);
      dmg = Math.max(1, Math.round(dmg));
      if (target.isPlayer && target.shield) dmg = Math.max(1, dmg);
      target.hp -= dmg;
      target.taken += dmg;
      const src = opts.source;
      if (src) src.dealt += dmg;
      this.emit({ type: 'hit', side: target.isPlayer ? 'p' : 'e', amount: dmg, crit: !!opts.crit, blocked: mit > 0.02, kind: opts.kind || 'phys' });
      if (target.hp <= 0) this.finish(!target.isPlayer ? 'p' : 'e');
      return dmg;
    }

    heal(target, amount) {
      const before = target.hp;
      target.hp = Math.min(target.maxHp, target.hp + amount);
      const got = Math.round(target.hp - before);
      target.healed += got;
      if (got > 0) this.emit({ type: 'heal', side: target.isPlayer ? 'p' : 'e', amount: got });
    }

    finish(who) {
      if (this.over) return;
      this.over = true; this.winner = who;
      this.emit({ type: 'end', winner: who, time: this.t });
    }

    step(dt) {
      if (this.over) return;
      const p = this.p, e = this.e;
      this.t += dt;
      p.t = this.t; e.t = this.t;

      // 개전 효과
      if (p.cls === 'assassin' && this.t < (p.openingSpeed || 3)) p.speedMul = 1.4;
      else if (p.cls === 'assassin') p.speedMul = 1;
      if (p.comboMax) p.speedMul = 1 + Math.min(0.30, (p.combo || 0) * p.comboStep);

      // 스태미나·재생
      for (const s of [p, e]) {
        if (s.stMax) s.st = Math.min(s.stMax, s.st + (s.stRegen || 0) * dt);
        if (s.regen) this.heal(s, s.regen * dt);
        if (s.stunned > 0) s.stunned -= dt;
      }

      // 상태이상 틱
      for (const s of [p, e]) {
        s._stAcc = (s._stAcc || 0) + dt;
        if (s._stAcc >= 2) {
          s._stAcc -= 2;
          const dmg = (s.statuses.poison || 0) + (s.statuses.burn || 0) + (s.statuses.bleed || 0);
          if (dmg > 0) {
            const tgt = s;
            tgt.hp -= dmg;
            this.emit({ type: 'status', side: s.isPlayer ? 'p' : 'e', amount: dmg });
            // 암살자: 출혈로 흘린 피를 되찾는다
            const foeS = s === p ? e : p;
            if (foeS.bleedLeech && s.statuses.bleed > 0 && foeS.hp > 0) {
              let back = Math.max(1, Math.round(s.statuses.bleed * foeS.bleedLeech));
              const beforeHp = foeS.hp;
              foeS.hp = Math.min(foeS.maxHp, foeS.hp + back);
              back = Math.round(foeS.hp - beforeHp);
              foeS.healed += back;
              if (back > 0) this.emit({ type: 'leech', side: foeS.isPlayer ? 'p' : 'e', amount: back });
            }
            if (tgt.hp <= 0) { this.finish(s.isPlayer ? 'e' : 'p'); return; }
          }
          for (const k of ['poison', 'burn', 'bleed']) {
            if (s.statuses[k] > 0) s.statuses[k] = Math.max(0, s.statuses[k] - 1);
          }
        }
      }

      // 룬술사·유물의 주기 번개
      for (const s of [p, e]) {
        if (!s.zapEvery || s.stunned > 0) continue;
        s._zapAcc = (s._zapAcc || 0) + dt;
        if (s._zapAcc >= s.zapEvery) {
          s._zapAcc -= s.zapEvery;
          const foe = s === p ? e : p;
          const dmg = Math.max(1, Math.round((s.zapBase + s.mana * (s.zapManaMul || 0)) * (s.zapBoost || 1)));
          this.emit({ type: 'zap', side: foe.isPlayer ? 'p' : 'e', amount: dmg });
          const zd = this.hurt(foe, dmg, { kind: 'magic', pierce: 0.4, source: null });
          s.zapDealt = (s.zapDealt || 0) + zd;
          if (this.over) return;
          if (s.cls === 'runesmith') foe.speedMul = Math.max(0.72, (foe.speedMul || 1) * 0.95);
        }
      }

      // 연금술사의 비전 폭발: 마나를 태워 터뜨린다
      for (const s of [p, e]) {
        if (!s.manaBurstEvery || s.stunned > 0) continue;
        s._mbAcc = (s._mbAcc || 0) + dt;
        if (s._mbAcc >= s.manaBurstEvery) {
          if (s.mana < s.manaBurstCost) { s._mbAcc = s.manaBurstEvery; continue; }
          s._mbAcc = 0;
          s.mana -= s.manaBurstCost;
          const foe = s === p ? e : p;
          let d = s.manaBurstBase + s.mana * s.manaBurstMul;
          if (s.magicMul) d = Math.round(d * s.magicMul());
          this.emit({ type: 'arcane', side: foe.isPlayer ? 'p' : 'e', amount: d, mana: Math.round(s.mana) });
          const ad = this.hurt(foe, d, { kind: 'magic', pierce: 0.35 });
          s.arcaneDealt = (s.arcaneDealt || 0) + ad;
          if (this.over) return;
        }
      }

      // 무기 발동
      for (const s of [p, e]) {
        if (s.stunned > 0) continue;
        for (const it of s.items) {
          if (it.passive) continue;
          if (it.uses <= 0) {
            // 물약 재충전
            if (it.rechTime > 0) {
              it.rech += dt * (s.speedMul || 1);
              if (it.rech >= it.rechTime) {
                it.rech = 0; it.uses = it.maxUses || 1; it.timer = 0;
                this.emit({ type: 'recharge', side: s.isPlayer ? 'p' : 'e', uid: it.uid, name: it.name });
              }
            }
            continue;
          }
          it.timer -= dt * (s.speedMul || 1) * (it.speed || 1);
          if (it.timer > 0) continue;
          if (it.cond && s.hp / s.maxHp > it.cond) { it.timer = 0; continue; }
          if (it.st > 0 && s.st < it.st) { it.timer = 0; continue; }
          this.activate(s, it, s === p ? e : p);
          if (this.over) return;
        }
      }

      // 피로
      if (this.t > 26) {
        this.fatigue += dt;
        const fdmg = Math.pow(this.t - 26, 1.35) * 0.55 * dt;
        p.hp -= fdmg; e.hp -= fdmg;
        if (p.hp <= 0 && e.hp <= 0) { this.finish('e'); return; }
        if (p.hp <= 0) { this.finish('e'); return; }
        if (e.hp <= 0) { this.finish('p'); return; }
      }
      if (this.t > 90) {
        const pr = p.hp / p.maxHp, er = e.hp / e.maxHp;
        this.finish(pr >= er ? 'p' : 'e');
      }
    }

    activate(side, it, foe) {
      if (side.comboMax) side.combo = Math.min(side.comboMax, (side.combo || 0) + 1);
      if (it.uses !== Infinity) it.uses -= 1;
      // 쿨다운 리셋
      if (it.cd > 0) it.timer = it.cd;
      else it.timer = 999;

      if (it.st > 0) side.st -= it.st * (side.stMul || 1);

      if (it.heal > 0) {
        side.potionsUsed = (side.potionsUsed || 0) + 1;
        const amt = it.heal * (side.potionBoost || 1);
        this.heal(side, amt);
        const manaGain = (side.potionMana || 0) + ((side.relics && side.relics.potionMana) || 0);
        if (manaGain) { side.mana = Math.min(side.manaMax, side.mana + manaGain); }
        this.emit({ type: 'potion', side: side.isPlayer ? 'p' : 'e', name: it.name });
        if (side.barrierPotion) {
          side.blockRating += side.barrierPotion;
          this.emit({ type: 'barrier', side: side.isPlayer ? 'p' : 'e', amount: side.barrierPotion });
        }
        // 연금술: 마신 물약이 곧 폭발한다
        if (side.potionBurst) {
          let bd = Math.max(2, Math.round(amt * side.potionBurst));
          if (side.magicMul) bd = Math.round(bd * side.magicMul());
          this.emit({ type: 'burst', side: foe.isPlayer ? 'p' : 'e', amount: bd, name: it.name });
          const bdealt = this.hurt(foe, bd, { kind: 'magic', pierce: 0.3, source: it });
          side.burstDealt = (side.burstDealt || 0) + bdealt;
          if (this.over) return;
        }
      }
      if (it.stun > 0) {
        foe.stunned = Math.max(foe.stunned, it.stun);
        this.emit({ type: 'stun', side: foe.isPlayer ? 'p' : 'e' });
      }
      if (it.dmg > 0) {
        let dmg = it.dmg;
        if (it.magic) {
          dmg += side.mana * 1.0;
          if (side.magicMul) dmg *= side.magicMul();
        }
        if (side.clsDmgBonus) dmg += side.clsDmgBonus();
        if (side.comboMax && side.combo >= side.comboMax) dmg *= 1.18;  // 연격 만개: 강타
        let critChance = it.crit + (side.isPlayer ? 0.02 : 0) + (side.critBonus || 0);
        if (side.markCrit && foe.statuses && foe.statuses.bleed > 0) critChance += Math.min(0.15, foe.statuses.bleed * side.markCrit);
        let crit = Math.random() < critChance;
        // 서리 모루지기: 이미 얼어붙은 적을 더 세게 때린다
        if (side.chillDmg && foe.chill > 0) dmg *= 1 + foe.chill * side.chillDmg;
        if (crit) dmg *= (side.critMul || 2) + (side.critMulBonus || 0);
        const RANGED = /^(bow|hunter_bow|golden_crossbow|plunder_quiver|staff|rune_staff|bomb)$/;
        this.emit({
          type: 'swing', side: side.isPlayer ? 'p' : 'e', name: it.name,
          art: it.art, magic: !!it.magic, ranged: RANGED.test(it.art || '')
        });
        this.hurt(foe, dmg, { crit, pierce: it.pierce, source: it, kind: it.magic ? 'magic' : 'phys' });
        if (this.over) return;
        if (it.arc) {
          const extra = Math.max(1, Math.round(it.arc * (side.zapBoost || 1)));
          this.emit({ type: 'zap', side: foe.isPlayer ? 'p' : 'e', amount: extra });
          const ad = this.hurt(foe, extra, { kind: 'magic', pierce: 0.35, source: it });
          side.zapDealt = (side.zapDealt || 0) + ad;
          if (this.over) return;
        }
        if (it.poison) addStatus(foe, 'poison', it.poison);
        if (it.burn) addStatus(foe, 'burn', it.burn);
        if (side.burnAdd && !it.magic) addStatus(foe, 'burn', side.burnAdd);
        if (it.bleed) addStatus(foe, 'bleed', it.bleed);
        if (crit && side.critBleed) addStatus(foe, 'bleed', side.critBleed);
        if (it.lifesteal) this.heal(side, it.lifesteal);
        if (foe.thorns && !it.magic) this.hurt(side, foe.thorns, { kind: 'thorns' });
        // 적 반격 태세
      }
      if (it.slow) foe.speedMul = Math.max(0.6, (foe.speedMul || 1) - it.slow * 0.5);
      // 서리 모루지기: 타격마다 냉기가 쌓여 적이 느려진다
      if (side.slowAdd) {
        foe.chill = Math.min(side.chillMax || 0.45, (foe.chill || 0) + side.slowAdd);
        foe.speedMul = Math.max(0.5, Math.min(foe.speedMul || 1, 1 - foe.chill));
        this.emit({ type: 'chill', side: foe.isPlayer ? 'p' : 'e', amount: Math.round(foe.chill * 100) });
      }
      if (side.enrage && !side.enraged && side.hp / side.maxHp < (side.asc >= 4 ? 0.5 : 0.35)) {
        side.enraged = true;
        side.speedMul = 1.35;
        side.blockRating += 6;
        this.emit({ type: 'enrage', side: side.isPlayer ? 'p' : 'e' });
      }
      // 승천 8+: 보스의 두 번째 격노
      if (side.asc >= 8 && side.boss && !side.enraged2 && side.hp / side.maxHp < 0.30) {
        side.enraged2 = true;
        side.speedMul = (side.speedMul || 1) * 1.25;
        side.blockRating += 5;
        side.crit += 0.10;
        this.emit({ type: 'enrage', side: side.isPlayer ? 'p' : 'e', second: true });
      }
      if (it.once) this.emit({ type: 'spent', side: side.isPlayer ? 'p' : 'e', uid: it.uid });
    }
  }

  /* 헤드리스 시뮬레이션 (밸런스 검증용) */
  function simulate(run, def, act, wave, maxT) {
    const p = buildPlayer(run);
    p.hp = Math.min(p.maxHp, run.hp);
    const e = buildEnemy(def, act, wave, run.asc || 0, run);
    const b = new Battle(p, e);
    let guard = 0;
    while (!b.over && b.t < (maxT || 95) && guard++ < 20000) b.step(1 / 30);
    return { win: b.winner === 'p', time: b.t, hp: Math.max(0, p.hp), maxHp: p.maxHp, enemyHp: Math.max(0, e.hp) };
  }

  PF.battle = { buildPlayer, buildEnemy, enemyStats, Battle, simulate, relicSet, mitigation };
})(window);
