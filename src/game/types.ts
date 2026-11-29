export type GamePhase =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_CLEAR'
  | 'GAME_OVER'
  | 'FINAL_MEADOW'
  | 'ENDING_MESSAGE';

export type EnemyKind = 'goblin' | 'spider' | 'robot' | 'ghost';
export type BossKind = 'orc' | 'dwarf' | 'witch' | 'ghost' | 'dragon';

export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'ground' | 'stone' | 'wood' | 'crystal' | 'bridge';
  bounce?: number;
}

export interface InteractiveProp {
  id: string;
  x: number;
  y: number;
  kind: 'checkpoint' | 'heal_shrine' | 'crystal_cache' | 'advent_star';
  activated: boolean;
}

export interface EnemySpawn {
  id: string;
  kind: EnemyKind;
  x: number;
  y: number;
  patrolMinX: number;
  patrolMaxX: number;
}

export interface LevelConfig {
  id: number;
  name: string;
  subtitle: string;
  adventLabel: string;
  length: number;
  bossArenaX: number;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  accentColor: string;
  groundColor: string;
  groundTopColor: string;
  particleColor: string;
  bossKind: BossKind;
  bossName: string;
  bossTitle: string;
  bossMaxHp: number;
  platforms: Platform[];
  props: InteractiveProp[];
  enemies: EnemySpawn[];
}

export interface InputState {
  left: boolean;
  right: boolean;
  down: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  magicHeld: boolean;
  magicJustPressed: boolean;
  specialJustPressed: boolean;
  special2JustPressed: boolean;
  gabrielSpecialJustPressed: boolean;
  gabrielSpecial2JustPressed: boolean;
}

export interface SaveData {
  unlockedLevel: number;
  currentLevel: number;
  checkpointReached: boolean;
  completedGame: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  levelIndex: number;
  levelName: string;
  adventLabel: string;
  lives: number;
  maxLives: number;
  gabrielHp: number;
  gabrielMaxHp: number;
  gabrielDowned: boolean;
  gabrielReviveProgress: number;
  leslySpecialRatio: number; // 0..1 (1 = lista)
  leslySpecial2Ratio: number; // 0..1 (1 = lista)
  gabrielSpecialRatio: number; // 0..1 (1 = lista)
  gabrielSpecial2Ratio: number; // 0..1 (1 = lista)
  healProgress: number;
  gabrielShieldActive: boolean;
  progressRatio: number;
  checkpointReached: boolean;
  magicCooldownRatio: number;
  bossActive: boolean;
  bossName: string;
  bossTitle: string;
  bossHp: number;
  bossMaxHp: number;
  bossRageTier: number;
  bossAbilityAlert: string;
  portalActive: boolean;
  scoreStars: number;
  endingFadeAlpha: number;
}
