import { soundManager } from './audio';
import { GROUND_Y, LEVELS } from './levels';
import {
  drawBoss,
  drawCarbon,
  drawCustomProjectile,
  drawEmotionalMeadowFinale,
  drawEnemy,
  drawGabriel,
  drawLesly,
  drawPlatform,
  drawPortal,
  drawProp,
  drawSkyAndParallax,
} from './renderer';
import { spriteBank } from './sprites';
import {
  BossKind,
  EnemyKind,
  GamePhase,
  HudSnapshot,
  InputState,
  InteractiveProp,
  LevelConfig,
  Platform,
  SaveData,
} from './types';

const SAVE_KEY = 'adviento_save_v1';

interface EnemyEntity {
  id: string;
  kind: EnemyKind;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: number;
  hp: number;
  maxHp: number;
  patrolMinX: number;
  patrolMaxX: number;
  attackCooldown: number;
  hitFlash: number;
  dead: boolean;
  walkPhase: number;
}

interface BossEntity {
  kind: BossKind;
  name: string;
  title: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: number;
  hp: number;
  maxHp: number;
  active: boolean;
  dead: boolean;
  hitFlash: number;
  stateTimer: number;
  abilityIndex: number;
  windupTimer: number;
  currentAbility: string | null;
  abilityExecuted: boolean;
  invuln: number;
  walkPhase: number;
  rageTier: number; // 0 = normal, 1 = Ira (<=65%), 2 = Furia (<=35%), 3 = Frenesí Final (<=15%)
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  fromPlayer: boolean;
  dmg: number;
  life: number;
  color: string;
  glow: string;
  gravity?: number;
  homing?: boolean;
  kind?:
    | 'magic'
    | 'orb'
    | 'rock'
    | 'shockwave'
    | 'pillar'
    | 'beam'
    | 'scythe'
    | 'arrow'
    | 'axe'
    | 'fireball'
    | 'meteor'
    | 'starbolt'
    | 'swordwave'
    | 'astral_rain'
    | 'aegis_wave';
  splashRadius?: number;
  warningTimer?: number; // telegraphed strike before becoming active
  w?: number;
  h?: number;
  pierce?: boolean;
  hitBoss?: boolean;
  hitEnemyIds?: string[];
  bossDmg?: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
}

export function loadSaveData(): SaveData {
  if (typeof window === 'undefined') {
    return { unlockedLevel: 0, currentLevel: 0, checkpointReached: false, completedGame: false };
  }
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      return {
        unlockedLevel: Math.min(4, Math.max(0, parsed.unlockedLevel ?? 0)),
        currentLevel: Math.min(4, Math.max(0, parsed.currentLevel ?? 0)),
        checkpointReached: Boolean(parsed.checkpointReached),
        completedGame: Boolean(parsed.completedGame),
      };
    }
  } catch {
    // ignore corrupted save
  }
  return { unlockedLevel: 0, currentLevel: 0, checkpointReached: false, completedGame: false };
}

export function persistSaveData(data: SaveData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (hud: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private time = 0;
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeMagnitude = 0;
  private hudSyncAccum = 0;

  private phase: GamePhase = 'TITLE_MENU';
  private saveData: SaveData = loadSaveData();
  private levelIndex = 0;
  private level: LevelConfig = LEVELS[0];
  private platforms: Platform[] = [];
  private props: InteractiveProp[] = [];
  private enemies: EnemyEntity[] = [];
  private boss!: BossEntity;
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private ambientParticles: { x: number; y: number; r: number; speed: number; phase: number }[] = [];

  // Lesly (Playable)
  private lesly = {
    x: 110,
    y: GROUND_Y - 56,
    w: 32,
    h: 56,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: false,
    coyoteTimer: 0,
    jumpBuffer: 0,
    airJumpsLeft: 1,
    crouching: false,
    lives: 3,
    maxLives: 3,
    hurtTimer: 0,
    magicCooldown: 0,
    castTimer: 0,
    specialCooldown: 0,
    special2Cooldown: 0,
    specialFlash: 0,
    landingSquash: 0,
    stepDustAccum: 0,
    walkPhase: 0,
  };

  // Gabriel (Companion AI: Sword + Gradual Heal + Boss Projectile Guard + Damageable/Revivable)
  private gabriel = {
    x: 65,
    y: GROUND_Y - 62,
    w: 32,
    h: 62,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: false,
    hp: 100,
    maxHp: 100,
    hurtTimer: 0,
    downed: false,
    downedTime: 0,
    reviveProgress: 0,
    slashCooldown: 0,
    slashTimer: 0,
    specialCooldown: 0,
    special2Cooldown: 0,
    specialTimer: 0,
    bastionTimer: 0,
    aggroTimer: 0,
    healProgress: 0,
    healSparkAccum: 0,
    landingSquash: 0,
    shieldRaise: 0,
    shieldRecoil: 0,
    shieldFlash: 0,
    walkPhase: 0,
  };

  // Carbón (Companion AI: Black Cat Scratches + Rescue Revive)
  private carbon = {
    x: 150,
    y: GROUND_Y - 24,
    w: 28,
    h: 24,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: false,
    scratchCooldown: 0,
    scratchTimer: 0,
    rescueCooldown: 0,
    speechBubbleText: null as string | null,
    speechBubbleTimer: 0,
    rescuingGabriel: false,
    walkPhase: 0,
  };

  private camX = 0;
  private scoreStars = 0;
  private checkpointPos = { x: 110, y: GROUND_Y - 56 };
  private endingSeqTime = 0;
  private endingFadeAlpha = 0;
  private lastHudKey = '';
  private gabrielShieldActive = false;
  private portal = { active: false, x: 0, y: GROUND_Y };
  private portalWarpTimer = 0;

  public input: InputState = {
    left: false,
    right: false,
    down: false,
    jumpHeld: false,
    jumpJustPressed: false,
    magicHeld: false,
    magicJustPressed: false,
    specialJustPressed: false,
    special2JustPressed: false,
    gabrielSpecialJustPressed: false,
    gabrielSpecial2JustPressed: false,
  };

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (hud: HudSnapshot) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
    this.onHudUpdate = onHudUpdate;
    spriteBank.loadAll();

    for (let i = 0; i < 40; i++) {
      this.ambientParticles.push({
        x: Math.random() * 1400,
        y: Math.random() * 540,
        r: 1.5 + Math.random() * 2.5,
        speed: 12 + Math.random() * 22,
        phase: Math.random() * Math.PI * 2,
      });
    }

    this.loadLevel(this.saveData.currentLevel, false);
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.emitHud();
    this.render();
    this.lastTimestamp = performance.now();
    const step = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public getSaveData(): SaveData {
    return { ...this.saveData };
  }

  public startNewGame(): void {
    soundManager.initMusic();
    this.scoreStars = 0;
    this.saveData = {
      unlockedLevel: Math.max(0, this.saveData.unlockedLevel),
      currentLevel: 0,
      checkpointReached: false,
      completedGame: this.saveData.completedGame,
    };
    persistSaveData(this.saveData);
    this.loadLevel(0, false);
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public continueGame(levelIdx?: number): void {
    soundManager.initMusic();
    const target = levelIdx !== undefined ? levelIdx : this.saveData.currentLevel;
    const useCheckpoint =
      levelIdx === undefined && target === this.saveData.currentLevel && this.saveData.checkpointReached;
    this.loadLevel(target, useCheckpoint);
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public retryFromCheckpoint(): void {
    soundManager.initMusic();
    this.loadLevel(this.levelIndex, this.saveData.checkpointReached);
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public advanceNextLevel(): void {
    soundManager.initMusic();
    if (this.levelIndex + 1 < LEVELS.length) {
      const next = this.levelIndex + 1;
      this.saveData.currentLevel = next;
      this.saveData.checkpointReached = false;
      this.saveData.unlockedLevel = Math.max(this.saveData.unlockedLevel, next);
      persistSaveData(this.saveData);
      this.loadLevel(next, false);
      this.phase = 'PLAYING';
      this.addFloatingText(this.lesly.x + 16, this.lesly.y - 24, `Nivel ${next + 1}: ${this.level.name}`, '#FDE68A');
      this.burstParticles(this.lesly.x + 16, this.lesly.y + 28, 16, '#E879F9');
    } else {
      this.triggerFinalMeadow();
    }
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.clearInputs();
      this.emitHud();
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.emitHud();
    }
  }

  public returnToMenu(): void {
    this.clearInputs();
    this.loadLevel(this.saveData.currentLevel, false);
    this.phase = 'TITLE_MENU';
    this.emitHud();
  }

  public clearInputs(): void {
    this.input.left = false;
    this.input.right = false;
    this.input.down = false;
    this.input.jumpHeld = false;
    this.input.jumpJustPressed = false;
    this.input.magicHeld = false;
    this.input.magicJustPressed = false;
    this.input.specialJustPressed = false;
    this.input.special2JustPressed = false;
    this.input.gabrielSpecialJustPressed = false;
    this.input.gabrielSpecial2JustPressed = false;
  }

  private triggerFinalMeadow(): void {
    this.phase = 'FINAL_MEADOW';
    this.endingSeqTime = 0;
    this.endingFadeAlpha = 0;
    this.portal.active = false;
    this.portalWarpTimer = 0;
    this.hitstopTimer = 0;
    this.shakeTimer = 0;
    this.gabrielShieldActive = false;
    this.projectiles = [];
    this.enemies = [];
    this.particles = [];
    this.floatingTexts = [];
    this.clearInputs();
    this.saveData.completedGame = true;
    persistSaveData(this.saveData);
    soundManager.playVictory();
    this.emitHud();
  }

  private loadLevel(idx: number, atCheckpoint: boolean): void {
    this.levelIndex = Math.min(LEVELS.length - 1, Math.max(0, idx));
    this.level = LEVELS[this.levelIndex];
    this.platforms = this.level.platforms.map((p) => ({ ...p }));
    this.props = this.level.props.map((p) => ({ ...p }));

    const cpProp = this.props.find((p) => p.kind === 'checkpoint');
    if (atCheckpoint && cpProp) {
      cpProp.activated = true;
      this.checkpointPos = { x: cpProp.x - 16, y: cpProp.y - 62 };
    } else {
      this.checkpointPos = { x: 110, y: GROUND_Y - 56 };
    }

    this.lesly = {
      x: this.checkpointPos.x,
      y: this.checkpointPos.y,
      w: 32,
      h: 56,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: false,
      coyoteTimer: 0,
      jumpBuffer: 0,
      airJumpsLeft: 1,
      crouching: false,
      lives: 3,
      maxLives: 3,
      hurtTimer: 0,
      magicCooldown: 0,
      castTimer: 0,
      specialCooldown: 0,
      special2Cooldown: 0,
      specialFlash: 0,
      landingSquash: 0,
      stepDustAccum: 0,
      walkPhase: 0,
    };

    this.gabriel = {
      x: Math.max(30, this.checkpointPos.x - 48),
      y: this.checkpointPos.y - 6,
      w: 32,
      h: 62,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: false,
      hp: 100,
      maxHp: 100,
      hurtTimer: 0,
      downed: false,
      downedTime: 0,
      reviveProgress: 0,
      slashCooldown: 0,
      slashTimer: 0,
      specialCooldown: 0,
      special2Cooldown: 0,
      specialTimer: 0,
      bastionTimer: 0,
      aggroTimer: 0,
      healProgress: 0,
      healSparkAccum: 0,
      landingSquash: 0,
      shieldRaise: 0,
      shieldRecoil: 0,
      shieldFlash: 0,
      walkPhase: 0,
    };

    this.carbon = {
      x: this.checkpointPos.x + 36,
      y: this.checkpointPos.y + 24,
      w: 28,
      h: 24,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: false,
      scratchCooldown: 0,
      scratchTimer: 0,
      rescueCooldown: 0,
      speechBubbleText: null,
      speechBubbleTimer: 0,
      rescuingGabriel: false,
      walkPhase: 0,
    };

    this.enemies = this.level.enemies
      .filter((e) => !atCheckpoint || e.x > this.checkpointPos.x + 120)
      .map((e) => this.createEnemy(e.id, e.kind, e.x, e.y, e.patrolMinX, e.patrolMaxX));

    const bossW = this.level.bossKind === 'dragon' ? 118 : 76;
    const bossH = this.level.bossKind === 'dragon' ? 128 : 108;
    this.boss = {
      kind: this.level.bossKind,
      name: this.level.bossName,
      title: this.level.bossTitle,
      x: this.level.length - 260,
      y: GROUND_Y - bossH,
      w: bossW,
      h: bossH,
      vx: 0,
      vy: 0,
      facing: -1,
      hp: this.level.bossMaxHp,
      maxHp: this.level.bossMaxHp,
      active: false,
      dead: false,
      hitFlash: 0,
      stateTimer: 1.4,
      abilityIndex: 0,
      windupTimer: 0,
      currentAbility: null,
      abilityExecuted: false,
      invuln: 0,
      walkPhase: 0,
      rageTier: 0,
    };

    this.portal = { active: false, x: this.level.length - 135, y: GROUND_Y };
    this.portalWarpTimer = 0;
    this.gabrielShieldActive = false;
    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.camX = Math.max(0, this.lesly.x - 240);
  }

  private createEnemy(
    id: string,
    kind: EnemyKind,
    x: number,
    floorY: number,
    patrolMinX: number,
    patrolMaxX: number
  ): EnemyEntity {
    const specs: Record<EnemyKind, { w: number; h: number; hp: number; vx: number }> = {
      goblin: { w: 34, h: 48, hp: 38, vx: 78 },
      spider: { w: 46, h: 32, hp: 34, vx: 94 },
      robot: { w: 38, h: 56, hp: 66, vx: 66 },
      ghost: { w: 36, h: 52, hp: 46, vx: 72 },
    };
    const s = specs[kind];
    return {
      id,
      kind,
      x,
      y: floorY - s.h,
      w: s.w,
      h: s.h,
      vx: s.vx,
      vy: 0,
      facing: -1,
      hp: s.hp,
      maxHp: s.hp,
      patrolMinX,
      patrolMaxX,
      attackCooldown: 1 + Math.random() * 1.2,
      hitFlash: 0,
      dead: false,
      walkPhase: Math.random() * Math.PI * 2,
    };
  }

  private update(dt: number): void {
    this.time += dt;

    if (this.phase === 'TITLE_MENU') {
      // Animate live fairytale diorama on title screen
      this.lesly.x = 240;
      this.lesly.y = GROUND_Y - this.lesly.h;
      this.lesly.facing = 1;
      this.gabriel.x = 175;
      this.gabriel.y = GROUND_Y - this.gabriel.h;
      this.gabriel.facing = 1;
      this.carbon.x = 305;
      this.carbon.y = GROUND_Y - this.carbon.h;
      this.carbon.facing = 1;
      // Gently patrol visible goblin on right side of diorama
      const firstEnemy = this.enemies[0];
      if (firstEnemy && !firstEnemy.dead) {
        const nextX = 510 + Math.sin(this.time * 1.1) * 55;
        firstEnemy.vx = (nextX - firstEnemy.x) / Math.max(0.016, dt);
        firstEnemy.x = nextX;
        firstEnemy.facing = Math.cos(this.time * 1.1) >= 0 ? 1 : -1;
        firstEnemy.walkPhase += Math.abs(firstEnemy.vx) * dt * 0.085;
      }
      return;
    }

    if (this.phase === 'FINAL_MEADOW') {
      this.endingSeqTime += dt;
      if (this.endingSeqTime > 8.2) {
        this.endingFadeAlpha = Math.min(1, (this.endingSeqTime - 8.2) / 2.0);
        if (this.endingFadeAlpha >= 1) {
          this.phase = 'ENDING_MESSAGE';
        }
        this.emitHud();
      }
      return;
    }

    if (this.phase !== 'PLAYING') {
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    if (this.portalWarpTimer > 0) {
      this.portalWarpTimer -= dt;
      this.lesly.x += (this.portal.x - this.lesly.w / 2 - this.lesly.x) * Math.min(1, dt * 8);
      this.gabriel.x += (this.portal.x - this.gabriel.w / 2 - this.gabriel.x) * Math.min(1, dt * 7);
      this.carbon.x += (this.portal.x - this.carbon.w / 2 - this.carbon.x) * Math.min(1, dt * 9);
      this.updateParticles(dt);
      if (this.portalWarpTimer <= 0) {
        this.portalWarpTimer = 0;
        this.advanceNextLevel();
      }
      return;
    }

    this.updateLesly(dt);
    this.updateGabriel(dt);
    this.updateCarbon(dt);
    this.updateProps();
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updateProjectiles(dt);
    this.updateParticles(dt);

    // End-of-level Portal sparkle & warp trigger
    if (this.portal.active) {
      if (Math.random() < 0.35) {
        this.spawnParticle(
          this.portal.x + (Math.random() - 0.5) * 44,
          this.portal.y - 16 - Math.random() * 88,
          (Math.random() - 0.5) * 28,
          -35 - Math.random() * 30,
          2.6,
          Math.random() < 0.5 ? '#E879F9' : '#FDE047',
          0.65
        );
      }
      const lx = this.lesly.x + this.lesly.w / 2;
      const ly = this.lesly.y + this.lesly.h;
      if (Math.abs(lx - this.portal.x) < 46 && Math.abs(ly - this.portal.y) < 95) {
        this.portalWarpTimer = 0.72;
        this.clearInputs();
        soundManager.playCheckpoint();
        this.burstParticles(this.portal.x, this.portal.y - 54, 24, '#E879F9');
        this.burstParticles(this.portal.x, this.portal.y - 54, 16, '#FDE047');
        this.emitHud();
      }
    }

    // Clear edge-triggered inputs
    this.input.jumpJustPressed = false;
    this.input.magicJustPressed = false;
    this.input.specialJustPressed = false;
    this.input.special2JustPressed = false;
    this.input.gabrielSpecialJustPressed = false;
    this.input.gabrielSpecial2JustPressed = false;

    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.08) {
      this.hudSyncAccum = 0;
      this.emitHud();
    }
  }

  private updateLesly(dt: number): void {
    const l = this.lesly;
    if (l.hurtTimer > 0) l.hurtTimer = Math.max(0, l.hurtTimer - dt);
    if (l.magicCooldown > 0) l.magicCooldown = Math.max(0, l.magicCooldown - dt);
    if (l.castTimer > 0) l.castTimer = Math.max(0, l.castTimer - dt);
    if (l.specialCooldown > 0) l.specialCooldown = Math.max(0, l.specialCooldown - dt);
    if (l.special2Cooldown > 0) l.special2Cooldown = Math.max(0, l.special2Cooldown - dt);
    if (l.specialFlash > 0) l.specialFlash = Math.max(0, l.specialFlash - dt);
    if (l.landingSquash > 0) l.landingSquash = Math.max(0, l.landingSquash - dt * 6);

    const wantCrouch = this.input.down && l.grounded;
    if (wantCrouch !== l.crouching) {
      if (wantCrouch) {
        l.y += 20;
        l.h = 36;
      } else {
        l.y -= 20;
        l.h = 56;
      }
      l.crouching = wantCrouch;
    }

    const moveDir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    if (moveDir !== 0) l.facing = moveDir;

    const targetSpeed = moveDir * (l.crouching ? 275 : 245);
    const accel = l.grounded ? 1900 : 1250;
    if (l.vx < targetSpeed) {
      l.vx = Math.min(targetSpeed, l.vx + accel * dt);
    } else if (l.vx > targetSpeed) {
      l.vx = Math.max(targetSpeed, l.vx - accel * dt);
    }

    if (l.grounded && Math.abs(l.vx) > 12) {
      l.walkPhase += Math.abs(l.vx) * dt * 0.056;
    }

    // Running dust & slide sparkles
    if (l.grounded && Math.abs(l.vx) > 85) {
      l.stepDustAccum += dt;
      if (l.stepDustAccum >= (l.crouching ? 0.08 : 0.22)) {
        l.stepDustAccum = 0;
        this.spawnParticle(
          l.x + l.w / 2,
          l.y + l.h - 3,
          -l.facing * 40,
          -22,
          l.crouching ? 2.6 : 2,
          l.crouching ? '#FDE68A' : 'rgba(255,244,214,0.55)',
          0.32
        );
      }
    }

    if (l.grounded) {
      l.coyoteTimer = 0.12;
      l.airJumpsLeft = 1;
    } else {
      l.coyoteTimer = Math.max(0, l.coyoteTimer - dt);
    }

    if (this.input.jumpJustPressed) {
      l.jumpBuffer = 0.12;
    } else {
      l.jumpBuffer = Math.max(0, l.jumpBuffer - dt);
    }

    if (l.jumpBuffer > 0) {
      if (l.coyoteTimer > 0) {
        l.vy = -530;
        l.grounded = false;
        l.coyoteTimer = 0;
        l.jumpBuffer = 0;
        soundManager.playJump();
        this.burstParticles(l.x + l.w / 2, l.y + l.h, 5, '#FDE68A');
      } else if (l.airJumpsLeft > 0) {
        l.vy = -480;
        l.airJumpsLeft -= 1;
        l.jumpBuffer = 0;
        soundManager.playJump();
        this.burstParticles(l.x + l.w / 2, l.y + l.h, 7, '#FB7185');
      }
    }

    if (!this.input.jumpHeld && l.vy < -210) {
      l.vy += 1200 * dt;
    }

    l.vy = Math.min(900, l.vy + 1420 * dt);

    l.x += l.vx * dt;
    const minX = this.boss.active ? this.level.bossArenaX - 50 : 12;
    const maxX = this.level.length - l.w - 16;
    if (l.x < minX) l.x = minX;
    if (l.x > maxX) l.x = maxX;

    const wasGrounded = l.grounded;
    const preVy = l.vy;
    const prevBottom = l.y + l.h;
    l.y += l.vy * dt;
    l.grounded = false;

    for (const p of this.platforms) {
      if (l.x + l.w > p.x + 4 && l.x < p.x + p.w - 4) {
        if (l.vy >= 0 && prevBottom <= p.y + 12 && l.y + l.h >= p.y) {
          l.y = p.y - l.h;
          if (p.bounce) {
            l.vy = -560 * p.bounce;
            l.grounded = false;
            l.airJumpsLeft = 1;
            soundManager.playJump();
            this.burstParticles(l.x + l.w / 2, p.y, 7, '#FDE047');
          } else {
            l.vy = 0;
            l.grounded = true;
            if (!wasGrounded && preVy > 220) {
              l.landingSquash = 1;
            }
          }
        }
      }
    }

    // Magic Attack (Lesly casts vivid purple arcane bolts)
    if ((this.input.magicJustPressed || this.input.magicHeld) && l.magicCooldown <= 0) {
      l.magicCooldown = 0.26;
      l.castTimer = 0.34;
      soundManager.playMagicCast();
      const px = l.x + (l.facing > 0 ? l.w + 6 : -6);
      const py = l.y + l.h * 0.45;
      this.projectiles.push({
        x: px,
        y: py,
        vx: l.facing * 540,
        vy: -10 + (Math.random() - 0.5) * 20,
        r: 9,
        fromPlayer: true,
        dmg: 42,
        life: 1.4,
        color: '#E879F9',
        glow: '#9333EA',
        kind: 'magic',
      });
      this.burstParticles(px, py, 6, '#D8B4FE');

      // Casting magic next to downed Gabriel channels arcane light to revive him faster!
      if (this.gabriel.downed) {
        const gDist = Math.hypot(this.gabriel.x + this.gabriel.w / 2 - (l.x + l.w / 2), this.gabriel.y - l.y);
        if (gDist <= 105) {
          this.gabriel.reviveProgress = Math.min(1, this.gabriel.reviveProgress + 0.35);
          this.burstParticles(this.gabriel.x + this.gabriel.w / 2, this.gabriel.y + 24, 8, '#FDE047');
        }
      }
    }

    // Lesly's Rechargeable Special Ability 1: "Estrella de Adviento" (6.5s fast cooldown)
    if (this.input.specialJustPressed && l.specialCooldown <= 0) {
      l.specialCooldown = 6.5;
      l.specialFlash = 0.65;
      l.castTimer = 0.42;
      soundManager.playSpecialCast();
      this.triggerShake(0.24, 5);
      const cx = l.x + l.w / 2;
      const cy = l.y + l.h * 0.42;
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + (l.facing > 0 ? -0.3 : Math.PI - 0.3);
        this.projectiles.push({
          x: cx + Math.cos(ang) * 16,
          y: cy + Math.sin(ang) * 16,
          vx: Math.cos(ang) * 240,
          vy: Math.sin(ang) * 240 - 40,
          r: 11,
          fromPlayer: true,
          dmg: 62,
          life: 2.3,
          color: '#FDE047',
          glow: '#9333EA',
          homing: true,
          kind: 'starbolt',
        });
      }
      this.burstParticles(cx, cy, 24, '#FDE047');
      this.burstParticles(cx, cy, 18, '#E879F9');
      this.addFloatingText(cx, l.y - 26, '¡Estrella de Adviento!', '#FDE047');

      if (l.lives < l.maxLives) {
        l.lives += 1;
        this.addFloatingText(cx, l.y - 44, '+1 Vida', '#6EE7B7');
      }
      if (this.gabriel.downed) {
        const gDist = Math.hypot(this.gabriel.x + this.gabriel.w / 2 - cx, this.gabriel.y - l.y);
        if (gDist <= 260) {
          this.gabriel.reviveProgress = Math.min(1, this.gabriel.reviveProgress + 0.72);
          this.burstParticles(this.gabriel.x + this.gabriel.w / 2, this.gabriel.y + 30, 14, '#FDE047');
        }
      } else if (this.gabriel.hp < this.gabriel.maxHp) {
        this.gabriel.hp = Math.min(this.gabriel.maxHp, this.gabriel.hp + 35);
      }
      this.emitHud();
    }

    // Lesly's Rechargeable Special Ability 2: "Lluvia Estelar" (7.5s fast cooldown)
    if (this.input.special2JustPressed && l.special2Cooldown <= 0) {
      l.special2Cooldown = 7.5;
      l.specialFlash = 0.72;
      l.castTimer = 0.44;
      l.hurtTimer = Math.max(l.hurtTimer, 0.7);
      soundManager.playSpecialCast();
      this.triggerShake(0.28, 6);

      const cx = l.x + l.w / 2;
      let strikeCenterX = cx + l.facing * 200;
      if (this.boss.active && !this.boss.dead) {
        strikeCenterX = this.boss.x + this.boss.w / 2;
      } else {
        let nearest = 420;
        for (const e of this.enemies) {
          if (e.dead) continue;
          const d = Math.abs(e.x + e.w / 2 - cx);
          if (d < nearest) {
            nearest = d;
            strikeCenterX = e.x + e.w / 2;
          }
        }
      }

      for (let i = 0; i < 7; i++) {
        const offset = (i - 3) * 44;
        const spawnX = strikeCenterX + offset - l.facing * 85;
        const spawnY = l.y - 250 - Math.abs(i - 3) * 32;
        this.projectiles.push({
          x: spawnX,
          y: spawnY,
          vx: l.facing * 155,
          vy: 520 + (i % 3) * 45,
          r: 13,
          fromPlayer: true,
          dmg: 68,
          splashRadius: 56,
          life: 1.5,
          color: '#E879F9',
          glow: '#FDE047',
          kind: 'astral_rain',
        });
      }

      if (!this.gabriel.downed && this.gabriel.hp < this.gabriel.maxHp) {
        this.gabriel.hp = Math.min(this.gabriel.maxHp, this.gabriel.hp + 22);
      }
      this.burstParticles(cx, l.y + 10, 22, '#E879F9');
      this.burstParticles(strikeCenterX, l.y - 120, 14, '#FDE047');
      this.addFloatingText(cx, l.y - 28, '¡Lluvia Estelar!', '#E879F9');
      this.emitHud();
    }

    // Trigger Boss Encounter when entering boss arena
    if (!this.boss.active && !this.boss.dead && l.x >= this.level.bossArenaX) {
      this.boss.active = true;
      soundManager.playBossRoar();
      this.triggerShake(0.35, 6);
      this.addFloatingText(this.boss.x, this.boss.y - 20, `${this.boss.name} ha despertado!`, '#FDA4AF');
      this.emitHud();
    }
  }

  private updateGabriel(dt: number): void {
    const g = this.gabriel;
    const l = this.lesly;
    if (g.hurtTimer > 0) g.hurtTimer = Math.max(0, g.hurtTimer - dt);
    if (g.slashCooldown > 0) g.slashCooldown = Math.max(0, g.slashCooldown - dt);
    if (g.slashTimer > 0) g.slashTimer = Math.max(0, g.slashTimer - dt);
    if (g.specialCooldown > 0) g.specialCooldown = Math.max(0, g.specialCooldown - dt);
    if (g.special2Cooldown > 0) g.special2Cooldown = Math.max(0, g.special2Cooldown - dt);
    if (g.specialTimer > 0) g.specialTimer = Math.max(0, g.specialTimer - dt);
    if (g.bastionTimer > 0) g.bastionTimer = Math.max(0, g.bastionTimer - dt);
    if (g.aggroTimer > 0) g.aggroTimer = Math.max(0, g.aggroTimer - dt);
    if (g.landingSquash > 0) g.landingSquash = Math.max(0, g.landingSquash - dt * 6);
    if (g.shieldFlash > 0) g.shieldFlash = Math.max(0, g.shieldFlash - dt);
    if (g.shieldRecoil > 0) g.shieldRecoil = Math.max(0, g.shieldRecoil - dt * 4.5);

    const lx = l.x + l.w / 2;
    const ly = l.y + l.h / 2;
    const gx = g.x + g.w / 2;
    const gy = g.y + g.h / 2;
    const distToLesly = Math.hypot(gx - lx, gy - ly);

    // If Gabriel is downed ("Fuera de combate"), Lesly (or Carbón!) can revive him!
    if (g.downed) {
      g.downedTime += dt;
      this.gabrielShieldActive = false;
      g.bastionTimer = 0;
      g.shieldRaise = 0;
      g.healProgress = 0;
      g.vx *= 0.8;
      g.vy = Math.min(900, g.vy + 1420 * dt);
      const prevBottom = g.y + g.h;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.grounded = false;
      for (const p of this.platforms) {
        if (g.x + g.w > p.x + 4 && g.x < p.x + p.w - 4) {
          if (g.vy >= 0 && prevBottom <= p.y + 14 && g.y + g.h >= p.y) {
            g.y = p.y - g.h;
            g.vy = 0;
            g.grounded = true;
          }
        }
      }

      if (distToLesly <= 82) {
        g.reviveProgress = Math.min(1, g.reviveProgress + dt / 2.0);
        g.healSparkAccum += dt;
        if (g.healSparkAccum >= 0.16) {
          g.healSparkAccum = 0;
          this.spawnParticle(
            gx + (Math.random() - 0.5) * 28,
            g.y + g.h - 10,
            (Math.random() - 0.5) * 30,
            -55 - Math.random() * 35,
            3.0,
            '#FDE047',
            0.55
          );
        }
      } else {
        g.reviveProgress = Math.max(0, g.reviveProgress - dt * 0.15);
      }

      if (g.reviveProgress >= 1) {
        g.downed = false;
        g.downedTime = 0;
        g.reviveProgress = 0;
        g.hp = Math.round(g.maxHp * 0.7);
        g.hurtTimer = 1.6;
        g.vy = -210;
        soundManager.playHeal();
        this.burstParticles(gx, gy, 20, '#FDE047');
        this.burstParticles(gx, gy, 14, '#93C5FD');
        this.addFloatingText(gx, g.y - 26, '¡Gabriel vuelve al combate!', '#93C5FD');
        this.emitHud();
      }
      return;
    }

    // Check incoming enemy projectiles threatening Lesly or Gabriel
    let incomingThreat = false;
    let shockwaveNear = false;
    for (const p of this.projectiles) {
      if (p.fromPlayer) continue;
      if (!p.w && Math.hypot(p.x - lx, p.y - ly) < 235) {
        incomingThreat = true;
      }
      if (p.kind === 'shockwave' && Math.abs(p.x - gx) < 92 && Math.abs(p.y - (g.y + g.h)) < 48) {
        shockwaveNear = true;
      }
    }

    const bossWindingUp =
      this.boss.active &&
      !this.boss.dead &&
      this.boss.windupTimer > 0 &&
      Math.hypot(this.boss.x + this.boss.w / 2 - lx, this.boss.y - l.y) > 150;

    // Independent Gabriel AI: shields Lesly when boss projectiles threaten her, otherwise scouts & fights boldly!
    this.gabrielShieldActive =
      this.boss.active && !this.boss.dead && distToLesly <= 170 && (incomingThreat || bossWindingUp);

    if (this.gabrielShieldActive) {
      g.shieldRaise = Math.min(1, g.shieldRaise + dt * 7.5);
    } else {
      g.shieldRaise = Math.max(0, g.shieldRaise - dt * 5.2);
    }

    let targetX = l.x - l.facing * 56;
    let targetY = l.y;
    let combatTarget: { x: number; y: number; w: number; h: number; isBoss: boolean; ref: EnemyEntity | BossEntity } | null = null;
    let bestScore = 440;
    let nearbyEnemies = 0;

    for (const e of this.enemies) {
      if (e.dead) continue;
      const dFromLesly = Math.hypot(e.x + e.w / 2 - lx, e.y - l.y);
      const dFromGab = Math.hypot(e.x + e.w / 2 - gx, e.y - g.y);
      if (dFromGab < 260) nearbyEnemies += 1;
      const score = Math.min(dFromLesly, dFromGab);
      if (score < bestScore) {
        bestScore = score;
        combatTarget = { x: e.x, y: e.y, w: e.w, h: e.h, isBoss: false, ref: e };
      }
    }

    if (this.boss.active && !this.boss.dead) {
      const bDistFromGab = Math.hypot(this.boss.x + this.boss.w / 2 - gx, this.boss.y - g.y);
      if (this.gabrielShieldActive) {
        // Intercept position slightly in front of Lesly facing the boss
        const side = this.boss.x + this.boss.w / 2 >= lx ? 1 : -1;
        targetX = l.x + side * 44;
        targetY = l.y;
      } else if (bDistFromGab < 420 || !combatTarget) {
        combatTarget = {
          x: this.boss.x,
          y: this.boss.y,
          w: this.boss.w,
          h: this.boss.h,
          isBoss: true,
          ref: this.boss,
        };
      }
    }

    // Gabriel's Rechargeable Special Ability 1: "Juicio del Alba" (6s fast cooldown)
    const wantGabrielSpecial =
      g.specialCooldown <= 0 &&
      (this.input.gabrielSpecialJustPressed ||
        (combatTarget &&
          !this.gabrielShieldActive &&
          (combatTarget.isBoss || nearbyEnemies >= 2) &&
          Math.abs(combatTarget.x + combatTarget.w / 2 - gx) < 340));

    if (wantGabrielSpecial) {
      g.specialCooldown = 6;
      g.specialTimer = 0.48;
      g.slashTimer = 0.48;
      g.aggroTimer = 4.5;
      if (combatTarget) {
        g.facing = combatTarget.x + combatTarget.w / 2 >= gx ? 1 : -1;
      }
      g.hp = Math.min(g.maxHp, g.hp + 20);
      soundManager.playSpecialCast();
      this.projectiles.push({
        x: gx + g.facing * 24,
        y: gy - 6,
        vx: g.facing * 430,
        vy: 0,
        r: 26,
        fromPlayer: true,
        dmg: 145,
        life: 1.3,
        color: '#38BDF8',
        glow: '#FDE047',
        kind: 'swordwave',
        pierce: true,
        hitEnemyIds: [],
      });
      this.burstParticles(gx + g.facing * 18, gy, 18, '#FDE047');
      this.addFloatingText(gx, g.y - 28, '¡Juicio del Alba!', '#93C5FD');
      this.emitHud();
    }

    // Gabriel's Rechargeable Special Ability 2: "Égida del Alba" (7s fast cooldown)
    const urgentDanger =
      incomingThreat ||
      bossWindingUp ||
      g.hp < g.maxHp * 0.65 ||
      nearbyEnemies >= 2;
    const wantGabrielSpecial2 =
      g.special2Cooldown <= 0 &&
      (this.input.gabrielSpecial2JustPressed ||
        (urgentDanger && (this.boss.active || nearbyEnemies >= 2) && distToLesly < 240));

    if (wantGabrielSpecial2) {
      g.special2Cooldown = 7;
      g.specialTimer = 0.48;
      g.bastionTimer = 3.5;
      g.aggroTimer = 4.5;
      g.hp = Math.min(g.maxHp, g.hp + 45);
      if (l.lives < l.maxLives) {
        g.healProgress = Math.min(0.95, g.healProgress + 0.38);
      }
      soundManager.playAegisBlast();
      this.triggerShake(0.28, 6);

      // Shatter nearby enemy projectiles in a radiant dome
      for (let pi = this.projectiles.length - 1; pi >= 0; pi--) {
        const pr = this.projectiles[pi];
        if (pr.fromPlayer || (pr.w && pr.h)) continue;
        if (Math.hypot(pr.x - gx, pr.y - gy) <= 210) {
          this.burstParticles(pr.x, pr.y, 7, '#FDE047');
          this.projectiles.splice(pi, 1);
        }
      }

      // Holy AoE shockwave damage around Gabriel
      for (const e of this.enemies) {
        if (e.dead) continue;
        if (Math.hypot(e.x + e.w / 2 - gx, e.y + e.h / 2 - gy) <= 185) {
          this.damageEnemy(e, 165, Math.sign(e.x + e.w / 2 - gx || 1) * 180);
        }
      }
      if (this.boss.active && !this.boss.dead) {
        if (Math.hypot(this.boss.x + this.boss.w / 2 - gx, this.boss.y + this.boss.h / 2 - gy) <= 205) {
          this.damageBoss(165, Math.sign(this.boss.x + this.boss.w / 2 - gx || 1) * 60);
        }
      }

      this.projectiles.push({
        x: gx,
        y: gy,
        vx: 0,
        vy: 0,
        r: 26,
        fromPlayer: true,
        dmg: 0,
        life: 0.42,
        color: '#FDE047',
        glow: '#38BDF8',
        kind: 'aegis_wave',
      });
      this.burstParticles(gx, gy, 24, '#FDE047');
      this.burstParticles(gx, gy, 14, '#7DD3FC');
      this.addFloatingText(gx, g.y - 32, '¡Égida del Alba!', '#FDE047');
      this.emitHud();
    }

    if (combatTarget && !this.gabrielShieldActive) {
      const tcX = combatTarget.x + combatTarget.w / 2;
      const sideOffset = gx < tcX ? -52 : 52;
      targetX = tcX + sideOffset;
      targetY = combatTarget.y;

      const distToTarget = Math.abs(tcX - gx);
      const distY = Math.abs(combatTarget.y + combatTarget.h - (g.y + g.h));
      g.facing = tcX >= gx ? 1 : -1;

      if (distToTarget <= 92 && distY < 78 && g.slashCooldown <= 0) {
        g.slashCooldown = 0.68;
        g.slashTimer = 0.36;
        soundManager.playSwordSlash();
        if (combatTarget.isBoss) {
          g.aggroTimer = 3.2;
          this.damageBoss(34, g.facing * 44);
        } else {
          this.damageEnemy(combatTarget.ref as EnemyEntity, 28, g.facing * 125);
        }
        this.burstParticles(tcX, combatTarget.y + combatTarget.h * 0.5, 6, '#BAE6FD');
      }
    } else if (this.gabrielShieldActive) {
      // Face the boss with Escudo del Alba raised when guarding Lesly!
      g.facing = this.boss.x + this.boss.w / 2 >= gx ? 1 : -1;
    } else {
      g.facing = l.x >= g.x ? 1 : -1;
    }

    const dx = targetX - g.x;
    if (Math.abs(dx) > 12) {
      // Sprint (Gabriel_corre) when closing wider gaps > 105px, walk naturally when near
      const maxSpd = Math.abs(dx) > 105 ? 310 : 215;
      g.vx = Math.sign(dx) * Math.min(maxSpd, Math.abs(dx) * 4.8);
      if (!combatTarget && !this.gabrielShieldActive) g.facing = Math.sign(dx);
    } else {
      g.vx *= 0.76;
    }

    if (g.grounded && Math.abs(g.vx) > 12) {
      g.walkPhase += Math.abs(g.vx) * dt * 0.052;
    }

    // Platform-aware & shockwave jump for independent navigation
    if (g.grounded && ((targetY + 28 < g.y && Math.abs(dx) < 185) || shockwaveNear)) {
      g.vy = -520;
      g.grounded = false;
    }

    if (Math.hypot(l.x - g.x, l.y - g.y) > 540) {
      g.x = l.x - l.facing * 48;
      g.y = l.y - 10;
      g.vy = 0;
      this.burstParticles(g.x + g.w / 2, g.y + g.h / 2, 10, '#93C5FD');
    }

    g.vy = Math.min(900, g.vy + 1420 * dt);
    const wasGrounded = g.grounded;
    const preVy = g.vy;
    const prevBottom = g.y + g.h;
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    g.grounded = false;

    for (const p of this.platforms) {
      if (g.x + g.w > p.x + 4 && g.x < p.x + p.w - 4) {
        if (g.vy >= 0 && prevBottom <= p.y + 14 && g.y + g.h >= p.y) {
          g.y = p.y - g.h;
          g.vy = 0;
          g.grounded = true;
          if (!wasGrounded && preVy > 220) {
            g.landingSquash = 1;
          }
        }
      }
    }

    // Slow HP recovery outside boss fights
    if (!this.boss.active && g.hp < g.maxHp) {
      g.hp = Math.min(g.maxHp, g.hp + 4.5 * dt);
    }

    if (l.lives < l.maxLives) {
      g.healProgress += dt / 7.0;
      g.healSparkAccum += dt;
      if (g.healSparkAccum >= 0.35) {
        g.healSparkAccum = 0;
        const sx = g.x + g.w / 2;
        const sy = g.y + g.h * 0.4;
        const vx = (l.x + l.w / 2 - sx) * 1.6;
        const vy = (l.y + l.h * 0.4 - sy) * 1.6 - 20;
        this.spawnParticle(sx, sy, vx, vy, 3.2, '#34D399', 0.55);
      }
      if (g.healProgress >= 1) {
        g.healProgress = 0;
        l.lives = Math.min(l.maxLives, l.lives + 1);
        soundManager.playHeal();
        this.burstParticles(l.x + l.w / 2, l.y + l.h / 2, 12, '#34D399');
        this.addFloatingText(l.x, l.y - 18, '+1 Vida (Gabriel)', '#6EE7B7');
        this.emitHud();
      }
    } else {
      g.healProgress = 0;
    }
  }

  private updateCarbon(dt: number): void {
    const c = this.carbon;
    const l = this.lesly;
    const g = this.gabriel;
    if (c.scratchCooldown > 0) c.scratchCooldown = Math.max(0, c.scratchCooldown - dt);
    if (c.scratchTimer > 0) c.scratchTimer = Math.max(0, c.scratchTimer - dt);
    if (c.rescueCooldown > 0) c.rescueCooldown = Math.max(0, c.rescueCooldown - dt);
    if (c.speechBubbleTimer > 0) {
      c.speechBubbleTimer = Math.max(0, c.speechBubbleTimer - dt);
      if (c.speechBubbleTimer <= 0) c.speechBubbleText = null;
    }

    const lx = l.x + l.w / 2;
    const ly = l.y + l.h / 2;
    const gx = g.x + g.w / 2;
    const gy = g.y + g.h / 2;
    const cX = c.x + c.w / 2;
    const leslyDistToGab = Math.hypot(lx - gx, ly - gy);

    // Carbón's Heroic Rescue Skill: if Gabriel is downed & Lesly cannot revive him, Carbón runs over with a speech bubble!
    if (
      g.downed &&
      c.rescueCooldown <= 0 &&
      (c.rescuingGabriel ||
        (leslyDistToGab > 95 && g.downedTime >= 1.35) ||
        (g.downedTime >= 2.8 && g.reviveProgress < 0.25))
    ) {
      c.rescuingGabriel = true;
    } else if (!g.downed) {
      if (c.rescuingGabriel) {
        c.rescuingGabriel = false;
        c.rescueCooldown = 12;
      }
    }

    let targetX = l.x + l.facing * 42;
    let targetY = l.y + 24;
    let scratchTarget: { x: number; y: number; w: number; h: number; isBoss: boolean; ref: EnemyEntity | BossEntity } | null = null;

    if (c.rescuingGabriel) {
      targetX = gx + (cX < gx ? -30 : 30);
      targetY = g.y + g.h - c.h;
      c.facing = gx >= cX ? 1 : -1;

      if (Math.hypot(gx - cX, gy - (c.y + c.h / 2)) > 440) {
        c.x = gx - 42;
        c.y = g.y + g.h - c.h;
        c.vy = 0;
        this.burstParticles(c.x + c.w / 2, c.y + 10, 8, '#FDE047');
      }

      if (Math.abs(gx - cX) < 56 && Math.abs(targetY - c.y) < 72) {
        if (!c.speechBubbleText) {
          c.speechBubbleText = 'Lesly necesita de tu ayuda';
          c.speechBubbleTimer = 2.8;
          soundManager.playCatRescue();
          this.burstParticles(cX, c.y, 12, '#FDE047');
          this.burstParticles(gx, gy, 10, '#FB7185');
        }
        g.reviveProgress = Math.min(1, g.reviveProgress + dt / 1.35);
        if (Math.random() < 0.3) {
          this.spawnParticle(
            gx + (Math.random() - 0.5) * 26,
            g.y + g.h - 10,
            (Math.random() - 0.5) * 24,
            -50 - Math.random() * 30,
            2.8,
            Math.random() < 0.5 ? '#FDE047' : '#FB7185',
            0.5
          );
        }
      }
    } else {
      let bestDist = 210;

      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x + e.w / 2 - lx, e.y - l.y);
        if (d < bestDist) {
          bestDist = d;
          scratchTarget = { x: e.x, y: e.y, w: e.w, h: e.h, isBoss: false, ref: e };
        }
      }
      if (this.boss.active && !this.boss.dead) {
        const d = Math.hypot(this.boss.x + this.boss.w / 2 - lx, this.boss.y - l.y);
        if (d < 290) {
          scratchTarget = {
            x: this.boss.x,
            y: this.boss.y,
            w: this.boss.w,
            h: this.boss.h,
            isBoss: true,
            ref: this.boss,
          };
        }
      }

      if (scratchTarget) {
        const tcX = scratchTarget.x + scratchTarget.w / 2;
        targetX = tcX + (cX < tcX ? -24 : 24);
        targetY = scratchTarget.y + scratchTarget.h - c.h;
        c.facing = tcX >= cX ? 1 : -1;

        if (Math.abs(tcX - cX) < 46 && Math.abs(targetY - c.y) < 55 && c.scratchCooldown <= 0) {
          c.scratchCooldown = 0.65;
          c.scratchTimer = 0.22;
          c.vy = -190; // playful pounce
          soundManager.playCatScratch();
          // Carbón deals light scratch damage ("baja poca vida")
          if (scratchTarget.isBoss) {
            this.damageBoss(10, 0);
          } else {
            this.damageEnemy(scratchTarget.ref as EnemyEntity, 8, c.facing * 45);
          }
          this.burstParticles(tcX, scratchTarget.y + scratchTarget.h * 0.6, 4, '#FDE047');
        }
      }
    }

    const dx = targetX - c.x;
    if (Math.abs(dx) > 10) {
      const spd = c.rescuingGabriel ? 350 : 280;
      c.vx = Math.sign(dx) * Math.min(spd, Math.abs(dx) * 5.6);
      if (!scratchTarget && !c.rescuingGabriel) c.facing = Math.sign(dx);
    } else {
      c.vx *= 0.72;
    }

    if (c.grounded && Math.abs(c.vx) > 12) {
      c.walkPhase += Math.abs(c.vx) * dt * 0.085;
    }

    if (c.grounded && targetY + 26 < c.y && Math.abs(dx) < 170) {
      c.vy = -480;
      c.grounded = false;
    }

    if (!c.rescuingGabriel && Math.hypot(l.x - c.x, l.y - c.y) > 450) {
      c.x = l.x + l.facing * 32;
      c.y = l.y + 10;
      c.vy = 0;
    }

    c.vy = Math.min(900, c.vy + 1420 * dt);
    const prevBottom = c.y + c.h;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.grounded = false;

    for (const p of this.platforms) {
      if (c.x + c.w > p.x + 4 && c.x < p.x + p.w - 4) {
        if (c.vy >= 0 && prevBottom <= p.y + 14 && c.y + c.h >= p.y) {
          c.y = p.y - c.h;
          c.vy = 0;
          c.grounded = true;
        }
      }
    }
  }

  private updateProps(): void {
    const l = this.lesly;
    const lx = l.x + l.w / 2;
    const ly = l.y + l.h / 2;

    for (const prop of this.props) {
      if (prop.activated) continue;
      if (Math.abs(lx - prop.x) < 42 && Math.abs(ly - (prop.y - 24)) < 54) {
        prop.activated = true;
        if (prop.kind === 'checkpoint') {
          this.checkpointPos = { x: prop.x - 16, y: prop.y - 58 };
          this.saveData.checkpointReached = true;
          this.saveData.currentLevel = this.levelIndex;
          persistSaveData(this.saveData);
          if (l.lives < l.maxLives) l.lives += 1;
          soundManager.playCheckpoint();
          this.burstParticles(prop.x + 12, prop.y - 54, 18, '#FDE047');
          this.addFloatingText(prop.x, prop.y - 78, 'Checkpoint Guardado!', '#FDE047');
          this.emitHud();
        } else if (prop.kind === 'heal_shrine') {
          l.lives = l.maxLives;
          this.gabriel.downed = false;
          this.gabriel.downedTime = 0;
          this.gabriel.reviveProgress = 0;
          this.gabriel.hp = this.gabriel.maxHp;
          soundManager.playHeal();
          this.burstParticles(prop.x, prop.y - 34, 18, '#34D399');
          this.addFloatingText(prop.x, prop.y - 62, 'Salud Restaurada!', '#6EE7B7');
          this.emitHud();
        } else if (prop.kind === 'crystal_cache') {
          this.scoreStars += 1;
          soundManager.playCheckpoint();
          this.burstParticles(prop.x, prop.y, 12, '#FBBF24');
          this.addFloatingText(prop.x, prop.y - 20, '+1 Estrella', '#FDE68A');
          this.emitHud();
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    const l = this.lesly;
    const lx = l.x + l.w / 2;
    const ly = l.y + l.h / 2;

    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);

      const ex = e.x + e.w / 2;
      const dist = Math.hypot(lx - ex, ly - (e.y + e.h / 2));

      if (e.kind === 'ghost') {
        // Floating ghost enemy
        const baseSpeed = 72;
        if (dist < 320) {
          e.facing = lx >= ex ? 1 : -1;
          e.x += Math.sign(lx - ex) * baseSpeed * dt;
          e.y += Math.sin(this.time * 4 + e.x * 0.02) * 28 * dt;
          if (e.attackCooldown <= 0 && dist < 290) {
            e.attackCooldown = 2.4;
            const angle = Math.atan2(ly - (e.y + 20), lx - ex);
            this.projectiles.push({
              x: ex,
              y: e.y + 20,
              vx: Math.cos(angle) * 210,
              vy: Math.sin(angle) * 210,
              r: 7,
              fromPlayer: false,
              dmg: 1,
              life: 2.2,
              color: '#A5F3FC',
              glow: '#0891B2',
              kind: 'orb',
            });
          }
        } else {
          e.x += e.vx * dt;
          if (e.x < e.patrolMinX) {
            e.x = e.patrolMinX;
            e.vx = Math.abs(e.vx);
          } else if (e.x > e.patrolMaxX) {
            e.x = e.patrolMaxX;
            e.vx = -Math.abs(e.vx);
          }
          e.facing = e.vx >= 0 ? 1 : -1;
        }
      } else {
        // Ground patrol & aggro (goblin, spider, robot)
        const prevEx = e.x;
        if (dist < 240 && Math.abs(ly - e.y) < 110) {
          e.facing = lx >= ex ? 1 : -1;
          const chaseSpeed = e.kind === 'spider' ? 112 : e.kind === 'goblin' ? 105 : 88;
          e.x += e.facing * chaseSpeed * dt;
          if (e.kind === 'spider' && e.attackCooldown <= 0 && dist > 80) {
            e.attackCooldown = 2.5;
            this.projectiles.push({
              x: ex,
              y: e.y + 10,
              vx: e.facing * 240,
              vy: -95,
              r: 6,
              fromPlayer: false,
              dmg: 1,
              life: 1.8,
              color: '#4ADE80',
              glow: '#15803D',
              gravity: 220,
              kind: 'orb',
            });
          }
        } else {
          e.x += e.vx * dt;
          if (e.x < e.patrolMinX) {
            e.x = e.patrolMinX;
            e.vx = Math.abs(e.vx);
          } else if (e.x > e.patrolMaxX) {
            e.x = e.patrolMaxX;
            e.vx = -Math.abs(e.vx);
          }
          e.facing = e.vx >= 0 ? 1 : -1;
        }
        e.x = Math.max(e.patrolMinX - 45, Math.min(e.patrolMaxX + 45, e.x));
        const moveDist = Math.abs(e.x - prevEx);
        e.walkPhase += moveDist * 0.14;
      }

      // Contact damage to Lesly
      if (this.rectsOverlap(l.x + 4, l.y + 4, l.w - 8, l.h - 6, e.x + 3, e.y + 3, e.w - 6, e.h - 4)) {
        this.hurtLesly(e.facing * 180);
      }
    }
  }

  private getBossTarget(): { x: number; y: number; isGabriel: boolean } {
    const l = this.lesly;
    const lx = l.x + l.w / 2;
    const ly = l.y + l.h / 2;
    const g = this.gabriel;
    if (g.downed) {
      return { x: lx, y: ly, isGabriel: false };
    }
    const bx = this.boss.x + this.boss.w / 2;
    const gx = g.x + g.w / 2;
    const gy = g.y + g.h / 2;
    const leslyDist = Math.abs(lx - bx);
    const gabDist = Math.abs(gx - bx);
    const aggroBonus = (g.aggroTimer > 0 ? 110 : 30) + (this.gabrielShieldActive ? 45 : 0);
    if (gabDist - aggroBonus < leslyDist) {
      return { x: gx, y: gy, isGabriel: true };
    }
    return { x: lx, y: ly, isGabriel: false };
  }

  private updateBoss(dt: number): void {
    const b = this.boss;
    if (!b.active || b.dead) return;
    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
    if (b.invuln > 0) b.invuln = Math.max(0, b.invuln - dt);

    const l = this.lesly;
    const g = this.gabriel;
    const lx = l.x + l.w / 2;
    const gx = g.x + g.w / 2;
    const bx = b.x + b.w / 2;
    const target = this.getBossTarget();
    const tx = target.x;

    if (!b.currentAbility) {
      b.facing = tx >= bx ? 1 : -1;
    }

    const arenaMin = this.level.bossArenaX - 20;
    const arenaMax = this.level.length - b.w - 28;
    const rage = b.rageTier;

    // Gravity for ground bosses (orc, dwarf)
    if (b.kind === 'orc' || b.kind === 'dwarf') {
      b.vy = Math.min(900, b.vy + 1350 * dt);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y + b.h >= GROUND_Y) {
        b.y = GROUND_Y - b.h;
        b.vy = 0;
      }
      b.x = Math.max(arenaMin, Math.min(arenaMax, b.x));
      if (Math.abs(b.vx) > 12) {
        b.walkPhase += Math.abs(b.vx) * dt * 0.06;
      }
    } else {
      // Hovering & flying bosses (witch, ghost, dragon)
      b.x = Math.max(arenaMin, Math.min(arenaMax, b.x + b.vx * dt));
      b.y = Math.max(105, Math.min(GROUND_Y - b.h, b.y + b.vy * dt));
      if (b.kind === 'dragon' && b.currentAbility === 'Picado Infernal' && b.abilityExecuted && b.y + b.h >= GROUND_Y - 12) {
        b.vy = -170;
      }
    }

    if (!b.currentAbility) {
      b.stateTimer -= dt;
      // Escalating stalking speed toward chosen target (Lesly or Gabriel)
      const dist = tx - bx;
      const stalkSpd = 68 + rage * 26;
      if (Math.abs(dist) > 135) {
        b.vx = Math.sign(dist) * stalkSpd;
      } else {
        b.vx *= 0.88;
      }
      if (b.kind === 'witch' || b.kind === 'ghost' || b.kind === 'dragon') {
        const hoverFreq = 2.5 + rage * 0.65;
        const hoverHeight = b.kind === 'dragon' ? 30 + Math.sin(this.time * hoverFreq) * 24 : 22 + Math.sin(this.time * hoverFreq) * 18;
        const targetHoverY = GROUND_Y - b.h - hoverHeight;
        b.vy = (targetHoverY - b.y) * (2.6 + rage * 0.4);
      }

      if (b.stateTimer <= 0) {
        const ability = this.pickBossAbility(b.kind, b.abilityIndex);
        const poolSize = b.kind === 'dragon' ? 5 : 4;
        b.abilityIndex = (b.abilityIndex + 1) % poolSize;
        b.currentAbility = ability;
        b.windupTimer = Math.max(0.28, 0.58 - rage * 0.1);
        b.abilityExecuted = false;
        b.vx = 0;
        if (b.kind === 'dragon' && ability === 'Picado Infernal') {
          b.vy = -210;
        }
        this.emitHud();
      }
    } else {
      b.windupTimer -= dt;
      if (b.windupTimer <= 0 && !b.abilityExecuted) {
        b.abilityExecuted = true;
        this.executeBossAbility(b.kind, b.currentAbility);
      }

      // Dynamic trails during enraged charges or dragon dives
      if (b.abilityExecuted && rage >= 2) {
        if (b.kind === 'dragon' && b.currentAbility === 'Picado Infernal' && Math.random() < 0.25) {
          this.spawnParticle(bx, b.y + b.h * 0.6, (Math.random() - 0.5) * 60, 40, 3.2, '#FB7185', 0.45);
        } else if (b.kind === 'dwarf' && b.currentAbility === 'Arremetida con Hacha' && Math.random() < 0.35) {
          this.spawnParticle(bx - b.facing * 20, GROUND_Y - 8, -b.facing * 70, -45, 2.8, '#FBBF24', 0.38);
        }
      }

      if (b.windupTimer <= -0.92) {
        b.currentAbility = null;
        b.stateTimer = Math.max(0.36, 1.05 - rage * 0.22);
        b.vx = 0;
        b.vy = 0;
        this.emitHud();
      }
    }

    // Ambient rage embers around bosses near death
    if (rage >= 2 && Math.random() < 0.14 * rage) {
      this.spawnParticle(
        b.x + Math.random() * b.w,
        b.y + Math.random() * b.h,
        (Math.random() - 0.5) * 40,
        -60 - Math.random() * 45,
        2.4,
        rage >= 3 ? '#FDE047' : '#FB7185',
        0.5
      );
    }

    // Boss contact damage against Lesly AND Gabriel
    if (this.rectsOverlap(l.x + 6, l.y + 6, l.w - 12, l.h - 8, b.x + 10, b.y + 10, b.w - 20, b.h - 14)) {
      this.hurtLesly((lx >= bx ? 1 : -1) * 210);
    }
    if (!g.downed && this.rectsOverlap(g.x + 5, g.y + 5, g.w - 10, g.h - 8, b.x + 10, b.y + 10, b.w - 20, b.h - 14)) {
      const isHeavyCharge =
        b.abilityExecuted &&
        (b.currentAbility === 'Embestida Salvaje' ||
          b.currentAbility === 'Arremetida con Hacha' ||
          b.currentAbility === 'Picado Infernal' ||
          b.currentAbility === 'Asalto Fantasmal');
      const gabDmg = isHeavyCharge ? 42 + rage * 6 : 24 + rage * 4;
      this.hurtGabriel(gabDmg, (gx >= bx ? 1 : -1) * 240, isHeavyCharge);
    }
  }

  private pickBossAbility(kind: BossKind, idx: number): string {
    const sets: Record<BossKind, string[]> = {
      orc: ['Garrote Sísmico', 'Embestida Salvaje', 'Ráfaga de Jabalinas', 'Llamado de la Horda'],
      dwarf: ['Lluvia de Flechas Rúnicas', 'Arremetida con Hacha', 'Lanzamiento de Hachas Ígneas', 'Pilares de Magma'],
      witch: ['Esferas Malditas', 'Lluvia de Pociones Tóxicas', 'Teletransporte Umbrío', 'Rayo Lunar Espectral'],
      ghost: ['Guadañas Espectrales', 'Asalto Fantasmal', 'Almas Errantes', 'Cadenas del Abismo'],
      dragon: [
        'Aliento de Fuego Oscuro',
        'Picado Infernal',
        'Lluvia de Meteoros Dracónicos',
        'Coletazo Sísmico',
        'Anillo de Llamas Apocalíptico',
      ],
    };
    const pool = sets[kind];
    return pool[idx % pool.length];
  }

  private executeBossAbility(kind: BossKind, ability: string): void {
    const b = this.boss;
    const rage = b.rageTier;
    const bx = b.x + b.w / 2;
    const by = b.y + b.h / 2;
    const target = this.getBossTarget();
    const lx = target.x;
    const ly = target.y;
    const dir = lx >= bx ? 1 : -1;
    b.facing = dir;
    soundManager.playBossRoar();

    if (kind === 'orc') {
      if (ability === 'Garrote Sísmico') {
        b.vy = -380;
        this.triggerShake(0.38, 7 + rage);
        for (const sDir of [-1, 1]) {
          this.projectiles.push({
            x: bx + sDir * 24,
            y: GROUND_Y - 14,
            vx: sDir * (275 + rage * 30),
            vy: 0,
            r: 14,
            fromPlayer: false,
            dmg: 1,
            life: 2.2,
            color: '#F59E0B',
            glow: '#B45309',
            kind: 'shockwave',
          });
        }
        if (rage >= 2) {
          for (let i = 0; i < rage; i++) {
            this.projectiles.push({
              x: Math.max(this.level.bossArenaX + 40, Math.min(this.level.length - 60, lx + (i - 1) * 140)),
              y: 35,
              vx: 0,
              vy: 260,
              r: 15,
              fromPlayer: false,
              dmg: 1,
              life: 2.3,
              color: '#A8A29E',
              glow: '#EF4444',
              gravity: 220,
              kind: 'rock',
            });
          }
        }
      } else if (ability === 'Embestida Salvaje') {
        b.vx = dir * (390 + rage * 45);
        this.burstParticles(bx, by, 14, '#F59E0B');
      } else if (ability === 'Ráfaga de Jabalinas') {
        const count = 3 + rage;
        const baseAng = Math.atan2(ly - by, lx - bx);
        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) / 2) * 0.14;
          const ang = baseAng + offset;
          this.projectiles.push({
            x: bx + dir * 20,
            y: by - 10,
            vx: Math.cos(ang) * (310 + rage * 25),
            vy: Math.sin(ang) * (310 + rage * 25),
            r: 9,
            fromPlayer: false,
            dmg: 1,
            life: 2.2,
            color: '#FDE047',
            glow: '#D97706',
            kind: 'arrow',
          });
        }
      } else {
        // Llamado de la Horda: rockfall + summon goblins
        const rocks = 3 + rage;
        for (let i = 0; i < rocks; i++) {
          const rx = this.level.bossArenaX + 55 + (i * 760) / Math.max(3, rocks) + Math.random() * 45;
          this.projectiles.push({
            x: rx,
            y: 35,
            vx: 0,
            vy: 255 + i * 18,
            r: 16,
            fromPlayer: false,
            dmg: 1,
            life: 2.4,
            color: '#A8A29E',
            glow: '#EF4444',
            gravity: 190,
            kind: 'rock',
          });
        }
        const maxMinions = rage >= 2 ? 3 : 2;
        if (this.enemies.filter((e) => !e.dead).length < maxMinions) {
          this.enemies.push(
            this.createEnemy(
              `summon_${Date.now()}_${Math.random()}`,
              'goblin',
              this.level.bossArenaX + 110,
              GROUND_Y,
              this.level.bossArenaX,
              this.level.length - 60
            )
          );
        }
        this.burstParticles(bx, by, 18, '#F59E0B');
      }
    } else if (kind === 'dwarf') {
      if (ability === 'Lluvia de Flechas Rúnicas') {
        // Aimed horizontal arrow burst + sky arrow volley in rage
        const aimedCount = 3 + rage;
        const baseAng = Math.atan2(ly - (by - 12), lx - bx);
        for (let i = 0; i < aimedCount; i++) {
          const ang = baseAng + (i - (aimedCount - 1) / 2) * 0.13;
          this.projectiles.push({
            x: bx + dir * 24,
            y: by - 14,
            vx: Math.cos(ang) * (340 + rage * 28),
            vy: Math.sin(ang) * (340 + rage * 28),
            r: 8,
            fromPlayer: false,
            dmg: 1,
            life: 2.3,
            color: '#FBBF24',
            glow: '#EA580C',
            kind: 'arrow',
          });
        }
        if (rage >= 1) {
          const skyArrows = 3 + rage;
          for (let i = 0; i < skyArrows; i++) {
            const ax = Math.max(this.level.bossArenaX + 40, Math.min(this.level.length - 60, lx + (i - (skyArrows - 1) / 2) * 95));
            this.projectiles.push({
              x: ax,
              y: 35,
              vx: dir * 35,
              vy: 330 + rage * 30,
              r: 8,
              fromPlayer: false,
              dmg: 1,
              life: 2.1,
              color: '#FDE047',
              glow: '#F97316',
              kind: 'arrow',
            });
          }
        }
      } else if (ability === 'Arremetida con Hacha') {
        // Fierce axe charge across the arena + fiery ground shockwave
        b.vx = dir * (430 + rage * 45);
        this.triggerShake(0.32, 6 + rage);
        this.burstParticles(bx + dir * 26, by, 16, '#FB923C');
        this.projectiles.push({
          x: bx + dir * 28,
          y: GROUND_Y - 14,
          vx: dir * (285 + rage * 25),
          vy: 0,
          r: 14,
          fromPlayer: false,
          dmg: 1,
          life: 1.9,
          color: '#FB923C',
          glow: '#EA580C',
          kind: 'shockwave',
        });
      } else if (ability === 'Lanzamiento de Hachas Ígneas') {
        const axeCount = 3 + rage;
        for (let i = 0; i < axeCount; i++) {
          this.projectiles.push({
            x: bx + dir * 16,
            y: b.y + 30,
            vx: dir * (210 + i * 68),
            vy: -320 - (i % 3) * 45,
            r: 13,
            fromPlayer: false,
            dmg: 1,
            life: 2.5,
            color: '#F97316',
            glow: '#DC2626',
            gravity: 540,
            kind: 'axe',
          });
        }
      } else {
        // Pilares de Magma
        const pillars = 3 + rage;
        for (let i = 0; i < pillars; i++) {
          const offset = (i - (pillars - 1) / 2) * 115;
          this.projectiles.push({
            x: Math.max(this.level.bossArenaX + 24, Math.min(this.level.length - 56, lx + offset)),
            y: GROUND_Y - 125,
            vx: 0,
            vy: 0,
            r: 18,
            w: 36,
            h: 125,
            fromPlayer: false,
            dmg: 1,
            life: 0.9,
            warningTimer: Math.max(0.34, 0.56 - rage * 0.06),
            color: '#FB923C',
            glow: '#EF4444',
            kind: 'pillar',
          });
        }
      }
    } else if (kind === 'witch') {
      if (ability === 'Esferas Malditas') {
        const half = 2 + rage;
        for (let i = -half; i <= half; i++) {
          const ang = (dir > 0 ? 0 : Math.PI) + i * 0.2;
          this.projectiles.push({
            x: bx,
            y: by,
            vx: Math.cos(ang) * (270 + rage * 22),
            vy: Math.sin(ang) * (270 + rage * 22),
            r: 9,
            fromPlayer: false,
            dmg: 1,
            life: 2.3,
            color: '#E879F9',
            glow: '#9333EA',
            kind: 'orb',
          });
        }
      } else if (ability === 'Lluvia de Pociones Tóxicas') {
        const flasks = 3 + rage;
        for (let i = 0; i < flasks; i++) {
          this.projectiles.push({
            x: bx,
            y: by - 20,
            vx: dir * (160 + i * 75),
            vy: -345,
            r: 11,
            fromPlayer: false,
            dmg: 1,
            life: 2.4,
            color: '#4ADE80',
            glow: '#A855F7',
            gravity: 560,
            kind: 'orb',
          });
        }
      } else if (ability === 'Teletransporte Umbrío') {
        this.burstParticles(bx, by, 18, '#C084FC');
        b.x = bx < this.level.bossArenaX + 450 ? this.level.length - 190 : this.level.bossArenaX + 40;
        b.y = GROUND_Y - b.h - 45;
        this.burstParticles(b.x + b.w / 2, b.y + b.h / 2, 18, '#E879F9');
        if (rage >= 1) {
          for (let i = 0; i < 1 + rage; i++) {
            this.projectiles.push({
              x: b.x + b.w / 2,
              y: b.y + b.h * 0.45,
              vx: (lx >= b.x ? 1 : -1) * 165,
              vy: -55 + i * 45,
              r: 9,
              fromPlayer: false,
              dmg: 1,
              life: 2.8,
              color: '#E879F9',
              glow: '#7E22CE',
              homing: true,
              kind: 'orb',
            });
          }
        }
      } else {
        // Rayo Lunar Espectral
        const beams = 3 + rage;
        for (let i = 0; i < beams; i++) {
          this.projectiles.push({
            x: this.level.bossArenaX + 75 + (i * 760) / Math.max(3, beams) + (Math.random() - 0.5) * 45,
            y: 55,
            vx: 0,
            vy: 0,
            r: 20,
            w: 38,
            h: GROUND_Y - 55,
            fromPlayer: false,
            dmg: 1,
            life: 0.78,
            warningTimer: Math.max(0.36, 0.6 - rage * 0.06),
            color: '#D8B4FE',
            glow: '#7E22CE',
            kind: 'beam',
          });
        }
      }
    } else if (kind === 'ghost') {
      if (ability === 'Guadañas Espectrales') {
        const lanes = rage >= 2 ? [GROUND_Y - 62, GROUND_Y - 40, GROUND_Y - 18] : [GROUND_Y - 52, GROUND_Y - 22];
        for (const sy of lanes) {
          this.projectiles.push({
            x: bx,
            y: sy,
            vx: dir * (325 + rage * 26),
            vy: 0,
            r: 14,
            fromPlayer: false,
            dmg: 1,
            life: 2.3,
            color: '#67E8F9',
            glow: '#0891B2',
            kind: 'scythe',
          });
        }
      } else if (ability === 'Asalto Fantasmal') {
        b.x = Math.max(this.level.bossArenaX, Math.min(this.level.length - b.w - 30, lx - b.w / 2));
        b.y = 130;
        b.vy = 340 + rage * 35;
        this.burstParticles(b.x + b.w / 2, b.y + 40, 16, '#67E8F9');
        if (rage >= 1) {
          for (const sDir of [-1, 1]) {
            this.projectiles.push({
              x: b.x + b.w / 2,
              y: GROUND_Y - 14,
              vx: sDir * (260 + rage * 25),
              vy: 0,
              r: 13,
              fromPlayer: false,
              dmg: 1,
              life: 1.9,
              color: '#38BDF8',
              glow: '#0284C7',
              kind: 'shockwave',
            });
          }
        }
      } else if (ability === 'Almas Errantes') {
        const wisps = 3 + rage;
        for (let i = 0; i < wisps; i++) {
          this.projectiles.push({
            x: bx + (i - (wisps - 1) / 2) * 38,
            y: by - 42,
            vx: dir * 135,
            vy: -35,
            r: 10,
            fromPlayer: false,
            dmg: 1,
            life: 3.2,
            color: '#A5F3FC',
            glow: '#0E7490',
            homing: true,
            kind: 'orb',
          });
        }
      } else {
        // Cadenas del Abismo
        const chains = 4 + rage;
        for (let i = 0; i < chains; i++) {
          this.projectiles.push({
            x: this.level.bossArenaX + 60 + (i * 780) / Math.max(4, chains),
            y: GROUND_Y - 98,
            vx: 0,
            vy: 0,
            r: 16,
            w: 32,
            h: 98,
            fromPlayer: false,
            dmg: 1,
            life: 0.85,
            warningTimer: Math.max(0.34, 0.55 - rage * 0.06),
            color: '#38BDF8',
            glow: '#1E3A8A',
            kind: 'pillar',
          });
        }
      }
    } else {
      // Dragon: Ignis Noctis (5 signature abilities + dramatic rage escalation)
      if (ability === 'Aliento de Fuego Oscuro') {
        const count = 6 + rage * 2;
        const baseAng = Math.atan2(ly - (by - 18), lx - (bx + dir * 40));
        for (let i = 0; i < count; i++) {
          const ang = baseAng + (i - (count - 1) / 2) * 0.14;
          const spd = 330 + rage * 28 + (i % 2) * 25;
          this.projectiles.push({
            x: bx + dir * 42,
            y: by - 22,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            r: 12,
            fromPlayer: false,
            dmg: 1,
            life: 2.3,
            color: '#FB7185',
            glow: '#E11D48',
            kind: 'fireball',
          });
        }
        this.burstParticles(bx + dir * 46, by - 20, 18, '#FDE047');
      } else if (ability === 'Picado Infernal') {
        b.y = 125;
        b.vx = dir * (480 + rage * 45);
        b.vy = 240 + rage * 25;
        this.triggerShake(0.32, 6);
        this.burstParticles(bx, by, 18, '#FB7185');
      } else if (ability === 'Lluvia de Meteoros Dracónicos') {
        const meteors = 5 + rage;
        for (let i = 0; i < meteors; i++) {
          const mx = this.level.bossArenaX + 55 + (i * 790) / Math.max(5, meteors) + (Math.random() - 0.5) * 38;
          this.projectiles.push({
            x: mx,
            y: 22,
            vx: -50 + Math.random() * 100,
            vy: 295 + rage * 25,
            r: 15,
            fromPlayer: false,
            dmg: 1,
            life: 2.5,
            color: '#F59E0B',
            glow: '#BE123C',
            gravity: 225,
            kind: 'meteor',
          });
        }
      } else if (ability === 'Coletazo Sísmico') {
        this.triggerShake(0.45, 9);
        for (const sDir of [-1, 1]) {
          this.projectiles.push({
            x: bx,
            y: GROUND_Y - 16,
            vx: sDir * (350 + rage * 32),
            vy: 0,
            r: 15,
            fromPlayer: false,
            dmg: 1,
            life: 2.3,
            color: '#F43F5E',
            glow: '#881337',
            kind: 'shockwave',
          });
        }
        // Flying volcanic rock shards tossed upward by tail slam
        const shards = 2 + rage;
        for (let i = 0; i < shards; i++) {
          this.projectiles.push({
            x: bx,
            y: GROUND_Y - 26,
            vx: (i % 2 === 0 ? -1 : 1) * (150 + i * 55),
            vy: -370 - i * 25,
            r: 11,
            fromPlayer: false,
            dmg: 1,
            life: 2.2,
            color: '#FB923C',
            glow: '#9F1239',
            gravity: 560,
            kind: 'rock',
          });
        }
      } else {
        // Anillo de Llamas Apocalíptico: radial fireball nova + flanking pillars in rage
        const ringCount = 8 + rage * 2;
        for (let i = 0; i < ringCount; i++) {
          const ang = (i / ringCount) * Math.PI * 2;
          this.projectiles.push({
            x: bx,
            y: by - 12,
            vx: Math.cos(ang) * (250 + rage * 25),
            vy: Math.sin(ang) * (250 + rage * 25),
            r: 11,
            fromPlayer: false,
            dmg: 1,
            life: 2.4,
            color: '#FDE047',
            glow: '#E11D48',
            kind: 'fireball',
          });
        }
        if (rage >= 1) {
          for (const offset of [-140, 140]) {
            this.projectiles.push({
              x: Math.max(this.level.bossArenaX + 24, Math.min(this.level.length - 56, lx + offset)),
              y: GROUND_Y - 140,
              vx: 0,
              vy: 0,
              r: 18,
              w: 36,
              h: 140,
              fromPlayer: false,
              dmg: 1,
              life: 0.85,
              warningTimer: Math.max(0.35, 0.56 - rage * 0.06),
              color: '#FB7185',
              glow: '#9F1239',
              kind: 'pillar',
            });
          }
        }
        this.triggerShake(0.4, 8);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const l = this.lesly;
    const lx = l.x + l.w / 2;
    const ly = l.y + l.h / 2;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      if (i >= this.projectiles.length) {
        i = this.projectiles.length;
        continue;
      }
      const p = this.projectiles[i];
      if (!p) continue;
      p.life -= dt;
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.warningTimer && p.warningTimer > 0) {
        p.warningTimer -= dt;
        continue;
      }

      if (p.homing) {
        let targetX = lx;
        let targetY = ly;
        if (p.fromPlayer) {
          if (this.boss.active && !this.boss.dead) {
            targetX = this.boss.x + this.boss.w / 2;
            targetY = this.boss.y + this.boss.h / 2;
          } else {
            let nearest = Infinity;
            for (const e of this.enemies) {
              if (e.dead) continue;
              const d = Math.hypot(e.x + e.w / 2 - p.x, e.y + e.h / 2 - p.y);
              if (d < nearest) {
                nearest = d;
                targetX = e.x + e.w / 2;
                targetY = e.y + e.h / 2;
              }
            }
          }
          const ang = Math.atan2(targetY - p.y, targetX - p.x);
          p.vx += Math.cos(ang) * 780 * dt;
          p.vy += Math.sin(ang) * 780 * dt;
          const spd = Math.hypot(p.vx, p.vy);
          if (spd > 420) {
            p.vx = (p.vx / spd) * 420;
            p.vy = (p.vy / spd) * 420;
          }
        } else {
          if (!this.gabriel.downed && Math.hypot(this.gabriel.x - p.x, this.gabriel.y - p.y) < Math.hypot(lx - p.x, ly - p.y)) {
            targetX = this.gabriel.x + this.gabriel.w / 2;
            targetY = this.gabriel.y + this.gabriel.h / 2;
          }
          const ang = Math.atan2(targetY - p.y, targetX - p.x);
          p.vx += Math.cos(ang) * 260 * dt;
          p.vy += Math.sin(ang) * 260 * dt;
          const spd = Math.hypot(p.vx, p.vy);
          if (spd > 195) {
            p.vx = (p.vx / spd) * 195;
            p.vy = (p.vy / spd) * 195;
          }
        }
      }

      if (p.gravity) {
        p.vy += p.gravity * dt;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.fromPlayer && Math.random() < 0.55) {
        this.spawnParticle(
          p.x - Math.sign(p.vx) * 6,
          p.y + (Math.random() - 0.5) * 6,
          -p.vx * 0.08,
          (Math.random() - 0.5) * 25,
          2.2,
          p.kind === 'swordwave' ? '#FDE047' : '#C084FC',
          0.26
        );
      }

      if (p.kind === 'aegis_wave') {
        p.r += 420 * dt;
        continue;
      }

      if (p.fromPlayer) {
        let hit = false;
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (p.pierce && p.hitEnemyIds?.includes(e.id)) continue;
          if (this.circleRectOverlap(p.x, p.y, p.r, e.x, e.y, e.w, e.h)) {
            this.damageEnemy(e, p.dmg, Math.sign(p.vx) * 90);
            if (p.pierce) {
              p.hitEnemyIds?.push(e.id);
              this.burstParticles(e.x + e.w / 2, e.y + e.h / 2, 6, p.color);
            } else {
              hit = true;
              break;
            }
          }
        }
        if (!hit && this.boss.active && !this.boss.dead && !(p.pierce && p.hitBoss)) {
          if (this.circleRectOverlap(p.x, p.y, p.r, this.boss.x, this.boss.y, this.boss.w, this.boss.h)) {
            this.damageBoss(p.dmg, 0);
            if (this.boss.dead || this.projectiles.length === 0) return;
            if (p.pierce) {
              p.hitBoss = true;
              this.burstParticles(p.x, p.y, 12, p.color);
            } else {
              hit = true;
            }
          }
        }
        if (!hit && p.kind === 'astral_rain' && p.y >= GROUND_Y - 6) {
          hit = true;
        }
        if (hit) {
          if (p.splashRadius) {
            for (const e of this.enemies) {
              if (e.dead) continue;
              if (Math.hypot(e.x + e.w / 2 - p.x, e.y + e.h / 2 - p.y) <= p.splashRadius) {
                this.damageEnemy(e, Math.round(p.dmg * 0.65), Math.sign(p.vx || 1) * 70);
              }
            }
            if (this.boss.active && !this.boss.dead) {
              if (Math.hypot(this.boss.x + this.boss.w / 2 - p.x, this.boss.y + this.boss.h / 2 - p.y) <= p.splashRadius + 24) {
                this.damageBoss(Math.round(p.dmg * 0.45), 0);
                if (this.boss.dead || this.projectiles.length === 0) return;
              }
            }
            this.burstParticles(p.x, p.y, 12, '#FDE047');
          }
          this.burstParticles(p.x, p.y, 7, p.color);
          this.projectiles.splice(i, 1);
        }
      } else {
        const g = this.gabriel;
        const gx = g.x + g.w / 2;
        const gy = g.y + g.h / 2;
        const isExtremeProj =
          p.kind === 'meteor' || p.kind === 'axe' || p.kind === 'fireball' || p.kind === 'pillar' || p.kind === 'beam';

        // Gabriel Boss Projectile Protection: blocks standard projectiles near Lesly; takes chip damage from extreme attacks
        if (this.gabrielShieldActive && !g.downed && !(p.w && p.h)) {
          const distToLesly = Math.hypot(p.x - lx, p.y - ly);
          const distToGab = Math.hypot(p.x - gx, p.y - gy);
          if (distToLesly <= 66 || distToGab <= 56) {
            g.shieldFlash = 0.34;
            g.shieldRecoil = 1;
            g.shieldRaise = 1;
            g.facing = p.x >= gx ? 1 : -1;
            soundManager.playSwordSlash();
            this.burstParticles(p.x, p.y, 11, '#93C5FD');
            if (isExtremeProj) {
              this.addFloatingText(p.x, p.y - 12, '¡Impacto en Escudo!', '#FDE047');
              this.hurtGabriel(14, Math.sign(p.vx || 1) * 90, false);
            } else {
              this.addFloatingText(p.x, p.y - 12, '¡Escudo!', '#BAE6FD');
            }
            this.projectiles.splice(i, 1);
            continue;
          }
        }

        // Enemy projectile vs Lesly & Gabriel
        if (p.w && p.h) {
          if (this.rectsOverlap(l.x + 5, l.y + 4, l.w - 10, l.h - 6, p.x - p.w / 2, p.y, p.w, p.h)) {
            this.hurtLesly((lx >= p.x ? 1 : -1) * 160);
            if (this.phase !== 'PLAYING') return;
          }
          if (!g.downed && this.rectsOverlap(g.x + 5, g.y + 4, g.w - 10, g.h - 6, p.x - p.w / 2, p.y, p.w, p.h)) {
            this.hurtGabriel(36, (gx >= p.x ? 1 : -1) * 185, true);
          }
        } else {
          if (this.circleRectOverlap(p.x, p.y, p.r, l.x + 4, l.y + 4, l.w - 8, l.h - 6)) {
            this.hurtLesly(Math.sign(p.vx || 1) * 160);
            this.burstParticles(p.x, p.y, 6, p.color);
            this.projectiles.splice(i, 1);
            if (this.phase !== 'PLAYING') return;
          } else if (!g.downed && this.circleRectOverlap(p.x, p.y, p.r, g.x + 4, g.y + 4, g.w - 8, g.h - 6)) {
            const gabProjDmg = p.kind === 'meteor' ? 38 : p.kind === 'axe' ? 34 : p.kind === 'fireball' ? 28 : 20;
            this.hurtGabriel(gabProjDmg, Math.sign(p.vx || 1) * 165, gabProjDmg >= 30);
            this.burstParticles(p.x, p.y, 7, p.color);
            this.projectiles.splice(i, 1);
          } else if (p.y > GROUND_Y && p.kind !== 'shockwave') {
            this.burstParticles(p.x, GROUND_Y, 5, p.color);
            this.projectiles.splice(i, 1);
          }
        }
      }
    }
  }

  private damageEnemy(e: EnemyEntity, dmg: number, knockX: number): void {
    e.hp -= dmg;
    e.hitFlash = 0.14;
    e.x = Math.max(e.patrolMinX - 40, Math.min(e.patrolMaxX + 40, e.x + knockX * 0.14));
    soundManager.playEnemyHit();
    this.addFloatingText(e.x + e.w / 2, e.y - 8, `-${dmg}`, '#FDE047');

    if (e.hp <= 0) {
      e.dead = true;
      this.burstParticles(e.x + e.w / 2, e.y + e.h / 2, 14, '#FDE68A');
    }
  }

  private damageBoss(dmg: number, knockX: number): void {
    const b = this.boss;
    if (b.dead || b.invuln > 0) return;
    b.hp -= dmg;
    b.hitFlash = 0.12;
    b.x = Math.max(this.level.bossArenaX - 10, Math.min(this.level.length - b.w - 28, b.x + knockX * 0.1));
    soundManager.playEnemyHit();
    this.addFloatingText(b.x + b.w / 2, b.y + 10, `-${dmg}`, '#FCA5A5');

    const hpRatio = b.hp / b.maxHp;
    let nextRage = b.rageTier;
    if (b.hp > 0) {
      if (hpRatio <= 0.15) nextRage = Math.max(nextRage, 3);
      else if (hpRatio <= 0.35) nextRage = Math.max(nextRage, 2);
      else if (hpRatio <= 0.65) nextRage = Math.max(nextRage, 1);
    }

    if (nextRage > b.rageTier) {
      b.rageTier = nextRage;
      soundManager.playBossRoar();
      this.triggerShake(0.4, 6 + nextRage * 2);
      this.burstParticles(b.x + b.w / 2, b.y + b.h / 2, 24 + nextRage * 6, nextRage >= 3 ? '#FDE047' : '#FB7185');
      const rageLabel =
        nextRage === 1 ? '¡Se Enfurece!' : nextRage === 2 ? '¡Furia Desatada!' : '¡FRENESÍ FINAL!';
      this.addFloatingText(b.x + b.w / 2, b.y - 26, rageLabel, nextRage >= 3 ? '#FDE047' : '#FB7185');
      this.emitHud();
    }

    if (b.hp <= 0) {
      b.hp = 0;
      b.dead = true;
      b.active = false;
      this.gabrielShieldActive = false;
      this.gabriel.downed = false;
      this.gabriel.downedTime = 0;
      this.gabriel.reviveProgress = 0;
      this.gabriel.hp = this.gabriel.maxHp;
      this.projectiles.length = 0;
      this.hitstopTimer = 0.06;
      this.triggerShake(0.55, 9);
      this.burstParticles(b.x + b.w / 2, b.y + b.h / 2, 28, '#FDE047');
      soundManager.playVictory();

      // Open the swirling Portal del Alba at the end of the level!
      this.portal = { active: true, x: this.level.length - 135, y: GROUND_Y };
      this.burstParticles(this.portal.x, this.portal.y - 54, 22, '#E879F9');
      this.burstParticles(this.portal.x, this.portal.y - 54, 14, '#FDE047');
      this.addFloatingText(this.portal.x, this.portal.y - 138, '¡Portal Abierto!', '#E879F9');
      this.emitHud();
    }
  }

  private hurtGabriel(dmg: number, knockVx: number, isExtreme: boolean): void {
    const g = this.gabriel;
    if (g.hurtTimer > 0 || g.downed) return;
    const finalDmg = g.bastionTimer > 0 ? Math.max(2, Math.round(dmg * 0.2)) : dmg;
    g.hp = Math.max(0, g.hp - finalDmg);
    g.hurtTimer = isExtreme ? 0.95 : 0.72;
    g.vx = g.bastionTimer > 0 ? knockVx * 0.35 : knockVx;
    g.vy = g.bastionTimer > 0 ? -90 : -210;
    soundManager.playPlayerHurt();
    this.burstParticles(
      g.x + g.w / 2,
      g.y + g.h / 2,
      isExtreme ? 14 : 8,
      g.bastionTimer > 0 ? '#FDE047' : isExtreme ? '#F43F5E' : '#93C5FD'
    );
    this.addFloatingText(
      g.x + g.w / 2,
      g.y - 14,
      g.bastionTimer > 0
        ? `¡Égida! -${finalDmg}`
        : isExtreme
          ? `¡Daño Extremo! -${finalDmg}`
          : `-${finalDmg} Gabriel`,
      g.bastionTimer > 0 ? '#FDE047' : isExtreme ? '#FB7185' : '#BAE6FD'
    );

    if (g.hp <= 0) {
      g.hp = 0;
      g.downed = true;
      g.downedTime = 0;
      g.reviveProgress = 0;
      this.gabrielShieldActive = false;
      soundManager.playGabrielDown();
      this.triggerShake(0.35, 6);
      this.burstParticles(g.x + g.w / 2, g.y + g.h / 2, 18, '#FDA4AF');
      this.addFloatingText(g.x + g.w / 2, g.y - 34, '¡Gabriel Fuera de Combate!', '#FDA4AF');
    }
    this.emitHud();
  }

  private hurtLesly(knockVx: number): void {
    const l = this.lesly;
    if (l.hurtTimer > 0) return;
    l.lives -= 1;
    l.hurtTimer = 1.35;
    l.vx = knockVx;
    l.vy = -260;
    this.hitstopTimer = 0.045;
    this.triggerShake(0.28, 7);
    soundManager.playPlayerHurt();
    this.burstParticles(l.x + l.w / 2, l.y + l.h / 2, 12, '#FB7185');
    this.addFloatingText(l.x, l.y - 12, '-1 Vida', '#FDA4AF');

    if (l.lives <= 0) {
      l.lives = 0;
      this.phase = 'GAME_OVER';
      this.clearInputs();
    }
    this.emitHud();
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        const last = this.particles.pop();
        if (last && i < this.particles.length) {
          this.particles[i] = last;
        }
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 120 * dt;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        const last = this.floatingTexts.pop();
        if (last && i < this.floatingTexts.length) {
          this.floatingTexts[i] = last;
        }
        continue;
      }
      ft.y += ft.vy * dt;
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    r: number,
    color: string,
    maxLife = 0.5
  ): void {
    if (this.particles.length > 110) return;
    this.particles.push({ x, y, vx, vy, r, life: maxLife, maxLife, color });
  }

  private burstParticles(x: number, y: number, count: number, color: string): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 145;
      this.spawnParticle(x, y, Math.cos(a) * spd, Math.sin(a) * spd - 40, 2 + Math.random() * 2.8, color, 0.45 + Math.random() * 0.25);
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string): void {
    if (this.floatingTexts.length >= 24) {
      this.floatingTexts.shift();
    }
    this.floatingTexts.push({ x, y, vy: -36, text, color, life: 1.05 });
  }

  private triggerShake(duration: number, mag: number): void {
    this.shakeTimer = duration;
    this.shakeMagnitude = mag;
  }

  private rectsOverlap(
    ax: number,
    ay: number,
    aw: number,
    ah: number,
    bx: number,
    by: number,
    bw: number,
    bh: number
  ): boolean {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  private circleRectOverlap(cx: number, cy: number, r: number, rx: number, ry: number, rw: number, rh: number): boolean {
    const closestX = Math.max(rx, Math.min(cx, rx + rw));
    const closestY = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy <= r * r;
  }

  private render(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rectW = this.canvas.clientWidth || window.innerWidth;
    const rectH = this.canvas.clientHeight || window.innerHeight;
    const targetW = Math.round(rectW * dpr);
    const targetH = Math.round(rectH * dpr);

    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    if (this.phase === 'FINAL_MEADOW' || this.phase === 'ENDING_MESSAGE') {
      drawEmotionalMeadowFinale(
        ctx,
        rectW,
        rectH,
        this.endingSeqTime,
        this.phase === 'ENDING_MESSAGE' ? 1 : this.endingFadeAlpha
      );
      ctx.restore();
      return;
    }

    // Responsive camera scale: ensures at least ~640px logical width even on narrow mobile portrait
    const scale = Math.max(0.55, Math.min(rectW / 760, rectH / 520));
    const viewW = rectW / scale;
    const viewH = rectH / scale;

    // Position GROUND_Y comfortably (~72% height on tall mobile portrait, ~83% on landscape/desktop)
    const groundScreenRatio = rectH > rectW ? 0.72 : 0.84;
    const camY = GROUND_Y - viewH * groundScreenRatio;

    const targetCamX =
      this.phase === 'TITLE_MENU'
        ? 0
        : this.boss.active
          ? this.level.bossArenaX - 40
          : Math.max(0, Math.min(this.level.length - viewW, this.lesly.x - viewW * 0.34));
    this.camX += (targetCamX - this.camX) * 0.12;

    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeMagnitude * 2 : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeMagnitude * 2 : 0;

    ctx.scale(scale, scale);
    ctx.translate(shakeX, -camY + shakeY);

    // Sky & Parallax anchored properly to GROUND_Y
    drawSkyAndParallax(ctx, this.level, this.camX, camY, viewW, viewH, this.time);

    // Ambient fairytale fireflies / golden dust
    for (const ap of this.ambientParticles) {
      const px = ((ap.x - this.camX * 0.65) % viewW + viewW) % viewW;
      const py = Math.min(GROUND_Y - 12, camY + 40 + ((ap.y + Math.sin(this.time * 1.5 + ap.phase) * 18) % Math.max(180, GROUND_Y - camY - 60)));
      const alpha = 0.35 + 0.6 * Math.abs(Math.sin(this.time * 1.8 + ap.phase));
      ctx.fillStyle = this.level.particleColor;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(px, py, ap.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // World Space
    ctx.save();
    ctx.translate(-this.camX, 0);

    for (const p of this.platforms) {
      if (p.x + p.w < this.camX - 40 || p.x > this.camX + viewW + 40) continue;
      drawPlatform(ctx, p, this.level, this.camX, viewW, this.time);
    }

    for (const prop of this.props) {
      if (prop.x < this.camX - 80 || prop.x > this.camX + viewW + 80) continue;
      drawProp(ctx, prop, this.time);
    }

    if (this.portal.active && this.portal.x >= this.camX - 120 && this.portal.x <= this.camX + viewW + 120) {
      const warpProg = this.portalWarpTimer > 0 ? 1 - this.portalWarpTimer / 0.72 : 0;
      drawPortal(ctx, this.portal.x, this.portal.y, this.level.accentColor, this.time, warpProg);
    }

    // Minor enemies (viewport culled)
    for (const e of this.enemies) {
      if (e.dead || e.x + e.w < this.camX - 80 || e.x > this.camX + viewW + 80) continue;
      drawEnemy(
        ctx,
        e.kind,
        e.x,
        e.y,
        e.w,
        e.h,
        e.facing,
        e.vx,
        e.hp,
        e.maxHp,
        e.hitFlash,
        e.walkPhase,
        this.time
      );
    }

    // Boss
    if (!this.boss.dead && this.boss.x + this.boss.w >= this.camX - 160) {
      drawBoss(
        ctx,
        this.boss.kind,
        this.boss.x,
        this.boss.y,
        this.boss.w,
        this.boss.h,
        this.boss.facing,
        this.boss.vx,
        this.boss.vy,
        this.boss.currentAbility,
        this.boss.windupTimer > 0,
        this.boss.rageTier,
        this.boss.hitFlash,
        this.boss.walkPhase,
        this.time
      );
    }

    const showNick = this.phase === 'PLAYING' || this.phase === 'TITLE_MENU';

    // Gabriel, Lesly, Carbón
    drawGabriel(
      ctx,
      this.gabriel.x,
      this.gabriel.y,
      this.gabriel.w,
      this.gabriel.h,
      this.gabriel.facing,
      this.gabriel.vx,
      this.gabriel.vy,
      this.gabriel.hp,
      this.gabriel.maxHp,
      this.gabriel.downed,
      this.gabriel.downedTime,
      this.gabriel.reviveProgress,
      this.gabriel.hurtTimer,
      this.gabriel.slashTimer,
      this.gabriel.specialTimer,
      this.gabriel.healProgress,
      this.lesly.lives < this.lesly.maxLives && !this.gabriel.downed,
      this.gabrielShieldActive,
      this.gabriel.shieldRaise,
      this.gabriel.shieldRecoil,
      this.gabriel.shieldFlash,
      this.gabriel.bastionTimer,
      this.gabriel.landingSquash,
      this.gabriel.walkPhase,
      showNick,
      this.time
    );

    drawLesly(
      ctx,
      this.lesly.x,
      this.lesly.y,
      this.lesly.w,
      this.lesly.h,
      this.lesly.facing,
      this.lesly.vx,
      this.lesly.vy,
      this.lesly.crouching,
      this.lesly.castTimer,
      this.lesly.hurtTimer,
      this.lesly.landingSquash,
      this.lesly.walkPhase,
      this.lesly.specialFlash,
      showNick,
      this.time
    );

    drawCarbon(
      ctx,
      this.carbon.x,
      this.carbon.y,
      this.carbon.w,
      this.carbon.h,
      this.carbon.facing,
      this.carbon.vx,
      this.carbon.scratchTimer,
      this.carbon.walkPhase,
      showNick,
      this.carbon.speechBubbleText,
      this.carbon.rescuingGabriel,
      this.time
    );

    // Projectiles & telegraphed hazards (custom pixel-art arrows, axes, scythes, dragonfire, beams)
    for (const p of this.projectiles) {
      drawCustomProjectile(ctx, p, this.time);
    }

    // Particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating combat & heal texts
    ctx.font = 'bold 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = Math.min(1, ft.life * 1.2);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
    if (this.portalWarpTimer > 0) {
      const warpAlpha = Math.min(0.88, (1 - this.portalWarpTimer / 0.72) * 0.95);
      ctx.fillStyle = `rgba(233, 213, 255, ${warpAlpha})`;
      ctx.fillRect(0, 0, viewW, viewH + Math.abs(camY) + 120);
    }
    ctx.restore();
  }

  private emitHud(): void {
    const progressPct = Math.round(Math.min(1, Math.max(0, this.lesly.x / this.level.bossArenaX)) * 100);
    const healPct = Math.round(this.gabriel.healProgress * 100);
    const bossActive = this.boss.active && !this.boss.dead;
    const bossHp = Math.max(0, Math.ceil(this.boss.hp));
    const bossAlert = this.boss.windupTimer > 0 && this.boss.currentAbility ? this.boss.currentAbility : '';
    const fadeKey = Math.round(this.endingFadeAlpha * 20);
    const portalActive = this.portal.active;

    const bossRageTier = bossActive ? this.boss.rageTier : 0;
    const gabrielHp = Math.max(0, Math.ceil(this.gabriel.hp));
    const revivePct = Math.round(this.gabriel.reviveProgress * 100);
    const leslySpecialRatio = Math.max(0, Math.min(1, 1 - this.lesly.specialCooldown / 6.5));
    const leslySpecial2Ratio = Math.max(0, Math.min(1, 1 - this.lesly.special2Cooldown / 7.5));
    const gabrielSpecialRatio = Math.max(0, Math.min(1, 1 - this.gabriel.specialCooldown / 6));
    const gabrielSpecial2Ratio = Math.max(0, Math.min(1, 1 - this.gabriel.special2Cooldown / 7));
    const leslySpecPct = Math.round(leslySpecialRatio * 100);
    const leslySpec2Pct = Math.round(leslySpecial2Ratio * 100);
    const gabSpecPct = Math.round(gabrielSpecialRatio * 100);
    const gabSpec2Pct = Math.round(gabrielSpecial2Ratio * 100);

    const key = `${this.phase}|${this.levelIndex}|${this.lesly.lives}|${gabrielHp}|${this.gabriel.downed}|${revivePct}|${leslySpecPct}|${leslySpec2Pct}|${gabSpecPct}|${gabSpec2Pct}|${healPct}|${this.gabrielShieldActive}|${progressPct}|${this.saveData.checkpointReached}|${bossActive}|${bossHp}|${bossRageTier}|${bossAlert}|${portalActive}|${this.scoreStars}|${fadeKey}`;
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;

    this.onHudUpdate({
      phase: this.phase,
      levelIndex: this.levelIndex,
      levelName: this.level.name,
      adventLabel: this.level.adventLabel,
      lives: this.lesly.lives,
      maxLives: this.lesly.maxLives,
      gabrielHp,
      gabrielMaxHp: this.gabriel.maxHp,
      gabrielDowned: this.gabriel.downed,
      gabrielReviveProgress: this.gabriel.reviveProgress,
      leslySpecialRatio,
      leslySpecial2Ratio,
      gabrielSpecialRatio,
      gabrielSpecial2Ratio,
      healProgress: this.gabriel.healProgress,
      gabrielShieldActive: this.gabrielShieldActive,
      progressRatio: progressPct / 100,
      checkpointReached: this.saveData.checkpointReached,
      magicCooldownRatio: Math.min(1, this.lesly.magicCooldown / 0.26),
      bossActive,
      bossName: this.boss.name,
      bossTitle: this.boss.title,
      bossHp,
      bossMaxHp: this.boss.maxHp,
      bossRageTier,
      bossAbilityAlert: bossAlert,
      portalActive,
      scoreStars: this.scoreStars,
      endingFadeAlpha: this.endingFadeAlpha,
    });
  }
}
