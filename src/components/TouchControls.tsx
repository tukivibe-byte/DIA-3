import React, { useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Shield, Sparkles, Star, Swords, Wand2 } from 'lucide-react';
import { InputState } from '../game/types';

interface TouchControlsProps {
  input: InputState;
  visible: boolean;
  leslySpecialRatio: number;
  leslySpecial2Ratio: number;
  gabrielSpecialRatio: number;
  gabrielSpecial2Ratio: number;
  gabrielDowned: boolean;
}

interface TouchButtonProps {
  label: string;
  onPressStart: () => void;
  onPressEnd: () => void;
  children: React.ReactNode;
  accent?: 'amber' | 'rose' | 'neutral' | 'violet' | 'sky';
  compact?: boolean;
  disabled?: boolean;
}

const TouchButton: React.FC<TouchButtonProps> = ({
  label,
  onPressStart,
  onPressEnd,
  children,
  accent = 'neutral',
  compact = false,
  disabled = false,
}) => {
  const [pressed, setPressed] = useState(false);

  const restClass =
    accent === 'rose'
      ? 'bg-[#0D101B]/45 border-rose-300/30 text-rose-100'
      : accent === 'amber'
        ? 'bg-[#0D101B]/45 border-amber-300/35 text-amber-100'
        : accent === 'violet'
          ? 'bg-[#1D1030]/55 border-fuchsia-300/45 text-amber-200'
          : accent === 'sky'
            ? 'bg-[#0D1A2B]/55 border-sky-300/45 text-sky-200'
            : 'bg-[#0D101B]/45 border-slate-200/25 text-slate-100';

  const activeClass =
    accent === 'rose'
      ? 'bg-rose-500/65 border-rose-200 text-white scale-95'
      : accent === 'amber'
        ? 'bg-amber-500/65 border-amber-200 text-slate-950 scale-95'
        : accent === 'violet'
          ? 'bg-fuchsia-500/70 border-amber-200 text-white scale-95'
          : accent === 'sky'
            ? 'bg-sky-500/70 border-amber-200 text-white scale-95'
            : 'bg-slate-200/35 border-amber-200/75 text-white scale-95';

  const sizeClass = compact ? 'w-10 h-10 md:w-11 md:h-11' : 'w-12 h-12 md:w-13 md:h-13';

  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={(e) => {
        e.preventDefault();
        if (disabled) return;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        setPressed(true);
        onPressStart();
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        setPressed(false);
        onPressEnd();
      }}
      onPointerCancel={() => {
        setPressed(false);
        onPressEnd();
      }}
      onLostPointerCapture={() => {
        setPressed(false);
        onPressEnd();
      }}
      onContextMenu={(e) => e.preventDefault()}
      className={`relative touch-none select-none flex items-center justify-center ${sizeClass} rounded-full border transition-transform duration-75 ${
        disabled ? 'opacity-45 bg-[#0D101B]/35 border-slate-500/25 text-slate-400' : pressed ? activeClass : restClass
      }`}
    >
      {children}
    </button>
  );
};

export const TouchControls: React.FC<TouchControlsProps> = ({
  input,
  visible,
  leslySpecialRatio,
  leslySpecial2Ratio,
  gabrielSpecialRatio,
  gabrielSpecial2Ratio,
  gabrielDowned,
}) => {
  if (!visible) return null;

  const leslyReady = leslySpecialRatio >= 1;
  const lesly2Ready = leslySpecial2Ratio >= 1;
  const gabrielReady = !gabrielDowned && gabrielSpecialRatio >= 1;
  const gabriel2Ready = !gabrielDowned && gabrielSpecial2Ratio >= 1;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-3.5 sm:px-6 pointer-events-none touch-none select-none"
      style={{ paddingBottom: 'max(0.85rem, env(safe-area-inset-bottom))' }}
    >
      {/* Left Cluster: Left, Crouch/Slide, Right */}
      <div className="flex items-center gap-2 pointer-events-auto">
        <TouchButton
          label="Mover a la izquierda"
          onPressStart={() => {
            input.left = true;
          }}
          onPressEnd={() => {
            input.left = false;
          }}
        >
          <ArrowLeft className="w-5 h-5" />
        </TouchButton>

        <TouchButton
          label="Agachar o deslizar"
          onPressStart={() => {
            input.down = true;
          }}
          onPressEnd={() => {
            input.down = false;
          }}
        >
          <ArrowDown className="w-5 h-5" />
        </TouchButton>

        <TouchButton
          label="Mover a la derecha"
          onPressStart={() => {
            input.right = true;
          }}
          onPressEnd={() => {
            input.right = false;
          }}
        >
          <ArrowRight className="w-5 h-5" />
        </TouchButton>
      </div>

      {/* Right Cluster: Rechargeable Specials (top row) + Magic & Jump (bottom row) */}
      <div className="flex flex-col items-end gap-2 pointer-events-auto">
        <div className="flex items-center gap-1.5">
          <TouchButton
            label="Especial de Lesly: Estrella de Adviento"
            accent="violet"
            compact
            disabled={!leslyReady}
            onPressStart={() => {
              input.specialJustPressed = true;
            }}
            onPressEnd={() => {}}
          >
            <Star className={`w-4 h-4 ${leslyReady ? 'fill-amber-300 text-amber-200' : ''}`} />
          </TouchButton>

          <TouchButton
            label="Especial 2 de Lesly: Lluvia Estelar"
            accent="rose"
            compact
            disabled={!lesly2Ready}
            onPressStart={() => {
              input.special2JustPressed = true;
            }}
            onPressEnd={() => {}}
          >
            <Wand2 className={`w-4 h-4 ${lesly2Ready ? 'text-fuchsia-200' : ''}`} />
          </TouchButton>

          <TouchButton
            label="Especial de Gabriel: Juicio del Alba"
            accent="sky"
            compact
            disabled={!gabrielReady}
            onPressStart={() => {
              input.gabrielSpecialJustPressed = true;
            }}
            onPressEnd={() => {}}
          >
            <Swords className="w-4 h-4" />
          </TouchButton>

          <TouchButton
            label="Especial 2 de Gabriel: Égida del Alba"
            accent="amber"
            compact
            disabled={!gabriel2Ready}
            onPressStart={() => {
              input.gabrielSpecial2JustPressed = true;
            }}
            onPressEnd={() => {}}
          >
            <Shield className={`w-4 h-4 ${gabriel2Ready ? 'text-amber-200' : ''}`} />
          </TouchButton>
        </div>

        <div className="flex items-center gap-2.5">
          <TouchButton
            label="Lanzar magia"
            accent="rose"
            onPressStart={() => {
              input.magicHeld = true;
              input.magicJustPressed = true;
            }}
            onPressEnd={() => {
              input.magicHeld = false;
            }}
          >
            <Sparkles className="w-5 h-5" />
          </TouchButton>

          <TouchButton
            label="Saltar"
            accent="amber"
            onPressStart={() => {
              input.jumpHeld = true;
              input.jumpJustPressed = true;
            }}
            onPressEnd={() => {
              input.jumpHeld = false;
            }}
          >
            <ArrowUp className="w-5 h-5" />
          </TouchButton>
        </div>
      </div>
    </div>
  );
};
