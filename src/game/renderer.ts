import { GROUND_Y } from './levels';
import { ArticulatedRig, ProcessedSprite, SpriteSheetAnim, spriteBank } from './sprites';
import { BossKind, EnemyKind, InteractiveProp, LevelConfig, Platform } from './types';

function stampGlow(
  ctx: CanvasRenderingContext2D,
  glow: HTMLCanvasElement,
  cx: number,
  cy: number,
  radius: number,
  alpha = 1
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(glow, cx - radius, cy - radius, radius * 2, radius * 2);
  ctx.restore();
}

function drawSpriteCenteredBottom(
  ctx: CanvasRenderingContext2D,
  spr: ProcessedSprite,
  targetH: number,
  hitFlash = false
): void {
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  const drawW = Math.round((spr.width / spr.height) * targetH);
  const drawH = Math.round(targetH);
  ctx.drawImage(spr.canvas, Math.round(-drawW / 2), -drawH, drawW, drawH);
  if (hitFlash) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.65;
    ctx.drawImage(spr.canvas, Math.round(-drawW / 2), -drawH, drawW, drawH);
    ctx.restore();
  }
  ctx.imageSmoothingEnabled = prevSmooth;
}

function drawSheetFrame(
  ctx: CanvasRenderingContext2D,
  anim: SpriteSheetAnim,
  frameIdx: number,
  standingTargetH: number,
  facing: number,
  refPixelH = 0
): boolean {
  if (!anim.ready || anim.frames.length === 0) return false;
  const idx = ((frameIdx % anim.frames.length) + anim.frames.length) % anim.frames.length;
  const frame = anim.frames[idx];
  if (!frame || !frame.ready) return false;

  // Normalize against this sheet's own first frame height so cross-sheet sizes never shrink/jump
  const baseH = refPixelH > 0 ? refPixelH : anim.frames[0]?.height || frame.height;
  const ratio = Math.max(0.82, Math.min(1.18, frame.height / Math.max(1, baseH)));
  const drawH = Math.round(standingTargetH * ratio);
  const drawW = Math.round((frame.width / frame.height) * drawH);
  const flipX = facing * anim.nativeFacing;

  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  ctx.scale(flipX, 1);
  ctx.drawImage(frame.canvas, Math.round(-drawW * frame.anchorRatioX), -drawH, drawW, drawH);
  ctx.restore();
  ctx.imageSmoothingEnabled = prevSmooth;
  return true;
}

function drawBipedRig(
  ctx: CanvasRenderingContext2D,
  rig: ArticulatedRig,
  targetH: number,
  walkPhase: number,
  moveAmt: number,
  airAmt: number,
  swingAngle: number,
  torsoBobAmt: number,
  hitFlash = false
): void {
  if (!rig.full.ready || !rig.upper.ready || !rig.legLeft?.ready || !rig.legRight?.ready) {
    if (rig.full.ready) drawSpriteCenteredBottom(ctx, rig.full, targetH, hitFlash);
    return;
  }

  const fullW = (rig.full.width / rig.full.height) * targetH;
  const scale = targetH / rig.full.height;

  const legL = rig.legLeft;
  const legR = rig.legRight;
  const upper = rig.upper;

  const stride = Math.sin(walkPhase) * swingAngle * moveAmt;
  const liftL = Math.max(0, -Math.cos(walkPhase)) * 4.2 * moveAmt;
  const liftR = Math.max(0, Math.cos(walkPhase)) * 4.2 * moveAmt;
  const torsoBob = Math.abs(Math.sin(walkPhase)) * torsoBobAmt * moveAmt;

  const drawPart = (
    part: ProcessedSprite & { rx: number; ry: number },
    angle: number,
    liftY: number,
    pivotBiasX = 0.5
  ) => {
    const pw = part.width * scale;
    const ph = part.height * scale;
    const destX = -fullW / 2 + part.rx * fullW;
    const destY = -targetH + part.ry * targetH;
    const px = destX + pw * pivotBiasX;
    const py = destY + ph * 0.14;

    ctx.save();
    ctx.translate(px, py - liftY);
    ctx.rotate(angle);
    ctx.drawImage(part.canvas, -pw * pivotBiasX, -ph * 0.14, pw, ph);
    if (hitFlash) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.65;
      ctx.drawImage(part.canvas, -pw * pivotBiasX, -ph * 0.14, pw, ph);
    }
    ctx.restore();
  };

  // Back leg, front leg, then upper torso
  drawPart(legR, -stride + airAmt * 0.24, liftR, 0.45);
  drawPart(legL, stride - airAmt * 0.3, liftL, 0.55);

  const uw = upper.width * scale;
  const uh = upper.height * scale;
  ctx.save();
  ctx.translate(0, -torsoBob);
  ctx.rotate(Math.sin(walkPhase) * 0.03 * moveAmt);
  ctx.drawImage(upper.canvas, -uw / 2, -targetH, uw, uh);
  if (hitFlash) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.65;
    ctx.drawImage(upper.canvas, -uw / 2, -targetH, uw, uh);
  }
  ctx.restore();
}

export function drawCharacterNickname(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  name: string,
  color: string
): void {
  ctx.save();
  ctx.font = '700 10.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = 'rgba(10, 12, 22, 0.88)';
  ctx.strokeText(name, cx, topY);
  ctx.fillStyle = color;
  ctx.fillText(name, cx, topY);
  ctx.restore();
}

export function drawSkyAndParallax(
  ctx: CanvasRenderingContext2D,
  level: LevelConfig,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  time: number
): void {
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  // Pixel-stepped fairytale sky gradient bands
  const grad = ctx.createLinearGradient(0, camY, 0, GROUND_Y + 20);
  grad.addColorStop(0, level.skyTop);
  grad.addColorStop(0.55, level.skyMid);
  grad.addColorStop(1, level.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, camY, viewW, viewH + 20);

  // Subtle horizontal pixel dithering bands near horizon
  ctx.fillStyle = 'rgba(255, 244, 214, 0.04)';
  for (let band = 0; band < 4; band++) {
    const by = GROUND_Y - 120 + band * 26;
    ctx.fillRect(0, by, viewW, 6);
  }

  // Crisp pixel-art twinkling stars
  ctx.fillStyle = '#FFF4D6';
  for (let i = 0; i < 42; i++) {
    const sx = Math.round(((i * 211 - camX * 0.07) % (viewW + 100) + (viewW + 100)) % (viewW + 100) - 30);
    const sy = Math.round(Math.min(GROUND_Y - 130, camY + 22 + ((i * 89) % 220)));
    ctx.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(time * 1.4 + i * 0.9));
    if (i % 5 === 0) {
      ctx.fillRect(sx - 2, sy, 6, 2);
      ctx.fillRect(sx, sy - 2, 2, 6);
    } else {
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
  ctx.globalAlpha = 1;

  // Pixel-art fairytale moon with stepped crescent shading
  const moonX = Math.round(viewW * 0.78 - ((camX * 0.03) % 160));
  const moonY = Math.round(Math.max(camY + 72, 94));
  stampGlow(ctx, spriteBank.glows.gold, moonX, moonY, 94, 0.5);
  ctx.fillStyle = '#FEF3C7';
  const moonRows = [
    [-12, -24, 24], [-18, -20, 36], [-22, -16, 44], [-24, -10, 48],
    [-26, -4, 52], [-26, 2, 52], [-24, 8, 48], [-22, 14, 44],
    [-18, 18, 36], [-12, 22, 24],
  ];
  for (const [ox, oy, rw] of moonRows) {
    ctx.fillRect(moonX + ox, moonY + oy, rw, 6);
  }
  ctx.fillStyle = 'rgba(217, 178, 108, 0.38)';
  ctx.fillRect(moonX - 10, moonY - 10, 8, 6);
  ctx.fillRect(moonX + 6, moonY + 4, 10, 8);
  ctx.fillRect(moonX - 14, moonY + 8, 6, 6);

  // Level 4 Aurora pixel ribbon
  if (level.id === 4) {
    ctx.save();
    ctx.globalAlpha = 0.24;
    for (let b = 0; b < 2; b++) {
      ctx.fillStyle = b === 0 ? '#38BDF8' : '#34D399';
      for (let x = 0; x < viewW; x += 12) {
        const y = Math.round(86 + b * 26 + Math.sin(x * 0.012 + time * 0.9 + b) * 20);
        ctx.fillRect(x, y, 12, 16);
      }
    }
    ctx.restore();
  }

  // Distant pixel mountains & medieval castles (Parallax 0.18)
  const mSpan = 360;
  const startM = Math.floor((camX * 0.18) / mSpan) - 1;
  const endM = startM + Math.ceil(viewW / mSpan) + 3;
  for (let i = startM; i < endM; i++) {
    const mx = Math.round(i * mSpan - camX * 0.18);
    // Stepped pixel mountain silhouette
    const peakH = 195 + (Math.abs(i) % 2) * 36;
    ctx.fillStyle = 'rgba(18, 15, 34, 0.62)';
    for (let step = 0; step < 12; step++) {
      const sy = GROUND_Y - step * 16;
      if (sy < peakH) break;
      const inset = step * 10;
      ctx.fillRect(mx + inset, sy - 16, mSpan - inset * 1.4, 16);
    }

    // Medieval Castle Keep & Battlements on alternating peaks
    if (Math.abs(i) % 2 === 1) {
      const tx = mx + 228;
      const ty = 212;
      ctx.fillStyle = 'rgba(20, 16, 36, 0.9)';
      // Main keep + side turret
      ctx.fillRect(tx, ty, 44, GROUND_Y - ty);
      ctx.fillRect(tx + 44, ty + 28, 36, GROUND_Y - ty - 28);
      // Crenellations (battlements)
      for (let c = 0; c < 4; c++) {
        ctx.fillRect(tx + c * 12, ty - 8, 7, 8);
      }
      // Pointed medieval spire roof
      ctx.fillStyle = level.id === 5 ? '#4C0519' : '#2E234E';
      ctx.fillRect(tx + 44, ty + 20, 36, 8);
      ctx.fillRect(tx + 50, ty + 10, 24, 10);
      ctx.fillRect(tx + 56, ty, 12, 10);
      ctx.fillRect(tx + 60, ty - 12, 4, 12);
      // Pennant flag waving
      const wave = Math.round(Math.sin(time * 4 + i) * 3);
      ctx.fillStyle = level.accentColor;
      ctx.fillRect(tx + 64, ty - 12 + wave * 0.3, 12, 5);
      // Glowing pixel windows
      ctx.fillStyle = '#FBBF24';
      ctx.fillRect(tx + 12, ty + 18, 6, 12);
      ctx.fillRect(tx + 26, ty + 18, 6, 12);
      ctx.fillRect(tx + 58, ty + 46, 6, 12);
    }
  }

  // Midground pixel-art medieval props (Parallax 0.42)
  const midSpan = 220;
  const startMid = Math.floor((camX * 0.42) / midSpan) - 1;
  const endMid = startMid + Math.ceil(viewW / midSpan) + 3;
  for (let i = startMid; i < endMid; i++) {
    const bx = Math.round(i * midSpan - camX * 0.42);
    if (level.id === 1 || level.id === 3) {
      // Pixel-art medieval pine/willow tree
      ctx.fillStyle = level.id === 1 ? '#3B2314' : '#281B36';
      ctx.fillRect(bx + 68, GROUND_Y - 118, 16, 118);
      ctx.fillStyle = level.id === 1 ? '#573620' : '#3A294E';
      ctx.fillRect(bx + 72, GROUND_Y - 110, 4, 102);

      const leafDark = level.id === 1 ? '#184730' : '#312054';
      const leafMid = level.id === 1 ? '#256B45' : '#4C2E7A';
      // Tiered pixel foliage blocks
      ctx.fillStyle = leafDark;
      ctx.fillRect(bx + 26, GROUND_Y - 102, 100, 26);
      ctx.fillRect(bx + 36, GROUND_Y - 134, 80, 32);
      ctx.fillRect(bx + 48, GROUND_Y - 166, 56, 32);
      ctx.fillRect(bx + 60, GROUND_Y - 194, 32, 28);
      ctx.fillStyle = leafMid;
      ctx.fillRect(bx + 32, GROUND_Y - 102, 66, 10);
      ctx.fillRect(bx + 42, GROUND_Y - 134, 54, 10);
      ctx.fillRect(bx + 54, GROUND_Y - 166, 36, 10);

      // Hanging pixel lantern post on alternate spans
      if (Math.abs(i) % 2 === 0) {
        const px = bx + 158;
        ctx.fillStyle = '#332924';
        ctx.fillRect(px, GROUND_Y - 82, 6, 82);
        ctx.fillRect(px, GROUND_Y - 82, 18, 5);
        const lx = px + 14;
        const ly = GROUND_Y - 68;
        stampGlow(ctx, spriteBank.glows.gold, lx, ly, 24, 0.72);
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(lx - 4, ly - 5, 8, 10);
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(lx - 5, ly - 7, 10, 2);
        ctx.fillRect(lx - 5, ly + 5, 10, 2);
      }
    } else if (level.id === 2) {
      // Dwarf Crystal Forge columns & anvil furnace glow
      ctx.fillStyle = '#3B1F36';
      ctx.fillRect(bx + 26, GROUND_Y - 150, 28, 150);
      ctx.fillStyle = '#7E22CE';
      ctx.fillRect(bx + 66, GROUND_Y - 96, 18, 96);
      ctx.fillRect(bx + 70, GROUND_Y - 116, 10, 20);
      ctx.fillStyle = '#C084FC';
      ctx.fillRect(bx + 70, GROUND_Y - 108, 4, 70);
      // Forge hearth brazier
      ctx.fillStyle = '#292524';
      ctx.fillRect(bx + 122, GROUND_Y - 36, 36, 36);
      stampGlow(ctx, spriteBank.glows.rose, bx + 140, GROUND_Y - 40, 28, 0.55);
      ctx.fillStyle = '#FB923C';
      ctx.fillRect(bx + 128, GROUND_Y - 42, 24, 8);
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(bx + 134, GROUND_Y - 48, 12, 6);
    } else if (level.id === 4) {
      // Gothic Pixel Cathedral Arches & Rose Window mosaic
      ctx.fillStyle = 'rgba(26, 36, 68, 0.88)';
      ctx.fillRect(bx + 28, GROUND_Y - 176, 20, 176);
      ctx.fillRect(bx + 128, GROUND_Y - 176, 20, 176);
      ctx.fillRect(bx + 36, GROUND_Y - 192, 104, 18);
      ctx.fillRect(bx + 54, GROUND_Y - 208, 68, 16);
      // Stained glass pixel mosaic
      const winX = bx + 72;
      const winY = GROUND_Y - 154;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.fillRect(winX, winY, 32, 32);
      ctx.fillStyle = 'rgba(192, 132, 252, 0.55)';
      ctx.fillRect(winX + 8, winY + 8, 16, 16);
    } else {
      // Obsidian Dragon Citadel Spires & Brazier Flames
      ctx.fillStyle = 'rgba(32, 10, 24, 0.92)';
      ctx.fillRect(bx + 34, GROUND_Y - 172, 34, 172);
      ctx.fillRect(bx + 40, GROUND_Y - 198, 22, 26);
      ctx.fillRect(bx + 47, GROUND_Y - 218, 8, 20);
      // Brazier flame on pillar
      const fH = 10 + Math.round(Math.sin(time * 8 + i) * 4);
      stampGlow(ctx, spriteBank.glows.rose, bx + 51, GROUND_Y - 224, 24, 0.65);
      ctx.fillStyle = '#FB7185';
      ctx.fillRect(bx + 45, GROUND_Y - 218 - fH, 12, fH);
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(bx + 48, GROUND_Y - 218 - Math.max(4, fH - 4), 6, Math.max(4, fH - 4));
    }
  }
  ctx.imageSmoothingEnabled = prevSmooth;
}

export function drawPlatform(
  ctx: CanvasRenderingContext2D,
  p: Platform,
  level: LevelConfig,
  camX: number,
  viewW: number,
  time: number
): void {
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  if (p.kind === 'ground') {
    const startX = Math.max(p.x, Math.floor((camX - 40) / 64) * 64);
    const endX = Math.min(p.x + p.w, camX + viewW + 40);
    ctx.fillStyle = level.groundColor;
    ctx.fillRect(startX, p.y, endX - startX, p.h);

    // Pixel stone/brick masonry strata underneath turf
    for (let gx = startX; gx < endX; gx += 32) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.fillRect(gx + 2, p.y + 18, 26, 12);
      ctx.fillRect(gx + 16, p.y + 34, 26, 12);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fillRect(gx, p.y + 30, 32, 2);
      ctx.fillRect(gx, p.y + 48, 32, 2);
    }

    // Pixel-art medieval turf/stone cap
    ctx.fillStyle = level.groundTopColor;
    ctx.fillRect(startX, p.y, endX - startX, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(startX, p.y, endX - startX, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(startX, p.y + 14, endX - startX, 3);

    // Pixel grass tufts / pebbles along surface
    for (let gx = startX + 12; gx < endX; gx += 48) {
      ctx.fillStyle = level.groundTopColor;
      ctx.fillRect(gx, p.y - 4, 4, 4);
      ctx.fillRect(gx + 6, p.y - 6, 4, 6);
      ctx.fillRect(gx + 12, p.y - 3, 4, 3);
    }
    ctx.imageSmoothingEnabled = prevSmooth;
    return;
  }

  ctx.save();
  if (p.kind === 'wood' || p.kind === 'bridge') {
    // Pixel timber platform with planks & iron rivets
    ctx.fillStyle = '#5C3A21';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#8B5A2B';
    ctx.fillRect(p.x, p.y, p.w, 6);
    ctx.fillStyle = '#A47148';
    ctx.fillRect(p.x + 2, p.y + 1, p.w - 4, 2);
    ctx.strokeStyle = '#2B170A';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x, p.y, p.w, p.h);
    // Plank dividers & iron corner bolts
    ctx.fillStyle = '#3B2313';
    for (let px = p.x + 28; px < p.x + p.w - 8; px += 28) {
      ctx.fillRect(px, p.y + 2, 2, p.h - 4);
    }
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(p.x + 4, p.y + 8, 4, 4);
    ctx.fillRect(p.x + p.w - 8, p.y + 8, 4, 4);
    if (p.kind === 'bridge') {
      ctx.fillStyle = '#3B2313';
      ctx.fillRect(p.x + 10, p.y + p.h, 8, 8);
      ctx.fillRect(p.x + p.w - 18, p.y + p.h, 8, 8);
    }
  } else if (p.kind === 'crystal') {
    // Faceted pixel crystal platform
    ctx.fillStyle = '#5B21B6';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#A78BFA';
    ctx.fillRect(p.x, p.y, p.w, 6);
    ctx.fillStyle = '#DDD6FE';
    ctx.fillRect(p.x + 4, p.y + 2, p.w - 8, 2);
    ctx.fillStyle = '#7C3AED';
    for (let cx = p.x + 14; cx < p.x + p.w - 14; cx += 26) {
      ctx.fillRect(cx, p.y + 8, 10, 6);
    }
    ctx.strokeStyle = '#2E1065';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x, p.y, p.w, p.h);
  } else {
    // Chiseled medieval stone brick platform
    ctx.fillStyle = '#334155';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#64748B';
    ctx.fillRect(p.x, p.y, p.w, 5);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(p.x + 2, p.y + 1, p.w - 4, 2);
    ctx.fillStyle = '#1E293B';
    for (let sx = p.x + 24; sx < p.x + p.w - 6; sx += 24) {
      ctx.fillRect(sx, p.y + 5, 2, p.h - 6);
    }
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x, p.y, p.w, p.h);
  }

  if (p.bounce) {
    const pulse = 0.7 + 0.3 * Math.sin(time * 5);
    const midX = Math.round(p.x + p.w / 2);
    ctx.fillStyle = `rgba(251, 191, 36, ${pulse})`;
    ctx.fillRect(midX - 20, p.y - 6, 40, 6);
    ctx.fillStyle = '#FEF08A';
    const lift = Math.round(Math.sin(time * 6) * 3);
    ctx.fillRect(midX - 6, p.y - 12 - lift, 12, 4);
    ctx.fillRect(midX - 3, p.y - 16 - lift, 6, 4);
  }
  ctx.restore();
  ctx.imageSmoothingEnabled = prevSmooth;
}

export function drawProp(ctx: CanvasRenderingContext2D, prop: InteractiveProp, time: number): void {
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  if (prop.kind === 'checkpoint') {
    // Pixel medieval wrought-iron Advent lantern post
    ctx.fillStyle = '#334155';
    ctx.fillRect(prop.x - 8, prop.y - 8, 16, 8);
    ctx.fillRect(prop.x - 3, prop.y - 80, 6, 72);
    ctx.fillRect(prop.x - 3, prop.y - 80, 26, 5);
    ctx.fillStyle = '#64748B';
    ctx.fillRect(prop.x - 1, prop.y - 78, 2, 68);
    const lx = prop.x + 19;
    const ly = prop.y - 63;
    if (prop.activated) {
      stampGlow(ctx, spriteBank.glows.gold, lx, ly, 42, 0.95);
    }
    ctx.fillStyle = prop.activated ? '#FDE047' : '#475569';
    ctx.fillRect(lx - 7, ly - 9, 14, 18);
    ctx.fillStyle = prop.activated ? '#FFFFFF' : '#64748B';
    ctx.fillRect(lx - 3, ly - 5, 6, 10);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    ctx.strokeRect(lx - 7, ly - 9, 14, 18);
  } else if (prop.kind === 'heal_shrine') {
    const pulse = 0.65 + 0.35 * Math.sin(time * 3.5);
    ctx.fillStyle = '#334155';
    ctx.fillRect(prop.x - 22, prop.y - 12, 44, 12);
    ctx.fillStyle = '#475569';
    ctx.fillRect(prop.x - 16, prop.y - 20, 32, 8);
    if (!prop.activated) {
      stampGlow(ctx, spriteBank.glows.emerald, prop.x, prop.y - 40, 34, pulse);
      const bob = Math.round(Math.sin(time * 4) * 3);
      ctx.fillStyle = '#10B981';
      ctx.fillRect(prop.x - 8, prop.y - 48 + bob, 16, 16);
      ctx.fillStyle = '#6EE7B7';
      ctx.fillRect(prop.x - 4, prop.y - 54 + bob, 8, 28);
      ctx.fillRect(prop.x - 12, prop.y - 44 + bob, 24, 8);
    }
  } else if (prop.kind === 'crystal_cache' && !prop.activated) {
    const bob = Math.round(Math.sin(time * 4 + prop.x) * 4);
    stampGlow(ctx, spriteBank.glows.gold, prop.x, prop.y + bob, 22, 0.6);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(prop.x - 8, prop.y - 8 + bob, 16, 16);
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(prop.x - 4, prop.y - 12 + bob, 8, 24);
    ctx.fillRect(prop.x - 12, prop.y - 4 + bob, 24, 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(prop.x - 2, prop.y - 2 + bob, 4, 4);
  }
  ctx.restore();
  ctx.imageSmoothingEnabled = prevSmooth;
}

export function drawPortal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  accentColor: string,
  time: number,
  enteringProgress = 0
): void {
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.save();

  const cx = Math.round(x);
  const footY = Math.round(y);
  const pulse = 0.78 + 0.22 * Math.sin(time * 4.5);

  // Warm violet + gold portal aura
  stampGlow(ctx, spriteBank.glows.purple, cx, footY - 64, 96 + enteringProgress * 35, 0.72 * pulse);
  stampGlow(ctx, spriteBank.glows.gold, cx, footY - 64, 58 + enteringProgress * 22, 0.62 * pulse);

  // Carved pixel stone dais
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(cx - 48, footY - 12, 96, 12);
  ctx.fillStyle = '#475569';
  ctx.fillRect(cx - 40, footY - 18, 80, 6);

  // Twin carved medieval stone rune pillars & arch keystone
  ctx.fillStyle = '#334155';
  ctx.fillRect(cx - 38, footY - 108, 16, 90);
  ctx.fillRect(cx + 22, footY - 108, 16, 90);
  ctx.fillRect(cx - 32, footY - 124, 64, 18);
  ctx.fillRect(cx - 20, footY - 134, 40, 12);

  // Pixel highlights & glowing Advent runes along pillars
  ctx.fillStyle = '#64748B';
  ctx.fillRect(cx - 36, footY - 106, 4, 86);
  ctx.fillRect(cx + 24, footY - 106, 4, 86);
  ctx.fillStyle = accentColor;
  for (let ry = 0; ry < 4; ry++) {
    const rAlpha = 0.45 + 0.55 * Math.abs(Math.sin(time * 3.5 + ry));
    ctx.globalAlpha = rAlpha;
    ctx.fillRect(cx - 32, footY - 96 + ry * 18, 6, 8);
    ctx.fillRect(cx + 26, footY - 96 + ry * 18, 6, 8);
  }
  ctx.globalAlpha = 1;

  // Keystone Advent Star
  ctx.fillStyle = '#FDE047';
  ctx.fillRect(cx - 6, footY - 128, 12, 4);
  ctx.fillRect(cx - 2, footY - 132, 4, 12);

  // Swirling arcane pixel vortex inside archway
  const vx = cx;
  const vy = footY - 62;
  ctx.fillStyle = '#4C1D95';
  ctx.fillRect(vx - 22, footY - 106, 44, 88);
  ctx.fillStyle = '#7E22CE';
  ctx.fillRect(vx - 18, footY - 98, 36, 74);

  for (let r = 0; r < 6; r++) {
    const ang = time * 4.2 + r * (Math.PI / 3);
    const ox = Math.round(Math.cos(ang) * 12);
    const oy = Math.round(Math.sin(ang) * 26);
    ctx.fillStyle = r % 2 === 0 ? '#E879F9' : '#FDE047';
    ctx.fillRect(vx + ox - 3, vy + oy - 3, 6, 6);
  }

  ctx.fillStyle = '#F3E8FF';
  const coreW = 12 + Math.round(Math.sin(time * 6) * 3);
  const coreH = 38 + Math.round(Math.cos(time * 5) * 5);
  ctx.fillRect(vx - Math.round(coreW / 2), vy - Math.round(coreH / 2), coreW, coreH);

  // Floating directional hint above portal
  const hintY = footY - 150 + Math.round(Math.sin(time * 3.2) * 3);
  ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(10, 12, 22, 0.88)';
  ctx.strokeText('Portal del Alba', cx, hintY);
  ctx.fillStyle = '#FDE68A';
  ctx.fillText('Portal del Alba', cx, hintY);

  ctx.restore();
  ctx.imageSmoothingEnabled = prevSmooth;
}

export function drawLesly(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  facing: number,
  vx: number,
  vy: number,
  crouching: boolean,
  castTimer: number,
  hurtTimer: number,
  landingSquash: number,
  walkPhase: number,
  specialFlash: number,
  showNick: boolean,
  time: number
): void {
  const footX = x + w / 2;
  const footY = y + h;

  if (showNick) {
    drawCharacterNickname(ctx, footX, crouching ? y - 22 : y - 34, 'Lesly', '#FDE68A');
  }

  if (hurtTimer > 0 && Math.floor(hurtTimer * 18) % 2 === 0) return;

  ctx.save();

  if (specialFlash > 0) {
    stampGlow(ctx, spriteBank.glows.gold, footX, footY - 40, 68, 0.72);
    stampGlow(ctx, spriteBank.glows.purple, footX, footY - 40, 56, 0.7);
  }
  stampGlow(ctx, spriteBank.glows.purple, footX, footY - (crouching ? 24 : 38), 44, 0.28);
  ctx.fillStyle = 'rgba(216, 180, 254, 0.28)';
  ctx.beginPath();
  ctx.ellipse(footX, footY, crouching ? 27 : 23, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const speed = Math.abs(vx);
  const isAir = Math.abs(vy) > 16;
  const landY = -landingSquash * 0.1;
  const landX = landingSquash * 0.08;

  ctx.translate(Math.round(footX), Math.round(footY));
  ctx.scale(Math.max(0.88, 1 + landX), Math.max(0.82, 1 + landY));

  const sheets = spriteBank.leslySheets;
  let drawnSheet = false;
  if (castTimer > 0 && sheets.cast.ready) {
    const prog = Math.min(0.999, Math.max(0, 1 - castTimer / 0.36));
    const frameIdx = Math.floor(prog * sheets.cast.frames.length);
    stampGlow(ctx, spriteBank.glows.purple, facing * 26, -42, 36, 0.65);
    drawnSheet = drawSheetFrame(ctx, sheets.cast, frameIdx, 84, facing);
  } else if (crouching && sheets.crouch.ready) {
    const frameIdx =
      speed > 24 ? Math.floor(walkPhase * 0.72) % sheets.crouch.frames.length : Math.floor(time * 4.2) % sheets.crouch.frames.length;
    drawnSheet = drawSheetFrame(ctx, sheets.crouch, frameIdx, 62, facing);
  } else if (isAir && sheets.jump.ready) {
    const frameIdx = vy < -280 ? 1 : vy < -80 ? 2 : vy <= 100 ? 3 : vy <= 310 ? 4 : 5;
    drawnSheet = drawSheetFrame(ctx, sheets.jump, frameIdx, 84, facing);
  } else if (speed > 14 && sheets.walk.ready) {
    const frameIdx = Math.floor(walkPhase * 0.68) % sheets.walk.frames.length;
    drawnSheet = drawSheetFrame(ctx, sheets.walk, frameIdx, 84, facing);
  } else if (sheets.idle.ready) {
    const frameIdx = Math.floor(time * 4.8) % sheets.idle.frames.length;
    drawnSheet = drawSheetFrame(ctx, sheets.idle, frameIdx, 84, facing);
  }

  // Fallback while sheets are still decoding on initial load
  if (!drawnSheet) {
    ctx.scale(facing, 1);
    if (spriteBank.lesly.ready) {
      drawSpriteCenteredBottom(ctx, spriteBank.lesly, crouching ? 62 : 84, false);
    }
  }

  ctx.restore();
}

function drawGabrielShieldProp(
  ctx: CanvasRenderingContext2D,
  raise: number,
  recoil: number,
  flash: number,
  time: number
): void {
  // Drawn in Gabriel's forward facing space (+X is forward)
  const liftY = -28 - raise * 18;
  const reachX = 11 + raise * 13 - recoil * 6;
  const tilt = (1 - raise) * 0.45 - recoil * 0.18;

  // Extended shield arm (blue jacket sleeve)
  ctx.save();
  ctx.strokeStyle = '#334E88';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -54);
  ctx.quadraticCurveTo(reachX * 0.5, -46, reachX, liftY);
  ctx.stroke();

  // Shield body
  ctx.translate(reachX, liftY);
  ctx.rotate(tilt);

  if (raise > 0.5) {
    stampGlow(ctx, flash > 0 ? spriteBank.glows.gold : spriteBank.glows.cyan, 4, 0, 28, 0.45 + raise * 0.25);
  }

  // Kite shield silhouette
  ctx.fillStyle = flash > 0 ? '#FEF08A' : '#1E3A8A';
  ctx.strokeStyle = flash > 0 ? '#FFFFFF' : '#CBD5E1';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-7, -17);
  ctx.lineTo(9, -15);
  ctx.lineTo(10, 4);
  ctx.lineTo(1, 19);
  ctx.lineTo(-7, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden trim & Advent star crest
  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-4, -13);
  ctx.lineTo(6, -11.5);
  ctx.lineTo(7, 3);
  ctx.lineTo(1, 14);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.stroke();

  // Advent Star center emblem
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.moveTo(2, -6);
  ctx.lineTo(4, -1);
  ctx.lineTo(7, 0);
  ctx.lineTo(4, 1);
  ctx.lineTo(2, 6);
  ctx.lineTo(0, 1);
  ctx.lineTo(-2, 0);
  ctx.lineTo(0, -1);
  ctx.closePath();
  ctx.fill();

  // Projected Escudo del Alba energy barrier arc radiating from shield front
  if (raise > 0.35) {
    const barrierAlpha = flash > 0 ? 0.95 : (0.35 + 0.16 * Math.sin(time * 7)) * raise;
    ctx.strokeStyle = flash > 0 ? `rgba(254, 240, 138, ${barrierAlpha})` : `rgba(125, 211, 252, ${barrierAlpha})`;
    ctx.lineWidth = flash > 0 ? 4.5 : 2.8;
    ctx.beginPath();
    ctx.arc(-4, 0, 34, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    ctx.strokeStyle = `rgba(253, 224, 71, ${barrierAlpha * 0.7})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-4, 0, 39, -Math.PI * 0.34, Math.PI * 0.34);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawGabriel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  facing: number,
  vx: number,
  vy: number,
  hp: number,
  maxHp: number,
  downed: boolean,
  downedTime: number,
  reviveProgress: number,
  hurtTimer: number,
  slashTimer: number,
  specialTimer: number,
  healProgress: number,
  isHealing: boolean,
  shieldActive: boolean,
  shieldRaise: number,
  shieldRecoil: number,
  shieldFlash: number,
  bastionTimer: number,
  landingSquash: number,
  walkPhase: number,
  showNick: boolean,
  time: number
): void {
  const footX = x + w / 2;
  const footY = y + h;

  if (downed) {
    ctx.save();
    const downedSheet = spriteBank.gabrielSheets.downed;
    let frameIdx = 4;
    if (downedSheet.ready && downedSheet.frames.length >= 5) {
      if (reviveProgress > 0.08) {
        // Rise back up from knocked-out to kneeling as Lesly revives him
        frameIdx = reviveProgress < 0.35 ? 3 : reviveProgress < 0.7 ? 2 : 1;
      } else {
        // Smooth 5-frame collapse sequence over ~0.62s
        frameIdx = Math.min(4, Math.floor((downedTime / 0.62) * 5));
      }
    }

    // Pulsing golden-sky revive ring on the ground
    const pulse = 0.55 + 0.35 * Math.sin(time * 5);
    ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(footX, footY - 3, frameIdx >= 3 ? 46 : 36, 12, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(15, 23, 42, 0.48)';
    ctx.beginPath();
    ctx.ellipse(footX, footY - 2, frameIdx >= 3 ? 38 : 26, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    if (reviveProgress > 0) {
      stampGlow(ctx, spriteBank.glows.gold, footX, footY - 24, 48, 0.35 + reviveProgress * 0.42);
    }

    if (downedSheet.ready && downedSheet.frames.length >= 5) {
      const frame = downedSheet.frames[frameIdx];
      // Uniform scale anchored to frame 0 (staggering height) so lying-flat frames stay true-to-scale
      const refH = downedSheet.frames[0]?.height || frame.height;
      const scale = 88 / Math.max(1, refH);
      const drawW = Math.round(frame.width * scale);
      const drawH = Math.round(frame.height * scale);
      const flipX = facing * downedSheet.nativeFacing;

      const prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.save();
      ctx.translate(Math.round(footX), Math.round(footY));
      ctx.scale(flipX, 1);
      ctx.drawImage(frame.canvas, Math.round(-drawW * frame.anchorRatioX), -drawH, drawW, drawH);
      ctx.restore();
      ctx.imageSmoothingEnabled = prevSmooth;
    } else {
      // Fallback while sprite sheet loads
      ctx.translate(Math.round(footX), Math.round(footY - 6));
      ctx.rotate(facing * 1.18);
      ctx.globalAlpha = 0.72;
      const gSheets = spriteBank.gabrielSheets;
      let drawn = false;
      if (gSheets.defend.ready) {
        drawn = drawSheetFrame(ctx, gSheets.defend, 0, 82, facing);
      }
      if (!drawn && spriteBank.gabrielRig.full.ready) {
        ctx.scale(-facing, 1);
        drawBipedRig(ctx, spriteBank.gabrielRig, 82, 0, 0, 0, 0.44, 0, false);
      }
    }
    ctx.restore();

    // Revive progress ring & prompt above downed Gabriel
    const ringY = frameIdx >= 3 ? footY - 54 : footY - 68;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(footX, ringY, 15, 0, Math.PI * 2);
    ctx.stroke();

    if (reviveProgress > 0) {
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(footX, ringY, 15, -Math.PI / 2, -Math.PI / 2 + reviveProgress * Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = '#FDE047';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('+', footX, ringY + 5);

    drawCharacterNickname(
      ctx,
      footX,
      ringY - 24,
      reviveProgress > 0 ? 'Reviviendo...' : 'Gabriel CAÍDO · ¡Acércate!',
      '#FDA4AF'
    );
    ctx.restore();
    return;
  }

  if (hurtTimer > 0 && Math.floor(hurtTimer * 18) % 2 === 0) {
    if (showNick) {
      drawCharacterNickname(ctx, footX, y - 34, 'Gabriel', '#93C5FD');
    }
    return;
  }

  ctx.save();

  if (specialTimer > 0) {
    stampGlow(ctx, spriteBank.glows.gold, footX, footY - 42, 74, 0.8);
  }

  stampGlow(
    ctx,
    isHealing ? spriteBank.glows.emerald : spriteBank.glows.cyan,
    footX,
    footY - 40,
    44,
    shieldActive ? 0.45 : 0.3
  );

  ctx.fillStyle = isHealing ? 'rgba(52, 211, 153, 0.34)' : 'rgba(96, 165, 250, 0.28)';
  ctx.beginPath();
  ctx.ellipse(footX, footY, 24, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const speed = Math.abs(vx);
  const moveAmt = Math.min(1, speed / 180);
  const isAir = Math.abs(vy) > 18;
  const landY = -landingSquash * 0.1;
  const landX = landingSquash * 0.08;

  ctx.translate(Math.round(footX - shieldRecoil * facing * 4), Math.round(footY));
  ctx.scale(Math.max(0.88, 1 + landX), Math.max(0.82, 1 + landY));

  const gSheets = spriteBank.gabrielSheets;
  let drawnSheet = false;
  if ((slashTimer > 0 || specialTimer > 0) && gSheets.attack.ready) {
    const dur = specialTimer > 0 ? 0.48 : 0.36;
    const rem = specialTimer > 0 ? specialTimer : slashTimer;
    const prog = Math.min(0.999, Math.max(0, 1 - rem / dur));
    const frameIdx = Math.floor(prog * gSheets.attack.frames.length);
    drawnSheet = drawSheetFrame(ctx, gSheets.attack, frameIdx, 92, facing);
  } else if ((shieldActive || shieldRaise > 0.25) && gSheets.defend.ready) {
    // Frames 0..3 = shield guard stance, Frames 4..5 = impact sparks when blocking projectiles!
    const frameIdx =
      shieldFlash > 0 ? 4 + (Math.floor(time * 24) % 2) : Math.floor(time * 5) % 4;
    drawnSheet = drawSheetFrame(ctx, gSheets.defend, frameIdx, 90, facing);
  } else if (isAir && gSheets.jump.ready) {
    const frameIdx = vy < -280 ? 1 : vy < -70 ? 2 : vy <= 110 ? 3 : vy <= 310 ? 4 : 5;
    drawnSheet = drawSheetFrame(ctx, gSheets.jump, frameIdx, 92, facing);
  } else if (speed > 145 && gSheets.run.ready) {
    const frameIdx = Math.floor(walkPhase * 0.85) % gSheets.run.frames.length;
    drawnSheet = drawSheetFrame(ctx, gSheets.run, frameIdx, 88, facing);
  } else if (speed > 14 && gSheets.walk.ready) {
    const frameIdx = Math.floor(walkPhase * 0.68) % gSheets.walk.frames.length;
    drawnSheet = drawSheetFrame(ctx, gSheets.walk, frameIdx, 92, facing);
  } else if (gSheets.walk.ready) {
    drawnSheet = drawSheetFrame(ctx, gSheets.walk, 0, 92, facing);
  }

  // Fallback to articulated rig if sprite sheets are still loading
  if (!drawnSheet) {
    ctx.scale(-facing, 1);
    if (spriteBank.gabrielRig.full.ready) {
      drawBipedRig(ctx, spriteBank.gabrielRig, 92, walkPhase, moveAmt, isAir ? 1 : 0, 0.44, 3.2, false);
    }
    if (shieldRaise > 0.02) {
      ctx.scale(-1, 1);
      drawGabrielShieldProp(ctx, shieldRaise, shieldRecoil, shieldFlash, time);
    }
  }

  ctx.restore();

  // Protective energy dome around Gabriel & Lesly when shield is fully raised
  if (shieldActive && shieldRaise > 0.4) {
    ctx.save();
    const shieldAlpha = shieldFlash > 0 ? 0.92 : 0.34 + 0.14 * Math.sin(time * 7);
    ctx.strokeStyle = shieldFlash > 0 ? `rgba(254, 240, 138, ${shieldAlpha})` : `rgba(125, 211, 252, ${shieldAlpha})`;
    ctx.lineWidth = shieldFlash > 0 ? 4 : 2.2;
    ctx.beginPath();
    ctx.arc(footX, footY - 40, 56, -Math.PI * 0.85, -Math.PI * 0.15);
    ctx.stroke();
    ctx.restore();
  }

  // Égida del Alba: golden bastion dome when Gabriel's 2nd special is active
  if (bastionTimer > 0) {
    ctx.save();
    const bPulse = 0.48 + 0.28 * Math.sin(time * 10);
    stampGlow(ctx, spriteBank.glows.gold, footX, footY - 42, 62, bPulse * 0.75);
    ctx.strokeStyle = `rgba(253, 224, 71, ${bPulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(footX, footY - 42, 34, 48, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Healing progress halo above Gabriel
  if (isHealing && healProgress > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(footX, y - 22, 11, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(footX, y - 22, 11, -Math.PI / 2, -Math.PI / 2 + healProgress * Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#A7F3D0';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('+', footX, y - 18);
    ctx.restore();
  }

  if (showNick) {
    const labelY = isHealing ? y - 42 : y - 34;
    drawCharacterNickname(ctx, footX, labelY, 'Gabriel', '#93C5FD');
    if (hp < maxHp) {
      const barW = 36;
      const pct = Math.max(0, Math.min(1, hp / maxHp));
      ctx.fillStyle = 'rgba(10, 12, 22, 0.78)';
      ctx.fillRect(footX - barW / 2, labelY + 4, barW, 4);
      ctx.fillStyle = pct > 0.45 ? '#38BDF8' : pct > 0.25 ? '#FBBF24' : '#FB7185';
      ctx.fillRect(footX - barW / 2 + 1, labelY + 5, (barW - 2) * pct, 2);
    }
  }
}

export function drawCarbon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  facing: number,
  vx: number,
  scratchTimer: number,
  walkPhase: number,
  showNick: boolean,
  speechBubble: string | null,
  isRescuing: boolean,
  time: number
): void {
  const cx = x + w / 2;
  const footY = y + h;

  if (isRescuing) {
    stampGlow(ctx, spriteBank.glows.gold, cx, footY - 14, 34, 0.48 + 0.2 * Math.sin(time * 8));
  }

  if (showNick) {
    drawCharacterNickname(ctx, cx, y - 18, 'Carbón', '#FDA4AF');
  }

  ctx.save();
  const moveAmt = Math.min(1, Math.abs(vx) / 140);
  const bob = moveAmt > 0.1 ? Math.abs(Math.sin(walkPhase)) * 3.8 * moveAmt : Math.sin(time * 3.6) * 0.9;

  ctx.translate(cx, footY - bob);
  ctx.scale(facing * (1 + moveAmt * 0.05), 1 + (moveAmt > 0.1 ? Math.sin(walkPhase * 2) * 0.04 : Math.sin(time * 3.6) * 0.025));

  // Expressive curving tail
  const tailWave = Math.sin(time * (moveAmt > 0.1 ? 12 : 4.5)) * 5.5;
  ctx.strokeStyle = '#11131E';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-11, -11);
  ctx.quadraticCurveTo(-22, -19 + tailWave, -17, -29 + tailWave * 0.8);
  ctx.stroke();

  // Articulated 2-segment feline leg helper
  const drawCatLeg = (hipX: number, hipY: number, phaseOffset: number, color: string) => {
    const swing = Math.sin(walkPhase + phaseOffset) * 5.5 * moveAmt;
    const kneeBend = Math.max(0, -Math.cos(walkPhase + phaseOffset)) * 3.5 * moveAmt;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(hipX + swing * 0.55, hipY + 4.5 - kneeBend * 0.5);
    ctx.lineTo(hipX + swing, -1.5 - kneeBend);
    ctx.stroke();
  };

  // Far legs
  drawCatLeg(-7, -9, Math.PI, '#0B0D14');
  drawCatLeg(6, -9, 0.7, '#0B0D14');

  // Sleek flexing body
  ctx.fillStyle = '#141724';
  ctx.beginPath();
  ctx.ellipse(0, -11.5, 13, 8.2, Math.sin(walkPhase) * 0.06 * moveAmt, 0, Math.PI * 2);
  ctx.fill();

  // Near legs
  drawCatLeg(-8, -9, 0, '#181C2E');
  drawCatLeg(5, -9, Math.PI + 0.7, '#181C2E');

  // Head & twitching ears
  const headBob = Math.sin(time * 4.2) * 0.8;
  ctx.beginPath();
  ctx.arc(9.5, -19 + headBob, 8.5, 0, Math.PI * 2);
  ctx.fill();

  const earTwitch = Math.sin(time * 7) > 0.92 ? 1.5 : 0;
  ctx.beginPath();
  ctx.moveTo(4, -25 + headBob);
  ctx.lineTo(6, -33 + headBob - earTwitch);
  ctx.lineTo(10, -26 + headBob);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(11, -26 + headBob);
  ctx.lineTo(15, -33 + headBob);
  ctx.lineTo(17, -24 + headBob);
  ctx.closePath();
  ctx.fill();

  // Crimson collar + golden bell
  ctx.fillStyle = '#E11D48';
  ctx.fillRect(3, -13 + headBob * 0.5, 10, 3);
  ctx.fillStyle = '#FBBF24';
  ctx.beginPath();
  ctx.arc(12, -10 + headBob * 0.5, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Blinking golden eyes
  const blink = Math.sin(time * 1.9) > 0.96;
  ctx.fillStyle = '#FBBF24';
  if (blink) {
    ctx.fillRect(10, -20 + headBob, 6, 1.2);
  } else {
    ctx.beginPath();
    ctx.arc(11, -20 + headBob, 2.1, 0, Math.PI * 2);
    ctx.arc(15, -20 + headBob, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  if (scratchTimer > 0) {
    const a = scratchTimer / 0.22;
    ctx.strokeStyle = `rgba(253, 224, 71, ${a})`;
    ctx.lineWidth = 2.2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(18, -24 + i * 6);
      ctx.lineTo(34, -14 + i * 6);
      ctx.stroke();
    }
  }

  ctx.restore();

  // Comic speech bubble above Carbón when alerting Gabriel
  if (speechBubble) {
    ctx.save();
    ctx.font = '700 11.5px "Plus Jakarta Sans", sans-serif';
    const textW = ctx.measureText(speechBubble).width;
    const bw = Math.round(textW + 22);
    const bh = 26;
    const bx = Math.round(cx - bw / 2);
    const by = Math.round(y - 58 + Math.sin(time * 6) * 2);

    // Bubble shadow
    ctx.fillStyle = 'rgba(10, 12, 24, 0.38)';
    ctx.beginPath();
    ctx.roundRect(bx + 2, by + 3, bw, bh, 10);
    ctx.fill();

    // Warm fairytale parchment bubble + pointer tail
    ctx.fillStyle = '#FFFBEB';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 10);
    ctx.fill();
    ctx.stroke();

    // Pointer triangle aimed at Carbón's head
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.moveTo(cx - 6, by + bh - 1);
    ctx.lineTo(cx, by + bh + 8);
    ctx.lineTo(cx + 6, by + bh - 1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 6, by + bh);
    ctx.lineTo(cx, by + bh + 8);
    ctx.lineTo(cx + 6, by + bh);
    ctx.stroke();

    ctx.fillStyle = '#1E1B4B';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(speechBubble, cx, by + bh / 2 + 0.5);
    ctx.restore();
  }
}

export function drawEnemy(
  ctx: CanvasRenderingContext2D,
  kind: EnemyKind,
  x: number,
  y: number,
  w: number,
  h: number,
  facing: number,
  vx: number,
  hp: number,
  maxHp: number,
  hitFlash: number,
  walkPhase: number,
  time: number
): void {
  ctx.save();
  const cx = x + w / 2;
  const footY = y + h;
  const isHit = hitFlash > 0;
  const moveAmt = Math.min(1, Math.abs(vx) / 55);

  if (kind === 'goblin') {
    const hop = Math.abs(Math.sin(walkPhase)) * 3.5 * moveAmt;
    ctx.translate(cx, footY - hop);
    ctx.rotate(Math.sin(walkPhase) * 0.06 * moveAmt);
    ctx.scale(facing, 1 + Math.sin(time * 4 + x * 0.05) * 0.025);
    drawBipedRig(ctx, spriteBank.goblinRig, 58, walkPhase, moveAmt, 0, 0.5, 2.5, isHit);
  } else if (kind === 'spider') {
    const bounce = Math.abs(Math.sin(walkPhase * 2)) * 2.2 * moveAmt;
    ctx.translate(cx, footY - bounce);
    ctx.rotate(Math.sin(walkPhase) * 0.045 * moveAmt);
    // Ara_a sprite faces left by default -> flip with -facing
    ctx.scale(-facing, 1 + Math.sin(time * 6 + x * 0.05) * 0.03);

    // Animated articulated chitin legs underneath in tripod crawl rhythm
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const legSpecs = [
      { bx: -14, dir: -1, reach: 24, ph: 0 },
      { bx: -6, dir: -1, reach: 19, ph: Math.PI },
      { bx: 4, dir: 1, reach: 18, ph: 0.6 },
      { bx: 14, dir: 1, reach: 23, ph: Math.PI + 0.6 },
    ];
    for (const ls of legSpecs) {
      const step = Math.sin(walkPhase * 1.4 + ls.ph) * 6 * moveAmt;
      const lift = Math.max(0, -Math.cos(walkPhase * 1.4 + ls.ph)) * 5 * moveAmt;
      ctx.beginPath();
      ctx.moveTo(ls.bx, -16);
      ctx.lineTo(ls.bx + ls.dir * ls.reach * 0.65 + step * 0.5, -24 - lift * 0.6);
      ctx.lineTo(ls.bx + ls.dir * ls.reach + step, -1 - lift);
      ctx.stroke();
    }

    drawBipedRig(ctx, spriteBank.spiderRig, 44, walkPhase * 1.4, moveAmt, 0, 0.25, 1.8, isHit);
  } else if (kind === 'robot') {
    const frameSeq = [0, 1, 2, 1];
    const frameIdx = moveAmt > 0.1 ? frameSeq[Math.floor((walkPhase / Math.PI) * 2) % frameSeq.length] : 1;
    const frame = spriteBank.robotFrames[Math.abs(frameIdx)];
    const stomp = Math.abs(Math.sin(walkPhase)) * 3 * moveAmt;
    ctx.translate(cx, footY - stomp);
    ctx.rotate(Math.sin(walkPhase) * 0.04 * moveAmt);
    ctx.scale(facing, 1 + Math.sin(time * 4 + x * 0.02) * 0.02);
    if (frame && frame.ready) {
      drawSpriteCenteredBottom(ctx, frame, 64, isHit);
    }
  } else {
    // Ghost enemy: upper floats + lower tattered cloak trails behind movement
    const floatY = Math.sin(time * 4.2 + x * 0.03) * 8;
    const sway = Math.sin(time * 3 + x * 0.02) * 0.08;
    ctx.translate(cx, footY - 8 + floatY);
    ctx.rotate(sway);
    ctx.scale(-facing * (1 + Math.sin(time * 5) * 0.04), 1 - Math.sin(time * 5) * 0.035);
    ctx.globalAlpha = 0.88 + Math.sin(time * 6) * 0.08;

    const rig = spriteBank.ghostRig;
    if (rig.upper.ready && rig.lower?.ready) {
      const targetH = 62;
      const scale = targetH / rig.full.height;
      const lowW = rig.lower.width * scale;
      const lowH = rig.lower.height * scale;
      const upW = rig.upper.width * scale;
      const upH = rig.upper.height * scale;
      ctx.save();
      ctx.translate(0, -lowH + 2);
      ctx.rotate(0.14 * moveAmt + Math.sin(time * 6.5) * 0.12);
      ctx.drawImage(rig.lower.canvas, -lowW / 2, 0, lowW, lowH);
      ctx.restore();
      ctx.drawImage(rig.upper.canvas, -upW / 2, -targetH, upW, upH);
    } else if (spriteBank.ghost.ready) {
      drawSpriteCenteredBottom(ctx, spriteBank.ghost, 62, isHit);
    }
  }

  ctx.restore();

  if (hp < maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(x, y - 10, w, 5);
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(x + 1, y - 9, ((w - 2) * Math.max(0, hp)) / maxHp, 3);
  }
}

function drawDragonBoss(
  ctx: CanvasRenderingContext2D,
  cx: number,
  footY: number,
  facing: number,
  vx: number,
  vy: number,
  activeAbility: string | null,
  isWindingUp: boolean,
  rageTier: number,
  isHit: boolean,
  time: number
): void {
  const wingSpeed = 6.2 + rageTier * 1.9;
  const flapPhase = time * wingSpeed;
  const flapCycle = Math.sin(flapPhase);
  const flapLag = Math.sin(flapPhase - 0.72);
  const hoverBob = flapCycle * (11 + rageTier * 2.2);

  const isDiving = activeAbility === 'Picado Infernal' && !isWindingUp && vy > 70;
  const isFireAbility =
    activeAbility === 'Aliento de Fuego Oscuro' ||
    activeAbility === 'Anillo de Llamas Apocalíptico' ||
    activeAbility === 'Lluvia de Meteoros Dracónicos';
  const isFireWindup = isWindingUp && isFireAbility;
  const isTailWhip = activeAbility === 'Coletazo Sísmico';
  const isRingFlare = activeAbility === 'Anillo de Llamas Apocalíptico';

  const moveAmt = Math.min(1, Math.abs(vx) / 140);
  const magmaColor =
    rageTier >= 3 ? '#FEF08A' : rageTier >= 2 ? '#FBBF24' : rageTier >= 1 ? '#FB7185' : '#E11D48';
  const emberBright = rageTier >= 2 ? '#FEF08A' : '#FB923C';

  // Ambient furnace aura behind Ignis Noctis
  stampGlow(
    ctx,
    rageTier >= 2 ? spriteBank.glows.gold : spriteBank.glows.rose,
    cx,
    footY - 78 + hoverBob,
    118 + rageTier * 16,
    0.45 + rageTier * 0.12
  );

  ctx.save();
  ctx.translate(cx, footY - 12 + hoverBob);

  // Body pitch in world-space (dive pitches nose down toward movement, roar tilts head up)
  let bodyPitch = moveAmt * Math.sign(vx) * 0.08 + Math.sin(time * 2.4) * 0.035;
  if (isDiving) bodyPitch = facing * 0.34;
  else if (isFireWindup || isRingFlare) bodyPitch = -facing * 0.16;
  ctx.rotate(bodyPitch);

  // Draw in local space where +X is forward (facing RIGHT) and -Y is up
  ctx.scale(facing, 1);

  const drawWing = (isNear: boolean) => {
    const shX = isNear ? -8 : 2;
    const shY = isNear ? -88 : -94;
    const phaseShift = isNear ? 0 : 0.25;
    const f0 = Math.sin(flapPhase + phaseShift);
    const f1 = Math.sin(flapPhase - 0.65 + phaseShift);

    let shoulderA = -1.75 + f0 * 0.62; // sweeps upward & back
    let elbowSpread = 0.85 + f1 * 0.36;
    let wristSpread = 0.68 - f0 * 0.25;

    if (isDiving) {
      shoulderA = -2.42 + f0 * 0.14;
      elbowSpread = 0.35;
      wristSpread = 0.22;
    } else if (isRingFlare) {
      shoulderA = -1.55 + Math.sin(time * 12) * 0.28;
      elbowSpread = 1.15;
      wristSpread = 0.92;
    }

    const upperLen = isNear ? 44 : 38;
    const foreLen = isNear ? 54 : 46;
    const elX = shX + Math.cos(shoulderA) * upperLen;
    const elY = shY + Math.sin(shoulderA) * upperLen;
    const foreA = shoulderA + elbowSpread;
    const wrX = elX + Math.cos(foreA) * foreLen;
    const wrY = elY + Math.sin(foreA) * foreLen;

    // 4 wing-finger tips radiating back and down from the wrist spur
    const sparAngles = [
      foreA - 0.42 - wristSpread * 0.3,
      foreA + 0.15,
      foreA + 0.68 + wristSpread * 0.18,
      foreA + 1.24 + wristSpread * 0.28,
    ];
    const sparLens = isNear ? [92, 96, 80, 56] : [78, 82, 68, 48];
    const tips = sparAngles.map((ang, i) => ({
      x: wrX + Math.cos(ang) * sparLens[i],
      y: wrY + Math.sin(ang) * sparLens[i],
    }));

    ctx.save();
    ctx.globalAlpha = isNear ? 0.97 : 0.72;

    // Wing membrane gradient
    const memGrad = ctx.createLinearGradient(wrX, wrY, tips[2].x, tips[2].y);
    if (isNear) {
      memGrad.addColorStop(0, rageTier >= 2 ? '#BE123C' : '#881337');
      memGrad.addColorStop(0.55, '#4C0519');
      memGrad.addColorStop(1, '#1A0718');
    } else {
      memGrad.addColorStop(0, '#4C0519');
      memGrad.addColorStop(1, '#150618');
    }

    ctx.fillStyle = memGrad;
    ctx.beginPath();
    ctx.moveTo(shX, shY + 6);
    ctx.lineTo(elX, elY);
    ctx.lineTo(wrX, wrY);
    ctx.lineTo(tips[0].x, tips[0].y);
    // Scalloped bat-wing trailing edges
    ctx.quadraticCurveTo(
      (tips[0].x + tips[1].x) * 0.5 + 10,
      (tips[0].y + tips[1].y) * 0.5 - 8,
      tips[1].x,
      tips[1].y
    );
    ctx.quadraticCurveTo(
      (tips[1].x + tips[2].x) * 0.5 + 11,
      (tips[1].y + tips[2].y) * 0.5 - 6,
      tips[2].x,
      tips[2].y
    );
    ctx.quadraticCurveTo(
      (tips[2].x + tips[3].x) * 0.5 + 8,
      (tips[2].y + tips[3].y) * 0.5 - 4,
      tips[3].x,
      tips[3].y
    );
    ctx.quadraticCurveTo(-24, -44, -18, -56);
    ctx.closePath();
    ctx.fill();

    // Glowing magma membrane veins during rage
    if (isNear && rageTier >= 1) {
      ctx.strokeStyle = rageTier >= 3 ? 'rgba(254, 240, 138, 0.5)' : 'rgba(251, 113, 133, 0.36)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(wrX, wrY);
        ctx.quadraticCurveTo(
          (wrX + tips[i].x) * 0.5,
          (wrY + tips[i].y) * 0.5 + 8,
          (tips[i].x + tips[i + 1].x) * 0.5,
          (tips[i].y + tips[i + 1].y) * 0.5
        );
        ctx.stroke();
      }
    }

    // Bone struts & armored leading edge
    ctx.strokeStyle = isNear ? '#2B1333' : '#1B0B24';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = isNear ? 7.5 : 5.5;
    ctx.beginPath();
    ctx.moveTo(shX, shY);
    ctx.lineTo(elX, elY);
    ctx.lineTo(wrX, wrY);
    ctx.stroke();

    ctx.strokeStyle = isNear ? '#581C4C' : '#3B1136';
    ctx.lineWidth = isNear ? 2.4 : 1.6;
    ctx.stroke();

    // Finger bone ribs
    for (let i = 0; i < tips.length; i++) {
      ctx.strokeStyle = isNear ? '#3A173E' : '#220C28';
      ctx.lineWidth = isNear ? Math.max(2.2, 4.4 - i * 0.7) : Math.max(1.6, 3.2 - i * 0.5);
      ctx.beginPath();
      ctx.moveTo(wrX, wrY);
      ctx.lineTo(tips[i].x, tips[i].y);
      ctx.stroke();
    }

    // Sharp wrist spur claw
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.moveTo(wrX - 2, wrY - 2);
    ctx.lineTo(wrX + 10, wrY - 12);
    ctx.lineTo(wrX + 4, wrY + 3);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  };

  const drawLimb = (
    hipX: number,
    hipY: number,
    thighAngle: number,
    shinAngle: number,
    isNear: boolean,
    isForearm: boolean
  ) => {
    const l1 = isForearm ? 24 : 26;
    const l2 = isForearm ? 22 : 24;
    const kx = hipX + Math.cos(thighAngle) * l1;
    const ky = hipY + Math.sin(thighAngle) * l1;
    const fx = kx + Math.cos(shinAngle) * l2;
    const fy = ky + Math.sin(shinAngle) * l2;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = isNear ? '#26102F' : '#14081B';
    ctx.lineWidth = isNear ? (isForearm ? 9 : 11) : 8;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kx, ky);
    ctx.lineTo(fx, fy);
    ctx.stroke();

    // Crimson armor highlight on near limb
    if (isNear) {
      ctx.strokeStyle = '#881337';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hipX + 2, hipY);
      ctx.lineTo(kx + 2, ky);
      ctx.stroke();
    }

    // Wicked 3-talon claws
    ctx.fillStyle = isNear ? '#F1F5F9' : '#94A3B8';
    for (let c = -1; c <= 1; c++) {
      const ca = shinAngle + 0.3 + c * 0.38;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + Math.cos(ca) * 13, fy + Math.sin(ca) * 13);
      ctx.lineTo(fx + Math.cos(ca + 0.22) * 5, fy + Math.sin(ca + 0.22) * 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  // 1. Far Wing
  drawWing(false);

  // 2. Far Hind Leg & Far Forearm
  const legSway = flapLag * 0.18;
  drawLimb(-18, -46, 1.9 + legSway, 1.05 + legSway, false, false);
  drawLimb(16, -68, isDiving ? 0.35 : 0.95 - legSway, isDiving ? 0.05 : 0.45, false, true);

  // 3. Multi-segment Articulated Spiked Tail
  ctx.save();
  const tailFreq = isTailWhip ? 22 : 4.4 + rageTier * 1.1;
  const tailAmp = isTailWhip ? 22 : 9 + rageTier * 2.5;
  const segCount = 7;
  let tx = -28;
  let ty = -50;
  const tailPts: { x: number; y: number; a: number }[] = [{ x: tx, y: ty, a: Math.PI }];
  for (let i = 1; i <= segCount; i++) {
    const wave = Math.sin(time * tailFreq - i * 0.62) * (tailAmp * (i / segCount));
    const baseAngle = isTailWhip
      ? Math.PI + Math.sin(time * 22) * 0.55
      : Math.PI - 0.14 + Math.cos(time * 3.1 - i * 0.4) * 0.12;
    const segLen = 17 - i * 0.8;
    tx += Math.cos(baseAngle) * segLen;
    ty += Math.sin(baseAngle) * segLen + wave * 0.16;
    tailPts.push({ x: tx, y: ty, a: baseAngle });
  }

  for (let i = 0; i < segCount; i++) {
    const p0 = tailPts[i];
    const p1 = tailPts[i + 1];
    const wSeg = 17 - i * 1.9;
    ctx.strokeStyle = '#1C0D26';
    ctx.lineWidth = wSeg;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();

    // Crimson belly ridge
    ctx.strokeStyle = '#9F1239';
    ctx.lineWidth = Math.max(2, wSeg * 0.38);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y + 3);
    ctx.lineTo(p1.x, p1.y + 3);
    ctx.stroke();

    // Dorsal tail spikes
    ctx.fillStyle = i >= 4 ? magmaColor : '#3B184B';
    ctx.beginPath();
    ctx.moveTo(p0.x + 2, p0.y - wSeg * 0.42);
    ctx.lineTo((p0.x + p1.x) * 0.5 - 4, (p0.y + p1.y) * 0.5 - wSeg * 0.45 - 11);
    ctx.lineTo(p1.x - 1, p1.y - wSeg * 0.38);
    ctx.closePath();
    ctx.fill();
  }

  // Blazing Double-Barbed Tail Spear Tip
  const tip = tailPts[segCount];
  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.rotate(Math.sin(time * tailFreq - 4.3) * 0.25);
  ctx.fillStyle = '#4C0519';
  ctx.beginPath();
  ctx.moveTo(4, 0);
  ctx.lineTo(-10, -13);
  ctx.lineTo(-28, 0);
  ctx.lineTo(-10, 13);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = magmaColor;
  ctx.beginPath();
  ctx.moveTo(-2, 0);
  ctx.lineTo(-11, -7);
  ctx.lineTo(-24, 0);
  ctx.lineTo(-11, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // 4. Muscular Armored Torso & Pulsing Magma Chest Plates
  ctx.save();
  const torsoGrad = ctx.createLinearGradient(-20, -96, 26, -34);
  torsoGrad.addColorStop(0, '#2E133D');
  torsoGrad.addColorStop(0.55, '#1B0B24');
  torsoGrad.addColorStop(1, '#4C0519');
  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.ellipse(-2, -66, 36, 24, -0.22, 0, Math.PI * 2);
  ctx.fill();

  // Dorsal armored spine plates along upper back
  for (let s = 0; s < 4; s++) {
    const sx = -26 + s * 13;
    const sy = -81 - s * 2.5;
    ctx.fillStyle = s % 2 === 0 ? '#3E1A4D' : '#881337';
    ctx.beginPath();
    ctx.moveTo(sx - 5, sy + 4);
    ctx.lineTo(sx - 9, sy - 12);
    ctx.lineTo(sx + 6, sy);
    ctx.closePath();
    ctx.fill();
  }

  // Segmented crimson-gold armored chest/belly plates
  const platePulse = 0.68 + 0.32 * Math.sin(time * (6 + rageTier * 4));
  for (let p = 0; p < 5; p++) {
    const px = -14 + p * 9.5;
    const py = -47 - p * 4.5;
    ctx.fillStyle = p >= 3 ? `rgba(225, 29, 72, ${0.85 * platePulse})` : '#881337';
    ctx.beginPath();
    ctx.ellipse(px, py, 9.5, 5.2, -0.32, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  // Glowing molten furnace veins in chest core
  ctx.strokeStyle = magmaColor;
  ctx.globalAlpha = 0.55 + rageTier * 0.14;
  ctx.lineWidth = 2.2;
  for (let v = 0; v < 3; v++) {
    ctx.beginPath();
    ctx.moveTo(4 + v * 6, -74 + v * 4);
    ctx.quadraticCurveTo(10 + v * 5, -62 + v * 3, 2 + v * 6, -50 + v * 2);
    ctx.stroke();
  }
  ctx.restore();

  // 5. Articulated Serpentine Neck & Fierce Horned Head with Hinged Jaw
  const neckRecoil = isFireWindup ? -12 : isDiving ? 14 : 0;
  const neckLift = isFireWindup ? -10 : isDiving ? 10 : Math.sin(time * 3.8) * 4;
  const headX = 48 + neckRecoil;
  const headY = -110 + neckLift;

  // Curved neck segments
  ctx.save();
  ctx.strokeStyle = '#1E0D2A';
  ctx.lineWidth = 24;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(18, -76);
  ctx.quadraticCurveTo(32 + neckRecoil * 0.4, -98, headX - 6, headY + 6);
  ctx.stroke();

  // Glowing crimson throat scales along underside of neck
  const throatGlow = isFireWindup || isFireAbility ? 0.98 : 0.48 + rageTier * 0.15;
  ctx.strokeStyle = isFireWindup || isFireAbility ? emberBright : '#BE123C';
  ctx.globalAlpha = throatGlow;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(22, -68);
  ctx.quadraticCurveTo(36 + neckRecoil * 0.4, -88, headX - 4, headY + 13);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Neck dorsal spikes
  for (let n = 0; n < 3; n++) {
    const t = 0.25 + n * 0.26;
    const nx = (1 - t) * 16 + t * (headX - 8);
    const ny = (1 - t) * -86 + t * (headY - 4);
    ctx.fillStyle = '#4C1D57';
    ctx.beginPath();
    ctx.moveTo(nx - 5, ny + 2);
    ctx.lineTo(nx - 12, ny - 13);
    ctx.lineTo(nx + 4, ny - 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Dragon Skull & Hinged Fire-Breathing Jaw
  ctx.save();
  ctx.translate(headX, headY);
  const headTilt = isFireWindup ? -0.28 : isDiving ? 0.2 : Math.sin(time * 3.4) * 0.06;
  ctx.rotate(headTilt);

  const jawOpen =
    isFireWindup || activeAbility === 'Aliento de Fuego Oscuro' || isRingFlare
      ? 0.56 + Math.sin(time * 22) * 0.08
      : rageTier >= 2
      ? 0.24 + Math.sin(time * 9) * 0.08
      : 0.08 + Math.max(0, Math.sin(time * 4)) * 0.08;

  // Molten interior glow inside open maw
  if (jawOpen > 0.16) {
    stampGlow(ctx, spriteBank.glows.gold, 16, 6, 22 + jawOpen * 26, isFireWindup ? 0.95 : 0.6);
    stampGlow(ctx, spriteBank.glows.rose, 20, 6, 18 + jawOpen * 20, isFireWindup ? 0.85 : 0.5);
  }

  // Hinged Lower Jaw
  ctx.save();
  ctx.translate(0, 6);
  ctx.rotate(jawOpen);
  ctx.fillStyle = '#240F30';
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(28, 3);
  ctx.lineTo(24, 11);
  ctx.lineTo(-4, 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#9F1239';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Lower razor fangs
  ctx.fillStyle = '#F8FAFC';
  for (let f = 0; f < 4; f++) {
    const fx = 6 + f * 5.2;
    ctx.beginPath();
    ctx.moveTo(fx - 1.8, 1);
    ctx.lineTo(fx, -5.5);
    ctx.lineTo(fx + 1.8, 1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Sweeping Crown Horns (back + front pair)
  ctx.fillStyle = '#180A22';
  ctx.beginPath();
  ctx.moveTo(-6, -12);
  ctx.quadraticCurveTo(-24, -30, -38, -28);
  ctx.quadraticCurveTo(-22, -18, -10, -4);
  ctx.closePath();
  ctx.fill();

  const hornGrad = ctx.createLinearGradient(-4, -10, -34, -36);
  hornGrad.addColorStop(0, '#3B184B');
  hornGrad.addColorStop(0.65, '#881337');
  hornGrad.addColorStop(1, '#FDE047');
  ctx.fillStyle = hornGrad;
  ctx.beginPath();
  ctx.moveTo(-4, -10);
  ctx.quadraticCurveTo(-18, -32, -34, -38);
  ctx.quadraticCurveTo(-18, -22, -10, -2);
  ctx.closePath();
  ctx.fill();

  // Cheek frill spikes
  ctx.fillStyle = '#4C0519';
  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.lineTo(-24, 6);
  ctx.lineTo(-10, 8);
  ctx.closePath();
  ctx.fill();

  // Upper Skull & Armored Snout
  ctx.fillStyle = '#2B133A';
  ctx.beginPath();
  ctx.moveTo(-14, -4);
  ctx.lineTo(-6, -16);
  ctx.lineTo(14, -12);
  ctx.lineTo(32, -3);
  ctx.lineTo(30, 6);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#581C4C';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Nasal Horn
  ctx.fillStyle = '#9F1239';
  ctx.beginPath();
  ctx.moveTo(22, -7);
  ctx.lineTo(30, -17);
  ctx.lineTo(28, -4);
  ctx.closePath();
  ctx.fill();

  // Upper fangs
  ctx.fillStyle = '#F8FAFC';
  for (let f = 0; f < 4; f++) {
    const fx = 7 + f * 5.6;
    ctx.beginPath();
    ctx.moveTo(fx - 2, 5.5);
    ctx.lineTo(fx, 12.5);
    ctx.lineTo(fx + 2, 5.5);
    ctx.closePath();
    ctx.fill();
  }

  // Glowing Reptilian Eye + Fierce Brow
  const eyePulse = 0.72 + 0.28 * Math.sin(time * 14);
  ctx.fillStyle = rageTier >= 2 ? '#FEF08A' : '#FB7185';
  ctx.globalAlpha = eyePulse;
  ctx.beginPath();
  ctx.moveTo(4, -7);
  ctx.lineTo(14, -10);
  ctx.lineTo(11, -3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(8, -8, 2, 3);
  ctx.globalAlpha = 1;

  // Flare nostrils ember puff
  if (isFireWindup || rageTier >= 1) {
    ctx.fillStyle = emberBright;
    ctx.beginPath();
    ctx.arc(27, -2, 2.2 + Math.sin(time * 20) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore(); // end skull

  // 6. Near Hind Leg & Near Clawed Forearm
  drawLimb(-24, -44, 1.85 - legSway, 0.95 - legSway, true, false);
  drawLimb(10, -64, isDiving ? 0.22 : 0.78 + legSway, isDiving ? -0.1 : 0.22, true, true);

  // Shoulder armor pauldron spike
  ctx.fillStyle = '#4C0519';
  ctx.beginPath();
  ctx.moveTo(2, -78);
  ctx.lineTo(14, -92);
  ctx.lineTo(18, -72);
  ctx.closePath();
  ctx.fill();

  // 7. Near Wing (sweeping foreground bat wing)
  drawWing(true);

  // 8. Hit flash overlay pulse
  if (isHit) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255, 235, 225, 0.45)';
    ctx.beginPath();
    ctx.ellipse(6, -74, 58, 44, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

export function drawBoss(
  ctx: CanvasRenderingContext2D,
  kind: BossKind,
  x: number,
  y: number,
  w: number,
  h: number,
  facing: number,
  vx: number,
  vy: number,
  activeAbility: string | null,
  isWindingUp: boolean,
  rageTier: number,
  hitFlash: number,
  walkPhase: number,
  time: number
): void {
  ctx.save();
  const cx = x + w / 2;
  const footY = y + h;
  const isHit = hitFlash > 0;

  // Ground shadow (scales dynamically with altitude for hovering/flying bosses)
  const heightAboveGround = Math.max(0, GROUND_Y - footY);
  const shadowScale = Math.max(0.42, 1 - heightAboveGround / 280);
  ctx.fillStyle = `rgba(8, 6, 16, ${0.42 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(cx, GROUND_Y, w * 0.48 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Escalating Rage Tier Aura as boss approaches death
  if (rageTier >= 1) {
    const auraSpeed = 6 + rageTier * 4;
    const auraAlpha = 0.25 + rageTier * 0.14 + 0.12 * Math.sin(time * auraSpeed);
    stampGlow(
      ctx,
      rageTier >= 3 ? spriteBank.glows.gold : spriteBank.glows.rose,
      cx,
      footY - h * 0.52,
      w * (0.8 + rageTier * 0.14),
      Math.min(0.95, auraAlpha)
    );
  }

  if (isWindingUp && activeAbility) {
    const pulse = 0.5 + 0.35 * Math.sin(time * 20);
    stampGlow(ctx, spriteBank.glows.rose, cx, footY - h * 0.5, w * 0.9, pulse);
  }

  const moveAmt = Math.min(1, Math.abs(vx) / 70);

  if (kind === 'orc') {
    const breath = Math.sin(time * (3.8 + rageTier)) * 0.038;
    const stomp = Math.abs(Math.sin(walkPhase)) * 5.5 * moveAmt;
    ctx.translate(cx, footY - stomp);
    ctx.rotate(isWindingUp ? facing * -0.1 : Math.sin(walkPhase) * 0.055 * moveAmt);
    ctx.scale(facing * (1 - breath * 0.4), 1 + breath);
    drawBipedRig(ctx, spriteBank.orcRig, 122, walkPhase, moveAmt, 0, 0.38, 4.5, isHit);
  } else if (kind === 'dwarf') {
    const breath = Math.sin(time * (4.2 + rageTier)) * 0.038;
    const stomp = Math.abs(Math.sin(walkPhase)) * 5 * moveAmt;
    const isAxeCharge = activeAbility === 'Arremetida con Hacha' && !isWindingUp;
    stampGlow(ctx, spriteBank.glows.gold, cx, footY - 62, isAxeCharge ? 86 : 68, isAxeCharge ? 0.58 : 0.35);
    ctx.translate(cx, footY - stomp);
    const chargeTilt = isAxeCharge ? facing * 0.14 : isWindingUp ? facing * -0.11 : Math.sin(walkPhase) * 0.06 * moveAmt;
    ctx.rotate(chargeTilt);
    // Enano_Boss sprite faces left -> flip with -facing
    ctx.scale(-facing * (1 - breath * 0.35), 1 + breath);
    drawBipedRig(ctx, spriteBank.dwarfRig, 118, walkPhase, moveAmt, 0, 0.44, 3.8, isHit);
    // Fiery axe/hammer ember glow + crescent slash arc during Arremetida
    stampGlow(ctx, spriteBank.glows.rose, -36, -64 + Math.sin(time * 11) * 3, isAxeCharge ? 42 : 28, isAxeCharge ? 0.85 : 0.48);
    if (isAxeCharge) {
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(-28, -56, 38, Math.PI * 0.72, Math.PI * 1.48);
      ctx.stroke();
    }
  } else if (kind === 'witch') {
    const hover = Math.sin(time * (3.6 + rageTier * 0.8)) * 11;
    stampGlow(ctx, spriteBank.glows.purple, cx, footY - 68 + hover, 74, 0.45 + rageTier * 0.08);
    ctx.translate(cx, footY - 12 + hover);
    ctx.rotate(moveAmt > 0.1 ? Math.sign(vx) * 0.1 : Math.sin(time * 2.5) * 0.04);
    ctx.scale(facing * (1 + Math.sin(time * 4) * 0.03), 1 - Math.sin(time * 4) * 0.03);
    const rig = spriteBank.witchRig;
    if (rig.upper.ready && rig.lower?.ready) {
      const targetH = 126;
      const scale = targetH / rig.full.height;
      const lowW = rig.lower.width * scale;
      const lowH = rig.lower.height * scale;
      const upW = rig.upper.width * scale;
      const upH = rig.upper.height * scale;
      ctx.save();
      ctx.translate(0, -lowH + 4);
      ctx.rotate(Math.sin(time * 4.5) * 0.09 - moveAmt * 0.12);
      ctx.drawImage(rig.lower.canvas, -lowW / 2, 0, lowW, lowH);
      ctx.restore();
      ctx.drawImage(rig.upper.canvas, -upW / 2, -targetH, upW, upH);
    } else if (spriteBank.witchBoss.ready) {
      drawSpriteCenteredBottom(ctx, spriteBank.witchBoss, 126, isHit);
    }
  } else if (kind === 'ghost') {
    const hover = Math.sin(time * (3.8 + rageTier * 0.9)) * 12;
    stampGlow(ctx, spriteBank.glows.cyan, cx, footY - 64 + hover, 70, 0.44 + rageTier * 0.08);
    ctx.translate(cx, footY - 16 + hover);
    ctx.rotate(moveAmt > 0.1 ? Math.sign(vx) * 0.12 : Math.sin(time * 3) * 0.06);
    // Fantasma_Boss faces left -> flip with -facing
    ctx.scale(-facing * (1 + Math.sin(time * 5) * 0.04), 1 - Math.sin(time * 5) * 0.04);
    ctx.globalAlpha = 0.88 + Math.sin(time * 7) * 0.1;
    const rig = spriteBank.ghostBossRig;
    if (rig.upper.ready && rig.lower?.ready) {
      const targetH = 122;
      const scale = targetH / rig.full.height;
      const lowW = rig.lower.width * scale;
      const lowH = rig.lower.height * scale;
      const upW = rig.upper.width * scale;
      const upH = rig.upper.height * scale;
      ctx.save();
      ctx.translate(0, -lowH + 4);
      ctx.rotate(Math.sin(time * 6.2) * 0.14 + moveAmt * 0.16);
      ctx.drawImage(rig.lower.canvas, -lowW / 2, 0, lowW, lowH);
      ctx.restore();
      ctx.drawImage(rig.upper.canvas, -upW / 2, -targetH, upW, upH);
    } else if (spriteBank.ghostBoss.ready) {
      drawSpriteCenteredBottom(ctx, spriteBank.ghostBoss, 122, isHit);
    }
  } else {
    drawDragonBoss(
      ctx,
      cx,
      footY,
      facing,
      vx,
      vy,
      activeAbility,
      isWindingUp,
      rageTier,
      isHit,
      time
    );
  }

  ctx.restore();
}

export function drawCustomProjectile(
  ctx: CanvasRenderingContext2D,
  p: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    fromPlayer: boolean;
    color: string;
    glow: string;
    kind?: string;
    warningTimer?: number;
    w?: number;
    h?: number;
  },
  time: number
): void {
  if (p.warningTimer && p.warningTimer > 0 && p.w) {
    ctx.fillStyle = 'rgba(251, 146, 60, 0.26)';
    ctx.fillRect(p.x - p.w / 2, p.y, p.w, p.h || 100);
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x - p.w / 2, GROUND_Y - 6, p.w, 6);
    return;
  }

  if (p.w && p.h) {
    ctx.fillStyle = p.glow;
    ctx.fillRect(p.x - p.w / 2, p.y, p.w, p.h);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.w * 0.25, p.y, p.w * 0.5, p.h);
    return;
  }

  if (p.kind === 'arrow') {
    const ang = Math.atan2(p.vy, p.vx);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    stampGlow(ctx, spriteBank.glows.gold, 8, 0, 14, 0.5);
    // Wooden shaft
    ctx.fillStyle = '#92400E';
    ctx.fillRect(-14, -1.5, 24, 3);
    // Glowing steel/runic arrowhead
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(6, -5);
    ctx.lineTo(8, 0);
    ctx.lineTo(6, 5);
    ctx.closePath();
    ctx.fill();
    // Fletching feathers
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(-15, -4, 6, 2);
    ctx.fillRect(-15, 2, 6, 2);
    ctx.restore();
    return;
  }

  if (p.kind === 'axe') {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(time * 16 * Math.sign(p.vx || 1));
    stampGlow(ctx, spriteBank.glows.rose, 0, 0, 22, 0.65);
    // Handle
    ctx.fillStyle = '#78350F';
    ctx.fillRect(-2, -13, 4, 26);
    // Double fiery battle-axe blades
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(-12, -10);
    ctx.quadraticCurveTo(-2, -4, -12, 4);
    ctx.lineTo(-2, 0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(12, -10);
    ctx.quadraticCurveTo(2, -4, 12, 4);
    ctx.lineTo(2, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(-12, -8, 2, 10);
    ctx.fillRect(10, -8, 2, 10);
    ctx.restore();
    return;
  }

  if (p.kind === 'scythe') {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(time * 14 * Math.sign(p.vx || 1));
    stampGlow(ctx, spriteBank.glows.cyan, 0, 0, p.r * 2.1, 0.68);
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, p.r, -Math.PI * 0.6, Math.PI * 0.55);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.r * 0.85, -Math.PI * 0.5, Math.PI * 0.45);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (p.kind === 'swordwave') {
    const dir = Math.sign(p.vx || 1);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(dir, 1);
    stampGlow(ctx, spriteBank.glows.cyan, 0, 0, p.r * 2.5, 0.8);
    stampGlow(ctx, spriteBank.glows.gold, 4, 0, p.r * 1.9, 0.72);
    // Radiant golden-blue celestial crescent slash wave
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-6, 0, p.r * 1.25, -Math.PI * 0.44, Math.PI * 0.44);
    ctx.stroke();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(-4, 0, p.r * 1.2, -Math.PI * 0.38, Math.PI * 0.38);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (p.kind === 'astral_rain') {
    const ang = Math.atan2(p.vy, p.vx);
    ctx.save();
    ctx.translate(p.x, p.y);
    stampGlow(ctx, spriteBank.glows.purple, 0, 0, p.r * 3.1, 0.88);
    stampGlow(ctx, spriteBank.glows.gold, 0, 0, p.r * 2.0, 0.8);
    // Comet trail
    ctx.save();
    ctx.rotate(ang);
    const trailGrad = ctx.createLinearGradient(-46, 0, 10, 0);
    trailGrad.addColorStop(0, 'rgba(232, 121, 249, 0)');
    trailGrad.addColorStop(0.6, 'rgba(232, 121, 249, 0.72)');
    trailGrad.addColorStop(1, '#FDE047');
    ctx.fillStyle = trailGrad;
    ctx.beginPath();
    ctx.moveTo(-46, 0);
    ctx.lineTo(4, -p.r * 0.78);
    ctx.lineTo(10, 0);
    ctx.lineTo(4, p.r * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Spinning star core
    ctx.rotate(time * 12);
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? p.r * 1.15 : p.r * 0.45;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, p.r * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (p.kind === 'aegis_wave') {
    const alpha = Math.max(0, Math.min(1, 1 - p.r / 210));
    ctx.save();
    ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.9})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(125, 211, 252, ${alpha * 0.8})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(4, p.r - 12), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (p.kind === 'starbolt') {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(time * 9);
    stampGlow(ctx, spriteBank.glows.purple, 0, 0, p.r * 2.8, 0.85);
    stampGlow(ctx, spriteBank.glows.gold, 0, 0, p.r * 1.9, 0.78);
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? p.r * 1.2 : p.r * 0.48;
      if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FAF5FF';
    ctx.beginPath();
    ctx.arc(0, 0, p.r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const glowTex = p.fromPlayer
    ? spriteBank.glows.purple
    : p.kind === 'fireball' || p.kind === 'meteor'
      ? spriteBank.glows.rose
      : p.color === '#4ADE80'
        ? spriteBank.glows.emerald
        : spriteBank.glows.rose;
  const rad = p.r * (p.kind === 'fireball' || p.kind === 'meteor' ? 2.8 : 2.5);
  ctx.drawImage(glowTex, p.x - rad, p.y - rad, rad * 2, rad * 2);

  if (p.fromPlayer) {
    const tailDir = Math.sign(p.vx || 1);
    ctx.fillStyle = 'rgba(168, 85, 247, 0.55)';
    ctx.beginPath();
    ctx.arc(p.x - tailDir * 10, p.y, p.r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#C084FC';
    ctx.beginPath();
    ctx.arc(p.x - tailDir * 5, p.y, p.r * 0.72, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.kind === 'fireball' || p.kind === 'meteor') {
    const tailX = -Math.sign(p.vx || 0) * 6;
    const tailY = -Math.sign(p.vy || 0) * 5;
    ctx.fillStyle = '#BE123C';
    ctx.beginPath();
    ctx.arc(p.x + tailX, p.y + tailY, p.r * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r * 0.78, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.fromPlayer ? '#FAF5FF' : p.kind === 'fireball' || p.kind === 'meteor' ? '#FEF08A' : '#FFFFFF';
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r * 0.4, 0, Math.PI * 2);
  ctx.fill();
}

export function drawEmotionalMeadowFinale(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  seqTime: number,
  fadeAlpha: number
): void {
  // 1. Rich twilight-to-golden-hour fairytale sky
  const sky = ctx.createLinearGradient(0, 0, 0, viewH * 0.72);
  sky.addColorStop(0, '#14213D');
  sky.addColorStop(0.32, '#4A3052');
  sky.addColorStop(0.64, '#E07A5F');
  sky.addColorStop(0.88, '#F6BD60');
  sky.addColorStop(1, '#FFF3B0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, viewW, viewH);

  // Soft fading evening stars in upper sky
  ctx.fillStyle = '#FFF7D6';
  for (let i = 0; i < 28; i++) {
    const sx = ((i * 173) % (viewW + 40)) - 20;
    const sy = 18 + ((i * 67) % Math.max(80, viewH * 0.28));
    ctx.globalAlpha = 0.22 + 0.45 * Math.abs(Math.sin(seqTime * 1.4 + i));
    ctx.fillRect(sx, sy, i % 3 === 0 ? 2.2 : 1.5, i % 3 === 0 ? 2.2 : 1.5);
  }
  ctx.globalAlpha = 1;

  // Sunset sun & diagonal volumetric sunbeams
  const sunX = viewW * 0.5;
  const sunY = viewH * 0.4;
  stampGlow(ctx, spriteBank.glows.gold, sunX, sunY, Math.max(viewW, viewH) * 0.48, 0.85);
  ctx.fillStyle = 'rgba(255, 248, 214, 0.9)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, Math.min(48, viewW * 0.055), 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  for (let b = -2; b <= 2; b++) {
    ctx.fillStyle = 'rgba(254, 240, 138, 0.06)';
    ctx.beginPath();
    ctx.moveTo(sunX + b * 24, sunY);
    ctx.lineTo(sunX + b * 145 - 90, viewH);
    ctx.lineTo(sunX + b * 145 + 90, viewH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Drifting warm clouds
  for (let c = 0; c < 5; c++) {
    const cx = ((c * 260 + seqTime * (8 + c * 2)) % (viewW + 240)) - 120;
    const cy = viewH * (0.14 + (c % 3) * 0.08);
    ctx.fillStyle = 'rgba(253, 213, 177, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 68, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 28, cy + 5, 42, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 32, cy + 6, 46, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const groundTop = viewH * 0.6;

  // Distant misty mountains & fairytale castle silhouette on far left horizon
  ctx.fillStyle = 'rgba(49, 46, 86, 0.55)';
  ctx.beginPath();
  ctx.moveTo(0, groundTop + 20);
  ctx.lineTo(viewW * 0.16, groundTop - 64);
  ctx.lineTo(viewW * 0.34, groundTop - 10);
  ctx.lineTo(viewW * 0.52, groundTop - 52);
  ctx.lineTo(viewW * 0.74, groundTop - 8);
  ctx.lineTo(viewW * 0.9, groundTop - 58);
  ctx.lineTo(viewW, groundTop + 10);
  ctx.lineTo(viewW, viewH);
  ctx.lineTo(0, viewH);
  ctx.closePath();
  ctx.fill();

  // Distant castle spires
  const castleX = viewW * 0.17;
  const castleY = groundTop - 62;
  ctx.fillStyle = 'rgba(42, 36, 72, 0.68)';
  ctx.fillRect(castleX - 18, castleY, 12, 42);
  ctx.fillRect(castleX, castleY - 12, 14, 54);
  ctx.fillRect(castleX + 18, castleY + 6, 11, 36);
  ctx.beginPath();
  ctx.moveTo(castleX - 2, castleY - 12);
  ctx.lineTo(castleX + 7, castleY - 28);
  ctx.lineTo(castleX + 16, castleY - 12);
  ctx.fill();

  // Mid emerald rolling hills
  ctx.fillStyle = '#2D6A4F';
  ctx.beginPath();
  ctx.moveTo(0, groundTop + 22);
  ctx.quadraticCurveTo(viewW * 0.25, groundTop - 28, viewW * 0.56, groundTop + 12);
  ctx.quadraticCurveTo(viewW * 0.82, groundTop + 34, viewW, groundTop - 16);
  ctx.lineTo(viewW, viewH);
  ctx.lineTo(0, viewH);
  ctx.closePath();
  ctx.fill();

  // Foreground sunlit meadow slope
  const meadowGrad = ctx.createLinearGradient(0, groundTop, 0, viewH);
  meadowGrad.addColorStop(0, '#52B788');
  meadowGrad.addColorStop(0.55, '#2D6A4F');
  meadowGrad.addColorStop(1, '#1B4332');
  ctx.fillStyle = meadowGrad;
  ctx.beginPath();
  ctx.moveTo(0, groundTop + 36);
  ctx.quadraticCurveTo(viewW * 0.5, groundTop + 8, viewW, groundTop + 34);
  ctx.lineTo(viewW, viewH);
  ctx.lineTo(0, viewH);
  ctx.closePath();
  ctx.fill();

  const floorY = groundTop + 84;
  const centerX = viewW * 0.5;

  // Winding stone garden path leading to the center clearing
  ctx.fillStyle = 'rgba(226, 212, 183, 0.38)';
  ctx.beginPath();
  ctx.moveTo(centerX - 180, floorY + 8);
  ctx.quadraticCurveTo(centerX, floorY - 4, centerX + 180, floorY + 8);
  ctx.quadraticCurveTo(centerX, floorY + 28, centerX - 180, floorY + 8);
  ctx.fill();

  // Fairytale Wooden Blossom Archway + Advent Lanterns behind their meeting spot
  const archW = Math.min(185, viewW * 0.38);
  const archH = 148;
  ctx.save();
  ctx.strokeStyle = '#5C3A21';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(centerX - archW * 0.5, floorY);
  ctx.lineTo(centerX - archW * 0.5, floorY - archH * 0.62);
  ctx.arc(centerX, floorY - archH * 0.62, archW * 0.5, Math.PI, 0, false);
  ctx.lineTo(centerX + archW * 0.5, floorY);
  ctx.stroke();

  // Vine & blossoms crowning the arch
  const archBlossoms = [
    [-0.48, 0.62, 18, '#F9A8D4'],
    [-0.36, 0.88, 22, '#FBCFE8'],
    [-0.18, 1.0, 20, '#FDE68A'],
    [0.0, 1.04, 24, '#FCE7F3'],
    [0.2, 0.99, 20, '#F9A8D4'],
    [0.38, 0.86, 22, '#FBCFE8'],
    [0.48, 0.62, 18, '#FDE68A'],
  ] as const;
  for (const [ax, ay, ar, acol] of archBlossoms) {
    ctx.fillStyle = acol;
    ctx.beginPath();
    ctx.arc(centerX + ax * archW * 0.52, floorY - archH * 0.62 - (ay - 0.62) * archH * 0.95, ar * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hanging golden Advent lanterns on both posts
  for (const side of [-1, 1]) {
    const lx = centerX + side * (archW * 0.44);
    const ly = floorY - archH * 0.52 + Math.sin(seqTime * 2.2 + side) * 2;
    stampGlow(ctx, spriteBank.glows.gold, lx, ly, 34, 0.85);
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(lx - 5, ly - 7, 10, 14);
    ctx.strokeStyle = '#3B2313';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(lx - 5, ly - 7, 10, 14);
  }
  ctx.restore();

  // Organic multi-branch Blossom Trees flanking the clearing
  const drawBlossomTree = (tx: number, ty: number, scale: number, dir: number) => {
    const sway = Math.sin(seqTime * 1.4 + dir) * 3 * scale;
    ctx.fillStyle = '#4A2E1B';
    ctx.beginPath();
    ctx.moveTo(tx - 13 * scale, ty);
    ctx.quadraticCurveTo(tx - 7 * scale, ty - 60 * scale, tx - 5 * scale + sway * 0.3, ty - 115 * scale);
    ctx.lineTo(tx + 9 * scale + sway * 0.3, ty - 115 * scale);
    ctx.quadraticCurveTo(tx + 12 * scale, ty - 55 * scale, tx + 16 * scale, ty);
    ctx.closePath();
    ctx.fill();

    // Branches
    ctx.strokeStyle = '#4A2E1B';
    ctx.lineWidth = 7 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tx, ty - 92 * scale);
    ctx.lineTo(tx - 42 * scale + sway * 0.5, ty - 122 * scale);
    ctx.moveTo(tx + 4 * scale, ty - 98 * scale);
    ctx.lineTo(tx + 46 * scale + sway * 0.5, ty - 126 * scale);
    ctx.stroke();

    const blobs = [
      [-42, -124, 42, '#F472B6'],
      [44, -126, 40, '#F9A8D4'],
      [-18, -144, 48, '#FBCFE8'],
      [20, -142, 44, '#FDE68A'],
      [0, -158, 42, '#FFF1F2'],
    ] as const;
    for (const [ox, oy, r, col] of blobs) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(tx + ox * scale + sway, ty + oy * scale, r * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  const treeScale = Math.min(1.18, Math.max(0.68, viewW / 860));
  drawBlossomTree(viewW * 0.13, groundTop + 72, treeScale, -1);
  drawBlossomTree(viewW * 0.87, groundTop + 72, treeScale, 1);

  // Swaying meadow grass blades & multi-petal wildflowers
  const flowerColors = ['#FDE047', '#FB7185', '#F472B6', '#FFFFFF', '#C084FC'];
  for (let i = 0; i < 48; i++) {
    const fx = ((i * 83 + 17) % (viewW - 20)) + 10;
    const fy = groundTop + 44 + ((i * 41) % Math.max(46, viewH - groundTop - 58));
    const sway = Math.sin(seqTime * 2.1 + i * 0.7) * 3.2;

    ctx.strokeStyle = '#1B4332';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx, fy + 12);
    ctx.lineTo(fx + sway, fy);
    ctx.stroke();

    // 5-petal blossom
    const fc = flowerColors[i % flowerColors.length];
    ctx.fillStyle = fc;
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 + seqTime * 0.2;
      ctx.beginPath();
      ctx.arc(fx + sway + Math.cos(a) * 3.2, fy + Math.sin(a) * 3.2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(fx + sway, fy, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Choreographed characters: walk together -> warm embrace!
  const walkDuration = 3.5;
  const walkT = Math.min(1, seqTime / walkDuration);
  const eased = 1 - Math.pow(1 - walkT, 3);
  const hugging = seqTime >= walkDuration;
  const walkSpeedFactor = hugging ? 0 : Math.sin(walkT * Math.PI);
  const walkPhase = seqTime * 9.5;

  const leslyX = centerX - 135 * (1 - eased) - 16;
  const gabrielX = centerX + 135 * (1 - eased) + 16;

  if (hugging) {
    stampGlow(ctx, spriteBank.glows.gold, centerX, floorY - 46, 128, 0.58 + 0.2 * Math.sin(seqTime * 3));
    stampGlow(ctx, spriteBank.glows.rose, centerX, floorY - 46, 92, 0.28 + 0.12 * Math.cos(seqTime * 2.4));
  }

  // Gabriel approaching from right (facing left = -1) using Gabriel_camina sheet, then hugging Lesly gently
  const gabWalkSheet = spriteBank.gabrielSheets.walk;
  ctx.save();
  if (!hugging) {
    ctx.translate(Math.round(gabrielX), Math.round(floorY));
    if (!drawSheetFrame(ctx, gabWalkSheet, Math.floor(walkPhase * 0.68), 94, -1)) {
      drawBipedRig(ctx, spriteBank.gabrielRig, 94, walkPhase, walkSpeedFactor, 0, 0.36, 3, false);
    }
  } else {
    const hugBreath = Math.sin(seqTime * 2.4) * 1.2;
    ctx.translate(Math.round(centerX + 14), Math.round(floorY - hugBreath));
    ctx.rotate(-0.1);
    if (!drawSheetFrame(ctx, gabWalkSheet, 0, 94, -1) && spriteBank.gabriel.ready) {
      drawSpriteCenteredBottom(ctx, spriteBank.gabriel, 94, false);
    }
  }
  ctx.restore();

  // Lesly approaching from left (facing right = +1) using Lesly_caminando sheet, then leaning warmly into Gabriel
  const leslyWalkSheet = spriteBank.leslySheets.walk;
  const leslyIdleSheet = spriteBank.leslySheets.idle;
  ctx.save();
  if (!hugging) {
    ctx.translate(Math.round(leslyX), Math.round(floorY));
    if (!drawSheetFrame(ctx, leslyWalkSheet, Math.floor(walkPhase * 0.68), 86, 1)) {
      ctx.scale(-1, 1);
      if (spriteBank.lesly.ready) drawSpriteCenteredBottom(ctx, spriteBank.lesly, 86, false);
    }
  } else {
    const hugBreath = Math.sin(seqTime * 2.4 + 0.5) * 1.2;
    ctx.translate(Math.round(centerX - 13), Math.round(floorY - hugBreath));
    ctx.rotate(0.11);
    if (!drawSheetFrame(ctx, leslyIdleSheet, 0, 86, 1)) {
      ctx.scale(-1, 1);
      if (spriteBank.lesly.ready) drawSpriteCenteredBottom(ctx, spriteBank.lesly, 86, false);
    }
  }
  ctx.restore();

  // Expressive warm embrace cloak & arms + rising golden hearts
  if (hugging) {
    // Gabriel's blue sleeve & cape gently wrapped around Lesly
    ctx.save();
    ctx.strokeStyle = '#334E88';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(centerX + 16, floorY - 52);
    ctx.quadraticCurveTo(centerX - 2, floorY - 45, centerX - 18, floorY - 48);
    ctx.stroke();
    ctx.fillStyle = '#FDE4CF';
    ctx.beginPath();
    ctx.arc(centerX - 18, floorY - 48, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    for (let h = 0; h < 8; h++) {
      const ht = ((seqTime - walkDuration + h * 0.42) % 2.8) / 2.8;
      const hx = centerX + Math.sin(h * 2.1 + seqTime * 2) * 32;
      const hy = floorY - 92 - ht * 78;
      ctx.save();
      ctx.globalAlpha = Math.sin(ht * Math.PI);
      ctx.fillStyle = h % 2 === 0 ? '#FB7185' : '#FDE047';
      ctx.translate(hx, hy);
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.bezierCurveTo(-8, -2, -8, -10, 0, -5);
      ctx.bezierCurveTo(8, -10, 8, -2, 0, 6);
      ctx.fill();
      ctx.restore();
    }
  }

  // Carbón trotting beside Lesly and curling happily at their feet
  const carbonX = hugging ? centerX - 58 : leslyX - 38;
  drawCarbon(
    ctx,
    carbonX,
    floorY - 22,
    28,
    22,
    1,
    hugging ? 0 : 95 * walkSpeedFactor,
    0,
    walkPhase * 1.4,
    true,
    null,
    false,
    seqTime
  );

  // Nicknames above Lesly and Gabriel
  drawCharacterNickname(ctx, hugging ? centerX - 18 : leslyX, floorY - 96, 'Lesly', '#FDE68A');
  drawCharacterNickname(ctx, hugging ? centerX + 18 : gabrielX, floorY - 104, 'Gabriel', '#93C5FD');

  // Floating golden fireflies & sakura petals
  for (let p = 0; p < 34; p++) {
    const px = ((p * 97 + seqTime * (26 + (p % 5) * 6)) % (viewW + 40)) - 20;
    const py = ((p * 61 + seqTime * (16 + (p % 4) * 5)) % (viewH + 20)) - 10;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(seqTime * 1.4 + p);
    if (p % 4 === 0) {
      ctx.fillStyle = `rgba(253, 224, 71, ${0.45 + 0.45 * Math.sin(seqTime * 4 + p)})`;
      ctx.beginPath();
      ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p % 3 === 0 ? 'rgba(253, 224, 71, 0.78)' : 'rgba(251, 207, 232, 0.82)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Poetic fairytale caption while embracing before fade out
  if (hugging && fadeAlpha < 0.85) {
    const textAlpha = Math.min(1, (seqTime - walkDuration) / 1.1) * (1 - fadeAlpha);
    ctx.save();
    ctx.globalAlpha = Math.max(0, textAlpha);
    ctx.font = 'italic 600 15px "Cinzel", "Plus Jakarta Sans", serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(10, 12, 22, 0.8)';
    const caption = 'Al fin en paz... juntos bajo la luz de Adviento';
    ctx.strokeText(caption, centerX, viewH - 36);
    ctx.fillStyle = '#FEF3C7';
    ctx.fillText(caption, centerX, viewH - 36);
    ctx.restore();
  }

  if (fadeAlpha > 0) {
    ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, fadeAlpha)})`;
    ctx.fillRect(0, 0, viewW, viewH);
  }
}
