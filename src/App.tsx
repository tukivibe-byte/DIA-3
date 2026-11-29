import { useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { GameModals } from './components/GameModals';
import { OfflineIndicator } from './components/OfflineIndicator';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { soundManager } from './game/audio';
import { GameEngine, loadSaveData } from './game/engine';
import { HudSnapshot, SaveData } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'TITLE_MENU',
  levelIndex: 0,
  levelName: 'Bosque de Adviento',
  adventLabel: '1ª Vela de Adviento',
  lives: 3,
  maxLives: 3,
  gabrielHp: 100,
  gabrielMaxHp: 100,
  gabrielDowned: false,
  gabrielReviveProgress: 0,
  leslySpecialRatio: 1,
  leslySpecial2Ratio: 1,
  gabrielSpecialRatio: 1,
  gabrielSpecial2Ratio: 1,
  healProgress: 0,
  gabrielShieldActive: false,
  progressRatio: 0,
  checkpointReached: false,
  magicCooldownRatio: 0,
  bossActive: false,
  bossName: '',
  bossTitle: '',
  bossHp: 0,
  bossMaxHp: 1,
  bossRageTier: 0,
  bossAbilityAlert: '',
  portalActive: false,
  scoreStars: 0,
  endingFadeAlpha: 0,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [muted, setMuted] = useState<boolean>(() => soundManager.isMuted());
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(false);
  const [showTouchOnDesktop, setShowTouchOnDesktop] = useState<boolean>(false);

  useEffect(() => {
    const checkTouch = () => {
      const coarse =
        window.matchMedia('(pointer: coarse)').matches ||
        window.innerWidth <= 768 ||
        'ontouchstart' in window;
      setIsTouchDevice(coarse);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let lastSaveSyncKey = '';
    const engine = new GameEngine(canvas, (snapshot) => {
      setHud(snapshot);
      const saveSyncKey = `${snapshot.phase}|${snapshot.levelIndex}|${snapshot.portalActive}`;
      if (
        engineRef.current &&
        saveSyncKey !== lastSaveSyncKey &&
        (snapshot.phase === 'LEVEL_CLEAR' ||
          snapshot.phase === 'TITLE_MENU' ||
          snapshot.phase === 'GAME_OVER' ||
          snapshot.phase === 'FINAL_MEADOW' ||
          snapshot.portalActive)
      ) {
        lastSaveSyncKey = saveSyncKey;
        setSaveData(engineRef.current.getSaveData());
      }
    });
    engineRef.current = engine;
    engine.startLoop();

    const handleKeyDown = (e: KeyboardEvent) => {
      const eng = engineRef.current;
      if (!eng) return;

      if (e.code === 'Escape' || e.code === 'KeyP') {
        eng.togglePause();
        return;
      }

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') eng.input.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') eng.input.right = true;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') eng.input.down = true;

      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        if (!e.repeat) eng.input.jumpJustPressed = true;
        eng.input.jumpHeld = true;
        e.preventDefault();
      }

      if (e.code === 'KeyJ' || e.code === 'KeyZ' || e.code === 'Enter' || e.code === 'KeyK') {
        if (!e.repeat) eng.input.magicJustPressed = true;
        eng.input.magicHeld = true;
      }

      if (e.code === 'KeyE' || e.code === 'KeyL' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        if (!e.repeat) eng.input.specialJustPressed = true;
      }

      if (e.code === 'KeyR' || e.code === 'KeyC') {
        if (!e.repeat) eng.input.special2JustPressed = true;
      }

      if (e.code === 'KeyQ' || e.code === 'KeyU') {
        if (!e.repeat) eng.input.gabrielSpecialJustPressed = true;
      }

      if (e.code === 'KeyF' || e.code === 'KeyV') {
        if (!e.repeat) eng.input.gabrielSpecial2JustPressed = true;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const eng = engineRef.current;
      if (!eng) return;

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') eng.input.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') eng.input.right = false;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') eng.input.down = false;

      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        eng.input.jumpHeld = false;
      }

      if (e.code === 'KeyJ' || e.code === 'KeyZ' || e.code === 'Enter' || e.code === 'KeyK') {
        eng.input.magicHeld = false;
      }
    };

    const handleBlur = () => {
      engineRef.current?.clearInputs();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleToggleMute = () => {
    const nextMuted = soundManager.toggleMute();
    setMuted(nextMuted);
  };

  const showTouchControls = hud.phase === 'PLAYING' && (isTouchDevice || showTouchOnDesktop);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#0D101B] select-none">
      {/* Isolated Full-Viewport 2D Game Canvas */}
      <canvas
        ref={canvasRef}
        className="block h-full w-full touch-none"
      />

      {hud.phase === 'TITLE_MENU' && (
        <TitleScreen
          saveData={saveData}
          muted={muted}
          onPlay={() => engineRef.current?.startNewGame()}
          onContinue={(idx) => engineRef.current?.continueGame(idx)}
          onToggleMute={handleToggleMute}
        />
      )}

      <GameHUD
        hud={hud}
        muted={muted}
        onToggleMute={handleToggleMute}
        onPause={() => engineRef.current?.togglePause()}
      />

      {engineRef.current && (
        <TouchControls
          input={engineRef.current.input}
          visible={showTouchControls}
          leslySpecialRatio={hud.leslySpecialRatio}
          leslySpecial2Ratio={hud.leslySpecial2Ratio}
          gabrielSpecialRatio={hud.gabrielSpecialRatio}
          gabrielSpecial2Ratio={hud.gabrielSpecial2Ratio}
          gabrielDowned={hud.gabrielDowned}
        />
      )}

      <GameModals
        hud={hud}
        showTouchOnDesktop={showTouchOnDesktop}
        onToggleTouchOnDesktop={() => setShowTouchOnDesktop((v) => !v)}
        onResume={() => engineRef.current?.togglePause()}
        onRetryCheckpoint={() => engineRef.current?.retryFromCheckpoint()}
        onNextLevel={() => engineRef.current?.advanceNextLevel()}
        onReturnMenu={() => {
          engineRef.current?.returnToMenu();
          if (engineRef.current) setSaveData(engineRef.current.getSaveData());
        }}
      />

      <OfflineIndicator />
    </main>
  );
}
