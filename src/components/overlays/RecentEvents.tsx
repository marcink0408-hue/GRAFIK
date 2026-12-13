import React from 'react';
import { Heart, Users, Bell, Share2 } from 'lucide-react';

/**
 * RecentEvents – pasek z ikoną serca + 4 kropkami (recent events).
 * Ikony: heart, people, bell, share.
 */

const events = [
  { icon: Heart, label: 'FOLLOW', color: '#ff003c' },
  { icon: Users, label: 'RAID', color: '#ff4d55' },
  { icon: Bell, label: 'DONATION', color: '#ff0055' },
  { icon: Share2, label: 'SHARE', color: '#cc002e' },
];

export const RecentEvents = (): React.JSX.Element => {

  return (
    <div
      id="recent-events"
      className="relative w-full h-full flex flex-col items-center justify-center p-4"
      style={{ backgroundColor: 'var(--plasma-bg, #050505)' }}
    >
      <div
        className="relative z-10 flex flex-col items-center justify-center w-full h-full max-w-[320px] border border-red-500/50 rounded-xl bg-black/60 backdrop-blur-sm shadow-plasma-red overflow-hidden p-4"
        style={{ borderColor: 'var(--plasma-primary, #ff003c)' }}
      >
        <h3 className="text-xs font-bold text-red-400 tracking-widest uppercase mb-4">RECENT EVENTS</h3>

        <div className="flex justify-between w-full">
          {events.map((ev) => (
            <div key={ev.label} className="flex flex-col items-center gap-2">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center border border-red-500/30 shadow-[0_0_10px_rgba(255,0,60,0.4)]`}
                style={{ borderColor: 'var(--plasma-primary, #ff003c)', backgroundColor: 'rgba(255,0,60,0.1)' }}
              >
                <ev.icon className="w-5 h-5 text-red-400" />
              </div>
              <span className="text-[10px] font-mono text-gray-400 uppercase">{ev.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default RecentEvents;