import React from 'react';
import type { OverlayConfig } from '@/types';

/**
 * GameplayFrame – duża ramka na środek ekranu z transparentnym obszarem na grę.
 * Proporcje 16:9, neonowa ramka, napis "GAMEPLAY" na górze.
 */
interface GameplayFrameProps {
  config: OverlayConfig;
}

export const GameplayFrame = ({ config }: GameplayFrameProps): React.JSX.Element => {
  const { glowIntensity } = config;

  return (
    <div
      id="gameplay-frame"
      className="relative w-full h-full flex flex-col items-center justify-center p-4"
      style={{ backgroundColor: 'var(--plasma-bg, #050505)' }}
    >
      <div
        className="relative z-10 flex flex-col items-center justify-center w-full h-full max-w-[640px] max-h-[360px] border-2 border-red-500/60 rounded-lg bg-transparent shadow-plasma-red-strong overflow-hidden"
        style={{
          borderColor: 'var(--plasma-primary, #ff003c)',
          boxShadow: `var(--plasma-glow-shadow, 0 0 30px rgba(255, 0, 60, ${glowIntensity}))`,
        }}
      >
        {/* Górny pasek z napisem GAMEPLAY */}
        <div className="absolute top-0 left-0 right-0 h-8 bg-black/80 flex items-center justify-between px-4 border-b border-red-500/30 z-20">
          <span className="text-xs font-bold text-red-400 tracking-widest uppercase">GAMEPLAY</span>
          <div className="flex gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
            <div className="w-1.5 h-1.5 rounded-full bg-red-400/60" />
            <div className="w-1.5 h-1.5 rounded-full bg-red-400/40" />
          </div>
        </div>

        {/* Przezroczysty obszar na grę */}
        <div className="relative z-0 flex items-center justify-center w-full h-full bg-black/10 backdrop-blur-sm">
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="text-center opacity-30">
              <p className="text-xs font-mono text-red-500/60 mb-2">NO SIGNAL</p>
              <div className="flex items-center justify-center gap-1">
                <div className="w-2 h-2 rounded-full bg-red-500/40 animate-pulse" />
                <div className="w-2 h-2 rounded-full bg-red-500/40 animate-pulse" style={{ animationDelay: '0.2s' }} />
                <div className="w-2 h-2 rounded-full bg-red-500/40 animate-pulse" style={{ animationDelay: '0.4s' }} />
              </div>
            </div>
          </div>
          {/* Ramka wewnętrzna */}
          <div className="absolute inset-1 border border-red-500/20 rounded-lg pointer-events-none" />
        </div>
      </div>

      {/* Dolny pasek info */}
      <div className="mt-2 flex w-full max-w-[640px] justify-between items-center px-2">
        <span className="text-[10px] text-gray-500 font-mono">SCENE: MAIN</span>
        <span className="text-[10px] text-gray-500 font-mono">FPS: 60</span>
        <span className="text-[10px] text-gray-500 font-mono">BITRATE: 6000 KBPS</span>
      </div>
    </div>
  );
};

export default GameplayFrame;