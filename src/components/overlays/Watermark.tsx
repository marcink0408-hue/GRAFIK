import React from 'react';
import type { OverlayConfig } from '@/types';

/**
 * Watermark – logo / znak wodny "SYLPH VISUALS" w lewym dolnym rogu.
 */
interface WatermarkProps {
  config: OverlayConfig;
}

export const Watermark = ({ config }: WatermarkProps): React.JSX.Element => {
  const { streamerName } = config;

  return (
    <div
      id="watermark"
      className="relative w-full h-full flex items-end justify-start p-4"
      style={{ backgroundColor: 'var(--plasma-bg, #050505)' }}
    >
      <div
        className="relative z-10 flex items-center gap-2 px-3 py-1.5 border border-red-500/40 rounded-lg bg-black/60 backdrop-blur-sm shadow-plasma-red"
        style={{ borderColor: 'var(--plasma-primary, #ff003c)' }}
      >
        <div className="w-3 h-3 rounded-full bg-red-400 animate-pulse" />
        <div>
          <p className="text-xs font-bold text-white">{streamerName}</p>
          <p className="text-[10px] text-red-400 font-mono uppercase tracking-wider">RED PLASMA</p>
        </div>
      </div>
    </div>
  );
};

export default Watermark;