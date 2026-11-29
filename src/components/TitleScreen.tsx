import React from 'react';
import { Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { LEVELS } from '../game/levels';
import { SaveData } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  saveData: SaveData;
  muted: boolean;
  onPlay: () => void;
  onContinue: (levelIdx?: number) => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  saveData,
  muted,
  onPlay,
  onContinue,
  onToggleMute,
}) => {
  const hasProgress = saveData.unlockedLevel > 0 || saveData.checkpointReached || saveData.completedGame;

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6 pointer-events-none">
      {/* Top Bar: Audio & PWA Install */}
      <div className="flex items-center justify-between gap-4 pointer-events-auto">
        <PWAInstallButton />
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Activar música y sonido' : 'Silenciar música y sonido'}
          className="ml-auto inline-flex items-center gap-2 rounded-lg border border-amber-300/35 bg-[#161224]/85 px-3.5 py-2 text-xs font-semibold text-amber-100 hover:bg-[#231C38] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-lg"
        >
          {muted ? (
            <>
              <VolumeX className="w-4 h-4 text-rose-300" />
              <span>Silencio</span>
            </>
          ) : (
            <>
              <Volume2 className="w-4 h-4 text-amber-300" />
              <span>Música</span>
            </>
          )}
        </button>
      </div>

      {/* Upper-Center Fairytale Title Lockup (keeps lower live game world completely unobstructed!) */}
      <div className="mx-auto mb-auto mt-2 sm:mt-4 flex max-w-xl flex-col items-center text-center pointer-events-auto rounded-2xl border border-amber-300/25 bg-[#141022]/68 px-5 py-5 sm:px-8 sm:py-6 shadow-[0_16px_48px_rgba(0,0,0,0.65)]">
        <svg
          className="mb-2 h-11 w-11 sm:h-13 sm:w-13 drop-shadow-[0_0_16px_rgba(251,191,36,0.6)]"
          viewBox="0 0 80 80"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="40" cy="40" r="34" stroke="#FCD34D" strokeOpacity="0.45" strokeWidth="1.5" />
          <path
            d="M40 8L46.5 33.5L72 40L46.5 46.5L40 72L33.5 46.5L8 40L33.5 33.5L40 8Z"
            fill="#FBBF24"
          />
          <path
            d="M40 49C40 49 30 42.5 30 35.5C30 31.8 33 29 36.5 29C38.4 29 39.6 30.1 40 31C40.4 30.1 41.6 29 43.5 29C47 29 50 31.8 50 35.5C50 42.5 40 49 40 49Z"
            fill="#E11D48"
            stroke="#FEF3C7"
            strokeWidth="1.5"
          />
        </svg>

        <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-wide text-amber-100 drop-shadow-[0_3px_12px_rgba(0,0,0,0.9)] text-balance">
          El Sendero de Adviento
        </h1>
        <p className="mt-1 font-display text-base sm:text-xl font-semibold tracking-wider text-amber-300">
          Lesly y Gabriel
        </p>

        {/* Hero Action Buttons */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {hasProgress ? (
            <>
              <button
                type="button"
                onClick={() => onContinue()}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 px-6 py-3 text-sm sm:text-base font-bold text-slate-950 shadow-[0_6px_24px_rgba(245,158,11,0.45)] hover:from-amber-400 hover:to-amber-300 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-slate-950" />
                <span>Play · Nivel {saveData.currentLevel + 1}</span>
              </button>
              <button
                type="button"
                onClick={onPlay}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-200/35 bg-[#1D1730]/90 px-4 py-3 text-xs sm:text-sm font-semibold text-amber-100 hover:bg-[#2A2245] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 text-amber-300" />
                <span>Nueva Aventura</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onPlay}
              className="inline-flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 px-9 py-3 text-base font-bold text-slate-950 shadow-[0_6px_24px_rgba(245,158,11,0.45)] hover:from-amber-400 hover:to-amber-300 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-slate-950" />
              <span>Play</span>
            </button>
          )}
        </div>

        {/* Unlocked Reinos selector when progress exists */}
        {saveData.unlockedLevel > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
            {LEVELS.map((lvl, idx) => {
              const unlocked = idx <= saveData.unlockedLevel;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onContinue(idx)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    unlocked
                      ? 'border border-amber-300/35 bg-[#1B152C]/85 text-amber-100 hover:bg-amber-500/25 cursor-pointer'
                      : 'border border-slate-700/40 bg-[#141022]/50 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {idx + 1}. {lvl.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Single flat control hint line */}
      <div className="mx-auto rounded-lg bg-[#141022]/70 px-3.5 py-1.5 text-center text-[11px] sm:text-xs text-amber-100/90 tracking-wide">
        <span className="hidden sm:inline">
          A / D Mover · S Agachar · Espacio Saltar · J Magia · E / R Especiales Lesly · Q / F Especiales Gabriel · Esc Pausa
        </span>
        <span className="sm:hidden">
          Toca Play para comenzar · Gabriel y Carbón luchan contigo
        </span>
      </div>
    </div>
  );
};
