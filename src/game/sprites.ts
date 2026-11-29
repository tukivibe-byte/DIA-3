const ASSET_PATHS = {
  lesly: '/assets/aistudio/Lesly_cea665d9.jpeg',
  gabriel: '/assets/aistudio/Gabriel_b78032cc.png',
  leslyIdle: '/assets/aistudio/Lesly_inactiva_960ac3d8.jpeg',
  leslyWalk: '/assets/aistudio/Lesly_caminando_c7508286.jpeg',
  leslyJump: '/assets/aistudio/Lesly_Saltando_11769d07.jpeg',
  leslyCrouch: '/assets/aistudio/Lesly_agachandose_16087e68.jpeg',
  leslyCast: '/assets/aistudio/Lesly_Lanzando_poder_e20108a6.jpeg',
  gabrielWalk: '/assets/aistudio/Gabriel_camina_81492f30.jpeg',
  gabrielRun: '/assets/aistudio/Gabriel_corre_3cdd33bf.jpeg',
  gabrielAttack: '/assets/aistudio/Gabriel_Ataca_con_Espada_005add0e.jpeg',
  gabrielDefend: '/assets/aistudio/Gabriel_Defiende_ffd5652f.jpeg',
  gabrielJump: '/assets/aistudio/Gabriel_Saltando_11901f59.jpeg',
  gabrielDowned: '/assets/aistudio/Gabriel_abatido_1b0c30ce.jpg',
  goblin: '/assets/aistudio/Goblin_f5f55b27.png',
  spider: '/assets/aistudio/Ara_a_393f873e.png',
  robots: '/assets/aistudio/robots_b1ef5be9.png',
  ghost: '/assets/aistudio/fantasma_6dc70132.png',
  orcBoss: '/assets/aistudio/Orco_Boss_74bf3ea8.png',
  dwarfBoss: '/assets/aistudio/Enano_Boss_6808775b.png',
  witchBoss: '/assets/aistudio/Bruja_89379a81.jpg',
  ghostBoss: '/assets/aistudio/Fantasma_Boss_48fe9117.png',
  dragonBoss: '/assets/aistudio/Dragon_d5cc3d64.jpg',
};

export interface ProcessedSprite {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  ready: boolean;
}

export interface SpriteSheetFrame extends ProcessedSprite {
  anchorRatioX: number;
}

export interface SpriteSheetAnim {
  frames: SpriteSheetFrame[];
  nativeFacing: 1 | -1;
  ready: boolean;
}

export interface ArticulatedRig {
  full: ProcessedSprite;
  upper: ProcessedSprite;
  legLeft?: ProcessedSprite & { rx: number; ry: number };
  legRight?: ProcessedSprite & { rx: number; ry: number };
  lower?: ProcessedSprite & { ry: number };
}

interface ProcessOptions {
  cropBottomRatio?: number;
  cropRect?: { sx: number; sy: number; sw: number; sh: number };
  tolerance?: number;
  softEdge?: number;
  maxDim?: number;
  mode?: 'corner' | 'checkerboard' | 'dragon_sky';
}

function emptySprite(w = 64, h = 64): ProcessedSprite {
  return {
    canvas: typeof document !== 'undefined' ? document.createElement('canvas') : ({} as HTMLCanvasElement),
    width: w,
    height: h,
    ready: false,
  };
}

function processImage(img: HTMLImageElement, opts: ProcessOptions = {}): ProcessedSprite {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;

  const rect = opts.cropRect ?? {
    sx: 0,
    sy: 0,
    sw: natW,
    sh: Math.round(natH * (1 - (opts.cropBottomRatio ?? 0))),
  };

  const maxDim = opts.maxDim ?? 220;
  const scale = Math.min(1, maxDim / Math.max(rect.sw, rect.sh));
  const w = Math.max(16, Math.round(rect.sw * scale));
  const h = Math.max(16, Math.round(rect.sh * scale));

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx) return emptySprite(w, h);

  ctx.imageSmoothingEnabled = scale < 0.85;
  ctx.drawImage(img, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, w, h);

  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  const tol = opts.tolerance ?? 38;
  const soft = opts.softEdge ?? 16;

  // Sample border colors
  const cornerCoords = [
    [2, 2],
    [w - 3, 2],
    [2, h - 3],
    [w - 3, h - 3],
  ];
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  for (const [cx, cy] of cornerCoords) {
    const idx = (cy * w + cx) * 4;
    bgR += data[idx];
    bgG += data[idx + 1];
    bgB += data[idx + 2];
  }
  bgR /= 4;
  bgG /= 4;
  bgB /= 4;

  // For checkerboard, sample a second dark/light tile color near top edge
  const sampleBIdx = (Math.min(h - 2, 4) * w + Math.min(w - 2, Math.round(w * 0.25))) * 4;
  const bg2R = data[sampleBIdx];
  const bg2G = data[sampleBIdx + 1];
  const bg2B = data[sampleBIdx + 2];

  const isBgMatch = (idx: number): number => {
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const a = data[idx + 3];
    if (a < 15) return 0;

    if (opts.mode === 'dragon_sky') {
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC - minC;
      const lum = (r + g + b) / 3;
      // Match neutral grey/white sky & dithered pixels while preserving dark/crimson dragon
      if (sat < 30 && lum > 136) return 0;
      if (sat < 36 && lum > 125) return tol + soft * 0.5;
      return 999;
    }

    const d1 = Math.hypot(r - bgR, g - bgG, b - bgB);
    if (opts.mode === 'checkerboard') {
      const d2 = Math.hypot(r - bg2R, g - bg2G, b - bg2B);
      // Also match neutral purple-grey checkerboard shades around #3c384a .. #5a556e
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      if (maxC - minC < 26 && r >= 48 && r <= 105 && b >= 60 && b <= 120) {
        return 0;
      }
      return Math.min(d1, d2);
    }

    return d1;
  };

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  for (let x = 0; x < w; x++) {
    queue[tail++] = x;
    visited[x] = 1;
    const bottom = (h - 1) * w + x;
    queue[tail++] = bottom;
    visited[bottom] = 1;
  }
  for (let y = 1; y < h - 1; y++) {
    const left = y * w;
    queue[tail++] = left;
    visited[left] = 1;
    const right = y * w + (w - 1);
    queue[tail++] = right;
    visited[right] = 1;
  }

  while (head < tail) {
    const p = queue[head++];
    const idx = p * 4;
    const dist = isBgMatch(idx);

    if (dist <= tol + soft) {
      if (dist <= tol) {
        data[idx + 3] = 0;
      } else {
        const ratio = (dist - tol) / Math.max(1, soft);
        data[idx + 3] = Math.min(data[idx + 3], Math.round(ratio * 255));
      }

      const x = p % w;
      const y = (p - x) / w;
      if (x > 0 && !visited[p - 1]) {
        visited[p - 1] = 1;
        queue[tail++] = p - 1;
      }
      if (x < w - 1 && !visited[p + 1]) {
        visited[p + 1] = 1;
        queue[tail++] = p + 1;
      }
      if (y > 0 && !visited[p - w]) {
        visited[p - w] = 1;
        queue[tail++] = p - w;
      }
      if (y < h - 1 && !visited[p + w]) {
        visited[p + w] = 1;
        queue[tail++] = p + w;
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);

  // Tight trim around opaque content
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 26) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return { canvas: off, width: w, height: h, ready: true };
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const trimmed = document.createElement('canvas');
  trimmed.width = cropW;
  trimmed.height = cropH;
  const tCtx = trimmed.getContext('2d');
  if (tCtx) {
    tCtx.drawImage(off, minX, minY, cropW, cropH, 0, 0, cropW, cropH);
  }
  return { canvas: trimmed, width: cropW, height: cropH, ready: true };
}

function sliceSpriteRatio(
  src: ProcessedSprite,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): ProcessedSprite & { rx: number; ry: number } {
  if (!src.ready || typeof document === 'undefined') {
    return {
      ...emptySprite(Math.max(8, Math.round(src.width * rw)), Math.max(8, Math.round(src.height * rh))),
      rx,
      ry,
    };
  }
  const sx = Math.max(0, Math.floor(src.width * rx));
  const sy = Math.max(0, Math.floor(src.height * ry));
  const sw = Math.max(2, Math.min(src.width - sx, Math.ceil(src.width * rw)));
  const sh = Math.max(2, Math.min(src.height - sy, Math.ceil(src.height * rh)));

  const c = document.createElement('canvas');
  c.width = sw;
  c.height = sh;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.drawImage(src.canvas, sx, sy, sw, sh, 0, 0, sw, sh);
  }
  return { canvas: c, width: sw, height: sh, ready: true, rx, ry };
}

function emptyRig(w = 64, h = 96): ArticulatedRig {
  const full = emptySprite(w, h);
  return { full, upper: full };
}

function createBipedRig(
  full: ProcessedSprite,
  upperEndY: number,
  legStartY: number,
  leftEndX = 0.52,
  rightStartX = 0.48,
  rightEndX = 1.0
): ArticulatedRig {
  return {
    full,
    upper: sliceSpriteRatio(full, 0, 0, 1, upperEndY),
    legLeft: sliceSpriteRatio(full, 0, legStartY, leftEndX, 1 - legStartY),
    legRight: sliceSpriteRatio(full, rightStartX, legStartY, Math.max(0.08, rightEndX - rightStartX), 1 - legStartY),
  };
}

function createRobeRig(full: ProcessedSprite, upperEndY: number, lowerStartY: number): ArticulatedRig {
  return {
    full,
    upper: sliceSpriteRatio(full, 0, 0, 1, upperEndY),
    lower: sliceSpriteRatio(full, 0, lowerStartY, 1, 1 - lowerStartY),
  };
}

function emptySheetAnim(nativeFacing: 1 | -1 = -1): SpriteSheetAnim {
  return { frames: [], nativeFacing, ready: false };
}

function processChromaCell(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number
): SpriteSheetFrame {
  const off = document.createElement('canvas');
  off.width = sw;
  off.height = sh;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { ...emptySprite(sw, sh), anchorRatioX: 0.5 };
  }

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  const imageData = ctx.getImageData(0, 0, sw, sh);
  const data = imageData.data;

  // Strip thin black divider border lines if any exist inside outer 4px rim
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      if (x >= 4 && x < sw - 4 && y >= 4 && y < sh - 4) continue;
      const idx = (y * sw + x) * 4;
      if (data[idx] < 58 && data[idx + 1] < 58 && data[idx + 2] < 58) {
        data[idx + 3] = 0;
      }
    }
  }

  // Global bright green screen chroma-key + anti-fringe despill
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const maxRB = Math.max(r, b);
    const greenExcess = g - maxRB;

    if (greenExcess > 46 && g > 88) {
      data[i + 3] = 0;
    } else if (greenExcess > 15 && g > 62) {
      const alphaRatio = 1 - (greenExcess - 15) / 31;
      data[i + 3] = Math.min(data[i + 3], Math.max(0, Math.round(alphaRatio * 255)));
      data[i + 1] = Math.min(g, maxRB + 6);
    } else if (greenExcess > 5 && g > 40) {
      data[i + 1] = Math.min(g, maxRB + 4);
    }
  }

  ctx.putImageData(imageData, 0, 0);

  let minX = sw;
  let minY = sh;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      if (data[(y * sw + x) * 4 + 3] > 32) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return { canvas: off, width: sw, height: sh, anchorRatioX: 0.5, ready: true };
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;

  // Compute core vertical-span anchor so raised swords, flowing hair, or magic blasts never pull the character off-center
  const colHeights = new Int32Array(cropW);
  let maxColHeight = 0;
  for (let cx = 0; cx < cropW; cx++) {
    const x = minX + cx;
    let count = 0;
    for (let y = minY; y <= maxY; y++) {
      if (data[(y * sw + x) * 4 + 3] > 90) count++;
    }
    colHeights[cx] = count;
    if (count > maxColHeight) maxColHeight = count;
  }

  const coreThreshold = Math.max(cropH * 0.62, maxColHeight * 0.72);
  let sumX = 0;
  let weightTotal = 0;
  for (let cx = 0; cx < cropW; cx++) {
    if (colHeights[cx] >= coreThreshold) {
      sumX += (minX + cx) * colHeights[cx];
      weightTotal += colHeights[cx];
    }
  }
  if (weightTotal === 0) {
    for (let cx = 0; cx < cropW; cx++) {
      sumX += (minX + cx) * colHeights[cx];
      weightTotal += colHeights[cx];
    }
  }
  const bodyCenterX = weightTotal > 0 ? sumX / weightTotal : (minX + maxX) * 0.5;
  const anchorRatioX = Math.max(0.18, Math.min(0.82, (bodyCenterX - minX) / cropW));

  const trimmed = document.createElement('canvas');
  trimmed.width = cropW;
  trimmed.height = cropH;
  const tCtx = trimmed.getContext('2d');
  if (tCtx) {
    tCtx.drawImage(off, minX, minY, cropW, cropH, 0, 0, cropW, cropH);
  }
  return { canvas: trimmed, width: cropW, height: cropH, anchorRatioX, ready: true };
}

function createGlowSprite(inner: string, mid: string, outer: string, size = 96): HTMLCanvasElement {
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : ({} as HTMLCanvasElement);
  if (typeof document === 'undefined') return c;
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size / 2;
  const g = ctx.createRadialGradient(r, r, 1, r, r, r);
  g.addColorStop(0, inner);
  g.addColorStop(0.45, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

class SpriteBank {
  public lesly: ProcessedSprite = emptySprite(64, 96);
  public leslyRig: ArticulatedRig = emptyRig(64, 96);
  public gabriel: ProcessedSprite = emptySprite(64, 112);
  public gabrielRig: ArticulatedRig = emptyRig(64, 112);

  public leslySheets = {
    idle: emptySheetAnim(-1),
    walk: emptySheetAnim(-1),
    jump: emptySheetAnim(-1),
    crouch: emptySheetAnim(-1),
    cast: emptySheetAnim(1),
  };

  public gabrielSheets = {
    walk: emptySheetAnim(-1),
    run: emptySheetAnim(1),
    attack: emptySheetAnim(1),
    defend: emptySheetAnim(1),
    jump: emptySheetAnim(1),
    downed: emptySheetAnim(1),
  };

  public goblin: ProcessedSprite = emptySprite(64, 80);
  public goblinRig: ArticulatedRig = emptyRig(64, 80);
  public spider: ProcessedSprite = emptySprite(80, 56);
  public spiderRig: ArticulatedRig = emptyRig(80, 56);
  public robotFrames: ProcessedSprite[] = [emptySprite(64, 72), emptySprite(64, 72), emptySprite(64, 72)];
  public ghost: ProcessedSprite = emptySprite(64, 80);
  public ghostRig: ArticulatedRig = emptyRig(64, 80);
  public orcBoss: ProcessedSprite = emptySprite(120, 120);
  public orcRig: ArticulatedRig = emptyRig(120, 120);
  public dwarfBoss: ProcessedSprite = emptySprite(120, 120);
  public dwarfRig: ArticulatedRig = emptyRig(120, 120);
  public witchBoss: ProcessedSprite = emptySprite(100, 140);
  public witchRig: ArticulatedRig = emptyRig(100, 140);
  public ghostBoss: ProcessedSprite = emptySprite(110, 120);
  public ghostBossRig: ArticulatedRig = emptyRig(110, 120);
  public dragonBoss: ProcessedSprite = emptySprite(160, 150);

  public glows = {
    gold: createGlowSprite('rgba(254, 240, 138, 0.9)', 'rgba(245, 158, 11, 0.32)', 'rgba(245, 158, 11, 0)'),
    rose: createGlowSprite('rgba(254, 205, 211, 0.9)', 'rgba(244, 63, 94, 0.35)', 'rgba(244, 63, 94, 0)'),
    emerald: createGlowSprite('rgba(167, 243, 208, 0.9)', 'rgba(16, 185, 129, 0.32)', 'rgba(16, 185, 129, 0)'),
    cyan: createGlowSprite('rgba(165, 243, 252, 0.9)', 'rgba(56, 189, 248, 0.32)', 'rgba(56, 189, 248, 0)'),
    purple: createGlowSprite('rgba(233, 213, 255, 0.9)', 'rgba(168, 85, 247, 0.35)', 'rgba(168, 85, 247, 0)'),
  };

  private loaded = false;
  private taskQueue: (() => void)[] = [];
  private processing = false;

  private enqueue(fn: () => void): void {
    this.taskQueue.push(fn);
    if (!this.processing) {
      this.processing = true;
      const runNext = () => {
        const job = this.taskQueue.shift();
        if (job) {
          job();
          window.setTimeout(runNext, 6);
        } else {
          this.processing = false;
        }
      };
      window.setTimeout(runNext, 0);
    }
  }

  private loadSprite(src: string, onDone: (img: HTMLImageElement) => void): void {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => this.enqueue(() => onDone(img));
    img.src = src;
  }

  private loadChromaSheet(
    src: string,
    frameCount: number,
    nativeFacing: 1 | -1,
    assign: (anim: SpriteSheetAnim) => void
  ): void {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const natW = img.naturalWidth || 1536;
      const natH = img.naturalHeight || 200;
      const cellW = natW / frameCount;
      const frames: SpriteSheetFrame[] = [];
      for (let i = 0; i < frameCount; i++) {
        this.enqueue(() => {
          const sx = Math.round(i * cellW) + 5;
          const sw = Math.max(16, Math.round(cellW) - 10);
          const sy = 5;
          const sh = Math.max(16, natH - 10);
          frames[i] = processChromaCell(img, sx, sy, sw, sh);
          if (frames.filter(Boolean).length === frameCount) {
            assign({ frames, nativeFacing, ready: true });
          }
        });
      }
    };
    img.src = src;
  }

  public loadAll(): void {
    if (this.loaded || typeof window === 'undefined') return;
    this.loaded = true;

    // 6-frame dedicated sprite sheets for Lesly
    this.loadChromaSheet(ASSET_PATHS.leslyIdle, 6, -1, (a) => {
      this.leslySheets.idle = a;
    });
    this.loadChromaSheet(ASSET_PATHS.leslyWalk, 6, -1, (a) => {
      this.leslySheets.walk = a;
    });
    this.loadChromaSheet(ASSET_PATHS.leslyJump, 6, -1, (a) => {
      this.leslySheets.jump = a;
    });
    this.loadChromaSheet(ASSET_PATHS.leslyCrouch, 6, -1, (a) => {
      this.leslySheets.crouch = a;
    });
    this.loadChromaSheet(ASSET_PATHS.leslyCast, 6, 1, (a) => {
      this.leslySheets.cast = a;
    });

    // 6-frame dedicated sprite sheets for Gabriel
    this.loadChromaSheet(ASSET_PATHS.gabrielWalk, 6, -1, (a) => {
      this.gabrielSheets.walk = a;
    });
    this.loadChromaSheet(ASSET_PATHS.gabrielRun, 6, 1, (a) => {
      this.gabrielSheets.run = a;
    });
    this.loadChromaSheet(ASSET_PATHS.gabrielAttack, 6, 1, (a) => {
      this.gabrielSheets.attack = a;
    });
    this.loadChromaSheet(ASSET_PATHS.gabrielDefend, 6, 1, (a) => {
      this.gabrielSheets.defend = a;
    });
    this.loadChromaSheet(ASSET_PATHS.gabrielJump, 6, 1, (a) => {
      this.gabrielSheets.jump = a;
    });
    // Panel 5 has a duplicate-body artifact; slice strictly to clean frames 0..4
    this.loadChromaSheet(ASSET_PATHS.gabrielDowned, 6, 1, (a) => {
      this.gabrielSheets.downed = { ...a, frames: a.frames.slice(0, 5) };
    });

    this.loadSprite(ASSET_PATHS.lesly, (img) => {
      this.lesly = processImage(img, { tolerance: 36, softEdge: 18, maxDim: 180 });
      this.leslyRig = createRobeRig(this.lesly, 0.56, 0.48);
    });

    this.loadSprite(ASSET_PATHS.gabriel, (img) => {
      this.gabriel = processImage(img, { tolerance: 34, softEdge: 16, maxDim: 190 });
      this.gabrielRig = createBipedRig(this.gabriel, 0.6, 0.54, 0.52, 0.46);
    });

    this.loadSprite(ASSET_PATHS.goblin, (img) => {
      this.goblin = processImage(img, { cropBottomRatio: 0.12, tolerance: 36, softEdge: 14, maxDim: 150 });
      // Goblin club extends down to ~74% on the right, green legs sit at 0..45% and 38..69%
      this.goblinRig = createBipedRig(this.goblin, 0.74, 0.66, 0.45, 0.38, 0.69);
    });

    this.loadSprite(ASSET_PATHS.spider, (img) => {
      this.spider = processImage(img, { tolerance: 34, softEdge: 14, maxDim: 160 });
      this.spiderRig = createBipedRig(this.spider, 0.64, 0.54, 0.54, 0.46);
    });

    this.loadSprite(ASSET_PATHS.ghost, (img) => {
      this.ghost = processImage(img, { cropBottomRatio: 0.12, tolerance: 38, softEdge: 14, maxDim: 150 });
      this.ghostRig = createRobeRig(this.ghost, 0.64, 0.56);
    });

    this.loadSprite(ASSET_PATHS.robots, (img) => {
      const w = img.naturalWidth || 315;
      const h = img.naturalHeight || 250;
      const rects = [
        { sx: 0, sy: Math.round(h * 0.08), sw: Math.round(w * 0.36), sh: Math.round(h * 0.46) },
        { sx: Math.round(w * 0.31), sy: Math.round(h * 0.4), sw: Math.round(w * 0.38), sh: Math.round(h * 0.48) },
        { sx: Math.round(w * 0.64), sy: Math.round(h * 0.08), sw: Math.round(w * 0.36), sh: Math.round(h * 0.46) },
      ];
      this.robotFrames = rects.map((cropRect) =>
        processImage(img, { cropRect, tolerance: 34, softEdge: 12, mode: 'checkerboard', maxDim: 140 })
      );
    });

    this.loadSprite(ASSET_PATHS.orcBoss, (img) => {
      this.orcBoss = processImage(img, { cropBottomRatio: 0.12, tolerance: 34, softEdge: 14, maxDim: 190 });
      this.orcRig = createBipedRig(this.orcBoss, 0.7, 0.64, 0.51, 0.49);
    });

    this.loadSprite(ASSET_PATHS.dwarfBoss, (img) => {
      this.dwarfBoss = processImage(img, { cropBottomRatio: 0.11, tolerance: 36, softEdge: 14, maxDim: 200 });
      this.dwarfRig = createBipedRig(this.dwarfBoss, 0.72, 0.66, 0.56, 0.5);
    });

    this.loadSprite(ASSET_PATHS.witchBoss, (img) => {
      this.witchBoss = processImage(img, { tolerance: 36, softEdge: 16, maxDim: 210 });
      this.witchRig = createRobeRig(this.witchBoss, 0.54, 0.48);
    });

    this.loadSprite(ASSET_PATHS.ghostBoss, (img) => {
      this.ghostBoss = processImage(img, { cropBottomRatio: 0.12, tolerance: 38, softEdge: 14, maxDim: 190 });
      this.ghostBossRig = createRobeRig(this.ghostBoss, 0.64, 0.56);
    });

    this.loadSprite(ASSET_PATHS.dragonBoss, (img) => {
      this.dragonBoss = processImage(img, {
        cropBottomRatio: 0.09,
        tolerance: 36,
        softEdge: 18,
        mode: 'dragon_sky',
        maxDim: 240,
      });
    });
  }
}

export const spriteBank = new SpriteBank();
