import React from 'react';
import { Calendar, User, Mail, Share2 } from 'lucide-react';

/**
 * ButtonPanel – cztery przyciski na dole prawej strony:
 * SCHEDULE, ABOUT ME, CONTACT, SOCIAL MEDIA.
 */

const buttons = [
  { label: 'SCHEDULE', icon: Calendar },
  { label: 'ABOUT ME', icon: User },
  { label: 'CONTACT', icon: Mail },
  { label: 'SOCIAL MEDIA', icon: Share2 },
];

export const ButtonPanel = (): React.JSX.Element => {

  return (
    <div
      id="button-panel"
      className="relative w-full h-full flex flex-col items-center justify-center p-4"
      style={{ backgroundColor: 'var(--plasma-bg, #050505)' }}
    >
      <div
        className="relative z-10 flex flex-col items-center justify-center w-full h-full max-w-[320px] border border-red-500/50 rounded-xl bg-black/60 backdrop-blur-sm shadow-plasma-red overflow-hidden p-4"
        style={{ borderColor: 'var(--plasma-primary, #ff003c)' }}
      >
        <h3 className="text-xs font-bold text-red-400 tracking-widest uppercase mb-4">QUICK LINKS</h3>

        <div className="grid grid-cols-2 gap-3 w-full">
          {buttons.map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.label}
                className="flex flex-col items-center justify-center gap-2 p-3 border border-red-500/40 rounded-lg bg-black/50 hover:bg-red-500/10 hover:border-red-500/60 transition-all duration-200 group"
                style={{ borderColor: 'var(--plasma-primary, #ff003c)' }}
              >
                <Icon className="w-5 h-5 text-red-400 group-hover:text-white transition-colors" />
                <span className="text-xs font-bold text-red-300 group-hover:text-white uppercase tracking-wider">
                  {btn.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default ButtonPanel;