/* 백팩 포지 택틱스 — 데이터 계층 */
(function (global) {
  'use strict';

  const TAGS = {
    weapon: '무기', shield: '방패', armor: '방어구',
    potion: '물약', food: '음식', gem: '보석', rune: '룬'
  };

  const RARITY = {
    common: { name: '일반', color: '#b9ab92' },
    rare: { name: '고급', color: '#6fa8d8' },
    epic: { name: '영웅', color: '#b07de0' },
    legendary: { name: '전설', color: '#e2a33c' },
    mythic: { name: '신화', color: '#e0524a' }
  };

  const TAG_COLORS = {
    weapon: '#d98552', shield: '#8fb0d0', armor: '#a9a9a9',
    potion: '#7fce8a', food: '#c9a86a', gem: '#b07de0', rune: '#e0a04a'
  };
  const DIRS = ['N', 'E', 'S', 'W'];
  const DIR_KO = { N: '위', E: '오른쪽', S: '아래', W: '왼쪽' };
  const DELTA = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };

  /* ── 아이템 ──────────────────────────────────────────────
     stats: dmg(피해) cd(쿨다운 초) st(스태미나) block(방어도) heal(회복)
            maxHp, regen(초당), mana, stun(초)
     stars: dir 방향 이웃의 tag 가 맞으면 발동.
            to:'self' → 이 아이템 강화, to:'other' → 그 이웃 강화
     effect 키: speed(공속+), dmg(공격력+), crit, poison, burn, bleed,
               block, maxHp, regen, lifesteal, mana, stRegen, gold, pierce
  */
  const ITEMS = {
    /* ── 무기 ── */
    rust_sword: {
      name: '철검', tag: 'weapon', rarity: 'common', price: 3, w: 1, h: 1,
      stats: { dmg: 8, cd: 1.4, st: 8 },
      stars: [{ dir: 'E', tag: 'weapon', to: 'self', effect: { speed: 0.10 }, label: '공격속도 +10%' }],
      desc: '모루에서 막 벼려낸 검. 옆에 무기가 있으면 손이 빨라진다.',
      flavor: '날은 아직 뜨겁다.'
    },
    dagger: {
      name: '단검', tag: 'weapon', rarity: 'common', price: 2, w: 1, h: 1,
      stats: { dmg: 4, cd: 0.8, st: 5 },
      stars: [{ dir: 'S', tag: 'gem', to: 'self', effect: { crit: 0.12 }, label: '치명타 +12%' }],
      desc: '짧고 빠르다. 보석을 아래에 두면 급소를 노린다.',
      flavor: '한 번에 끝내라.'
    },
    axe: {
      name: '전투도끼', tag: 'weapon', rarity: 'common', price: 5, w: 2, h: 1,
      stats: { dmg: 14, cd: 2.2, st: 12 },
      stars: [{ dir: 'W', tag: 'food', to: 'self', effect: { dmg: 3 }, label: '공격력 +3' }],
      desc: '무겁지만 한 방이 크다. 음식 곁에 두면 배가 불러 더 세진다.',
      flavor: '나무도 갑옷도 한 몸이다.'
    },
    spear: {
      name: '장창', tag: 'weapon', rarity: 'rare', price: 6, w: 3, h: 1,
      stats: { dmg: 10, cd: 1.6, st: 10 },
      stars: [{ dir: 'N', tag: 'weapon', to: 'self', effect: { dmg: 2, pierce: 0.5 }, label: '공격력 +2, 방어 관통' }],
      desc: '길게 뻗어 방어도를 절반 무시한다. 무기와 나란히 두면 더 길어진다.',
      flavor: '닿지 않을 적은 없다.'
    },
    bow: {
      name: '사냥꾼의 활', tag: 'weapon', rarity: 'rare', price: 5, w: 2, h: 1,
      stats: { dmg: 5, cd: 0.9, st: 7 },
      stars: [{ dir: 'S', tag: 'potion', to: 'self', effect: { speed: 0.12 }, label: '공격속도 +12%' }],
      desc: '연사가 빠르다. 물약을 아래에 두면 시위가 더 빨리 튕긴다.',
      flavor: '숨을 고르고, 쏘아라.'
    },
    hammer: {
      name: '대장간 망치', tag: 'weapon', rarity: 'epic', price: 8, w: 2, h: 2,
      stats: { dmg: 21, cd: 2.8, st: 16 },
      stars: [{ dir: 'E', tag: 'rune', to: 'self', effect: { burn: 2 }, label: '화상 2 부여' }],
      desc: '모루를 두드리던 망치. 룬 옆에서 불을 머금는다.',
      flavor: '쇠는 두들겨야 산다.'
    },
    staff: {
      name: '룬 지팡이', tag: 'weapon', rarity: 'rare', price: 7, w: 3, h: 1,
      stats: { dmg: 12, cd: 1.8, st: 10, mana: 1 },
      stars: [{ dir: 'N', tag: 'gem', to: 'self', effect: { mana: 1 }, label: '마나 +1' }],
      desc: '마나가 쌓일수록 피해가 커진다. 위에 보석을 두면 더 빨리 찬다.',
      flavor: '룬이 스스로 빛난다.'
    },

    /* ── 방패·방어구 ── */
    buckler: {
      name: '소형 방패', tag: 'shield', rarity: 'common', price: 2, w: 1, h: 1,
      stats: { block: 5 },
      stars: [{ dir: 'N', tag: 'weapon', to: 'self', effect: { block: 2 }, label: '방어도 +2' }],
      desc: '가볍게 막아낸다. 위에 무기를 세우면 더 단단해진다.',
      flavor: '정면은 내가 맡는다.'
    },
    tower_shield: {
      name: '철벽 방패', tag: 'shield', rarity: 'epic', price: 9, w: 2, h: 2,
      stats: { block: 14 },
      stars: [{ dir: 'E', tag: 'armor', to: 'self', effect: { block: 5 }, label: '방어도 +5' }],
      desc: '몸을 통째로 가리는 방패. 갑옷과 나란히 두면 벽이 된다.',
      flavor: '한 발짝도 내주지 않는다.'
    },
    chain_mail: {
      name: '사슬 갑옷', tag: 'armor', rarity: 'common', price: 4, w: 2, h: 2,
      stats: { block: 8, maxHp: 20 },
      stars: [],
      desc: '체력과 방어도를 함께 올린다.',
      flavor: '고리의 수만큼 버틴다.'
    },
    gauntlet: {
      name: '강철 건틀릿', tag: 'armor', rarity: 'common', price: 3, w: 1, h: 1,
      stats: { block: 3 },
      stars: [{ dir: 'W', tag: 'weapon', to: 'other', effect: { dmg: 2 }, label: '그 무기 공격력 +2' }],
      desc: '왼쪽의 무기를 단단히 쥐여 준다.',
      flavor: '쥔 손을 믿어라.'
    },

    /* ── 물약 ── */
    potion_red: {
      name: '치유 물약', tag: 'potion', rarity: 'common', price: 3, w: 1, h: 1,
      stats: { heal: 30 },
      stars: [{ dir: 'N', tag: 'food', to: 'self', effect: { heal: 10 }, label: '회복량 +10' }],
      desc: '한 번 사용하면 빈다. 위에 음식을 두면 더 많이 회복한다.',
      flavor: '쓰라리지만 살아난다.'
    },
    potion_blue: {
      name: '마나 물약', tag: 'potion', rarity: 'common', price: 3, w: 1, h: 1,
      stats: { mana: 2, st: 25 },
      stars: [{ dir: 'E', tag: 'rune', to: 'self', effect: { mana: 1 }, label: '마나 +1' }],
      desc: '마나를 채우고 스태미나를 25 회복한다.',
      flavor: '차가운 것이 목을 타고 내린다.'
    },
    potion_green: {
      name: '독 물약', tag: 'potion', rarity: 'common', price: 3, w: 1, h: 1,
      stats: {},
      stars: [{ dir: 'S', tag: 'weapon', to: 'other', effect: { poison: 2 }, label: '그 무기에 중독 부여' }],
      desc: '아래의 무기에 중독을 바른다.',
      flavor: '한 방울이면 충분하다.'
    },

    /* ── 음식 ── */
    bread: {
      name: '호밀 빵', tag: 'food', rarity: 'common', price: 2, w: 1, h: 1,
      stats: { maxHp: 18, regen: 0.5 },
      stars: [],
      desc: '최대 체력 18, 초당 재생 0.5.',
      flavor: '딱딱하지만 든든하다.'
    },
    meat: {
      name: '구운 고기', tag: 'food', rarity: 'rare', price: 4, w: 1, h: 1,
      stats: { maxHp: 25 },
      stars: [{ dir: 'N', tag: 'weapon', to: 'self', effect: { lifesteal: 1 }, label: '흡혈 1' }],
      desc: '최대 체력 25. 위의 무기에 흡혈을 준다.',
      flavor: '기름이 떨어진다.'
    },
    herb: {
      name: '약초', tag: 'food', rarity: 'common', price: 2, w: 1, h: 1,
      stats: { regen: 1.2 },
      stars: [],
      desc: '초당 재생 1.2.',
      flavor: '숲의 냄새가 난다.'
    },

    /* ── 보석 ── */
    ruby: {
      name: '루비', tag: 'gem', rarity: 'rare', price: 4, w: 1, h: 1,
      stats: {},
      stars: [{ dir: 'W', tag: 'weapon', to: 'other', effect: { dmg: 3 }, label: '그 무기 공격력 +3' }],
      desc: '왼쪽 무기에 화염의 힘을 준다.',
      flavor: '안에서 불이 산다.'
    },
    sapphire: {
      name: '사파이어', tag: 'gem', rarity: 'rare', price: 4, w: 1, h: 1,
      stats: { mana: 1 },
      stars: [{ dir: 'W', tag: 'weapon', to: 'other', effect: { mana: 1 }, label: '그 무기 마나 +1' }],
      desc: '마나 1. 왼쪽 무기에 마나를 흘려보낸다.',
      flavor: '바다가 굳으면 이렇다.'
    },
    topaz: {
      name: '토파즈', tag: 'gem', rarity: 'rare', price: 4, w: 1, h: 1,
      stats: {},
      stars: [{ dir: 'W', tag: 'weapon', to: 'other', effect: { speed: 0.08 }, label: '그 무기 공속 +8%' }],
      desc: '왼쪽 무기의 손을 빠르게 한다.',
      flavor: '번개가 잠든 돌.'
    },

    /* ── 룬 ── */
    rune_fire: {
      name: '화염 룬', tag: 'rune', rarity: 'rare', price: 5, w: 1, h: 1,
      stats: {},
      stars: [{ dir: 'W', tag: 'weapon', to: 'other', effect: { burn: 2 }, label: '그 무기에 화상 2' }],
      desc: '왼쪽 무기의 공격에 화상을 묻힌다.',
      flavor: '돌이 타들어 간다.'
    },
    rune_frost: {
      name: '서리 룬', tag: 'rune', rarity: 'rare', price: 5, w: 1, h: 1,
      stats: {},
      stars: [{ dir: 'W', tag: 'weapon', to: 'other', effect: { slow: 0.08 }, label: '그 무기에 냉기 부여' }],
      desc: '왼쪽 무기의 적을 늦춘다.',
      flavor: '숨이 얼어붙는다.'
    },
    rune_blood: {
      name: '피의 룬', tag: 'rune', rarity: 'epic', price: 6, w: 1, h: 1,
      stats: {},
      stars: [{ dir: 'W', tag: 'weapon', to: 'other', effect: { bleed: 2 }, label: '그 무기에 출혈 2' }],
      desc: '왼쪽 무기의 공격에 출혈을 더한다.',
      flavor: '상처가 아물지 않는다.'
    },

    rune_storm: {
      name: '뇌전 룬', tag: 'rune', rarity: 'rare', price: 5, w: 1, h: 1,
      stats: {},
      stars: [{ dir: 'W', tag: 'weapon', to: 'other', effect: { arc: 3 }, label: '그 무기에 번개 +3' }],
      desc: '왼쪽 무기의 공격에 번개를 더한다. 룬술사의 손에서는 두 배로 타오른다.',
      flavor: '구름이 돌 안에서 운다.'
    },
    thunder_core: {
      name: '뇌옥', tag: 'gem', rarity: 'epic', price: 6, w: 1, h: 1,
      stats: { mana: 1 },
      stars: [{ dir: 'W', tag: 'weapon', to: 'other', effect: { arc: 2 }, label: '그 무기에 번개 +2' }],
      desc: '마나 1. 왼쪽 무기에 번개를 흘려보낸다.',
      flavor: '심장이 번쩍인다.'
    },
    storm_staff: {
      name: '뇌운 지팡이', tag: 'weapon', rarity: 'epic', price: 11, w: 3, h: 1,
      stats: { dmg: 14, cd: 1.5, st: 9, mana: 1, magic: true },
      stars: [{ dir: 'N', tag: 'gem', to: 'self', effect: { mana: 1 }, label: '마나 +1' }],
      desc: '타격마다 번개를 부른다. 위에 보석을 두면 마나가 더 빨리 찬다.',
      flavor: '폭풍은 기다려 준다.'
    },
    thunderstaff: {
      name: '뇌격의 철퇴', tag: 'weapon', rarity: 'legendary', price: 22, w: 3, h: 1,
      stats: { dmg: 24, cd: 2.2, st: 14, arc: 4 },
      stars: [{ dir: 'E', tag: 'rune', to: 'self', effect: { dmg: 4 }, label: '공격력 +4' }],
      desc: '내려치면 벼락이 따라붙는다. 룬 옆에서 더 무거워진다.',
      flavor: '하늘이 대신 내리친다.'
    },

    /* ── 연금 확장 (v2.0) ── */
    alchemy_flask: {
      name: '연금 플라스크', tag: 'potion', rarity: 'rare', price: 6, w: 2, h: 1,
      stats: { heal: 13, mana: 1, cd: 3.4 },
      stars: [
        { dir: 'W', tag: 'weapon', to: 'self', effect: { heal: 7 }, label: '회복량 +7' },
        { dir: 'E', tag: 'rune', to: 'self', effect: { mana: 1 }, label: '마나 +1' }
      ],
      desc: '덜어 마셔도 다시 차오르는 플라스크. 체력이 낮으면 3.4초마다 한 모금씩 마신다.',
      flavor: '바닥을 봐도 다시 찬다.'
    },
    mana_barrier: {
      name: '마나 방벽 룬', tag: 'rune', rarity: 'epic', price: 7, w: 1, h: 1,
      stats: { mana: 1, barrier: 3, barrierPotion: 4 },
      stars: [{ dir: 'S', tag: 'potion', to: 'self', effect: { block: 4 }, label: '방어도 +4' }],
      desc: '마나 1마다 방어도 +3, 물약을 마실 때마다 방어도 +4. 마나가 곧 벽이 된다.',
      flavor: '빛이 굳어 막아선다.'
    },
    boiling_elixir: {
      name: '끓는 비약', tag: 'potion', rarity: 'epic', price: 8, w: 1, h: 1,
      stats: { dmg: 15, cd: 4.2, st: 6, mana: 1, magic: true, burn: 1 },
      stars: [{ dir: 'N', tag: 'rune', to: 'self', effect: { dmg: 4 }, label: '공격력 +4' }],
      desc: '4.2초마다 적에게 던져 마법 피해 15와 화상 1. 마나가 쌓이면 더 뜨겁게 끓는다.',
      flavor: '뚜껑을 열면 안 된다.'
    },

    /* ── 특수 형태(폴리오미노) ── */
    hook_axe: {
      name: '갈고리 도끼', tag: 'weapon', rarity: 'rare', price: 6, w: 2, h: 2,
      shape: ['X.', 'XX'],
      stats: { dmg: 13, cd: 1.4, st: 9, bleed: 1 },
      stars: [{ dir: 'E', tag: 'weapon', to: 'self', effect: { speed: 0.12 }, label: '공격속도 +12%' }],
      desc: 'L자로 비어 있는 칸에 다른 무기를 끼워 넣을 수 있다. 그 무기가 있으면 빨라진다.',
      flavor: '걸어서 끌어온다.'
    },
    war_maul: {
      name: '전쟁 망치', tag: 'weapon', rarity: 'epic', price: 9, w: 3, h: 2,
      shape: ['XXX', '.X.'],
      stats: { dmg: 23, cd: 2.3, st: 15 },
      stars: [{ dir: 'S', tag: 'armor', to: 'self', effect: { block: 4 }, label: '방어도 +4' }],
      desc: 'T자 머리 아래 빈 칸에 방어구를 끼우면 중심이 잡혀 단단해진다.',
      flavor: '머리부터 내려온다.'
    },
    keep_shield: {
      name: '성채 방패', tag: 'shield', rarity: 'legendary', price: 15, w: 3, h: 3,
      shape: ['X..', 'X..', 'XXX'],
      stats: { block: 24, thorns: 3 },
      stars: [
        { dir: 'E', tag: 'armor', to: 'self', effect: { block: 6 }, label: '방어도 +6' },
        { dir: 'S', tag: 'weapon', to: 'self', effect: { thorns: 3 }, label: '반사 +3' }
      ],
      desc: 'L자 거대 방패. 안쪽 빈 2×2에 갑옷을 통째로 들여놓을 수 있다. 회전하면 오목한 방향이 바뀐다.',
      flavor: '문이 아니라 성벽이다.'
    },
    fork_staff: {
      name: '쌍갈래 지팡이', tag: 'weapon', rarity: 'epic', price: 11, w: 3, h: 2,
      shape: ['XXX', '.X.'],
      stats: { dmg: 16, cd: 1.7, st: 11, mana: 2, magic: true },
      stars: [
        { dir: 'W', tag: 'gem', to: 'self', effect: { mana: 1 }, label: '마나 +1' },
        { dir: 'E', tag: 'gem', to: 'self', effect: { dmg: 3 }, label: '공격력 +3' }
      ],
      desc: 'T자로 뻗은 두 갈래가 각각 보석을 받는다. 아래 빈 두 칸에 물약을 끼워 넣어도 된다.',
      flavor: '하나를 부르면 둘이 답한다.'
    },
    saw_axe: {
      name: '톱니 도끼', tag: 'weapon', rarity: 'epic', price: 10, w: 3, h: 2,
      shape: ['XX.', '.XX'],
      stats: { dmg: 19, cd: 1.8, st: 12, bleed: 2 },
      stars: [{ dir: 'N', tag: 'rune', to: 'self', effect: { speed: 0.14 }, label: '공격속도 +14%' }],
      desc: 'Z자 날이 두 번 베고 비틀어 뜯는다. 위쪽 룬이 날을 더 빠르게 돈다.',
      flavor: '한 번 베면 두 번 아물지 않는다.'
    },

    /* ── 기타 ── */
    whetstone: {
      name: '숫돌', tag: 'food', rarity: 'common', price: 2, w: 1, h: 1,
      stats: {},
      stars: [{ dir: 'E', tag: 'weapon', to: 'other', effect: { dmg: 2 }, label: '그 무기 공격력 +2' }],
      desc: '오른쪽 무기를 갈아 준다. 합성 재료로도 쓴다.',
      flavor: '날은 갈수록 밝아진다.'
    },
    bomb: {
      name: '화염병', tag: 'potion', rarity: 'rare', price: 3, w: 1, h: 1,
      stats: { dmg: 25, cd: 999, st: 0, once: true },
      stars: [{ dir: 'S', tag: 'weapon', to: 'self', effect: { dmg: 3 }, label: '공격력 +3' }],
      desc: '전투 시작 직후 한 번만 터진다.',
      flavor: '던지고 뒤로 물러나.'
    },
    lantern: {
      name: '등불', tag: 'gem', rarity: 'common', price: 2, w: 1, h: 1,
      stats: { crit: 0.08 },
      stars: [],
      desc: '치명타 +8%.',
      flavor: '어둠 속에서도 급소가 보인다.'
    },
    bell: {
      name: '전쟁 종', tag: 'rune', rarity: 'epic', price: 6, w: 1, h: 1,
      stats: { stun: 1.2 },
      stars: [{ dir: 'S', tag: 'weapon', to: 'self', effect: { speed: 0.08 }, label: '공격속도 +8%' }],
      desc: '전투 시작 시 적을 1.2초 기절시킨다.',
      flavor: '울리면 누구나 멈춘다.'
    },

    /* ── 합성: 1단계 ── */
    hero_sword: {
      name: '영웅검', tag: 'weapon', rarity: 'epic', price: 12, w: 1, h: 1,
      stats: { dmg: 15, cd: 1.3, st: 9 },
      stars: [{ dir: 'E', tag: 'weapon', to: 'self', effect: { speed: 0.10, dmg: 2 }, label: '공속 +10%, 공격력 +2' }],
      desc: '숫돌로 벼려낸 철검. 날이 훨씬 밝다.',
      flavor: '이름을 얻을 자격이 있다.'
    },
    flame_greatsword: {
      name: '화염 대검', tag: 'weapon', rarity: 'epic', price: 16, w: 2, h: 2,
      stats: { dmg: 26, cd: 2.0, st: 14 },
      stars: [{ dir: 'W', tag: 'food', to: 'self', effect: { dmg: 3 }, label: '공격력 +3' }],
      desc: '도끼와 화염 룬이 하나가 되었다. 타격마다 화상 3.',
      flavor: '쇠가 스스로 타오른다.'
    },
    frost_shield: {
      name: '서리 방패', tag: 'shield', rarity: 'epic', price: 16, w: 2, h: 2,
      stats: { block: 20 },
      stars: [{ dir: 'E', tag: 'armor', to: 'self', effect: { block: 5 }, label: '방어도 +5' }],
      desc: '맞을 때마다 적을 늦춘다.',
      flavor: '부딪히는 순간 얼어붙는다.'
    },
    venom_dagger: {
      name: '독니 단검', tag: 'weapon', rarity: 'epic', price: 12, w: 1, h: 1,
      stats: { dmg: 7, cd: 0.7, st: 5, poison: 3 },
      stars: [{ dir: 'S', tag: 'gem', to: 'self', effect: { crit: 0.12 }, label: '치명타 +12%' }],
      desc: '타격마다 중독 3을 쌓는다.',
      flavor: '아주 작은 상처면 된다.'
    },
    holy_relic: {
      name: '성수', tag: 'potion', rarity: 'epic', price: 12, w: 1, h: 1,
      stats: { heal: 50, regen: 1.5 },
      stars: [{ dir: 'N', tag: 'food', to: 'self', effect: { heal: 15 }, label: '회복량 +15' }],
      desc: '회복 50, 초당 재생 1.5.',
      flavor: '축복은 마시는 것이다.'
    },
    rune_staff: {
      name: '대현자의 지팡이', tag: 'weapon', rarity: 'legendary', price: 18, w: 3, h: 1,
      stats: { dmg: 18, cd: 1.6, st: 10, mana: 2, magic: true },
      stars: [{ dir: 'N', tag: 'gem', to: 'self', effect: { mana: 1 }, label: '마나 +1' }],
      desc: '마나가 쌓일수록 피해가 커지는 마법 무기.',
      flavor: '별이 손끝에서 돈다.'
    },
    rune_armor: {
      name: '룬 갑주', tag: 'armor', rarity: 'epic', price: 14, w: 2, h: 2,
      stats: { block: 12, maxHp: 30, thorns: 4 },
      stars: [],
      desc: '방어도 12, 최대 체력 30, 공격받으면 4 반사.',
      flavor: '갑옷이 스스로 불을 뿜는다.'
    },
    hunter_bow: {
      name: '폭풍의 활', tag: 'weapon', rarity: 'epic', price: 14, w: 2, h: 1,
      stats: { dmg: 8, cd: 0.6, st: 6 },
      stars: [{ dir: 'S', tag: 'potion', to: 'self', effect: { speed: 0.12 }, label: '공격속도 +12%' }],
      desc: '번개를 시위에 걸었다. 초당 피해가 압도적이다.',
      flavor: '한 번의 폭풍.'
    },
    blood_hammer: {
      name: '피의 망치', tag: 'weapon', rarity: 'legendary', price: 20, w: 2, h: 2,
      stats: { dmg: 28, cd: 2.6, st: 16, bleed: 3 },
      stars: [{ dir: 'E', tag: 'rune', to: 'self', effect: { burn: 2 }, label: '화상 2 부여' }],
      desc: '타격마다 출혈 3. 룬 옆에서 불까지 붙는다.',
      flavor: '적힌 이름은 지워진다.'
    },
    hero_longsword: {
      name: '영웅 장검', tag: 'weapon', rarity: 'legendary', price: 24, w: 2, h: 1,
      stats: { dmg: 23, cd: 1.4, st: 10 },
      stars: [{ dir: 'E', tag: 'weapon', to: 'self', effect: { speed: 0.12, dmg: 3 }, label: '공속 +12%, 공격력 +3' }],
      desc: '두 번 벼려 완성된 장검. 균형이 완벽하다.',
      flavor: '날카로움의 끝.'
    },

    /* ── 모루의 유산 (v3.4) ── */
    guardian_grail: {
      name: '수호의 성배', tag: 'armor', rarity: 'rare', price: 6, w: 1, h: 1,
      stats: { block: 5, regen: 0.8 },
      stars: [{ dir: 'N', tag: 'weapon', to: 'self', effect: { maxHp: 10 }, label: '최대 체력 +10' }],
      desc: '방어도 5, 초당 재생 0.8. 위에 무기를 세우면 성배가 더 크게 채워진다.',
      flavor: '마시는 이가 곧 성벽이다.'
    },
    thunder_fist: {
      name: '천둥 주먹', tag: 'weapon', rarity: 'epic', price: 11, w: 1, h: 1,
      stats: { dmg: 9, cd: 0.7, st: 6, arc: 1 },
      stars: [{ dir: 'E', tag: 'weapon', to: 'self', effect: { speed: 0.10, arc: 1 }, label: '공속 +10%, 번개 +1' }],
      desc: '0.7초마다 번개를 머금은 주먹이 날아간다. 옆에 무기를 두면 손이 더 빨라진다.',
      flavor: '주먹이 닿기 전에 하늘이 먼저 닿는다.'
    },
    storm_charm: {
      name: '폭풍 부적', tag: 'gem', rarity: 'epic', price: 7, w: 1, h: 1,
      stats: { mana: 2, arc: 2 },
      stars: [{ dir: 'W', tag: 'weapon', to: 'other', effect: { arc: 2 }, label: '그 무기에 번개 +2' }],
      desc: '마나 2, 번개 +2. 왼쪽 무기에 번개를 2 더한다. 보석 두 개를 녹여 만든다.',
      flavor: '작은 폭풍이 목에 걸려 있다.'
    },

    /* ── 전리품 사냥꾼 (v4.4) ── */
    bounty_charm: {
      name: '현상금 부적', tag: 'gem', rarity: 'rare', price: 5, w: 1, h: 1, hunter: true,
      stats: { crit: 0.06, gold: 2 },
      stars: [{ dir: 'S', tag: 'weapon', to: 'other', effect: { crit: 0.10 }, label: '그 무기 치명타 +10%' }],
      desc: '치명타 +6%, 전투에서 이기면 골드 +2. 아래 무기에 현상금의 감각을 옮긴다.',
      flavor: '머리값이 붙은 짐승만 쫓는다.'
    },
    loot_dagger: {
      name: '약탈의 단검', tag: 'weapon', rarity: 'rare', price: 6, w: 1, h: 1, hunter: true,
      stats: { dmg: 6, cd: 0.75, st: 5, lifesteal: 1, gold: 1 },
      desc: '빠르게 찔러 상처에서 1을 되받는다. 전투에서 이기면 골드 +1. 아래 보석이 급소를 밝힌다.',
      stars: [{ dir: 'S', tag: 'gem', to: 'self', effect: { crit: 0.12 }, label: '치명타 +12%' }],
      flavor: '쓸 만한 것은 주워 온다.'
    },
    hunter_pouch: {
      name: '사냥 주머니', tag: 'armor', rarity: 'rare', price: 7, w: 2, h: 2, hunter: true,
      stats: { block: 6, maxHp: 16, gold: 2 },
      stars: [
        { dir: 'W', tag: 'weapon', to: 'self', effect: { lifesteal: 1 }, label: '흡혈 1' },
        { dir: 'E', tag: 'potion', to: 'self', effect: { heal: 8 }, label: '회복량 +8' }
      ],
      desc: '방어도 6, 최대 체력 16, 전투 승리 시 골드 +2. 왼쪽 무기가 상처를 핥고, 오른쪽 물약이 진해진다.',
      flavor: '무엇이 들어 있을지는 열어 봐야 안다.'
    },
    golden_crossbow: {
      name: '황금 석궁', tag: 'weapon', rarity: 'epic', price: 13, w: 2, h: 1, hunter: true,
      stats: { dmg: 13, cd: 1.05, st: 8, pierce: 0.3, gold: 3 },
      stars: [{ dir: 'W', tag: 'gem', to: 'self', effect: { speed: 0.12, crit: 0.06 }, label: '공속 +12%, 치명타 +6%' }],
      desc: '방어도를 30% 무시하는 황금 화살. 전투에서 이기면 골드 +3. 왼쪽 보석이 시위를 당긴다.',
      flavor: '쏜 화살은 골드가 되어 돌아온다.'
    },
    plunder_quiver: {
      name: '약탈의 화살통', tag: 'weapon', rarity: 'mythic', price: 34, w: 2, h: 1, hunter: true,
      stats: { dmg: 13, cd: 0.6, st: 6, crit: 0.10, pierce: 0.3, gold: 4 },
      stars: [
        { dir: 'E', tag: 'weapon', to: 'self', effect: { speed: 0.14 }, label: '공격속도 +14%' },
        { dir: 'S', tag: 'gem', to: 'self', effect: { crit: 0.10 }, label: '치명타 +10%' }
      ],
      desc: '석궁이 화살통과 하나가 되었다. 0.6초마다 방어도 30% 무시, 치명타 +10%, 승리 시 골드 +4.',
      flavor: '전장이 곧 노다지다.'
    },

    /* ── 그림자 (v2.9) ── */
    shadow_cloak: {
      name: '그림자 망토', tag: 'armor', rarity: 'epic', price: 8, w: 2, h: 2,
      stats: { block: 8, maxHp: 14, dodge: 0.07 },
      stars: [
        { dir: 'W', tag: 'weapon', to: 'self', effect: { dodge: 0.04 }, label: '회피 +4%' },
        { dir: 'S', tag: 'gem', to: 'self', effect: { block: 4 }, label: '방어도 +4' }
      ],
      desc: '방어도 8, 최대 체력 14, 회피 +7%. 왼쪽 무기를 두르면 그림자가 더 짙어진다.',
      flavor: '빛이 지나가도 자국이 없다.'
    },
    poison_needle: {
      name: '독침 비수', tag: 'weapon', rarity: 'rare', price: 6, w: 1, h: 1,
      stats: { dmg: 5, cd: 0.65, st: 4, poison: 3, pierce: 0.25 },
      stars: [{ dir: 'S', tag: 'potion', to: 'self', effect: { poison: 2 }, label: '중독 +2' }],
      desc: '아주 빠른 잽. 타격마다 중독 3을 쌓고 방어도를 25% 무시한다. 아래 물약이 독을 진하게 만든다.',
      flavor: '한 방울이면 사흘을 앓는다.'
    },
    blood_dagger: {
      name: '혈액 단검', tag: 'weapon', rarity: 'epic', price: 10, w: 1, h: 1,
      stats: { dmg: 8, cd: 0.85, st: 5, bleed: 2, lifesteal: 2 },
      stars: [{ dir: 'S', tag: 'gem', to: 'self', effect: { crit: 0.10, lifesteal: 1 }, label: '치명타 +10%, 흡혈 +1' }],
      desc: '타격마다 출혈 2, 입힌 상처에서 체력 2를 되받는다. 아래 보석이 급소를 밝힌다.',
      flavor: '피는 흘리되, 버리지는 않는다.'
    },

    /* ── 심연 전용 (v2.4) ── */
    abyss_shard: {
      name: '심연 파편', tag: 'gem', rarity: 'legendary', price: 7, w: 1, h: 1, abyss: true,
      stats: { mana: 2, arc: 3 },
      stars: [
        { dir: 'W', tag: 'weapon', to: 'other', effect: { bleed: 2 }, label: '그 무기에 출혈 2' },
        { dir: 'E', tag: 'rune', to: 'self', effect: { arc: 2 }, label: '번개 +2' }
      ],
      desc: '심연에서만 나오는 보석. 마나 2와 번개 +3, 왼쪽 무기에 출혈을 묻힌다. 심연 층에서만 상점에 나온다.',
      flavor: '빛이 반대로 흐른다.'
    },
    ash_grail: {
      name: '재의 성배', tag: 'potion', rarity: 'legendary', price: 9, w: 1, h: 1, abyss: true,
      stats: { heal: 32, cd: 6, mana: 2 },
      stars: [{ dir: 'N', tag: 'food', to: 'self', effect: { heal: 10 }, label: '회복량 +10' }],
      desc: '6초마다 다시 차오르는 잿빛 술. 회복 32와 마나 2. 심연 층에서만 상점에 나온다.',
      flavor: '마시면 재맛이 난다.'
    },

    /* ── 합성: 2단계 (신화) ── */
    abyss_blade: {
      name: '심연의 대검', tag: 'weapon', rarity: 'mythic', price: 40, w: 2, h: 2,
      stats: { dmg: 38, cd: 1.8, st: 14, burn: 2, bleed: 2 },
      stars: [{ dir: 'W', tag: 'rune', to: 'self', effect: { dmg: 5 }, label: '공격력 +5' }],
      desc: '심연이 깃든 검. 화상과 출혈을 함께 남긴다.',
      flavor: '들고 있는 것만으로 어둠이 자란다.'
    },
    eternal_shield: {
      name: '영겁의 방패', tag: 'shield', rarity: 'mythic', price: 40, w: 2, h: 2,
      stats: { block: 30, thorns: 8 },
      stars: [{ dir: 'E', tag: 'armor', to: 'self', effect: { block: 8 }, label: '방어도 +8' }],
      desc: '방어도 30, 피격 시 8 반사. 사실상 무너지지 않는다.',
      flavor: '태양이 방패 뒤에 숨었다.'
    },
    shadow_fang: {
      name: '그림자 송곳니', tag: 'weapon', rarity: 'mythic', price: 34, w: 2, h: 1,
      stats: { dmg: 14, cd: 0.8, st: 6, bleed: 3, poison: 2, lifesteal: 3, pierce: 0.3 },
      stars: [
        { dir: 'E', tag: 'weapon', to: 'self', effect: { speed: 0.14 }, label: '공격속도 +14%' },
        { dir: 'W', tag: 'rune', to: 'self', effect: { bleed: 2 }, label: '출혈 +2' }
      ],
      desc: '두 비수가 하나로 녹아 붙었다. 타격마다 출혈 3·중독 2, 흡혈 3, 방어도 30% 무시.',
      flavor: '상처가 어둠을 기억한다.'
    }
  };

  /* ── 합성 레시피 ── */
  const RECIPES = [
    { a: 'rust_sword', b: 'whetstone', into: 'hero_sword' },
    { a: 'hero_sword', b: 'whetstone', into: 'hero_longsword' },
    { a: 'axe', b: 'rune_fire', into: 'flame_greatsword' },
    { a: 'tower_shield', b: 'rune_frost', into: 'frost_shield' },
    { a: 'dagger', b: 'potion_green', into: 'venom_dagger' },
    { a: 'potion_red', b: 'herb', into: 'holy_relic' },
    { a: 'staff', b: 'sapphire', into: 'rune_staff' },
    { a: 'chain_mail', b: 'rune_fire', into: 'rune_armor' },
    { a: 'bow', b: 'topaz', into: 'hunter_bow' },
    { a: 'hammer', b: 'rune_blood', into: 'blood_hammer' },
    { a: 'flame_greatsword', b: 'rune_blood', into: 'abyss_blade' },
    { a: 'frost_shield', b: 'ruby', into: 'eternal_shield' },
    { a: 'staff', b: 'rune_storm', into: 'storm_staff' },
    { a: 'hammer', b: 'rune_storm', into: 'thunderstaff' },
    { a: 'potion_green', b: 'rune_fire', into: 'boiling_elixir' },
    { a: 'potion_blue', b: 'rune_frost', into: 'mana_barrier' },
    { a: 'alchemy_flask', b: 'herb', into: 'holy_relic' },
    { a: 'hook_axe', b: 'rune_blood', into: 'saw_axe' },
    { a: 'tower_shield', b: 'rune_blood', into: 'keep_shield' },
    { a: 'staff', b: 'topaz', into: 'fork_staff' },
    { a: 'buckler', b: 'herb', into: 'guardian_grail' },
    { a: 'gauntlet', b: 'rune_storm', into: 'thunder_fist' },
    { a: 'sapphire', b: 'topaz', into: 'storm_charm' },
    { a: 'dagger', b: 'rune_blood', into: 'blood_dagger' },
    { a: 'poison_needle', b: 'potion_green', into: 'venom_dagger' },
    { a: 'blood_dagger', b: 'poison_needle', into: 'shadow_fang' },
    { a: 'rune_blood', b: 'abyss_shard', into: 'abyss_blade' },
    { a: 'alchemy_flask', b: 'abyss_shard', into: 'ash_grail' },
    { a: 'hunter_bow', b: 'bounty_charm', into: 'golden_crossbow' },
    { a: 'golden_crossbow', b: 'loot_dagger', into: 'plunder_quiver' }
  ];

  /* ── 클래스 ── */
  const CLASSES = {
    knight: {
      name: '강철 기사', art: 'knight', tagline: '버티는 자가 이긴다',
      hp: 115, gold: 12,
      desc: '방어도 4당 공격력 +1. 받는 피해 10% 감소.',
      passive: 'knight',
      passiveText: '방어도 4당 공격력 +1 · 피해 10% 감소',
      start: ['rust_sword', 'buckler', 'chain_mail']
    },
    alchemist: {
      name: '비전 연금술사', art: 'alchemist', tagline: '한 병에 판이 뒤집힌다',
      hp: 132, gold: 14,
      desc: '물약 2회 충전(6.5초 재충전), 효과 +60%. 물약이 되돌아오면 마법 폭발, 마나 1당 방어도 +2, 4.5초마다 마나 3을 태워 비전 폭발. 마나 2당 마법 피해 +20%, 피해 10% 감소.',
      passive: 'alchemist',
      passiveText: '물약 2회 충전·재충전 · 효과 +60% · 물약 사용 시 마법 폭발 · 마나 1당 방어도 +2 · 4.5초마다 비전 폭발 · 마나 2당 마법 +20%',
      start: ['staff', 'dagger', 'potion_blue', 'potion_red']
    },
    runesmith: {
      name: '폭풍 룬술사', art: 'runesmith', tagline: '룬이 하늘을 부른다',
      hp: 124, gold: 13,
      desc: '룬·보석 시너지 +70%, 2.0초마다 번개가 적을 때린다(기본 11). 마나 2당 번개 +1.',
      passive: 'runesmith',
      passiveText: '룬·보석 시너지 +70% · 2.0초마다 번개 · 마나 2당 번개 +1',
      start: ['storm_staff', 'rune_storm', 'thunder_core']
    },
    monk: {
      name: '잿불 수도사', art: 'monk', tagline: '멈추지 않는 주먹이 이긴다',
      hp: 112, gold: 13, cdMul: 0.8,
      desc: '모든 무기 쿨다운 -20%, 스태미나 회복 +3/초. 무기를 칠 때마다 연격이 쌓여 공격속도 +3%(최대 +24%). 대신 받는 피해 +5%.',
      passive: 'monk',
      passiveText: '무기 쿨다운 -20% · 스태미나 +3/초 · 연격마다 공속 +3%(최대 +24%) · 받는 피해 +5%',
      start: ['spear', 'whetstone', 'gauntlet']
    },
    hunter: {
      name: '전리품 사냥꾼', art: 'hunter', tagline: '가방이 곧 전리품이다',
      hp: 126, gold: 20, startLevel: 1, saleRate: 0.30, sellMul: 0.75, freeReroll: 3, goldBonus: 5, priceMul: 0.85,
      desc: '처음부터 5×4 가방. 치명타 +12%(피해 2.3배). 상점 가격 -15%, 세일 30%, 판매가 75%, 리롤 첫 3회 무료, 전투마다 골드 +5.',
      passive: 'hunter',
      passiveText: '치명타 +12%·2.3배 · 시작 5×4 가방 · 가격 -15% · 세일 30% · 판매 75% · 무료 리롤 3 · 전투 골드 +5',
      start: ['bow', 'dagger', 'potion_red', 'topaz']
    },
    frostsmith: {
      name: '서리 모루지기', art: 'frostsmith', tagline: '식히고, 부러뜨린다',
      hp: 118, gold: 13,
      desc: '모든 무기 타격에 냉기를 묻혀 적 공격속도를 4%씩(최대 45%) 늦춘다. 느려진 적에게 최대 +32% 피해. 룬·보석 시너지 +30%.',
      passive: 'frostsmith',
      passiveText: '타격마다 냉기(적 공속 -4%, 최대 -45%) · 느린 적 피해 +최대 32% · 룬·보석 시너지 +30%',
      start: ['staff', 'rune_frost', 'sapphire']
    },
    assassin: {
      name: '그림자 암살자', art: 'assassin', tagline: '끝은 한 번이면 된다',
      hp: 116, gold: 14,
      desc: '치명타 피해 2.3배, 치명타 시 출혈 3. 22% 확률로 피하며 회피할 때마다 5 반격. 출혈 중인 적에게 치명타 +3%/중첩(최대 15%), 적이 출혈로 잃는 체력의 60%를 되찾는다. 전투 시작 4초간 공격속도 +40%.',
      passive: 'assassin',
      passiveText: '치명타 2.3배·출혈 3 · 회피 22% + 반격 5 · 출혈 적 치명타 +3%/중첩 · 출혈 피해 60% 흡혈 · 개전 4초 공속 +40%',
      start: ['dagger', 'potion_green', 'topaz']
    }
  };

  /* ── 유물 ── */
  const RELICS = [
    { id: 'breath', art: 'relic_breath', name: '대장장이의 숨결', desc: '모든 무기 쿨다운 -8%', effect: { cdMul: 0.92 } },
    { id: 'greed', art: 'relic_greed', name: '탐욕의 동전', desc: '상점마다 골드 +3', effect: { gold: 3 } },
    { id: 'heart', art: 'relic_heart', name: '강철 심장', desc: '최대 체력 +25', effect: { maxHp: 25 } },
    { id: 'notes', art: 'relic_notes', name: '연금술 노트', desc: '물약 효과 +50%', effect: { potionMul: 1.5 } },
    { id: 'sigil', art: 'relic_sigil', name: '룬 각인', desc: '룬 시너지 효과 2배', effect: { runeMul: 2 } },
    { id: 'anvil', art: 'relic_anvil', name: '모루의 축복', desc: '합성 시 최대 체력 +10', effect: { forgeHp: 10 } },
    { id: 'thrift', art: 'relic_thrift', name: '짠돌이 장부', desc: '상점 리롤 첫 2회 무료', effect: { freeReroll: 2 } },
    { id: 'whet', art: 'relic_whet', name: '갈림의 기억', desc: '무기 공격력 +4', effect: { dmg: 4 } },
    { id: 'storm', art: 'relic_storm', name: '폭풍의 심장', desc: '번개 피해 +50% · 4초마다 벼락', effect: { zapBoost: 1.5, zapEvery: 4 } },
    { id: 'hourglass', art: 'relic_hourglass', name: '멈춘 모래시계', desc: '전투 시작 시 적 2초 기절', effect: { stunStart: 2 } },
    { id: 'crucible', art: 'relic_crucible', name: '연금 도가니', desc: '물약 효과 +40% · 물약 사용 시 마나 +1', effect: { potionMul: 1.4, potionMana: 1 } },
    { id: 'abyss_heart', art: 'relic_abyss_heart', name: '심연의 심장', desc: '심연 층당 무기 공격력 +2', effect: { abyssDmg: 2 }, abyss: true },
    { id: 'corrupt_anvil', art: 'relic_corrupt_anvil', name: '타락한 모루', desc: '합성할 때마다 모든 무기 공격력 +1 (누적)', effect: { forgeAtk: 1 }, abyss: true },
    { id: 'shadow', art: 'relic_shadow', name: '그림자 서약', desc: '회피 +7% · 회피할 때마다 체력 3 회복', effect: { dodge: 0.07, dodgeHeal: 3 } },
    { id: 'sharpeye', art: 'relic_sharpeye', name: '정밀의 눈', desc: '치명타 +10% · 치명타 피해 2.4배', effect: { critAdd: 0.10, critMulBonus: 0.4 } },
    { id: 'bellows', art: 'relic_bellows', name: '불씨 주머니', desc: '모든 무기 공격에 화상 1 부여', effect: { burnAdd: 1 } },
    { id: 'bulwark', art: 'relic_bulwark', name: '수호의 맹세', desc: '전투 시작 시 방어도 +10 · 받는 피해 4% 감소', effect: { blockStart: 10, takenMul: 0.96 } },
    { id: 'plunder', art: 'relic_plunder', name: '약탈자의 눈', desc: '전투 골드 +4 · 세일 확률 +10%', effect: { gold: 4, saleRate: 0.10 }, forCls: 'hunter' },
    { id: 'goldscale', art: 'relic_goldscale', name: '황금 저울', desc: '상점 가격 -1 · 판매가 +15%', effect: { priceDown: 1, sellBonus: 0.15 }, forCls: 'hunter' },
    { id: 'huntmark', art: 'relic_huntmark', name: '사냥꾼의 표식', desc: '치명타 +8% · 치명타 피해 2.6배', effect: { critAdd: 0.08, critMulBonus: 0.3 }, forCls: 'hunter' }
  ];

  /* ── 적 ── */
  const ENEMIES = {
    goblin: { name: '고블린 약탈자', art: 'goblin', hp: 62, dmg: 4, cd: 1.5, desc: '주머니를 노린다' },
    skeleton: { name: '해골 병사', art: 'skeleton', hp: 76, dmg: 5, cd: 1.6, desc: '부서져도 검을 놓지 않는다' },
    spider: { name: '동굴 거미', art: 'spider', hp: 66, dmg: 3, cd: 1.1, poison: 2, desc: '거미줄에 중독이 묻어 있다' },
    orc: { name: '오크 투사', art: 'orc', hp: 85, dmg: 8, cd: 2.0, desc: '한 방이 무겁다' },
    wolf: { name: '굶주린 늑대', art: 'wolf', hp: 72, dmg: 5, cd: 1.2, desc: '빠르게 물어뜯는다' },
    cultist: { name: '화염 광신도', art: 'cultist', hp: 84, dmg: 6, cd: 1.7, burn: 2, desc: '향로에서 불이 뿜어져 나온다' },
    gargoyle: { name: '석상 가고일', art: 'gargoyle', hp: 95, dmg: 6, cd: 1.9, armor: 6, desc: '돌 피부가 칼을 튕긴다' },
    golem: { name: '강철 골렘', art: 'golem', hp: 140, dmg: 9, cd: 2.2, armor: 10, elite: true, desc: '용광로가 심장처럼 뛴다' },
    tyrant: { name: '모루 폭군', art: 'tyrant', hp: 150, dmg: 9, cd: 1.9, armor: 6, boss: true, desc: '불꽃을 두른 거인', enrage: true },
    mushroom: { name: '포자 주술사', art: 'mushroom', hp: 92, dmg: 5, cd: 1.8, poison: 3, desc: '숨을 들이마시면 안 된다' },
    armor: { name: '빈 갑옷', art: 'armor', hp: 112, dmg: 7, cd: 1.8, armor: 8, desc: '안이 비어 있는데도 걷는다' },
    wraith: { name: '망령', art: 'wraith', hp: 100, dmg: 6, cd: 1.4, bleed: 1, desc: '차가운 손이 스친다' },
    troll: { name: '동굴 트롤', art: 'troll', hp: 130, dmg: 10, cd: 2.4, desc: '뼈로 만든 몽둥이' },
    witch: { name: '혈마녀', art: 'witch', hp: 106, dmg: 7, cd: 1.6, bleed: 2, desc: '바늘은 피를 기억한다' },
    drake: { name: '녹아내린 비룡', art: 'drake', hp: 200, dmg: 10, cd: 1.8, burn: 3, boss: true, desc: '날개가 용암으로 붉다' },
    ashking: { name: '재의 왕', art: 'ashking', hp: 310, dmg: 11, cd: 1.7, armor: 10, bleed: 2, boss: true, desc: '모든 모루의 주인' },
    ironheart: { name: '강철 심장', art: 'ironheart', hp: 270, dmg: 12, cd: 2.0, armor: 14, boss: true, enrage: true, desc: '용광로를 심장으로 바꾼 거신' },
    shadowlord: { name: '그림자 대공', art: 'shadowlord', hp: 245, dmg: 14, cd: 1.5, bleed: 3, dodge: 0.14, boss: true, desc: '왕관이 어둠으로 타오른다' },
    plague_reaper: { name: '역병 수확자', art: 'plague_reaper', hp: 150, dmg: 8, cd: 1.7, poison: 4, elite: true, desc: '낫에서 포자가 흩날린다' }
  };

  /* ── 막 구성 ── */
  const ACTS = [
    {
      name: '제1막 · 고블린 야영지', sub: '잿더미 위의 첫 모루',
      waves: [
        { type: 'normal', enemies: ['goblin', 'spider'] },
        { type: 'normal', enemies: ['skeleton', 'wolf'] },
        { type: 'elite', enemies: ['orc'] },
        { type: 'boss', enemies: ['tyrant'] }
      ]
    },
    {
      name: '제2막 · 잿불 광산', sub: '용광로가 숨 쉬는 곳',
      waves: [
        { type: 'normal', enemies: ['cultist', 'mushroom'] },
        { type: 'normal', enemies: ['armor', 'wraith'] },
        { type: 'elite', enemies: ['golem'] },
        { type: 'boss', enemies: ['drake'] }
      ]
    },
    {
      name: '제3막 · 재의 왕좌', sub: '마지막 불씨',
      waves: [
        { type: 'normal', enemies: ['witch', 'gargoyle'] },
        { type: 'normal', enemies: ['troll', 'wraith'] },
        { type: 'elite', enemies: ['golem', 'witch'] },
        { type: 'boss', enemies: ['ashking'] }
      ]
    }
  ];

  /* ── 무한 심연 ── */
  const ANOMALIES = [
    { id: 'blood_pact', name: '잔혹한 계약', desc: '적 체력 -15%, 적 공격 +22%', hpMul: 0.85, dmgMul: 1.22 },
    { id: 'starved_forge', name: '메마른 모루', desc: '전투 후 회복 없음, 대신 골드 +8', healMul: 0, goldBonus: 8 },
    { id: 'storm_night', name: '번개의 밤', desc: '양쪽 모두 3초마다 번개가 내리친다', zapBoth: 3 },
    { id: 'plague_fog', name: '역병의 안개', desc: '양쪽 모두 중독 3으로 시작', startPoison: 3 },
    { id: 'heavy_air', name: '무거운 공기', desc: '적 방어도 +5, 상점 가격 -1', armorAdd: 5, priceDown: 1 },
    { id: 'long_night', name: '긴 밤', desc: '적이 1.5초 기절하고 시작, 대신 적 공격 +12%', stunStart: 1.5, dmgMul: 1.12 },
    { id: 'greed_scale', name: '탐욕의 저울', desc: '골드 +6, 적 체력 +10%', goldBonus: 6, hpMul: 1.10 },
    { id: 'thin_veil', name: '얇은 장막', desc: '양쪽 치명타 +10%', critAdd: 0.10 }
  ];
  function anomalyOf(depth) {
    if (depth < 1) return null;
    return ANOMALIES[(depth - 1) % ANOMALIES.length];
  }

  /* ── 심연의 계약: 축복과 저주를 함께 받는다 ── */
  const CONTRACTS = [
    { id: 'iron', name: '철의 서약', bless: '모든 무기 공격력 +3', curse: '적 체력 +8%', atk: 3, eHp: 0.08 },
    { id: 'bulwark', name: '방벽의 서약', bless: '방어도 +9', curse: '적 공격 +6%', block: 9, eDmg: 0.06 },
    { id: 'greed', name: '탐욕의 서약', bless: '즉시 골드 +12 · 상점 가격 -1', curse: '적 체력 +12%', gold: 12, priceDown: 1, eHp: 0.12 },
    { id: 'hunger', name: '목마름의 서약', bless: '물약 효과 +30%', curse: '전투 후 회복 15%p 감소', potion: 1.3, healDown: 0.15 },
    { id: 'thunder', name: '번개의 서약', bless: '번개·비전 피해 +25%', curse: '적 방어도 +4', zap: 1.25, eArmor: 4 }
  ];
  function contractsOf(run) {
    const out = { atk: 0, block: 0, potion: 1, zap: 1, healDown: 0, priceDown: 0, eHp: 1, eDmg: 1, eArmor: 0 };
    for (const id of (run && run.contracts) || []) {
      const c = CONTRACTS.find(x => x.id === id);
      if (!c) continue;
      if (c.atk) out.atk += c.atk;
      if (c.block) out.block += c.block;
      if (c.potion) out.potion *= c.potion;
      if (c.zap) out.zap *= c.zap;
      if (c.healDown) out.healDown += c.healDown;
      if (c.priceDown) out.priceDown += c.priceDown;
      if (c.eHp) out.eHp *= 1 + c.eHp;
      if (c.eDmg) out.eDmg *= 1 + c.eDmg;
      if (c.eArmor) out.eArmor += c.eArmor;
    }
    return out;
  }

  /* ── 심연 층별 전리품 (층마다 다른 보상) ── */
  const ABYSS_REWARDS = [
    { id: 'vault', name: '잿불 금고', desc: '골드 +14', gold: 14 },
    { id: 'well', name: '뼈의 우물', desc: '이번 층 상점 6칸 · 무료 리롤 3', shopSize: 6, freeReroll: 3 },
    { id: 'forge', name: '얼어붙은 모루', desc: '유물 1개 추가 · 최대 체력 +6', relic: 1, maxHp: 6 },
    { id: 'furnace', name: '끝없는 용광로', desc: '최대 체력 +10 · 즉시 회복 40%', maxHp: 10, heal: 0.4 },
    { id: 'stairs', name: '재의 계단', desc: '무작위 아이템 1개 획득', item: true },
    { id: 'dusk', name: '검은 노을', desc: '심연 파편 획득 · 골드 +8', item: 'abyss_shard', gold: 8 }
  ];
  function abyssRewardOf(depth) {
    if (depth < 1) return null;
    return ABYSS_REWARDS[(depth - 1) % ABYSS_REWARDS.length];
  }

  const ABYSS = {
    normal: ['goblin','skeleton','spider','orc','wolf','cultist','gargoyle','mushroom','armor','wraith','troll','witch'],
    elite: ['golem','orc','troll','witch','armor','plague_reaper'],
    boss: ['tyrant','drake','ashking','ironheart','shadowlord'],
    names: ['잿불 회랑','뼈의 우물','얼어붙은 모루','끝없는 용광로','재의 계단','검은 노을']
  };
  function hash32(n) {
    n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4);
    n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15);
    return n >>> 0;
  }
  function seededRand(seed) {
    let s = hash32(seed) || 1;
    return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  function abyssAct(act) {
    const d = act - 3;
    const r = seededRand(act * 7919);
    const pick = arr => arr[Math.floor(r() * arr.length)];
    const pair = pool => {
      const a = pick(pool); let b = pick(pool);
      if (b === a) b = pool[(pool.indexOf(a) + 1) % pool.length];
      return [a, b];
    };
    return {
      name: `심연 ${d}층 · ${ABYSS.names[(d - 1) % ABYSS.names.length]}`,
      sub: '끝나지 않는 시련', abyss: true, anomaly: anomalyOf(d), reward: abyssRewardOf(d),
      waves: [
        { type: 'normal', enemies: pair(ABYSS.normal) },
        { type: 'normal', enemies: pair(ABYSS.normal) },
        { type: 'elite', enemies: [pick(ABYSS.elite), pick(ABYSS.elite)] },
        { type: 'boss', enemies: [pick(ABYSS.boss)] }
      ]
    };
  }
  function actOf(act) { return act <= ACTS.length ? ACTS[Math.max(0, act - 1)] : abyssAct(act); }

  /* ── 클래스별 추천 빌드 (도감 '빌드' 탭) ── */
  const BUILDS = {
    knight: {
      title: '무쇠 벽', tags: ['방패', '방어구', '무기 ★'],
      core: ['rust_sword', 'buckler', 'guardian_grail', 'chain_mail', 'keep_shield'],
      relics: ['heart', 'whet'],
      tip: '방패·갑옷을 먼저 깔아 방어도를 4의 배수로 맞추세요. 방어도 4당 공격력 +1이라 벽이 곧 화력입니다.'
    },
    alchemist: {
      title: '비전 폭발', tags: ['물약', '룬', '마나'],
      core: ['staff', 'alchemy_flask', 'mana_barrier', 'boiling_elixir', 'ash_grail'],
      relics: ['notes', 'crucible'],
      tip: '물약을 마실 때마다 폭발이 터집니다. 물약 위에 음식, 옆에 룬을 두어 회복량과 마나를 같이 올리세요.'
    },
    runesmith: {
      title: '폭풍 소환', tags: ['룬', '보석', '번개'],
      core: ['storm_staff', 'rune_storm', 'storm_charm', 'thunder_core', 'thunderstaff'],
      relics: ['storm', 'sigil'],
      tip: '룬을 무기 왼쪽에 몰아 번개를 키우세요. 주기 번개는 마나가 많을수록 강해집니다(마나 2당 +1).'
    },
    monk: {
      title: '연격', tags: ['무기', '공속', '스태미나'],
      core: ['spear', 'gauntlet', 'thunder_fist', 'saw_axe', 'hero_longsword'],
      relics: ['breath', 'whet'],
      tip: '무기를 빠르게 돌려 연격을 10까지 쌓으세요. 가득 차면 강타(+18%)가 터지고 받는 피해도 줄어듭니다.'
    },
    frostsmith: {
      title: '서리 벼림', tags: ['냉기', '룬', '마법'],
      core: ['staff', 'rune_frost', 'sapphire', 'rune_staff', 'ash_grail'],
      relics: ['sigil', 'breath'],
      tip: '서리 룬을 지팡이 왼쪽에 붙여 첫 타격부터 냉기를 묻히세요. 적이 느려질수록 내 피해가 커지고, 그 사이 물약이 체력을 채웁니다.'
    },
    hunter: {
      title: '전리품 사냥', tags: ['경제', '치명타', '물량'],
      core: ['bow', 'bounty_charm', 'loot_dagger', 'golden_crossbow', 'plunder_quiver'],
      relics: ['plunder', 'huntmark'],
      tip: '현상금 부적과 약탈의 단검으로 승리 골드를 겹겹이 쌓고, 활과 부적을 합쳐 황금 석궁으로 키우세요. 골드가 곧 화력입니다.'
    },
    assassin: {
      title: '그림자 출혈', tags: ['출혈', '회피', '치명타'],
      core: ['dagger', 'blood_dagger', 'poison_needle', 'shadow_cloak', 'shadow_fang'],
      relics: ['shadow', 'hourglass'],
      tip: '출혈을 먼저 묻으세요. 출혈 중첩이 치명타 확률을 올리고, 출혈 피해의 60%가 체력으로 돌아옵니다.'
    }
  };

  global.PF = global.PF || {};
  global.PF.asset = id => 'assets/' + id + '.webp';
  Object.assign(global.PF, {
    TAGS, TAG_COLORS, RARITY, DIRS, DIR_KO, DELTA, ITEMS, RECIPES, CLASSES, RELICS, ENEMIES, ACTS,
    ABYSS, actOf, abyssAct, seededRand, hash32, ANOMALIES, anomalyOf, CONTRACTS, contractsOf, BUILDS, ABYSS_REWARDS, abyssRewardOf
  });
})(window);
