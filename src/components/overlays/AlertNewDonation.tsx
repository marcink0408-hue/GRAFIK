import React from 'react';
import { Gift } from 'lucide-react';
import type { OverlayConfig } from '@/types';

/**
 * AlertNewDonation – powiadomienie o nowej donacji.
 * Neonowa karta z ikoną serca/prezentu, nazwą i kwotą.
 */
interface AlertNewDonationProps {
  config: OverlayConfig;
}

export const AlertNewDonation = ({ config }: AlertNewDonationProps): React.JSX.Element => {
  const { donationName, donationAmount } = config;

  return (
    <div
      id="alert-donation"
      className="relative w-full h-full flex flex-col items-center justify-center p-4"
      style={{ backgroundColor: 'var(--plasma-bg, #050505)' }}
    >
      <div
        className="relative z-10 flex flex-col items-center justify-center w-full h-full max-w-[320px] border border-red-500/50 rounded-xl bg-black/60 backdrop-blur-sm shadow-plasma-red-strong overflow-hidden p-6"
        style={{ borderColor: 'var(--plasma-primary, #ff003c)' }}
      >
        <div className="flex items-center gap-3 mb-4">
          <div className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
          <h3 className="text-xs font-bold text-red-400 tracking-widest uppercase">NEW DONATION</h3>
        </div>

        <div className="flex items-center gap-4 mb-4">
          <div className="relative w-16 h-16 rounded-full border-2 border-red-500 overflow-hidden shadow-[0_0_15px_rgba(255,0,60,0.6)]">
            <div className="w-full h-full bg-red-900/30 flex items-center justify-center">
              <Gift className="w-8 h-8 text-red-400" />
            </div>
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold text-white">{donationName}</p>
            <p className="text-[10px] text-gray-400 font-mono">wsparł/a stream</p>
          </div>
        </div>

        <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-red-500 to-transparent mx-4" />
        <div className="text-2xl font-black text-red-400 drop-shadow-[0_0_10px_rgba(255,0,60,0.8)]">
          {donationAmount}
        </div>
        <p className="text-[11px] text-gray-500 font-mono mt-2">DZIĘKUJEMY!</p>
      </div>
    </div>
  );
};

export default AlertNewDonation;