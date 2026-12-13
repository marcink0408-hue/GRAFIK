import React from 'react';

/**
 * SmallFrame – mała ramka 16:9 (np. na kamerę / facecam).
 * Pozioma, mniejsza wersja ramki GAMEPLAY.
 */
export const SmallFrame = (): React.JSX.Element => {

  return (
    <div
      id="small-frame"
      className="relative w-full h-full flex flex-col items-center justify-center p-4"
      style={{ backgroundColor: 'var(--plasma-bg, #050505)' }}
    >
      <div
        className="relative z-10 flex flex-col items-center justify-center w-full h-full max-w-[320px] max-h-[180px] border border-red-500/50 rounded-lg bg-black/40 backdrop-blur-sm shadow-plasma-red overflow-hidden"
        style={{ borderColor: 'var(--plasma-primary, #ff003c)' }}
      >
        <div className="absolute top-0 left-0 right-0 h-6 bg-black/80 flex items-center justify-between px-3 border-b border-red-500/30 z-20">
          <span className="text-[10px] font-bold text-red-400 tracking-widest uppercase">CAM</span>
          <div className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
        </div>

        <div className="relative z-0 flex items-center justify-center w-full h-full bg-black/20 backdrop-blur-sm">
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <p className="text-[10px] font-mono text-red-500/60">CAMERA OFFLINE</p>
          </div>
          <div className="absolute inset-1 border border-red-500/20 rounded pointer-events-none" />
        </div>
      </div>
    </div>
  );
};

export default SmallFrame;