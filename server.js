// server.ts
import express from "express";
import http from "http";
import crypto3 from "crypto";
import fs2 from "fs";
import path2 from "path";
import { Server } from "socket.io";

// server/db.ts
import crypto from "crypto";
import fs from "fs";
import path from "path";

// src/game/raidBoss.ts
var RAID_BOSS_ID = "boss_void_emperor";
var RAID_BALANCE = {
  // Base stats for Boss (exact 5000 HP, no x2 HP/DMG multiplier)
  OFFLINE_HP_MULT: 1,
  OFFLINE_DMG_MULT: 1,
  // Solo Boss: độ khó tăng dần theo 3 trục (máu, sát thương, tốc độ ra chiêu).
  // Easy  : boss trâu vừa, đánh nhẹ, ra chiêu chậm  -> dễ làm quen cơ chế.
  // Normal: cân bằng, hơi chậm hơn Hard một chút.
  // Hard  : chuẩn thiết kế gốc (CD x1.0).
  // Expert: máu dày, đòn đau, ra chiêu dồn dập.
  OFFLINE_HP_BY_DIFFICULTY: {
    easy: 3200,
    normal: 4500,
    hard: 5800,
    expert: 7200
  },
  OFFLINE_DMG_BY_DIFFICULTY: {
    easy: 0.6,
    normal: 0.85,
    hard: 1.05,
    expert: 1.3
  },
  // Hệ số nhân thời gian hồi chiêu + khoảng nghỉ giữa 2 chiêu (nhỏ hơn = boss ra chiêu nhanh hơn)
  OFFLINE_CD_BY_DIFFICULTY: {
    easy: 1.3,
    normal: 1.12,
    hard: 1,
    expert: 0.86
  },
  OFFLINE_CD_MIN_SEC: 5.5,
  OFFLINE_CD_MAX_SEC: 16,
  // Thưởng xu khi thắng Boss solo, theo độ khó (server giới hạn tối đa 6800 xu/trận)
  SOLO_REWARDS: {
    easy: {
      baseCoins: 250,
      maxCoins: 420,
      speedSec: [100, 150],
      speedCoins: [90, 40],
      comboHits: [10, 6],
      comboCoins: [70, 30],
      survivalCoins: 80
    },
    normal: {
      baseCoins: 700,
      maxCoins: 1150,
      speedSec: [100, 150],
      speedCoins: [160, 80],
      comboHits: [14, 8],
      comboCoins: [130, 60],
      survivalCoins: 140
    },
    hard: {
      baseCoins: 1500,
      maxCoins: 2500,
      speedSec: [95, 155],
      speedCoins: [300, 170],
      comboHits: [22, 10],
      comboCoins: [250, 140],
      survivalCoins: 260
    },
    expert: {
      baseCoins: 3e3,
      maxCoins: 4600,
      speedSec: [105, 170],
      speedCoins: [500, 280],
      comboHits: [24, 12],
      comboCoins: [420, 240],
      survivalCoins: 380
    }
  },
  // Co-op Raid scaling (2-4 players, capped under 2x)
  COOP_HP_BASE: 5e3,
  COOP_HP_SCALE_BY_PLAYERS: {
    1: 1,
    2: 1.35,
    3: 1.65,
    4: 1.9
  },
  COOP_DMG_SCALE_BY_PLAYERS: {
    1: 1,
    2: 1,
    3: 1.04,
    4: 1.08
  },
  // 4 Phases HP Ratio thresholds (Phase 1 -> 4)
  PHASE_THRESHOLDS: [1, 0.75, 0.45, 0.2],
  PHASES: [
    { phase: 1, threshold: 1, name: "H\u01B0 Kh\xF4ng Th\u1EE9c T\u1EC9nh", color: "#818CF8" },
    { phase: 2, threshold: 0.75, name: "Ph\xE1 Gi\u1EDBi Tr\u1EE5 Th\u1EA1ch", color: "#C084FC" },
    { phase: 3, threshold: 0.45, name: "Ph\xE1n Quy\u1EBFt H\u1ED7n Mang", color: "#F43F5E" },
    { phase: 4, threshold: 0.2, name: "Tuy\u1EC7t Di\u1EC7t Chung Cu\u1ED9c", color: "#FACC15" }
  ],
  PHASE_NAMES: {
    1: "Pha 1 \xB7 H\u01B0 Kh\xF4ng Th\u1EE9c T\u1EC9nh",
    2: "Pha 2 \xB7 Ph\xE1 Gi\u1EDBi Tr\u1EE5 Th\u1EA1ch",
    3: "Pha 3 \xB7 Ph\xE1n Quy\u1EBFt H\u1ED7n Mang",
    4: "Pha 4 \xB7 Tuy\u1EC7t Di\u1EC7t Chung Cu\u1ED9c"
  },
  PHASE_COLORS: {
    1: "#818CF8",
    2: "#C084FC",
    3: "#F43F5E",
    4: "#FACC15"
  },
  // Enrage configuration
  ENRAGE_SEC_OFFLINE: 150,
  ENRAGE_SEC_COOP: 210,
  ENRAGE_DMG_MULT: 1.25,
  ENRAGE_SPD_MULT: 1.18,
  ENRAGE: {
    OFFLINE_LIMIT_SEC: 150,
    COOP_LIMIT_SEC: 210,
    DAMAGE_MULT: 1.25,
    SPEED_MULT: 1.18
  },
  // Aggro system weights
  AGGRO: {
    DAMAGE_WEIGHT: 1,
    SOAK_TAUNT_BONUS: 260,
    PILLAR_DAMAGE_WEIGHT: 0.9,
    REVIVE_BONUS: 340,
    DECAY_PER_SEC: 0.1
  },
  // Raid Co-op Mechanics
  PILLARS: {
    COUNT_SMALL: 2,
    COUNT_LARGE: 3,
    BASE_HP: 420,
    HP_PER_PLAYER: 240,
    DURATION_SEC: 13.5,
    DETONATE_SEC: 13.5,
    RESPAWN_COOLDOWN_SEC: 24,
    FAIL_BLAST_DAMAGE: 240,
    SUCCESS_STUN_SEC: 3.4,
    SUCCESS_MECH_SCORE: 260
  },
  MARKED_JUDGMENT: {
    TELEGRAPH_SEC: 3.1,
    BASE_LASER_DAMAGE: 390,
    SOAK_RADIUS: 96,
    MIN_SPLIT_DIVISOR: 1,
    SOAK_SCORE_BONUS: 180
  },
  REVIVE: {
    BLEEDOUT_SEC: 14,
    CHANNEL_SEC: 1.75,
    HOLD_SEC: 1.75,
    CHANNEL_RADIUS: 78,
    RANGE_PX: 78,
    MAX_TEAM_REVIVES: 4,
    COOP_REVIVES_LIMIT: 4,
    REVIVE_HP_RATIO: 0.42,
    REVIVED_HP_RATIO: 0.42,
    SUPPORT_SCORE: 260
  },
  // Reward sharing (min floor + strict 60% cap)
  REWARDS: {
    COOP_POOL_BASE: 2800,
    COOP_POOL_PER_PLAYER: 1300,
    COOP_POOL_PER_EXTRA_PLAYER: 1300,
    FAST_CLEAR_BONUS_SEC: 130,
    FAST_CLEAR_BONUS_COINS: 320,
    NO_DEATH_BONUS_COINS: 360,
    WEIGHT_DAMAGE: 0.45,
    WEIGHT_MECHANICS: 0.25,
    WEIGHT_SUPPORT: 0.15,
    WEIGHT_SURVIVAL: 0.15,
    MIN_SHARE_FLOOR: 0.15,
    MAX_SHARE_CAP: 0.6
  }
};
var RAID_BOSS_SKILL_LIST = [
  // Phase 1 (CD balanced by damage: 100-108 dmg -> 7.0s-8.0s CD)
  {
    id: "rb_p1_cleave",
    phase: 1,
    slotInPhase: 0,
    name: "Song Tr\u1EA3m Kh\xED H\u01B0 Kh\xF4ng",
    pattern: "cone",
    damage: 100,
    radius: 265,
    telegraphSec: 0.72,
    telegraphLabel: "C\u1EA2NH B\xC1O: SONG TR\u1EA2M K\xC9P T\u1EA6M R\u1ED8NG!",
    telegraphDuration: 0.72,
    damageMult: 1.05,
    cooldown: 7,
    color: "#818CF8",
    kind: "cone"
  },
  {
    id: "rb_p1_gravity",
    phase: 1,
    slotInPhase: 1,
    name: "H\u1ED1 \u0110en Tr\u1ECDng L\u1EF1c K\xE9p",
    pattern: "ring",
    damage: 108,
    radius: 245,
    telegraphSec: 0.85,
    telegraphLabel: "N\xC9 V\xD2NG H\xDAT: H\u1ED0 \u0110EN TR\u1EA4N \xC1P!",
    telegraphDuration: 0.85,
    damageMult: 1.12,
    cooldown: 8,
    color: "#6366F1",
    kind: "ring"
  },
  {
    id: "rb_p1_bolts",
    phase: 1,
    slotInPhase: 2,
    name: "M\u01B0a \u0110\u1EA1n & Tia Th\xE2m Uy\xEAn",
    pattern: "line",
    damage: 104,
    radius: 175,
    telegraphSec: 0.68,
    telegraphLabel: "C\u1EA2NH B\xC1O: \u0110A TIA & LO\u1EA0T C\u1EA6U TH\xC2M UY\xCAN!",
    telegraphDuration: 0.68,
    damageMult: 1.08,
    cooldown: 7.5,
    color: "#A5B4FC",
    kind: "line"
  },
  // Phase 2 (CD balanced by damage: 110-118 dmg -> 8.3s-9.3s CD)
  {
    id: "rb_p2_pillars",
    phase: 2,
    slotInPhase: 0,
    name: "Li\xEAn Ho\xE0n Ch\u1EA5n \u0110\u1ED9ng H\u01B0 Kh\xF4ng",
    pattern: "ring",
    damage: 114,
    radius: 275,
    telegraphSec: 0.78,
    telegraphLabel: "N\xC9 S\xD3NG K\xC9P: CH\u1EA4N \u0110\u1ED8NG LAN T\u1ECEA!",
    telegraphDuration: 0.78,
    damageMult: 1.18,
    cooldown: 8.8,
    color: "#C084FC",
    kind: "ring"
  },
  {
    id: "rb_p2_dash",
    phase: 2,
    slotInPhase: 1,
    name: "L\u01B0\u1EDBi Tia \u0110o\u1EA1t H\u1ED3n \u0110a T\u1EA7ng",
    pattern: "line",
    damage: 110,
    radius: 205,
    telegraphSec: 0.72,
    telegraphLabel: "C\u1EA2NH B\xC1O: L\u01AF\u1EDAI TIA \u0110O\u1EA0T H\u1ED2N \u0110A T\u1EA6NG!",
    telegraphDuration: 0.72,
    damageMult: 1.15,
    cooldown: 8.3,
    color: "#E879F9",
    kind: "line"
  },
  {
    id: "rb_p2_nova",
    phase: 2,
    slotInPhase: 2,
    name: "B\xE3o Xo\xE1y H\u1EAFc \xC1m To\xE0n Di\u1EC7n",
    pattern: "cone",
    damage: 118,
    radius: 290,
    telegraphSec: 0.82,
    telegraphLabel: "L\xD9I XA: B\xC3O XO\xC1Y H\u1EAEC \xC1M K\xC9P!",
    telegraphDuration: 0.82,
    damageMult: 1.22,
    cooldown: 9.3,
    color: "#A855F7",
    kind: "cone"
  },
  // Phase 3 (CD balanced by damage: 122-128 dmg -> 9.8s-10.8s CD)
  {
    id: "rb_p3_mark",
    phase: 3,
    slotInPhase: 0,
    name: "D\u1EA5u \u1EA4n Ph\xE1n Quy\u1EBFt & M\u01B0a Thi\xEAn Th\u1EA1ch",
    pattern: "mark",
    damage: 128,
    radius: 130,
    telegraphSec: 2.35,
    telegraphLabel: "C\u01A0 CH\u1EBE: CH\u1EAEN \u0110\xD2N & N\xC9 THI\xCAN TH\u1EA0CH!",
    telegraphDuration: 2.35,
    damageMult: 1.32,
    cooldown: 10.8,
    color: "#F43F5E",
    kind: "mark"
  },
  {
    id: "rb_p3_laser",
    phase: 3,
    slotInPhase: 1,
    name: "L\u01B0\u1EDBi Laser T\u1EADn Di\u1EC7t To\xE0n S\xE0n",
    pattern: "line",
    damage: 122,
    radius: 225,
    telegraphSec: 0.85,
    telegraphLabel: "NGUY HI\u1EC2M: L\u01AF\u1EDAI QUANG TUY\u1EBEN CH\xC9O S\xC0N!",
    telegraphDuration: 0.85,
    damageMult: 1.26,
    cooldown: 9.8,
    color: "#FB7185",
    kind: "line"
  },
  {
    id: "rb_p3_meteors",
    phase: 3,
    slotInPhase: 2,
    name: "\u0110\u1EA1i B\xE3o Thi\xEAn Th\u1EA1ch H\u01B0 Kh\xF4ng",
    pattern: "meteor",
    damage: 125,
    radius: 112,
    telegraphSec: 0.82,
    telegraphLabel: "N\xC9 C\u1ED8T S\xC1NG: 10 THI\xCAN TH\u1EA0CH H\u1EE6Y DI\u1EC6T!",
    telegraphDuration: 0.82,
    damageMult: 1.3,
    cooldown: 10.3,
    color: "#F97316",
    kind: "meteor"
  },
  // Phase 4 (CD balanced by damage: 132-140 dmg -> 11.2s-12.0s CD)
  {
    id: "rb_p4_cataclysm",
    phase: 4,
    slotInPhase: 0,
    name: "B\xE3o Thi\xEAn Th\u1EA1ch T\u1EADn Th\u1EBF V\xF4 T\u1EADn",
    pattern: "meteor",
    damage: 132,
    radius: 122,
    telegraphSec: 0.76,
    telegraphLabel: "C\u1EA2NH B\xC1O CU\u1ED0I: M\u01AFA THI\xCAN TH\u1EA0CH KH\u1ED4NG L\u1ED2!",
    telegraphDuration: 0.76,
    damageMult: 1.38,
    cooldown: 11.2,
    color: "#FACC15",
    kind: "meteor"
  },
  {
    id: "rb_p4_judgment",
    phase: 4,
    slotInPhase: 1,
    name: "Li\xEAn Ho\xE0n Ph\xE1n Quy\u1EBFt Tuy\u1EC7t V\u1ECDng",
    pattern: "mark",
    damage: 136,
    radius: 135,
    telegraphSec: 2.15,
    telegraphLabel: "C\u1EA2NH B\xC1O: PH\xC1N QUY\u1EBET K\xC9P & B\xC3O \u0110\u1EA0N!",
    telegraphDuration: 2.15,
    damageMult: 1.42,
    cooldown: 11.6,
    color: "#EF4444",
    kind: "mark"
  },
  {
    id: "rb_p4_collapse",
    phase: 4,
    slotInPhase: 2,
    name: "S\u1EE5p \u0110\u1ED5 Th\u1EF1c T\u1EA1i T\u1ED1i Th\u01B0\u1EE3ng",
    pattern: "collapse",
    damage: 140,
    radius: 170,
    telegraphSec: 1.22,
    telegraphLabel: "CH\u1EA0Y V\xC0O V\xD9NG AN TO\xC0N NH\u1ECE: N\u1ED4 TO\xC0N S\xC0N!",
    telegraphDuration: 1.22,
    damageMult: 1.45,
    cooldown: 12,
    color: "#FDE047",
    kind: "collapse"
  }
];
var RAID_BOSS_PHASE_SKILLS = {
  1: RAID_BOSS_SKILL_LIST.filter((s) => s.phase === 1),
  2: RAID_BOSS_SKILL_LIST.filter((s) => s.phase === 2),
  3: RAID_BOSS_SKILL_LIST.filter((s) => s.phase === 3),
  4: RAID_BOSS_SKILL_LIST.filter((s) => s.phase === 4)
};
function computeRaidRewardShares(entries, totalCoinPool) {
  if (entries.length === 0) return [];
  const totalDmg = Math.max(
    1,
    entries.reduce((s, e) => s + Math.max(0, e.damageDealt), 0)
  );
  const totalMech = Math.max(
    1,
    entries.reduce((s, e) => s + Math.max(0, e.mechanicScore), 0)
  );
  const totalSupp = Math.max(
    1,
    entries.reduce((s, e) => s + Math.max(0, e.supportScore), 0)
  );
  const totalSurv = Math.max(
    1,
    entries.reduce((s, e) => s + (e.survived ? 1 : 0.25), 0)
  );
  const rawScores = entries.map((e) => {
    const dmgFrac = Math.max(0, e.damageDealt) / totalDmg;
    const mechFrac = e.mechanicScore > 0 ? e.mechanicScore / totalMech : 1 / entries.length;
    const suppFrac = e.supportScore > 0 ? e.supportScore / totalSupp : 1 / entries.length;
    const survFrac = (e.survived ? 1 : 0.25) / totalSurv;
    return dmgFrac * RAID_BALANCE.REWARDS.WEIGHT_DAMAGE + mechFrac * RAID_BALANCE.REWARDS.WEIGHT_MECHANICS + suppFrac * RAID_BALANCE.REWARDS.WEIGHT_SUPPORT + survFrac * RAID_BALANCE.REWARDS.WEIGHT_SURVIVAL;
  });
  const n = entries.length;
  const floor = Math.min(RAID_BALANCE.REWARDS.MIN_SHARE_FLOOR, 1 / Math.max(1, n));
  const cap = Math.max(RAID_BALANCE.REWARDS.MAX_SHARE_CAP, 1 / Math.max(1, n));
  const sumRaw = Math.max(1e-4, rawScores.reduce((s, v) => s + v, 0));
  const shares = rawScores.map((s) => s / sumRaw);
  const locked = new Array(n).fill(false);
  for (let iter = 0; iter < 6; iter++) {
    let fixedSum = 0;
    let freeSum = 0;
    let changed = false;
    for (let i = 0; i < n; i++) {
      if (shares[i] < floor) {
        shares[i] = floor;
        locked[i] = true;
        changed = true;
      } else if (shares[i] > cap) {
        shares[i] = cap;
        locked[i] = true;
        changed = true;
      }
      if (locked[i]) fixedSum += shares[i];
      else freeSum += shares[i];
    }
    const remaining = Math.max(0, 1 - fixedSum);
    if (freeSum > 0) {
      for (let i = 0; i < n; i++) {
        if (!locked[i]) {
          shares[i] = shares[i] / freeSum * remaining;
        }
      }
    }
    if (!changed) break;
  }
  const finalSum = Math.max(1e-4, shares.reduce((s, v) => s + v, 0));
  return entries.map((e, i) => {
    const share = Math.min(cap, shares[i] / finalSum);
    return {
      fighterIndex: e.fighterIndex,
      playerName: e.playerName,
      userId: e.userId,
      damageDealt: Math.round(e.damageDealt),
      mechanicScore: Math.round(e.mechanicScore),
      supportScore: Math.round(e.supportScore),
      survived: e.survived,
      shareRatio: Math.round(share * 1e3) / 1e3,
      coinsAwarded: Math.max(0, Math.round(totalCoinPool * share))
    };
  });
}

// src/game/characters.ts
var CHARACTERS = [
  // ===================== 7 STARTER CHARACTERS =====================
  {
    id: "doraemon",
    name: "Doraemon",
    title: "M\xE8o M\xE1y T\u01B0\u01A1ng Lai",
    archetype: "Linh Ho\u1EA1t \xB7 B\u1EA3o B\u1ED1i",
    category: "starter",
    price: 0,
    primaryColor: "#0EA5E9",
    secondaryColor: "#FFFFFF",
    accentColor: "#EF4444",
    isMetallic: true,
    stats: {
      hp: 1300,
      damage: 44,
      defense: 18,
      speed: 350,
      critRate: 0.16,
      jumpForce: 690,
      weight: 1
    },
    passiveName: "Ki\xEAn C\u01B0\u1EDDng Cu\u1ED1i C\xF9ng",
    passiveDesc: "Khi HP d\u01B0\u1EDBi 25%, S\xE1t th\u01B0\u01A1ng k\u1EF9 n\u0103ng +50%, Ph\xF2ng th\u1EE7 -10%.",
    rageName: "T\xFAi Th\u1EA7n K\u1EF3 B\xF9ng N\u1ED5",
    rageDesc: "M\u1EDF nhi\u1EC1u C\xE1nh C\u1EEDa Th\u1EA7n K\u1EF3, Ph\xE1o Kh\xF4ng Kh\xED b\u1EAFn 3 tia v\xE0 \xC1o Cho\xE0ng t\u1EA1o s\xF3ng ph\u1EA3n c\xF4ng.",
    skills: [
      {
        id: "dora_door",
        slot: 0,
        name: "C\xE1nh C\u1EEDa Th\u1EA7n K\u1EF3",
        cooldown: 5,
        damage: 70,
        element: "chaos",
        description: "D\u1ECBch chuy\u1EC3n ra sau l\u01B0ng \u0111\u1ED1i th\u1EE7 v\xE0 tung c\xFA \u0111\u1EA5m b\u1EA5t ng\u1EDD.",
        rageDescription: "M\u1EDF 3 c\u1ED5ng kh\xF4ng gian li\xEAn ho\xE0n b\u1EAFn tia n\u0103ng l\u01B0\u1EE3ng sau khi d\u1ECBch chuy\u1EC3n.",
        color: "#EC4899"
      },
      {
        id: "dora_cannon",
        slot: 1,
        name: "Ph\xE1o Kh\xF4ng Kh\xED",
        cooldown: 4.5,
        damage: 95,
        element: "physical",
        description: "B\u1EAFn lu\u1ED3ng kh\xED n\xE9n c\u1EF1c m\u1EA1nh g\xE2y s\xE1t th\u01B0\u01A1ng v\xE0 \u0111\u1EA9y l\xF9i xa.",
        rageDescription: "B\u1EAFn 3 lu\u1ED3ng \u0111\u1EA1i b\xE1c kh\xF4ng kh\xED xuy\xEAn ph\xE1 v\u1EDBi l\u1EF1c \u0111\u1EA9y kh\u1ED5ng l\u1ED3.",
        color: "#38BDF8"
      },
      {
        id: "dora_cape",
        slot: 2,
        name: "\xC1o Cho\xE0ng A L\xEA H\u1EA5p",
        cooldown: 7,
        damage: 55,
        element: "chaos",
        description: "Ph\u1EA5t \xE1o cho\xE0ng ph\u1EA3n x\u1EA1 to\xE0n b\u1ED9 \u0111\u1EA1n v\xE0 s\xE1t th\u01B0\u01A1ng c\u1EADn chi\u1EBFn trong 2.2 gi\xE2y.",
        rageDescription: "Ph\u1EA3n 140% s\xE1t th\u01B0\u01A1ng k\xE8m s\xF3ng ch\u1EA5n \u0111\u1ED9ng h\u1EA5t tung k\u1EBB t\u1EA5n c\xF4ng.",
        color: "#EF4444"
      }
    ]
  },
  {
    id: "baoc",
    name: "B\u1EA3oC",
    title: "Chi\u1EBFn Th\u1EA7n Tanker",
    archetype: "\u0110\u1EE1 \u0110\xF2n \xB7 C\xE0n L\u01B0\u1EDBt",
    category: "starter",
    price: 0,
    primaryColor: "#F97316",
    secondaryColor: "#FDBA74",
    accentColor: "#7C2D12",
    isMetallic: false,
    stats: {
      hp: 1520,
      damage: 48,
      defense: 28,
      speed: 295,
      critRate: 0.12,
      jumpForce: 660,
      weight: 1.35
    },
    passiveName: "C\u01A1 Th\u1EC3 B\u1EA5t Ho\u1EA1i",
    passiveDesc: "L\u01B0\u1EE3ng m\xE1u c\u01A1 b\u1EA3n cao v\u01B0\u1EE3t tr\u1ED9i v\xE0 kh\xE1ng 30% l\u1EF1c \u0111\u1EA9y l\xF9i t\u1EF1 nhi\xEAn.",
    rageName: "Si\xEAu Kh\u1ED1i Th\xE9p",
    rageDesc: "T\u0103ng k\xEDch th\u01B0\u1EDBc nh\u1EB9, l\u0103n b\u1ED1c l\u1EEDa v\xE0 \u0111\xE8 s\u1EADp \u0111\u1ECBa ch\u1EA5n 2 nh\u1ECBp.",
    skills: [
      {
        id: "baoc_roll",
        slot: 0,
        name: "L\u0103n L\xF4ng L\u1ED1c",
        cooldown: 4.8,
        damage: 88,
        element: "physical",
        description: "Cu\u1ED9n tr\xF2n lao nhanh v\u1EC1 ph\xEDa tr\u01B0\u1EDBc nghi\u1EC1n n\xE1t m\u1ECDi th\u1EE9 tr\xEAn \u0111\u01B0\u1EDDng \u0111i.",
        rageDescription: "L\u0103n r\u1EF1c l\u1EEDa t\u1ED1c \u0111\u1ED9 cao, xuy\xEAn gi\xE1p v\xE0 h\u1EA5t v\u0103ng \u0111\u1ED1i th\u1EE7.",
        color: "#F97316"
      },
      {
        id: "baoc_slam",
        slot: 1,
        name: "L\u1EA5y Th\u1ECBt \u0110\xE8 Ng\u01B0\u1EDDi",
        cooldown: 6,
        damage: 115,
        element: "physical",
        description: "Nh\u1EA3y v\u1ECDt l\xEAn kh\xF4ng trung r\u1ED3i gi\xE1ng m\u1EA1nh xu\u1ED1ng \u0111\xE8 b\u1EB9p, ph\xE1 h\u1EE7y Platform v\xE0 t\u1EA1o s\xF3ng xung k\xEDch n\u1EBFu tr\u01B0\u1EE3t.",
        rageDescription: "Th\u1EF1c hi\u1EC7n c\xFA gi\u1EADm \u0111\u1ECBa ch\u1EA5n ph\xE1 Platform g\xE2y cho\xE1ng di\u1EC7n r\u1ED9ng v\xE0 t\u1EA1o s\xF3ng xung k\xEDch n\u1EBFu tr\u01B0\u1EE3t.",
        color: "#EA580C"
      },
      {
        id: "baoc_tank",
        slot: 2,
        name: "Tanker",
        cooldown: 8.5,
        damage: 0,
        element: "physical",
        description: "K\xEDch ho\u1EA1t gi\xE1p th\xE9p trong 4 gi\xE2y: +50% Ph\xF2ng th\u1EE7 v\xE0 mi\u1EC5n nhi\u1EC5m \u0111\u1EA9y l\xF9i.",
        rageDescription: "H\u1ED3i ngay 10% HP v\xE0 ph\u1EA3n l\u1EA1i 25% s\xE1t th\u01B0\u01A1ng c\u1EADn chi\u1EBFn.",
        color: "#FACC15"
      }
    ]
  },
  {
    id: "ninja",
    name: "Ninja",
    title: "B\xF3ng Ma V\xF4 \u1EA2nh",
    archetype: "\xC1m S\xE1t \xB7 Ph\xE2n Th\xE2n",
    category: "starter",
    price: 0,
    primaryColor: "#1E293B",
    secondaryColor: "#6366F1",
    accentColor: "#A855F7",
    isMetallic: false,
    stats: {
      hp: 2300,
      damage: 42,
      defense: 15,
      speed: 270,
      critRate: 0.22,
      jumpForce: 700,
      weight: 0.95
    },
    passiveName: "Th\u1EC3 L\u1EF1c Nh\u1EABn Gi\u1EA3",
    passiveDesc: "S\u1EDF h\u1EEFu l\u01B0\u1EE3ng HP v\u01B0\u1EE3t tr\u1ED9i (2300 HP), nh\u01B0ng t\u1ED1c \u0111\u1ED9 di chuy\u1EC3n ch\u1EADm h\u01A1n.",
    rageName: "Huy\u1EBFt Nguy\u1EC7t Nh\u1EABn Thu\u1EADt",
    rageDesc: "T\u1EA1o t\u1EDBi 5 ph\xE2n th\xE2n b\xF3ng t\u1ED1i, l\u01B0\u1EDBt n\u1ED5 kunai v\xE0 k\u1EBFt li\u1EC5u ch\xED m\u1EA1ng 100%.",
    skills: [
      {
        id: "ninja_dash",
        slot: 0,
        name: "Shadow Dash",
        cooldown: 4,
        damage: 78,
        element: "shadow",
        description: "L\u01B0\u1EDBt xuy\xEAn qua ng\u01B0\u1EDDi \u0111\u1ED1i th\u1EE7 v\u1EDBi t\u1ED1c \u0111\u1ED9 \xE1nh s\xE1ng, \u0111\u1EC3 l\u1EA1i nh\xE1t ch\xE9m b\xF3ng \u0111\xEAm.",
        rageDescription: "L\u01B0\u1EDBt xuy\xEAn \u0111\u1EC3 l\u1EA1i chu\u1ED7i b\xF9a n\u1ED5 ph\xE1t n\u1ED5 sau 0.4 gi\xE2y.",
        color: "#818CF8"
      },
      {
        id: "ninja_clones",
        slot: 1,
        name: "Phantom Clones",
        cooldown: 7.5,
        damage: 45,
        element: "shadow",
        description: "Tri\u1EC7u h\u1ED3i 3 ph\xE2n th\xE2n b\xF3ng t\u1ED1i t\u1EF1 \u0111\u1ED9ng lao v\xE0o t\u1EA5n c\xF4ng \u0111\u1ED1i th\u1EE7.",
        rageDescription: "Tri\u1EC7u h\u1ED3i 5 ph\xE2n th\xE2n t\u1ED1c \u0111\u1ED9 cao g\xE2y nhi\u1EC5u lo\u1EA1n to\xE0n s\xE2n.",
        color: "#A855F7"
      },
      {
        id: "ninja_exec",
        slot: 2,
        name: "Shadow Execution",
        cooldown: 8.5,
        damage: 135,
        element: "shadow",
        description: "T\xE0ng h\xECnh trong 1.5 gi\xE2y (Bot m\u1EA5t d\u1EA5u, 70% n\xE9 \u0111\xF2n \u1EDF 1v1) r\u1ED3i xu\u1EA5t hi\u1EC7n sau l\u01B0ng tung \u0111\xF2n \xE1m s\xE1t ch\xED m\u1EA1ng.",
        rageDescription: "\xC1m s\xE1t b\u1EA3o \u0111\u1EA3m Ch\xED m\u1EA1ng 100% v\xE0 g\xE2y cho\xE1ng 1 gi\xE2y.",
        color: "#C084FC"
      }
    ]
  },
  {
    id: "bo_chien_binh",
    name: "B\xF2 Chi\u1EBFn Binh",
    title: "M\xE3nh Ng\u01B0u Th\u1EA3o Nguy\xEAn",
    archetype: "T\xEDch T\u1EE5 \xB7 Kh\u1ED1ng Ch\u1EBF",
    category: "starter",
    price: 0,
    primaryColor: "#F8FAFC",
    secondaryColor: "#1E293B",
    accentColor: "#22C55E",
    isMetallic: false,
    stats: {
      hp: 1380,
      damage: 45,
      defense: 22,
      speed: 330,
      critRate: 0.15,
      jumpForce: 680,
      weight: 1.15
    },
    passiveName: "T\xEDch T\u1EE5 Beam S\u1EEFa",
    passiveDesc: "Gi\u1EEF ph\xEDm K\u1EF9 n\u0103ng 1 (X/L) trong 2 gi\xE2y \u0111\u1EC3 b\u1EAFn Beam S\u1EEFa c\u1EF1c m\u1EA1nh. Sau khi b\u1EAFn, c\u1EA3 3 k\u1EF9 n\u0103ng b\u1ECB kh\xF3a trong 5 gi\xE2y.",
    rageName: "Si\xEAu Ng\u01B0u Cu\u1ED3ng N\u1ED9",
    rageDesc: "S\xFAng S\u1EEFa b\u1EAFn 3 tia, Beam S\u1EEFa t\xEDch t\u1EE5 nhanh g\u1EA5p \u0111\xF4i v\u1EDBi b\u1EC1 r\u1ED9ng kh\u1ED5ng l\u1ED3.",
    skills: [
      {
        id: "bo_milk",
        slot: 0,
        name: "S\xFAng S\u1EEFa",
        cooldown: 3.5,
        damage: 65,
        element: "chaos",
        description: "Nh\u1EA5n nhanh b\u1EAFn tia s\u1EEFa \xE1p l\u1EF1c. Gi\u1EEF 2 gi\xE2y \u0111\u1EC3 b\u1EAFn Beam S\u1EEFa h\u1EE7y di\u1EC7t (240 s\xE1t th\u01B0\u01A1ng) r\u1ED3i kh\xF3a 3 chi\xEAu trong 5 gi\xE2y!",
        rageDescription: "B\u1EAFn ch\xF9m 3 tia s\u1EEFa v\xE0 t\u1ED1c \u0111\u1ED9 t\xEDch t\u1EE5 Beam t\u0103ng g\u1EA5p \u0111\xF4i.",
        color: "#F1F5F9",
        isHoldable: true
      },
      {
        id: "bo_grass",
        slot: 1,
        name: "B\xE3i C\u1ECF Tr\xF3i Ch\xE2n",
        cooldown: 7.5,
        damage: 55,
        element: "physical",
        description: "Tri\u1EC7u h\u1ED3i th\u1EA3m c\u1ECF ma thu\u1EADt kh\xF3a ch\u1EB7t ch\xE2n \u0111\u1ED1i th\u1EE7 trong 4 gi\xE2y: kh\xF4ng th\u1EC3 Block v\xE0 kh\xF4ng th\u1EC3 g\xE2y s\xE1t th\u01B0\u01A1ng.",
        rageDescription: "B\xE3i c\u1ECF r\u1ED9ng h\u01A1n, tr\xF3i ch\u1EB7t 4 gi\xE2y (c\u1EA5m Block & c\u1EA5m g\xE2y s\xE1t th\u01B0\u01A1ng) v\xE0 r\xFAt m\xE1u li\xEAn t\u1EE5c.",
        color: "#22C55E"
      },
      {
        id: "bo_roar",
        slot: 2,
        name: "B\xF2 R\u1ED1ng",
        cooldown: 8,
        damage: 75,
        element: "physical",
        description: "G\u1EA7m vang s\xF3ng \xE2m l\xE0m cho\xE1ng (Stun) \u0111\u1ED1i th\u1EE7 trong 2 gi\xE2y.",
        rageDescription: "S\xF3ng \xE2m c\u1EF1c \u0111\u1EA1i g\xE2y cho\xE1ng 2.5 gi\xE2y v\xE0 \u0111\u1EA9y l\xF9i.",
        color: "#F59E0B"
      }
    ]
  },
  {
    id: "mahoraga",
    name: "Mahoraga",
    title: "Th\u1EA7n T\u01B0\u1EDBng B\xE1t \xC1c Ki\u1EBFm",
    archetype: "Th\xEDch Nghi \xB7 Sinh T\u1ED3n",
    category: "starter",
    price: 0,
    primaryColor: "#E2E8F0",
    secondaryColor: "#D97706",
    accentColor: "#F59E0B",
    isMetallic: false,
    stats: {
      hp: 1420,
      damage: 47,
      defense: 22,
      speed: 345,
      critRate: 0.17,
      jumpForce: 690,
      weight: 1.15
    },
    passiveName: "B\xE1nh Xe Th\xEDch Nghi",
    passiveDesc: "M\u1ED7i khi b\u1ECB d\xEDnh \u0111\u1EE7 8 l\u1EA7n k\xEDch ho\u1EA1t c\xF9ng m\u1ED9t k\u1EF9 n\u0103ng c\u1EE7a \u0111\u1ED1i th\u1EE7, Mahoraga th\xEDch nghi v\xE0 mi\u1EC5n nhi\u1EC5m k\u1EF9 n\u0103ng \u0111\xF3 trong round hi\u1EC7n t\u1EA1i (nh\u1EDB t\u1ED1i \u0111a 1 k\u1EF9 n\u0103ng c\xF9ng l\xFAc, sang round sau ph\u1EA3i th\xEDch nghi l\u1EA1i).",
    rageName: "Th\u1EE9c T\u1EC9nh Th\u1EA7n T\u01B0\u1EDBng",
    rageDesc: "8 nh\xE1t ch\xE9m h\u1EE7y di\u1EC7t, k\u1EF9 n\u0103ng sao ch\xE9p \u0111\u01B0\u1EE3c c\u01B0\u1EDDng h\xF3a v\xE0 Last Man Standing h\xFAt m\xE1u.",
    skills: [
      {
        id: "maho_slash",
        slot: 0,
        name: "Li\xEAn Ho\xE0n Ch\xE9m",
        cooldown: 4.5,
        damage: 98,
        element: "physical",
        description: "Tung 4 nh\xE1t ch\xE9m Ki\u1EBFm Di\u1EC7t Ma li\xEAn ti\u1EBFp v\u1EDBi t\u1EA7m \u0111\xE1nh r\u1ED9ng v\u1EC1 ph\xEDa tr\u01B0\u1EDBc.",
        rageDescription: "Tung 8 nh\xE1t ch\xE9m si\xEAu t\u1ED1c t\u1EA1o s\xF3ng ki\u1EBFm kh\xED xuy\xEAn ph\xE1.",
        color: "#F59E0B"
      },
      {
        id: "maho_copy",
        slot: 1,
        name: "Copy",
        cooldown: 12,
        damage: 80,
        element: "chaos",
        description: "CD 12s. Ch\u1EC9 sao ch\xE9p \u0111\u01B0\u1EE3c k\u1EF9 n\u0103ng sau khi b\u1ECB d\xEDnh \u0111\u1EE7 5 l\u1EA7n k\xEDch ho\u1EA1t chi\xEAu \u0111\xF3 c\u1EE7a \u0111\u1ED1i th\u1EE7. D\xF9ng \u0111\u01B0\u1EE3c li\xEAn t\u1EE5c su\u1ED1t c\u1EA3 tr\u1EADn \u0111\u1EA5u!",
        rageDescription: "Sao ch\xE9p ngay l\u1EADp t\u1EE9c v\xE0 t\u0103ng +35% s\xE1t th\u01B0\u01A1ng k\u1EF9 n\u0103ng \u0111\xE3 sao ch\xE9p.",
        color: "#FBBF24"
      },
      {
        id: "maho_lms",
        slot: 2,
        name: "Last Man Standing",
        cooldown: 10,
        damage: 0,
        element: "holy",
        description: "Tr\u1EA1ng th\xE1i chi\u1EBFn \u0111\u1EA5u sinh t\u1ED3n trong 6 gi\xE2y: +35% S\xE1t th\u01B0\u01A1ng, +30% Ph\xF2ng th\u1EE7 v\xE0 h\u1ED3i nh\u1EB9 HP.",
        rageDescription: "K\xEDch ho\u1EA1t h\xE0o quang b\xE1nh xe v\xE0ng k\xE8m 25% h\xFAt m\xE1u m\u1ECDi \u0111\xF2n \u0111\xE1nh.",
        color: "#FDE047"
      }
    ]
  },
  // ===================== 15 SHOP CHARACTERS =====================
  {
    id: "pyra",
    name: "Pyra",
    title: "H\u1ECFa Vi\xEAm V\u01B0\u01A1ng",
    archetype: "H\u1EC7 L\u1EEDa \xB7 Thi\xEAu \u0110\u1ED1t",
    category: "shop",
    price: 360,
    primaryColor: "#DC2626",
    secondaryColor: "#FB923C",
    accentColor: "#FEF08A",
    isMetallic: false,
    stats: {
      hp: 1280,
      damage: 49,
      defense: 16,
      speed: 355,
      critRate: 0.18,
      jumpForce: 695,
      weight: 0.95
    },
    passiveName: "Tro T\xE0n R\u1EF1c Ch\xE1y",
    passiveDesc: "K\u1EF9 n\u0103ng l\u1EEDa g\xE2y hi\u1EC7u \u1EE9ng Thi\xEAu \u0110\u1ED1t r\xFAt m\xE1u theo th\u1EDDi gian. M\u1EA1nh h\u01A1n 20% d\u01B0\u1EDBi th\u1EDDi ti\u1EBFt N\u1EAFng N\xF3ng.",
    rageName: "Lam H\u1ECFa \u0110\u1ECBa Ng\u1EE5c",
    rageDesc: "Ng\u1ECDn l\u1EEDa chuy\u1EC3n xanh lam v\u1EDBi ph\u1EA1m vi n\u1ED5 l\u1EDBn g\u1EA5p r\u01B0\u1EE1i v\xE0 thi\xEAu \u0111\u1ED1t g\u1EA5p \u0111\xF4i.",
    skills: [
      {
        id: "pyra_meteor",
        slot: 0,
        name: "C\u1EA7u L\u1EEDa Thi\xEAn Th\u1EA1ch",
        cooldown: 4.2,
        damage: 88,
        element: "fire",
        description: "Ph\xF3ng qu\u1EA3 c\u1EA7u l\u1EEDa n\u1ED5 tung khi ch\u1EA1m m\u1EE5c ti\xEAu ho\u1EB7c m\u1EB7t \u0111\u1EA5t.",
        rageDescription: "Tri\u1EC7u h\u1ED3i 3 thi\xEAn th\u1EA1ch l\u1EEDa d\u1ED9i xu\u1ED1ng t\u1EEB b\u1EA7u tr\u1EDDi.",
        color: "#F97316"
      },
      {
        id: "pyra_pillar",
        slot: 1,
        name: "C\u1ED9t L\u1EEDa \u0110\u1ECBa Ng\u1EE5c",
        cooldown: 5.8,
        damage: 105,
        element: "fire",
        description: "K\xEDch ho\u1EA1t c\u1ED9t l\u1EEDa phun tr\xE0o ngay d\u01B0\u1EDBi ch\xE2n \u0111\u1ED1i th\u1EE7, h\u1EA5t tung l\xEAn kh\xF4ng.",
        rageDescription: "Phun tr\xE0o 3 c\u1ED9t l\u1EEDa n\u1ED1i ti\u1EBFp nhau qu\xE9t s\u1EA1ch v\xF9ng chi\u1EBFn \u0111\u1EA5u.",
        color: "#EF4444"
      },
      {
        id: "pyra_nova",
        slot: 2,
        name: "B\xF9ng N\u1ED5 Nhi\u1EC7t H\u1EA1ch",
        cooldown: 7.5,
        damage: 120,
        element: "fire",
        description: "T\u1EA1o v\u1EE5 n\u1ED5 l\u1EEDa xung quanh b\u1EA3n th\xE2n \u0111\u1EA9y v\u0103ng m\u1ECDi k\u1EBB \u0111\u1ECBch ti\u1EBFp c\u1EADn.",
        rageDescription: "V\xF2ng l\u1EEDa si\xEAu nhi\u1EC7t k\xE9o d\xE0i \u0111\u1ED1t ch\xE1y \u0111\u1ED1i th\u1EE7 xung quanh.",
        color: "#FACC15"
      }
    ]
  },
  {
    id: "glacius",
    name: "Uraume",
    title: "Tinh T\xFA B\u0103ng Ng\u01B0ng \xB7 JJK",
    archetype: "Ch\xFA Thu\u1EADt B\u0103ng \xB7 Kh\u1ED1ng Ch\u1EBF",
    category: "shop",
    price: 400,
    primaryColor: "#38BDF8",
    secondaryColor: "#F8FAFC",
    accentColor: "#991B1B",
    isMetallic: false,
    stats: {
      hp: 1320,
      damage: 44,
      defense: 22,
      speed: 335,
      critRate: 0.16,
      jumpForce: 685,
      weight: 1.05
    },
    passiveName: "B\u0103ng Ng\u01B0ng Ch\xFA Thu\u1EADt \xB7 x1.5 DMG",
    passiveDesc: "To\xE0n b\u1ED9 \u0111\xF2n \u0111\xE1nh v\xE0 k\u1EF9 n\u0103ng c\u1EE7a Uraume g\xE2y x1.5 s\xE1t th\u01B0\u01A1ng. L\xE0n b\u0103ng s\u01B0\u01A1ng \u0111\xF3ng b\u0103ng \u0111\u1ED1i th\u1EE7 v\xE0 l\xE0m ch\u1EADm sau khi tan b\u0103ng.",
    rageName: "L\u01B0\u1EE3ng Xu\u1EA5t C\u1EF1c \u0110\u1EA1i",
    rageDesc: "C\u01B0\u1EDDng h\xF3a S\u01B0\u01A1ng T\u1ECBnh & B\u0103ng Gai l\xEAn L\u01B0\u1EE3ng Xu\u1EA5t C\u1EF1c \u0110\u1EA1i v\xE0 m\u1EDF kh\xF3a Thi\xEAn Th\u1EA1ch B\u0103ng \u0111\xF3ng b\u0103ng to\xE0n b\u1EA3n \u0111\u1ED3.",
    skills: [
      {
        id: "glac_lance",
        slot: 0,
        name: "S\u01B0\u01A1ng T\u1ECBnh",
        rageName: "S\u01B0\u01A1ng T\u1ECBnh (L\u01B0\u1EE3ng Xu\u1EA5t C\u1EF1c \u0110\u1EA1i)",
        cooldown: 4.5,
        damage: 86,
        element: "ice",
        description: "T\u1EA1o l\xE0n b\u0103ng s\u01B0\u01A1ng qu\xE9t t\u1EDBi tr\u01B0\u1EDBc, \u0111\xF3ng b\u0103ng \u0111\u1ED1i th\u1EE7 v\xE0 l\xE0m ch\u1EADm n\u1EB7ng sau khi tan b\u0103ng.",
        rageDescription: "S\u01B0\u01A1ng T\u1ECBnh L\u01B0\u1EE3ng Xu\u1EA5t C\u1EF1c \u0110\u1EA1i: L\xE0n h\xE0n kh\xED kh\u1ED5ng l\u1ED3 ph\xE1 Block, \u0111\xF3ng b\u0103ng s\xE2u v\xE0 l\xE0m ch\u1EADm k\xE9o d\xE0i.",
        color: "#22D3EE"
      },
      {
        id: "glac_spikes",
        slot: 1,
        name: "B\u0103ng Gai",
        rageName: "B\u0103ng Gai (L\u01B0\u1EE3ng Xu\u1EA5t C\u1EF1c \u0110\u1EA1i)",
        cooldown: 5.5,
        damage: 98,
        element: "ice",
        description: "Tri\u1EC7u h\u1ED3i nhi\u1EC1u gai b\u0103ng s\u1EAFc nh\u1ECDn ph\xF3ng d\u1ED3n d\u1EADp v\u1EC1 ph\xEDa \u0111\u1ED1i th\u1EE7.",
        rageDescription: "B\u0103ng Gai L\u01B0\u1EE3ng Xu\u1EA5t C\u1EF1c \u0110\u1EA1i: B\u1EAFn c\u01A1n m\u01B0a 11 gai b\u0103ng xuy\xEAn th\u1EA5u v\xE0 \u0111\xF3ng b\u0103ng m\u1EE5c ti\xEAu.",
        color: "#38BDF8"
      },
      {
        id: "glac_blizzard",
        slot: 2,
        name: "Ph\u1EA3n Chuy\u1EC3n Thu\u1EADt Th\u1EE9c",
        rageName: "Thi\xEAn Th\u1EA1ch B\u0103ng",
        cooldown: 8.5,
        damage: 135,
        element: "ice",
        description: "V\u1EADn d\u1EE5ng Ph\u1EA3n Chuy\u1EC3n Thu\u1EADt Th\u1EE9c l\u1EADp t\u1EE9c h\u1ED3i ph\u1EE5c 20% m\xE1u t\u1ED1i \u0111a.",
        rageDescription: "Tri\u1EC7u h\u1ED3i Thi\xEAn Th\u1EA1ch B\u0103ng r\u01A1i xu\u1ED1ng v\u1ECB tr\xED ng\u1EABu nhi\xEAn tr\xEAn b\u1EA3n \u0111\u1ED3, \u0111\xF3ng b\u0103ng to\xE0n map v\xE0 g\xE2y s\xE1t th\u01B0\u01A1ng theo kho\u1EA3ng c\xE1ch (g\u1EA7n t\xE2m s\xE1t th\u01B0\u01A1ng t\u1ED1i \u0111a)!",
        color: "#BAE6FD"
      }
    ]
  },
  {
    id: "volt",
    name: "Kashimo",
    title: "Th\u1EA7n S\u1EA5m Th\u1EDDi Chi\u1EBFn \xB7 JJK",
    archetype: "L\xF4i Ch\xFA Thu\u1EADt \xB7 Si\xEAu T\u1ED1c",
    category: "shop",
    price: 480,
    primaryColor: "#22D3EE",
    secondaryColor: "#0F172A",
    accentColor: "#FACC15",
    isMetallic: false,
    stats: {
      hp: 940,
      damage: 43,
      defense: 15,
      speed: 405,
      critRate: 0.18,
      jumpForce: 715,
      weight: 0.9
    },
    passiveName: "Ch\xFA L\u1EF1c \u0110i\u1EC7n T\u1EEB \xB7 \u0110\u1EA5m S\xE9t #11",
    passiveDesc: "Mi\u1EC5n nhi\u1EC5m s\xE1t th\u01B0\u01A1ng v\xE0 cho\xE1ng t\u1EEB S\u1EA5m S\xE9t. \u0110\u1EA5m th\u01B0\u1EDDng \u0111\u1EE7 10 l\u1EA7n th\xEC l\u1EA7n th\u1EE9 11 s\u1EBD \u0111\xE1nh ra tia S\xE9t b\xF9ng n\u1ED5 g\xE2y Cho\xE1ng v\xE0 reset b\u1ED9 \u0111\u1EBFm! Trong th\u1EDDi ti\u1EBFt M\u01B0a g\xE2y +30% s\xE1t th\u01B0\u01A1ng.",
    rageName: "\u1EA2o Th\xFA H\u1ED5 Ph\xE1ch",
    rageDesc: "Bi\u1EBFn \u0111\u1ED5i b\u1ED9 chi\xEAu N\u1ED9: 3 Qu\u1EA3 C\u1EA7u Beam \u0110i\u1EC7n auto-aim, H\u1ED5 \u0110i\u1EC7n kh\u1EA1c l\u1EEDa \u0111i\u1EC7n v\xE0 B\xE3o S\xE9t ng\u1EABu nhi\xEAn 4 gi\xE2y.",
    skills: [
      {
        id: "volt_bolt",
        slot: 0,
        name: "Tia \u0110i\u1EC7n B\xE1ch Ph\xE1t",
        rageName: "Tam C\u1EA7u Beam \u0110i\u1EC7n",
        cooldown: 3.8,
        damage: 74,
        element: "electric",
        description: "Ph\xF3ng tia \u0111i\u1EC7n ch\xFA l\u1EF1c t\u1EF1 \u0111\u1ED9ng truy \u0111u\u1ED5i b\xE1ch ph\xE1t b\xE1ch tr\xFAng m\u1EE5c ti\xEAu v\xE0 gi\u1EADt n\u1EA3y \u0111\u1ED1i th\u1EE7.",
        rageDescription: "T\u1EA1o ra 3 qu\u1EA3 c\u1EA7u \u0111i\u1EC7n xung quanh Kashimo r\u1ED3i b\u1EAFn tia beam \u0111i\u1EC7n auto-aim li\xEAn t\u1EE5c g\xE2y Cho\xE1ng k\u1EBB \u0111\u1ECBch.",
        color: "#FDE047"
      },
      {
        id: "volt_blink",
        slot: 1,
        name: "Nh\u01B0 \xDD B\u1ED5ng \u0110\u1ED9t K\xEDch",
        rageName: "L\xF4i H\u1ED5 Kh\u1EA1c H\u1ECFa \u0110i\u1EC7n",
        cooldown: 5.4,
        damage: 86,
        element: "electric",
        description: "Bi\u1EBFn th\xE0nh tia ch\u1EDBp lao v\xFAt t\u1EDBi v\u1ECB tr\xED \u0111\u1ED1i th\u1EE7 b\u1EB1ng Nh\u01B0 \xDD B\u1ED5ng v\xE0 gi\u1EADt \u0111i\u1EC7n di\u1EC7n r\u1ED9ng.",
        rageDescription: "Tri\u1EC7u h\u1ED3i H\u1ED5 \u0110i\u1EC7n lao t\u1EDBi v\xE0 kh\u1EA1c lu\u1ED3ng l\u1EEDa \u0111i\u1EC7n thi\xEAu \u0111\u1ED1t k\xE8m gi\u1EADt t\xEA li\u1EC7t \u0111\u1ED1i th\u1EE7.",
        color: "#FEF08A"
      },
      {
        id: "volt_cage",
        slot: 2,
        name: "Thi\xEAn L\xF4i Gi\xE1ng Th\u1EBF",
        rageName: "L\xF4i B\xE3o Ng\u1EABu Nhi\xEAn (4s)",
        cooldown: 8,
        damage: 96,
        element: "electric",
        description: "S\xE9t \u0111\xE1nh th\u1EB3ng t\u1EEB tr\u1EDDi xu\u1ED1ng \u0111\u1EA7u \u0111\u1ED1i th\u1EE7 ngay l\u1EADp t\u1EE9c (tr\xFAng c\u1EA3 khi \u0111\u1EE9ng tr\xEAn platform hay tr\xEAn kh\xF4ng) g\xE2y s\xE1t th\u01B0\u01A1ng v\xE0 cho\xE1ng.",
        rageDescription: "Tri\u1EC7u h\u1ED3i s\u1EA5m s\xE9t \u0111\xE1nh xu\u1ED1ng li\xEAn t\u1EE5c t\u1EA1i c\xE1c v\u1ECB tr\xED ng\u1EABu nhi\xEAn kh\u1EAFp \u0111\u1EA5u tr\u01B0\u1EDDng trong 4 gi\xE2y.",
        color: "#38BDF8"
      }
    ]
  },
  {
    id: "seraphina",
    name: "Hana",
    title: "Thi\xEAn S\u1EE9 \xB7 N\u1EA5c Thang Jacob",
    archetype: "Kh\xF4ng Chi\u1EBFn \xB7 \xC1nh S\xE1ng & H\u1ED3i M\xE1u",
    category: "shop",
    price: 560,
    primaryColor: "#FDE047",
    secondaryColor: "#FFFFFF",
    accentColor: "#10B981",
    isMetallic: false,
    stats: {
      hp: 1340,
      damage: 40,
      defense: 20,
      speed: 345,
      critRate: 0.14,
      jumpForce: 690,
      weight: 1
    },
    passiveName: "\u0110\xF4i C\xE1nh Thi\xEAn S\u1EE9",
    passiveDesc: "Nh\u1EA3y l\xEAn kh\xF4ng r\u1ED3i L\u01B0\u1EDBt (Dash) s\u1EBD k\xEDch ho\u1EA1t bay t\u1EF1 do trong 2 gi\xE2y. L\u01B0u \xFD: \u0110ang bay m\xE0 b\u1ECB Cho\xE1ng s\u1EBD r\u01A1i xu\u1ED1ng v\xE0 b\u1ECB c\u1EA5m bay 6 gi\xE2y t\u1EDBi!",
    rageName: "Thi\xEAn S\u1EE9 Gi\xE1ng Th\u1EBF",
    rageDesc: "N\u1ED9 bi\u1EBFn \u0111\u1ED5i 3 chi\xEAu th\u1EE9c: Bay T\u1EF1 Do 10s, V\xF2ng H\u1ED3i M\xE1u 20 HP/s quanh m\xECnh v\xE0 N\u1EA5c Thang Jacob Ultimate!",
    skills: [
      {
        id: "sera_orb",
        slot: 0,
        name: "N\u1EA5c Thang Jacob",
        rageName: "Bay T\u1EF1 Do (10s)",
        cooldown: 12,
        damage: 84,
        element: "holy",
        description: "Auto-aim \u0111\u1ED1i th\u1EE7, tri\u1EC7u h\u1ED3i c\u1ED9t beam v\xE0ng th\u1EB3ng \u0111\u1EE9ng c\xF9ng c\xE1c thi\xEAn th\u1EA7n nh\u1ECF bay quanh g\xE2y s\xE1t th\u01B0\u01A1ng v\xE0 Cho\xE1ng li\xEAn ho\xE0n.",
        rageDescription: "K\xEDch ho\u1EA1t \u0111\xF4i c\xE1nh thi\xEAn s\u1EE9 bay t\u1EF1 do tr\xEAn kh\xF4ng trong su\u1ED1t 10 gi\xE2y.",
        color: "#FEF08A"
      },
      {
        id: "sera_sanctuary",
        slot: 1,
        name: "V\xF2ng Tr\xF2n Sinh M\u1EC7nh",
        rageName: "V\xF2ng H\u1ED3i M\xE1u (20 HP/s)",
        cooldown: 8,
        damage: 54,
        element: "holy",
        description: "T\u1EA1o th\xE1nh \u0111\u1ECBa d\u01B0\u1EDBi ch\xE2n trong 4 gi\xE2y: h\u1ED3i m\xE1u cho b\u1EA3n th\xE2n v\xE0 \u0111\u1ED1t s\xE1t th\u01B0\u01A1ng k\u1EBB \u0111\u1ECBch \u0111\u1EE9ng trong v\xF9ng.",
        rageDescription: "T\u1EA1o v\xF2ng \xE1nh s\xE1ng bao quanh b\u1EA3n th\xE2n trong 5 gi\xE2y, li\xEAn t\u1EE5c h\u1ED3i 20 HP m\u1ED7i gi\xE2y.",
        color: "#34D399"
      },
      {
        id: "sera_judgment",
        slot: 2,
        name: "Thi\xEAn S\u1EE9 Ph\xE1n Quy\u1EBFt",
        rageName: "N\u1EA5c Thang Jacob Ultimate",
        cooldown: 8,
        damage: 108,
        element: "holy",
        description: "Tri\u1EC7u h\u1ED3i c\u1ED9t s\xE1ng t\u1EEB thi\xEAn \u0111\u01B0\u1EDDng gi\xE1ng xu\u1ED1ng v\u1ECB tr\xED \u0111\u1ED1i th\u1EE7.",
        rageDescription: "N\u1EA5c Thang Jacob Ultimate: C\u1ED9t beam v\xE0ng kh\u1ED5ng l\u1ED3 auto-aim k\xE8m d\xE0n thi\xEAn th\u1EA7n nh\u1ECF bay quanh, ph\xE1 Block, g\xE2y Cho\xE1ng v\xE0 s\xE1t th\u01B0\u01A1ng c\u1EF1c \u0111\u1EA1i!",
        color: "#FBBF24"
      }
    ]
  },
  {
    id: "graviton",
    name: "Graviton",
    title: "K\u1EBB \u0110i\u1EC1u Khi\u1EC3n Tr\u1ECDng L\u1EF1c",
    archetype: "Tr\u1ECDng Tr\u01B0\u1EDDng \xB7 H\xFAt \u0110\u1EA9y",
    category: "shop",
    price: 600,
    primaryColor: "#7C3AED",
    secondaryColor: "#1E1B4B",
    accentColor: "#C084FC",
    isMetallic: false,
    stats: {
      hp: 1300,
      damage: 45,
      defense: 19,
      speed: 335,
      critRate: 0.16,
      jumpForce: 760,
      weight: 0.9
    },
    passiveName: "Phi Tr\u1ECDng L\u1EF1c",
    passiveDesc: "Nh\u1EA3y cao h\u01A1n v\xE0 r\u01A1i ch\u1EADm h\u01A1n b\xECnh th\u01B0\u1EDDng, d\u1EC5 d\xE0ng l\xE0m ch\u1EE7 kh\xF4ng chi\u1EBFn.",
    rageName: "\u0110i\u1EC3m K\u1EF3 D\u1ECB V\u0169 Tr\u1EE5",
    rageDesc: "H\u1ED1 \u0111en l\u1EF1c h\xFAt c\u1EF1c m\u1EA1nh v\xE0 b\u1EBB cong to\xE0n b\u1ED9 \u0111\u1EA1n c\u1EE7a \u0111\u1ED1i th\u1EE7.",
    skills: [
      {
        id: "grav_hole",
        slot: 0,
        name: "H\u1ED1 \u0110en H\xFAt H\u1ED3n",
        cooldown: 5.5,
        damage: 90,
        element: "gravity",
        description: "T\u1EA1o h\u1ED1 \u0111en gi\u1EEFa s\xE2n h\xFAt \u0111\u1ED1i th\u1EE7 v\xE0o t\xE2m r\u1ED3i ph\xE1t n\u1ED5.",
        rageDescription: "H\u1ED1 \u0111en si\xEAu l\u1EDBn k\xE9o \u0111\u1ED1i th\u1EE7 li\xEAn t\u1EE5c trong 2 gi\xE2y tr\u01B0\u1EDBc khi n\u1ED5.",
        color: "#8B5CF6"
      },
      {
        id: "grav_invert",
        slot: 1,
        name: "\u0110\u1EA3o Ng\u01B0\u1EE3c Tr\u1ECDng L\u1EF1c",
        cooldown: 6.2,
        damage: 100,
        element: "gravity",
        description: "H\u1EA5t v\u0103ng \u0111\u1ED1i th\u1EE7 l\xEAn kh\xF4ng trung r\u1ED3i \xE9p s\u1EADp xu\u1ED1ng \u0111\u1EA5t c\u1EF1c m\u1EA1nh.",
        rageDescription: "\xC9p tr\u1ECDng l\u1EF1c g\u1EA5p \u0111\xF4i khi\u1EBFn \u0111\u1ED1i th\u1EE7 n\u1EA3y l\xEAn \u0111\u1EC3 n\u1ED1i combo.",
        color: "#A855F7"
      },
      {
        id: "grav_field",
        slot: 2,
        name: "V\xF9ng Tr\u1ECDng Tr\u01B0\u1EDDng",
        cooldown: 8,
        damage: 70,
        element: "gravity",
        description: "T\u1EA1o tr\u01B0\u1EDDng tr\u1ECDng l\u1EF1c n\u1EB7ng l\xE0m ch\u1EADm \u0111\u1ED1i th\u1EE7 45% v\xE0 tri\u1EC7t ti\xEAu \u0111\u1EA1n bay qua.",
        rageDescription: "Tr\u1ECDng tr\u01B0\u1EDDng nghi\u1EC1n \xE9p g\xE2y s\xE1t th\u01B0\u01A1ng m\u1ED7i gi\xE2y.",
        color: "#6366F1"
      }
    ]
  },
  {
    id: "boomer",
    name: "Kim Jong Un",
    title: "L\xE3nh T\u1EE5 H\u1EA1t Nh\xE2n",
    archetype: "\u0110\u1EB7t M\xECn Platform \xB7 T\xEAn L\u1EEDa",
    category: "shop",
    price: 440,
    primaryColor: "#DC2626",
    secondaryColor: "#1E293B",
    accentColor: "#FACC15",
    isMetallic: false,
    stats: {
      hp: 1280,
      damage: 47,
      defense: 17,
      speed: 345,
      critRate: 0.19,
      jumpForce: 690,
      weight: 1
    },
    passiveName: "N\xFAt \u0110\u1ECF D\u1EF1 Ph\xF2ng",
    passiveDesc: "M\u1ED7i khi b\u1ECB \u0111\xE1nh v\u0103ng b\u1EDFi \u0111\xF2n m\u1EA1nh, Kim Jong Un t\u1EF1 \u0111\u1ED9ng th\u1EA3 1 qu\u1EA3 bom h\u1EB9n gi\u1EDD d\u01B0\u1EDBi ch\xE2n.",
    rageName: "N\xFAt B\u1EA5m H\u1EA1t Nh\xE2n",
    rageDesc: "Th\u1EA3 bom li\xEAn ho\xE0n, \u0111\u1EB7t 3 m\xECn c\xF9ng l\xFAc (k\u1EC3 c\u1EA3 tr\xEAn Platform) v\xE0 m\u01B0a t\xEAn l\u1EEDa di\u1EC7n r\u1ED9ng.",
    skills: [
      {
        id: "boom_toss",
        slot: 0,
        name: "N\xE9m Bom H\u1EB9n Gi\u1EDD",
        cooldown: 3.8,
        damage: 92,
        element: "explosive",
        description: "N\xE9m qu\u1EA3 bom n\u1EA3y tr\xEAn m\u1EB7t \u0111\u1EA5t v\xE0 ph\xE1t n\u1ED5 d\u1EEF d\u1ED9i khi ch\u1EA1m \u0111\u1ECBch ho\u1EB7c h\u1EBFt gi\u1EDD.",
        rageDescription: "N\xE9m ch\xF9m 3 qu\u1EA3 bom n\u1EA3y ph\u1EE7 k\xEDn m\u1EB7t \u0111\u1EA5t.",
        color: "#F97316"
      },
      {
        id: "boom_mine",
        slot: 1,
        name: "M\xECn C\u1EA1m B\u1EABy",
        cooldown: 5.5,
        damage: 102,
        element: "explosive",
        description: "\u0110\u1EB7t m\xECn c\u1EA3m \u1EE9ng d\u01B0\u1EDBi s\xE0n ho\u1EB7c ngay tr\xEAn Platform \u0111ang \u0111\u1EE9ng, ph\xE1t n\u1ED5 h\u1EA5t tung khi \u0111\u1ECBch b\u01B0\u1EDBc qua.",
        rageDescription: "\u0110\u1EB7t ngay 3 qu\u1EA3 m\xECn tr\xEAn m\u1EB7t s\xE0n ho\u1EB7c Platform tr\u1EA3i d\xE0i khu v\u1EF1c.",
        color: "#EF4444"
      },
      {
        id: "boom_barrage",
        slot: 2,
        name: "M\u01B0a T\xEAn L\u1EEDa",
        cooldown: 8,
        damage: 125,
        element: "explosive",
        description: "Ph\xF3ng 5 t\xEAn l\u1EEDa \u0111\u1EA1n \u0111\u1EA1o r\u01A1i ch\xE9o xu\u1ED1ng khu v\u1EF1c c\u1EE7a \u0111\u1ED1i th\u1EE7.",
        rageDescription: "Ph\xF3ng 8 t\xEAn l\u1EEDa d\u1ED3n d\u1EADp k\xE8m s\xF3ng xung k\xEDch ph\xE1 Platform.",
        color: "#FACC15"
      }
    ]
  },
  {
    id: "chronos",
    name: "Dr. Strange",
    title: "Ph\xF9 Th\u1EE7y T\u1ED1i Th\u01B0\u1EE3ng",
    archetype: "Ma Thu\u1EADt \xB7 Th\u1EDDi Gian",
    category: "shop",
    price: 720,
    primaryColor: "#EF4444",
    secondaryColor: "#1E3A8A",
    accentColor: "#2DD4BF",
    isMetallic: false,
    stats: {
      hp: 1270,
      damage: 44,
      defense: 18,
      speed: 365,
      critRate: 0.18,
      jumpForce: 700,
      weight: 0.95
    },
    passiveName: "Con M\u1EAFt Agamotto",
    passiveDesc: "To\xE0n b\u1ED9 ph\xE9p thu\u1EADt v\xE0 k\u1EF9 n\u0103ng c\u1EE7a Dr. Strange h\u1ED3i nhanh h\u01A1n 15% so v\u1EDBi b\xECnh th\u01B0\u1EDDng.",
    rageName: "\u0110a V\u0169 Tr\u1EE5 H\u1ED7n Lo\u1EA1n",
    rageDesc: "Ng\u01B0ng \u0111\u1ECDng th\u1EDDi gian l\xE2u h\u01A1n v\xE0 \u1EA2o \u1EA2nh \u0110a V\u0169 Tr\u1EE5 g\xE2y s\xE1t th\u01B0\u01A1ng c\u1EF1c \u0111\u1EA1i k\xE8m k\u1EBFt li\u1EC5u ch\xED m\u1EA1ng.",
    skills: [
      {
        id: "chro_rewind",
        slot: 0,
        name: "Tua Ng\u01B0\u1EE3c Th\u1EDDi Gian",
        cooldown: 7.5,
        damage: 50,
        element: "time",
        description: "D\xF9ng \u0110\xE1 Th\u1EDDi Gian quay ng\u01B0\u1EE3c v\u1ECB tr\xED v\u1EC1 2.5 gi\xE2y tr\u01B0\u1EDBc, h\u1ED3i l\u1EA1i ph\u1EA7n HP v\u1EEBa m\u1EA5t.",
        rageDescription: "H\u1ED3i l\u1EA1i to\xE0n b\u1ED9 HP m\u1EA5t trong 3 gi\xE2y k\xE8m v\u1EE5 n\u1ED5 ma ph\xE1p xanh ng\u1ECDc.",
        color: "#2DD4BF"
      },
      {
        id: "chro_stop",
        slot: 1,
        name: "V\xF2ng Ma Ph\xE1p Ng\u01B0ng \u0110\u1ECDng",
        cooldown: 8.5,
        damage: 65,
        element: "time",
        description: "Kh\xF3a \u0111\u1ED1i th\u1EE7 trong v\xF2ng tr\xF2n Eldritch b\u1EA5t \u0111\u1ED9ng ho\xE0n to\xE0n trong 2 gi\xE2y.",
        rageDescription: "\u0110\xF3ng b\u0103ng th\u1EDDi gian 2.8 gi\xE2y v\xE0 t\u0103ng s\xE1t th\u01B0\u01A1ng nh\u1EADn v\xE0o.",
        color: "#FDE047"
      },
      {
        id: "chro_rush",
        slot: 2,
        name: "\u1EA2o \u1EA2nh \u0110a V\u0169 Tr\u1EE5",
        cooldown: 10,
        damage: 98,
        element: "time",
        description: "T\u1EA1o 9 \u1EA3o \u1EA3nh Dr. Strange bay quanh r\u1ED3i k\xE9o \u0111\u1ED1i th\u1EE7 l\xEAn tr\u1EDDi, d\u1ECBch chuy\u1EC3n qua l\u1EA1i 4 l\u1EA7n li\xEAn ti\u1EBFp l\xE0m cho\xE1ng v\xE0 \u0111\xE1nh d\u1ED3n d\u1EADp su\u1ED1t 4 gi\xE2y.",
        rageDescription: "9 \u1EA3o \u1EA3nh t\u0103ng m\u1EA1nh s\xE1t th\u01B0\u01A1ng m\u1ED7i \u0111\xF2n \u0111\xE1nh tr\xEAn kh\xF4ng v\xE0 k\u1EBFt li\u1EC5u ch\xED m\u1EA1ng.",
        color: "#5EEAD4"
      }
    ]
  },
  {
    id: "kensei",
    name: "Tanjiro",
    title: "Ki\u1EBFm S\u0129 H\u01A1i Th\u1EDF",
    archetype: "H\u01A1i Th\u1EDF N\u01B0\u1EDBc \xB7 H\u1ECFa Th\u1EA7n",
    category: "shop",
    price: 680,
    primaryColor: "#10B981",
    secondaryColor: "#0F172A",
    accentColor: "#F97316",
    isMetallic: true,
    stats: {
      hp: 1550,
      damage: 49,
      defense: 20,
      speed: 370,
      critRate: 0.25,
      jumpForce: 705,
      weight: 1
    },
    passiveName: "Nh\u1ECBp \u0110\u1EADp Cu\u1ED1i C\xF9ng",
    passiveDesc: "Khi HP xu\u1ED1ng d\u01B0\u1EDBi 40%, Tanjiro b\u1ED9c ph\xE1t \xFD ch\xED chi\u1EBFn \u0111\u1EA5u gi\xFAp t\u0103ng +22% S\xE1t th\u01B0\u01A1ng, +25% Ch\xED m\u1EA1ng v\xE0 +15% T\u1ED1c \u0111\u1ED9 di chuy\u1EC3n!",
    rageName: "H\u01A1i Th\u1EDF M\u1EB7t Tr\u1EDDi",
    rageDesc: "Th\u1EE9c t\u1EC9nh H\u01A1i Th\u1EDF M\u1EB7t Tr\u1EDDi v\xE0 bi\u1EBFn \u0111\u1ED5i c\u1EA3 3 chi\xEAu: [Huy\u1EC5n Nh\u1EADt H\u1ED3ng] \xB7 [Vi\xEAm V\u0169] \xB7 [Luy\u1EC7n Ng\u1EE5c].",
    skills: [
      {
        id: "kens_iaijutsu",
        slot: 0,
        name: "Th\u1EE7y Tr\u1EA3m",
        rageName: "Huy\u1EC5n Nh\u1EADt H\u1ED3ng",
        cooldown: 4.4,
        damage: 94,
        element: "water",
        description: "Vung ki\u1EBFm l\u01B0\u1EDBt ch\xE9m t\u1EA1o s\xF3ng Th\u1EE7y Tr\u1EA3m xanh bi\u1EBFc \xE1p s\xE1t v\xE0 \u0111\u1EA9y l\xF9i \u0111\u1ED1i th\u1EE7.",
        rageDescription: "Huy\u1EC5n Nh\u1EADt H\u1ED3ng: K\xEDch ho\u1EA1t th\u1EBF \u1EA3o \u1EA3nh 1.6s \u2014 n\u1EBFu b\u1ECB d\xEDnh s\xE1t th\u01B0\u01A1ng s\u1EBD l\u1EADp t\u1EE9c t\u1ED1c bi\u1EBFn ra sau l\u01B0ng k\u1EBB \u0111\u1ECBch v\xE0 ch\xE9m b\xF9ng n\u1ED5 H\u1ECFa Th\u1EA7n!",
        color: "#38BDF8"
      },
      {
        id: "kens_wave",
        slot: 1,
        name: "Long H\u1EA3i",
        rageName: "Vi\xEAm V\u0169",
        cooldown: 5.8,
        damage: 102,
        element: "water",
        description: "Tri\u1EC7u h\u1ED3i Con R\u1ED3ng N\u01B0\u1EDBc u\u1ED1n \xE9o bay l\u01B0\u1EE3n t\u1EDBi tr\u01B0\u1EDBc c\xE0n qu\xE9t v\xE0 l\xE0m ch\u1EADm k\u1EBB \u0111\u1ECBch.",
        rageDescription: "Vi\xEAm V\u0169: D\u1ECBch chuy\u1EC3n qua l\u1EA1i ch\xE9m li\xEAn ti\u1EBFp 4 nh\xE1t t\u1EA1o v\xF2ng xo\xE1y r\u1EF1c l\u1EEDa thi\xEAu \u0111\u1ED1t \u0111\u1ED1i th\u1EE7!",
        color: "#0EA5E9"
      },
      {
        id: "kens_parry",
        slot: 2,
        name: "Sinh Sinh L\u01B0u Chuy\u1EC3n",
        rageName: "Luy\u1EC7n Ng\u1EE5c",
        cooldown: 7.4,
        damage: 118,
        element: "water",
        description: "Lao v\xE0o tung combo ch\xE9m xoay li\xEAn ho\xE0n r\u1ED3i h\u1EA5t tung \u0111\u1ED1i th\u1EE7 l\xEAn tr\u1EDDi g\xE2y Cho\xE1ng!",
        rageDescription: "Luy\u1EC7n Ng\u1EE5c: Tri\u1EC7u h\u1ED3i Con R\u1ED3ng L\u1EEDa kh\u1ED5ng l\u1ED3 t\u1EF1 \u0111\u1ED9ng lao th\u1EB3ng v\xE0o m\u1EE5c ti\xEAu (auto-aim), ph\xE1 Block v\xE0 g\xE2y ch\xE1y n\u1ED5 c\u1EF1c m\u1EA1nh!",
        color: "#F97316"
      }
    ]
  },
  {
    id: "chef_bun_bo",
    name: "Chef B\xFAn B\xF2",
    title: "\u0110\u1EA7u B\u1EBFp H\u1ED7n Lo\u1EA1n",
    archetype: "H\xE0i H\u01B0\u1EDBc \xB7 D\u1ECB Bi\u1EC7t",
    category: "shop",
    price: 300,
    primaryColor: "#FFFFFF",
    secondaryColor: "#EF4444",
    accentColor: "#84CC16",
    isMetallic: true,
    stats: {
      hp: 1360,
      damage: 46,
      defense: 20,
      speed: 350,
      critRate: 0.2,
      jumpForce: 695,
      weight: 1.05
    },
    passiveName: "\u1EDAt Hi\u1EC3m Si\xEAu Cay",
    passiveDesc: "M\u1ED7i 5 \u0111\xF2n \u0111\xE1nh tr\xFAng, \u0110\u1EA7u B\u1EBFp t\u1EF1 \u0111\u1ED9ng \u0103n \u1EDBt hi\u1EC3m t\u0103ng +15% T\u1ED1c \u0111\u1ED9 v\xE0 S\xE1t th\u01B0\u01A1ng trong 4 gi\xE2y.",
    rageName: "\u0110\u1EA1i Ti\u1EC7c N\u0103m Sao",
    rageDesc: "Ch\u1EA3o bay kh\u1ED5ng l\u1ED3, 2 n\u1ED3i n\u01B0\u1EDBc l\xE8o s\xF4i v\xE0 m\u01B0a \u0111\u1ED3 \u0103n si\xEAu to.",
    skills: [
      {
        id: "chef_pan",
        slot: 0,
        name: "Ch\u1EA3o Ch\u1ED1ng D\xEDnh Bay",
        cooldown: 3.8,
        damage: 78,
        element: "chaos",
        description: "Phi chi\u1EBFc ch\u1EA3o gang nh\u01B0 boomerang \u2014 \u0111\xE1nh tr\xFAng c\u1EA3 l\u01B0\u1EE3t \u0111i l\u1EABn l\u01B0\u1EE3t v\u1EC1!",
        rageDescription: "Phi 2 chi\u1EBFc ch\u1EA3o v\xE0ng kh\u1ED5ng l\u1ED3 xoay v\xF2ng.",
        color: "#F59E0B"
      },
      {
        id: "chef_pot",
        slot: 1,
        name: "N\u1ED3i N\u01B0\u1EDBc L\xE8o S\xF4i",
        cooldown: 6,
        damage: 102,
        element: "fire",
        description: "\u0110\u1EB7t n\u1ED3i n\u01B0\u1EDBc l\xE8o s\xF4i s\xF9ng s\u1EE5c h\u1EA5t tung \u0111\u1ED1i th\u1EE7 v\xE0 b\u1EAFn n\u01B0\u1EDBc d\xF9ng n\xF3ng b\u1ECFng.",
        rageDescription: "N\u1ED3i l\u1EA9u kh\u1ED5ng l\u1ED3 phun tr\xE0o li\xEAn t\u1EE5c trong 3 gi\xE2y.",
        color: "#EF4444"
      },
      {
        id: "chef_feast",
        slot: 2,
        name: "M\u01B0a X\xFAc X\xEDch & H\xE0nh L\xE1",
        cooldown: 7.5,
        damage: 95,
        element: "chaos",
        description: "G\u1ECDi c\u01A1n m\u01B0a \u0111\u1ED3 \u0103n r\u01A1i xu\u1ED1ng \u0111\u1EA7u \u0111\u1ED1i th\u1EE7 \u0111\u1ED3ng th\u1EDDi n\u1EBFm th\u1EED \u0111\u1EC3 h\u1ED3i 80 HP!",
        rageDescription: "M\u01B0a \u0111\u1EA1i ti\u1EC7c d\xE0y \u0111\u1EB7c v\xE0 h\u1ED3i t\u1EDBi 150 HP.",
        color: "#84CC16"
      }
    ]
  },
  {
    id: "steve",
    name: "Steve",
    title: "Th\u1EE3 X\xE2y Kh\u1ED1i Vu\xF4ng",
    archetype: "Mi\u1EC5n Cho\xE1ng \xB7 C\xF4ng Tr\xECnh",
    category: "starter",
    price: 0,
    primaryColor: "#06B6D4",
    secondaryColor: "#2563EB",
    accentColor: "#EF4444",
    isMetallic: false,
    stats: {
      hp: 1380,
      damage: 46,
      defense: 22,
      speed: 335,
      critRate: 0.16,
      jumpForce: 690,
      weight: 1.05
    },
    passiveName: "Kh\xE1ng Cho\xE1ng Tuy\u1EC7t \u0110\u1ED1i",
    passiveDesc: "B\u1EA3n l\u0129nh kh\u1ED1i vu\xF4ng v\u1EEFng ch\xE3i: Steve kh\xF4ng bao gi\u1EDD b\u1ECB Cho\xE1ng (Stun) b\u1EDFi b\u1EA5t k\u1EF3 \u0111\xF2n \u0111\xE1nh, k\u1EF9 n\u0103ng hay s\u1EA5m s\xE9t n\xE0o!",
    rageName: "Ph\xF9 Ph\xE9p Kim C\u01B0\u01A1ng",
    rageDesc: "H\xE0o quang ph\xF9 ph\xE9p t\xEDm: Xe M\u1ECF TNT n\u1ED5 si\xEAu \u0111\u1EA1i k\xE8m thi\xEAu \u0111\u1ED1t, \u0110\u1EB7t Block n\xE2ng th\xE0nh th\xE1p H\u1EAFc Di\u1EC7n Th\u1EA1ch 3 t\u1EA7ng, Ki\u1EBFm Kim C\u01B0\u01A1ng xuy\xEAn th\u1EA5u & Ch\xED m\u1EA1ng 100%.",
    skills: [
      {
        id: "steve_tnt_cart",
        slot: 0,
        name: "Xe M\u1ECF TNT",
        cooldown: 5.2,
        damage: 105,
        element: "explosive",
        description: "\u0110\u1EA9y chi\u1EBFc xe m\u1ECF ch\u1EA5t \u0111\u1EA7y TNT lao d\u1ECDc m\u1EB7t \u0111\u1EA5t v\u1EC1 ph\xEDa \u0111\u1ED1i th\u1EE7 r\u1ED3i ph\xE1t n\u1ED5 b\xF9m d\u1EEF d\u1ED9i!",
        rageDescription: "Xe m\u1ECF ph\xF9 ph\xE9p ch\u1EA1y si\xEAu t\u1ED1c, ph\u1EA1m vi n\u1ED5 r\u1ED9ng h\u01A1n v\xE0 g\xE2y Thi\xEAu \u0110\u1ED1t 3 gi\xE2y.",
        color: "#EF4444"
      },
      {
        id: "steve_blocks",
        slot: 1,
        name: "\u0110\u1EB7t Block",
        cooldown: 6.5,
        damage: 75,
        element: "physical",
        description: "T\u1EF1 \u0111\u1EB7t th\xE1p cao 3 Block tr\u01B0\u1EDBc m\u1EB7t. \u0110\u1ED1i th\u1EE7 ch\u1EA1m v\xE0o Block s\u1EBD b\u1ECB g\xE2y s\xE1t th\u01B0\u01A1ng v\xE0 h\u1EA5t v\u0103ng nh\u1EB9!",
        rageDescription: "D\u1EF1ng th\xE1p H\u1EAFc Di\u1EC7n Th\u1EA1ch & Dung Nham 3 t\u1EA7ng t\u1ED3n t\u1EA1i l\xE2u h\u01A1n, s\xE1t th\u01B0\u01A1ng cao v\xE0 g\xE2y Thi\xEAu \u0110\u1ED1t.",
        color: "#22C55E"
      },
      {
        id: "steve_sword",
        slot: 2,
        name: "Ki\u1EBFm Kim C\u01B0\u01A1ng",
        cooldown: 4.2,
        damage: 88,
        element: "physical",
        description: "C\u1EA7m ch\u1EAFc thanh Ki\u1EBFm Kim C\u01B0\u01A1ng r\u1ED3i n\xE9m xoay v\xFAt th\u1EB3ng t\u1EDBi tr\u01B0\u1EDBc ch\xE9m m\u1EA1nh \u0111\u1ED1i th\u1EE7.",
        rageDescription: "Ki\u1EBFm Kim C\u01B0\u01A1ng ph\xF9 ph\xE9p bay si\xEAu nhanh, xuy\xEAn m\u1EE5c ti\xEAu v\xE0 b\u1EA3o \u0111\u1EA3m Ch\xED m\u1EA1ng 100%!",
        color: "#22D3EE"
      }
    ]
  },
  {
    id: "gojo",
    name: "Gojo",
    title: "L\u1EE5c Nh\xE3n \xB7 V\xF4 H\u1EA1 H\u1EA1n",
    archetype: "Kh\xF4ng Gian \xB7 Ph\xE1 Platform",
    category: "shop",
    price: 800,
    primaryColor: "#60A5FA",
    secondaryColor: "#0F172A",
    accentColor: "#A855F7",
    isMetallic: false,
    stats: {
      hp: 1340,
      damage: 49,
      defense: 21,
      speed: 365,
      critRate: 0.21,
      jumpForce: 705,
      weight: 1
    },
    passiveName: "V\xF4 H\u1EA1 H\u1EA1n \xB7 x1.5 DMG",
    passiveDesc: "To\xE0n b\u1ED9 \u0111\xF2n \u0111\xE1nh v\xE0 k\u1EF9 n\u0103ng c\u1EE7a Gojo g\xE2y x1.5 s\xE1t th\u01B0\u01A1ng v\xE0 c\u1EA3 3 chi\xEAu \u0111\u1EC1u PH\xC1 BLOCK! Khi HP d\u01B0\u1EDBi 10%, t\u1EF1 b\u1EADt khi\xEAn V\xF4 H\u1EA1 H\u1EA1n 2s; n\u1EBFu h\u1ED3i m\xE1u l\xEAn tr\xEAn 40% HP s\u1EBD h\u1ED3i l\u1EA1i V\xF4 H\u1EA1 H\u1EA1n!",
    rageName: "L\xE3nh \u0110\u1ECBa: V\xF4 L\u01B0\u1EE3ng Kh\xF4ng X\u1EE9",
    rageDesc: "L\xE0m cho\xE1ng \u0111\u1ED1i th\u1EE7 5s \u0111\u1EA7u (kh\xF3a 3 chi\xEAu); 5s sau m\u1EDF kh\xF3a c\u1EA3 3 chi\xEAu c\u01B0\u1EDDng h\xF3a \u0111\u1EC1u PH\xC1 BLOCK! Gojo +100% T\u1ED1c \u0110\u1ED9 v\xE0 100% Ch\xED M\u1EA1ng.",
    skills: [
      {
        id: "gojo_blue",
        slot: 0,
        name: "Th\u01B0\u01A1ng",
        cooldown: 5.2,
        damage: 86,
        element: "gravity",
        description: "T\u1EA1o qu\u1EA3 c\u1EA7u m\xE0u xanh h\xFAt m\u1EA1nh \u0111\u1ED1i ph\u01B0\u01A1ng v\u1EC1 t\xE2m xo\xE1y kh\xF4ng gian, PH\xC1 BLOCK v\xE0 g\xE2y s\xE1t th\u01B0\u01A1ng li\xEAn t\u1EE5c.",
        rageDescription: "Qu\u1EA3 c\u1EA7u Th\u01B0\u01A1ng m\u1EDF r\u1ED9ng t\u1EA7m h\xFAt c\u1EF1c \u0111\u1EA1i, PH\xC1 BLOCK v\xE0 kh\xF4ng th\u1EC3 \u0111\u1EE1!",
        color: "#38BDF8"
      },
      {
        id: "gojo_red",
        slot: 1,
        name: "H\xE1ch",
        cooldown: 5.6,
        damage: 110,
        element: "chaos",
        description: "B\u1EAFn qu\u1EA3 c\u1EA7u m\xE0u \u0111\u1ECF \u0111\u1EA9y ng\u01B0\u1EE3c thu\u1EADt th\u1EE9c lao th\u1EB3ng v\xE0o \u0111\u1ED1i ph\u01B0\u01A1ng, PH\xC1 BLOCK v\xE0 n\u1ED5 xung k\xEDch m\u1EA1nh.",
        rageDescription: "H\xE1ch b\xF9ng n\u1ED5 di\u1EC7n r\u1ED9ng, PH\xC1 BLOCK, kh\xF4ng th\u1EC3 \u0111\u1EE1 v\xE0 ph\xE1 h\u1EE7y Platform l\xE2n c\u1EADn.",
        color: "#EF4444"
      },
      {
        id: "gojo_purple",
        slot: 2,
        name: "H\u01B0 Th\u1EE9c T\u1EED",
        cooldown: 9,
        damage: 155,
        element: "chaos",
        description: "Ph\xF3ng qu\u1EA3 c\u1EA7u m\xE0u t\xEDm PH\xC1 BLOCK, c\xE0n qu\xE9t \u0111\u1EA1n, b\u1EABy, \u0111\u1ED1i th\u1EE7 v\xE0 ph\xE1 v\u1EE1 c\u1EA3 Platform!",
        rageDescription: "H\u01B0 Th\u1EE9c T\u1EED kh\u1ED5ng l\u1ED3 PH\xC1 BLOCK, kh\xF4ng th\u1EC3 \u0111\u1EE1, xuy\xEAn to\xE0n \u0111\u1EA5u tr\u01B0\u1EDDng v\xE0 qu\xE9t s\u1EA1ch Platform.",
        color: "#A855F7"
      }
    ]
  },
  {
    id: "sukuna",
    name: "Sukuna",
    title: "Nguy\u1EC1n V\u01B0\u01A1ng \xB7 Ng\u1EE5c Ma Ph\u1EE5 Tr\xF9 T\u1EED",
    archetype: "S\xE1t Th\u1EE7 C\u1EADn Chi\u1EBFn \xB7 Bi\u1EBFn H\xECnh N\u1ED9",
    category: "shop",
    price: 780,
    primaryColor: "#DC2626",
    secondaryColor: "#09090B",
    accentColor: "#F43F5E",
    isMetallic: false,
    stats: {
      hp: 1200,
      damage: 51,
      defense: 13,
      speed: 375,
      critRate: 0.18,
      jumpForce: 695,
      weight: 0.88
    },
    passiveName: "T\xFAm C\u1ED5 Tia Ch\xE9m \xB7 x1.5 DMG",
    passiveDesc: "To\xE0n b\u1ED9 \u0111\xF2n \u0111\xE1nh v\xE0 k\u1EF9 n\u0103ng c\u1EE7a Sukuna g\xE2y x1.5 s\xE1t th\u01B0\u01A1ng. L\u01B0\u1EDBt t\u1EDBi (Dash) r\u1ED3i nh\u1EA5n ngay Chi\xEAu 2 \u0111\u1EC3 T\xFAm C\u1ED5 k\u1EBB \u0111\u1ECBch v\xE0 b\u1EAFn Tia Ch\xE9m li\xEAn t\u1EE5c! Nh\u01B0\u1EE3c \u0111i\u1EC3m: M\xE1u t\u1ED1i \u0111a kh\xE1 th\u1EA5p (1200 HP), gi\xE1p m\u1ECFng (13 DEF).",
    rageName: "Ng\u1EE5c Ma Ph\u1EE5 Tr\xF9 T\u1EED",
    rageDesc: "M\u1EDF L\xE3nh \u0110\u1ECBa Ng\u1EE5c Ma Ph\u1EE5 Tr\xF9 T\u1EED trong 8.5s v\xE0 bi\u1EBFn \u0111\u1ED5i c\u1EA3 3 chi\xEAu: [S1 Tr\u1EA3m] \xB7 [S2 Fire!] \xB7 [S3 H\u1EA5t Tung \u0110\u1EADp Xu\u1ED1ng]. Nh\u01B0\u1EE3c \u0111i\u1EC3m c\xE2n b\u1EB1ng: t\u1EF1 r\xFAt 18 HP/s v\xE0 nh\u1EADn +15% s\xE1t th\u01B0\u01A1ng trong l\xFAc b\u1EADt N\u1ED9!",
    skills: [
      {
        id: "sukuna_rush",
        slot: 0,
        name: "Li\xEAn Ho\xE0n Quy\u1EC1n",
        rageName: "Tr\u1EA3m",
        cooldown: 6,
        damage: 115,
        element: "physical",
        description: "Lao t\u1EDBi tung chu\u1ED7i \u0111\u1EA5m li\xEAn ho\xE0n c\u1EF1c nhanh, gi\u1EEF cho\xE1ng (Stun) \u0111\u1ED1i th\u1EE7 su\u1ED1t to\xE0n b\u1ED9 qu\xE1 tr\xECnh tr\xFAng \u0111\xF2n.",
        rageDescription: "Tr\u1EA3m: T\u1EA1o b\xE3o nh\xE1t c\u1EAFt li\xEAn ho\xE0n di\u1EC7n r\u1ED9ng ch\xE9m n\xE1t \u0111\u1ED1i th\u1EE7, th\u1EE9c th\u1EA7n v\xE0 \u0111\u1EA1n bay t\u1EDBi tr\u01B0\u1EDBc m\u1EB7t.",
        color: "#EF4444"
      },
      {
        id: "sukuna_black_flash",
        slot: 1,
        name: "H\u1EAFc Thi\u1EC3m",
        rageName: "Fire!",
        cooldown: 7.2,
        damage: 105,
        element: "chaos",
        description: "L\u01B0\u1EDBt ra \u0111\u1EB1ng sau \u0111\u1ED1i th\u1EE7 r\u1ED3i tung c\xFA H\u1EAFc Thi\u1EC3m 100% Ch\xED M\u1EA1ng! (N\u1EBFu v\u1EEBa Dash t\u1EDBi tr\u01B0\u1EDBc \u0111\xF3 s\u1EBD k\xEDch ho\u1EA1t N\u1ED9i t\u1EA1i T\xFAm C\u1ED5 Tia Ch\xE9m)",
        rageDescription: "Fire!: B\u1EAFn 1 qu\u1EA3 c\u1EA7u l\u1EEDa r\u1EF1c ch\xE1y ph\xE1t n\u1ED5 c\u1EF1c l\u1EDBn, g\xE2y s\xE1t th\u01B0\u01A1ng di\u1EC7n r\u1ED9ng, Thi\xEAu \u0110\u1ED1t v\xE0 Cho\xE1ng.",
        color: "#F43F5E"
      },
      {
        id: "sukuna_counter",
        slot: 2,
        name: "Counter Nguy\u1EC1n V\u01B0\u01A1ng",
        rageName: "Thi\xEAn \u0110\u1EADp Ng\u1EE5c Tr\u1EA3m",
        cooldown: 8.5,
        damage: 125,
        element: "shadow",
        description: "V\xE0o th\u1EBF Counter 1.6s: ch\u1EB7n \u0111\xF2n \u0111\xE1nh ho\u1EB7c \u0111\u1EA1n bay t\u1EDBi, l\u1EADp t\u1EE9c ph\u1EA3n k\xEDch g\xE2y Cho\xE1ng v\xE0 gi\u1EA3m 1.5s h\u1ED3i Chi\xEAu 1 & 2.",
        rageDescription: "Lao t\u1EDBi h\u1EA5t tung \u0111\u1ED1i th\u1EE7 l\xEAn tr\u1EDDi r\u1ED3i \u0111\u1EADp th\u1EB3ng xu\u1ED1ng \u0111\u1EA5t, l\xE0m Cho\xE1ng su\u1ED1t to\xE0n b\u1ED9 qu\xE1 tr\xECnh.",
        color: "#991B1B"
      }
    ]
  },
  {
    id: "megumi",
    name: "Megumi",
    title: "Th\u1EADp Ch\u1EE7ng \u1EA2nh Ph\xE1p Thu\u1EADt",
    archetype: "\u0110\u1ED9n B\xF3ng \xB7 Th\u1EE9c Th\u1EA7n",
    category: "shop",
    price: 760,
    primaryColor: "#38BDF8",
    secondaryColor: "#0F172A",
    accentColor: "#22C55E",
    isMetallic: false,
    stats: {
      hp: 1350,
      damage: 43,
      defense: 17,
      speed: 352,
      critRate: 0.17,
      jumpForce: 700,
      weight: 0.94
    },
    passiveName: "\u0110\u1ED9n B\xF3ng \u0110\u1ECBa H\u1EA1 (7s)",
    passiveDesc: "Nh\u1EA5n n\xFAt C\xFAi xu\u1ED1ng (S / \u2193) \u0111\u1EC3 l\u1EB7n xu\u1ED1ng b\xF3ng t\u1ED1i d\u01B0\u1EDBi l\xF2ng \u0111\u1EA5t, t\u1EF1 do di chuy\u1EC3n t\u1ED1i \u0111a 7 gi\xE2y n\xE9 \u0111\xF2n \u0111\xE1nh v\xE0 \u0111\u1EA1n (h\u1ED3i 4.5s sau khi tr\u1ED3i l\xEAn).",
    rageName: "Chimera Shadow Garden",
    rageDesc: "Khai tri\u1EC3n L\xE3nh \u0110\u1ECBa Chimera Shadow Garden trong 10s (+11% S\xE1t Th\u01B0\u01A1ng, +15% Gi\xE1p, h\u1ED3i 9 HP/s, h\xFAt 12.5% m\xE1u) v\xE0 thay th\u1EBF b\u1ED9 chi\xEAu b\u1EB1ng 3 Th\u1EE9c Th\u1EA7n N\u1ED9 \u0111\u1ED9c quy\u1EC1n: M\xE3n T\u01B0\u1EE3ng, \u0110\u1EA1i X\xE0, O\xE1n Ng\u01B0u.",
    skills: [
      {
        id: "megumi_rabbits",
        slot: 0,
        name: "Tho\xE1t Th\u1ECF",
        rageName: "M\xE3n T\u01B0\u1EE3ng",
        cooldown: 4.5,
        damage: 88,
        element: "shadow",
        description: "Tri\u1EC7u h\u1ED3i \u0111\xE0n Th\u1ECF B\xF3ng lao d\u1ED3n d\u1EADp t\u1EDBi tr\u01B0\u1EDBc; m\u1ED7i ch\xFA th\u1ECF g\xE2y s\xE1t th\u01B0\u01A1ng r\u1ED3i t\u1EF1 bi\u1EBFn m\u1EA5t ngay!",
        rageDescription: "Ch\u1EC9 c\xF3 khi b\u1EADt N\u1ED9: Tri\u1EC7u h\u1ED3i M\xE3n T\u01B0\u1EE3ng kh\u1ED5ng l\u1ED3 r\u01A1i t\u1EEB tr\xEAn tr\u1EDDi \u0111\xE8 b\u1EB9p \u0111\u1ED1i ph\u01B0\u01A1ng, ph\xE1 h\u1EE7y platform v\xE0 g\xE2y Cho\xE1ng 2 gi\xE2y.",
        color: "#94A3B8"
      },
      {
        id: "megumi_toad",
        slot: 1,
        name: "H\xE0m M\xF4 (C\xF3c)",
        rageName: "\u0110\u1EA1i X\xE0",
        cooldown: 6,
        damage: 58,
        element: "shadow",
        description: "Tri\u1EC7u h\u1ED3i C\xF3c B\xF3ng ph\xF3ng v\u1EC1 ph\xEDa tr\u01B0\u1EDBc, k\xE9o \u0111\u1ED1i ph\u01B0\u01A1ng \xE1p s\xE1t v\u1EC1 ch\u1ED7 Megumi r\u1ED3i c\xF3c bi\u1EBFn m\u1EA5t!",
        rageDescription: "Ch\u1EC9 c\xF3 khi b\u1EADt N\u1ED9: Tri\u1EC7u h\u1ED3i \u0110\u1EA1i X\xE0 lao t\u1EDBi ngo\u1EA1m ch\u1EB7t \u0111\u1ED1i ph\u01B0\u01A1ng r\u1ED3i qu\u0103ng n\xE9m \u0111i ch\u1ED7 kh\xE1c.",
        color: "#22C55E"
      },
      {
        id: "megumi_nue",
        slot: 2,
        name: "Nue (Chim \u0110i\u1EC7n)",
        rageName: "O\xE1n Ng\u01B0u",
        cooldown: 6.8,
        damage: 98,
        element: "electric",
        description: "Tri\u1EC7u h\u1ED3i Chim \u0110i\u1EC7n Nue lao \u0111u\u1ED5i th\u1EB3ng v\xE0o \u0111\u1ED1i ph\u01B0\u01A1ng g\xE2y Cho\xE1ng (Stun) r\u1ED3i chim bi\u1EBFn m\u1EA5t!",
        rageDescription: "Ch\u1EC9 c\xF3 khi b\u1EADt N\u1ED9: Tri\u1EC7u h\u1ED3i O\xE1n Ng\u01B0u h\xFAc th\u1EB3ng theo \u0111\u01B0\u1EDDng th\u1EB3ng \u2014 lao c\xE0ng xa s\xE1t th\u01B0\u01A1ng c\xE0ng m\u1EA1nh.",
        color: "#FACC15"
      }
    ]
  },
  {
    id: "xi_beo",
    name: "X\u1ECB B\xE9o",
    title: "Th\u1EF1c Th\u1EA7n B\u1EE5i \u0110\u1EDDi",
    archetype: "H\u1ED3i Ph\u1EE5c \xB7 Kh\u1ED1ng Ch\u1EBF D\u1ECB",
    category: "shop",
    price: 500,
    primaryColor: "#F59E0B",
    secondaryColor: "#78350F",
    accentColor: "#84CC16",
    isMetallic: false,
    stats: {
      hp: 1480,
      damage: 46,
      defense: 24,
      speed: 295,
      critRate: 0.14,
      jumpForce: 650,
      weight: 1.35
    },
    passiveName: "\u0102n V\u1EB7t H\u1ED3i S\u1EE9c",
    passiveDesc: "Thi tho\u1EA3ng t\u1EF1 l\u1EA5y \u0111\u1ED3 \u0103n v\u1EB7t ra \u0103n (m\u1ED7i 8.5 gi\xE2y), h\u1ED3i l\u1EA1i 10% M\xE1u t\u1ED1i \u0111a c\u1EE7a b\u1EA3n th\xE2n.",
    rageName: "\u0110\u1EA1i \u0110\u1EBF X\u1ECB B\xE9o",
    rageDesc: "Bi\u1EBFn \u0111\u1ED5i ho\xE0n to\xE0n 3 chi\xEAu th\u1EE9c: [C1 V\xF5 M\u1ED3m g\xE2y Cho\xE1ng] \xB7 [C2 D\u1ECBch chuy\u1EC3n 2 ph\xEDa 5 l\u1EA7n g\xE2y s\xE1t th\u01B0\u01A1ng t\u1EE9c th\xEC & \u0111\u1EA9y l\xF9i] \xB7 [C3 Ng\u1EE7 h\u1ED3i 30 HP/s trong 3s, kh\xF4ng th\u1EC3 \u0111\xE1nh khi ng\u1EE7].",
    skills: [
      {
        id: "xi_crush",
        slot: 0,
        name: "Nh\u1EA3y \u0110\xE8 B\u1EB9p",
        rageName: "V\xF5 M\u1ED3m",
        cooldown: 5.2,
        damage: 102,
        element: "physical",
        description: "Nh\u1EA3y v\u1ECDt t\u1EDBi tr\u01B0\u1EDBc r\u1ED3i \u0111\xE8 s\u1EADp xu\u1ED1ng, ph\xE1 h\u1EE7y Platform v\xE0 t\u1EA1o s\xF3ng xung k\xEDch n\u1EBFu tr\u01B0\u1EE3t.",
        rageDescription: "V\xF5 M\u1ED3m: H\xE9t s\xF3ng \xE2m c\u1EF1c g\u1EAFt ph\xEDa tr\u01B0\u1EDBc g\xE2y Cho\xE1ng (Stun) 1.6s v\xE0 h\u1EA5t l\xF9i \u0111\u1ED1i th\u1EE7.",
        color: "#F59E0B"
      },
      {
        id: "xi_fart",
        slot: 1,
        name: "X\u1EA3 R\u1EAFm Ng\u1ED9 \u0110\u1ED9c",
        rageName: "D\u1ECBch Chuy\u1EC3n 5 Nh\u1ECBp",
        cooldown: 6.2,
        damage: 82,
        element: "chaos",
        description: "T\u1EF1 \u0111\u1ED9ng xoay l\u01B0ng ng\u1EAFm chu\u1EA9n \u0111\u1ED1i th\u1EE7 v\xE0 x\u1EA3 r\u1EAFm ra \u0111\u1EB1ng sau g\xE2y s\xE1t th\u01B0\u01A1ng + Cho\xE1ng + Ng\u1ED9 \u0110\u1ED9c!",
        rageDescription: "D\u1ECBch Chuy\u1EC3n 5 Nh\u1ECBp: D\u1ECBch chuy\u1EC3n li\xEAn t\u1EE5c sang 2 ph\xEDa \u0111\u1ED1i th\u1EE7 5 l\u1EA7n g\xE2y s\xE1t th\u01B0\u01A1ng t\u1EE9c th\xEC v\xE0 \u0111\u1EA9y l\xF9i.",
        color: "#84CC16"
      },
      {
        id: "xi_food",
        slot: 2,
        name: "N\xE9m Th\u1EE9c \u0102n",
        rageName: "Ng\u1EE7 Say",
        cooldown: 4.5,
        damage: 84,
        element: "physical",
        description: "N\xE9m li\xEAn ti\u1EBFp c\xE1c m\xF3n \u0103n n\xF3ng h\u1ED5i v\u1EC1 ph\xEDa \u0111\u1ED1i th\u1EE7 g\xE2y s\xE1t th\u01B0\u01A1ng.",
        rageDescription: "Ng\u1EE7 Say: Ng\u1EE7 ngon l\xE0nh trong 3s, h\u1ED3i 30 HP/s (90 HP), trong l\xFAc ng\u1EE7 kh\xF4ng th\u1EC3 t\u1EA5n c\xF4ng hay di chuy\u1EC3n.",
        color: "#FB923C"
      }
    ]
  },
  {
    id: "goat",
    name: "Goat",
    title: "Chi\u1EBFn Th\u1EA7n S\u01A1n D\u01B0\u01A1ng",
    archetype: "Lao H\xFAc \xB7 B\u1EC1n B\u1EC9",
    category: "shop",
    price: 640,
    primaryColor: "#E2E8F0",
    secondaryColor: "#475569",
    accentColor: "#22C55E",
    isMetallic: false,
    stats: {
      hp: 1330,
      damage: 48,
      defense: 20,
      speed: 360,
      critRate: 0.19,
      jumpForce: 720,
      weight: 1.02
    },
    passiveName: "B\u1EA3n N\u0103ng S\u01A1n D\u01B0\u01A1ng",
    passiveDesc: "Khi m\xE1u t\u1EE5t 30% (HP <= 70%), Goat t\u0103ng +10% S\xE1t th\u01B0\u01A1ng v\xE0 +10% T\u1ED1c ch\u1EA1y.",
    rageName: "S\u01A1n D\u01B0\u01A1ng Th\u1EE9c T\u1EC9nh",
    rageDesc: "\u0110\xE0n d\xEA con \u0111\xF4ng v\xE0 nhanh h\u01A1n, g\u1EB7m c\u1ECF h\u1ED3i l\u01B0\u1EE3ng m\xE1u c\u1EF1c l\u1EDBn v\xE0 c\xFA H\xFAc \u0111\u1EA9y l\xF9i xa h\u01A1n n\u1EEFa.",
    skills: [
      {
        id: "goat_kids",
        slot: 0,
        name: "\u0110\xE0n D\xEA Con",
        cooldown: 5,
        damage: 94,
        element: "physical",
        description: "T\u1EA1o ra \u0111\xE0n d\xEA con lao t\u1EDBi h\xFAc li\xEAn ho\xE0n v\u1EC1 ph\xEDa \u0111\u1ED1i th\u1EE7.",
        rageDescription: "Tri\u1EC7u h\u1ED3i b\u1EA7y d\xEA con h\xF9ng h\u1EADu h\u01A1n lao x\u1ED1i x\u1EA3 xuy\xEAn chi\u1EBFn tr\u01B0\u1EDDng.",
        color: "#94A3B8"
      },
      {
        id: "goat_graze",
        slot: 1,
        name: "G\u1EB7m C\u1ECF H\u1ED3i M\xE1u",
        cooldown: 7.2,
        damage: 0,
        element: "holy",
        description: "G\u1EB7m b\u1EE5i c\u1ECF t\u1EA1o ra t\u1EEB B\xF2 Chi\u1EBFn Binh \u0111\u1EC3 h\u1ED3i l\u01B0\u1EE3ng l\u1EDBn HP (+160 HP). N\u1EBFu kh\xF4ng c\xF3 b\xE3i c\u1ECF c\u1EE7a B\xF2 v\u1EABn nhai c\u1ECF d\u1EA1i h\u1ED3i +55 HP.",
        rageDescription: "G\u1EB7m c\u1ECF h\u1ED3i t\u1EDBi +240 HP t\u1EEB b\xE3i c\u1ECF c\u1EE7a B\xF2 Chi\u1EBFn Binh (+95 HP t\u1EEB c\u1ECF d\u1EA1i).",
        color: "#22C55E"
      },
      {
        id: "goat_ram",
        slot: 2,
        name: "S\u01A1n D\u01B0\u01A1ng H\xFAc",
        cooldown: 6,
        damage: 118,
        element: "physical",
        description: "Lao t\u1ED1c \u0111\u1ED9 cao t\u1EDBi tr\u01B0\u1EDBc h\xFAc c\u1EF1c m\u1EA1nh, \u0111\u1EA9y l\xF9i v\xE0 l\xE0m Cho\xE1ng (Stun) \u0111\u1ED1i th\u1EE7 c\u1EF1c xa!",
        rageDescription: "Lao h\xFAc b\xF9ng n\u1ED5 \u0111\u1EA9y bay \u0111\u1ED1i th\u1EE7 xuy\xEAn b\u1EA3n \u0111\u1ED3 k\xE8m Cho\xE1ng 2.4 gi\xE2y.",
        color: "#F8FAFC"
      }
    ]
  },
  {
    id: "banana_guy",
    name: "Banana Guy",
    title: "Chi\u1EBFn Th\u1EA7n V\u1ECF Chu\u1ED1i",
    archetype: "Linh Ho\u1EA1t \xB7 Bi\u1EBFn H\xECnh Chu\u1ED1i",
    category: "shop",
    price: 580,
    primaryColor: "#FACC15",
    secondaryColor: "#FEF08A",
    accentColor: "#4ADE80",
    isMetallic: false,
    stats: {
      hp: 1420,
      damage: 46,
      defense: 15,
      speed: 330,
      critRate: 0.16,
      jumpForce: 695,
      weight: 0.98
    },
    passiveName: "V\u1ECF Chu\u1ED1i G\xE2y H\u1ECDa",
    passiveDesc: "M\u1ED7i 10 gi\xE2y t\u1EF1 \u0111\u1ED9ng \u0111\u1EB7t 1 v\u1ECF chu\u1ED1i d\u01B0\u1EDBi ch\xE2n; k\u1EBB \u0111\u1ECBch d\u1EABm v\xE0o s\u1EBD tr\u01B0\u1EE3t ng\xE3 v\xE0 b\u1ECB Cho\xE1ng.",
    rageName: "N\u1EA3i Chu\u1ED1i T\u1ED1i Th\u01B0\u1EE3ng",
    rageDesc: "C\u01B0\u1EDDng h\xF3a to\xE0n b\u1ED9 3 chi\xEAu th\u1EE9c: H\xF3a 1 N\u1EA3i Chu\u1ED1i \u0111\u1EBFn h\u1EBFt N\u1ED9 (kh\xF3a C1), b\u1EAFn 8 qu\u1EA3 chu\u1ED1i ho\u1EB7c Laser S\u1EEFa Chu\u1ED1i L\u1EAFc, v\xE0 b\u1EADt Gi\xE1p V\u1ECF Chu\u1ED1i ph\u1EA3n cho\xE1ng + \u0111\u1EA9y l\xF9i k\u1EBB t\u1EA5n c\xF4ng!",
    skills: [
      {
        id: "banana_shot",
        slot: 0,
        name: "B\u1EAFn Chu\u1ED1i",
        rageName: "Bi\u1EBFn 1 N\u1EA3i Chu\u1ED1i",
        cooldown: 5,
        damage: 74,
        element: "physical",
        description: "C\xFAi \u0111\u1EA7u b\u1EAFn qu\u1EA3 chu\u1ED1i bay t\u1EDBi! Sau khi b\u1EAFn th\xE2n ch\u1EC9 c\xF2n v\u1ECF tr\u1ED1ng r\u1ED7ng cho \u0111\u1EBFn khi Chi\xEAu 1 h\u1ED3i xong m\u1EDBi m\u1ECDc l\u1EA1i ru\u1ED9t chu\u1ED1i.",
        rageDescription: "Bi\u1EBFn th\xE0nh 1 N\u1EA3i Chu\u1ED1i g\u1ED3m 8 qu\u1EA3 (duy tr\xEC \u0111\u1EBFn khi h\u1EBFt N\u1ED9). Chi\xEAu 1 b\u1ECB kh\xF3a cho \u0111\u1EBFn khi h\u1EBFt N\u1ED9.",
        color: "#FACC15"
      },
      {
        id: "banana_roll",
        slot: 1,
        name: "Qu\u1EA3 C\u1EA7u Chu\u1ED1i L\u0103n",
        rageName: "X\u1EA3 Chu\u1ED1i / Laser S\u1EEFa Chu\u1ED1i",
        cooldown: 6.5,
        damage: 96,
        element: "physical",
        description: "Bi\u1EBFn th\xE0nh qu\u1EA3 c\u1EA7u to\xE0n chu\u1ED1i l\u0103n t\u1EDBi, ph\xE1t n\u1ED5 b\u1EAFn tung t\xF3e chu\u1ED1i khi tr\xFAng. N\u1EBFu l\u0103n tr\u01B0\u1EE3t \u0111\xE2m \u0111\u1EBFn cu\u1ED1i map s\u1EBD t\u1EF1 m\u1EA5t 100 HP!",
        rageDescription: "N\u1EBFu \u0111\xE3 h\xF3a 1 N\u1EA3i Chu\u1ED1i: b\u1EAFn to\xE0n b\u1ED9 8 qu\u1EA3 chu\u1ED1i (ph\u1EA3i h\u1ED3i C2 m\u1EDBi d\xF9ng ti\u1EBFp). N\u1EBFu ch\u01B0a h\xF3a n\u1EA3i: b\u1EAFn Laser S\u1EEFa Chu\u1ED1i L\u1EAFc c\u1EF1c m\u1EA1nh!",
        color: "#EAB308"
      },
      {
        id: "banana_green",
        slot: 2,
        name: "H\xF3a Chu\u1ED1i Xanh",
        rageName: "Gi\xE1p V\u1ECF Chu\u1ED1i",
        cooldown: 9,
        damage: 0,
        element: "holy",
        description: "H\xF3a th\xE0nh chu\u1ED1i xanh nguy\xEAn v\u1ECF trong 4 gi\xE2y: kh\xF3a 2 chi\xEAu c\xF2n l\u1EA1i nh\u01B0ng gi\u1EA3m 70% s\xE1t th\u01B0\u01A1ng nh\u1EADn v\xE0o.",
        rageDescription: "Kho\xE1c Gi\xE1p V\u1ECF Chu\u1ED1i trong 4.5 gi\xE2y: m\u1ECDi k\u1EBB \u0111\u1ECBch t\u1EA5n c\xF4ng tr\xFAng s\u1EBD b\u1ECB Cho\xE1ng ng\u01B0\u1EE3c l\u1EA1i v\xE0 \u0111\u1EA9y l\xF9i ra xa!",
        color: "#4ADE80"
      }
    ]
  },
  {
    id: "binh_tubi",
    name: "B\xECnh Tubi",
    title: "K\u1EBB Th\xEDch Nghi Laser \u0110\u1ECF",
    archetype: "Kh\xF4ng Chi\u1EBFn \xB7 Ph\u1EA3n Chi\xEAu \xB7 Laser",
    category: "shop",
    price: 620,
    primaryColor: "#EF4444",
    secondaryColor: "#1E293B",
    accentColor: "#38BDF8",
    isMetallic: false,
    stats: {
      hp: 1100,
      damage: 47,
      defense: 17,
      speed: 350,
      critRate: 0.17,
      jumpForce: 850,
      weight: 0.96
    },
    passiveName: "B\u1EADt Nh\u1EA3y Si\xEAu Cao \xB7 Ph\xE2n T\xEDch (36)",
    passiveDesc: "S\u1EDF h\u1EEFu \u0111\u1ED9 b\u1EADt nh\u1EA3y cao nh\u1EA5t \u0111\u1EA5u tr\u01B0\u1EDDng. M\u1ED7i l\u1EA7n nh\u1EADn s\xE1t th\u01B0\u01A1ng s\u1EBD ph\xE2n t\xEDch n\u0103ng l\u1EF1c \u0111\u1ED1i ph\u01B0\u01A1ng \u2014 sau 36 l\u1EA7n nh\u1EADn damage th\xEDch nghi s\u1EBD ph\xE2n t\xEDch th\xE0nh c\xF4ng v\xE0 kh\xF3a ph\u1EA3n ng\u01B0\u1EE3c duy nh\u1EA5t 1 lo\u1EA1i chi\xEAu th\u1EE9c \u0111\u1EA7u ti\xEAn \u0111\xE1nh tr\xFAng m\xECnh!",
    rageName: "H\u1EE7y Di\u1EC7t To\xE0n Di\u1EC7n",
    rageDesc: "C\u01B0\u1EDDng h\xF3a to\xE0n b\u1ED9 3 chi\xEAu th\u1EE9c: [C1 B\u1EAFn Laser \u0110\u1ECF 2 B\xEAn Ngang] \xB7 [C2 T\u1EF1 Ph\xE1t N\u1ED5 Ph\u1EA1m Vi R\u1ED9ng c\u1EF1c m\u1EA1nh, m\u1EA5t 40% m\xE1u base] \xB7 [C3 G\xE2y hi\u1EC7u \u1EE9ng Ng\u1EE7 KH\xD4NG h\u1ED3i m\xE1u l\xEAn \u0111\u1ED1i th\u1EE7].",
    skills: [
      {
        id: "binh_leap_wave",
        slot: 0,
        name: "Nh\u1EA3y Xung K\xEDch",
        rageName: "Song Xung Laser",
        cooldown: 5.5,
        damage: 92,
        element: "physical",
        description: "Nh\u1EA3y v\u1ECDt l\xEAn c\u1EF1c cao, \u0111\u1ED3ng th\u1EDDi ph\xF3ng ra s\xF3ng xung k\xEDch ch\u1EA1y d\u01B0\u1EDBi m\u1EB7t \u0111\u1EA5t xuy\xEAn to\xE0n b\u1ED9 b\u1EA3n \u0111\u1ED3! C\xF3 th\u1EC3 n\u1ED1i ti\u1EBFp ngay b\u1EB1ng Chi\xEAu 2 tr\xEAn kh\xF4ng.",
        rageDescription: "B\u1EAFn tia Laser \u0110\u1ECF \u0111\u1ED3ng th\u1EDDi sang C\u1EA2 2 B\xCAN theo chi\u1EC1u ngang xuy\xEAn h\u1EBFt b\u1EA3n \u0111\u1ED3.",
        color: "#EF4444"
      },
      {
        id: "binh_red_laser",
        slot: 1,
        name: "Tia Laser \u0110\u1ECF",
        rageName: "T\u1EF1 H\u1EE7y Di\u1EC7t",
        cooldown: 6.2,
        damage: 112,
        element: "chaos",
        description: "B\u1EAFn tia Laser \u0110\u1ECF theo \u0111\u01B0\u1EDDng th\u1EB3ng t\u1EDBi cu\u1ED1i b\u1EA3n \u0111\u1ED3. N\u1EBFu d\xF9ng tr\xEAn kh\xF4ng ngay sau Chi\xEAu 1 s\u1EBD t\u1EF1 \u0111\u1ED9ng ng\u1EAFm b\u1EAFn Laser \u0110\u1ECF th\u1EB3ng xu\u1ED1ng \u0111\u1EA7u \u0111\u1ED1i th\u1EE7!",
        rageDescription: "Ph\xE1t n\u1ED5 ch\xEDnh b\u1EA3n th\xE2n \u1EDF t\u1EA7m r\u1ED9ng bao qu\xE1t g\xE2y s\xE1t th\u01B0\u01A1ng c\u1EF1c l\u1EDBn, nh\u01B0ng \u0111\u1ED5i l\u1EA1i t\u1EF1 m\u1EA5t 40% m\xE1u d\u1EF1a tr\xEAn m\xE1u base.",
        color: "#DC2626"
      },
      {
        id: "binh_ambush_stun",
        slot: 2,
        name: "\u1EA8n Th\xE2n K\xEDch Cho\xE1ng",
        rageName: "\xC1m Nh\xE3n Ng\u1EE7 Say",
        cooldown: 7.4,
        damage: 98,
        element: "shadow",
        description: "T\xE0ng h\xECnh ch\u1EDBp nho\xE1ng, xu\u1EA5t hi\u1EC7n ngay sau l\u01B0ng \u0111\u1ED1i ph\u01B0\u01A1ng r\u1ED3i tung \u0111\xF2n \u0111\u1EA9y l\xF9i c\u1EF1c m\u1EA1nh v\xE0 g\xE2y Cho\xE1ng.",
        rageDescription: "Tung s\xF3ng th\xF4i mi\xEAn khi\u1EBFn \u0111\u1ED1i ph\u01B0\u01A1ng d\xEDnh hi\u1EC7u \u1EE9ng Ng\u1EE7 trong 3.2 gi\xE2y nh\u01B0ng KH\xD4NG \u0111\u01B0\u1EE3c h\u1ED3i m\xE1u.",
        color: "#A855F7"
      }
    ]
  },
  {
    id: "chou",
    name: "Chou",
    title: "Nguy\u1EC7t Qu\u1EF7 Th\u01B0\u1EE3ng Huy\u1EC1n",
    archetype: "Nguy\u1EC7t Tr\u1EA3m \xB7 Bi\u1EBFn H\xECnh Qu\xE1i V\u1EADt",
    category: "shop",
    price: 780,
    primaryColor: "#F8FAFC",
    secondaryColor: "#3B0764",
    accentColor: "#C084FC",
    isMetallic: true,
    stats: {
      hp: 1520,
      damage: 50,
      defense: 23,
      speed: 395,
      critRate: 0.24,
      jumpForce: 720,
      weight: 1
    },
    passiveName: "Nguy\u1EC7t \u1EA2nh Tr\u01B0\u1EDDng Ki\u1EBFm",
    passiveDesc: "Thanh ki\u1EBFm d\xE0i gi\xFAp t\u1EA7m \u0111\xE1nh th\u01B0\u1EDDng v\u01B0\u01A1n xa h\u01A1n. Khi k\xEDch ho\u1EA1t N\u1ED9, Chou bi\u1EBFn th\xE0nh Qu\xE1i V\u1EADt v\u1EDBi thanh ki\u1EBFm d\xE0i v\u01B0\u1EE3t tr\u1ED9i!",
    rageName: "Qu\xE1i V\u1EADt Nguy\u1EC7t Qu\u1EF7",
    rageDesc: "Bi\u1EBFn th\xE0nh d\u1EA1ng Qu\xE1i V\u1EADt m\u1ECDc s\u1EEBng 6 m\u1EAFt v\xE0 thanh ki\u1EBFm d\xE0i g\u1EA5p r\u01B0\u1EE1i! T\u0103ng t\u1EA7m ch\xE9m c\u1EADn chi\u1EBFn c\xF9ng k\xEDch th\u01B0\u1EDBc & uy l\u1EF1c to\xE0n b\u1ED9 Nguy\u1EC7t Tr\u1EA3m.",
    skills: [
      {
        id: "chou_moon_slash",
        slot: 0,
        name: "Nguy\u1EC7t Tr\u1EA3m",
        cooldown: 4.5,
        damage: 88,
        element: "physical",
        description: "Ph\xF3ng ra 3 nh\xE1t tr\u1EA3m m\xE0u tr\u1EAFng k\xE8m c\xE1c v\xF2ng m\u1EB7t tr\u0103ng mini xoay quanh bay c\xF9ng m\u1ED7i nh\xE1t tr\u1EA3m.",
        rageDescription: "Thanh ki\u1EBFm Qu\xE1i V\u1EADt ph\xF3ng 3 \u0111\u1EA1i nguy\u1EC7t tr\u1EA3m PH\xC1 BLOCK k\xE8m m\u01B0a v\xF2ng m\u1EB7t tr\u0103ng mini d\xE0y \u0111\u1EB7c.",
        color: "#F8FAFC"
      },
      {
        id: "chou_infinite_moons",
        slot: 1,
        name: "Th\u01B0\u1EDDng D\u1EA1 C\xF4 Nguy\u1EC7t V\xF4 Gian",
        cooldown: 7.4,
        damage: 118,
        element: "chaos",
        description: "T\u1EA1o ra 16 nh\xE1t tr\u1EA3m b\u1EAFn t\u1ECFa ra 8 ph\xEDa k\xE8m 32 nh\xE1t tr\u0103ng khuy\u1EBFt mini bay c\xF9ng kh\xF4ng quy t\u1EAFc!",
        rageDescription: "Qu\xE1i V\u1EADt ph\xF3ng b\xE3o 16 \u0111\u1EA1i tr\u1EA3m 8 h\u01B0\u1EDBng + 32 tr\u0103ng khuy\u1EBFt mini xuy\xEAn th\u1EA5u v\xE0 g\xE2y Cho\xE1ng nh\u1EB9.",
        color: "#C084FC"
      },
      {
        id: "chou_ten_thousand_moons",
        slot: 2,
        name: "V\u1EA1n Nguy\u1EC7t Tr\u1EA3m",
        cooldown: 8.8,
        damage: 126,
        element: "chaos",
        description: "Vung thanh ki\u1EBFm t\u1EA1o c\u01A1n b\xE3o V\u1EA1n Nguy\u1EC7t Tr\u1EA3m qu\xE9t d\u1ECDc tr\u01B0\u1EDBc m\u1EB7t, h\u1EA5t tung v\xE0 ch\xE9m li\xEAn ho\xE0n \u0111\u1ED1i th\u1EE7.",
        rageDescription: "Thanh ki\u1EBFm kh\u1ED5ng l\u1ED3 c\xE0n qu\xE9t to\xE0n m\xE0n h\xECnh tr\u01B0\u1EDBc m\u1EB7t b\u1EB1ng V\u1EA1n Nguy\u1EC7t Tr\u1EA3m PH\xC1 BLOCK & Ch\xED m\u1EA1ng!",
        color: "#E879F9"
      }
    ]
  },
  {
    id: "goku",
    name: "Son Goku",
    title: "Chi\u1EBFn Binh Saiyan",
    archetype: "T\u1ED1c Bi\u1EBFn \xB7 Kh\u1EC9 \u0110\u1ED9t Kh\u1ED5ng L\u1ED3",
    category: "shop",
    price: 780,
    primaryColor: "#F97316",
    secondaryColor: "#1D4ED8",
    accentColor: "#38BDF8",
    isMetallic: false,
    stats: {
      hp: 1580,
      damage: 50,
      defense: 22,
      speed: 390,
      critRate: 0.22,
      jumpForce: 730,
      weight: 1
    },
    passiveName: "\xDD Ch\xED Saiyan",
    passiveDesc: "M\xE1u c\xE0ng th\u1EA5p s\xE1t th\u01B0\u01A1ng c\xE0ng to (t\u0103ng t\u1ED1i \u0111a +65% s\xE1t th\u01B0\u01A1ng khi g\u1EA7n c\u1EA1n m\xE1u).",
    rageName: "H\xF3a Kh\u1EC9 \u0110\u1ED9t Kh\u1ED5ng L\u1ED3",
    rageDesc: "Bi\u1EBFn th\xE0nh Kh\u1EC9 \u0110\u1ED9t to g\u1EA5p 3 l\u1EA7n nh\xE2n v\u1EADt th\u01B0\u1EDDng v\u1EDBi t\u1EA7m \u0111\xE1nh kh\u1ED5ng l\u1ED3 v\xE0 b\u1ED9 chi\xEAu n\xE9m Platform h\u1EE7y di\u1EC7t!",
    skills: [
      {
        id: "goku_back_punch",
        slot: 0,
        name: "T\u1ED1c Bi\u1EBFn \u0110\u1EA5m L\xE9n",
        cooldown: 4.5,
        damage: 94,
        element: "physical",
        description: "T\u1ED1c bi\u1EBFn t\u1EE9c th\xEC ra \u0111\u1EB1ng sau l\u01B0ng \u0111\u1ED1i th\u1EE7 v\xE0 tung c\xFA \u0111\u1EA5m uy l\u1EF1c PH\xC1 BLOCK.",
        rageDescription: "Kh\u1EC9 \u0110\u1ED9t Kh\u1ED5ng L\u1ED3 nh\u1EA3y v\u1ECDt l\xEAn tr\u1EDDi cao r\u1ED3i gi\xE1ng c\xFA \u0111\u1EADp rung chuy\u1EC3n m\u1EB7t \u0111\u1EA5t PH\xC1 BLOCK & Cho\xE1ng.",
        color: "#FB923C"
      },
      {
        id: "goku_kamehameha",
        slot: 1,
        name: "Kamehameha",
        cooldown: 6.4,
        damage: 118,
        element: "electric",
        description: "T\u1EE5 kh\xED b\u1EAFn ch\u01B0\u1EDFng n\u0103ng l\u01B0\u1EE3ng Kamehameha xanh r\u1EF1c \u0111\u1EA9y l\xF9i v\xE0 g\xE2y Cho\xE1ng (Stun) \u0111\u1ED1i th\u1EE7.",
        rageDescription: "Kh\u1EC9 \u0110\u1ED9t nh\u1ED5 b\u1EE9ng 1 Platform g\u1EA7n nh\u1EA5t v\xE0 n\xE9m th\u1EB3ng v\xE0o \u0111\u1ED1i th\u1EE7 g\xE2y n\u1ED5 l\u1EDBn PH\xC1 BLOCK & Cho\xE1ng!",
        color: "#38BDF8"
      },
      {
        id: "goku_triple_combo",
        slot: 2,
        name: "Li\xEAn Ho\xE0n T\u1ED1c Bi\u1EBFn",
        cooldown: 8.5,
        damage: 138,
        element: "physical",
        description: "T\u1ED1c bi\u1EBFn ra tr\u01B0\u1EDBc \u0111\u1EA5m \u2192 ra sau \u0111\u1EA5m h\u1EA5t l\xEAn tr\u1EDDi \u2192 l\xEAn tr\u1EDDi \u0111\u1EADp xu\u1ED1ng \u0111\u1EA5t, g\xE2y Cho\xE1ng xuy\xEAn su\u1ED1t to\xE0n b\u1ED9 combo!",
        rageDescription: "Kh\u1EC9 \u0110\u1ED9t g\u1EA7m vang lao th\u1EB3ng t\u1EDBi v\u1EDBi t\u1ED1c \u0111\u1ED9 kinh ho\xE0ng r\u1ED3i gi\xE1ng \u0111\xF2n \u0111\u1EADp n\xE1t m\u1EB7t \u0111\u1EA5t PH\xC1 BLOCK & Cho\xE1ng.",
        color: "#FACC15"
      }
    ]
  }
];

// src/game/missions.ts
var CHAR_MASTERY_DEFS = [
  { id: "doraemon", name: "Doraemon", title: "B\u1EA3o B\u1ED1i Th\u1EBF K\u1EF7 22" },
  { id: "baoc", name: "B\xE3o C", title: "N\u1EAFm \u0110\u1EA5m R\u1EF1c Ch\xE1y" },
  { id: "ninja", name: "Ninja", title: "\u1EA2nh S\xE1t Nh\u1EABn Gi\u1EA3" },
  { id: "bo_chien_binh", name: "B\xF2 Chi\u1EBFn Binh", title: "C\u01A1n Th\u1ECBnh N\u1ED9 \u0110\u1ED3ng C\u1ECF" },
  { id: "mahoraga", name: "Mahoraga", title: "B\xE1nh Xe Th\xEDch Nghi" },
  { id: "pyra", name: "Pyra", title: "Ng\u1ECDn L\u1EEDa Ph\u01B0\u1EE3ng Ho\xE0ng" },
  { id: "glacius", name: "Uraume", title: "Tinh T\xFA B\u0103ng Ng\u01B0ng \xB7 JJK" },
  { id: "volt", name: "Kashimo", title: "Th\u1EA7n S\u1EA5m Th\u1EDDi Chi\u1EBFn \xB7 JJK" },
  { id: "seraphina", name: "Hana", title: "Thi\xEAn S\u1EE9 \xB7 N\u1EA5c Thang Jacob" },
  { id: "graviton", name: "Graviton", title: "Ch\xFAa T\u1EC3 Tr\u1ECDng L\u1EF1c" },
  { id: "boomer", name: "Kim Jong Un", title: "L\xE3nh T\u1EE5 H\u1EA1t Nh\xE2n" },
  { id: "chronos", name: "Dr. Strange", title: "Ph\xF9 Th\u1EE7y T\u1ED1i Th\u01B0\u1EE3ng" },
  { id: "kensei", name: "Tanjiro", title: "Ki\u1EBFm S\u0129 H\u01A1i Th\u1EDF" },
  { id: "chef_bun_bo", name: "\u0110\u1EA7u B\u1EBFp B\xFAn B\xF2", title: "Ch\u1EA3o L\u1EEDa C\u1ED1 \u0110\xF4" },
  { id: "steve", name: "Steve", title: "Th\u1EE3 M\u1ECF Kim C\u01B0\u01A1ng" },
  { id: "gojo", name: "Gojo", title: "Ch\xFA Thu\u1EADt S\u01B0 V\xF4 H\u1EA1 H\u1EA1n" },
  { id: "sukuna", name: "Sukuna", title: "Nguy\u1EC1n V\u01B0\u01A1ng T\xE1i L\xE2m" },
  { id: "megumi", name: "Megumi", title: "Th\u1EADp Ch\u1EE7ng \u1EA2nh Ph\xE1p" },
  { id: "xi_beo", name: "X\u1ECB B\xE9o", title: "\u0110\u1EA1i Ca \u0102n V\u1EB7t" },
  { id: "goat", name: "Goat", title: "Chi\u1EBFn D\xEA \u0110\u1EC9nh N\xFAi" },
  { id: "banana_guy", name: "Banana Guy", title: "Chi\u1EBFn Th\u1EA7n V\u1ECF Chu\u1ED1i" },
  { id: "binh_tubi", name: "B\xECnh Tubi", title: "K\u1EBB Th\xEDch Nghi C\xF4ng Ngh\u1EC7" },
  { id: "chou", name: "Chou", title: "Nguy\u1EC7t Qu\u1EF7 Th\u01B0\u1EE3ng Huy\u1EC1n" },
  { id: "goku", name: "Son Goku", title: "Chi\u1EBFn Binh Saiyan" }
];
var MAP_MISSION_DEFS = [
  { id: "city", name: "Th\xE0nh Ph\u1ED1 \xC1nh S\xE1ng" },
  { id: "colosseum", name: "\u0110\u1EA5u Tr\u01B0\u1EDDng La M\xE3" },
  { id: "forest", name: "R\u1EEBng Ma Thu\u1EADt" },
  { id: "factory", name: "Nh\xE0 M\xE1y Th\xE9p" },
  { id: "space", name: "Tr\u1EA1m V\u0169 Tr\u1EE5" },
  { id: "volcano", name: "N\xFAi L\u1EEDa \u0110\u1ECBa Ng\u1EE5c" },
  { id: "snowpeak", name: "\u0110\u1EC9nh Tuy\u1EBFt V\u0129nh C\u1EEDu" },
  { id: "sky_sanctum", name: "Thi\xEAn \u0110\xE0n M\xE2y Tr\u1EDDi" },
  { id: "cyber_express", name: "Tuy\u1EBFn T\xE0u Cao T\u1ED1c" },
  { id: "titan_foundry", name: "L\xF2 R\xE8n B\u0103ng Chuy\u1EC1n" }
];
var WEATHER_MISSION_DEFS = [
  { id: "sunny", name: "Tr\u1EDDi Quang N\u1EAFng R\xE1o" },
  { id: "rain", name: "M\u01B0a R\xE0o N\u1EB7ng H\u1EA1t" },
  { id: "thunderstorm", name: "B\xE3o S\u1EA5m S\xE9t" },
  { id: "snow", name: "Tuy\u1EBFt R\u01A1i Nh\u1EB9" },
  { id: "blizzard", name: "B\xE3o Tuy\u1EBFt Cu\u1ED3ng N\u1ED9" },
  { id: "fog", name: "S\u01B0\u01A1ng M\xF9 D\xE0y \u0110\u1EB7c" },
  { id: "sandstorm", name: "B\xE3o C\xE1t Sa M\u1EA1c" },
  { id: "heatwave", name: "N\u1EAFng N\xF3ng Thi\xEAu \u0110\u1ED1t" }
];
var CORE_TEMPLATES = [
  {
    typeId: "matches_played",
    title: "Kh\u1EDFi \u0110\u1ED9ng Sa Tr\u01B0\u1EDDng",
    dailyTarget: 2,
    weeklyTarget: 20,
    dailyReward: 35,
    weeklyReward: 180,
    mode: "add",
    buildDescription: (t) => `Ho\xE0n th\xE0nh ${t} tr\u1EADn \u0111\u1EA5u v\u1EDBi Bot (\u0111\u1ED9 kh\xF3 Normal tr\u1EDF l\xEAn).`,
    evaluate: () => 1
  },
  {
    typeId: "matches_won",
    title: "Chi\u1EBFn Th\u1EAFng Vinh Quang",
    dailyTarget: 2,
    weeklyTarget: 15,
    dailyReward: 50,
    weeklyReward: 240,
    mode: "add",
    buildDescription: (t) => `Gi\xE0nh ${t} chi\u1EBFn th\u1EAFng tr\u01B0\u1EDBc Bot (\u0111\u1ED9 kh\xF3 Normal tr\u1EDF l\xEAn).`,
    evaluate: (_r, isWin) => isWin ? 1 : 0
  },
  {
    typeId: "kills_hunter",
    title: "Th\u1EE3 S\u0103n H\u1EA1 G\u1EE5c",
    dailyTarget: 5,
    weeklyTarget: 45,
    dailyReward: 40,
    weeklyReward: 220,
    mode: "add",
    buildDescription: (t) => `H\u1EA1 g\u1EE5c \u0111\u1ED1i th\u1EE7 ${t} l\u1EA7n tr\u01B0\u1EDBc Bot (Normal tr\u1EDF l\xEAn).`,
    evaluate: (r) => r.p1Stats.kills
  },
  {
    typeId: "crits_precision",
    title: "Nh\xE3n Quan S\u1EAFc B\xE9n",
    dailyTarget: 12,
    weeklyTarget: 95,
    dailyReward: 40,
    weeklyReward: 200,
    mode: "add",
    buildDescription: (t) => `G\xE2y ${t} \u0111\xF2n Ch\xED m\u1EA1ng (Critical) tr\u01B0\u1EDBc Bot (Normal tr\u1EDF l\xEAn).`,
    evaluate: (r) => r.p1Stats.critsLanded
  },
  {
    typeId: "skills_caster",
    title: "C\u01A1n M\u01B0a Chi\xEAu Th\u1EE9c",
    dailyTarget: 20,
    weeklyTarget: 160,
    dailyReward: 35,
    weeklyReward: 190,
    mode: "add",
    buildDescription: (t) => `Thi tri\u1EC3n ${t} l\u1EA7n k\u1EF9 n\u0103ng khi \u0111\u1EA5u v\u1EDBi Bot (Normal tr\u1EDF l\xEAn).`,
    evaluate: (r) => r.p1Stats.skillsUsed
  },
  {
    typeId: "damage_total",
    title: "C\u01A1n Th\u1ECBnh N\u1ED9 S\xE1t Th\u01B0\u01A1ng",
    dailyTarget: 6500,
    weeklyTarget: 85e3,
    dailyReward: 55,
    weeklyReward: 280,
    mode: "add",
    buildDescription: (t) => `G\xE2y t\u1ED5ng c\u1ED9ng ${t.toLocaleString()} s\xE1t th\u01B0\u01A1ng tr\u01B0\u1EDBc Bot (Normal+).`,
    evaluate: (r) => Math.round(r.p1Stats.damageDealt)
  },
  {
    typeId: "max_combo",
    title: "Li\xEAn Ho\xE0n K\xEDch Tuy\u1EC7t K\u1EF9",
    dailyTarget: 9,
    weeklyTarget: 18,
    dailyReward: 45,
    weeklyReward: 230,
    mode: "max",
    buildDescription: (t) => `\u0110\u1EA1t chu\u1ED7i Combo t\u1EEB ${t} hits tr\u1EDF l\xEAn trong 1 tr\u1EADn (Normal+).`,
    evaluate: (r) => r.p1Stats.maxCombo
  },
  {
    typeId: "hard_plus_wins",
    title: "V\u01B0\u1EE3t Ng\u01B0\u1EE1ng Kh\u1EAFc Nghi\u1EC7t",
    dailyTarget: 1,
    weeklyTarget: 10,
    dailyReward: 200,
    weeklyReward: 350,
    mode: "add",
    buildDescription: (t) => `\u0110\xE1nh b\u1EA1i Bot \u1EDF \u0111\u1ED9 kh\xF3 Hard ho\u1EB7c Expert ${t} l\u1EA7n.`,
    evaluate: (r, isWin) => isWin && (r.botDifficulty === "hard" || r.botDifficulty === "expert") ? 1 : 0
  },
  {
    typeId: "expert_wins",
    title: "\xC1c M\u1ED9ng C\u1EE7a AI",
    dailyTarget: 1,
    weeklyTarget: 6,
    dailyReward: 300,
    weeklyReward: 480,
    mode: "add",
    buildDescription: (t) => `\u0110\xE1nh b\u1EA1i Bot \u1EDF \u0111\u1ED9 kh\xF3 Expert ${t} l\u1EA7n.`,
    evaluate: (r, isWin) => isWin && r.botDifficulty === "expert" ? 1 : 0
  },
  {
    typeId: "fast_wins_45",
    title: "T\u1ED1c Chi\u1EBFn Ch\u1EDBp Nho\xE1ng",
    dailyTarget: 1,
    weeklyTarget: 5,
    dailyReward: 220,
    weeklyReward: 380,
    mode: "add",
    buildDescription: (t) => `Th\u1EAFng ${t} tr\u1EADn tr\u01B0\u1EDBc Bot (Normal+) trong v\xF2ng 45 gi\xE2y.`,
    evaluate: (r, isWin) => isWin && r.durationSeconds <= 45 ? 1 : 0
  },
  {
    typeId: "ultra_fast_wins_30",
    title: "S\xE1t Th\u1EE7 Si\xEAu Thanh",
    dailyTarget: 1,
    weeklyTarget: 4,
    dailyReward: 280,
    weeklyReward: 460,
    mode: "add",
    buildDescription: (t) => `K\u1EBFt li\u1EC5u v\xE0 th\u1EAFng ${t} tr\u1EADn tr\u01B0\u1EDBc Bot (Normal+) d\u01B0\u1EDBi 30 gi\xE2y.`,
    evaluate: (r, isWin) => isWin && r.durationSeconds <= 30 ? 1 : 0
  },
  {
    typeId: "rage_used",
    title: "B\xF9ng N\u1ED5 N\u1ED9 Kh\xED",
    dailyTarget: 2,
    weeklyTarget: 18,
    dailyReward: 35,
    weeklyReward: 190,
    mode: "add",
    buildDescription: (t) => `K\xEDch ho\u1EA1t Ch\u1EBF \u0111\u1ED9 N\u1ED9 (Rage Mode) ${t} l\u1EA7n.`,
    evaluate: (r) => r.p1Stats.rageUsed || 0
  },
  {
    typeId: "blocks_landed",
    title: "Khi\xEAn Th\xE9p V\u1EEFng Ch\xE3i",
    dailyTarget: 5,
    weeklyTarget: 35,
    dailyReward: 40,
    weeklyReward: 200,
    mode: "add",
    buildDescription: (t) => `\u0110\u1EE1 \u0111\xF2n th\xE0nh c\xF4ng (Block) ${t} l\u1EA7n tr\u01B0\u1EDBc Bot.`,
    evaluate: (r) => r.p1Stats.blocksLanded || 0
  },
  {
    typeId: "dashes_used",
    title: "\u1EA2nh B\u1ED9 Th\u1EA7n T\u1ED1c",
    dailyTarget: 14,
    weeklyTarget: 95,
    dailyReward: 30,
    weeklyReward: 160,
    mode: "add",
    buildDescription: (t) => `S\u1EED d\u1EE5ng L\u01B0\u1EDBt (Dash) ${t} l\u1EA7n trong giao chi\u1EBFn v\u1EDBi Bot.`,
    evaluate: (r) => r.p1Stats.dashesUsed || 0
  },
  {
    typeId: "platforms_broken",
    title: "Ki\u1EBFn Tr\xFAc S\u01B0 H\u1EE7y Di\u1EC7t",
    dailyTarget: 2,
    weeklyTarget: 16,
    dailyReward: 50,
    weeklyReward: 230,
    mode: "add",
    buildDescription: (t) => `Ph\xE1 v\u1EE1 ${t} Platform b\u1EB1ng k\u1EF9 n\u0103ng h\u1EE7y di\u1EC7t ho\u1EB7c m\xF4i tr\u01B0\u1EDDng.`,
    evaluate: (r) => r.p1Stats.platformsBroken || 0
  },
  {
    typeId: "flawless_wins",
    title: "Th\u1EAFng Tuy\u1EC7t \u0110\u1ED1i",
    dailyTarget: 1,
    weeklyTarget: 5,
    dailyReward: 240,
    weeklyReward: 400,
    mode: "add",
    buildDescription: (t) => `Gi\xE0nh ${t} chi\u1EBFn th\u1EAFng ho\xE0n h\u1EA3o (kh\xF4ng thua round n\xE0o) tr\u01B0\u1EDBc Bot.`,
    evaluate: (r, isWin) => isWin && r.flawlessWin ? 1 : 0
  },
  {
    typeId: "clutch_wins",
    title: "L\u1ED9i Ng\u01B0\u1EE3c D\xF2ng Kinh \u0110i\u1EC3n",
    dailyTarget: 1,
    weeklyTarget: 4,
    dailyReward: 260,
    weeklyReward: 440,
    mode: "add",
    buildDescription: (t) => `Th\u1EAFng ${t} tr\u1EADn khi HP t\u1EEBng t\u1EE5t xu\u1ED1ng d\u01B0\u1EDBi 15% (Normal+).`,
    evaluate: (r, isWin) => isWin && r.p1MinHpPct !== void 0 && r.p1MinHpPct <= 0.15 ? 1 : 0
  },
  {
    typeId: "no_acc_wins",
    title: "Th\u1EF1c L\u1EF1c Thu\u1EA7n Khi\u1EBFt",
    dailyTarget: 1,
    weeklyTarget: 6,
    dailyReward: 65,
    weeklyReward: 270,
    mode: "add",
    buildDescription: (t) => `Th\u1EAFng ${t} tr\u1EADn tr\u01B0\u1EDBc Bot (Normal+) m\xE0 kh\xF4ng trang b\u1ECB ph\u1EE5 ki\u1EC7n.`,
    evaluate: (r, isWin) => isWin && !r.hadAccessories ? 1 : 0
  },
  {
    typeId: "acc_equipped_wins",
    title: "Trang B\u1ECB T\u1ED1i T\xE2n",
    dailyTarget: 2,
    weeklyTarget: 10,
    dailyReward: 40,
    weeklyReward: 190,
    mode: "add",
    buildDescription: (t) => `Th\u1EAFng ${t} tr\u1EADn tr\u01B0\u1EDBc Bot (Normal+) khi \u0111ang trang b\u1ECB \xEDt nh\u1EA5t 1 ph\u1EE5 ki\u1EC7n.`,
    evaluate: (r, isWin) => isWin && r.hadAccessories ? 1 : 0
  },
  {
    typeId: "bo3_wins",
    title: "Chinh Ph\u1EE5c BO3",
    dailyTarget: 1,
    weeklyTarget: 6,
    dailyReward: 50,
    weeklyReward: 240,
    mode: "add",
    buildDescription: (t) => `Th\u1EAFng ${t} tr\u1EADn \u0111\u1EA5u c\xF3 th\u1EC3 th\u1EE9c t\u1EEB 3 Round tr\u1EDF l\xEAn (Normal+).`,
    evaluate: (r, isWin) => isWin && r.p1Rounds >= 2 ? 1 : 0
  },
  {
    typeId: "bo5_wins",
    title: "Tr\u01B0\u1EDDng Chinh BO5",
    dailyTarget: 1,
    weeklyTarget: 4,
    dailyReward: 240,
    weeklyReward: 420,
    mode: "add",
    buildDescription: (t) => `Th\u1EAFng ${t} tr\u1EADn \u0111\u1EA5u d\xE0i 5 Round (\u0111\u1EA1t 3 \u0111i\u1EC3m th\u1EAFng tr\u01B0\u1EDBc Bot Normal+).`,
    evaluate: (r, isWin) => isWin && r.p1Rounds >= 3 ? 1 : 0
  },
  {
    typeId: "no_rage_wins",
    title: "B\xECnh T\u0129nh Th\u01B0 Sinh",
    dailyTarget: 1,
    weeklyTarget: 5,
    dailyReward: 60,
    weeklyReward: 260,
    mode: "add",
    buildDescription: (t) => `Th\u1EAFng ${t} tr\u1EADn tr\u01B0\u1EDBc Bot (Normal+) m\xE0 kh\xF4ng c\u1EA7n b\u1EADt N\u1ED9.`,
    evaluate: (r, isWin) => isWin && (r.p1Stats.rageUsed || 0) === 0 ? 1 : 0
  },
  {
    typeId: "high_dmg_single_match",
    title: "\u0110\xF2n \u0110\xE1nh H\u1EE7y Di\u1EC7t",
    dailyTarget: 1,
    weeklyTarget: 6,
    dailyReward: 55,
    weeklyReward: 240,
    mode: "add",
    buildDescription: (t) => `G\xE2y t\u1EEB 1.800 s\xE1t th\u01B0\u01A1ng tr\u1EDF l\xEAn trong ${t} tr\u1EADn \u0111\u1EA5u kh\xE1c nhau.`,
    evaluate: (r) => r.p1Stats.damageDealt >= 1800 ? 1 : 0
  },
  {
    typeId: "crit_spree_match",
    title: "M\u01B0a Ch\xED M\u1EA1ng",
    dailyTarget: 1,
    weeklyTarget: 6,
    dailyReward: 50,
    weeklyReward: 230,
    mode: "add",
    buildDescription: (t) => `Tung t\u1EEB 10 \u0111\xF2n Ch\xED m\u1EA1ng tr\u1EDF l\xEAn trong m\u1ED9t tr\u1EADn \u0111\u1EA5u (${t} l\u1EA7n).`,
    evaluate: (r) => r.p1Stats.critsLanded >= 10 ? 1 : 0
  },
  {
    typeId: "tank_endurance",
    title: "Ngh\u1EC7 Thu\u1EADt Ph\xF2ng Th\u1EE7",
    dailyTarget: 1,
    weeklyTarget: 5,
    dailyReward: 45,
    weeklyReward: 210,
    mode: "add",
    buildDescription: (t) => `\u0110\u1EE1 \u0111\xF2n (Block) th\xE0nh c\xF4ng \xEDt nh\u1EA5t 4 l\u1EA7n trong m\u1ED9t tr\u1EADn (${t} tr\u1EADn).`,
    evaluate: (r) => (r.p1Stats.blocksLanded || 0) >= 4 ? 1 : 0
  },
  {
    typeId: "boss_slayer",
    title: "Th\u1EE3 S\u0103n H\u1EAFc \u0110\u1EBF",
    dailyTarget: 1,
    weeklyTarget: 4,
    dailyReward: 320,
    weeklyReward: 490,
    dailyTickets: 2,
    weeklyTickets: 4,
    mode: "add",
    buildDescription: (t) => `H\u1EA1 g\u1EE5c Boss H\u1EAFc \u0110\u1EBF H\u01B0 Kh\xF4ng (Normal tr\u1EDF l\xEAn ho\u1EB7c Co-op Raid) ${t} l\u1EA7n.`,
    evaluate: (r, isWin) => isWin && (r.mode === "boss" || r.onlineVariant === "raid_boss") ? 1 : 0
  },
  {
    typeId: "raid_coop_clear",
    title: "Chi\u1EBFn H\u1EEFu Raid Boss",
    dailyTarget: 1,
    weeklyTarget: 3,
    dailyReward: 340,
    weeklyReward: 500,
    dailyTickets: 2,
    weeklyTickets: 5,
    mode: "add",
    buildDescription: (t) => `Ho\xE0n th\xE0nh Co-op Raid Boss Online (2\u20134 ng\u01B0\u1EDDi) ${t} l\u1EA7n.`,
    evaluate: (r, isWin) => isWin && r.onlineVariant === "raid_boss" ? 1 : 0
  }
];
var MAP_TEMPLATES = MAP_MISSION_DEFS.flatMap((m, idx) => [
  {
    typeId: `map_win_${m.id}`,
    title: `Chinh Ph\u1EE5c ${m.name}`,
    dailyTarget: 1,
    weeklyTarget: 4,
    dailyReward: 48 + idx % 4 * 4,
    weeklyReward: 170 + idx % 5 * 15,
    mode: "add",
    buildDescription: (t) => `Gi\xE0nh ${t} chi\u1EBFn th\u1EAFng t\u1EA1i b\u1EA3n \u0111\u1ED3 ${m.name} (Normal+).`,
    evaluate: (r, isWin) => isWin && r.mapId === m.id ? 1 : 0
  },
  {
    typeId: `map_play_${m.id}`,
    title: `Th\xE1m Hi\u1EC3m ${m.name}`,
    dailyTarget: 1,
    weeklyTarget: 5,
    dailyReward: 30 + idx % 3 * 4,
    weeklyReward: 120 + idx % 4 * 12,
    mode: "add",
    buildDescription: (t) => `Ho\xE0n th\xE0nh ${t} tr\u1EADn \u0111\u1EA5u t\u1EA1i b\u1EA3n \u0111\u1ED3 ${m.name} (Normal+).`,
    evaluate: (r) => r.mapId === m.id ? 1 : 0
  }
]);
var WEATHER_TEMPLATES = WEATHER_MISSION_DEFS.flatMap((w, idx) => [
  {
    typeId: `weather_win_${w.id}`,
    title: `B\u1EADc Th\u1EA7y ${w.name}`,
    dailyTarget: 1,
    weeklyTarget: 4,
    dailyReward: 50 + idx % 4 * 4,
    weeklyReward: 180 + idx % 5 * 14,
    mode: "add",
    buildDescription: (t) => `Th\u1EAFng ${t} tr\u1EADn khi th\u1EDDi ti\u1EBFt l\xE0 ${w.name} (Normal+).`,
    evaluate: (r, isWin) => isWin && r.weather === w.id ? 1 : 0
  },
  {
    typeId: `weather_play_${w.id}`,
    title: `Th\xEDch Nghi ${w.name}`,
    dailyTarget: 1,
    weeklyTarget: 5,
    dailyReward: 28 + idx % 4 * 4,
    weeklyReward: 115 + idx % 5 * 12,
    mode: "add",
    buildDescription: (t) => `Thi \u0111\u1EA5u ${t} tr\u1EADn trong \u0111i\u1EC1u ki\u1EC7n ${w.name} (Normal+).`,
    evaluate: (r) => r.weather === w.id ? 1 : 0
  }
]);
var CHAR_MASTERY_TEMPLATES = CHAR_MASTERY_DEFS.map((c, idx) => ({
  typeId: `char_use_${c.id}`,
  title: `${c.title} (${c.name})`,
  dailyTarget: 1,
  weeklyTarget: 4,
  dailyReward: 42 + idx % 5 * 4,
  weeklyReward: 165 + idx % 6 * 12,
  mode: "add",
  buildDescription: (t) => `\u0110i\u1EC1u khi\u1EC3n ${c.name} chi\u1EBFn th\u1EAFng ${t} tr\u1EADn tr\u01B0\u1EDBc Bot (Normal+).`,
  evaluate: (r, isWin) => isWin && r.p1CharId === c.id ? 1 : 0
}));
var CHAR_SLAYER_TEMPLATES = CHAR_MASTERY_DEFS.map((c, idx) => ({
  typeId: `char_defeat_${c.id}`,
  title: `Kh\u1EAFc Tinh C\u1EE7a ${c.name}`,
  dailyTarget: 1,
  weeklyTarget: 3,
  dailyReward: 45 + idx % 5 * 5,
  weeklyReward: 160 + idx % 6 * 15,
  mode: "add",
  buildDescription: (t) => `\u0110\xE1nh b\u1EA1i Bot s\u1EED d\u1EE5ng ${c.name} ${t} l\u1EA7n (Normal+).`,
  evaluate: (r, isWin) => isWin && r.p2CharId === c.id ? 1 : 0
}));
var MISSION_TYPE_POOL = [
  ...CORE_TEMPLATES,
  ...MAP_TEMPLATES,
  ...WEATHER_TEMPLATES,
  ...CHAR_MASTERY_TEMPLATES,
  ...CHAR_SLAYER_TEMPLATES
];
function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var HARD_MISSION_TYPES = /* @__PURE__ */ new Set([
  "hard_plus_wins",
  "fast_wins_45",
  "flawless_wins",
  "bo5_wins",
  "clutch_wins",
  "ultra_fast_wins_30",
  "expert_wins",
  "boss_slayer",
  "raid_coop_clear"
]);
function clampReward(reward, frequency, typeId) {
  if (typeId && HARD_MISSION_TYPES.has(typeId)) {
    return Math.max(200, Math.min(500, Math.round(reward)));
  }
  if (frequency === "weekly") {
    return Math.max(100, Math.min(450, Math.round(reward)));
  }
  return Math.max(25, Math.min(120, Math.round(reward)));
}
function selectMissionsForPeriod(frequency, periodKey, count) {
  const rng = mulberry32(hashSeed(`${frequency}:${periodKey}`));
  const pool = [...MISSION_TYPE_POOL];
  const coreSlice = pool.slice(0, CORE_TEMPLATES.length);
  const restSlice = pool.slice(CORE_TEMPLATES.length);
  for (let i = coreSlice.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [coreSlice[i], coreSlice[j]] = [coreSlice[j], coreSlice[i]];
  }
  for (let i = restSlice.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [restSlice[i], restSlice[j]] = [restSlice[j], restSlice[i]];
  }
  const coreQuota = Math.max(1, Math.round(count * 0.4));
  const restQuota = Math.max(0, count - coreQuota);
  const mixed = [...coreSlice.slice(0, coreQuota), ...restSlice.slice(0, restQuota)];
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
  }
  const selected = mixed.slice(0, count);
  const prefix = frequency === "daily" ? "d" : "w";
  return selected.map((tpl) => {
    const target = frequency === "daily" ? tpl.dailyTarget : tpl.weeklyTarget;
    const reward = clampReward(
      frequency === "daily" ? tpl.dailyReward : tpl.weeklyReward,
      frequency,
      tpl.typeId
    );
    const ticketReward = frequency === "daily" ? tpl.dailyTickets ?? 1 : tpl.weeklyTickets ?? (reward >= 280 ? 3 : 2);
    return {
      id: `${prefix}_${tpl.typeId}`,
      frequency,
      title: tpl.title,
      description: tpl.buildDescription(target, frequency),
      metric: tpl.typeId,
      target,
      reward,
      ticketReward
    };
  });
}
var TEMPLATE_BY_TYPE = new Map(
  MISSION_TYPE_POOL.map((t) => [t.typeId, t])
);
function getDailyPeriodKey(date = /* @__PURE__ */ new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
function getWeeklyPeriodKey(date = /* @__PURE__ */ new Date()) {
  const temp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((temp.getTime() - yearStart.getTime()) / 864e5 + 1) / 7);
  return `${temp.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}
function getDailyMissions(periodKey = getDailyPeriodKey()) {
  return selectMissionsForPeriod("daily", periodKey, 4);
}
function getWeeklyMissions(periodKey = getWeeklyPeriodKey()) {
  return selectMissionsForPeriod("weekly", periodKey, 10);
}
var DAILY_MISSIONS = getDailyMissions();
var WEEKLY_MISSIONS = getWeeklyMissions();
var ALL_MISSIONS = [...DAILY_MISSIONS, ...WEEKLY_MISSIONS];
function createInitialMissionState(date = /* @__PURE__ */ new Date()) {
  return {
    dailyPeriodKey: getDailyPeriodKey(date),
    weeklyPeriodKey: getWeeklyPeriodKey(date),
    dailyProgress: {},
    dailyClaimed: [],
    weeklyProgress: {},
    weeklyClaimed: []
  };
}
function syncMissionPeriods(state, date = /* @__PURE__ */ new Date()) {
  const todayKey = getDailyPeriodKey(date);
  const weekKey = getWeeklyPeriodKey(date);
  const sameDay = state?.dailyPeriodKey === todayKey;
  const sameWeek = state?.weeklyPeriodKey === weekKey;
  return {
    dailyPeriodKey: todayKey,
    weeklyPeriodKey: weekKey,
    dailyProgress: sameDay && state?.dailyProgress ? { ...state.dailyProgress } : {},
    dailyClaimed: sameDay && Array.isArray(state?.dailyClaimed) ? [...state.dailyClaimed] : [],
    weeklyProgress: sameWeek && state?.weeklyProgress ? { ...state.weeklyProgress } : {},
    weeklyClaimed: sameWeek && Array.isArray(state?.weeklyClaimed) ? [...state.weeklyClaimed] : []
  };
}

// src/game/ranks.ts
var RANK_BALANCE = {
  INITIAL_POINTS: 100,
  ONLINE_WIN_POINTS: 28,
  ONLINE_LOSS_POINTS: -14,
  EXPERT_BOT_WIN_POINTS: 16,
  EXPERT_BOSS_WIN_POINTS: 100,
  COOP_RAID_CLEAR_POINTS: 80,
  FLAWLESS_BONUS_POINTS: 8,
  MIN_POINTS: 0
};
var BOSS_WIN_RP_BY_DIFFICULTY = {
  easy: 10,
  normal: 30,
  hard: 60,
  expert: 100
};
var BOSS_NO_HP_LOST_RP_BONUS = {
  easy: 2,
  normal: 5,
  hard: 12,
  expert: 20
};
function getBossWinRankPoints(difficulty, noHpLost) {
  const key = difficulty && difficulty in BOSS_WIN_RP_BY_DIFFICULTY ? difficulty : "normal";
  return BOSS_WIN_RP_BY_DIFFICULTY[key] + (noHpLost ? BOSS_NO_HP_LOST_RP_BONUS[key] : 0);
}
var TITLES_CATALOG = [
  {
    id: "title_rookie",
    name: "Chi\u1EBFn Binh \u0110\u1EA5u Tr\u01B0\u1EDDng",
    color: "#94A3B8",
    description: "Danh hi\u1EC7u kh\u1EDFi \u0111\u1EA7u c\u1EE7a m\u1ECDi chi\u1EBFn binh Frx Arena."
  },
  {
    id: "title_untouchable",
    name: "B\u1EA5t Kh\u1EA3 X\xE2m Ph\u1EA1m",
    color: "#38BDF8",
    description: "\u0110\u1EA1t \u0111\u01B0\u1EE3c khi chi\u1EBFn th\u1EAFng tr\u1EADn Expert m\xE0 kh\xF4ng b\u1ECB tr\xFAng \u0111\xF2n."
  },
  {
    id: "title_boss_slayer",
    name: "K\u1EBB Di\u1EC7t H\u1EAFc \u0110\u1EBF",
    color: "#F97316",
    description: "H\u1EA1 g\u1EE5c Boss Expert m\xE0 kh\xF4ng m\u1EA5t m\u1ED9t gi\u1ECDt m\xE1u n\xE0o."
  },
  {
    id: "title_immortal_squad",
    name: "\u0110\u1ED9i H\xECnh B\u1EA5t T\u1EED",
    color: "#34D399",
    description: "Ho\xE0n th\xE0nh Co-op Raid Boss khi c\u1EA3 \u0111\u1ED9i kh\xF4ng ai g\u1EE5c ng\xE3."
  },
  {
    id: "title_death_defier",
    name: "Ngh\u1ECBch M\u1EC7nh Sinh T\u1ED3n",
    color: "#F43F5E",
    description: "L\u1EADt k\xE8o \u1EDF ng\u01B0\u1EE1ng m\xE1u c\u1EF1c th\u1EA5p (\u2264 5% HP) t\u1EA1i \u0111\u1ED9 kh\xF3 Expert."
  },
  {
    id: "title_skin_collector",
    name: "S\u01B0u T\u1EADp Huy\u1EC1n Tho\u1EA1i",
    color: "#C084FC",
    description: "S\u1EDF h\u1EEFu t\u1EEB 8 Skin tr\u1EDF l\xEAn ho\u1EB7c quay tr\xFAng Skin Huy\u1EC1n Tho\u1EA1i."
  },
  {
    id: "title_legend",
    name: "Ch\xED T\xF4n Huy\u1EC1n Tho\u1EA1i",
    color: "#FACC15",
    description: "Ch\u1EA1m m\u1ED1c Rank Huy\u1EC1n Tho\u1EA1i (2.600+ \u0110i\u1EC3m Rank)."
  }
];
function getTitleById(id) {
  return TITLES_CATALOG.find((t) => t.id === id) || TITLES_CATALOG[0];
}

// src/game/skins.ts
var SKIN_BALANCE = {
  MIN_BUFF_PCT: 0.01,
  MAX_BUFF_PCT: 0.15,
  GACHA_COST_COINS: 220,
  GACHA_COIN_COSTS: {
    1: 220,
    5: 1050,
    10: 1980
  },
  GACHA_DUPLICATE_REFUND_COINS: 100,
  GACHA_DUPLICATE_REFUND_BY_RARITY: {
    common: 100,
    rare: 220,
    epic: 450,
    legendary: 1100
  },
  GACHA_EPIC_PITY: 40,
  GACHA_LEGENDARY_PITY: 70,
  RARITY_META: {
    common: {
      label: "Th\u01B0\u1EDDng",
      minBuff: 0.01,
      maxBuff: 0.02,
      weight: 60,
      color: "#94A3B8",
      borderClass: "border-slate-500/50 bg-slate-800/40 text-slate-200"
    },
    rare: {
      label: "Uncommon",
      minBuff: 0.03,
      maxBuff: 0.04,
      weight: 29,
      color: "#38BDF8",
      borderClass: "border-sky-500/50 bg-sky-950/40 text-sky-200"
    },
    epic: {
      label: "Rare",
      minBuff: 0.04,
      maxBuff: 0.1,
      weight: 10,
      color: "#C084FC",
      borderClass: "border-purple-500/50 bg-purple-950/40 text-purple-200"
    },
    legendary: {
      label: "Legend",
      minBuff: 0.1,
      maxBuff: 0.15,
      weight: 1,
      color: "#FACC15",
      borderClass: "border-amber-400/70 bg-amber-950/40 text-amber-200"
    }
  }
};
function getDuplicateRefundCoins(rarity) {
  return SKIN_BALANCE.GACHA_DUPLICATE_REFUND_BY_RARITY[rarity] ?? SKIN_BALANCE.GACHA_DUPLICATE_REFUND_COINS;
}
function getGachaCoinCost(count) {
  return SKIN_BALANCE.GACHA_COIN_COSTS[count] ?? count * SKIN_BALANCE.GACHA_COST_COINS;
}
function clampSkinBuffValue(value, rarity, isSecondary = false) {
  const raw = Number.isFinite(value) ? value : SKIN_BALANCE.MIN_BUFF_PCT;
  const globalClamped = Math.max(
    SKIN_BALANCE.MIN_BUFF_PCT,
    Math.min(SKIN_BALANCE.MAX_BUFF_PCT, raw)
  );
  if (!rarity) return Math.round(globalClamped * 100) / 100;
  const range = SKIN_BALANCE.RARITY_META[rarity];
  const minBound = isSecondary ? SKIN_BALANCE.MIN_BUFF_PCT : range.minBuff;
  const rarityClamped = Math.max(minBound, Math.min(range.maxBuff, globalClamped));
  return Math.round(rarityClamped * 100) / 100;
}
function getResolvedSkinBuffs(skin) {
  if (Array.isArray(skin.buffs) && skin.buffs.length > 0) {
    return skin.buffs.map((b, idx) => ({
      stat: b.stat,
      value: clampSkinBuffValue(b.value, skin.rarity, idx > 0)
    }));
  }
  return [
    {
      stat: skin.buffStat,
      value: clampSkinBuffValue(skin.buffValue, skin.rarity, false)
    }
  ];
}
function buildMultiStatBuffs(primaryStat, primaryValue, rarity, charIndex) {
  const primary = clampSkinBuffValue(primaryValue, rarity, false);
  if (rarity === "common") {
    return [{ stat: primaryStat, value: primary }];
  }
  if (rarity === "rare") {
    const partnerMap = {
      damage: charIndex % 2 === 0 ? "critRate" : "hpRegen",
      defense: "hpRegen",
      hp: "defense",
      speed: "critRate",
      critRate: "damage",
      cdr: "speed",
      hpRegen: "defense",
      lifesteal: "damage"
    };
    const secStat = partnerMap[primaryStat];
    return [
      { stat: primaryStat, value: primary },
      { stat: secStat, value: 0.03 }
    ];
  }
  if (rarity === "epic") {
    const trioMap = {
      damage: charIndex % 2 === 0 ? ["critRate", "speed"] : ["defense", "hpRegen"],
      defense: ["hpRegen", "damage"],
      hp: ["defense", "hpRegen"],
      speed: ["damage", "critRate"],
      critRate: ["damage", "speed"],
      cdr: ["damage", "hpRegen"],
      hpRegen: ["defense", "damage"],
      lifesteal: ["damage", "speed"]
    };
    const [s1, s2] = trioMap[primaryStat];
    const epicSecondary = (st) => st === "hpRegen" ? 0.05 : Math.max(0.04, Math.round(primary * 0.65 * 100) / 100);
    return [
      { stat: primaryStat, value: primary },
      { stat: s1, value: epicSecondary(s1) },
      { stat: s2, value: epicSecondary(s2) }
    ];
  }
  const coreFive = ["damage", "defense", "critRate", "speed", "hpRegen"];
  const entries = [{ stat: primaryStat, value: primary }];
  const legendSecondary = (st) => st === "hpRegen" ? 0.06 : Math.max(0.1, Math.round(primary * 0.8 * 100) / 100);
  for (const st of coreFive) {
    if (st === primaryStat) continue;
    if (entries.length >= 5) break;
    entries.push({ stat: st, value: legendSecondary(st) });
  }
  return entries;
}
var CHAR_SKIN_TEMPLATES = [
  {
    charId: "doraemon",
    charName: "Doraemon",
    presets: [
      { suffix: "cobalt", titlePrefix: "Th\xE9p Xanh", rarity: "common", buffStat: "hp", buffValue: 0.02, primaryColor: "#0EA5E9", secondaryColor: "#CBD5E1", accentColor: "#38BDF8", auraColor: "#38BDF8" },
      { suffix: "sakura", titlePrefix: "Hoa Anh \u0110\xE0o", rarity: "rare", buffStat: "cdr", buffValue: 0.04, primaryColor: "#DC2626", secondaryColor: "#FFF1F2", accentColor: "#F9A8D4", auraColor: "#FB7185" },
      { suffix: "cyber", titlePrefix: "Th\u1EBF K\u1EF7 22", rarity: "epic", buffStat: "damage", buffValue: 0.06, primaryColor: "#0284C7", secondaryColor: "#0F172A", accentColor: "#22D3EE", auraColor: "#22D3EE" },
      { suffix: "golden", titlePrefix: "Ho\xE0ng Kim C\u1ED5 \u0110i\u1EC3n", rarity: "legendary", buffStat: "damage", buffValue: 0.12, primaryColor: "#FACC15", secondaryColor: "#FFFBEB", accentColor: "#EF4444", auraColor: "#FDE047" }
    ]
  },
  {
    charId: "steve",
    charName: "Steve",
    presets: [
      { suffix: "iron", titlePrefix: "Gi\xE1p S\u1EAFt", rarity: "common", buffStat: "defense", buffValue: 0.02, primaryColor: "#CBD5E1", secondaryColor: "#64748B", accentColor: "#F1F5F9", auraColor: "#CBD5E1" },
      { suffix: "redstone", titlePrefix: "Gi\xE1p Kim C\u01B0\u01A1ng", rarity: "rare", buffStat: "damage", buffValue: 0.04, primaryColor: "#22D3EE", secondaryColor: "#0284C7", accentColor: "#E0F2FE", auraColor: "#38BDF8" },
      { suffix: "netherite", titlePrefix: "Gi\xE1p Netherite", rarity: "epic", buffStat: "hp", buffValue: 0.08, primaryColor: "#44403C", secondaryColor: "#1C1917", accentColor: "#A855F7", auraColor: "#78716C" },
      { suffix: "enchant", titlePrefix: "Elytra", rarity: "legendary", buffStat: "defense", buffValue: 0.15, primaryColor: "#6366F1", secondaryColor: "#1E1B4B", accentColor: "#C084FC", auraColor: "#A855F7" }
    ]
  },
  {
    charId: "baoc",
    charName: "B\u1EA3oC",
    presets: [
      { suffix: "graphite", titlePrefix: "Th\xE9p Than Ch\xEC", rarity: "common", buffStat: "hp", buffValue: 0.02, primaryColor: "#64748B", secondaryColor: "#1E293B", accentColor: "#38BDF8", auraColor: "#64748B" },
      { suffix: "magma", titlePrefix: "Dung Nham", rarity: "rare", buffStat: "damage", buffValue: 0.04, primaryColor: "#EA580C", secondaryColor: "#431407", accentColor: "#FACC15", auraColor: "#F97316" },
      { suffix: "emerald", titlePrefix: "Ph\xE1o \u0110\xE0i L\u1EE5c B\u1EA3o", rarity: "epic", buffStat: "defense", buffValue: 0.07, primaryColor: "#10B981", secondaryColor: "#064E3B", accentColor: "#A7F3D0", auraColor: "#34D399" },
      { suffix: "titan", titlePrefix: "H\u1ED9 V\u1EC7 Th\xE1nh Quang", rarity: "legendary", buffStat: "hp", buffValue: 0.13, primaryColor: "#F59E0B", secondaryColor: "#0F172A", accentColor: "#FEF08A", auraColor: "#FACC15" }
    ]
  },
  {
    charId: "ninja",
    charName: "Ninja",
    presets: [
      { suffix: "mist", titlePrefix: "S\u01B0\u01A1ng M\xF9", rarity: "common", buffStat: "speed", buffValue: 0.02, primaryColor: "#334155", secondaryColor: "#0F172A", accentColor: "#94A3B8", auraColor: "#94A3B8" },
      { suffix: "crimson", titlePrefix: "Huy\u1EBFt Nguy\u1EC7t", rarity: "rare", buffStat: "critRate", buffValue: 0.04, primaryColor: "#991B1B", secondaryColor: "#18181B", accentColor: "#F43F5E", auraColor: "#F43F5E" },
      { suffix: "phantom", titlePrefix: "U Linh T\xEDm", rarity: "epic", buffStat: "cdr", buffValue: 0.1, primaryColor: "#6D28D9", secondaryColor: "#090D16", accentColor: "#C084FC", auraColor: "#C084FC" },
      { suffix: "kage", titlePrefix: "\u1EA2nh \u0110\u1EBF B\xF3ng \u0110\xEAm", rarity: "legendary", buffStat: "critRate", buffValue: 0.14, primaryColor: "#020617", secondaryColor: "#312E81", accentColor: "#22D3EE", auraColor: "#38BDF8" }
    ]
  },
  {
    charId: "bo_chien_binh",
    charName: "B\xF2 Chi\u1EBFn Binh",
    presets: [
      { suffix: "cream", titlePrefix: "S\u1EEFa T\u01B0\u01A1i", rarity: "common", buffStat: "hp", buffValue: 0.02, primaryColor: "#F8FAFC", secondaryColor: "#475569", accentColor: "#38BDF8", auraColor: "#BAE6FD" },
      { suffix: "choco", titlePrefix: "Socola \u0110\u1EADm", rarity: "rare", buffStat: "defense", buffValue: 0.04, primaryColor: "#78350F", secondaryColor: "#451A03", accentColor: "#FBBF24", auraColor: "#F59E0B" },
      { suffix: "plasma", titlePrefix: "Laser S\u1EEFa Plasma", rarity: "epic", buffStat: "damage", buffValue: 0.09, primaryColor: "#0284C7", secondaryColor: "#0F172A", accentColor: "#67E8F9", auraColor: "#22D3EE" },
      { suffix: "taurus", titlePrefix: "Kim Ng\u01B0u Th\u1EA7n Th\xFA", rarity: "legendary", buffStat: "damage", buffValue: 0.11, primaryColor: "#FACC15", secondaryColor: "#78350F", accentColor: "#FFFFFF", auraColor: "#FDE047" }
    ]
  },
  {
    charId: "pyra",
    charName: "Dabi",
    presets: [
      { suffix: "cinder", titlePrefix: "Tro T\xE0n", rarity: "common", buffStat: "damage", buffValue: 0.02, primaryColor: "#1E293B", secondaryColor: "#0F172A", accentColor: "#FB923C", auraColor: "#FB923C" },
      { suffix: "cobalt", titlePrefix: "H\u1ECFa Lam", rarity: "rare", buffStat: "cdr", buffValue: 0.04, primaryColor: "#1D4ED8", secondaryColor: "#090D16", accentColor: "#60A5FA", auraColor: "#38BDF8" },
      { suffix: "violet", titlePrefix: "Vi\xEAm H\u1ED3n T\xEDm", rarity: "epic", buffStat: "damage", buffValue: 0.05, primaryColor: "#7E22CE", secondaryColor: "#1E1B4B", accentColor: "#E879F9", auraColor: "#E879F9" },
      { suffix: "solar", titlePrefix: "B\u1EA1ch Vi\xEAm \u0110\u1ECBa Ng\u1EE5c", rarity: "legendary", buffStat: "damage", buffValue: 0.1, primaryColor: "#F8FAFC", secondaryColor: "#020617", accentColor: "#38BDF8", auraColor: "#7DD3FC" }
    ]
  },
  {
    charId: "glacius",
    charName: "Uraume",
    presets: [
      { suffix: "frost", titlePrefix: "S\u01B0\u01A1ng L\u1EA1nh", rarity: "common", buffStat: "defense", buffValue: 0.02, primaryColor: "#BAE6FD", secondaryColor: "#334155", accentColor: "#FFFFFF", auraColor: "#BAE6FD" },
      { suffix: "crimson", titlePrefix: "Huy\u1EBFt B\u0103ng", rarity: "rare", buffStat: "hp", buffValue: 0.04, primaryColor: "#9F1239", secondaryColor: "#E0F2FE", accentColor: "#FDA4AF", auraColor: "#FB7185" },
      { suffix: "aurora", titlePrefix: "C\u1EF1c Quang", rarity: "epic", buffStat: "cdr", buffValue: 0.06, primaryColor: "#2DD4BF", secondaryColor: "#0F172A", accentColor: "#A7F3D0", auraColor: "#5EEAD4" },
      { suffix: "zero", titlePrefix: "Tuy\u1EC7t \u0110\u1ED1i Kh\xF4ng \u0110\u1ED9", rarity: "legendary", buffStat: "cdr", buffValue: 0.12, primaryColor: "#0284C7", secondaryColor: "#F8FAFC", accentColor: "#38BDF8", auraColor: "#E0F2FE" }
    ]
  },
  {
    charId: "volt",
    charName: "Kashimo",
    presets: [
      { suffix: "static", titlePrefix: "T\u0129nh \u0110i\u1EC7n", rarity: "common", buffStat: "speed", buffValue: 0.02, primaryColor: "#0891B2", secondaryColor: "#1E293B", accentColor: "#67E8F9", auraColor: "#22D3EE" },
      { suffix: "amber", titlePrefix: "H\u1ED5 Ph\xE1ch", rarity: "rare", buffStat: "critRate", buffValue: 0.04, primaryColor: "#F59E0B", secondaryColor: "#0F172A", accentColor: "#FEF08A", auraColor: "#FACC15" },
      { suffix: "storm", titlePrefix: "Cu\u1ED3ng L\xF4i T\xEDm", rarity: "epic", buffStat: "speed", buffValue: 0.08, primaryColor: "#8B5CF6", secondaryColor: "#090D16", accentColor: "#22D3EE", auraColor: "#A78BFA" },
      { suffix: "mythic", titlePrefix: "Huy\u1EC5n Th\xFA Th\u1EA7n L\xF4i", rarity: "legendary", buffStat: "speed", buffValue: 0.15, primaryColor: "#22D3EE", secondaryColor: "#FEF08A", accentColor: "#FFFFFF", auraColor: "#67E8F9" }
    ]
  },
  {
    charId: "seraphina",
    charName: "Hana",
    presets: [
      { suffix: "dawn", titlePrefix: "B\xECnh Minh", rarity: "common", buffStat: "hp", buffValue: 0.02, primaryColor: "#FEF9C3", secondaryColor: "#F59E0B", accentColor: "#FFFFFF", auraColor: "#FDE047" },
      { suffix: "rose", titlePrefix: "H\u1ED3ng H\u1EA1c", rarity: "rare", buffStat: "cdr", buffValue: 0.04, primaryColor: "#F472B6", secondaryColor: "#FFF1F2", accentColor: "#FDE047", auraColor: "#F472B6" },
      { suffix: "valkyrie", titlePrefix: "Chi\u1EBFn Th\u1EA7n \xC1nh S\xE1ng", rarity: "epic", buffStat: "damage", buffValue: 0.07, primaryColor: "#38BDF8", secondaryColor: "#F8FAFC", accentColor: "#FACC15", auraColor: "#7DD3FC" },
      { suffix: "seraph", titlePrefix: "L\u1EE5c D\u1EF1c Thi\xEAn S\u1EE9", rarity: "legendary", buffStat: "cdr", buffValue: 0.13, primaryColor: "#FFFFFF", secondaryColor: "#FACC15", accentColor: "#FEF08A", auraColor: "#FEF08A" }
    ]
  },
  {
    charId: "graviton",
    charName: "Graviton",
    presets: [
      { suffix: "slate", titlePrefix: "T\u1EEB Tr\u01B0\u1EDDng", rarity: "common", buffStat: "defense", buffValue: 0.02, primaryColor: "#6366F1", secondaryColor: "#0F172A", accentColor: "#A5B4FC", auraColor: "#818CF8" },
      { suffix: "nebula", titlePrefix: "Tinh V\xE2n", rarity: "rare", buffStat: "hp", buffValue: 0.04, primaryColor: "#A855F7", secondaryColor: "#1E1B4B", accentColor: "#F472B6", auraColor: "#C084FC" },
      { suffix: "quasar", titlePrefix: "Chu\u1EA9n Tinh \u0110\u1ECF", rarity: "epic", buffStat: "damage", buffValue: 0.1, primaryColor: "#E11D48", secondaryColor: "#090D16", accentColor: "#FDA4AF", auraColor: "#FB7185" },
      { suffix: "singularity", titlePrefix: "H\u1ED1 \u0110en V\u0129nh C\u1EEDu", rarity: "legendary", buffStat: "damage", buffValue: 0.14, primaryColor: "#020617", secondaryColor: "#4C1D95", accentColor: "#E879F9", auraColor: "#C084FC" }
    ]
  },
  {
    charId: "boomer",
    charName: "Kim Jong Un",
    presets: [
      { suffix: "olive", titlePrefix: "Qu\xE2n Ph\u1EE5c D\xE3 Chi\u1EBFn", rarity: "common", buffStat: "hp", buffValue: 0.02, primaryColor: "#4D7C0F", secondaryColor: "#1A2E05", accentColor: "#FACC15", auraColor: "#84CC16" },
      { suffix: "crimson", titlePrefix: "B\xE1o \u0110\u1ED9ng \u0110\u1ECF", rarity: "rare", buffStat: "damage", buffValue: 0.04, primaryColor: "#B91C1C", secondaryColor: "#18181B", accentColor: "#FDE047", auraColor: "#EF4444" },
      { suffix: "cobalt", titlePrefix: "Chi\u1EBFn L\u01B0\u1EE3c T\u1ED1i M\u1EADt", rarity: "epic", buffStat: "cdr", buffValue: 0.09, primaryColor: "#1E3A8A", secondaryColor: "#0F172A", accentColor: "#38BDF8", auraColor: "#60A5FA" },
      { suffix: "atomic", titlePrefix: "\u0110\u1EA1i Nguy\xEAn T\u1EED V\xE0ng", rarity: "legendary", buffStat: "damage", buffValue: 0.11, primaryColor: "#FACC15", secondaryColor: "#7F1D1D", accentColor: "#EF4444", auraColor: "#FACC15" }
    ]
  },
  {
    charId: "chronos",
    charName: "Dr. Strange",
    presets: [
      { suffix: "astral", titlePrefix: "Linh Th\u1EC3 Lam", rarity: "common", buffStat: "cdr", buffValue: 0.02, primaryColor: "#0284C7", secondaryColor: "#1E293B", accentColor: "#F59E0B", auraColor: "#38BDF8" },
      { suffix: "timegem", titlePrefix: "B\u1EA3o Th\u1EA1ch Th\u1EDDi Gian", rarity: "rare", buffStat: "cdr", buffValue: 0.04, primaryColor: "#10B981", secondaryColor: "#064E3B", accentColor: "#6EE7B7", auraColor: "#34D399" },
      { suffix: "multiverse", titlePrefix: "\u0110a V\u0169 Tr\u1EE5 T\xEDm", rarity: "epic", buffStat: "damage", buffValue: 0.05, primaryColor: "#7C3AED", secondaryColor: "#1E1B4B", accentColor: "#F59E0B", auraColor: "#A78BFA" },
      { suffix: "sorcerer", titlePrefix: "Ph\xE1p S\u01B0 T\u1ED1i Th\u01B0\u1EE3ng", rarity: "legendary", buffStat: "cdr", buffValue: 0.1, primaryColor: "#DC2626", secondaryColor: "#1E3A8A", accentColor: "#FDE047", auraColor: "#F59E0B" }
    ]
  },
  {
    charId: "kensei",
    charName: "Tanjiro",
    presets: [
      { suffix: "water", titlePrefix: "Th\u1EE7y H\xF4 H\u1EA5p", rarity: "common", buffStat: "speed", buffValue: 0.02, primaryColor: "#0284C7", secondaryColor: "#0F172A", accentColor: "#7DD3FC", auraColor: "#38BDF8" },
      { suffix: "wisteria", titlePrefix: "Hoa T\u1EED \u0110\u1EB1ng", rarity: "rare", buffStat: "critRate", buffValue: 0.04, primaryColor: "#9333EA", secondaryColor: "#1E1B4B", accentColor: "#E9D5FF", auraColor: "#C084FC" },
      { suffix: "hinokami", titlePrefix: "H\u1ECFa Th\u1EA7n L\u1EA1c V\u0169", rarity: "epic", buffStat: "damage", buffValue: 0.06, primaryColor: "#EA580C", secondaryColor: "#090D16", accentColor: "#FDE047", auraColor: "#F97316" },
      { suffix: "sun", titlePrefix: "Nh\u1EADt Th\u1EF1c Truy\u1EC1n Thuy\u1EBFt", rarity: "legendary", buffStat: "critRate", buffValue: 0.12, primaryColor: "#DC2626", secondaryColor: "#FEF08A", accentColor: "#FACC15", auraColor: "#FDE047" }
    ]
  },
  {
    charId: "chef_bun_bo",
    charName: "Chef B\xFAn B\xF2",
    presets: [
      { suffix: "herb", titlePrefix: "Rau Th\u01A1m Hu\u1EBF", rarity: "common", buffStat: "hp", buffValue: 0.02, primaryColor: "#16A34A", secondaryColor: "#F8FAFC", accentColor: "#FACC15", auraColor: "#4ADE80" },
      { suffix: "chili", titlePrefix: "Sa T\u1EBF Si\xEAu Cay", rarity: "rare", buffStat: "damage", buffValue: 0.04, primaryColor: "#DC2626", secondaryColor: "#FEF2F2", accentColor: "#F97316", auraColor: "#EF4444" },
      { suffix: "royal", titlePrefix: "Ng\u1EF1 Thi\u1EC7n Cung \u0110\xECnh", rarity: "epic", buffStat: "hp", buffValue: 0.08, primaryColor: "#D97706", secondaryColor: "#451A03", accentColor: "#FEF08A", auraColor: "#F59E0B" },
      { suffix: "michelin", titlePrefix: "\u0110\u1EA7u B\u1EBFp Th\u1EA7n Th\xE1nh", rarity: "legendary", buffStat: "damage", buffValue: 0.15, primaryColor: "#FFFFFF", secondaryColor: "#0F172A", accentColor: "#FACC15", auraColor: "#FDE047" }
    ]
  },
  {
    charId: "gojo",
    charName: "Gojo",
    presets: [
      { suffix: "midnight", titlePrefix: "Ch\xFA Thu\u1EADt S\u01B0 \u0110\xEAm", rarity: "common", buffStat: "speed", buffValue: 0.02, primaryColor: "#1E293B", secondaryColor: "#020617", accentColor: "#38BDF8", auraColor: "#38BDF8" },
      { suffix: "red_rev", titlePrefix: "H\xE1ch Ngh\u1ECBch Chuy\u1EC3n", rarity: "rare", buffStat: "damage", buffValue: 0.04, primaryColor: "#DC2626", secondaryColor: "#0F172A", accentColor: "#FCA5A5", auraColor: "#F43F5E" },
      { suffix: "hollow", titlePrefix: "H\u01B0 Th\u1EE9c T\u1EED", rarity: "epic", buffStat: "cdr", buffValue: 0.07, primaryColor: "#9333EA", secondaryColor: "#090D16", accentColor: "#E879F9", auraColor: "#C084FC" },
      { suffix: "sixeyes", titlePrefix: "L\u1EE5c Nh\xE3n Ch\xED T\xF4n", rarity: "legendary", buffStat: "damage", buffValue: 0.13, primaryColor: "#F8FAFC", secondaryColor: "#0284C7", accentColor: "#7DD3FC", auraColor: "#38BDF8" }
    ]
  },
  {
    charId: "mahoraga",
    charName: "Mahoraga",
    presets: [
      { suffix: "ivory", titlePrefix: "Ng\xE0 C\u1ED5 \u0110\u1EA1i", rarity: "common", buffStat: "defense", buffValue: 0.02, primaryColor: "#E2E8F0", secondaryColor: "#334155", accentColor: "#F59E0B", auraColor: "#CBD5E1" },
      { suffix: "obsidian", titlePrefix: "H\u1EAFc Di\u1EC7n Th\u1EA1ch", rarity: "rare", buffStat: "hp", buffValue: 0.04, primaryColor: "#18181B", secondaryColor: "#450A0A", accentColor: "#EF4444", auraColor: "#EF4444" },
      { suffix: "jade", titlePrefix: "Ng\u1ECDc B\xEDch Th\xEDch Nghi", rarity: "epic", buffStat: "defense", buffValue: 0.1, primaryColor: "#10B981", secondaryColor: "#022C22", accentColor: "#FACC15", auraColor: "#34D399" },
      { suffix: "wheel", titlePrefix: "Ph\xE1p Lu\xE2n Ho\xE0ng Kim", rarity: "legendary", buffStat: "hp", buffValue: 0.14, primaryColor: "#FDE047", secondaryColor: "#090D16", accentColor: "#FFFFFF", auraColor: "#FACC15" }
    ]
  },
  {
    charId: "sukuna",
    charName: "Sukuna",
    presets: [
      { suffix: "ash", titlePrefix: "Tro Huy\u1EBFt", rarity: "common", buffStat: "damage", buffValue: 0.02, primaryColor: "#475569", secondaryColor: "#0F172A", accentColor: "#F43F5E", auraColor: "#F43F5E" },
      { suffix: "crimson", titlePrefix: "\xC1m \u0110\u1ECF Shinjuku", rarity: "rare", buffStat: "critRate", buffValue: 0.04, primaryColor: "#BE123C", secondaryColor: "#18181B", accentColor: "#FDA4AF", auraColor: "#FB7185" },
      { suffix: "fuga", titlePrefix: "Khai H\u1ECFa Th\u1EA7n Ti\u1EC5n", rarity: "epic", buffStat: "damage", buffValue: 0.09, primaryColor: "#EA580C", secondaryColor: "#450A0A", accentColor: "#FDE047", auraColor: "#F97316" },
      { suffix: "king", titlePrefix: "Ng\u1EE5c Ma V\u01B0\u01A1ng T\u1ED1i Cao", rarity: "legendary", buffStat: "damage", buffValue: 0.11, primaryColor: "#F8FAFC", secondaryColor: "#881337", accentColor: "#F43F5E", auraColor: "#EF4444" }
    ]
  },
  {
    charId: "megumi",
    charName: "Megumi",
    presets: [
      { suffix: "slate", titlePrefix: "H\u1ECDc Vi\u1EC7n Ch\xFA Thu\u1EADt", rarity: "common", buffStat: "cdr", buffValue: 0.02, primaryColor: "#1E293B", secondaryColor: "#020617", accentColor: "#38BDF8", auraColor: "#38BDF8" },
      { suffix: "emerald", titlePrefix: "Ng\u1ECDc Khuy\u1EC3n B\xF3ng \u0110\xEAm", rarity: "rare", buffStat: "speed", buffValue: 0.04, primaryColor: "#059669", secondaryColor: "#090D16", accentColor: "#34D399", auraColor: "#10B981" },
      { suffix: "indigo", titlePrefix: "Th\u1EADp Ch\u1EE7ng \u1EA2nh Ph\xE1p", rarity: "epic", buffStat: "cdr", buffValue: 0.05, primaryColor: "#4338CA", secondaryColor: "#020617", accentColor: "#818CF8", auraColor: "#6366F1" },
      { suffix: "chimera", titlePrefix: "Kh\u1EA3m H\u1EE3p \xC1m \u1EBE \u0110\xECnh", rarity: "legendary", buffStat: "cdr", buffValue: 0.1, primaryColor: "#0F172A", secondaryColor: "#0284C7", accentColor: "#7DD3FC", auraColor: "#38BDF8" }
    ]
  },
  {
    charId: "xi_beo",
    charName: "X\u1ECB B\xE9o",
    presets: [
      { suffix: "snack", titlePrefix: "Bim Bim V\xE0ng", rarity: "common", buffStat: "hp", buffValue: 0.02, primaryColor: "#F59E0B", secondaryColor: "#451A03", accentColor: "#FEF08A", auraColor: "#FBBF24" },
      { suffix: "matcha", titlePrefix: "Tr\xE0 S\u1EEFa Matcha", rarity: "rare", buffStat: "defense", buffValue: 0.04, primaryColor: "#65A30D", secondaryColor: "#1A2E05", accentColor: "#D9F99D", auraColor: "#84CC16" },
      { suffix: "burger", titlePrefix: "Vua \u0110\u1ED3 \u0102n Nhanh", rarity: "epic", buffStat: "hp", buffValue: 0.06, primaryColor: "#EA580C", secondaryColor: "#7C2D12", accentColor: "#FACC15", auraColor: "#FB923C" },
      { suffix: "titan", titlePrefix: "Th\u1EA7n \u1EA8m Th\u1EF1c B\u1EA5t B\u1EA1i", rarity: "legendary", buffStat: "hp", buffValue: 0.12, primaryColor: "#A855F7", secondaryColor: "#FACC15", accentColor: "#FFFFFF", auraColor: "#FDE047" }
    ]
  },
  {
    charId: "goat",
    charName: "Goat",
    presets: [
      { suffix: "meadow", titlePrefix: "Th\u1EA3o Nguy\xEAn", rarity: "common", buffStat: "speed", buffValue: 0.02, primaryColor: "#22C55E", secondaryColor: "#14532D", accentColor: "#BBF7D0", auraColor: "#4ADE80" },
      { suffix: "mountain", titlePrefix: "S\u01A1n D\u01B0\u01A1ng B\u1EA1c", rarity: "rare", buffStat: "defense", buffValue: 0.04, primaryColor: "#CBD5E1", secondaryColor: "#334155", accentColor: "#38BDF8", auraColor: "#94A3B8" },
      { suffix: "wildfire", titlePrefix: "S\u1EEBng L\u1EEDa Hoang D\xE3", rarity: "epic", buffStat: "damage", buffValue: 0.08, primaryColor: "#DC2626", secondaryColor: "#450A0A", accentColor: "#F59E0B", auraColor: "#F97316" },
      { suffix: "baphomet", titlePrefix: "Ch\xFAa T\u1EC3 G.O.A.T", rarity: "legendary", buffStat: "speed", buffValue: 0.15, primaryColor: "#10B981", secondaryColor: "#020617", accentColor: "#FACC15", auraColor: "#FDE047" }
    ]
  },
  {
    charId: "banana_guy",
    charName: "Banana Guy",
    presets: [
      { suffix: "ripe", titlePrefix: "Chu\u1ED1i Ch\xEDn V\xE0ng", rarity: "common", buffStat: "speed", buffValue: 0.02, primaryColor: "#FACC15", secondaryColor: "#713F12", accentColor: "#FEF9C3", auraColor: "#FACC15" },
      { suffix: "green", titlePrefix: "Chu\u1ED1i Xanh C\u1EE9ng C\xE1p", rarity: "rare", buffStat: "defense", buffValue: 0.04, primaryColor: "#22C55E", secondaryColor: "#14532D", accentColor: "#86EFAC", auraColor: "#4ADE80" },
      { suffix: "berry", titlePrefix: "Sinh T\u1ED1 D\xE2u T\xEDm", rarity: "epic", buffStat: "cdr", buffValue: 0.07, primaryColor: "#EC4899", secondaryColor: "#500724", accentColor: "#F9A8D4", auraColor: "#F472B6" },
      { suffix: "goldbunch", titlePrefix: "N\u1EA3i Chu\u1ED1i Ho\xE0ng Kim", rarity: "legendary", buffStat: "damage", buffValue: 0.13, primaryColor: "#FEF08A", secondaryColor: "#B45309", accentColor: "#FFFFFF", auraColor: "#FDE047" }
    ]
  },
  {
    charId: "binh_tubi",
    charName: "B\xECnh Tubi",
    presets: [
      { suffix: "cyber", titlePrefix: "M\u1EAFt Qu\xE9t Lam", rarity: "common", buffStat: "cdr", buffValue: 0.02, primaryColor: "#0EA5E9", secondaryColor: "#0F172A", accentColor: "#BAE6FD", auraColor: "#38BDF8" },
      { suffix: "crimson_eye", titlePrefix: "Laser \u0110\u1ECF Th\u1EA9m", rarity: "rare", buffStat: "damage", buffValue: 0.04, primaryColor: "#EF4444", secondaryColor: "#18181B", accentColor: "#FCA5A5", auraColor: "#F43F5E" },
      { suffix: "hypno", titlePrefix: "Th\xF4i Mi\xEAn T\xEDm", rarity: "epic", buffStat: "speed", buffValue: 0.1, primaryColor: "#9333EA", secondaryColor: "#090D16", accentColor: "#E879F9", auraColor: "#C084FC" },
      { suffix: "omega", titlePrefix: "Si\xEAu Tr\xED Tu\u1EC7 Tubi", rarity: "legendary", buffStat: "critRate", buffValue: 0.14, primaryColor: "#F8FAFC", secondaryColor: "#1E1B4B", accentColor: "#22D3EE", auraColor: "#22D3EE" }
    ]
  },
  {
    charId: "chou",
    charName: "Chou",
    presets: [
      { suffix: "silver", titlePrefix: "Ng\xE2n Nguy\u1EC7t", rarity: "common", buffStat: "critRate", buffValue: 0.02, primaryColor: "#E2E8F0", secondaryColor: "#1E293B", accentColor: "#94A3B8", auraColor: "#CBD5E1" },
      { suffix: "bloodmoon", titlePrefix: "Huy\u1EBFt Nguy\u1EC7t", rarity: "rare", buffStat: "damage", buffValue: 0.04, primaryColor: "#9F1239", secondaryColor: "#090D16", accentColor: "#FB7185", auraColor: "#F43F5E" },
      { suffix: "eclipse", titlePrefix: "Nh\u1EADt Th\u1EF1c T\xEDm", rarity: "epic", buffStat: "speed", buffValue: 0.09, primaryColor: "#581C87", secondaryColor: "#020617", accentColor: "#E879F9", auraColor: "#C084FC" },
      { suffix: "kokushibo", titlePrefix: "Th\u01B0\u1EE3ng Huy\u1EC1n Nh\u1EA5t", rarity: "legendary", buffStat: "critRate", buffValue: 0.11, primaryColor: "#F8FAFC", secondaryColor: "#4C1D95", accentColor: "#FDE047", auraColor: "#E879F9" }
    ]
  },
  {
    charId: "goku",
    charName: "Son Goku",
    presets: [
      { suffix: "turtle", titlePrefix: "Quy Ph\xE1i C\u1ED5 \u0110i\u1EC3n", rarity: "common", buffStat: "hp", buffValue: 0.02, primaryColor: "#EA580C", secondaryColor: "#1D4ED8", accentColor: "#FACC15", auraColor: "#FB923C" },
      { suffix: "ssj", titlePrefix: "Si\xEAu Saiyan V\xE0ng", rarity: "rare", buffStat: "damage", buffValue: 0.04, primaryColor: "#FACC15", secondaryColor: "#C2410C", accentColor: "#FEF08A", auraColor: "#FDE047" },
      { suffix: "god", titlePrefix: "Saiyan Th\u1EA7n \u0110\u1ECF", rarity: "epic", buffStat: "speed", buffValue: 0.05, primaryColor: "#E11D48", secondaryColor: "#1E293B", accentColor: "#FDA4AF", auraColor: "#F43F5E" },
      { suffix: "ui", titlePrefix: "B\u1EA3n N\u0103ng V\xF4 C\u1EF1c", rarity: "legendary", buffStat: "damage", buffValue: 0.1, primaryColor: "#E2E8F0", secondaryColor: "#0F172A", accentColor: "#38BDF8", auraColor: "#BAE6FD" }
    ]
  }
];
var CHARACTER_SKINS = CHAR_SKIN_TEMPLATES.flatMap(
  (entry, charIdx) => entry.presets.map((p) => {
    const buffValue = clampSkinBuffValue(p.buffValue, p.rarity, false);
    const buffs = buildMultiStatBuffs(p.buffStat, buffValue, p.rarity, charIdx);
    return {
      id: `skin_${entry.charId}_${p.suffix}`,
      charId: entry.charId,
      name: `${entry.charName} \xB7 ${p.titlePrefix}`,
      rarity: p.rarity,
      buffStat: p.buffStat,
      buffValue,
      buffs,
      primaryColor: p.primaryColor,
      secondaryColor: p.secondaryColor,
      accentColor: p.accentColor,
      auraColor: p.auraColor
    };
  })
);
var SKIN_BY_ID = new Map(
  CHARACTER_SKINS.map((s) => [s.id, s])
);
function sanitizeOwnedSkins(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const id of raw) {
    if (typeof id === "string" && SKIN_BY_ID.has(id) && !out.includes(id)) {
      out.push(id);
    }
  }
  return out;
}
function sanitizeEquippedSkins(raw, ownedSkins) {
  const ownedSet = new Set(ownedSkins);
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [charId, skinId] of Object.entries(raw)) {
    if (typeof skinId !== "string") continue;
    const def = SKIN_BY_ID.get(skinId);
    if (!def || def.charId !== charId) continue;
    if (!ownedSet.has(skinId)) continue;
    out[charId] = skinId;
  }
  return out;
}
function rollSkinGachaServer(ownedSkins, epicPity, legendaryPity, forceMinUncommonPlus = false) {
  let rolledRarity;
  if (legendaryPity + 1 >= SKIN_BALANCE.GACHA_LEGENDARY_PITY) {
    rolledRarity = "legendary";
  } else if (epicPity + 1 >= SKIN_BALANCE.GACHA_EPIC_PITY) {
    rolledRarity = Math.random() < 0.09 ? "legendary" : "epic";
  } else {
    const weights = SKIN_BALANCE.RARITY_META;
    const total = weights.common.weight + weights.rare.weight + weights.epic.weight + weights.legendary.weight;
    let r = Math.random() * total;
    if (r < weights.legendary.weight) rolledRarity = "legendary";
    else if ((r -= weights.legendary.weight) < weights.epic.weight) rolledRarity = "epic";
    else if ((r -= weights.epic.weight) < weights.rare.weight) rolledRarity = "rare";
    else rolledRarity = "common";
  }
  if (forceMinUncommonPlus && rolledRarity === "common") {
    rolledRarity = "rare";
  }
  const pool = CHARACTER_SKINS.filter((s) => s.rarity === rolledRarity);
  const ownedSet = new Set(ownedSkins);
  const unownedInTier = pool.filter((s) => !ownedSet.has(s.id));
  const pickPool = unownedInTier.length > 0 && Math.random() < 0.85 ? unownedInTier : pool;
  const picked = pickPool[Math.floor(Math.random() * pickPool.length)] || CHARACTER_SKINS[0];
  const isDuplicate = ownedSet.has(picked.id);
  return {
    skin: picked,
    isDuplicate,
    refundCoins: isDuplicate ? getDuplicateRefundCoins(picked.rarity) : 0,
    nextEpicPity: picked.rarity === "epic" || picked.rarity === "legendary" ? 0 : epicPity + 1,
    nextLegendaryPity: picked.rarity === "legendary" ? 0 : legendaryPity + 1
  };
}

// src/game/shopData.ts
var ACCESSORIES = [
  {
    id: "acc_gauntlet",
    name: "G\u0103ng Tay \u0110\u1EA5u S\u0129",
    category: "weapon",
    price: 220,
    description: "T\u0103ng +8% S\xE1t th\u01B0\u01A1ng cho m\u1ECDi \u0111\xF2n \u0111\xE1nh v\xE0 k\u1EF9 n\u0103ng.",
    color: "#EF4444",
    bonuses: { damagePct: 0.08 }
  },
  {
    id: "acc_boots",
    name: "Gi\xE0y L\u01B0\u1EDBt Gi\xF3",
    category: "boots",
    price: 180,
    description: "T\u0103ng +10% T\u1ED1c \u0111\u1ED9 di chuy\u1EC3n v\xE0 \u0111\u1ED9 linh ho\u1EA1t.",
    color: "#38BDF8",
    bonuses: { speedPct: 0.1 }
  },
  {
    id: "acc_armor",
    name: "Gi\xE1p Titan Nh\u1EB9",
    category: "armor",
    price: 240,
    description: "T\u0103ng +10% Ch\u1EC9 s\u1ED1 Ph\xF2ng th\u1EE7, gi\u1EA3m s\xE1t th\u01B0\u01A1ng nh\u1EADn v\xE0o.",
    color: "#94A3B8",
    bonuses: { defensePct: 0.1 }
  },
  {
    id: "acc_ring",
    name: "Nh\u1EABn S\u1EAFc B\xE9n",
    category: "ring",
    price: 290,
    description: "T\u0103ng +8% T\u1EF7 l\u1EC7 Ch\xED m\u1EA1ng (Critical Rate).",
    color: "#FACC15",
    bonuses: { critRatePct: 0.08 }
  },
  {
    id: "acc_charm",
    name: "B\xF9a Th\u1EDDi Gian",
    category: "charm",
    price: 320,
    description: "Gi\u1EA3m 10% Th\u1EDDi gian h\u1ED3i chi\xEAu c\u1EE7a c\u1EA3 3 k\u1EF9 n\u0103ng.",
    color: "#2DD4BF",
    bonuses: { cooldownReductionPct: 0.1 }
  },
  {
    id: "acc_bloodgem",
    name: "Huy\u1EBFt Ng\u1ECDc Sinh M\u1EC7nh",
    category: "relic",
    price: 230,
    description: "T\u0103ng +8% HP t\u1ED1i \u0111a khi v\xE0o tr\u1EADn.",
    color: "#F43F5E",
    bonuses: { hpPct: 0.08 }
  },
  {
    id: "acc_rageorb",
    name: "Ng\u1ECDc Cu\u1ED3ng N\u1ED9",
    category: "relic",
    price: 260,
    description: "T\u0103ng +18% T\u1ED1c \u0111\u1ED9 t\xEDch N\u1ED9 khi \u0111\xE1nh ho\u1EB7c nh\u1EADn \u0111\xF2n.",
    color: "#F97316",
    bonuses: { rageGainPct: 0.18 }
  },
  {
    id: "acc_scarf",
    name: "Kh\u0103n Kh\xE1ng Hi\u1EC7u \u1EE8ng",
    category: "armor",
    price: 190,
    description: "Gi\u1EA3m 20% th\u1EDDi gian b\u1ECB cho\xE1ng, tr\xF3i v\xE0 l\xE0m ch\u1EADm.",
    color: "#A855F7",
    bonuses: { statusResistPct: 0.2 }
  },
  {
    id: "acc_vampiric_fang",
    name: "Nanh Huy\u1EBFt T\u1ED9c",
    category: "relic",
    price: 310,
    description: "H\xFAt m\xE1u h\u1ED3i ph\u1EE5c HP theo % s\xE1t th\u01B0\u01A1ng g\xE2y ra tr\xEAn m\u1ECDi \u0111\xF2n \u0111\xE1nh v\xE0 k\u1EF9 n\u0103ng.",
    color: "#E11D48",
    bonuses: { lifestealPct: 0.07 }
  },
  {
    id: "acc_feather",
    name: "L\xF4ng V\u0169 Khinh C\xF4ng",
    category: "boots",
    price: 210,
    description: "T\u0103ng l\u1EF1c b\u1EADt nh\u1EA3y tr\xEAn kh\xF4ng v\xE0 gi\u1EA3m m\u1EA1nh th\u1EDDi gian h\u1ED3i chi\xEAu L\u01B0\u1EDBt (Dash).",
    color: "#34D399",
    bonuses: { jumpPct: 0.12, dashCdrPct: 0.18 }
  },
  {
    id: "acc_thorn_cloak",
    name: "\xC1o Cho\xE0ng Gai",
    category: "armor",
    price: 270,
    description: "Ph\u1EA3n l\u1EA1i s\xE1t th\u01B0\u01A1ng l\xEAn k\u1EBB t\u1EA5n c\xF4ng khi tr\xFAng \u0111\xF2n v\xE0 t\u0103ng nh\u1EB9 HP t\u1ED1i \u0111a.",
    color: "#10B981",
    bonuses: { thornReflectPct: 0.1, hpPct: 0.04 }
  },
  {
    id: "acc_crit_crown",
    name: "V\u01B0\u01A1ng Mi\u1EC7n Ph\xE1 Thi\xEAn",
    category: "weapon",
    price: 340,
    description: "Gia t\u0103ng uy l\u1EF1c ch\xED m\u1EA1ng, gi\xFAp c\xE1c \u0111\xF2n Critical g\xE2y s\xE1t th\u01B0\u01A1ng n\u1ED5 l\u1EDBn h\u01A1n.",
    color: "#F59E0B",
    bonuses: { critDamagePct: 0.25 }
  },
  {
    id: "acc_spirit_core",
    name: "L\xF5i Sinh Kh\xED",
    category: "charm",
    price: 280,
    description: "T\u1EF1 \u0111\u1ED9ng t\xE1i t\u1EA1o sinh l\u1EF1c li\xEAn t\u1EE5c m\u1ED7i gi\xE2y trong su\u1ED1t tr\u1EADn \u0111\u1EA5u.",
    color: "#60A5FA",
    bonuses: { hpRegenPerSec: 6 }
  },
  {
    id: "acc_cursed_seal",
    name: "\u1EA4n \u0110o\u1EA1t Sinh",
    category: "relic",
    price: 360,
    description: "\u0110\xF2n \u0111\xE1nh v\xE0 k\u1EF9 n\u0103ng g\xE2y V\u1EBFt Th\u01B0\u01A1ng S\xE2u trong 4 gi\xE2y, gi\u1EA3m m\u1EA1nh kh\u1EA3 n\u0103ng h\u1ED3i m\xE1u v\xE0 h\xFAt m\xE1u c\u1EE7a \u0111\u1ED1i th\u1EE7.",
    color: "#84CC16",
    bonuses: { antiHealPct: 0.36 }
  },
  {
    id: "acc_armor_breaker",
    name: "M\u0169i Khoan Ph\xE1 Gi\xE1p",
    category: "weapon",
    price: 330,
    description: "Xuy\xEAn th\u1EE7ng m\u1ED9t ph\u1EA7n gi\xE1p ph\xF2ng th\u1EE7 c\u1EE7a \u0111\u1ED1i th\u1EE7 v\xE0 t\u0103ng nh\u1EB9 s\xE1t th\u01B0\u01A1ng \u0111\u1EA7u ra.",
    color: "#F97316",
    bonuses: { armorPiercePct: 0.25, damagePct: 0.04 }
  },
  {
    id: "acc_assassin_dagger",
    name: "Dao G\u0103m K\u1EBFt Li\u1EC5u",
    category: "weapon",
    price: 380,
    description: "G\xE2y th\xEAm s\xE1t th\u01B0\u01A1ng k\u1EBFt li\u1EC5u khi m\u1EE5c ti\xEAu d\u01B0\u1EDBi 45% HP k\xE8m t\u1EF7 l\u1EC7 Ch\xED m\u1EA1ng.",
    color: "#FB7185",
    bonuses: { executeDmgPct: 0.14, critRatePct: 0.05 }
  },
  {
    id: "acc_arcane_orb",
    name: "Ng\u1ECDc Khu\u1EBFch \u0110\u1EA1i",
    category: "charm",
    price: 350,
    description: "C\u01B0\u1EDDng h\xF3a s\xE1t th\u01B0\u01A1ng c\u1EE7a to\xE0n b\u1ED9 k\u1EF9 n\u0103ng v\xE0 gi\u1EA3m nh\u1EB9 th\u1EDDi gian h\u1ED3i chi\xEAu.",
    color: "#8B5CF6",
    bonuses: { skillDmgPct: 0.1, cooldownReductionPct: 0.05 }
  },
  {
    id: "acc_war_horn",
    name: "T\xF9 V\xE0 Khai Cu\u1ED9c",
    category: "ring",
    price: 300,
    description: "Kh\u1EDFi \u0111\u1EA7u m\u1ED7i Round v\u1EDBi l\u01B0\u1EE3ng N\u1ED9 t\xEDch s\u1EB5n v\xE0 t\u0103ng t\u1ED1c \u0111\u1ED9 t\xEDch N\u1ED9.",
    color: "#FBBF24",
    bonuses: { startingRage: 25, rageGainPct: 0.1 }
  }
];
var ACHIEVEMENTS = [
  {
    id: "ach_first_win",
    title: "Chi\u1EBFn Th\u1EAFng \u0110\u1EA7u Ti\xEAn",
    description: "\u0110\xE1nh b\u1EA1i Bot (Normal tr\u1EDF l\xEAn) l\u1EA7n \u0111\u1EA7u ti\xEAn.",
    reward: 25
  },
  {
    id: "ach_combo_10",
    title: "B\u1EADc Th\u1EA7y Li\xEAn Ho\xE0n",
    description: "Th\u1EF1c hi\u1EC7n chu\u1ED7i Combo t\u1EEB 12 hit tr\u1EDF l\xEAn tr\u01B0\u1EDBc Bot (Normal+).",
    reward: 35
  },
  {
    id: "ach_combo_20",
    title: "V\u0169 \u0110i\u1EC7u H\u1EE7y Di\u1EC7t",
    description: "Th\u1EF1c hi\u1EC7n chu\u1ED7i Combo t\u1EEB 22 hit tr\u1EDF l\xEAn tr\u01B0\u1EDBc Bot (Hard+).",
    reward: 65
  },
  {
    id: "ach_expert_bot",
    title: "Th\u1EE3 S\u0103n Cao Th\u1EE7",
    description: "\u0110\xE1nh b\u1EA1i Bot \u0111\u1ED9 kh\xF3 Expert trong tr\u1EADn BO3 ho\u1EB7c BO5.",
    reward: 100
  },
  {
    id: "ach_collector_3",
    title: "Nh\xE0 S\u01B0u T\u1EA7m",
    description: "M\u1EDF kh\xF3a \xEDt nh\u1EA5t 3 nh\xE2n v\u1EADt trong Shop.",
    reward: 80
  },
  {
    id: "ach_ten_kills",
    title: "\u0110\u1EA5u S\u0129 B\u1EA5t B\u1EA1i",
    description: "T\xEDch l\u0169y 50 m\u1EA1ng h\u1EA1 g\u1EE5c (Kills) khi \u0111\u1EA5u v\u1EDBi Bot.",
    reward: 55
  },
  {
    id: "ach_combo_35",
    title: "Huy\u1EC1n Tho\u1EA1i Li\xEAn Ho\xE0n",
    description: "Th\u1EF1c hi\u1EC7n chu\u1ED7i Combo t\u1EEB 35 hit tr\u1EDF l\xEAn tr\u01B0\u1EDBc Bot (Hard tr\u1EDF l\xEAn).",
    reward: 120
  },
  {
    id: "ach_expert_flawless",
    title: "V\xF4 Khuy\u1EBFt Tuy\u1EC7t \u0110\u1ED1i",
    description: "Th\u1EAFng Bot \u0111\u1ED9 kh\xF3 Expert (BO3/BO5) m\xE0 kh\xF4ng thua m\u1ED9t round n\xE0o.",
    reward: 180
  },
  {
    id: "ach_clutch_comeback",
    title: "L\u1EADt K\xE8o Sinh T\u1EED",
    description: "Th\u1EAFng m\u1ED9t tr\u1EADn \u0111\u1EA5u tr\u01B0\u1EDBc Bot (Hard tr\u1EDF l\xEAn) sau khi t\u1EEBng xu\u1ED1ng d\u01B0\u1EDBi 10% HP.",
    reward: 150
  },
  {
    id: "ach_no_acc_expert",
    title: "Tay Kh\xF4ng B\u1EAFt Gi\u1EB7c",
    description: "\u0110\xE1nh b\u1EA1i Bot Expert (BO3/BO5) m\xE0 kh\xF4ng trang b\u1ECB b\u1EA5t k\u1EF3 ph\u1EE5 ki\u1EC7n n\xE0o.",
    reward: 220
  },
  {
    id: "ach_kills_200",
    title: "T\u1EED Th\u1EA7n \u0110\u1EA5u Tr\u01B0\u1EDDng",
    description: "T\xEDch l\u0169y 200 m\u1EA1ng h\u1EA1 g\u1EE5c (Kills) khi \u0111\u1EA5u v\u1EDBi Bot (Normal tr\u1EDF l\xEAn).",
    reward: 200
  },
  {
    id: "ach_full_roster",
    title: "B\xE1 Ch\u1EE7 Danh S\xE1ch",
    description: "M\u1EDF kh\xF3a to\xE0n b\u1ED9 c\xE1c \u0111\u1EA5u s\u0129 trong \u0111\u1EA5u tr\u01B0\u1EDDng.",
    reward: 350
  },
  {
    id: "ach_max_acc_10",
    title: "Trang B\u1ECB Th\u1EA7n Tho\u1EA1i",
    description: "N\xE2ng c\u1EA5p \xEDt nh\u1EA5t 1 ph\u1EE5 ki\u1EC7n l\xEAn c\u1EA5p t\u1ED1i \u0111a Lv.10.",
    reward: 250
  },
  {
    id: "ach_expert_5",
    title: "K\u1EBB Th\u1ED1ng Tr\u1ECB Expert",
    description: "\u0110\u1EA1t 5 tr\u1EADn th\u1EAFng tr\u01B0\u1EDBc Bot \u0111\u1ED9 kh\xF3 Expert.",
    reward: 150
  },
  {
    id: "ach_expert_15",
    title: "Huy\u1EC1n Tho\u1EA1i Expert",
    description: "\u0110\u1EA1t 15 tr\u1EADn th\u1EAFng tr\u01B0\u1EDBc Bot \u0111\u1ED9 kh\xF3 Expert.",
    reward: 320
  },
  {
    id: "ach_boss_expert_win",
    title: "S\xE1t Th\u1EE7 Boss Expert",
    description: "\u0110\xE1nh b\u1EA1i Boss \u0111\u1ED9 kh\xF3 Expert l\u1EA7n \u0111\u1EA7u ti\xEAn.",
    reward: 220
  },
  {
    id: "ach_boss_expert_5",
    title: "Th\u1EE3 S\u0103n Tr\xF9m Cu\u1ED1i",
    description: "\u0110\xE1nh b\u1EA1i Boss \u0111\u1ED9 kh\xF3 Expert 5 l\u1EA7n.",
    reward: 450,
    category: "general"
  },
  // Nhóm Hoàn hảo (Expert)
  {
    id: "ach_exp_round_no_hit",
    title: "Ho\xE0n H\u1EA3o Tuy\u1EC7t \u0110\u1ED1i",
    description: "Th\u1EAFng 1 round \u1EDF \u0111\u1ED9 kh\xF3 Expert m\xE0 kh\xF4ng b\u1ECB tr\xFAng \u0111\xF2n n\xE0o.",
    reward: 180,
    category: "expert_perfect"
  },
  {
    id: "ach_exp_match_no_hit",
    title: "B\u1EA5t Kh\u1EA3 X\xE2m Ph\u1EA1m",
    description: "Th\u1EAFng tr\u1ECDn tr\u1EADn \u0111\u1EA5u \u0111\u1ED9 kh\xF3 Expert m\xE0 kh\xF4ng b\u1ECB tr\xFAng b\u1EA5t k\u1EF3 \u0111\xF2n n\xE0o.",
    reward: 360,
    category: "expert_perfect",
    titleRewardId: "title_untouchable"
  },
  {
    id: "ach_exp_boss_no_hp",
    title: "K\u1EBB Di\u1EC7t H\u1EAFc \u0110\u1EBF Ho\xE0n M\u1EF9",
    description: "H\u1EA1 g\u1EE5c Boss H\u1EAFc \u0110\u1EBF H\u01B0 Kh\xF4ng \u1EDF \u0111\u1ED9 kh\xF3 Expert m\xE0 kh\xF4ng m\u1EA5t m\xE1u. Th\u01B0\u1EDFng: 5.000 xu + 10 V\xE9 Gacha Skin.",
    reward: 5e3,
    ticketReward: 10,
    category: "expert_perfect",
    titleRewardId: "title_boss_slayer"
  },
  {
    id: "ach_raid_team_no_death",
    title: "\u0110\u1ED9i H\xECnh B\u1EA5t T\u1EED",
    description: "Ho\xE0n th\xE0nh Co-op Raid Boss Online m\xE0 c\u1EA3 \u0111\u1ED9i kh\xF4ng c\xF3 th\xE0nh vi\xEAn n\xE0o g\u1EE5c ch\u1EBFt.",
    reward: 450,
    category: "expert_perfect",
    titleRewardId: "title_immortal_squad"
  },
  // Nhóm Máu thấp (Expert)
  {
    id: "ach_exp_lowhp_5",
    title: "V\u1EF1c Th\u1EB3m H\u1ED3i Sinh",
    description: "Chi\u1EBFn th\u1EAFng tr\u1EADn \u0111\u1EA5u \u0111\u1ED9 kh\xF3 Expert sau khi HP t\u1EEBng t\u1EE5t xu\u1ED1ng \u2264 5%.",
    reward: 240,
    category: "expert_lowhp",
    titleRewardId: "title_death_defier"
  },
  {
    id: "ach_exp_round_lowhp_3",
    title: "S\u1EE3i Ch\u1EC9 Ng\xE0n C\xE2n",
    description: "Th\u1EAFng 1 round \u0111\u1ED9 kh\xF3 Expert v\u1EDBi HP cu\u1ED1i round \u2264 3%.",
    reward: 220,
    category: "expert_lowhp"
  },
  {
    id: "ach_boss_lowhp_10",
    title: "Ngh\u1ECBch Thi\xEAn Tr\u1EA3m \u0110\u1EBF",
    description: "H\u1EA1 g\u1EE5c Boss sau khi HP t\u1EEBng t\u1EE5t xu\u1ED1ng \u2264 10%.",
    reward: 280,
    category: "expert_lowhp"
  }
];
var MAX_ACCESSORY_LEVEL = 10;
var MAX_CHARACTER_LEVEL = 3;

// src/game/storage.ts
var DEFAULT_P1_KEYS = {
  up: "KeyW",
  down: "KeyS",
  left: "KeyA",
  right: "KeyD",
  attack: "KeyZ",
  skill1: "KeyX",
  skill2: "KeyC",
  skill3: "KeyV",
  block: "KeyQ",
  dash: "KeyE",
  rage: "KeyR"
};
var DEFAULT_P2_KEYS = {
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
  attack: "KeyP",
  skill1: "KeyL",
  skill2: "KeyK",
  skill3: "KeyJ",
  block: "KeyO",
  dash: "KeyI",
  rage: "KeyU"
};
var DEFAULT_TOUCH_POSITIONS = {
  move: { xPct: 14, yPct: 77 },
  attack: { xPct: 89, yPct: 81 },
  skill1: { xPct: 77, yPct: 84 },
  skill2: { xPct: 79, yPct: 68 },
  skill3: { xPct: 89, yPct: 63 },
  block: { xPct: 67, yPct: 84 },
  dash: { xPct: 69, yPct: 68 },
  rage: { xPct: 89, yPct: 47 }
};
var DEFAULT_TOUCH_CONTROLS = {
  moveMode: "joystick",
  buttonScale: 0.9,
  joystickScale: 0.92,
  opacity: 0.84,
  positions: { ...DEFAULT_TOUCH_POSITIONS },
  individualScales: {}
};
var DEFAULT_SETTINGS = {
  p1Keys: { ...DEFAULT_P1_KEYS },
  p2Keys: { ...DEFAULT_P2_KEYS },
  combatEffects: true,
  cameraShake: true,
  screenFlash: true,
  rageEnabled: true,
  weatherEffectsEnabled: true,
  soundEnabled: true,
  musicVolume: 0.45,
  sfxVolume: 0.7,
  graphicsQuality: "high",
  showFps: false,
  touchControls: structuredClone(DEFAULT_TOUCH_CONTROLS)
};
var STARTER_CHARACTER_IDS = [
  "doraemon",
  "baoc",
  "ninja",
  "bo_chien_binh",
  "mahoraga",
  "steve"
];
var DEFAULT_SAVE_DATA = {
  coins: 0,
  unlockedCharacters: [...STARTER_CHARACTER_IDS],
  characterLevels: {},
  unlockedAccessories: [],
  accessoryLevels: {},
  equippedP1Accessories: [],
  equippedP2Accessories: [],
  settings: DEFAULT_SETTINGS,
  stats: {
    matchesPlayed: 0,
    matchesWon: 0,
    totalKills: 0,
    highestCombo: 0,
    totalDamageDealt: 0,
    totalCrits: 0,
    totalCoinsEarned: 0,
    unlockedAchievements: [],
    expertWinsByChar: {},
    expertWins: 0,
    bossExpertWins: 0,
    characterUpgradeProgress: {}
  },
  missions: createInitialMissionState(),
  redeemedCodes: [],
  dailyWheel: {
    lastSpinDate: "",
    totalSpins: 0,
    history: []
  },
  ownedSkins: [],
  equippedSkins: {},
  skinTickets: 1,
  skinGachaPity: 0,
  skinGachaLegendaryPity: 0,
  unlockedTitles: ["title_rookie"],
  equippedTitle: "title_rookie",
  profileHidden: false,
  rankPoints: RANK_BALANCE.INITIAL_POINTS,
  fastestRaidMs: null,
  charMatchStats: {},
  recentMatches: []
};

// server/db.ts
var DEFAULT_WHATS_NEW_GIFTCODES = [
  { code: "TAMBIETTITANVAMRBIT", reward: "300 Xu" },
  { code: "UPDATE7VUIVE", reward: "300 Xu" }
];
var DEFAULT_WHATS_NEW = {
  version: "UPDATE 8.0 \u2014 H\u1EAEC \u0110\u1EBE RAID",
  subtitle: "Co-op Raid Boss 4 Phase \u2022 Skin Gacha \u2022 Rank Canvas \u2022 Profile C\xF4ng Khai",
  updatedAt: 0,
  sections: [
    {
      badge: "M\u1EDAI NH\u1EA4T",
      badgeColor: "rose",
      title: "Boss H\u1EAFc \u0110\u1EBF H\u01B0 Kh\xF4ng (4 Phase) & Co-op Raid Boss 2\u20134P",
      items: [
        "Boss \u0111\u1ED9c l\u1EADp H\u1EAFc \u0110\u1EBF H\u01B0 Kh\xF4ng s\u1EDF h\u1EEFu 4 giai \u0111o\u1EA1n theo m\u1ED1c HP (100% / 75% / 45% / 20%) c\xF9ng 12 k\u1EF9 n\u0103ng c\xF3 v\xF9ng c\u1EA3nh b\xE1o n\xE9 \u0111\xF2n.",
        "Co-op Raid Boss 2\u20134 ng\u01B0\u1EDDi online: c\u01A1 ch\u1EBF ph\xE1 Tr\u1EE5 H\u01B0 Kh\xF4ng, chia s\xE1t th\u01B0\u01A1ng D\u1EA5u \u1EA4n Ph\xE1n Quy\u1EBFt, C\u1EE9u \u0110\u1ED3ng \u0110\u1ED9i khi g\u1EE5c ng\xE3, t\xEDnh Aggro & Enrage.",
        "Th\u01B0\u1EDFng Raid chia c\xF4ng b\u1EB1ng theo \u0111\xF3ng g\xF3p s\xE1t th\u01B0\u01A1ng, c\u01A1 ch\u1EBF, h\u1ED7 tr\u1EE3 & s\u1ED1ng s\xF3t (tr\u1EA7n t\u1ED1i \u0111a 60%/ng\u01B0\u1EDDi, m\xE1y ch\u1EE7 x\xE1c th\u1EF1c)."
      ]
    },
    {
      badge: "SKIN & GACHA",
      badgeColor: "amber",
      title: "H\u1EC7 Th\u1ED1ng Skin Nh\xE2n V\u1EADt & Gacha V\xE9 Nhi\u1EC7m V\u1EE5",
      items: [
        "M\u1ED7i nh\xE2n v\u1EADt c\xF3 4 b\u1ED9 skin \u0111\u1ED5i b\u1EA3ng m\xE0u (Common 1\u20132%, Rare 3\u20134%, Epic 5\u20136%, Legendary 7\u20138% buff \u0111\u01A1n l\u1EBB, kh\xF4ng c\u1ED9ng d\u1ED3n).",
        "Ho\xE0n th\xE0nh nhi\u1EC7m v\u1EE5 ng\xE0y/tu\u1EA7n \u0111\u1EC3 nh\u1EADn V\xE9 Gacha Skin v\xE0 ki\u1EC3m tra s\u1EDF h\u1EEFu tr\u1EF1c ti\u1EBFp tr\xEAn server khi v\xE0o ph\xF2ng Online."
      ]
    },
    {
      badge: "RANK & PROFILE",
      badgeColor: "sky",
      title: "B\u1EA3ng X\u1EBFp H\u1EA1ng, Huy Hi\u1EC7u Rank Canvas & H\u1ED3 S\u01A1 C\xF4ng Khai",
      items: [
        "6 b\u1EADc Rank (\u0110\u1ED3ng \u2192 Huy\u1EC1n Tho\u1EA1i) v\u1EBD tr\u1EF1c ti\u1EBFp b\u1EB1ng Canvas c\xF9ng 5 b\u1EA3ng x\u1EBFp h\u1EA1ng Tu\u1EA7n / M\xF9a / M\u1ECDi th\u1EDDi \u0111\u1EA1i.",
        "Th\xE0nh t\xEDch Expert Ho\xE0n H\u1EA3o & M\xE1u Th\u1EA5p k\xE8m Danh hi\u1EC7u \u0111\u1ED9c quy\u1EC1n, \u0111\u1ED3ng b\u1ED9 h\u1ED3 s\u01A1 \u0111a thi\u1EBFt b\u1ECB & ch\u1EBF \u0111\u1ED9 \u1EA9n profile."
      ]
    }
  ],
  giftTitle: "Giftcode Qu\xE0 T\u1EB7ng (T\u1ED5ng 600 Xu)",
  giftSubtitle: "Nh\u1EADp t\u1EA1i m\u1EE5c Credits \u0111\u1EC3 nh\u1EADn ngay 300 Xu m\u1ED7i m\xE3!",
  giftCodes: DEFAULT_WHATS_NEW_GIFTCODES.map((g) => ({ ...g }))
};
var SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1e3;
var SAVE_DEBOUNCE_MS = 400;
var MAX_SESSIONS_PER_USER = 10;
var MAX_MESSAGES_PER_CONVERSATION = 100;
var dbState = {
  version: 1,
  users: [],
  sessions: [],
  giftCodes: [],
  events: { x2CoinBoost: false, updatedAt: 0 },
  directMessages: {},
  whatsNew: DEFAULT_WHATS_NEW
};
var usersById = /* @__PURE__ */ new Map();
var usersByLower = /* @__PURE__ */ new Map();
var sessionsByHash = /* @__PURE__ */ new Map();
var giftCodesByCode = /* @__PURE__ */ new Map();
var directMessagesByPair = /* @__PURE__ */ new Map();
var issuedMatchTokens = /* @__PURE__ */ new Map();
function getCurrentWeekKey(now = Date.now()) {
  const d = new Date(now);
  const utc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 864e5 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}
function getCurrentSeasonKey(now = Date.now()) {
  const d = new Date(now);
  const q = Math.floor(d.getUTCMonth() / 3) + 1;
  return `${d.getUTCFullYear()}-S${q}`;
}
function emptyPeriodBucket() {
  return { wins: 0, rankPoints: 0, highestCombo: 0, fastestRaidMs: null, achievements: 0 };
}
function ensureUserPeriodKeys(user, now = Date.now()) {
  const wk = getCurrentWeekKey(now);
  const sk = getCurrentSeasonKey(now);
  if (!user.periodStats || typeof user.periodStats !== "object") {
    user.periodStats = { weekKey: wk, week: emptyPeriodBucket(), seasonKey: sk, season: emptyPeriodBucket() };
    return;
  }
  if (user.periodStats.weekKey !== wk) {
    user.periodStats.weekKey = wk;
    user.periodStats.week = emptyPeriodBucket();
  }
  if (user.periodStats.seasonKey !== sk) {
    user.periodStats.seasonKey = sk;
    user.periodStats.season = emptyPeriodBucket();
  }
}
var AUTO_BACKUP_INTERVAL_MS = 10 * 60 * 1e3;
var MAX_AUTO_BACKUPS = 12;
var saveTimer = null;
var dirty = false;
var shutdownHooked = false;
var lastAutoBackupAt = 0;
function getDataDir() {
  const raw = (process.env.DATA_DIR || process.env.FRX_DATA_DIR)?.trim();
  if (raw) {
    return path.resolve(raw);
  }
  return path.resolve(process.cwd(), "data");
}
function getDbPath() {
  return path.join(getDataDir(), "db.json");
}
function getBackupDir() {
  return path.join(getDataDir(), "backups");
}
function listBackupFiles() {
  const dir = getBackupDir();
  if (!fs.existsSync(dir)) return [];
  try {
    return fs.readdirSync(dir).filter((name) => name.endsWith(".json")).map((name) => {
      const fullPath = path.join(dir, name);
      const st = fs.statSync(fullPath);
      return { name, fullPath, mtimeMs: st.mtimeMs, size: st.size };
    }).filter((item) => item.size > 0).sort((a, b) => b.mtimeMs - a.mtimeMs);
  } catch {
    return [];
  }
}
function writeSnapshotBackup(prefix = "db", serialized) {
  try {
    const backupDir = getBackupDir();
    fs.mkdirSync(backupDir, { recursive: true });
    const iso = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-");
    const targetPath = path.join(backupDir, `${prefix}-${iso}.json`);
    const content = serialized ?? JSON.stringify(dbState, null, 2);
    fs.writeFileSync(targetPath, content, "utf8");
    const autoBackups = listBackupFiles().filter((b) => b.name.startsWith("db-"));
    for (const stale of autoBackups.slice(MAX_AUTO_BACKUPS)) {
      try {
        fs.unlinkSync(stale.fullPath);
      } catch {
      }
    }
  } catch (err) {
    console.error("Failed to write backup snapshot:", err);
  }
}
var VALID_CHARACTER_IDS = new Set(CHARACTERS.map((c) => c.id));
var VALID_ACCESSORY_IDS = new Set(ACCESSORIES.map((a) => a.id));
function sanitizeUserStats(rawStats, fallbackWins = 0, fallbackLosses = 0, fallbackCombo = 0, fallbackAchievements = []) {
  const safeNum = (v, fallback = 0) => typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : fallback;
  const expertWinsByChar = {};
  if (rawStats?.expertWinsByChar && typeof rawStats.expertWinsByChar === "object") {
    for (const [k, v] of Object.entries(rawStats.expertWinsByChar)) {
      const n = Number(v);
      if (typeof k === "string" && VALID_CHARACTER_IDS.has(k) && Number.isFinite(n) && n > 0) {
        expertWinsByChar[k] = Math.floor(n);
      }
    }
  }
  const characterUpgradeProgress = {};
  if (rawStats?.characterUpgradeProgress && typeof rawStats.characterUpgradeProgress === "object") {
    for (const [k, rawEntry] of Object.entries(rawStats.characterUpgradeProgress)) {
      if (typeof k !== "string" || !VALID_CHARACTER_IDS.has(k) || !rawEntry || typeof rawEntry !== "object") continue;
      const e = rawEntry;
      characterUpgradeProgress[k] = {
        winsNormalPlus: safeNum(e.winsNormalPlus, 0),
        winsHardPlus: safeNum(e.winsHardPlus, 0),
        winsExpert: safeNum(e.winsExpert, 0),
        kills: safeNum(e.kills, 0),
        damageDealt: safeNum(e.damageDealt, 0),
        skillsUsed: safeNum(e.skillsUsed, 0),
        rageUsed: safeNum(e.rageUsed, 0),
        bestCombo: safeNum(e.bestCombo, 0),
        critsLanded: safeNum(e.critsLanded, 0),
        blocksLanded: safeNum(e.blocksLanded, 0),
        flawlessHardPlus: safeNum(e.flawlessHardPlus, 0),
        bossWins: safeNum(e.bossWins, 0)
      };
    }
  }
  const ach = Array.from(
    /* @__PURE__ */ new Set([
      ...fallbackAchievements,
      ...Array.isArray(rawStats?.unlockedAchievements) ? rawStats.unlockedAchievements.filter((id) => typeof id === "string") : []
    ])
  );
  return {
    matchesPlayed: Math.max(safeNum(rawStats?.matchesPlayed, 0), fallbackWins + fallbackLosses),
    matchesWon: Math.max(safeNum(rawStats?.matchesWon, 0), fallbackWins),
    totalKills: safeNum(rawStats?.totalKills, 0),
    highestCombo: Math.max(safeNum(rawStats?.highestCombo, 0), fallbackCombo),
    totalDamageDealt: safeNum(rawStats?.totalDamageDealt, 0),
    totalCrits: safeNum(rawStats?.totalCrits, 0),
    totalCoinsEarned: safeNum(rawStats?.totalCoinsEarned, 0),
    unlockedAchievements: ach,
    expertWinsByChar,
    expertWins: safeNum(rawStats?.expertWins, 0),
    bossExpertWins: safeNum(rawStats?.bossExpertWins, 0),
    characterUpgradeProgress
  };
}
function sanitizeDailyWheel(rawWheel) {
  const lastSpinDate = rawWheel && typeof rawWheel.lastSpinDate === "string" ? rawWheel.lastSpinDate.slice(0, 20) : "";
  const totalSpins = typeof rawWheel?.totalSpins === "number" && Number.isFinite(rawWheel.totalSpins) ? Math.max(0, Math.floor(rawWheel.totalSpins)) : 0;
  const history = Array.isArray(rawWheel?.history) ? rawWheel.history.filter(
    (h) => Boolean(h) && typeof h.date === "string" && typeof h.rewardId === "string" && typeof h.label === "string"
  ).slice(0, 12) : [];
  return { lastSpinDate, totalSpins, history };
}
function getConversationKey(userA, userB) {
  return userA < userB ? `${userA}:${userB}` : `${userB}:${userA}`;
}
function rebuildIndexes() {
  usersById.clear();
  usersByLower.clear();
  sessionsByHash.clear();
  giftCodesByCode.clear();
  directMessagesByPair.clear();
  const now = Date.now();
  const validUserIds = /* @__PURE__ */ new Set();
  const cleanUsers = [];
  for (const rawUser of dbState.users) {
    if (!rawUser || typeof rawUser.id !== "string" || typeof rawUser.username !== "string" || typeof rawUser.passwordHash !== "string") {
      continue;
    }
    const lower = rawUser.username.toLowerCase();
    if (usersById.has(rawUser.id) || usersByLower.has(lower)) {
      continue;
    }
    const sanitizePeriodBucket = (rawB) => ({
      wins: Number.isFinite(rawB?.wins) ? Math.max(0, Math.floor(Number(rawB?.wins))) : 0,
      rankPoints: Number.isFinite(rawB?.rankPoints) ? Math.max(0, Math.floor(Number(rawB?.rankPoints))) : 0,
      highestCombo: Number.isFinite(rawB?.highestCombo) ? Math.max(0, Math.floor(Number(rawB?.highestCombo))) : 0,
      fastestRaidMs: Number.isFinite(rawB?.fastestRaidMs) && Number(rawB?.fastestRaidMs) > 0 ? Math.floor(Number(rawB?.fastestRaidMs)) : null,
      achievements: Number.isFinite(rawB?.achievements) ? Math.max(0, Math.floor(Number(rawB?.achievements))) : 0
    });
    const ownedSkins = sanitizeOwnedSkins(rawUser.ownedSkins);
    const cleanRecentMatches = Array.isArray(rawUser.recentMatches) ? rawUser.recentMatches.filter((m) => Boolean(m && typeof m.id === "string" && typeof m.charId === "string")).slice(0, 20) : [];
    const cleanCharStats = {};
    if (rawUser.charStats && typeof rawUser.charStats === "object") {
      for (const [cid, st] of Object.entries(rawUser.charStats)) {
        if (typeof cid === "string" && st && typeof st === "object") {
          cleanCharStats[cid] = {
            matches: Math.max(0, Math.floor(Number(st.matches) || 0)),
            wins: Math.max(0, Math.floor(Number(st.wins) || 0))
          };
        }
      }
    }
    const unlockedTitles = Array.from(
      /* @__PURE__ */ new Set([
        "title_rookie",
        ...Array.isArray(rawUser.unlockedTitles) ? rawUser.unlockedTitles.filter((t) => typeof t === "string" && Boolean(getTitleById(t))) : []
      ])
    );
    const equippedTitle = typeof rawUser.equippedTitle === "string" && (rawUser.equippedTitle === "" || unlockedTitles.includes(rawUser.equippedTitle)) ? rawUser.equippedTitle : "title_rookie";
    const unlockedCharacters = Array.from(
      /* @__PURE__ */ new Set([
        ...STARTER_CHARACTER_IDS,
        ...Array.isArray(rawUser.unlockedCharacters) ? rawUser.unlockedCharacters.filter((id) => typeof id === "string" && VALID_CHARACTER_IDS.has(id)) : []
      ])
    );
    const characterLevels = {};
    const rawCharLevels = rawUser.characterLevels && typeof rawUser.characterLevels === "object" ? rawUser.characterLevels : {};
    for (const cid of unlockedCharacters) {
      const lvl = Number(rawCharLevels[cid]);
      characterLevels[cid] = Number.isFinite(lvl) ? Math.max(1, Math.min(MAX_CHARACTER_LEVEL, Math.floor(lvl))) : 1;
    }
    const unlockedAccessories = Array.isArray(rawUser.unlockedAccessories) ? Array.from(
      new Set(
        rawUser.unlockedAccessories.filter(
          (id) => typeof id === "string" && VALID_ACCESSORY_IDS.has(id)
        )
      )
    ) : [];
    const accessoryLevels = {};
    const rawAccLevels = rawUser.accessoryLevels && typeof rawUser.accessoryLevels === "object" ? rawUser.accessoryLevels : {};
    for (const aid of unlockedAccessories) {
      const lvl = Number(rawAccLevels[aid]);
      accessoryLevels[aid] = Number.isFinite(lvl) ? Math.max(1, Math.min(MAX_ACCESSORY_LEVEL, Math.floor(lvl))) : 1;
    }
    const equippedP1Accessories = Array.isArray(rawUser.equippedP1Accessories) ? Array.from(
      new Set(
        rawUser.equippedP1Accessories.filter(
          (id) => typeof id === "string" && unlockedAccessories.includes(id)
        )
      )
    ).slice(0, 2) : [];
    const equippedP2Accessories = Array.isArray(rawUser.equippedP2Accessories) ? Array.from(
      new Set(
        rawUser.equippedP2Accessories.filter(
          (id) => typeof id === "string" && unlockedAccessories.includes(id)
        )
      )
    ).slice(0, 2) : [];
    const wins = Number.isFinite(rawUser.wins) ? Math.max(0, Math.floor(rawUser.wins)) : 0;
    const losses = Number.isFinite(rawUser.losses) ? Math.max(0, Math.floor(rawUser.losses)) : 0;
    const highestCombo = Number.isFinite(rawUser.highestCombo) ? Math.max(0, Math.floor(rawUser.highestCombo)) : 0;
    const unlockedAchievements = Array.isArray(rawUser.unlockedAchievements) ? Array.from(new Set(rawUser.unlockedAchievements.filter((a) => typeof a === "string"))) : [];
    const sanitizedStats = sanitizeUserStats(
      rawUser.stats,
      wins,
      losses,
      highestCombo,
      unlockedAchievements
    );
    const user = {
      id: rawUser.id,
      username: rawUser.username,
      usernameLower: lower,
      passwordHash: rawUser.passwordHash,
      createdAt: Number.isFinite(rawUser.createdAt) ? rawUser.createdAt : now,
      friends: Array.isArray(rawUser.friends) ? Array.from(new Set(rawUser.friends.filter((x) => typeof x === "string"))) : [],
      incomingRequests: Array.isArray(rawUser.incomingRequests) ? Array.from(
        new Set(rawUser.incomingRequests.filter((x) => typeof x === "string"))
      ) : [],
      outgoingRequests: Array.isArray(rawUser.outgoingRequests) ? Array.from(
        new Set(rawUser.outgoingRequests.filter((x) => typeof x === "string"))
      ) : [],
      coins: Number.isFinite(rawUser.coins) ? Math.max(0, Math.floor(rawUser.coins)) : 120,
      rankPoints: Number.isFinite(rawUser.rankPoints) ? Math.max(0, Math.floor(rawUser.rankPoints)) : RANK_BALANCE.INITIAL_POINTS,
      profileHidden: Boolean(rawUser.profileHidden),
      equippedTitle,
      unlockedTitles,
      ownedSkins,
      equippedSkins: sanitizeEquippedSkins(rawUser.equippedSkins, ownedSkins),
      skinTickets: Number.isFinite(rawUser.skinTickets) ? Math.max(0, Math.floor(rawUser.skinTickets)) : 1,
      skinGachaPity: Number.isFinite(rawUser.skinGachaPity) ? Math.max(0, Math.floor(rawUser.skinGachaPity)) : 0,
      skinGachaLegendaryPity: Number.isFinite(rawUser.skinGachaLegendaryPity) ? Math.max(0, Math.floor(rawUser.skinGachaLegendaryPity)) : 0,
      unlockedAchievements: sanitizedStats.unlockedAchievements,
      fastestRaidMs: Number.isFinite(rawUser.fastestRaidMs) && Number(rawUser.fastestRaidMs) > 0 ? Math.floor(Number(rawUser.fastestRaidMs)) : null,
      highestCombo: sanitizedStats.highestCombo,
      wins,
      losses,
      unlockedCharacters,
      characterLevels,
      unlockedAccessories,
      accessoryLevels,
      equippedP1Accessories,
      equippedP2Accessories,
      stats: sanitizedStats,
      missions: syncMissionPeriods(rawUser.missions),
      redeemedCodes: Array.isArray(rawUser.redeemedCodes) ? Array.from(new Set(rawUser.redeemedCodes.filter((c) => typeof c === "string"))) : [],
      dailyWheel: sanitizeDailyWheel(rawUser.dailyWheel),
      charStats: cleanCharStats,
      recentMatches: cleanRecentMatches,
      periodStats: {
        weekKey: typeof rawUser.periodStats?.weekKey === "string" ? rawUser.periodStats.weekKey : getCurrentWeekKey(now),
        week: sanitizePeriodBucket(rawUser.periodStats?.week),
        seasonKey: typeof rawUser.periodStats?.seasonKey === "string" ? rawUser.periodStats.seasonKey : getCurrentSeasonKey(now),
        season: sanitizePeriodBucket(rawUser.periodStats?.season)
      }
    };
    ensureUserPeriodKeys(user, now);
    cleanUsers.push(user);
    usersById.set(user.id, user);
    usersByLower.set(user.usernameLower, user);
    validUserIds.add(user.id);
  }
  const cleanSessions = [];
  for (const rawSess of dbState.sessions) {
    if (!rawSess || typeof rawSess.tokenHash !== "string" || typeof rawSess.userId !== "string" || !validUserIds.has(rawSess.userId)) {
      continue;
    }
    if (!Number.isFinite(rawSess.expiresAt) || rawSess.expiresAt <= now) {
      continue;
    }
    const sess = {
      tokenHash: rawSess.tokenHash,
      userId: rawSess.userId,
      createdAt: Number.isFinite(rawSess.createdAt) ? rawSess.createdAt : now,
      expiresAt: rawSess.expiresAt
    };
    cleanSessions.push(sess);
    sessionsByHash.set(sess.tokenHash, sess);
  }
  const cleanGiftCodes = [];
  for (const rawGift of dbState.giftCodes || []) {
    if (!rawGift || typeof rawGift.code !== "string") continue;
    const code = rawGift.code.trim().toUpperCase();
    if (!code || giftCodesByCode.has(code)) continue;
    const coins = Number.isFinite(rawGift.coins) ? Math.max(0, Math.min(1e6, Math.floor(rawGift.coins))) : 0;
    const unlockCharacters = Array.isArray(rawGift.unlockCharacters) ? Array.from(
      new Set(rawGift.unlockCharacters.filter((x) => typeof x === "string"))
    ) : [];
    const unlockAccessories = Array.isArray(rawGift.unlockAccessories) ? Array.from(
      new Set(rawGift.unlockAccessories.filter((x) => typeof x === "string"))
    ) : [];
    const maxUses = Number.isFinite(rawGift.maxUses) ? Math.max(0, Math.min(1e5, Math.floor(rawGift.maxUses))) : 0;
    const usedCount = Number.isFinite(rawGift.usedCount) ? Math.max(0, Math.floor(rawGift.usedCount)) : 0;
    const entry = {
      code,
      coins,
      unlockCharacters,
      unlockAccessories,
      maxUses,
      usedCount,
      createdAt: Number.isFinite(rawGift.createdAt) ? rawGift.createdAt : now
    };
    cleanGiftCodes.push(entry);
    giftCodesByCode.set(code, entry);
  }
  const cleanEvents = {
    x2CoinBoost: Boolean(dbState.events?.x2CoinBoost),
    updatedAt: Number.isFinite(dbState.events?.updatedAt) ? Number(dbState.events?.updatedAt) : 0
  };
  const cleanDirectMessages = {};
  const rawDmObj = dbState.directMessages;
  if (rawDmObj && typeof rawDmObj === "object") {
    for (const [, rawList] of Object.entries(rawDmObj)) {
      if (!Array.isArray(rawList)) continue;
      for (const rawMsg of rawList) {
        if (!rawMsg || typeof rawMsg.id !== "string" || typeof rawMsg.fromId !== "string" || typeof rawMsg.toId !== "string" || typeof rawMsg.text !== "string") {
          continue;
        }
        if (!validUserIds.has(rawMsg.fromId) || !validUserIds.has(rawMsg.toId) || rawMsg.fromId === rawMsg.toId) {
          continue;
        }
        const key = getConversationKey(rawMsg.fromId, rawMsg.toId);
        if (!cleanDirectMessages[key]) {
          cleanDirectMessages[key] = [];
        }
        cleanDirectMessages[key].push({
          id: rawMsg.id,
          fromId: rawMsg.fromId,
          toId: rawMsg.toId,
          text: rawMsg.text.slice(0, 300),
          createdAt: Number.isFinite(rawMsg.createdAt) ? rawMsg.createdAt : now,
          readByRecipient: Boolean(rawMsg.readByRecipient)
        });
      }
    }
    for (const [key, list] of Object.entries(cleanDirectMessages)) {
      list.sort((a, b) => a.createdAt - b.createdAt);
      const trimmed = list.slice(-MAX_MESSAGES_PER_CONVERSATION);
      cleanDirectMessages[key] = trimmed;
      directMessagesByPair.set(key, trimmed);
    }
  }
  const rawWn = dbState.whatsNew;
  const sanitizeWnGiftCodes = (rawList) => {
    if (!Array.isArray(rawList)) {
      return DEFAULT_WHATS_NEW_GIFTCODES.map((g) => ({ ...g }));
    }
    const out = [];
    const seen = /* @__PURE__ */ new Set();
    for (const item of rawList) {
      if (!item || typeof item !== "object") continue;
      const obj = item;
      const code = typeof obj.code === "string" ? obj.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 32) : "";
      if (!code || seen.has(code)) continue;
      seen.add(code);
      const reward = typeof obj.reward === "string" && obj.reward.trim() ? obj.reward.trim().slice(0, 60) : "Qu\xE0 t\u1EB7ng";
      out.push({ code, reward });
      if (out.length >= 12) break;
    }
    return out;
  };
  const cleanWhatsNew = rawWn && typeof rawWn === "object" && Array.isArray(rawWn.sections) && rawWn.sections.length > 0 ? {
    version: typeof rawWn.version === "string" && rawWn.version.trim() ? rawWn.version.trim().slice(0, 60) : DEFAULT_WHATS_NEW.version,
    subtitle: typeof rawWn.subtitle === "string" && rawWn.subtitle.trim() ? rawWn.subtitle.trim().slice(0, 120) : DEFAULT_WHATS_NEW.subtitle,
    updatedAt: Number.isFinite(rawWn.updatedAt) ? Number(rawWn.updatedAt) : 0,
    sections: rawWn.sections.slice(0, 6).map((s) => ({
      badge: typeof s.badge === "string" ? s.badge.slice(0, 20) : "M\u1EDAI",
      badgeColor: s.badgeColor === "amber" || s.badgeColor === "sky" || s.badgeColor === "emerald" || s.badgeColor === "rose" ? s.badgeColor : "amber",
      title: typeof s.title === "string" ? s.title.slice(0, 80) : "C\u1EADp nh\u1EADt m\u1EDBi",
      items: Array.isArray(s.items) ? s.items.filter((x) => typeof x === "string").slice(0, 8).map((x) => x.slice(0, 220)) : []
    })),
    giftTitle: typeof rawWn.giftTitle === "string" && rawWn.giftTitle.trim() ? rawWn.giftTitle.trim().slice(0, 80) : DEFAULT_WHATS_NEW.giftTitle,
    giftSubtitle: typeof rawWn.giftSubtitle === "string" && rawWn.giftSubtitle.trim() ? rawWn.giftSubtitle.trim().slice(0, 140) : DEFAULT_WHATS_NEW.giftSubtitle,
    giftCodes: sanitizeWnGiftCodes(rawWn.giftCodes)
  } : DEFAULT_WHATS_NEW;
  dbState = {
    version: 1,
    users: cleanUsers,
    sessions: cleanSessions,
    giftCodes: cleanGiftCodes,
    events: cleanEvents,
    directMessages: cleanDirectMessages,
    whatsNew: cleanWhatsNew
  };
}
function flushDbSync(forceBackup = false) {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (!dirty && !forceBackup) return;
  const dataDir = getDataDir();
  const dbPath = getDbPath();
  const tmpPath = `${dbPath}.tmp`;
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    const serialized = JSON.stringify(dbState, null, 2);
    if (dirty) {
      fs.writeFileSync(tmpPath, serialized, "utf8");
      fs.renameSync(tmpPath, dbPath);
      dirty = false;
    }
    const now = Date.now();
    if (dbState.users.length > 0 && (forceBackup || now - lastAutoBackupAt >= AUTO_BACKUP_INTERVAL_MS)) {
      lastAutoBackupAt = now;
      writeSnapshotBackup("db", serialized);
    }
  } catch (err) {
    console.error("Failed to write db.json:", err);
  }
}
function scheduleSave() {
  dirty = true;
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    flushDbSync();
  }, SAVE_DEBOUNCE_MS);
}
function parseDbPayload(raw) {
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object") return null;
  return {
    version: 1,
    users: Array.isArray(parsed.users) ? parsed.users : [],
    sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    giftCodes: Array.isArray(parsed.giftCodes) ? parsed.giftCodes : [],
    events: parsed.events && typeof parsed.events === "object" ? parsed.events : { x2CoinBoost: false, updatedAt: 0 },
    directMessages: parsed.directMessages && typeof parsed.directMessages === "object" ? parsed.directMessages : {},
    whatsNew: parsed.whatsNew && typeof parsed.whatsNew === "object" ? parsed.whatsNew : DEFAULT_WHATS_NEW
  };
}
function tryRecoverFromBackup() {
  const backups = listBackupFiles();
  for (const b of backups) {
    try {
      const raw = fs.readFileSync(b.fullPath, "utf8");
      const parsed = parseDbPayload(raw);
      if (parsed && parsed.users.length > 0) {
        console.warn(`Recovered database from backup: ${b.name} (${parsed.users.length} users)`);
        return parsed;
      }
    } catch {
    }
  }
  return null;
}
function loadDb() {
  const dataDir = getDataDir();
  const dbPath = getDbPath();
  fs.mkdirSync(dataDir, { recursive: true });
  let loaded = null;
  if (fs.existsSync(dbPath)) {
    try {
      const raw = fs.readFileSync(dbPath, "utf8");
      loaded = parseDbPayload(raw);
    } catch (err) {
      console.error("Could not parse db.json, attempting backup recovery:", err);
      loaded = tryRecoverFromBackup();
      if (loaded) dirty = true;
    }
  } else {
    loaded = tryRecoverFromBackup();
    if (loaded) {
      dirty = true;
    }
  }
  if (loaded) {
    dbState = loaded;
  } else {
    dbState = {
      version: 1,
      users: [],
      sessions: [],
      giftCodes: [],
      events: { x2CoinBoost: false, updatedAt: 0 },
      directMessages: {},
      whatsNew: DEFAULT_WHATS_NEW
    };
    dirty = true;
  }
  rebuildIndexes();
  if (dirty) {
    flushDbSync();
  }
  if (!shutdownHooked) {
    shutdownHooked = true;
    const handleExit = (signal) => {
      flushDbSync(true);
      process.exit(signal === "SIGINT" ? 130 : 0);
    };
    process.once("SIGINT", () => handleExit("SIGINT"));
    process.once("SIGTERM", () => handleExit("SIGTERM"));
  }
}
function getDbStorageInfo() {
  const dataDir = getDataDir();
  const dbPath = getDbPath();
  const backups = listBackupFiles();
  let dbSizeBytes = 0;
  try {
    if (fs.existsSync(dbPath)) {
      dbSizeBytes = fs.statSync(dbPath).size;
    }
  } catch {
    dbSizeBytes = 0;
  }
  return {
    dataDir,
    dbPath,
    backupDir: getBackupDir(),
    backupCount: backups.length,
    latestBackupAt: backups[0]?.mtimeMs ?? null,
    userCount: usersById.size,
    giftCodeCount: giftCodesByCode.size,
    dbSizeBytes,
    usingCustomDataDir: Boolean((process.env.DATA_DIR || process.env.FRX_DATA_DIR)?.trim())
  };
}
function exportDbSnapshotJson() {
  flushDbSync();
  return JSON.stringify(dbState, null, 2);
}
function restoreDbSnapshotFromJson(rawJson) {
  if (!rawJson || typeof rawJson !== "string") {
    return { ok: false, error: "D\u1EEF li\u1EC7u backup kh\xF4ng h\u1EE3p l\u1EC7." };
  }
  let parsed = null;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: "File JSON kh\xF4ng \u0111\xFAng \u0111\u1ECBnh d\u1EA1ng." };
  }
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.users)) {
    return { ok: false, error: "File backup thi\u1EBFu danh s\xE1ch t\xE0i kho\u1EA3n (users)." };
  }
  if (dbState.users.length > 0) {
    writeSnapshotBackup("pre-restore");
  }
  dbState = {
    version: 1,
    users: parsed.users,
    sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    giftCodes: Array.isArray(parsed.giftCodes) ? parsed.giftCodes : [],
    events: parsed.events && typeof parsed.events === "object" ? parsed.events : { x2CoinBoost: false, updatedAt: 0 },
    directMessages: parsed.directMessages && typeof parsed.directMessages === "object" ? parsed.directMessages : {},
    whatsNew: parsed.whatsNew && typeof parsed.whatsNew === "object" ? parsed.whatsNew : DEFAULT_WHATS_NEW
  };
  rebuildIndexes();
  dirty = true;
  flushDbSync(true);
  return {
    ok: true,
    usersRestored: usersById.size,
    giftCodesRestored: giftCodesByCode.size
  };
}
function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString("hex");
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(`${salt}:${derivedKey.toString("hex")}`);
    });
  });
}
function verifyPassword(password, storedHash) {
  return new Promise((resolve) => {
    const parts = storedHash.split(":");
    if (parts.length !== 2) {
      resolve(false);
      return;
    }
    const [salt, expectedHex] = parts;
    if (!salt || !expectedHex) {
      resolve(false);
      return;
    }
    const expectedBuf = Buffer.from(expectedHex, "hex");
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err || derivedKey.length !== expectedBuf.length) {
        resolve(false);
        return;
      }
      try {
        resolve(crypto.timingSafeEqual(derivedKey, expectedBuf));
      } catch {
        resolve(false);
      }
    });
  });
}
function hashSessionToken(rawToken) {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}
function getAccountCount() {
  return usersById.size;
}
function getUserById(userId) {
  return usersById.get(userId) || null;
}
function getUserByUsername(username) {
  return usersByLower.get(username.toLowerCase()) || null;
}
async function createUser(username, password) {
  const passwordHash = await hashPassword(password);
  const now = Date.now();
  const user = {
    id: crypto.randomUUID(),
    username,
    usernameLower: username.toLowerCase(),
    passwordHash,
    createdAt: now,
    friends: [],
    incomingRequests: [],
    outgoingRequests: [],
    coins: 120,
    rankPoints: RANK_BALANCE.INITIAL_POINTS,
    profileHidden: false,
    equippedTitle: "title_rookie",
    unlockedTitles: ["title_rookie"],
    ownedSkins: [],
    equippedSkins: {},
    skinTickets: 1,
    skinGachaPity: 0,
    skinGachaLegendaryPity: 0,
    unlockedAchievements: [],
    fastestRaidMs: null,
    highestCombo: 0,
    wins: 0,
    losses: 0,
    unlockedCharacters: [...STARTER_CHARACTER_IDS],
    characterLevels: {},
    unlockedAccessories: [],
    accessoryLevels: {},
    equippedP1Accessories: [],
    equippedP2Accessories: [],
    stats: {
      matchesPlayed: 0,
      matchesWon: 0,
      totalKills: 0,
      highestCombo: 0,
      totalDamageDealt: 0,
      totalCrits: 0,
      totalCoinsEarned: 0,
      unlockedAchievements: [],
      expertWinsByChar: {},
      expertWins: 0,
      bossExpertWins: 0,
      characterUpgradeProgress: {}
    },
    missions: createInitialMissionState(),
    redeemedCodes: [],
    dailyWheel: { lastSpinDate: "", totalSpins: 0, history: [] },
    charStats: {},
    recentMatches: [],
    periodStats: {
      weekKey: getCurrentWeekKey(now),
      week: emptyPeriodBucket(),
      seasonKey: getCurrentSeasonKey(now),
      season: emptyPeriodBucket()
    }
  };
  dbState.users.push(user);
  usersById.set(user.id, user);
  usersByLower.set(user.usernameLower, user);
  scheduleSave();
  return user;
}
function createSession(userId) {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const now = Date.now();
  const session = {
    tokenHash,
    userId,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS
  };
  dbState.sessions = dbState.sessions.filter((s) => s.expiresAt > now);
  const userSessions = dbState.sessions.filter((s) => s.userId === userId);
  if (userSessions.length >= MAX_SESSIONS_PER_USER) {
    userSessions.sort((a, b) => a.createdAt - b.createdAt);
    const toRemove = new Set(
      userSessions.slice(0, userSessions.length - MAX_SESSIONS_PER_USER + 1).map((s) => s.tokenHash)
    );
    dbState.sessions = dbState.sessions.filter((s) => !toRemove.has(s.tokenHash));
    for (const h of toRemove) {
      sessionsByHash.delete(h);
    }
  }
  dbState.sessions.push(session);
  sessionsByHash.set(tokenHash, session);
  scheduleSave();
  return { rawToken, session };
}
function findSessionByToken(rawToken) {
  if (!rawToken || typeof rawToken !== "string") return null;
  const tokenHash = hashSessionToken(rawToken);
  const session = sessionsByHash.get(tokenHash);
  if (!session) return null;
  const now = Date.now();
  if (session.expiresAt <= now) {
    sessionsByHash.delete(tokenHash);
    dbState.sessions = dbState.sessions.filter((s) => s.tokenHash !== tokenHash);
    scheduleSave();
    return null;
  }
  const user = usersById.get(session.userId);
  if (!user) {
    sessionsByHash.delete(tokenHash);
    dbState.sessions = dbState.sessions.filter((s) => s.tokenHash !== tokenHash);
    scheduleSave();
    return null;
  }
  return { session, user };
}
function deleteSessionByToken(rawToken) {
  if (!rawToken || typeof rawToken !== "string") return false;
  const tokenHash = hashSessionToken(rawToken);
  if (!sessionsByHash.has(tokenHash)) return false;
  sessionsByHash.delete(tokenHash);
  dbState.sessions = dbState.sessions.filter((s) => s.tokenHash !== tokenHash);
  scheduleSave();
  return true;
}
function getAllUsers() {
  return [...dbState.users].sort((a, b) => b.createdAt - a.createdAt);
}
function getEventsState() {
  if (!dbState.events) {
    dbState.events = { x2CoinBoost: false, updatedAt: 0 };
  }
  return { ...dbState.events };
}
function setX2CoinBoost(enabled) {
  dbState.events = {
    x2CoinBoost: Boolean(enabled),
    updatedAt: Date.now()
  };
  scheduleSave();
  return { ...dbState.events };
}
function getAllGiftCodes() {
  const list = dbState.giftCodes || [];
  return [...list].map((g) => ({
    ...g,
    unlockCharacters: [...g.unlockCharacters],
    unlockAccessories: [...g.unlockAccessories]
  })).sort((a, b) => b.createdAt - a.createdAt);
}
function getGiftCode(rawCode) {
  if (!rawCode || typeof rawCode !== "string") return null;
  const found = giftCodesByCode.get(rawCode.trim().toUpperCase());
  if (!found) return null;
  return {
    ...found,
    unlockCharacters: [...found.unlockCharacters],
    unlockAccessories: [...found.unlockAccessories]
  };
}
function upsertGiftCode(input) {
  const code = input.code.trim().toUpperCase();
  const existing = giftCodesByCode.get(code);
  const entry = {
    code,
    coins: Math.max(0, Math.min(1e6, Math.floor(input.coins))),
    unlockCharacters: Array.from(new Set(input.unlockCharacters)),
    unlockAccessories: Array.from(new Set(input.unlockAccessories)),
    maxUses: Math.max(0, Math.min(1e5, Math.floor(input.maxUses))),
    usedCount: existing ? existing.usedCount : 0,
    createdAt: existing ? existing.createdAt : Date.now()
  };
  if (!dbState.giftCodes) {
    dbState.giftCodes = [];
  }
  dbState.giftCodes = [entry, ...dbState.giftCodes.filter((g) => g.code !== code)];
  giftCodesByCode.set(code, entry);
  scheduleSave();
  return {
    ...entry,
    unlockCharacters: [...entry.unlockCharacters],
    unlockAccessories: [...entry.unlockAccessories]
  };
}
function deleteGiftCode(rawCode) {
  if (!rawCode || typeof rawCode !== "string") return false;
  const code = rawCode.trim().toUpperCase();
  if (!giftCodesByCode.has(code)) return false;
  giftCodesByCode.delete(code);
  dbState.giftCodes = (dbState.giftCodes || []).filter((g) => g.code !== code);
  scheduleSave();
  return true;
}
function incrementGiftCodeUsage(rawCode) {
  if (!rawCode || typeof rawCode !== "string") return null;
  const code = rawCode.trim().toUpperCase();
  const found = giftCodesByCode.get(code);
  if (!found) return null;
  found.usedCount += 1;
  scheduleSave();
  return {
    ...found,
    unlockCharacters: [...found.unlockCharacters],
    unlockAccessories: [...found.unlockAccessories]
  };
}
function getDirectMessages(userA, userB) {
  const key = getConversationKey(userA, userB);
  const list = directMessagesByPair.get(key) || [];
  return list.map((m) => ({ ...m }));
}
function appendDirectMessage(fromId, toId, text) {
  const key = getConversationKey(fromId, toId);
  const msg = {
    id: crypto.randomUUID(),
    fromId,
    toId,
    text,
    createdAt: Date.now(),
    readByRecipient: false
  };
  let list = directMessagesByPair.get(key);
  if (!list) {
    list = [];
    directMessagesByPair.set(key, list);
  }
  list.push(msg);
  if (list.length > MAX_MESSAGES_PER_CONVERSATION) {
    list.splice(0, list.length - MAX_MESSAGES_PER_CONVERSATION);
  }
  if (!dbState.directMessages) {
    dbState.directMessages = {};
  }
  dbState.directMessages[key] = list;
  scheduleSave();
  return { ...msg };
}
function markConversationRead(readerId, friendId) {
  const key = getConversationKey(readerId, friendId);
  const list = directMessagesByPair.get(key);
  if (!list || list.length === 0) return false;
  let changed = false;
  for (const m of list) {
    if (m.toId === readerId && m.fromId === friendId && !m.readByRecipient) {
      m.readByRecipient = true;
      changed = true;
    }
  }
  if (changed) {
    scheduleSave();
  }
  return changed;
}
function getDirectMessageSummary(userId) {
  const unreadByFriend = {};
  const lastMessages = {};
  for (const [, list] of directMessagesByPair.entries()) {
    if (list.length === 0) continue;
    const sample = list[0];
    if (sample.fromId !== userId && sample.toId !== userId) continue;
    const friendId = sample.fromId === userId ? sample.toId : sample.fromId;
    const last = list[list.length - 1];
    lastMessages[friendId] = {
      text: last.text,
      fromId: last.fromId,
      createdAt: last.createdAt
    };
    let unread = 0;
    for (const m of list) {
      if (m.toId === userId && !m.readByRecipient) {
        unread += 1;
      }
    }
    if (unread > 0) {
      unreadByFriend[friendId] = unread;
    }
  }
  return { unreadByFriend, lastMessages };
}
function getWhatsNewState() {
  return dbState.whatsNew || DEFAULT_WHATS_NEW;
}
function setWhatsNewState(next) {
  const cleanGiftCodes = [];
  if (Array.isArray(next.giftCodes)) {
    const seen = /* @__PURE__ */ new Set();
    for (const item of next.giftCodes) {
      if (!item || typeof item !== "object") continue;
      const code = typeof item.code === "string" ? item.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 32) : "";
      if (!code || seen.has(code)) continue;
      seen.add(code);
      const reward = typeof item.reward === "string" && item.reward.trim() ? item.reward.trim().slice(0, 60) : "Qu\xE0 t\u1EB7ng";
      cleanGiftCodes.push({ code, reward });
      if (cleanGiftCodes.length >= 12) break;
    }
  } else {
    cleanGiftCodes.push(...DEFAULT_WHATS_NEW_GIFTCODES.map((g) => ({ ...g })));
  }
  dbState.whatsNew = {
    version: next.version.trim().slice(0, 60) || DEFAULT_WHATS_NEW.version,
    subtitle: next.subtitle.trim().slice(0, 120) || DEFAULT_WHATS_NEW.subtitle,
    updatedAt: Date.now(),
    sections: next.sections.slice(0, 6).map((s) => ({
      badge: s.badge.trim().slice(0, 20) || "M\u1EDAI",
      badgeColor: s.badgeColor,
      title: s.title.trim().slice(0, 80) || "C\u1EADp nh\u1EADt m\u1EDBi",
      items: s.items.map((i) => i.trim().slice(0, 220)).filter(Boolean).slice(0, 8)
    })),
    giftTitle: typeof next.giftTitle === "string" && next.giftTitle.trim() ? next.giftTitle.trim().slice(0, 80) : "Giftcode Qu\xE0 T\u1EB7ng",
    giftSubtitle: typeof next.giftSubtitle === "string" && next.giftSubtitle.trim() ? next.giftSubtitle.trim().slice(0, 140) : "Nh\u1EADp t\u1EA1i m\u1EE5c Credits \u0111\u1EC3 nh\u1EADn ph\u1EA7n th\u01B0\u1EDFng m\u1ED7i m\xE3!",
    giftCodes: cleanGiftCodes
  };
  scheduleSave();
  return dbState.whatsNew;
}
function issueMatchVerificationToken(userId, roomCode) {
  const token = crypto.randomBytes(16).toString("hex");
  const now = Date.now();
  if (issuedMatchTokens.size > 2e3) {
    for (const [k, v] of issuedMatchTokens.entries()) {
      if (now - v.issuedAt > 45 * 60 * 1e3) issuedMatchTokens.delete(k);
    }
  }
  issuedMatchTokens.set(token, { issuedAt: now, userId, roomCode });
  return token;
}
function consumeMatchVerificationToken(token, userId) {
  if (!token || typeof token !== "string") return false;
  const entry = issuedMatchTokens.get(token);
  if (!entry) return false;
  if (entry.userId && userId && entry.userId !== userId) return false;
  if (Date.now() - entry.issuedAt > 60 * 60 * 1e3) {
    issuedMatchTokens.delete(token);
    return false;
  }
  issuedMatchTokens.delete(token);
  return true;
}
function getFavoriteCharFromStats(charStats) {
  let best = null;
  for (const [charId, st] of Object.entries(charStats)) {
    if (!st || st.matches <= 0) continue;
    if (!best || st.matches > best.matches || st.matches === best.matches && st.wins > best.wins) {
      best = {
        charId,
        matches: st.matches,
        wins: st.wins,
        winrate: Math.round(st.wins / Math.max(1, st.matches) * 100)
      };
    }
  }
  return best;
}
function toPublicPlayerProfile(user, isSelf = false) {
  const total = user.wins + user.losses;
  const winrate = total > 0 ? Math.round(user.wins / total * 100) : 0;
  if (user.profileHidden && !isSelf) {
    return {
      userId: user.id,
      username: user.username,
      profileHidden: true,
      rankPoints: user.rankPoints,
      equippedTitle: user.equippedTitle,
      wins: 0,
      losses: 0,
      winrate: 0,
      highestCombo: 0,
      fastestRaidMs: null,
      favoriteChar: null,
      unlockedAchievements: [],
      unlockedTitles: [],
      recentMatches: []
    };
  }
  return {
    userId: user.id,
    username: user.username,
    profileHidden: user.profileHidden,
    rankPoints: user.rankPoints,
    equippedTitle: user.equippedTitle,
    wins: user.wins,
    losses: user.losses,
    winrate,
    highestCombo: user.highestCombo,
    fastestRaidMs: user.fastestRaidMs,
    favoriteChar: getFavoriteCharFromStats(user.charStats),
    unlockedAchievements: [...user.unlockedAchievements],
    unlockedTitles: [...user.unlockedTitles],
    recentMatches: [...user.recentMatches]
  };
}
function getLeaderboardEntries(category, period) {
  const now = Date.now();
  const rows = [];
  for (const user of usersById.values()) {
    ensureUserPeriodKeys(user, now);
    const bucket = period === "week" ? user.periodStats.week : period === "season" ? user.periodStats.season : null;
    const wins = bucket ? bucket.wins : user.wins;
    const rankPoints = bucket ? bucket.rankPoints : user.rankPoints;
    const combo = bucket ? bucket.highestCombo : user.highestCombo;
    const raidMs = bucket ? bucket.fastestRaidMs : user.fastestRaidMs;
    const achCount = bucket ? bucket.achievements : user.unlockedAchievements.length;
    let score = 0;
    let scoreLabel = "";
    if (category === "rank") {
      score = rankPoints;
      scoreLabel = `${rankPoints} RP`;
    } else if (category === "wins") {
      score = wins;
      scoreLabel = `${wins} th\u1EAFng`;
    } else if (category === "raid_speed") {
      if (!raidMs || raidMs <= 0) continue;
      score = -raidMs;
      const sec = Math.floor(raidMs / 1e3);
      scoreLabel = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
    } else if (category === "combo") {
      score = combo;
      scoreLabel = `${combo} Hits`;
    } else {
      score = achCount;
      scoreLabel = `${achCount}/${ACHIEVEMENTS.length}`;
    }
    if (category !== "raid_speed" && score <= 0 && user.wins + user.losses === 0) continue;
    const fav = getFavoriteCharFromStats(user.charStats);
    rows.push({
      rank: 0,
      userId: user.id,
      username: user.username,
      rankPoints: user.rankPoints,
      equippedTitle: user.equippedTitle,
      score,
      scoreLabel,
      wins: user.wins,
      matchesPlayed: user.wins + user.losses,
      favoriteCharId: user.profileHidden ? void 0 : fav?.charId,
      profileHidden: user.profileHidden
    });
  }
  rows.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.rankPoints - a.rankPoints;
  });
  return rows.slice(0, 50).map((entry, idx) => ({
    ...entry,
    rank: idx + 1
  }));
}

// server/social.ts
import crypto2 from "crypto";
var USERNAME_REGEX = /^[A-Za-z0-9_]{3,16}$/;
var GIFTCODE_REGEX = /^[A-Za-z0-9_-]{3,32}$/;
var ADMIN_SECRET = "taodz";
var RESERVED_CODES = /* @__PURE__ */ new Set([
  "TAODZ",
  "MINHDZ",
  "LINXJXCV1NMJLMNT",
  "TAMBIETTITANVAMRBIT",
  "UPDATE7VUIVE",
  "UDP6"
]);
var MAX_FRIENDS = 100;
var MAX_PENDING_REQUESTS = 50;
var INVITE_COOLDOWN_MS = 8e3;
var PRESENCE_DEBOUNCE_MS = 800;
var connectedSockets = /* @__PURE__ */ new Set();
var adminSockets = /* @__PURE__ */ new Set();
var userSockets = /* @__PURE__ */ new Map();
var socketToUserId = /* @__PURE__ */ new Map();
var socketToRawToken = /* @__PURE__ */ new Map();
var socketPingMs = /* @__PURE__ */ new Map();
var rateBuckets = /* @__PURE__ */ new Map();
var inviteCooldowns = /* @__PURE__ */ new Map();
var presenceTimer = null;
function updateSocketPing(socketId, pingMs) {
  if (typeof pingMs === "number" && Number.isFinite(pingMs) && pingMs > 0 && pingMs < 9999) {
    socketPingMs.set(socketId, Math.round(pingMs));
  } else {
    socketPingMs.delete(socketId);
  }
}
function checkSlidingLimit(key, maxCount, windowMs) {
  const now = Date.now();
  const prev = rateBuckets.get(key) || [];
  const active = prev.filter((ts) => now - ts < windowMs);
  if (active.length >= maxCount) {
    rateBuckets.set(key, active);
    return false;
  }
  active.push(now);
  rateBuckets.set(key, active);
  return true;
}
function getClientIp(socket) {
  const fwd = socket.handshake.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim().length > 0) {
    return fwd.split(",")[0].trim();
  }
  if (Array.isArray(fwd) && fwd.length > 0) {
    return fwd[0].trim();
  }
  return socket.handshake.address || socket.id;
}
function getPresenceStats() {
  return {
    online: connectedSockets.size,
    accounts: getAccountCount()
  };
}
function getAuthenticatedUserBySocketId(socketId) {
  const uid = socketToUserId.get(socketId);
  if (!uid) return null;
  return getUserById(uid);
}
var VALID_CHAR_IDS = new Set(CHARACTERS.map((c) => c.id));
var VALID_ACC_IDS = new Set(ACCESSORIES.map((a) => a.id));
var activeSocialIo = null;
function emitCloudProfileToUser(userId) {
  if (!activeSocialIo) return;
  const user = getUserById(userId);
  if (!user) return;
  const sockets = userSockets.get(userId);
  if (!sockets || sockets.size === 0) return;
  const cloudProfile = toCloudProfileSyncData(user);
  for (const sid of sockets) {
    activeSocialIo.to(sid).emit("profile:cloud_update", { cloudProfile });
  }
}
function toCloudProfileSyncData(user) {
  return {
    coins: user.coins,
    rankPoints: user.rankPoints,
    profileHidden: user.profileHidden,
    equippedTitle: user.equippedTitle,
    unlockedTitles: [...user.unlockedTitles],
    ownedSkins: [...user.ownedSkins],
    equippedSkins: sanitizeEquippedSkins(user.equippedSkins, user.ownedSkins),
    skinTickets: user.skinTickets,
    skinGachaPity: user.skinGachaPity,
    skinGachaLegendaryPity: user.skinGachaLegendaryPity,
    unlockedAchievements: [...user.unlockedAchievements],
    fastestRaidMs: user.fastestRaidMs,
    highestCombo: user.highestCombo,
    wins: user.wins,
    losses: user.losses,
    unlockedCharacters: [...user.unlockedCharacters],
    characterLevels: { ...user.characterLevels },
    unlockedAccessories: [...user.unlockedAccessories],
    accessoryLevels: { ...user.accessoryLevels },
    equippedP1Accessories: [...user.equippedP1Accessories],
    equippedP2Accessories: [...user.equippedP2Accessories],
    stats: sanitizeUserStats(
      user.stats,
      user.wins,
      user.losses,
      user.highestCombo,
      user.unlockedAchievements
    ),
    missions: syncMissionPeriods(user.missions),
    redeemedCodes: [...user.redeemedCodes],
    dailyWheel: sanitizeDailyWheel(user.dailyWheel),
    charStats: { ...user.charStats },
    recentMatches: [...user.recentMatches]
  };
}
function recordServerValidatedMatchResult(user, input) {
  const now = Date.now();
  ensureUserPeriodKeys(user, now);
  const safeCombo = Math.max(0, Math.min(250, Math.floor(input.maxCombo || 0)));
  const safeDuration = Math.max(1, Math.min(3600, Math.floor(input.durationSec || 0)));
  const validModes = /* @__PURE__ */ new Set(["vs_bot", "boss", "online_host", "online_guest", "local_1v1"]);
  const mode = validModes.has(input.mode) ? input.mode : "vs_bot";
  const prevChar = user.charStats[input.charId] || { matches: 0, wins: 0 };
  user.charStats[input.charId] = {
    matches: prevChar.matches + 1,
    wins: prevChar.wins + (input.won ? 1 : 0)
  };
  if (mode !== "local_1v1") {
    if (input.won) {
      user.wins += 1;
      user.periodStats.week.wins += 1;
      user.periodStats.season.wins += 1;
    } else {
      user.losses += 1;
    }
  }
  if (safeCombo > user.highestCombo) user.highestCombo = safeCombo;
  if (safeCombo > user.periodStats.week.highestCombo) user.periodStats.week.highestCombo = safeCombo;
  if (safeCombo > user.periodStats.season.highestCombo) user.periodStats.season.highestCombo = safeCombo;
  if (input.isRaid && input.won && typeof input.raidClearTimeMs === "number" && input.raidClearTimeMs >= 3e3) {
    const clearMs = Math.floor(input.raidClearTimeMs);
    if (!user.fastestRaidMs || clearMs < user.fastestRaidMs) user.fastestRaidMs = clearMs;
    if (!user.periodStats.week.fastestRaidMs || clearMs < user.periodStats.week.fastestRaidMs) {
      user.periodStats.week.fastestRaidMs = clearMs;
    }
    if (!user.periodStats.season.fastestRaidMs || clearMs < user.periodStats.season.fastestRaidMs) {
      user.periodStats.season.fastestRaidMs = clearMs;
    }
  }
  let rankDelta = 0;
  if (input.isRaid) {
    rankDelta = input.won ? RANK_BALANCE.COOP_RAID_CLEAR_POINTS : -6;
  } else if (mode === "online_host" || mode === "online_guest") {
    rankDelta = input.won ? RANK_BALANCE.ONLINE_WIN_POINTS : RANK_BALANCE.ONLINE_LOSS_POINTS;
  } else if (mode === "boss" && input.won) {
    rankDelta = getBossWinRankPoints(input.botDifficulty, Boolean(input.bossNoHpLost));
  } else if (mode === "vs_bot" && input.won && input.botDifficulty && input.botDifficulty !== "easy") {
    rankDelta = input.botDifficulty === "expert" ? 18 : input.botDifficulty === "hard" ? 12 : 7;
  }
  if (rankDelta !== 0) {
    user.rankPoints = Math.max(0, user.rankPoints + rankDelta);
    user.periodStats.week.rankPoints = Math.max(0, user.periodStats.week.rankPoints + Math.max(0, rankDelta));
    user.periodStats.season.rankPoints = Math.max(0, user.periodStats.season.rankPoints + Math.max(0, rankDelta));
  }
  const diff = input.botDifficulty;
  const isExpertBotOrBoss = (mode === "vs_bot" || mode === "boss") && diff === "expert";
  const newlyUnlockedAch = [];
  const newlyUnlockedTitles = [];
  const grantAch = (id, cond) => {
    if (!cond || user.unlockedAchievements.includes(id)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return;
    user.unlockedAchievements.push(id);
    if (def.ticketReward && def.ticketReward > 0) {
      user.skinTickets = Math.min(999, (user.skinTickets || 0) + def.ticketReward);
    }
    user.periodStats.week.achievements += 1;
    user.periodStats.season.achievements += 1;
    newlyUnlockedAch.push(id);
    if (def.titleRewardId && !user.unlockedTitles.includes(def.titleRewardId)) {
      user.unlockedTitles.push(def.titleRewardId);
      newlyUnlockedTitles.push(def.titleRewardId);
    }
  };
  grantAch("ach_exp_round_no_hit", isExpertBotOrBoss && Boolean(input.roundPerfectExpert));
  grantAch("ach_exp_match_no_hit", isExpertBotOrBoss && input.won && input.p1WasHit === false);
  grantAch("ach_exp_boss_no_hp", mode === "boss" && diff === "expert" && input.won && Boolean(input.bossNoHpLost));
  grantAch("ach_raid_team_no_death", Boolean(input.isRaid && input.won && input.raidNoDeaths));
  grantAch("ach_exp_lowhp_5", isExpertBotOrBoss && input.won && typeof input.p1MinHpPct === "number" && input.p1MinHpPct <= 0.05);
  grantAch("ach_exp_round_lowhp_3", isExpertBotOrBoss && Boolean(input.roundWonAtLowHp3));
  grantAch(
    "ach_boss_lowhp_10",
    mode === "boss" && (diff === "hard" || diff === "expert") && input.won && typeof input.p1MinHpPct === "number" && input.p1MinHpPct <= 0.1
  );
  if (user.wins >= 1 && !user.unlockedTitles.includes("title_rookie")) {
    user.unlockedTitles.push("title_rookie");
  }
  if (user.rankPoints >= 2600 && !user.unlockedTitles.includes("title_legend")) {
    user.unlockedTitles.push("title_legend");
    newlyUnlockedTitles.push("title_legend");
  }
  if (input.isRaid && input.won && !user.unlockedTitles.includes("title_boss_slayer")) {
    user.unlockedTitles.push("title_boss_slayer");
    newlyUnlockedTitles.push("title_boss_slayer");
  }
  user.recentMatches.unshift({
    id: crypto2.randomUUID().slice(0, 10),
    mode,
    charId: input.charId,
    oppCharId: input.oppCharId,
    won: input.won,
    durationSec: safeDuration,
    maxCombo: safeCombo,
    timestamp: now,
    isRaid: Boolean(input.isRaid)
  });
  if (user.recentMatches.length > 20) {
    user.recentMatches.length = 20;
  }
  if (typeof input.coinsAwarded === "number" && input.coinsAwarded > 0) {
    const maxAwardCap = mode === "boss" || input.isRaid ? 15e3 : 2500;
    const awarded = Math.min(maxAwardCap, Math.floor(input.coinsAwarded));
    user.coins = Math.min(9999999, user.coins + awarded);
    user.stats.totalCoinsEarned = Math.min(99999999, (user.stats.totalCoinsEarned || 0) + awarded);
  }
  user.stats.highestCombo = Math.max(user.stats.highestCombo || 0, user.highestCombo);
  user.stats.unlockedAchievements = Array.from(/* @__PURE__ */ new Set([...user.stats.unlockedAchievements || [], ...user.unlockedAchievements]));
  user.stats.matchesWon = Math.max(user.stats.matchesWon || 0, user.wins);
  user.stats.matchesPlayed = Math.max(user.stats.matchesPlayed || 0, user.wins + user.losses);
  scheduleSave();
  return {
    rankDelta,
    unlockedTitles: newlyUnlockedTitles,
    unlockedAchievements: newlyUnlockedAch
  };
}
function setupSocial(io, deps) {
  activeSocialIo = io;
  const broadcastPresenceDebounced = () => {
    if (presenceTimer) return;
    presenceTimer = setTimeout(() => {
      presenceTimer = null;
      io.emit("presence:count", getPresenceStats());
    }, PRESENCE_DEBOUNCE_MS);
  };
  const getUserPresenceStatus = (userId) => {
    const sockets = userSockets.get(userId);
    if (!sockets || sockets.size === 0) return "offline";
    let status = "online";
    for (const sid of sockets) {
      const info = deps.getRoomInfo(sid);
      if (!info) continue;
      if (info.status === "playing" || info.status === "countdown") {
        return "playing";
      }
      status = "in_lobby";
    }
    return status;
  };
  const getUserPingMs = (userId) => {
    const sockets = userSockets.get(userId);
    if (!sockets || sockets.size === 0) return null;
    let best = null;
    for (const sid of sockets) {
      const p = socketPingMs.get(sid);
      if (typeof p === "number" && Number.isFinite(p)) {
        if (best === null || p < best) best = p;
      }
    }
    return best;
  };
  const buildSocialState = (user) => {
    const friends = [];
    for (const fid of user.friends) {
      const fUser = getUserById(fid);
      if (!fUser) continue;
      friends.push({
        id: fUser.id,
        username: fUser.username,
        status: getUserPresenceStatus(fUser.id),
        pingMs: getUserPingMs(fUser.id)
      });
    }
    const incoming = [];
    for (const rid of user.incomingRequests) {
      const rUser = getUserById(rid);
      if (!rUser) continue;
      incoming.push({ id: rUser.id, username: rUser.username });
    }
    const outgoing = [];
    for (const oid of user.outgoingRequests) {
      const oUser = getUserById(oid);
      if (!oUser) continue;
      outgoing.push({ id: oUser.id, username: oUser.username });
    }
    return { friends, incoming, outgoing };
  };
  const emitSocialStateToUser = (userId) => {
    const user = getUserById(userId);
    if (!user) return;
    const sockets = userSockets.get(userId);
    if (!sockets || sockets.size === 0) return;
    const payload = buildSocialState(user);
    for (const sid of sockets) {
      io.to(sid).emit("social:state", payload);
    }
  };
  const emitNoticeToUser = (userId, type, text) => {
    const sockets = userSockets.get(userId);
    if (!sockets || sockets.size === 0) return;
    for (const sid of sockets) {
      io.to(sid).emit("social:notice", { type, text });
    }
  };
  const notifyFriendsOfUser = (userId) => {
    const user = getUserById(userId);
    if (!user) return;
    for (const fid of user.friends) {
      emitSocialStateToUser(fid);
    }
  };
  const bindSocketUser = (socket, user, rawToken) => {
    const prevUserId = socketToUserId.get(socket.id);
    if (prevUserId && prevUserId !== user.id) {
      unbindSocketUser(socket);
    }
    socketToUserId.set(socket.id, user.id);
    if (rawToken) {
      socketToRawToken.set(socket.id, rawToken);
    }
    let set = userSockets.get(user.id);
    if (!set) {
      set = /* @__PURE__ */ new Set();
      userSockets.set(user.id, set);
    }
    const wasOffline = set.size === 0;
    set.add(socket.id);
    const emitDmSummaryToUser = (userId) => {
      const sockets = userSockets.get(userId);
      if (!sockets || sockets.size === 0) return;
      const summary = getDirectMessageSummary(userId);
      for (const sid of sockets) {
        io.to(sid).emit("dm:summary", summary);
      }
    };
    socket.emit("auth:state", {
      user: { id: user.id, username: user.username },
      cloudProfile: toCloudProfileSyncData(user)
    });
    socket.emit("social:state", buildSocialState(user));
    socket.emit("dm:summary", getDirectMessageSummary(user.id));
    if (wasOffline) {
      notifyFriendsOfUser(user.id);
    }
    void emitDmSummaryToUser;
  };
  const unbindSocketUser = (socket) => {
    const prevUserId = socketToUserId.get(socket.id);
    socketToUserId.delete(socket.id);
    socketToRawToken.delete(socket.id);
    if (!prevUserId) return;
    const set = userSockets.get(prevUserId);
    if (set) {
      set.delete(socket.id);
      if (set.size === 0) {
        userSockets.delete(prevUserId);
        notifyFriendsOfUser(prevUserId);
      }
    }
  };
  const getAuthedUser = (socket) => {
    const uid = socketToUserId.get(socket.id);
    if (!uid) return null;
    return getUserById(uid);
  };
  const buildAdminUsers = () => {
    return getAllUsers().map((u) => ({
      id: u.id,
      username: u.username,
      createdAt: u.createdAt,
      friendsCount: u.friends.length,
      status: getUserPresenceStatus(u.id),
      coins: u.coins,
      rankPoints: u.rankPoints,
      skinTickets: u.skinTickets || 0,
      wins: u.wins,
      losses: u.losses,
      highestCombo: u.highestCombo,
      matchesPlayed: u.stats?.matchesPlayed ?? 0,
      totalKills: u.stats?.totalKills ?? 0,
      totalDamageDealt: u.stats?.totalDamageDealt ?? 0,
      totalCrits: u.stats?.totalCrits ?? 0,
      totalCoinsEarned: u.stats?.totalCoinsEarned ?? 0,
      expertWins: u.stats?.expertWins ?? 0,
      bossExpertWins: u.stats?.bossExpertWins ?? 0,
      achievementsCount: u.unlockedAchievements.length,
      fastestRaidMs: u.fastestRaidMs ?? null,
      unlockedCharacters: [...u.unlockedCharacters],
      characterLevels: { ...u.characterLevels },
      unlockedAccessoriesCount: u.unlockedAccessories.length,
      ownedSkinsCount: u.ownedSkins.length
    }));
  };
  const emitAdminStateToAdmins = () => {
    if (adminSockets.size === 0) return;
    const payload = {
      users: buildAdminUsers(),
      giftCodes: getAllGiftCodes(),
      events: getEventsState(),
      whatsNew: getWhatsNewState(),
      storageInfo: getDbStorageInfo()
    };
    for (const sid of adminSockets) {
      io.to(sid).emit("admin:state", payload);
    }
  };
  io.on("connection", (socket) => {
    connectedSockets.add(socket.id);
    socket.emit("presence:count", getPresenceStats());
    socket.emit("events:state", getEventsState());
    socket.emit("whatsnew:state", getWhatsNewState());
    broadcastPresenceDebounced();
    const handshakeToken = socket.handshake.auth && typeof socket.handshake.auth.token === "string" ? socket.handshake.auth.token.trim() : "";
    if (handshakeToken) {
      const matched = findSessionByToken(handshakeToken);
      if (matched) {
        bindSocketUser(socket, matched.user, handshakeToken);
      } else {
        socket.emit("auth:state", { user: null, invalidToken: true });
      }
    } else {
      socket.emit("auth:state", { user: null });
    }
    socket.on("presence:get", (_payload, ack) => {
      const stats = getPresenceStats();
      ack?.({ ok: true, ...stats });
      socket.emit("presence:count", stats);
    });
    socket.on("auth:register", async (payload, ack) => {
      const ip = getClientIp(socket);
      if (!checkSlidingLimit(`reg_ip:${ip}`, 10, 60 * 60 * 1e3)) {
        ack?.({
          ok: false,
          error: "B\u1EA1n \u0111\xE3 \u0111\u0103ng k\xFD qu\xE1 nhi\u1EC1u l\u1EA7n. Vui l\xF2ng th\u1EED l\u1EA1i sau 1 gi\u1EDD."
        });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const username = typeof p.username === "string" ? p.username.trim() : "";
      const password = typeof p.password === "string" ? p.password : "";
      if (!USERNAME_REGEX.test(username)) {
        ack?.({
          ok: false,
          error: "T\xEAn \u0111\u0103ng nh\u1EADp ph\u1EA3i t\u1EEB 3\u201316 k\xFD t\u1EF1 v\xE0 ch\u1EC9 g\u1ED3m ch\u1EEF, s\u1ED1, d\u1EA5u g\u1EA1ch d\u01B0\u1EDBi (_)."
        });
        return;
      }
      if (password.length < 6 || password.length > 64) {
        ack?.({ ok: false, error: "M\u1EADt kh\u1EA9u ph\u1EA3i c\xF3 \u0111\u1ED9 d\xE0i t\u1EEB 6\u201364 k\xFD t\u1EF1." });
        return;
      }
      if (getUserByUsername(username)) {
        ack?.({ ok: false, error: "T\xEAn \u0111\u0103ng nh\u1EADp n\xE0y \u0111\xE3 \u0111\u01B0\u1EE3c s\u1EED d\u1EE5ng." });
        return;
      }
      try {
        const user = await createUser(username, password);
        const { rawToken } = createSession(user.id);
        bindSocketUser(socket, user, rawToken);
        broadcastPresenceDebounced();
        ack?.({
          ok: true,
          token: rawToken,
          user: { id: user.id, username: user.username },
          message: "\u0110\u0103ng k\xFD t\xE0i kho\u1EA3n th\xE0nh c\xF4ng!"
        });
      } catch {
        ack?.({ ok: false, error: "Kh\xF4ng th\u1EC3 t\u1EA1o t\xE0i kho\u1EA3n l\xFAc n\xE0y. Vui l\xF2ng th\u1EED l\u1EA1i." });
      }
    });
    socket.on("auth:login", async (payload, ack) => {
      const ip = getClientIp(socket);
      if (!checkSlidingLimit(`login_ip:${ip}`, 20, 60 * 1e3)) {
        ack?.({ ok: false, error: "Thao t\xE1c \u0111\u0103ng nh\u1EADp qu\xE1 nhanh. Vui l\xF2ng \u0111\u1EE3i 1 ph\xFAt." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const username = typeof p.username === "string" ? p.username.trim() : "";
      const password = typeof p.password === "string" ? p.password : "";
      if (!USERNAME_REGEX.test(username) || password.length < 1 || password.length > 64) {
        ack?.({ ok: false, error: "Sai t\xEAn \u0111\u0103ng nh\u1EADp ho\u1EB7c m\u1EADt kh\u1EA9u" });
        return;
      }
      const userKey = username.toLowerCase();
      if (!checkSlidingLimit(`login_user:${userKey}`, 8, 10 * 60 * 1e3)) {
        ack?.({
          ok: false,
          error: "T\xE0i kho\u1EA3n t\u1EA1m b\u1ECB gi\u1EDBi h\u1EA1n th\u1EED \u0111\u0103ng nh\u1EADp. Vui l\xF2ng th\u1EED l\u1EA1i sau v\xE0i ph\xFAt."
        });
        return;
      }
      const user = getUserByUsername(username);
      if (!user) {
        ack?.({ ok: false, error: "Sai t\xEAn \u0111\u0103ng nh\u1EADp ho\u1EB7c m\u1EADt kh\u1EA9u" });
        return;
      }
      const valid = await verifyPassword(password, user.passwordHash);
      if (!valid) {
        ack?.({ ok: false, error: "Sai t\xEAn \u0111\u0103ng nh\u1EADp ho\u1EB7c m\u1EADt kh\u1EA9u" });
        return;
      }
      const { rawToken } = createSession(user.id);
      bindSocketUser(socket, user, rawToken);
      ack?.({
        ok: true,
        token: rawToken,
        user: { id: user.id, username: user.username },
        message: `Ch\xE0o m\u1EEBng ${user.username} quay l\u1EA1i!`
      });
    });
    socket.on("auth:logout", (_payload, ack) => {
      const rawToken = socketToRawToken.get(socket.id);
      if (rawToken) {
        deleteSessionByToken(rawToken);
      }
      unbindSocketUser(socket);
      socket.emit("auth:state", { user: null });
      socket.emit("social:state", { friends: [], incoming: [], outgoing: [] });
      ack?.({ ok: true, message: "\u0110\xE3 \u0111\u0103ng xu\u1EA5t." });
    });
    socket.on("social:sync", (_payload, ack) => {
      const user = getAuthedUser(socket);
      if (!user) {
        ack?.({ ok: false, error: "B\u1EA1n ch\u01B0a \u0111\u0103ng nh\u1EADp." });
        return;
      }
      socket.emit("social:state", buildSocialState(user));
      socket.emit("dm:summary", getDirectMessageSummary(user.id));
      ack?.({ ok: true });
    });
    const emitDmSummaryForUser = (userId) => {
      const sockets = userSockets.get(userId);
      if (!sockets || sockets.size === 0) return;
      const summary = getDirectMessageSummary(userId);
      for (const sid of sockets) {
        io.to(sid).emit("dm:summary", summary);
      }
    };
    socket.on("dm:history", (payload, ack) => {
      const me = getAuthedUser(socket);
      if (!me) {
        ack?.({ ok: false, error: "Vui l\xF2ng \u0111\u0103ng nh\u1EADp \u0111\u1EC3 xem tin nh\u1EAFn." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const friendId = typeof p.friendId === "string" ? p.friendId.trim() : "";
      if (!friendId || !me.friends.includes(friendId)) {
        ack?.({ ok: false, error: "Ch\u1EC9 c\xF3 th\u1EC3 nh\u1EAFn tin ri\xEAng v\u1EDBi b\u1EA1n b\xE8." });
        return;
      }
      const changed = markConversationRead(me.id, friendId);
      if (changed) {
        emitDmSummaryForUser(me.id);
      }
      const messages = getDirectMessages(me.id, friendId);
      ack?.({ ok: true, friendId, messages });
    });
    socket.on("dm:mark_read", (payload, ack) => {
      const me = getAuthedUser(socket);
      if (!me) {
        ack?.({ ok: false, error: "Vui l\xF2ng \u0111\u0103ng nh\u1EADp." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const friendId = typeof p.friendId === "string" ? p.friendId.trim() : "";
      if (!friendId || !me.friends.includes(friendId)) {
        ack?.({ ok: false, error: "Kh\xF4ng t\xECm th\u1EA5y b\u1EA1n b\xE8." });
        return;
      }
      if (markConversationRead(me.id, friendId)) {
        emitDmSummaryForUser(me.id);
      }
      ack?.({ ok: true });
    });
    socket.on("dm:send", (payload, ack) => {
      const me = getAuthedUser(socket);
      if (!me) {
        ack?.({ ok: false, error: "Vui l\xF2ng \u0111\u0103ng nh\u1EADp \u0111\u1EC3 nh\u1EAFn tin." });
        return;
      }
      if (!checkSlidingLimit(`dm:${me.id}`, 25, 10 * 1e3)) {
        ack?.({ ok: false, error: "B\u1EA1n nh\u1EAFn tin qu\xE1 nhanh, vui l\xF2ng \u0111\u1EE3i v\xE0i gi\xE2y." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const friendId = typeof p.friendId === "string" ? p.friendId.trim() : "";
      if (!friendId || !me.friends.includes(friendId)) {
        ack?.({ ok: false, error: "B\u1EA1n ch\u1EC9 c\xF3 th\u1EC3 nh\u1EAFn tin v\u1EDBi ng\u01B0\u1EDDi \u0111\xE3 k\u1EBFt b\u1EA1n." });
        return;
      }
      const friend = getUserById(friendId);
      if (!friend) {
        ack?.({ ok: false, error: "T\xE0i kho\u1EA3n ng\u01B0\u1EDDi nh\u1EADn kh\xF4ng t\u1ED3n t\u1EA1i." });
        return;
      }
      const rawText = typeof p.text === "string" ? p.text : "";
      const cleanText = rawText.replace(/[\x00-\x1F\x7F]/g, "").trim().slice(0, 300);
      if (!cleanText) {
        ack?.({ ok: false, error: "Tin nh\u1EAFn kh\xF4ng \u0111\u01B0\u1EE3c \u0111\u1EC3 tr\u1ED1ng." });
        return;
      }
      const msg = appendDirectMessage(me.id, friendId, cleanText);
      const mySockets = userSockets.get(me.id);
      if (mySockets) {
        for (const sid of mySockets) {
          io.to(sid).emit("dm:message", { message: msg });
        }
      }
      const friendSockets = userSockets.get(friendId);
      if (friendSockets) {
        for (const sid of friendSockets) {
          io.to(sid).emit("dm:message", { message: msg });
        }
      }
      emitDmSummaryForUser(me.id);
      emitDmSummaryForUser(friendId);
      ack?.({ ok: true, dmMessage: msg });
    });
    socket.on("users:list", (payload, ack) => {
      const me = getAuthedUser(socket);
      if (!me) {
        ack?.({ ok: false, error: "Vui l\xF2ng \u0111\u0103ng nh\u1EADp \u0111\u1EC3 xem danh s\xE1ch ng\u01B0\u1EDDi ch\u01A1i." });
        return;
      }
      if (!checkSlidingLimit(`users_list:${me.id}`, 30, 10 * 1e3)) {
        ack?.({ ok: false, error: "B\u1EA1n t\u1EA3i danh s\xE1ch qu\xE1 nhanh, vui l\xF2ng \u0111\u1EE3i v\xE0i gi\xE2y." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const q = typeof p.query === "string" ? p.query.trim().toLowerCase().slice(0, 32) : "";
      const rank = {
        playing: 0,
        in_lobby: 1,
        online: 2,
        offline: 3
      };
      const directory = [];
      for (const u of getAllUsers()) {
        if (u.id === me.id) continue;
        if (q && !u.usernameLower.includes(q)) continue;
        directory.push({
          id: u.id,
          username: u.username,
          status: getUserPresenceStatus(u.id),
          pingMs: getUserPingMs(u.id)
        });
      }
      directory.sort((a, b) => {
        const diff = rank[a.status] - rank[b.status];
        if (diff !== 0) return diff;
        return a.username.localeCompare(b.username);
      });
      ack?.({ ok: true, directory: directory.slice(0, 300) });
    });
    socket.on("friends:request", (payload, ack) => {
      const me = getAuthedUser(socket);
      if (!me) {
        ack?.({ ok: false, error: "Vui l\xF2ng \u0111\u0103ng nh\u1EADp \u0111\u1EC3 k\u1EBFt b\u1EA1n." });
        return;
      }
      if (!checkSlidingLimit(`freq:${me.id}`, 10, 60 * 1e3)) {
        ack?.({ ok: false, error: "B\u1EA1n g\u1EEDi l\u1EDDi m\u1EDDi qu\xE1 nhanh. Vui l\xF2ng \u0111\u1EE3i \xEDt ph\xFAt." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const targetName = typeof p.username === "string" ? p.username.trim() : "";
      if (!USERNAME_REGEX.test(targetName)) {
        ack?.({ ok: false, error: "T\xEAn ng\u01B0\u1EDDi d\xF9ng kh\xF4ng h\u1EE3p l\u1EC7." });
        return;
      }
      const target = getUserByUsername(targetName);
      if (!target) {
        ack?.({ ok: false, error: "Kh\xF4ng t\xECm th\u1EA5y t\xE0i kho\u1EA3n n\xE0y." });
        return;
      }
      if (target.id === me.id) {
        ack?.({ ok: false, error: "Kh\xF4ng th\u1EC3 t\u1EF1 g\u1EEDi l\u1EDDi m\u1EDDi k\u1EBFt b\u1EA1n cho ch\xEDnh m\xECnh." });
        return;
      }
      if (me.friends.includes(target.id)) {
        ack?.({ ok: false, error: `B\u1EA1n v\xE0 ${target.username} \u0111\xE3 l\xE0 b\u1EA1n b\xE8.` });
        return;
      }
      if (me.outgoingRequests.includes(target.id)) {
        ack?.({ ok: false, error: `B\u1EA1n \u0111\xE3 g\u1EEDi l\u1EDDi m\u1EDDi k\u1EBFt b\u1EA1n t\u1EDBi ${target.username} r\u1ED3i.` });
        return;
      }
      if (me.incomingRequests.includes(target.id)) {
        if (me.friends.length >= MAX_FRIENDS || target.friends.length >= MAX_FRIENDS) {
          ack?.({ ok: false, error: "Danh s\xE1ch b\u1EA1n b\xE8 \u0111\xE3 \u0111\u1EA1t gi\u1EDBi h\u1EA1n t\u1ED1i \u0111a (100)." });
          return;
        }
        me.incomingRequests = me.incomingRequests.filter((id) => id !== target.id);
        target.outgoingRequests = target.outgoingRequests.filter((id) => id !== me.id);
        if (!me.friends.includes(target.id)) me.friends.push(target.id);
        if (!target.friends.includes(me.id)) target.friends.push(me.id);
        scheduleSave();
        emitSocialStateToUser(me.id);
        emitSocialStateToUser(target.id);
        emitNoticeToUser(me.id, "success", `B\u1EA1n v\xE0 ${target.username} \u0111\xE3 tr\u1EDF th\xE0nh b\u1EA1n b\xE8!`);
        emitNoticeToUser(target.id, "success", `${me.username} \u0111\xE3 tr\u1EDF th\xE0nh b\u1EA1n b\xE8 c\u1EE7a b\u1EA1n!`);
        ack?.({ ok: true, message: `\u0110\xE3 tr\u1EDF th\xE0nh b\u1EA1n b\xE8 v\u1EDBi ${target.username}!` });
        return;
      }
      if (me.friends.length >= MAX_FRIENDS || target.friends.length >= MAX_FRIENDS) {
        ack?.({ ok: false, error: "Danh s\xE1ch b\u1EA1n b\xE8 \u0111\xE3 \u0111\u1EA1t gi\u1EDBi h\u1EA1n t\u1ED1i \u0111a (100)." });
        return;
      }
      if (me.outgoingRequests.length >= MAX_PENDING_REQUESTS) {
        ack?.({ ok: false, error: "B\u1EA1n \u0111\xE3 \u0111\u1EA1t gi\u1EDBi h\u1EA1n 50 l\u1EDDi m\u1EDDi \u0111ang ch\u1EDD." });
        return;
      }
      if (target.incomingRequests.length >= MAX_PENDING_REQUESTS) {
        ack?.({ ok: false, error: `${target.username} \u0111ang c\xF3 qu\xE1 nhi\u1EC1u l\u1EDDi m\u1EDDi ch\u1EDD.` });
        return;
      }
      me.outgoingRequests.push(target.id);
      target.incomingRequests.push(me.id);
      scheduleSave();
      emitSocialStateToUser(me.id);
      emitSocialStateToUser(target.id);
      emitNoticeToUser(target.id, "info", `${me.username} \u0111\xE3 g\u1EEDi l\u1EDDi m\u1EDDi k\u1EBFt b\u1EA1n cho b\u1EA1n!`);
      ack?.({ ok: true, message: `\u0110\xE3 g\u1EEDi l\u1EDDi m\u1EDDi k\u1EBFt b\u1EA1n t\u1EDBi ${target.username}.` });
    });
    socket.on("friends:respond", (payload, ack) => {
      const me = getAuthedUser(socket);
      if (!me) {
        ack?.({ ok: false, error: "Vui l\xF2ng \u0111\u0103ng nh\u1EADp." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const senderId = typeof p.userId === "string" ? p.userId.trim() : "";
      const accept = Boolean(p.accept);
      if (!senderId || !me.incomingRequests.includes(senderId)) {
        ack?.({ ok: false, error: "L\u1EDDi m\u1EDDi k\u1EBFt b\u1EA1n kh\xF4ng c\xF2n t\u1ED3n t\u1EA1i." });
        return;
      }
      const sender = getUserById(senderId);
      me.incomingRequests = me.incomingRequests.filter((id) => id !== senderId);
      if (sender) {
        sender.outgoingRequests = sender.outgoingRequests.filter((id) => id !== me.id);
      }
      if (accept) {
        if (!sender) {
          scheduleSave();
          emitSocialStateToUser(me.id);
          ack?.({ ok: false, error: "T\xE0i kho\u1EA3n g\u1EEDi l\u1EDDi m\u1EDDi kh\xF4ng t\u1ED3n t\u1EA1i." });
          return;
        }
        if (me.friends.length >= MAX_FRIENDS || sender.friends.length >= MAX_FRIENDS) {
          scheduleSave();
          emitSocialStateToUser(me.id);
          emitSocialStateToUser(sender.id);
          ack?.({ ok: false, error: "Danh s\xE1ch b\u1EA1n b\xE8 \u0111\xE3 \u0111\u1EA1t gi\u1EDBi h\u1EA1n t\u1ED1i \u0111a (100)." });
          return;
        }
        if (!me.friends.includes(sender.id)) me.friends.push(sender.id);
        if (!sender.friends.includes(me.id)) sender.friends.push(me.id);
        scheduleSave();
        emitSocialStateToUser(me.id);
        emitSocialStateToUser(sender.id);
        emitNoticeToUser(me.id, "success", `\u0110\xE3 k\u1EBFt b\u1EA1n v\u1EDBi ${sender.username}!`);
        emitNoticeToUser(sender.id, "success", `${me.username} \u0111\xE3 ch\u1EA5p nh\u1EADn l\u1EDDi m\u1EDDi k\u1EBFt b\u1EA1n!`);
        ack?.({ ok: true, message: `\u0110\xE3 k\u1EBFt b\u1EA1n v\u1EDBi ${sender.username}!` });
      } else {
        scheduleSave();
        emitSocialStateToUser(me.id);
        if (sender) emitSocialStateToUser(sender.id);
        ack?.({ ok: true, message: "\u0110\xE3 t\u1EEB ch\u1ED1i l\u1EDDi m\u1EDDi k\u1EBFt b\u1EA1n." });
      }
    });
    socket.on("friends:cancel", (payload, ack) => {
      const me = getAuthedUser(socket);
      if (!me) {
        ack?.({ ok: false, error: "Vui l\xF2ng \u0111\u0103ng nh\u1EADp." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const targetId = typeof p.userId === "string" ? p.userId.trim() : "";
      if (!targetId || !me.outgoingRequests.includes(targetId)) {
        ack?.({ ok: false, error: "L\u1EDDi m\u1EDDi \u0111\xE3 g\u1EEDi kh\xF4ng c\xF2n t\u1ED3n t\u1EA1i." });
        return;
      }
      me.outgoingRequests = me.outgoingRequests.filter((id) => id !== targetId);
      const target = getUserById(targetId);
      if (target) {
        target.incomingRequests = target.incomingRequests.filter((id) => id !== me.id);
      }
      scheduleSave();
      emitSocialStateToUser(me.id);
      if (target) emitSocialStateToUser(target.id);
      ack?.({ ok: true, message: "\u0110\xE3 h\u1EE7y l\u1EDDi m\u1EDDi k\u1EBFt b\u1EA1n." });
    });
    socket.on("friends:remove", (payload, ack) => {
      const me = getAuthedUser(socket);
      if (!me) {
        ack?.({ ok: false, error: "Vui l\xF2ng \u0111\u0103ng nh\u1EADp." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const friendId = typeof p.userId === "string" ? p.userId.trim() : "";
      if (!friendId || !me.friends.includes(friendId)) {
        ack?.({ ok: false, error: "Ng\u01B0\u1EDDi n\xE0y kh\xF4ng n\u1EB1m trong danh s\xE1ch b\u1EA1n b\xE8." });
        return;
      }
      me.friends = me.friends.filter((id) => id !== friendId);
      const friend = getUserById(friendId);
      if (friend) {
        friend.friends = friend.friends.filter((id) => id !== me.id);
      }
      scheduleSave();
      emitSocialStateToUser(me.id);
      if (friend) emitSocialStateToUser(friend.id);
      ack?.({ ok: true, message: friend ? `\u0110\xE3 x\xF3a b\u1EA1n v\u1EDBi ${friend.username}.` : "\u0110\xE3 x\xF3a b\u1EA1n." });
    });
    socket.on("friends:invite", (payload, ack) => {
      const me = getAuthedUser(socket);
      if (!me) {
        ack?.({ ok: false, error: "Vui l\xF2ng \u0111\u0103ng nh\u1EADp \u0111\u1EC3 m\u1EDDi b\u1EA1n." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const friendId = typeof p.friendId === "string" ? p.friendId.trim() : "";
      if (!friendId || !me.friends.includes(friendId)) {
        ack?.({ ok: false, error: "Ng\u01B0\u1EDDi ch\u01A1i n\xE0y kh\xF4ng ph\u1EA3i b\u1EA1n b\xE8 c\u1EE7a b\u1EA1n." });
        return;
      }
      const friend = getUserById(friendId);
      const friendSockets = userSockets.get(friendId);
      if (!friend || !friendSockets || friendSockets.size === 0) {
        ack?.({ ok: false, error: "B\u1EA1n b\xE8 hi\u1EC7n \u0111ang ngo\u1EA1i tuy\u1EBFn." });
        return;
      }
      const roomInfo = deps.getRoomInfo(socket.id);
      if (!roomInfo) {
        ack?.({ ok: false, error: "B\u1EA1n c\u1EA7n t\u1EA1o ho\u1EB7c v\xE0o m\u1ED9t ph\xF2ng Online tr\u01B0\u1EDBc khi m\u1EDDi." });
        return;
      }
      if (roomInfo.status !== "waiting" && roomInfo.status !== "ended") {
        ack?.({ ok: false, error: "Ch\u1EC9 c\xF3 th\u1EC3 m\u1EDDi b\u1EA1n khi ph\xF2ng \u0111ang ch\u1EDD ho\u1EB7c v\u1EEBa k\u1EBFt th\xFAc." });
        return;
      }
      if (roomInfo.memberCount >= roomInfo.maxPlayers) {
        ack?.({ ok: false, error: "Ph\xF2ng hi\u1EC7n t\u1EA1i \u0111\xE3 \u0111\u1EA7y." });
        return;
      }
      const pairKey = `${me.id}->${friendId}`;
      const now = Date.now();
      const lastInviteAt = inviteCooldowns.get(pairKey) || 0;
      if (now - lastInviteAt < INVITE_COOLDOWN_MS) {
        const waitSec = Math.ceil((INVITE_COOLDOWN_MS - (now - lastInviteAt)) / 1e3);
        ack?.({ ok: false, error: `Vui l\xF2ng \u0111\u1EE3i ${waitSec} gi\xE2y tr\u01B0\u1EDBc khi m\u1EDDi l\u1EA1i.` });
        return;
      }
      inviteCooldowns.set(pairKey, now);
      const invitePayload = {
        id: crypto2.randomUUID(),
        fromId: me.id,
        fromName: me.username,
        code: roomInfo.code,
        roomName: roomInfo.roomName
      };
      for (const sid of friendSockets) {
        io.to(sid).emit("invite:received", invitePayload);
      }
      ack?.({ ok: true, message: `\u0110\xE3 g\u1EEDi l\u1EDDi m\u1EDDi v\xE0o ph\xF2ng cho ${friend.username}!` });
    });
    socket.on("events:get", (_payload, ack) => {
      const events = getEventsState();
      ack?.({ ok: true, events });
      socket.emit("events:state", events);
    });
    socket.on("giftcode:redeem", (payload, ack) => {
      const ip = getClientIp(socket);
      if (!checkSlidingLimit(`redeem_ip:${ip}`, 25, 60 * 1e3)) {
        ack?.({ ok: false, error: "B\u1EA1n nh\u1EADp m\xE3 qu\xE1 nhanh, vui l\xF2ng th\u1EED l\u1EA1i sau \xEDt ph\xFAt." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const code = typeof p.code === "string" ? p.code.trim().toUpperCase() : "";
      if (!GIFTCODE_REGEX.test(code)) {
        ack?.({ ok: false, error: "M\xE3 kh\xF4ng \u0111\xFAng!" });
        return;
      }
      const entry = getGiftCode(code);
      if (!entry) {
        ack?.({ ok: false, error: "M\xE3 kh\xF4ng \u0111\xFAng!" });
        return;
      }
      if (entry.maxUses > 0 && entry.usedCount >= entry.maxUses) {
        ack?.({ ok: false, error: "M\xE3 n\xE0y \u0111\xE3 h\u1EBFt l\u01B0\u1EE3t s\u1EED d\u1EE5ng!" });
        return;
      }
      const updated = incrementGiftCodeUsage(code) || entry;
      emitAdminStateToAdmins();
      ack?.({
        ok: true,
        giftCode: updated,
        message: "Nh\u1EADp m\xE3 th\xE0nh c\xF4ng!"
      });
    });
    socket.on("admin:unlock", (payload, ack) => {
      const ip = getClientIp(socket);
      if (!checkSlidingLimit(`admin_unlock:${ip}`, 15, 10 * 60 * 1e3)) {
        ack?.({ ok: false, error: "Th\u1EED qu\xE1 nhi\u1EC1u l\u1EA7n, vui l\xF2ng \u0111\u1EE3i v\xE0i ph\xFAt." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const secret = typeof p.secret === "string" ? p.secret.trim() : "";
      if (secret !== ADMIN_SECRET) {
        ack?.({ ok: false, error: "M\xE3 b\xED m\u1EADt kh\xF4ng h\u1EE3p l\u1EC7." });
        return;
      }
      adminSockets.add(socket.id);
      ack?.({
        ok: true,
        users: buildAdminUsers(),
        giftCodes: getAllGiftCodes(),
        events: getEventsState(),
        whatsNew: getWhatsNewState(),
        storageInfo: getDbStorageInfo()
      });
    });
    socket.on("admin:state", (_payload, ack) => {
      if (!adminSockets.has(socket.id)) {
        ack?.({ ok: false, error: "Ch\u01B0a x\xE1c th\u1EF1c quy\u1EC1n Admin." });
        return;
      }
      ack?.({
        ok: true,
        users: buildAdminUsers(),
        giftCodes: getAllGiftCodes(),
        events: getEventsState(),
        whatsNew: getWhatsNewState(),
        storageInfo: getDbStorageInfo()
      });
    });
    socket.on("admin:export_db", (_payload, ack) => {
      if (!adminSockets.has(socket.id)) {
        ack?.({ ok: false, error: "Ch\u01B0a x\xE1c th\u1EF1c quy\u1EC1n Admin." });
        return;
      }
      if (!checkSlidingLimit(`admin_export:${socket.id}`, 10, 60 * 1e3)) {
        ack?.({ ok: false, error: "Thao t\xE1c qu\xE1 nhanh, vui l\xF2ng \u0111\u1EE3i ch\xFAt." });
        return;
      }
      const json = exportDbSnapshotJson();
      const stamp = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      ack?.({
        ok: true,
        json,
        filename: `frx-arena-backup-${stamp}.json`,
        storageInfo: getDbStorageInfo()
      });
    });
    socket.on("admin:import_db", (payload, ack) => {
      if (!adminSockets.has(socket.id)) {
        ack?.({ ok: false, error: "Ch\u01B0a x\xE1c th\u1EF1c quy\u1EC1n Admin." });
        return;
      }
      if (!checkSlidingLimit(`admin_import:${socket.id}`, 5, 60 * 1e3)) {
        ack?.({ ok: false, error: "Kh\xF4i ph\u1EE5c qu\xE1 nhanh, vui l\xF2ng \u0111\u1EE3i ch\xFAt." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const rawJson = typeof p.json === "string" ? p.json : "";
      const result = restoreDbSnapshotFromJson(rawJson);
      if (!result.ok) {
        ack?.({ ok: false, error: result.error });
        return;
      }
      io.emit("events:state", getEventsState());
      io.emit("whatsnew:state", getWhatsNewState());
      for (const uid of userSockets.keys()) {
        emitCloudProfileToUser(uid);
        emitSocialStateToUser(uid);
      }
      broadcastPresenceDebounced();
      emitAdminStateToAdmins();
      ack?.({
        ok: true,
        message: `\u0110\xE3 kh\xF4i ph\u1EE5c ${result.usersRestored} t\xE0i kho\u1EA3n v\xE0 ${result.giftCodesRestored} Giftcode!`,
        users: buildAdminUsers(),
        giftCodes: getAllGiftCodes(),
        events: getEventsState(),
        whatsNew: getWhatsNewState(),
        storageInfo: getDbStorageInfo()
      });
    });
    socket.on("admin:create_code", (payload, ack) => {
      if (!adminSockets.has(socket.id)) {
        ack?.({ ok: false, error: "Ch\u01B0a x\xE1c th\u1EF1c quy\u1EC1n Admin." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const code = typeof p.code === "string" ? p.code.trim().toUpperCase() : "";
      if (!GIFTCODE_REGEX.test(code)) {
        ack?.({
          ok: false,
          error: "M\xE3 code ph\u1EA3i t\u1EEB 3\u201332 k\xFD t\u1EF1 (ch\u1EEF, s\u1ED1, g\u1EA1ch ngang - ho\u1EB7c _)."
        });
        return;
      }
      if (RESERVED_CODES.has(code)) {
        ack?.({ ok: false, error: "M\xE3 n\xE0y tr\xF9ng v\u1EDBi m\xE3 h\u1EC7 th\u1ED1ng m\u1EB7c \u0111\u1ECBnh." });
        return;
      }
      const coinsRaw = Number(p.coins ?? 0);
      const coins = Number.isFinite(coinsRaw) ? Math.max(0, Math.min(1e6, Math.floor(coinsRaw))) : 0;
      const unlockCharacters = Array.isArray(p.unlockCharacters) ? Array.from(
        new Set(
          p.unlockCharacters.filter((x) => typeof x === "string" && x.trim().length > 0).map((x) => x.trim())
        )
      ).slice(0, 60) : [];
      const unlockAccessories = Array.isArray(p.unlockAccessories) ? Array.from(
        new Set(
          p.unlockAccessories.filter((x) => typeof x === "string" && x.trim().length > 0).map((x) => x.trim())
        )
      ).slice(0, 60) : [];
      const maxUsesRaw = Number(p.maxUses ?? 0);
      const maxUses = Number.isFinite(maxUsesRaw) ? Math.max(0, Math.min(1e5, Math.floor(maxUsesRaw))) : 0;
      if (coins <= 0 && unlockCharacters.length === 0 && unlockAccessories.length === 0) {
        ack?.({
          ok: false,
          error: "Code ph\u1EA3i c\xF3 \xEDt nh\u1EA5t 1 ph\u1EA7n th\u01B0\u1EDFng (Xu, Nh\xE2n v\u1EADt ho\u1EB7c Ph\u1EE5 ki\u1EC7n)."
        });
        return;
      }
      const created = upsertGiftCode({
        code,
        coins,
        unlockCharacters,
        unlockAccessories,
        maxUses
      });
      const giftCodes = getAllGiftCodes();
      emitAdminStateToAdmins();
      ack?.({
        ok: true,
        giftCode: created,
        giftCodes,
        message: `\u0110\xE3 t\u1EA1o m\xE3 ${created.code}!`
      });
    });
    socket.on("admin:delete_code", (payload, ack) => {
      if (!adminSockets.has(socket.id)) {
        ack?.({ ok: false, error: "Ch\u01B0a x\xE1c th\u1EF1c quy\u1EC1n Admin." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const code = typeof p.code === "string" ? p.code.trim().toUpperCase() : "";
      if (!code || !deleteGiftCode(code)) {
        ack?.({ ok: false, error: "Kh\xF4ng t\xECm th\u1EA5y m\xE3 c\u1EA7n x\xF3a." });
        return;
      }
      const giftCodes = getAllGiftCodes();
      emitAdminStateToAdmins();
      ack?.({ ok: true, giftCodes, message: `\u0110\xE3 x\xF3a m\xE3 ${code}.` });
    });
    socket.on("admin:toggle_x2_coins", (payload, ack) => {
      if (!adminSockets.has(socket.id)) {
        ack?.({ ok: false, error: "Ch\u01B0a x\xE1c th\u1EF1c quy\u1EC1n Admin." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const enabled = Boolean(p.enabled);
      const events = setX2CoinBoost(enabled);
      io.emit("events:state", events);
      io.emit("social:notice", {
        type: enabled ? "success" : "info",
        text: enabled ? "\u26A1 S\u1EF1 ki\u1EC7n x2 Coin Boost \u0111\xE3 B\u1EACT cho to\xE0n m\xE1y ch\u1EE7!" : "S\u1EF1 ki\u1EC7n x2 Coin Boost \u0111\xE3 t\u1EA1m t\u1EAFt."
      });
      emitAdminStateToAdmins();
      ack?.({
        ok: true,
        events,
        message: enabled ? "\u0110\xE3 B\u1EACT s\u1EF1 ki\u1EC7n x2 Coin Boost!" : "\u0110\xE3 T\u1EAET s\u1EF1 ki\u1EC7n x2 Coin Boost."
      });
    });
    socket.on("whatsnew:get", (_payload, ack) => {
      const wn = getWhatsNewState();
      ack?.({ ok: true, whatsNew: wn });
    });
    socket.on("admin:update_whats_new", (payload, ack) => {
      if (!adminSockets.has(socket.id)) {
        ack?.({ ok: false, error: "Ch\u01B0a x\xE1c th\u1EF1c quy\u1EC1n Admin." });
        return;
      }
      if (!checkRateLimitFallback(socket.id, "admin_wn", 12, 6e4)) {
        ack?.({ ok: false, error: "Thao t\xE1c qu\xE1 nhanh." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const version = typeof p.version === "string" ? p.version.trim().slice(0, 60) : "";
      const subtitle = typeof p.subtitle === "string" ? p.subtitle.trim().slice(0, 120) : "";
      const rawSections = Array.isArray(p.sections) ? p.sections : [];
      if (!version || rawSections.length === 0) {
        ack?.({ ok: false, error: "Vui l\xF2ng nh\u1EADp ti\xEAu \u0111\u1EC1 phi\xEAn b\u1EA3n v\xE0 \xEDt nh\u1EA5t 1 m\u1EE5c." });
        return;
      }
      const cleanSections = rawSections.slice(0, 6).map((s) => {
        const sec = s && typeof s === "object" ? s : {};
        const bc = sec.badgeColor;
        const badgeColor = bc === "amber" || bc === "sky" || bc === "emerald" || bc === "rose" ? bc : "amber";
        return {
          badge: typeof sec.badge === "string" ? sec.badge.trim().slice(0, 20) || "M\u1EDAI" : "M\u1EDAI",
          badgeColor,
          title: typeof sec.title === "string" ? sec.title.trim().slice(0, 80) || "C\u1EADp nh\u1EADt m\u1EDBi" : "C\u1EADp nh\u1EADt m\u1EDBi",
          items: Array.isArray(sec.items) ? sec.items.filter((x) => typeof x === "string" && x.trim().length > 0).map((x) => x.trim().slice(0, 220)).slice(0, 8) : []
        };
      });
      const giftTitle = typeof p.giftTitle === "string" && p.giftTitle.trim() ? p.giftTitle.trim().slice(0, 80) : void 0;
      const giftSubtitle = typeof p.giftSubtitle === "string" && p.giftSubtitle.trim() ? p.giftSubtitle.trim().slice(0, 140) : void 0;
      const cleanGiftCodes = Array.isArray(p.giftCodes) ? p.giftCodes.map((g) => {
        const obj = g && typeof g === "object" ? g : {};
        const code = typeof obj.code === "string" ? obj.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 32) : "";
        const reward = typeof obj.reward === "string" && obj.reward.trim() ? obj.reward.trim().slice(0, 60) : "Qu\xE0 t\u1EB7ng";
        return code ? { code, reward } : null;
      }).filter((x) => Boolean(x)).slice(0, 12) : void 0;
      const updated = setWhatsNewState({
        version,
        subtitle: subtitle || "C\u1EADp nh\u1EADt tr\u1EF1c ti\u1EBFp t\u1EEB Qu\u1EA3n tr\u1ECB vi\xEAn",
        updatedAt: Date.now(),
        sections: cleanSections,
        ...giftTitle ? { giftTitle } : {},
        ...giftSubtitle ? { giftSubtitle } : {},
        ...cleanGiftCodes !== void 0 ? { giftCodes: cleanGiftCodes } : {}
      });
      io.emit("whatsnew:state", updated);
      emitAdminStateToAdmins();
      ack?.({ ok: true, whatsNew: updated, message: "\u0110\xE3 c\u1EADp nh\u1EADt b\u1EA3ng C\xF3 G\xEC M\u1EDBi!" });
    });
    socket.on("admin:send_alert", (payload, ack) => {
      if (!adminSockets.has(socket.id)) {
        ack?.({ ok: false, error: "Ch\u01B0a x\xE1c th\u1EF1c quy\u1EC1n Admin." });
        return;
      }
      if (!checkRateLimitFallback(socket.id, "admin_alert", 12, 6e4)) {
        ack?.({ ok: false, error: "G\u1EEDi Alert qu\xE1 nhanh, vui l\xF2ng \u0111\u1EE3i." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const message = typeof p.message === "string" ? p.message.replace(/[\x00-\x1F\x7F]/g, "").trim().slice(0, 180) : "";
      if (!message) {
        ack?.({ ok: false, error: "Vui l\xF2ng nh\u1EADp n\u1ED9i dung Alert!" });
        return;
      }
      const alertPayload = {
        id: crypto2.randomUUID().slice(0, 8),
        message,
        senderName: "Qu\u1EA3n tr\u1ECB vi\xEAn",
        durationMs: 4e3,
        timestamp: Date.now()
      };
      io.emit("server:alert", alertPayload);
      ack?.({ ok: true, message: "\u0110\xE3 ph\xE1t th\xF4ng b\xE1o to\xE0n server (4s)!" });
    });
    socket.on("profile:sync_pull", (_payload, ack) => {
      const me = getAuthedUser(socket);
      if (!me) {
        ack?.({ ok: false, error: "Ch\u01B0a \u0111\u0103ng nh\u1EADp." });
        return;
      }
      ack?.({ ok: true, cloudProfile: toCloudProfileSyncData(me) });
    });
    socket.on("profile:sync_push", (payload, ack) => {
      const me = getAuthedUser(socket);
      if (!me) {
        ack?.({ ok: false, error: "Ch\u01B0a \u0111\u0103ng nh\u1EADp." });
        return;
      }
      if (!checkSlidingLimit(`sync_push:${me.id}`, 80, 6e4)) {
        ack?.({ ok: false, error: "\u0110\u1ED3ng b\u1ED9 qu\xE1 nhanh." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      if (typeof p.coins === "number" && Number.isFinite(p.coins)) {
        me.coins = Math.max(0, Math.min(9999999, Math.floor(p.coins)));
      }
      if (Array.isArray(p.unlockedCharacters)) {
        me.unlockedCharacters = Array.from(
          /* @__PURE__ */ new Set([
            ...STARTER_CHARACTER_IDS,
            ...p.unlockedCharacters.filter(
              (id) => typeof id === "string" && VALID_CHAR_IDS.has(id)
            )
          ])
        );
      }
      if (p.characterLevels && typeof p.characterLevels === "object") {
        const nextCharLvls = { ...me.characterLevels };
        for (const cid of me.unlockedCharacters) {
          const raw = Number(p.characterLevels[cid]);
          if (Number.isFinite(raw)) {
            nextCharLvls[cid] = Math.max(1, Math.min(MAX_CHARACTER_LEVEL, Math.floor(raw)));
          } else {
            nextCharLvls[cid] = Math.max(1, nextCharLvls[cid] || 1);
          }
        }
        me.characterLevels = nextCharLvls;
      }
      if (Array.isArray(p.unlockedAccessories)) {
        me.unlockedAccessories = Array.from(
          new Set(
            p.unlockedAccessories.filter(
              (id) => typeof id === "string" && VALID_ACC_IDS.has(id)
            )
          )
        );
      }
      if (p.accessoryLevels && typeof p.accessoryLevels === "object") {
        const nextAccLvls = { ...me.accessoryLevels };
        for (const aid of me.unlockedAccessories) {
          const raw = Number(p.accessoryLevels[aid]);
          if (Number.isFinite(raw)) {
            nextAccLvls[aid] = Math.max(1, Math.min(MAX_ACCESSORY_LEVEL, Math.floor(raw)));
          } else {
            nextAccLvls[aid] = Math.max(1, nextAccLvls[aid] || 1);
          }
        }
        me.accessoryLevels = nextAccLvls;
      }
      if (Array.isArray(p.equippedP1Accessories)) {
        me.equippedP1Accessories = Array.from(
          new Set(
            p.equippedP1Accessories.filter(
              (id) => typeof id === "string" && me.unlockedAccessories.includes(id)
            )
          )
        ).slice(0, 2);
      }
      if (Array.isArray(p.equippedP2Accessories)) {
        me.equippedP2Accessories = Array.from(
          new Set(
            p.equippedP2Accessories.filter(
              (id) => typeof id === "string" && me.unlockedAccessories.includes(id)
            )
          )
        ).slice(0, 2);
      }
      if (p.equippedSkins && typeof p.equippedSkins === "object") {
        me.equippedSkins = sanitizeEquippedSkins(p.equippedSkins, me.ownedSkins);
      }
      if (p.missions && typeof p.missions === "object") {
        me.missions = syncMissionPeriods(p.missions);
      }
      if (Array.isArray(p.redeemedCodes)) {
        me.redeemedCodes = Array.from(
          new Set(
            p.redeemedCodes.filter((c) => typeof c === "string" && c.trim().length > 0).map((c) => c.trim().slice(0, 64))
          )
        ).slice(0, 100);
      }
      if (p.dailyWheel && typeof p.dailyWheel === "object") {
        me.dailyWheel = sanitizeDailyWheel(p.dailyWheel);
      }
      if (p.stats && typeof p.stats === "object") {
        const incomingStats = sanitizeUserStats(
          p.stats,
          me.wins,
          me.losses,
          me.highestCombo,
          me.unlockedAchievements
        );
        const mergedAch = new Set(me.unlockedAchievements);
        for (const a of incomingStats.unlockedAchievements) {
          const def = ACHIEVEMENTS.find((d) => d.id === a);
          if (def && !def.titleRewardId) {
            mergedAch.add(a);
          }
        }
        me.unlockedAchievements = Array.from(mergedAch);
        incomingStats.unlockedAchievements = [...me.unlockedAchievements];
        me.stats = incomingStats;
        me.highestCombo = Math.max(me.highestCombo, incomingStats.highestCombo);
      }
      if (Array.isArray(p.unlockedAchievements)) {
        for (const a of p.unlockedAchievements) {
          if (typeof a === "string" && !me.unlockedAchievements.includes(a)) {
            const def = ACHIEVEMENTS.find((d) => d.id === a);
            if (def && !def.titleRewardId) {
              me.unlockedAchievements.push(a);
            }
          }
        }
        me.stats.unlockedAchievements = [...me.unlockedAchievements];
      }
      scheduleSave();
      ack?.({ ok: true, cloudProfile: toCloudProfileSyncData(me) });
    });
    socket.on("profile:get_public", (payload, ack) => {
      if (!checkSlidingLimit(`pub_prof:${socket.id}`, 35, 6e4)) {
        ack?.({ ok: false, error: "Thao t\xE1c qu\xE1 nhanh." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const targetUserId = typeof p.userId === "string" ? p.userId.trim() : "";
      const targetUsername = typeof p.username === "string" ? p.username.trim() : "";
      const target = targetUserId ? getUserById(targetUserId) : targetUsername ? getUserByUsername(targetUsername) : null;
      if (!target) {
        ack?.({ ok: false, error: "Kh\xF4ng t\xECm th\u1EA5y h\u1ED3 s\u01A1 ng\u01B0\u1EDDi ch\u01A1i." });
        return;
      }
      const me = getAuthedUser(socket);
      ack?.({ ok: true, publicProfile: toPublicPlayerProfile(target, me?.id === target.id) });
    });
    socket.on("profile:update_settings", (payload, ack) => {
      const me = getAuthedUser(socket);
      if (!me) {
        ack?.({ ok: false, error: "Vui l\xF2ng \u0111\u0103ng nh\u1EADp \u0111\u1EC3 l\u01B0u h\u1ED3 s\u01A1." });
        return;
      }
      if (!checkSlidingLimit(`prof_upd:${me.id}`, 25, 6e4)) {
        ack?.({ ok: false, error: "Thao t\xE1c qu\xE1 nhanh." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      if (typeof p.profileHidden === "boolean") {
        me.profileHidden = p.profileHidden;
      }
      if (typeof p.equippedTitle === "string") {
        const nextTitle = p.equippedTitle.trim();
        if (nextTitle === "" || me.unlockedTitles.includes(nextTitle)) {
          me.equippedTitle = nextTitle;
        } else {
          ack?.({ ok: false, error: "B\u1EA1n ch\u01B0a m\u1EDF kh\xF3a danh hi\u1EC7u n\xE0y." });
          return;
        }
      }
      scheduleSave();
      ack?.({ ok: true, cloudProfile: toCloudProfileSyncData(me), publicProfile: toPublicPlayerProfile(me, true) });
    });
    socket.on("leaderboard:get", (payload, ack) => {
      if (!checkSlidingLimit(`lb:${socket.id}`, 35, 6e4)) {
        ack?.({ ok: false, error: "T\u1EA3i b\u1EA3ng x\u1EBFp h\u1EA1ng qu\xE1 nhanh." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const cat = p.category;
      const per = p.period;
      const category = cat === "rank" || cat === "wins" || cat === "raid_speed" || cat === "combo" || cat === "achievements" ? cat : "rank";
      const period = per === "week" || per === "season" || per === "all" ? per : "all";
      ack?.({ ok: true, entries: getLeaderboardEntries(category, period) });
    });
    socket.on("mission:grant_ticket", (payload, ack) => {
      const me = getAuthedUser(socket);
      if (!me) {
        ack?.({ ok: false, error: "C\u1EA7n \u0111\u0103ng nh\u1EADp." });
        return;
      }
      if (!checkSlidingLimit(`ticket_claim:${me.id}`, 12, 6e4)) {
        ack?.({ ok: false, error: "Nh\u1EADn v\xE9 qu\xE1 nhanh." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const amountRaw = Number(p.tickets ?? 1);
      const tickets = Number.isFinite(amountRaw) ? Math.max(1, Math.min(5, Math.floor(amountRaw))) : 1;
      me.skinTickets = Math.min(999, me.skinTickets + tickets);
      scheduleSave();
      ack?.({ ok: true, skinTickets: me.skinTickets, cloudProfile: toCloudProfileSyncData(me) });
    });
    socket.on("gacha:roll_skin", (payload, ack) => {
      const me = getAuthedUser(socket);
      if (!me) {
        ack?.({ ok: false, error: "Vui l\xF2ng \u0111\u0103ng nh\u1EADp \u0111\u1EC3 quay Gacha Skin!" });
        return;
      }
      if (!checkSlidingLimit(`gacha:${me.id}`, 15, 6e4)) {
        ack?.({ ok: false, error: "Quay Gacha qu\xE1 nhanh, vui l\xF2ng \u0111\u1EE3i." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const count = p.count === 10 ? 10 : p.count === 5 ? 5 : 1;
      const currency = p.currency === "coins" ? "coins" : "tickets";
      let coinCost = 0;
      if (currency === "coins") {
        coinCost = getGachaCoinCost(count);
        if (me.coins < coinCost) {
          ack?.({
            ok: false,
            error: `C\u1EA7n ${coinCost.toLocaleString()} Xu \u0111\u1EC3 quay x${count} (hi\u1EC7n c\xF3 ${me.coins.toLocaleString()} Xu).`
          });
          return;
        }
        me.coins = Math.max(0, me.coins - coinCost);
      } else {
        if (me.skinTickets < count) {
          ack?.({
            ok: false,
            error: `C\u1EA7n ${count} V\xE9 Gacha Skin (hi\u1EC7n c\xF3 ${me.skinTickets}). L\xE0m nhi\u1EC7m v\u1EE5 ho\u1EB7c quay b\u1EB1ng Xu!`
          });
          return;
        }
        me.skinTickets -= count;
      }
      const gachaResults = [];
      let totalRefundCoins = 0;
      let hasUncommonPlusInBatch = false;
      for (let i = 0; i < count; i++) {
        const forceUncommonPlus = count === 10 && i === count - 1 && !hasUncommonPlusInBatch;
        const res = rollSkinGachaServer(
          me.ownedSkins,
          me.skinGachaPity,
          me.skinGachaLegendaryPity,
          forceUncommonPlus
        );
        const safeBuffs = getResolvedSkinBuffs(res.skin);
        const clampedBuff = clampSkinBuffValue(res.skin.buffValue, res.skin.rarity);
        const safeSkin = {
          ...res.skin,
          buffValue: clampedBuff,
          buffs: safeBuffs
        };
        if (safeSkin.rarity !== "common") {
          hasUncommonPlusInBatch = true;
        }
        me.skinGachaPity = res.nextEpicPity;
        me.skinGachaLegendaryPity = res.nextLegendaryPity;
        const isNew = !res.isDuplicate;
        let duplicateCoins = 0;
        if (isNew) {
          me.ownedSkins.push(safeSkin.id);
        } else {
          duplicateCoins = res.refundCoins || getDuplicateRefundCoins(safeSkin.rarity);
          me.coins += duplicateCoins;
          totalRefundCoins += duplicateCoins;
        }
        if ((safeSkin.rarity === "legendary" || me.ownedSkins.length >= 8) && !me.unlockedTitles.includes("title_skin_collector")) {
          me.unlockedTitles.push("title_skin_collector");
        }
        gachaResults.push({ skin: safeSkin, isNew, duplicateCoins });
      }
      scheduleSave();
      ack?.({
        ok: true,
        gachaResults,
        coinCost,
        totalRefundCoins,
        skinTickets: me.skinTickets,
        ownedSkins: [...me.ownedSkins],
        cloudProfile: toCloudProfileSyncData(me)
      });
    });
    socket.on("skin:equip", (payload, ack) => {
      const me = getAuthedUser(socket);
      if (!me) {
        ack?.({ ok: false, error: "C\u1EA7n \u0111\u0103ng nh\u1EADp \u0111\u1EC3 \u0111\u1ED3ng b\u1ED9 trang b\u1ECB Skin." });
        return;
      }
      if (!checkSlidingLimit(`skin_equip:${me.id}`, 30, 6e4)) {
        ack?.({ ok: false, error: "Thao t\xE1c qu\xE1 nhanh." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const charId = typeof p.charId === "string" ? p.charId.trim() : "";
      const skinId = typeof p.skinId === "string" && p.skinId.trim() ? p.skinId.trim() : null;
      if (!charId) {
        ack?.({ ok: false, error: "Nh\xE2n v\u1EADt kh\xF4ng h\u1EE3p l\u1EC7." });
        return;
      }
      if (skinId === null) {
        delete me.equippedSkins[charId];
      } else {
        const def = SKIN_BY_ID.get(skinId);
        if (!def || def.charId !== charId) {
          ack?.({ ok: false, error: "Skin kh\xF4ng kh\u1EDBp nh\xE2n v\u1EADt." });
          return;
        }
        if (!me.ownedSkins.includes(skinId)) {
          ack?.({ ok: false, error: "B\u1EA1n ch\u01B0a s\u1EDF h\u1EEFu Skin n\xE0y!" });
          return;
        }
        me.equippedSkins[charId] = skinId;
      }
      me.equippedSkins = sanitizeEquippedSkins(me.equippedSkins, me.ownedSkins);
      scheduleSave();
      ack?.({ ok: true, equippedSkins: { ...me.equippedSkins }, cloudProfile: toCloudProfileSyncData(me) });
    });
    socket.on("match:issue_token", (_payload, ack) => {
      if (!checkSlidingLimit(`mtok:${socket.id}`, 20, 6e4)) {
        ack?.({ ok: false, error: "T\u1EA1o phi\xEAn tr\u1EADn qu\xE1 nhanh." });
        return;
      }
      const me = getAuthedUser(socket);
      const token = issueMatchVerificationToken(me?.id);
      ack?.({ ok: true, matchToken: token });
    });
    socket.on("match:submit_result", (payload, ack) => {
      const me = getAuthedUser(socket);
      if (!me) {
        ack?.({ ok: false, error: "C\u1EA7n \u0111\u0103ng nh\u1EADp \u0111\u1EC3 ghi nh\u1EADn B\u1EA3ng X\u1EBFp H\u1EA1ng." });
        return;
      }
      if (!checkSlidingLimit(`msubmit:${me.id}`, 15, 6e4)) {
        ack?.({ ok: false, error: "G\u1EEDi k\u1EBFt qu\u1EA3 qu\xE1 nhanh." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const token = typeof p.matchToken === "string" ? p.matchToken : "";
      if (!consumeMatchVerificationToken(token, me.id)) {
        ack?.({ ok: false, error: "M\xE3 x\xE1c th\u1EF1c tr\u1EADn \u0111\u1EA5u kh\xF4ng h\u1EE3p l\u1EC7 ho\u1EB7c \u0111\xE3 s\u1EED d\u1EE5ng." });
        return;
      }
      const durationSeconds = Number(p.durationSeconds ?? 0);
      const maxCombo = Number(p.maxCombo ?? 0);
      if (!Number.isFinite(durationSeconds) || durationSeconds < 2 || durationSeconds > 3600) {
        ack?.({ ok: false, error: "Th\u1EDDi gian tr\u1EADn kh\xF4ng h\u1EE3p l\u1EC7." });
        return;
      }
      if (!Number.isFinite(maxCombo) || maxCombo < 0 || maxCombo > 250) {
        ack?.({ ok: false, error: "D\u1EEF li\u1EC7u combo kh\xF4ng h\u1EE3p l\u1EC7." });
        return;
      }
      const charId = typeof p.p1CharId === "string" ? p.p1CharId : "doraemon";
      const oppCharId = typeof p.p2CharId === "string" ? p.p2CharId : "doraemon";
      const mode = typeof p.mode === "string" ? p.mode : "vs_bot";
      const botDifficulty = typeof p.botDifficulty === "string" ? p.botDifficulty : "normal";
      const won = Boolean(p.won);
      const recorded = recordServerValidatedMatchResult(me, {
        mode,
        botDifficulty,
        charId,
        oppCharId,
        won,
        durationSec: durationSeconds,
        maxCombo,
        p1MinHpPct: typeof p.p1MinHpPct === "number" ? p.p1MinHpPct : void 0,
        p1WasHit: typeof p.p1WasHit === "boolean" ? p.p1WasHit : void 0,
        roundPerfectExpert: Boolean(p.roundPerfectExpert),
        roundWonAtLowHp3: Boolean(p.roundWonAtLowHp3),
        bossNoHpLost: Boolean(p.bossNoHpLost),
        coinsAwarded: Number.isFinite(Number(p.coinsEarned)) ? Math.max(0, Math.min(mode === "boss" ? 15e3 : 1200, Math.floor(Number(p.coinsEarned)))) : 0
      });
      ack?.({
        ok: true,
        rankDelta: recorded.rankDelta,
        cloudProfile: toCloudProfileSyncData(me)
      });
    });
    socket.on("disconnect", () => {
      connectedSockets.delete(socket.id);
      adminSockets.delete(socket.id);
      socketPingMs.delete(socket.id);
      unbindSocketUser(socket);
      broadcastPresenceDebounced();
    });
  });
  function checkRateLimitFallback(sid, bucket, max, winMs) {
    return checkSlidingLimit(`${sid}:${bucket}`, max, winMs);
  }
}

// server.ts
var isDevRuntime = process.argv.includes("--dev");
var PORT = isDevRuntime ? Number(process.env.PORT || 3e3) || 3e3 : Number(process.env.SERVER_PORT || process.env.PORT || 25571) || 25571;
var ROOM_IDLE_TTL_MS = 15 * 60 * 1e3;
var RECONNECT_GRACE_MS = 20 * 1e3;
var ALLOWED_CHARS = /* @__PURE__ */ new Set([
  "doraemon",
  "baoc",
  "ninja",
  "bo_chien_binh",
  "mahoraga",
  "pyra",
  "glacius",
  "volt",
  "seraphina",
  "graviton",
  "boomer",
  "chronos",
  "kensei",
  "chef_bun_bo",
  "steve",
  "gojo",
  "sukuna",
  "megumi",
  "xi_beo",
  "goat",
  "banana_guy",
  "binh_tubi",
  "chou",
  "goku"
]);
var ALLOWED_ACCESSORIES = /* @__PURE__ */ new Set([
  "acc_gauntlet",
  "acc_boots",
  "acc_armor",
  "acc_ring",
  "acc_charm",
  "acc_bloodgem",
  "acc_rageorb",
  "acc_scarf",
  "acc_vampiric_fang",
  "acc_feather",
  "acc_thorn_cloak",
  "acc_crit_crown",
  "acc_spirit_core",
  "acc_cursed_seal",
  "acc_armor_breaker",
  "acc_assassin_dagger",
  "acc_arcane_orb",
  "acc_war_horn"
]);
var ALLOWED_MAPS = /* @__PURE__ */ new Set([
  "city",
  "colosseum",
  "forest",
  "factory",
  "space",
  "volcano",
  "snowpeak",
  "sky_sanctum",
  "cyber_express",
  "titan_foundry"
]);
var ALLOWED_WEATHERS = /* @__PURE__ */ new Set([
  "random",
  "sunny",
  "rain",
  "thunderstorm",
  "snow",
  "blizzard",
  "fog",
  "sandstorm",
  "heatwave"
]);
var ALLOWED_VARIANTS = /* @__PURE__ */ new Set([
  "standard",
  "raid_boss"
]);
var CONTROL_ACTIONS = [
  "up",
  "down",
  "left",
  "right",
  "attack",
  "skill1",
  "skill2",
  "skill3",
  "block",
  "dash",
  "rage"
];
var rooms = /* @__PURE__ */ new Map();
var socketToRoom = /* @__PURE__ */ new Map();
var rateBuckets2 = /* @__PURE__ */ new Map();
function checkRateLimit(socketId, bucket, maxCount, windowMs) {
  const key = `${socketId}:${bucket}`;
  const now = Date.now();
  const entry = rateBuckets2.get(key);
  if (!entry || now >= entry.resetAt) {
    rateBuckets2.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxCount) {
    return false;
  }
  entry.count += 1;
  return true;
}
function clearSocketRates(socketId) {
  const prefix = `${socketId}:`;
  for (const key of rateBuckets2.keys()) {
    if (key.startsWith(prefix)) {
      rateBuckets2.delete(key);
    }
  }
}
function sanitizeName(raw, fallback, maxLen = 20) {
  if (typeof raw !== "string") return fallback;
  const cleaned = raw.replace(/[<>"'`\x00-\x1F\x7F]/g, "").trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}
function sanitizeCharId(raw) {
  return typeof raw === "string" && ALLOWED_CHARS.has(raw) ? raw : "doraemon";
}
function sanitizeCharLevel(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.min(3, Math.floor(n)));
}
function sanitizeVerifiedSkin(socketId, characterId, rawSkinId) {
  const authed = getAuthenticatedUserBySocketId(socketId);
  if (typeof rawSkinId === "string" && rawSkinId.trim()) {
    const cleanSkin = rawSkinId.trim();
    const def = SKIN_BY_ID.get(cleanSkin);
    if (def && def.charId === characterId && authed && authed.ownedSkins.includes(cleanSkin)) {
      return { userId: authed.id, skinId: cleanSkin };
    }
  }
  return { userId: authed?.id, skinId: null };
}
function sanitizeVisibility(raw, fallback = "private") {
  return raw === "public" || raw === "private" ? raw : fallback;
}
function sanitizeMaxPlayers(raw, fallback = 8) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(2, Math.min(12, Math.floor(n)));
}
function sanitizeTeamSize(raw, fallback = 1) {
  const n = Number(raw);
  if (n === 1 || n === 2 || n === 3 || n === 4) return n;
  return fallback;
}
function sanitizeAccessories(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    if (typeof item === "string" && ALLOWED_ACCESSORIES.has(item) && !out.includes(item)) {
      out.push(item);
      if (out.length >= 2) break;
    }
  }
  return out;
}
function sanitizeAccLevels(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [k, v] of Object.entries(raw)) {
    if (!ALLOWED_ACCESSORIES.has(k)) continue;
    const n = Number(v);
    if (Number.isFinite(n)) {
      out[k] = Math.max(1, Math.min(10, Math.floor(n)));
    }
  }
  return out;
}
function sanitizeRules(raw, prev) {
  const base = prev || {
    variant: "standard",
    teamSize: 1,
    mapId: "city",
    roundTime: 90,
    totalRounds: 3,
    weather: "random",
    dynamicWeather: true,
    rageEnabled: true,
    weatherEffectsEnabled: true
  };
  if (!raw || typeof raw !== "object") return base;
  const r = raw;
  const variant = typeof r.variant === "string" && ALLOWED_VARIANTS.has(r.variant) ? r.variant : base.variant;
  const teamSize = variant === "raid_boss" ? 4 : sanitizeTeamSize(r.teamSize, base.teamSize);
  const mapId = typeof r.mapId === "string" && ALLOWED_MAPS.has(r.mapId) ? r.mapId : base.mapId;
  const roundTime = variant === "raid_boss" ? 0 : [0, 60, 90, 120, 180].includes(Number(r.roundTime)) ? Number(r.roundTime) : base.roundTime;
  const parsedRounds = Math.floor(Number(r.totalRounds));
  const totalRounds = variant === "raid_boss" ? 1 : Number.isFinite(parsedRounds) && parsedRounds >= 1 && parsedRounds <= 15 ? parsedRounds : base.totalRounds;
  const weather = typeof r.weather === "string" && ALLOWED_WEATHERS.has(r.weather) ? r.weather : base.weather;
  return {
    variant,
    teamSize,
    mapId,
    roundTime,
    totalRounds,
    weather,
    dynamicWeather: typeof r.dynamicWeather === "boolean" ? r.dynamicWeather : base.dynamicWeather,
    rageEnabled: typeof r.rageEnabled === "boolean" ? r.rageEnabled : base.rageEnabled,
    weatherEffectsEnabled: typeof r.weatherEffectsEnabled === "boolean" ? r.weatherEffectsEnabled : base.weatherEffectsEnabled
  };
}
function generateRoomCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 24; attempt++) {
    let code = "";
    const bytes = crypto3.randomBytes(6);
    for (let i = 0; i < 6; i++) {
      code += alphabet[bytes[i] % alphabet.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto3.randomBytes(3).toString("hex").toUpperCase();
}
function getTeams(room) {
  const teamRed = [];
  const teamBlue = [];
  const isRaid = room.rules.variant === "raid_boss";
  const cap = isRaid ? 4 : room.rules.teamSize;
  if (isRaid) {
    room.host.team = 0;
  } else if (room.host.team !== 0 && room.host.team !== 1) {
    room.host.team = 0;
  }
  const allPlayers = [room.host, ...room.members];
  for (const p of allPlayers) {
    if (isRaid) {
      if (p.team === 1) {
        p.team = teamRed.length < cap ? 0 : "spectator";
      }
      if (p.team === 0 && teamRed.length < cap) {
        teamRed.push(p);
      } else if (p.id === room.host.id) {
        p.team = 0;
        teamRed.push(p);
      } else {
        p.team = "spectator";
      }
    } else if (p.team === 0 && teamRed.length < cap) {
      teamRed.push(p);
    } else if (p.team === 1 && teamBlue.length < cap) {
      teamBlue.push(p);
    } else if (p.id === room.host.id) {
      if (teamRed.length < cap) {
        p.team = 0;
        teamRed.push(p);
      } else {
        p.team = 1;
        teamBlue.push(p);
      }
    } else {
      p.team = "spectator";
    }
  }
  return { teamRed, teamBlue };
}
function syncRoles(room) {
  if (room.rules.variant !== "raid_boss" && room.rules.teamSize === 1 && room.members.length > 0) {
    const { teamBlue: teamBlue2 } = getTeams(room);
    if (teamBlue2.length === 0) {
      const candidate = room.members.find((m) => m.id === room.activeChallengerId && m.team !== 0) || room.members.find((m) => m.connected && m.team !== 0) || room.members.find((m) => m.team !== 0) || null;
      if (candidate) {
        candidate.team = 1;
      }
    }
  }
  const { teamRed, teamBlue } = getTeams(room);
  room.host.role = "host";
  room.host.ready = true;
  for (const m of room.members) {
    m.role = m.team === 0 || m.team === 1 ? "guest" : "spectator";
  }
  const primaryOpponent = room.rules.variant === "raid_boss" ? teamRed.find((m) => m.id !== room.host.id) || null : room.host.team === 0 ? teamBlue[0] || null : teamRed[0] || null;
  room.activeChallengerId = primaryOpponent ? primaryOpponent.id : null;
  return primaryOpponent;
}
function findPlayerInRoom(room, memberId) {
  if (room.host.id === memberId) return room.host;
  return room.members.find((m) => m.id === memberId) || null;
}
function toPublicPlayer(p) {
  return {
    id: p.id,
    userId: p.userId,
    role: p.role,
    team: p.team,
    name: p.name,
    characterId: p.characterId,
    characterLevel: p.characterLevel,
    skinId: p.skinId,
    accessories: p.accessories,
    accessoryLevels: p.accessoryLevels,
    ready: p.ready,
    connected: p.connected,
    wins: p.wins,
    pingMs: p.pingMs ?? null,
    jitterMs: p.jitterMs ?? null
  };
}
function toPublicRoom(room) {
  const activeGuest = syncRoles(room);
  const { teamRed, teamBlue } = getTeams(room);
  return {
    code: room.code,
    roomName: room.roomName,
    visibility: room.visibility,
    maxPlayers: room.maxPlayers,
    status: room.status,
    countdownSeconds: room.countdownSeconds,
    host: toPublicPlayer(room.host),
    guest: activeGuest ? toPublicPlayer(activeGuest) : null,
    teamRed: teamRed.map(toPublicPlayer),
    teamBlue: teamBlue.map(toPublicPlayer),
    members: room.members.map(toPublicPlayer),
    activeChallengerId: room.activeChallengerId,
    autoRotateWinner: room.autoRotateWinner,
    rules: room.rules,
    expiresAt: room.expiresAt
  };
}
function getPublicRoomList() {
  const now = Date.now();
  const list = [];
  for (const room of rooms.values()) {
    if (room.visibility !== "public") continue;
    if (now > room.expiresAt) continue;
    list.push({
      code: room.code,
      roomName: room.roomName,
      hostName: room.host.name,
      hostPingMs: room.host.pingMs ?? null,
      hostJitterMs: room.host.jitterMs ?? null,
      status: room.status,
      memberCount: 1 + room.members.length,
      maxPlayers: room.maxPlayers,
      teamSize: room.rules.teamSize,
      variant: room.rules.variant,
      mapId: room.rules.mapId
    });
  }
  list.sort((a, b) => {
    const aWait = a.status === "waiting" ? 0 : 1;
    const bWait = b.status === "waiting" ? 0 : 1;
    if (aWait !== bWait) return aWait - bWait;
    return b.memberCount - a.memberCount;
  });
  return list;
}
function broadcastPublicRooms(io) {
  io.emit("room:public_list", getPublicRoomList());
}
function touchRoom(room) {
  const now = Date.now();
  room.lastActivityAt = now;
  room.expiresAt = now + ROOM_IDLE_TTL_MS;
}
function cancelCountdown(room) {
  if (room.countdownTimer) {
    clearInterval(room.countdownTimer);
    room.countdownTimer = null;
  }
  if (room.status === "countdown") {
    room.status = "waiting";
    room.countdownSeconds = 0;
  }
}
function destroyRoom(io, room, reason, message) {
  cancelCountdown(room);
  if (room.host.disconnectTimer) clearTimeout(room.host.disconnectTimer);
  socketToRoom.delete(room.host.socketId);
  for (const m of room.members) {
    if (m.disconnectTimer) clearTimeout(m.disconnectTimer);
    socketToRoom.delete(m.socketId);
  }
  io.to(room.code).emit("room:closed", { code: room.code, reason, message });
  io.in(room.code).socketsLeave(room.code);
  rooms.delete(room.code);
  broadcastPublicRooms(io);
}
function leavePreviousMembership(io, socket) {
  const existing = socketToRoom.get(socket.id);
  if (!existing) return;
  const room = rooms.get(existing.code);
  socketToRoom.delete(socket.id);
  socket.leave(existing.code);
  if (!room) return;
  if (existing.memberId === room.host.id) {
    destroyRoom(io, room, "host_left", "Host \u0111\xE3 r\u1EDDi ph\xF2ng v\xE0 \u0111\xF3ng tr\u1EADn \u0111\u1EA5u.");
    return;
  }
  const idx = room.members.findIndex((m) => m.id === existing.memberId);
  if (idx < 0) return;
  const leaving = room.members[idx];
  if (leaving.disconnectTimer) clearTimeout(leaving.disconnectTimer);
  const wasSeated = leaving.team === 0 || leaving.team === 1;
  const wasPlaying = wasSeated && room.status === "playing";
  room.members.splice(idx, 1);
  room.lastInputSeqByMember.delete(leaving.id);
  if (wasSeated) {
    cancelCountdown(room);
    if (leaving.id === room.activeChallengerId) {
      room.activeChallengerId = null;
    }
    syncRoles(room);
    const { teamRed, teamBlue } = getTeams(room);
    const matchCollapsed = room.rules.variant === "raid_boss" ? teamRed.length < 2 : teamRed.length === 0 || teamBlue.length === 0;
    if (wasPlaying && matchCollapsed) {
      room.status = "waiting";
    }
    touchRoom(room);
    io.to(room.code).emit("room:peer_left", {
      role: "guest",
      wasPlaying: wasPlaying && matchCollapsed,
      message: wasPlaying ? `${leaving.name} \u0111\xE3 tho\xE1t tr\u1EADn \u0111\u1EA5u.` : `${leaving.name} \u0111\xE3 r\u1EDDi \u0111\u1ED9i h\xECnh.`
    });
  } else {
    touchRoom(room);
  }
  io.to(room.code).emit("room:state", toPublicRoom(room));
  broadcastPublicRooms(io);
}
function validateMatchReady(room) {
  syncRoles(room);
  const { teamRed, teamBlue } = getTeams(room);
  if (!room.host.connected) {
    return { ok: false, error: "Host ch\u01B0a k\u1EBFt n\u1ED1i \u1ED5n \u0111\u1ECBnh." };
  }
  if (room.rules.variant === "raid_boss") {
    if (teamRed.length < 2 || teamRed.length > 4) {
      return {
        ok: false,
        error: "C\u1EA7n t\u1EEB 2 \u0111\u1EBFn 4 ng\u01B0\u1EDDi ch\u01A1i \u1EDF \u0110\u1ED9i \u0110\u1ECF \u0111\u1EC3 b\u1EAFt \u0111\u1EA7u Co-op Raid Boss."
      };
    }
    for (const p of teamRed) {
      if (!p.connected) {
        return { ok: false, error: `${p.name} \u0111ang m\u1EA5t k\u1EBFt n\u1ED1i.` };
      }
      if (p.id !== room.host.id && !p.ready) {
        return { ok: false, error: `${p.name} ch\u01B0a nh\u1EA5n S\u1EB5n s\xE0ng.` };
      }
    }
    return { ok: true };
  }
  if (teamRed.length === 0 || teamBlue.length === 0) {
    return {
      ok: false,
      error: "C\u1EA7n \xEDt nh\u1EA5t 1 ng\u01B0\u1EDDi ch\u01A1i \u1EDF c\u1EA3 \u0110\u1ED9i \u0110\u1ECF v\xE0 \u0110\u1ED9i Xanh \u0111\u1EC3 b\u1EAFt \u0111\u1EA7u."
    };
  }
  for (const p of [...teamRed, ...teamBlue]) {
    if (!p.connected) {
      return { ok: false, error: `${p.name} \u0111ang m\u1EA5t k\u1EBFt n\u1ED1i.` };
    }
    if (p.id !== room.host.id && !p.ready) {
      return { ok: false, error: `${p.name} ch\u01B0a nh\u1EA5n S\u1EB5n s\xE0ng.` };
    }
  }
  return { ok: true };
}
async function startServer() {
  loadDb();
  const app = express();
  app.use(express.json({ limit: "16kb" }));
  const httpServer = http.createServer(app);
  httpServer.on("connection", (tcpSocket) => {
    tcpSocket.setNoDelay(true);
    tcpSocket.setKeepAlive(true, 1e4);
  });
  const io = new Server(httpServer, {
    cors: { origin: true, credentials: true },
    transports: ["websocket", "polling"],
    allowUpgrades: true,
    upgradeTimeout: 5e3,
    perMessageDeflate: false,
    httpCompression: false,
    pingInterval: 1e4,
    pingTimeout: 8e3,
    maxHttpBufferSize: 4 * 1024 * 1024
  });
  setupSocial(io, {
    getRoomInfo: (socketId) => {
      const membership = socketToRoom.get(socketId);
      if (!membership) return null;
      const room = rooms.get(membership.code);
      if (!room) return null;
      return {
        code: room.code,
        roomName: room.roomName,
        status: room.status,
        memberCount: 1 + room.members.length,
        maxPlayers: room.maxPlayers
      };
    }
  });
  app.get("/api/health", (_req, res) => {
    const stats = getPresenceStats();
    res.json({
      ok: true,
      activeRooms: rooms.size,
      online: stats.online,
      accounts: stats.accounts
    });
  });
  const latestSocketPing = /* @__PURE__ */ new Map();
  const applySocketPingReport = (socketId, rawPing, rawJitter) => {
    if (typeof rawPing !== "number" || !Number.isFinite(rawPing) || rawPing <= 0 || rawPing >= 9999) {
      return;
    }
    const cleanPing = Math.max(1, Math.min(9999, Math.round(rawPing)));
    const cleanJitter = typeof rawJitter === "number" && Number.isFinite(rawJitter) && rawJitter >= 0 && rawJitter < 9999 ? Math.round(rawJitter) : null;
    latestSocketPing.set(socketId, { pingMs: cleanPing, jitterMs: cleanJitter });
    updateSocketPing(socketId, cleanPing);
    const membership = socketToRoom.get(socketId);
    if (!membership) return;
    const room = rooms.get(membership.code);
    const player = room ? findPlayerInRoom(room, membership.memberId) : null;
    if (!room || !player) return;
    const prevPing = player.pingMs;
    const prevJitter = player.jitterMs;
    const pingChanged = prevPing !== cleanPing;
    const jitterChanged = cleanJitter !== null && prevJitter !== cleanJitter;
    if (!pingChanged && !jitterChanged) return;
    player.pingMs = cleanPing;
    if (cleanJitter !== null) {
      player.jitterMs = cleanJitter;
    }
    const now = Date.now();
    const firstReading = prevPing === null;
    const bigShift = prevPing !== null && Math.abs(prevPing - cleanPing) >= 12;
    const intervalElapsed = now - (room.lastPingBroadcastAt || 0) >= 750;
    if (!firstReading && !bigShift && !intervalElapsed) return;
    room.lastPingBroadcastAt = now;
    const pings = {};
    const jitters = {};
    for (const m of [room.host, ...room.members]) {
      if (typeof m.pingMs === "number") {
        pings[m.id] = m.pingMs;
      }
      if (typeof m.jitterMs === "number") {
        jitters[m.id] = m.jitterMs;
      }
    }
    io.to(room.code).emit("room:pings", { pings, jitters });
  };
  io.on("connection", (socket) => {
    socket.on(
      "net:ping",
      (clientPayload, ack) => {
        const clientTs = typeof clientPayload === "number" ? clientPayload : typeof clientPayload?.ts === "number" ? clientPayload.ts : Date.now();
        if (typeof ack === "function") {
          ack(Date.now(), clientTs);
        }
        if (clientPayload && typeof clientPayload === "object" && typeof clientPayload.pingMs === "number") {
          applySocketPingReport(socket.id, clientPayload.pingMs, clientPayload.jitterMs);
        }
      }
    );
    socket.on("net:ping_report", (payload) => {
      if (!payload || typeof payload !== "object") return;
      const p = payload;
      applySocketPingReport(socket.id, p.pingMs, p.jitterMs);
    });
    socket.on("room:list_public", (_payload, ack) => {
      const list = getPublicRoomList();
      ack?.({ ok: true, rooms: list });
      socket.emit("room:public_list", list);
    });
    socket.on("room:create", (payload, ack) => {
      if (!checkRateLimit(socket.id, "room_write", 8, 1e4)) {
        ack?.({ ok: false, error: "B\u1EA1n thao t\xE1c qu\xE1 nhanh, vui l\xF2ng th\u1EED l\u1EA1i sau v\xE0i gi\xE2y." });
        return;
      }
      leavePreviousMembership(io, socket);
      const p = payload && typeof payload === "object" ? payload : {};
      const code = generateRoomCode();
      const token = crypto3.randomUUID();
      const memberId = crypto3.randomUUID().slice(0, 10);
      const hostName = sanitizeName(p.name, "Player 1");
      const visibility = sanitizeVisibility(p.visibility, "private");
      const rules = sanitizeRules(p.rules);
      const maxPlayers = Math.max(rules.teamSize * 2, sanitizeMaxPlayers(p.maxPlayers, Math.max(6, rules.teamSize * 2)));
      const roomName = sanitizeName(p.roomName, `Ph\xF2ng c\u1EE7a ${hostName}`, 28);
      const now = Date.now();
      const hostCharId = sanitizeCharId(p.characterId);
      const hostSkinCheck = sanitizeVerifiedSkin(socket.id, hostCharId, p.skinId);
      const room = {
        code,
        roomName,
        visibility,
        maxPlayers,
        autoRotateWinner: Boolean(p.autoRotateWinner),
        status: "waiting",
        countdownSeconds: 0,
        countdownTimer: null,
        host: {
          id: memberId,
          userId: hostSkinCheck.userId,
          role: "host",
          team: 0,
          socketId: socket.id,
          token,
          name: hostName,
          characterId: hostCharId,
          characterLevel: sanitizeCharLevel(p.characterLevel),
          skinId: hostSkinCheck.skinId,
          accessories: sanitizeAccessories(p.accessories),
          accessoryLevels: sanitizeAccLevels(p.accessoryLevels),
          ready: true,
          connected: true,
          wins: 0,
          pingMs: latestSocketPing.get(socket.id)?.pingMs ?? null,
          jitterMs: latestSocketPing.get(socket.id)?.jitterMs ?? null,
          disconnectTimer: null
        },
        members: [],
        activeChallengerId: null,
        rules,
        expiresAt: now + ROOM_IDLE_TTL_MS,
        lastActivityAt: now,
        lastInputSeqByMember: /* @__PURE__ */ new Map(),
        lastSnapshotTick: -1,
        lastSnapshot: null,
        chatHistory: []
      };
      rooms.set(code, room);
      socketToRoom.set(socket.id, { code, memberId });
      socket.join(code);
      const state = toPublicRoom(room);
      ack?.({ ok: true, role: "host", memberId, playerToken: token, room: state, chatHistory: [] });
      socket.emit("room:state", state);
      broadcastPublicRooms(io);
    });
    socket.on("room:join", (payload, ack) => {
      if (!checkRateLimit(socket.id, "room_write", 8, 1e4)) {
        ack?.({ ok: false, error: "B\u1EA1n th\u1EED v\xE0o ph\xF2ng qu\xE1 nhanh, vui l\xF2ng \u0111\u1EE3i." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const code = typeof p.code === "string" ? p.code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "") : "";
      if (code.length < 4 || code.length > 8) {
        ack?.({ ok: false, error: "M\xE3 ph\xF2ng kh\xF4ng h\u1EE3p l\u1EC7." });
        return;
      }
      const room = rooms.get(code);
      if (!room) {
        ack?.({ ok: false, error: "Ph\xF2ng kh\xF4ng t\u1ED3n t\u1EA1i ho\u1EB7c \u0111\xE3 h\u1EBFt h\u1EA1n." });
        return;
      }
      if (Date.now() > room.expiresAt) {
        destroyRoom(io, room, "expired", "Ph\xF2ng \u0111\xE3 h\u1EBFt h\u1EA1n do kh\xF4ng ho\u1EA1t \u0111\u1ED9ng.");
        ack?.({ ok: false, error: "Ph\xF2ng \u0111\xE3 h\u1EBFt h\u1EA1n." });
        return;
      }
      if (1 + room.members.length >= room.maxPlayers) {
        ack?.({ ok: false, error: `Ph\xF2ng \u0111\xE3 \u0111\u1EA7y (${room.maxPlayers}/${room.maxPlayers} ng\u01B0\u1EDDi)!` });
        return;
      }
      leavePreviousMembership(io, socket);
      const token = crypto3.randomUUID();
      const memberId = crypto3.randomUUID().slice(0, 10);
      const { teamRed, teamBlue } = getTeams(room);
      const cap = room.rules.teamSize;
      let assignedTeam = "spectator";
      if (room.status === "waiting" || room.status === "ended") {
        if (room.rules.variant === "raid_boss") {
          if (teamRed.length < 4) assignedTeam = 0;
        } else if (teamBlue.length < cap && teamBlue.length <= teamRed.length) {
          assignedTeam = 1;
        } else if (teamRed.length < cap) {
          assignedTeam = 0;
        } else if (teamBlue.length < cap) {
          assignedTeam = 1;
        }
      }
      const memberCharId = sanitizeCharId(p.characterId);
      const memberSkinCheck = sanitizeVerifiedSkin(socket.id, memberCharId, p.skinId);
      const member = {
        id: memberId,
        userId: memberSkinCheck.userId,
        role: assignedTeam === "spectator" ? "spectator" : "guest",
        team: assignedTeam,
        socketId: socket.id,
        token,
        name: sanitizeName(p.name, `Ng\u01B0\u1EDDi ch\u01A1i ${room.members.length + 2}`),
        characterId: memberCharId,
        characterLevel: sanitizeCharLevel(p.characterLevel),
        skinId: memberSkinCheck.skinId,
        accessories: sanitizeAccessories(p.accessories),
        accessoryLevels: sanitizeAccLevels(p.accessoryLevels),
        ready: false,
        connected: true,
        wins: 0,
        pingMs: latestSocketPing.get(socket.id)?.pingMs ?? null,
        jitterMs: latestSocketPing.get(socket.id)?.jitterMs ?? null,
        disconnectTimer: null
      };
      room.members.push(member);
      syncRoles(room);
      touchRoom(room);
      socketToRoom.set(socket.id, { code, memberId: member.id });
      socket.join(code);
      const state = toPublicRoom(room);
      ack?.({
        ok: true,
        role: member.role,
        memberId: member.id,
        playerToken: token,
        room: state,
        lastSnapshot: room.status === "playing" ? room.lastSnapshot : null,
        chatHistory: room.chatHistory
      });
      io.to(code).emit("room:state", state);
      broadcastPublicRooms(io);
    });
    socket.on("room:rejoin", (payload, ack) => {
      const p = payload && typeof payload === "object" ? payload : {};
      const code = typeof p.code === "string" ? p.code.trim().toUpperCase() : "";
      const token = typeof p.playerToken === "string" ? p.playerToken : "";
      const room = rooms.get(code);
      if (!room || !token) {
        ack?.({ ok: false, error: "Ph\xF2ng kh\xF4ng c\xF2n t\u1ED3n t\u1EA1i." });
        return;
      }
      let matched = null;
      if (room.host.token === token) matched = room.host;
      else matched = room.members.find((m) => m.token === token) || null;
      if (!matched) {
        ack?.({ ok: false, error: "Phi\xEAn k\u1EBFt n\u1ED1i kh\xF4ng h\u1EE3p l\u1EC7." });
        return;
      }
      if (matched.disconnectTimer) {
        clearTimeout(matched.disconnectTimer);
        matched.disconnectTimer = null;
      }
      socketToRoom.delete(matched.socketId);
      matched.socketId = socket.id;
      matched.connected = true;
      const cachedPing = latestSocketPing.get(socket.id);
      if (cachedPing) {
        matched.pingMs = cachedPing.pingMs;
        matched.jitterMs = cachedPing.jitterMs;
      }
      socketToRoom.set(socket.id, { code, memberId: matched.id });
      socket.join(code);
      touchRoom(room);
      const state = toPublicRoom(room);
      ack?.({
        ok: true,
        role: matched.role,
        memberId: matched.id,
        room: state,
        lastSnapshot: room.status === "playing" ? room.lastSnapshot : null,
        chatHistory: room.chatHistory
      });
      io.to(code).emit("room:state", state);
      if (matched.role !== "spectator") {
        socket.to(code).emit("room:peer_reconnected", {
          role: matched.role,
          name: matched.name
        });
      }
    });
    socket.on("room:select", (payload) => {
      if (!checkRateLimit(socket.id, "lobby_update", 20, 5e3)) return;
      const membership = socketToRoom.get(socket.id);
      if (!membership) return;
      const room = rooms.get(membership.code);
      if (!room || room.status !== "waiting" && room.status !== "ended") return;
      const player = findPlayerInRoom(room, membership.memberId);
      if (!player) return;
      const p = payload && typeof payload === "object" ? payload : {};
      if (p.characterId !== void 0) {
        player.characterId = sanitizeCharId(p.characterId);
      }
      if (p.skinId !== void 0 || p.characterId !== void 0) {
        const verified = sanitizeVerifiedSkin(socket.id, player.characterId, p.skinId !== void 0 ? p.skinId : player.skinId);
        player.userId = verified.userId || player.userId;
        player.skinId = verified.skinId;
      }
      if (p.characterLevel !== void 0) player.characterLevel = sanitizeCharLevel(p.characterLevel);
      if (p.accessories !== void 0) player.accessories = sanitizeAccessories(p.accessories);
      if (p.accessoryLevels !== void 0) player.accessoryLevels = sanitizeAccLevels(p.accessoryLevels);
      if (p.name !== void 0) player.name = sanitizeName(p.name, player.name);
      touchRoom(room);
      io.to(room.code).emit("room:state", toPublicRoom(room));
      if (player.role === "host" && p.name !== void 0) {
        broadcastPublicRooms(io);
      }
    });
    socket.on("room:switch_team", (payload, ack) => {
      if (!checkRateLimit(socket.id, "lobby_update", 15, 5e3)) return;
      const membership = socketToRoom.get(socket.id);
      if (!membership) return;
      const room = rooms.get(membership.code);
      if (!room || room.status !== "waiting" && room.status !== "ended") {
        ack?.({ ok: false, error: "Kh\xF4ng th\u1EC3 \u0111\u1ED5i \u0111\u1ED9i khi tr\u1EADn \u0111ang di\u1EC5n ra." });
        return;
      }
      const player = findPlayerInRoom(room, membership.memberId);
      if (!player) return;
      const p = payload && typeof payload === "object" ? payload : {};
      const targetTeam = p.targetTeam === 0 || p.targetTeam === 1 || p.targetTeam === "spectator" ? p.targetTeam : null;
      if (targetTeam === null) {
        ack?.({ ok: false, error: "\u0110\u1ED9i m\u1EE5c ti\xEAu kh\xF4ng h\u1EE3p l\u1EC7." });
        return;
      }
      if (player.id === room.host.id && targetTeam === "spectator") {
        ack?.({ ok: false, error: "Host ph\u1EA3i \u1EDF m\u1ED9t trong hai \u0111\u1ED9i thi \u0111\u1EA5u." });
        return;
      }
      if (player.team === targetTeam) {
        ack?.({ ok: true, room: toPublicRoom(room) });
        return;
      }
      if (room.rules.variant === "raid_boss" && targetTeam === 1) {
        ack?.({
          ok: false,
          error: "Trong ch\u1EBF \u0111\u1ED9 Raid Boss Co-op, t\u1EA5t c\u1EA3 ng\u01B0\u1EDDi ch\u01A1i c\xF9ng chi\u1EBFn \u0111\u1EA5u \u1EDF \u0110\u1ED9i \u0110\u1ECF ch\u1ED1ng H\u1EAFc \u0110\u1EBF H\u01B0 Kh\xF4ng."
        });
        return;
      }
      const { teamRed, teamBlue } = getTeams(room);
      const cap = room.rules.variant === "raid_boss" ? 4 : room.rules.teamSize;
      if (targetTeam === 0 && teamRed.length >= cap) {
        ack?.({ ok: false, error: `\u0110\u1ED9i \u0110\u1ECF \u0111\xE3 \u0111\u1EE7 ${cap}/${cap} ng\u01B0\u1EDDi.` });
        return;
      }
      if (targetTeam === 1 && teamBlue.length >= cap) {
        ack?.({ ok: false, error: `\u0110\u1ED9i Xanh \u0111\xE3 \u0111\u1EE7 ${cap}/${cap} ng\u01B0\u1EDDi.` });
        return;
      }
      cancelCountdown(room);
      player.team = targetTeam;
      if (player.id !== room.host.id) {
        player.ready = false;
      }
      syncRoles(room);
      touchRoom(room);
      const state = toPublicRoom(room);
      io.to(room.code).emit("room:state", state);
      ack?.({ ok: true, room: state });
    });
    socket.on("room:ready", (payload) => {
      if (!checkRateLimit(socket.id, "lobby_update", 15, 5e3)) return;
      const membership = socketToRoom.get(socket.id);
      if (!membership) return;
      const room = rooms.get(membership.code);
      if (!room) return;
      const player = findPlayerInRoom(room, membership.memberId);
      if (!player) return;
      const p = payload && typeof payload === "object" ? payload : {};
      player.ready = player.id === room.host.id ? true : Boolean(p.ready);
      if (!player.ready && room.status === "countdown" && (player.team === 0 || player.team === 1)) {
        cancelCountdown(room);
      }
      touchRoom(room);
      io.to(room.code).emit("room:state", toPublicRoom(room));
    });
    socket.on("room:update_rules", (payload) => {
      if (!checkRateLimit(socket.id, "lobby_update", 20, 5e3)) return;
      const membership = socketToRoom.get(socket.id);
      if (!membership) return;
      const room = rooms.get(membership.code);
      if (!room || membership.memberId !== room.host.id) return;
      if (room.status !== "waiting" && room.status !== "ended") return;
      const prevVariant = room.rules.variant;
      const prevSize = room.rules.teamSize;
      room.rules = sanitizeRules(payload, room.rules);
      room.maxPlayers = Math.max(room.maxPlayers, room.rules.teamSize * 2);
      if (room.rules.variant === "raid_boss" && prevVariant !== "raid_boss") {
        cancelCountdown(room);
        for (const m of room.members) {
          if (m.team === 1 || m.team === "spectator") {
            const { teamRed } = getTeams(room);
            if (teamRed.length < 4) {
              m.team = 0;
              m.ready = false;
            }
          }
        }
      } else if (room.rules.teamSize !== prevSize) {
        cancelCountdown(room);
        if (room.rules.teamSize > prevSize) {
          for (const m of room.members) {
            if (m.team !== "spectator") continue;
            const { teamRed, teamBlue } = getTeams(room);
            if (room.rules.variant === "raid_boss") {
              if (teamRed.length < 4) {
                m.team = 0;
                m.ready = false;
              }
            } else if (teamBlue.length < room.rules.teamSize && teamBlue.length <= teamRed.length) {
              m.team = 1;
              m.ready = false;
            } else if (teamRed.length < room.rules.teamSize) {
              m.team = 0;
              m.ready = false;
            } else if (teamBlue.length < room.rules.teamSize) {
              m.team = 1;
              m.ready = false;
            }
          }
        }
      }
      syncRoles(room);
      touchRoom(room);
      io.to(room.code).emit("room:state", toPublicRoom(room));
      broadcastPublicRooms(io);
    });
    socket.on("room:update_settings", (payload) => {
      if (!checkRateLimit(socket.id, "lobby_update", 15, 5e3)) return;
      const membership = socketToRoom.get(socket.id);
      if (!membership) return;
      const room = rooms.get(membership.code);
      if (!room || membership.memberId !== room.host.id) return;
      const p = payload && typeof payload === "object" ? payload : {};
      if (p.visibility !== void 0) room.visibility = sanitizeVisibility(p.visibility, room.visibility);
      if (p.roomName !== void 0) room.roomName = sanitizeName(p.roomName, room.roomName, 28);
      if (p.maxPlayers !== void 0) {
        const minReq = Math.max(1 + room.members.length, room.rules.teamSize * 2);
        room.maxPlayers = Math.max(minReq, sanitizeMaxPlayers(p.maxPlayers, room.maxPlayers));
      }
      if (typeof p.autoRotateWinner === "boolean") {
        room.autoRotateWinner = p.autoRotateWinner;
      }
      touchRoom(room);
      io.to(room.code).emit("room:state", toPublicRoom(room));
      broadcastPublicRooms(io);
    });
    socket.on("room:set_challenger", (payload, ack) => {
      if (!checkRateLimit(socket.id, "lobby_update", 15, 5e3)) return;
      const membership = socketToRoom.get(socket.id);
      if (!membership) return;
      const room = rooms.get(membership.code);
      if (!room || membership.memberId !== room.host.id) {
        ack?.({ ok: false, error: "Ch\u1EC9 Host m\u1EDBi c\xF3 th\u1EC3 \u0111i\u1EC1u ch\u1EC9nh ng\u01B0\u1EDDi \u0111\u1EA5u." });
        return;
      }
      if (room.status === "playing") {
        ack?.({ ok: false, error: "Kh\xF4ng th\u1EC3 \u0111\u1ED5i ng\u01B0\u1EDDi \u0111\u1EA5u khi tr\u1EADn \u0111ang di\u1EC5n ra." });
        return;
      }
      const p = payload && typeof payload === "object" ? payload : {};
      const targetId = typeof p.memberId === "string" ? p.memberId : "";
      const target = room.members.find((m) => m.id === targetId);
      if (!target) {
        ack?.({ ok: false, error: "Kh\xF4ng t\xECm th\u1EA5y th\xE0nh vi\xEAn trong ph\xF2ng." });
        return;
      }
      cancelCountdown(room);
      const opponentTeam = room.host.team === 0 ? 1 : 0;
      const { teamRed, teamBlue } = getTeams(room);
      const oppRoster = opponentTeam === 1 ? teamBlue : teamRed;
      if (oppRoster.length >= room.rules.teamSize && oppRoster.length > 0) {
        const bumped = oppRoster[oppRoster.length - 1];
        if (bumped && bumped.id !== target.id) {
          bumped.team = "spectator";
          bumped.ready = false;
        }
      }
      target.team = opponentTeam;
      target.ready = false;
      room.activeChallengerId = target.id;
      syncRoles(room);
      touchRoom(room);
      const pub = toPublicRoom(room);
      io.to(room.code).emit("room:state", pub);
      ack?.({ ok: true, room: pub });
    });
    socket.on("room:chat", (payload) => {
      if (!checkRateLimit(socket.id, "room_chat", 16, 8e3)) return;
      const membership = socketToRoom.get(socket.id);
      if (!membership) return;
      const room = rooms.get(membership.code);
      if (!room) return;
      const player = findPlayerInRoom(room, membership.memberId);
      if (!player) return;
      const p = payload && typeof payload === "object" ? payload : {};
      const rawText = typeof p.text === "string" ? p.text : "";
      const text = rawText.replace(/[\x00-\x1F\x7F]/g, "").trim().slice(0, 200);
      if (!text) return;
      touchRoom(room);
      const msg = {
        id: crypto3.randomUUID().slice(0, 8),
        senderId: player.id,
        senderName: player.name,
        senderRole: player.role,
        senderTeam: player.team,
        text,
        timestamp: Date.now()
      };
      room.chatHistory.push(msg);
      if (room.chatHistory.length > 50) {
        room.chatHistory.splice(0, room.chatHistory.length - 50);
      }
      io.to(room.code).emit("room:chat", msg);
    });
    socket.on("room:start", (_payload, ack) => {
      if (!checkRateLimit(socket.id, "room_write", 6, 1e4)) return;
      const membership = socketToRoom.get(socket.id);
      if (!membership) return;
      const room = rooms.get(membership.code);
      if (!room || membership.memberId !== room.host.id) {
        ack?.({ ok: false, error: "Ch\u1EC9 Host m\u1EDBi c\xF3 quy\u1EC1n b\u1EAFt \u0111\u1EA7u tr\u1EADn \u0111\u1EA5u." });
        return;
      }
      if (room.status !== "waiting" && room.status !== "ended") return;
      const check = validateMatchReady(room);
      if (!check.ok) {
        ack?.({ ok: false, error: check.error });
        return;
      }
      cancelCountdown(room);
      room.status = "countdown";
      room.countdownSeconds = 3;
      room.lastInputSeqByMember.clear();
      room.lastSnapshotTick = -1;
      room.lastSnapshot = null;
      touchRoom(room);
      io.to(room.code).emit("room:state", toPublicRoom(room));
      broadcastPublicRooms(io);
      ack?.({ ok: true });
      room.countdownTimer = setInterval(() => {
        if (!rooms.has(room.code) || room.status !== "countdown") {
          cancelCountdown(room);
          return;
        }
        const recheck = validateMatchReady(room);
        if (!recheck.ok) {
          cancelCountdown(room);
          io.to(room.code).emit("room:state", toPublicRoom(room));
          broadcastPublicRooms(io);
          return;
        }
        room.countdownSeconds -= 1;
        if (room.countdownSeconds <= 0) {
          cancelCountdown(room);
          room.status = "playing";
          room.countdownSeconds = 0;
          room.activeMatchToken = issueMatchVerificationToken(room.host.userId, room.code);
          room.matchStartedAt = Date.now();
          touchRoom(room);
          const pub = toPublicRoom(room);
          io.to(room.code).emit("room:state", pub);
          io.to(room.code).emit("room:match_start", { ...pub, matchToken: room.activeMatchToken });
          broadcastPublicRooms(io);
        } else {
          io.to(room.code).emit("room:state", toPublicRoom(room));
        }
      }, 1e3);
    });
    socket.on("room:return_lobby", () => {
      const membership = socketToRoom.get(socket.id);
      if (!membership) return;
      const room = rooms.get(membership.code);
      if (!room || membership.memberId !== room.host.id) return;
      cancelCountdown(room);
      room.status = "waiting";
      room.lastSnapshot = null;
      room.lastInputSeqByMember.clear();
      room.lastSnapshotTick = -1;
      if (room.autoRotateWinner && room.rules.teamSize === 1 && room.members.length >= 2) {
        const currIdx = room.members.findIndex((m) => m.id === room.activeChallengerId);
        if (currIdx >= 0) {
          const prevMember = room.members[currIdx];
          const nextIdx = (currIdx + 1) % room.members.length;
          const nextMember = room.members[nextIdx];
          if (prevMember && nextMember && prevMember.id !== nextMember.id) {
            prevMember.team = "spectator";
            nextMember.team = room.host.team === 0 ? 1 : 0;
            room.activeChallengerId = nextMember.id;
          }
        }
      }
      for (const m of room.members) {
        m.ready = false;
      }
      syncRoles(room);
      touchRoom(room);
      const pub = toPublicRoom(room);
      io.to(room.code).emit("room:state", pub);
      io.to(room.code).emit("room:returned_lobby", pub);
      broadcastPublicRooms(io);
    });
    socket.on("room:leave", () => {
      leavePreviousMembership(io, socket);
    });
    socket.on("room:close", () => {
      const membership = socketToRoom.get(socket.id);
      if (!membership) return;
      const room = rooms.get(membership.code);
      if (!room || membership.memberId !== room.host.id) return;
      destroyRoom(io, room, "host_closed", "Host \u0111\xE3 \u0111\xF3ng ph\xF2ng.");
    });
    socket.on("battle:input", (payload) => {
      if (!checkRateLimit(socket.id, "battle_input", 120, 1e3)) return;
      const membership = socketToRoom.get(socket.id);
      if (!membership) return;
      const room = rooms.get(membership.code);
      if (!room || room.status !== "playing" || !room.host.connected) return;
      if (membership.memberId === room.host.id) return;
      const { teamRed, teamBlue } = getTeams(room);
      const seatedOrder = [...teamRed, ...teamBlue];
      const fighterIndex = seatedOrder.findIndex((p2) => p2.id === membership.memberId);
      if (fighterIndex < 0) return;
      if (!payload || typeof payload !== "object") return;
      const p = payload;
      const seq = Number(p.seq);
      const prevSeq = room.lastInputSeqByMember.get(membership.memberId) ?? -1;
      if (!Number.isInteger(seq) || seq < 0 || seq <= prevSeq) return;
      if (!p.actions || typeof p.actions !== "object") return;
      const rawActions = p.actions;
      const cleanActions = {};
      for (const act of CONTROL_ACTIONS) {
        cleanActions[act] = Boolean(rawActions[act]);
      }
      const dtd = p.doubleTapDashDir === -1 || p.doubleTapDashDir === 1 ? p.doubleTapDashDir : 0;
      const isHeartbeat = Boolean(p.isHeartbeat);
      room.lastInputSeqByMember.set(membership.memberId, seq);
      room.lastActivityAt = Date.now();
      const inputOut = {
        seq,
        actions: cleanActions,
        doubleTapDashDir: dtd,
        fighterIndex
      };
      if (isHeartbeat) {
        io.to(room.host.socketId).volatile.emit("battle:input", inputOut);
      } else {
        io.to(room.host.socketId).emit("battle:input", inputOut);
      }
    });
    socket.on("battle:snapshot", (payload) => {
      if (!checkRateLimit(socket.id, "battle_snapshot", 120, 1e3)) return;
      const membership = socketToRoom.get(socket.id);
      if (!membership) return;
      const room = rooms.get(membership.code);
      if (!room || membership.memberId !== room.host.id || room.status !== "playing") return;
      if (!payload || typeof payload !== "object") return;
      const p = payload;
      const tick = Number(p.tick);
      if (!Number.isInteger(tick) || tick < 0 || tick <= room.lastSnapshotTick) return;
      if (!Array.isArray(p.fighters) || p.fighters.length < 2 || p.fighters.length > 8) return;
      room.lastSnapshotTick = tick;
      room.lastSnapshot = payload;
      room.lastActivityAt = Date.now();
      const hasUrgentEvents = Array.isArray(p.events) && p.events.length > 0;
      if (hasUrgentEvents || Boolean(p.isMatchOver)) {
        socket.to(room.code).emit("battle:snapshot", payload);
      } else {
        socket.to(room.code).volatile.emit("battle:snapshot", payload);
      }
    });
    socket.on("battle:match_over", (payload) => {
      const membership = socketToRoom.get(socket.id);
      if (!membership) return;
      const room = rooms.get(membership.code);
      if (!room || membership.memberId !== room.host.id || room.status !== "playing") return;
      const p = payload && typeof payload === "object" ? payload : {};
      const { teamRed, teamBlue } = getTeams(room);
      const winTeam = p.winnerTeam === 0 || p.winnerTeam === 1 ? p.winnerTeam : p.winner === "p1" ? 0 : p.winner === "p2" ? 1 : null;
      if (winTeam === 0) {
        for (const player of teamRed) player.wins += 1;
      } else if (winTeam === 1) {
        for (const player of teamBlue) player.wins += 1;
      }
      const tokenValid = room.activeMatchToken ? consumeMatchVerificationToken(room.activeMatchToken) : false;
      room.activeMatchToken = void 0;
      const serverDurationMs = Math.max(2e3, Date.now() - (room.matchStartedAt || Date.now()));
      const durationSec = Math.max(2, Math.min(3600, Math.round(serverDurationMs / 1e3)));
      const isRaid = room.rules.variant === "raid_boss";
      let broadcastPayload = { ...p };
      if (tokenValid && durationSec >= 3) {
        const rawStatsObj = p.p1Stats && typeof p.p1Stats === "object" ? p.p1Stats : {};
        const fallbackCombo = Number.isFinite(Number(rawStatsObj.maxCombo)) ? Math.max(0, Math.min(250, Math.floor(Number(rawStatsObj.maxCombo)))) : 0;
        if (isRaid) {
          const submittedRaw = Array.isArray(p.raidContributions) ? p.raidContributions : [];
          const raidNoDeaths = Boolean(p.raidNoDeaths);
          let serverShares = void 0;
          if (winTeam === 0 && teamRed.length > 0) {
            const playerCount = Math.max(2, Math.min(4, teamRed.length));
            const basePool = RAID_BALANCE.REWARDS.COOP_POOL_BASE + (playerCount - 2) * RAID_BALANCE.REWARDS.COOP_POOL_PER_EXTRA_PLAYER;
            const speedBonus = durationSec <= 120 ? 320 : durationSec <= 200 ? 160 : 0;
            const totalPool = Math.min(6200, basePool + speedBonus + (raidNoDeaths ? 360 : 0));
            serverShares = computeRaidRewardShares(
              teamRed.map((pl, idx) => {
                const sub = submittedRaw.find(
                  (entry) => entry && typeof entry === "object" && Number(entry.fighterIndex) === idx
                );
                return {
                  fighterIndex: idx,
                  playerName: pl.name,
                  userId: pl.userId,
                  damageDealt: Math.max(0, Math.min(2e5, Number(sub?.damageDealt ?? 0))),
                  mechanicScore: Math.max(0, Math.min(2e4, Number(sub?.mechanicScore ?? 0))),
                  supportScore: Math.max(0, Math.min(2e4, Number(sub?.supportScore ?? 0))),
                  survived: sub?.survived !== void 0 ? Boolean(sub.survived) : true
                };
              }),
              totalPool
            );
            broadcastPayload = {
              ...broadcastPayload,
              raidContributions: serverShares,
              raidClearTimeMs: serverDurationMs
            };
          }
          teamRed.forEach((pl, idx) => {
            const authedUser = (pl.userId ? getUserById(pl.userId) : null) || getAuthenticatedUserBySocketId(pl.socketId);
            if (!authedUser) return;
            const shareRow = serverShares?.find((s) => s.fighterIndex === idx);
            recordServerValidatedMatchResult(authedUser, {
              mode: pl.id === room.host.id ? "online_host" : "online_guest",
              charId: pl.characterId,
              oppCharId: RAID_BOSS_ID,
              won: winTeam === 0,
              durationSec,
              maxCombo: fallbackCombo,
              isRaid: true,
              raidClearTimeMs: winTeam === 0 ? serverDurationMs : void 0,
              raidNoDeaths: winTeam === 0 && raidNoDeaths,
              coinsAwarded: shareRow ? shareRow.coinsAwarded : 0
            });
            emitCloudProfileToUser(authedUser.id);
          });
        } else {
          for (const pl of [...teamRed, ...teamBlue]) {
            const authedUser = (pl.userId ? getUserById(pl.userId) : null) || getAuthenticatedUserBySocketId(pl.socketId);
            if (!authedUser) continue;
            const oppCharId = (pl.team === 0 ? teamBlue[0]?.characterId : teamRed[0]?.characterId) || "doraemon";
            recordServerValidatedMatchResult(authedUser, {
              mode: pl.id === room.host.id ? "online_host" : "online_guest",
              charId: pl.characterId,
              oppCharId,
              won: winTeam === 0 && pl.team === 0 || winTeam === 1 && pl.team === 1,
              durationSec,
              maxCombo: fallbackCombo
            });
            emitCloudProfileToUser(authedUser.id);
          }
        }
      }
      room.status = "ended";
      touchRoom(room);
      socket.to(room.code).emit("battle:match_over", broadcastPayload);
      io.to(room.code).emit("room:state", toPublicRoom(room));
      broadcastPublicRooms(io);
    });
    socket.on("disconnect", () => {
      clearSocketRates(socket.id);
      latestSocketPing.delete(socket.id);
      const membership = socketToRoom.get(socket.id);
      if (!membership) return;
      const room = rooms.get(membership.code);
      if (!room) {
        socketToRoom.delete(socket.id);
        return;
      }
      const player = findPlayerInRoom(room, membership.memberId);
      if (!player || player.socketId !== socket.id) return;
      player.connected = false;
      if (player.id === room.host.id || player.team === 0 || player.team === 1) {
        cancelCountdown(room);
        socket.to(room.code).emit("room:peer_disconnected", {
          role: player.role,
          name: player.name,
          graceSeconds: Math.round(RECONNECT_GRACE_MS / 1e3)
        });
      }
      io.to(room.code).emit("room:state", toPublicRoom(room));
      if (player.disconnectTimer) clearTimeout(player.disconnectTimer);
      player.disconnectTimer = setTimeout(() => {
        const currentRoom = rooms.get(room.code);
        if (!currentRoom) return;
        const currentPlayer = findPlayerInRoom(currentRoom, membership.memberId);
        if (!currentPlayer || currentPlayer.connected) return;
        if (currentPlayer.id === currentRoom.host.id) {
          destroyRoom(
            io,
            currentRoom,
            "host_disconnected",
            "Host m\u1EA5t k\u1EBFt n\u1ED1i qu\xE1 l\xE2u, ph\xF2ng \u0111\xE3 \u0111\xF3ng."
          );
        } else {
          socketToRoom.delete(currentPlayer.socketId);
          currentRoom.lastInputSeqByMember.delete(currentPlayer.id);
          const idx = currentRoom.members.findIndex((m) => m.id === currentPlayer.id);
          const wasSeated = currentPlayer.team === 0 || currentPlayer.team === 1;
          const wasPlaying = wasSeated && currentRoom.status === "playing";
          if (idx >= 0) currentRoom.members.splice(idx, 1);
          if (wasSeated) {
            if (currentPlayer.id === currentRoom.activeChallengerId) {
              currentRoom.activeChallengerId = null;
            }
            syncRoles(currentRoom);
            const { teamRed, teamBlue } = getTeams(currentRoom);
            const collapsed = currentRoom.rules.variant === "raid_boss" ? teamRed.length < 2 : teamRed.length === 0 || teamBlue.length === 0;
            if (wasPlaying && collapsed) {
              currentRoom.status = "waiting";
            }
            touchRoom(currentRoom);
            io.to(currentRoom.code).emit("room:peer_left", {
              role: "guest",
              wasPlaying: wasPlaying && collapsed,
              message: wasPlaying ? `${currentPlayer.name} m\u1EA5t k\u1EBFt n\u1ED1i qu\xE1 l\xE2u v\xE0 \u0111\xE3 tho\xE1t tr\u1EADn.` : `${currentPlayer.name} \u0111\xE3 m\u1EA5t k\u1EBFt n\u1ED1i.`
            });
          } else {
            touchRoom(currentRoom);
          }
          io.to(currentRoom.code).emit("room:state", toPublicRoom(currentRoom));
          broadcastPublicRooms(io);
        }
      }, RECONNECT_GRACE_MS);
    });
  });
  setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (now > room.expiresAt) {
        destroyRoom(io, room, "expired", "Ph\xF2ng \u0111\xE3 h\u1EBFt h\u1EA1n do qu\xE1 th\u1EDDi gian ch\u1EDD.");
      }
    }
  }, 3e4);
  const isDev = process.argv.includes("--dev");
  if (isDev) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path2.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexFile = path2.resolve(distDir, "index.html");
      if (fs2.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build output not found.");
      }
    });
  }
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Frx Arena! server listening on http://0.0.0.0:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
