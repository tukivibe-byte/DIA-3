import React from 'react';
import { Home, Play, RotateCcw, Sparkles } from 'lucide-react';
import { LEVELS } from '../game/levels';
import { HudSnapshot } from '../game/types';

interface GameModalsProps {
  hud: HudSnapshot;
  showTouchOnDesktop: boolean;
  onToggleTouchOnDesktop: () => void;
  onResume: () => void;
  onRetryCheckpoint: () => void;
  onNextLevel: () => void;
  onReturnMenu: () => void;
}

export const GameModals: React.FC<GameModalsProps> = ({
  hud,
  showTouchOnDesktop,
  onToggleTouchOnDesktop,
  onResume,
  onRetryCheckpoint,
  onNextLevel,
  onReturnMenu,
}) => {
  if (hud.phase === 'PAUSED') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
        <div className="w-full max-w-sm rounded-2xl border border-amber-300/35 bg-[#161224] p-6 text-center shadow-2xl">
          <h2 className="font-display text-2xl font-bold text-amber-200">Juego en Pausa</h2>
          <p className="mt-1 text-xs text-amber-100/75">
            Nivel {hud.levelIndex + 1} · {hud.levelName}
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>Continuar</span>
            </button>

            <button
              type="button"
              onClick={onRetryCheckpoint}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-200/30 bg-[#221B36] py-2.5 text-sm font-semibold text-amber-100 hover:bg-[#2E2548] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-amber-300" />
              <span>Reiniciar desde Checkpoint</span>
            </button>

            <button
              type="button"
              onClick={onToggleTouchOnDesktop}
              className="hidden md:inline-flex items-center justify-center gap-2 rounded-xl border border-amber-200/20 bg-[#110D1C] py-2.5 text-xs font-medium text-amber-100/80 hover:bg-[#1E1730] transition-colors cursor-pointer"
            >
              <span>{showTouchOnDesktop ? 'Ocultar botones táctiles' : 'Mostrar botones táctiles'}</span>
            </button>

            <button
              type="button"
              onClick={onReturnMenu}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-200/20 py-2.5 text-sm font-medium text-amber-100/80 hover:bg-[#231C38] transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Volver al Menú</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase === 'LEVEL_CLEAR') {
    const nextLevel = LEVELS[hud.levelIndex + 1];
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
        <div className="w-full max-w-md rounded-2xl border border-amber-300/40 bg-[#161224] p-6 text-center shadow-2xl">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/20 border border-amber-300/45">
            <Sparkles className="w-6 h-6 text-amber-300" />
          </div>
          <h2 className="font-display text-2xl font-bold text-amber-200">
            ¡{hud.bossName} Derrotado!
          </h2>
          <p className="mt-2 text-sm text-amber-50/90">
            Has encendido la <strong>{hud.adventLabel}</strong>. Tu progreso se ha guardado automáticamente.
          </p>
          {nextLevel && (
            <p className="mt-2 text-xs text-amber-300/90">
              Siguiente destino: {nextLevel.name}
            </p>
          )}

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onNextLevel}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 py-3 text-sm font-bold text-slate-950 hover:from-amber-400 hover:to-amber-300 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>Continuar al Nivel {hud.levelIndex + 2}</span>
            </button>
            <button
              type="button"
              onClick={onReturnMenu}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-200/20 py-2.5 text-sm font-medium text-amber-100/80 hover:bg-[#231C38] transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Volver al Menú</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase === 'GAME_OVER') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
        <div className="w-full max-w-sm rounded-2xl border border-rose-400/40 bg-[#161224] p-6 text-center shadow-2xl">
          <h2 className="font-display text-2xl font-bold text-rose-200">Lesly ha caído</h2>
          <p className="mt-2 text-sm text-amber-100/80">
            Gabriel y Carbón permanecen a tu lado para intentarlo de nuevo.
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onRetryCheckpoint}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>
                {hud.checkpointReached ? 'Volver al último Checkpoint' : 'Reintentar Nivel'}
              </span>
            </button>
            <button
              type="button"
              onClick={onReturnMenu}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-200/20 py-2.5 text-sm font-medium text-amber-100/80 hover:bg-[#231C38] transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Volver al Menú</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase === 'ENDING_MESSAGE') {
    return (
      <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-black p-6 text-center">
        <div className="max-w-lg flex flex-col items-center">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full border border-amber-300/35 bg-amber-500/10 shadow-[0_0_30px_rgba(251,191,36,0.28)]">
            <Sparkles className="w-6 h-6 text-amber-300" />
          </div>
          <p className="font-display text-xl sm:text-3xl leading-relaxed font-semibold text-amber-100 drop-shadow-[0_0_24px_rgba(251,191,36,0.35)] text-balance">
            Espero y te haya gustado, mi amor, próximamente la versión mejorada
          </p>
          <button
            type="button"
            onClick={onReturnMenu}
            className="mt-8 inline-flex items-center justify-center gap-2 rounded-xl border border-amber-300/40 bg-amber-500/15 px-7 py-3 text-sm font-semibold text-amber-100 hover:bg-amber-500/30 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4 text-amber-300" />
            <span>Volver al Menú</span>
          </button>
        </div>
      </div>
    );
  }

  return null;
};
