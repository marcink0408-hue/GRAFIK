import React from 'react';
import type { OverlayConfig } from '@/types';

type FrameSize = '16:9' | '4:3' | '9:16';

/**
 * AspectRatioFrame – uniwersalna ramka o zadanych proporcjach.
 * Służy do wyświetlania dodatkowych źródeł na prawym panelu.
 */
interface AspectRatioFrameProps {
  config: OverlayConfig;
  ratio: FrameSize;
  label: string;
}

const ratioStyles: Record<FrameSize, { w: string; h: string }> = {
  '16:9': { w: 'w-full', h: 'h-[calc(100%*9/16)]' },
  '4:3': { w: 'w-full', h: 'h-[calc(100%*3/4)]' },
  '9:16': { w: 'w-[calc(100%*9/16)]', h: 'h-full' },
};

export const AspectRatioFrame = ({
  ratio,
  label,
}: AspectRatioFrameProps): React.JSX.Element => {
  const { w, h } = ratioStyles[ratio];

  return (
    <div
      id={`frame-${ratio.replace(':', '-')}`}
      className="relative w-full h-full flex items-center justify-center p-2"
      style={{ backgroundColor: 'var(--plasma-bg, #050505)' }}
    >
      <div
        className={`relative z-10 flex flex-col items-center justify-center ${w} ${h} border border-red-500/50 rounded-lg bg-black/40 backdrop-blur-sm shadow-plasma-red overflow-hidden`}
        style={{ borderColor: 'var(--plasma-primary, #ff003c)' }}
      >
        <div className="absolute top-0 left-0 right-0 h-5 bg-black/80 flex items-center justify-between px-2 border-b border-red-500/30 z-20">
          <span className="text-[10px] font-bold text-red-400 tracking-widest uppercase">{label}</span>
          <div className="w-1.5 h-1.5 rounded-full bg-red-400/60" />
        </div>

        <div className="relative z-0 flex items-center justify-center w-full h-full bg-black/20 backdrop-blur-sm">
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <p className="text-[10px] font-mono text-red-500/60">PLACEHOLDER</p>
          </div>
          <div className="absolute inset-1 border border-red-500/20 rounded pointer-events-none" />
        </div>
      </div>
    </div>
  );
};

export default AspectRatioFrame;