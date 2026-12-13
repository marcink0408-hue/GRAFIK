import React from 'react';
import { Play, Mic, Bell } from 'lucide-react';
import { PlasmaParticle } from '@/components/ui/PlasmaParticle';
import { GlowEffect } from '@/components/ui/GlowEffect';
import type { OverlayConfig } from '@/types';

/**
 * StreamStarting – główny ekran startowy "STREAM IS STARTING".
 * Duży ekran 16:9 z napisem, ikonami i efektami plasma w tle.
 */
interface StreamStartingProps {
  config: OverlayConfig;
}

export const StreamStarting = ({ config }: StreamStartingProps): React.JSX.Element => {
  const { streamerName, streamStartingText, primaryRed, glowRed, neonRed, particleCount } = config;

  // Generujemy losowe pozycje cząsteczek
  const particles = Array.from({ length: particleCount }, (_, i) => (
    <PlasmaParticle
      key={i}
      x={Math.random() * 100}
      y={Math.random() * 100}
      color={i % 2 === 0 ? primaryRed : neonRed}
      size={2 + Math.random() * 6}
      duration={3 + Math.random() * 4}
      delay={Math.random() * 2}
    />
  ));

  return (
    <div
      id="stream-starting"
      className="relative w-full h-full flex flex-col items-center justify-center p-4"
      style={{
        backgroundColor: 'var(--plasma-bg, #050505)',
        color: 'var(--plasma-neon, #ff0055)',
      }}
    >
      {/* Tło z poświatami */}
      <GlowEffect color={primaryRed} className="top-1/4 left-1/4 -z-10" />
      <GlowEffect color={neonRed} className="bottom-1/4 right-1/4 -z-10" style={{ opacity: '0.4' }} />
      <GlowEffect color={glowRed} className="top-1/2 left-1/2 -z-10 transform -translate-x-1/2 -translate-y-1/2" style={{ opacity: '0.3', width: '500px', height: '500px' }} />

      {/* Ramka neonowa */}
      <div className="relative z-10 flex flex-col items-center justify-center w-full h-full max-w-[900px] max-h-[506px] border border-red-500/50 rounded-xl bg-black/60 backdrop-blur-sm p-8 shadow-plasma-red-strong overflow-hidden">
        {/* Abstrakcyjne smugi energii */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-red-500 to-transparent opacity-60 animate-plasma-streak" style={{ animationDelay: '0s' }} />
          <div className="absolute top-0 right-0 h-full w-[2px] bg-gradient-to-b from-transparent via-red-500 to-transparent opacity-60 animate-plasma-streak" style={{ animationDelay: '1s' }} />
          <div className="absolute bottom-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-red-500 to-transparent opacity-60 animate-plasma-streak" style={{ animationDelay: '2s' }} />
          <div className="absolute bottom-0 right-0 h-full w-[2px] bg-gradient-to-b from-transparent via-red-500 to-transparent opacity-60 animate-plasma-streak" style={{ animationDelay: '3s' }} />
        </div>

        {/* Cząsteczki plasma */}
        <div className="absolute inset-0 pointer-events-none">{particles}</div>

        {/* Nagłówek pakietu */}
        <div className="flex items-center gap-3 mb-8">
          <div className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
          <h1 className="text-xl font-bold text-white tracking-widest uppercase">STREAM PACKAGE</h1>
          <span className="text-red-400 font-mono text-sm">RED PLASMA</span>
        </div>

        {/* Główny napis */}
        <div className="text-center mb-8">
          <h2 className="text-5xl md:text-7xl font-black text-white tracking-tighter drop-shadow-[0_0_15px_rgba(255,0,60,0.8)] italic">
            {streamStartingText}
          </h2>
          <div className="mt-4 h-[4px] w-32 bg-red-500 rounded-full shadow-[0_0_15px_rgba(255,0,60,0.8)] mx-auto" />
        </div>

        {/* Ikony statusu */}
        <div className="flex items-center justify-center gap-6 text-red-300">
          <div className="flex items-center gap-2">
            <Play className="w-6 h-6" />
            <span className="text-sm font-medium">GET READY</span>
          </div>
          <div className="w-px h-6 bg-red-500/40 mx-2" />
          <div className="flex items-center gap-2">
            <Mic className="w-6 h-6" />
            <span className="text-sm font-medium">MIC CHECK</span>
          </div>
          <div className="w-px h-6 bg-red-500/40 mx-2" />
          <div className="flex items-center gap-2">
            <Bell className="w-6 h-6" />
            <span className="text-sm font-medium">NOTIFY ME</span>
          </div>
        </div>

        {/* Streamer name */}
        <div className="mt-10 text-sm text-gray-400 font-mono tracking-widest animate-pulse">
          {streamerName.toUpperCase()}
        </div>
      </div>
    </div>
  );
};

export default StreamStarting;