import React from 'react';
import { Heart, Pause, Shield, Sparkles, Star, Volume2, VolumeX } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({ hud, muted, onToggleMute, onPause }) => {
  if (hud.phase !== 'PLAYING') return null;

  const bossPct = hud.bossMaxHp > 0 ? Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100)) : 0;

  return (
    <div className="game-hud-root fixed inset-x-0 top-0 z-20 pointer-events-none px-1.5 pt-1 md:px-5 md:pt-3">
      {/* Compact single-row top bar */}
      <div className="mx-auto flex max-w-6xl items-start md:items-center justify-between gap-1 md:gap-2">
        {/* Left: Lesly & Gabriel Status + Rechargeable Specials + Stars */}
        <div className="hud-col flex flex-col gap-0.5 md:gap-1">
          <div className="hud-card flex items-center gap-1 md:gap-2 rounded-lg md:rounded-xl bg-[#090C15]/45 md:bg-[#161224]/80 px-1.5 py-0.5 md:px-2.5 md:py-1.5 border border-amber-300/20 md:border-amber-300/25 shadow-sm md:shadow-md">
            <div className="hud-hearts flex items-center gap-0.5 md:gap-1" aria-label={`Vidas: ${hud.lives} de ${hud.maxLives}`}>
              {Array.from({ length: hud.maxLives }).map((_, i) => {
                const filled = i < hud.lives;
                return (
                  <Heart
                    key={i}
                    className={`hud-heart-icon w-3 h-3 md:w-5 md:h-5 transition-transform duration-150 ${
                      filled
                        ? 'fill-rose-500 text-rose-300'
                        : 'fill-slate-800/80 text-slate-600 scale-90'
                    }`}
                  />
                );
              })}
            </div>
            {hud.lives < hud.maxLives && !hud.gabrielDowned && (
              <div className="hud-subitem flex items-center gap-1 md:gap-1.5 pl-1 md:pl-1.5 border-l border-emerald-400/30" title="Gabriel sanando">
                <Sparkles className="hud-mini-icon w-2.5 h-2.5 md:w-3.5 md:h-3.5 text-emerald-300" />
                <div className="hud-mini-bar h-1 md:h-1.5 w-6 md:w-12 overflow-hidden rounded-full bg-slate-800/90">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-100"
                    style={{ width: `${Math.round(hud.healProgress * 100)}%` }}
                  />
                </div>
              </div>
            )}
            {hud.gabrielShieldActive && !hud.gabrielDowned && (
              <div
                className="hud-subitem flex items-center gap-0.5 md:gap-1 pl-1 md:pl-1.5 border-l border-sky-400/30 text-[10px] md:text-[11px] font-semibold text-sky-200"
                title="Gabriel protege contra proyectiles"
              >
                <Shield className="hud-mini-icon w-2.5 h-2.5 md:w-3.5 md:h-3.5 text-sky-300 fill-sky-400/30" />
                <span className="hud-desktop-only hidden md:inline">Escudo</span>
              </div>
            )}
            {hud.scoreStars > 0 && (
              <div className="hud-subitem flex items-center gap-0.5 md:gap-1 pl-1 md:pl-1.5 border-l border-amber-300/20 text-[10px] md:text-[11px] font-bold text-amber-200 tabular-nums">
                <Star className="hud-mini-icon w-2.5 h-2.5 md:w-3.5 md:h-3.5 fill-amber-400 text-amber-300" />
                <span>{hud.scoreStars}</span>
              </div>
            )}
          </div>

          {/* Compact Gabriel HP / Downed + Special Recharge Bars */}
          <div className="hud-card-sub flex items-center gap-1 md:gap-2 rounded-md md:rounded-lg bg-[#090C15]/45 md:bg-[#161224]/75 px-1.5 py-0.5 md:px-2 md:py-1 border border-sky-300/15 md:border-sky-300/20 shadow-sm text-[9px] md:text-[10px] font-semibold">
            {hud.gabrielDowned ? (
              <div className="flex items-center gap-1 md:gap-1.5 text-rose-300">
                <span className="animate-pulse font-bold">
                  <span className="hud-mobile-label md:hidden">Gab Caído</span>
                  <span className="hud-desktop-only hidden md:inline">Gabriel Caído</span>
                </span>
                <div className="hud-gab-bar h-1 md:h-1.5 w-8 md:w-12 overflow-hidden rounded-full bg-slate-800/90 border border-amber-300/30">
                  <div
                    className="h-full bg-amber-300 transition-all duration-100"
                    style={{ width: `${Math.round(hud.gabrielReviveProgress * 100)}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-0.5 md:gap-1 text-sky-200" title="Salud de Gabriel">
                <span className="text-sky-300">Gab</span>
                <div className="hud-gab-bar h-1 md:h-1.5 w-7 md:w-14 overflow-hidden rounded-full bg-slate-800/90">
                  <div
                    className={`h-full transition-all duration-100 ${
                      hud.gabrielHp / Math.max(1, hud.gabrielMaxHp) > 0.45
                        ? 'bg-sky-400'
                        : hud.gabrielHp / Math.max(1, hud.gabrielMaxHp) > 0.25
                          ? 'bg-amber-400'
                          : 'bg-rose-500'
                    }`}
                    style={{
                      width: `${Math.round((hud.gabrielHp / Math.max(1, hud.gabrielMaxHp)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}

            <div className="hud-spec-item flex items-center gap-0.5 md:gap-1 pl-1 md:pl-1.5 border-l border-fuchsia-300/25" title="Estrella de Adviento (E)">
              <span className={hud.leslySpecialRatio >= 1 ? 'text-fuchsia-200 font-bold' : 'text-slate-400'}>
                ★E
              </span>
              <div className="hud-spec-bar h-1 md:h-1.5 w-4 md:w-8 overflow-hidden rounded-full bg-slate-800/90">
                <div
                  className={`h-full transition-all duration-100 ${
                    hud.leslySpecialRatio >= 1 ? 'bg-gradient-to-r from-fuchsia-400 to-amber-300' : 'bg-fuchsia-500/55'
                  }`}
                  style={{ width: `${Math.round(hud.leslySpecialRatio * 100)}%` }}
                />
              </div>
            </div>

            <div className="hud-spec-item flex items-center gap-0.5 md:gap-1 pl-1 md:pl-1.5 border-l border-violet-300/25" title="Lluvia Estelar (R)">
              <span className={hud.leslySpecial2Ratio >= 1 ? 'text-amber-200 font-bold' : 'text-slate-400'}>
                ✦R
              </span>
              <div className="hud-spec-bar h-1 md:h-1.5 w-4 md:w-8 overflow-hidden rounded-full bg-slate-800/90">
                <div
                  className={`h-full transition-all duration-100 ${
                    hud.leslySpecial2Ratio >= 1 ? 'bg-gradient-to-r from-violet-400 to-rose-300' : 'bg-violet-500/55'
                  }`}
                  style={{ width: `${Math.round(hud.leslySpecial2Ratio * 100)}%` }}
                />
              </div>
            </div>

            {!hud.gabrielDowned && (
              <>
                <div className="hud-spec-item flex items-center gap-0.5 md:gap-1 pl-1 md:pl-1.5 border-l border-sky-300/25" title="Juicio del Alba (Q)">
                  <span className={hud.gabrielSpecialRatio >= 1 ? 'text-amber-200 font-bold' : 'text-slate-400'}>
                    ⚔Q
                  </span>
                  <div className="hud-spec-bar h-1 md:h-1.5 w-4 md:w-8 overflow-hidden rounded-full bg-slate-800/90">
                    <div
                      className={`h-full transition-all duration-100 ${
                        hud.gabrielSpecialRatio >= 1 ? 'bg-gradient-to-r from-sky-400 to-amber-300' : 'bg-sky-500/55'
                      }`}
                      style={{ width: `${Math.round(hud.gabrielSpecialRatio * 100)}%` }}
                    />
                  </div>
                </div>

                <div className="hud-spec-item flex items-center gap-0.5 md:gap-1 pl-1 md:pl-1.5 border-l border-amber-300/25" title="Égida del Alba (F)">
                  <span className={hud.gabrielSpecial2Ratio >= 1 ? 'text-emerald-200 font-bold' : 'text-slate-400'}>
                    🛡F
                  </span>
                  <div className="hud-spec-bar h-1 md:h-1.5 w-4 md:w-8 overflow-hidden rounded-full bg-slate-800/90">
                    <div
                      className={`h-full transition-all duration-100 ${
                        hud.gabrielSpecial2Ratio >= 1 ? 'bg-gradient-to-r from-amber-400 to-emerald-300' : 'bg-amber-500/55'
                      }`}
                      style={{ width: `${Math.round(hud.gabrielSpecial2Ratio * 100)}%` }}
                    />
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Center: Compact Advent Progress / World Banner */}
        <div className="hud-progress-card flex flex-col items-center min-w-0 rounded-lg md:rounded-xl bg-[#090C15]/45 md:bg-[#161224]/75 px-2 py-0.5 md:px-3 md:py-1 border border-amber-300/15 md:border-amber-300/20 shadow-sm md:shadow-md">
          <div className="hud-progress-text flex items-center gap-1 md:gap-1.5 text-[10px] md:text-xs font-semibold text-amber-100 tracking-wide">
            <span className="tabular-nums text-amber-300">Nv.{hud.levelIndex + 1}/5</span>
            <span aria-hidden="true" className="text-amber-200/45">·</span>
            <span className="hud-zone-name truncate max-w-[74px] sm:max-w-[115px] md:max-w-none">{hud.levelName}</span>
          </div>
          <div className="hud-progress-bar mt-0.5 md:mt-1 h-1 md:h-1.5 w-16 md:w-36 overflow-hidden rounded-full bg-slate-900/80 border border-amber-200/15">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-amber-300 transition-all duration-150"
              style={{ width: `${Math.round(hud.progressRatio * 100)}%` }}
            />
          </div>
        </div>

        {/* Right: Mute & Pause */}
        <div className="hud-actions flex items-center gap-1 md:gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Activar música' : 'Silenciar'}
            className="hud-action-btn flex h-6 w-6 md:h-9 md:w-9 items-center justify-center rounded-lg md:rounded-xl border border-amber-300/20 md:border-amber-300/25 bg-[#090C15]/45 md:bg-[#161224]/80 text-amber-100 hover:bg-[#231C38] shadow-sm md:shadow-md cursor-pointer"
          >
            {muted ? (
              <VolumeX className="hud-action-icon w-3 h-3 md:w-4 md:h-4 text-rose-300" />
            ) : (
              <Volume2 className="hud-action-icon w-3 h-3 md:w-4 md:h-4 text-amber-300" />
            )}
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Pausar juego"
            className="hud-action-btn flex h-6 w-6 md:h-9 md:w-9 items-center justify-center rounded-lg md:rounded-xl border border-amber-300/20 md:border-amber-300/25 bg-[#090C15]/45 md:bg-[#161224]/80 text-amber-100 hover:bg-[#231C38] shadow-sm md:shadow-md cursor-pointer"
          >
            <Pause className="hud-action-icon w-3 h-3 md:w-4 md:h-4" />
          </button>
        </div>
      </div>

      {/* Boss Health Bar (appears only during boss fight) */}
      {hud.bossActive && (
        <div
          className={`hud-boss-card mx-auto mt-1 md:mt-2 max-w-[235px] md:max-w-md rounded-lg md:rounded-xl bg-[#090C15]/50 md:bg-[#161224]/85 px-2 py-1 md:px-3.5 md:py-2 shadow-sm md:shadow-lg border ${
            hud.bossRageTier >= 3
              ? 'border-rose-500/75'
              : hud.bossRageTier >= 2
                ? 'border-orange-400/60'
                : hud.bossRageTier >= 1
                  ? 'border-amber-400/50'
                  : 'border-rose-400/35'
          }`}
        >
          <div className="hud-boss-header flex items-center justify-between text-[10px] md:text-xs font-semibold gap-1 md:gap-2">
            <span className="font-display text-rose-200 truncate">
              {hud.bossName}
              <span className="hud-desktop-only hidden md:inline font-sans font-normal text-rose-300/90">
                {' '}· {hud.bossTitle}
              </span>
            </span>
            <div className="flex items-center gap-1 md:gap-1.5 shrink-0">
              {hud.bossRageTier > 0 && (
                <span
                  className={`hud-rage-badge rounded px-1 py-0 md:px-1.5 md:py-0.5 text-[8px] md:text-[9px] font-extrabold uppercase tracking-wider ${
                    hud.bossRageTier >= 3
                      ? 'bg-rose-600 text-white'
                      : hud.bossRageTier === 2
                        ? 'bg-orange-500/90 text-slate-950'
                        : 'bg-amber-400/90 text-slate-950'
                  }`}
                >
                  {hud.bossRageTier >= 3 ? 'Frenesí' : hud.bossRageTier === 2 ? 'Furia' : 'Ira'}
                </span>
              )}
              <span className="tabular-nums text-amber-200">
                {hud.bossHp}/{hud.bossMaxHp}
              </span>
            </div>
          </div>
          <div className="hud-boss-bar mt-0.5 md:mt-1 h-1.5 md:h-2 w-full overflow-hidden rounded-full bg-slate-900/85">
            <div
              className={`h-full transition-all duration-100 ${
                hud.bossRageTier >= 3
                  ? 'bg-gradient-to-r from-red-700 via-rose-500 to-yellow-300'
                  : 'bg-gradient-to-r from-rose-600 via-rose-500 to-amber-400'
              }`}
              style={{ width: `${bossPct}%` }}
            />
          </div>
          {hud.bossAbilityAlert && (
            <div className="hud-boss-alert mt-0.5 md:mt-1 text-center text-[9px] md:text-[11px] leading-tight font-bold text-amber-300">
              ¡{hud.bossAbilityAlert}!
            </div>
          )}
        </div>
      )}

      {/* Portal Open Prompt (appears after boss defeat) */}
      {hud.portalActive && (
        <div className="hud-portal-banner mx-auto mt-1 md:mt-2 w-fit rounded-lg md:rounded-xl border border-fuchsia-400/35 md:border-fuchsia-400/50 bg-[#090C15]/50 md:bg-[#1B1230]/90 px-2 py-0.5 md:px-3.5 md:py-1.5 shadow-sm md:shadow-lg">
          <div className="hud-portal-text flex items-center gap-1 md:gap-2 text-[10px] md:text-xs font-semibold text-fuchsia-200">
            <Sparkles className="hud-mini-icon w-3 h-3 md:w-3.5 md:h-3.5 text-amber-300 shrink-0" />
            <span>¡Portal del Alba abierto! Cruza el portal →</span>
          </div>
        </div>
      )}
    </div>
  );
};
