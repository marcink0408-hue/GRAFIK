import React from 'react';
import { MessageSquare } from 'lucide-react';

/**
 * LiveChat – pionowy panel czatu na żywo.
 * Lista wiadomości z awatarami i neonowymi akcentami.
 */

const chatMessages = [
  { user: 'GraczPro22', msg: 'Dobry stream! 🔥', time: '14:02' },
  { user: 'KrewPlazmy', msg: 'Czekam na początek!', time: '14:01' },
  { user: 'NeonQueen', msg: 'Lubię ten motyw kolorystyczny', time: '14:00' },
  { user: 'StreamFan', msg: 'Trzymaj kciuki!', time: '13:59' },
  { user: 'RedPlasmaFan', msg: 'Dołączam do wspólnego oglądania', time: '13:58' },
];

export const LiveChat = (): React.JSX.Element => {

  return (
    <div
      id="live-chat"
      className="relative w-full h-full flex flex-col items-center justify-center p-4"
      style={{ backgroundColor: 'var(--plasma-bg, #050505)' }}
    >
      <div
        className="relative z-10 flex flex-col h-full w-full max-w-[320px] border border-red-500/50 rounded-xl bg-black/60 backdrop-blur-sm shadow-plasma-red overflow-hidden flex-col"
        style={{ borderColor: 'var(--plasma-primary, #ff003c)' }}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-red-500/30 bg-black/80">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-red-400" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">LIVE CHAT</h3>
          </div>
          <span className="text-[10px] text-red-400 font-mono">ONLINE</span>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar p-3 space-y-3">
          {chatMessages.map((msg, i) => (
            <div key={i} className="flex gap-2">
              <div className="w-6 h-6 rounded-full bg-red-900/40 border border-red-500/30 flex items-center justify-center">
                <span className="text-[10px] font-bold text-red-400">{msg.user.charAt(0)}</span>
              </div>
              <div className="flex-1">
                <p className="text-xs font-bold text-red-300">{msg.user}</p>
                <p className="text-[11px] text-gray-300 leading-snug">{msg.msg}</p>
                <span className="text-[9px] text-gray-600 font-mono">{msg.time}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="px-3 py-2 border-t border-red-500/20 bg-black/60">
          <div className="relative">
            <input
              type="text"
              placeholder="Wpisz wiadomość..."
              className="w-full bg-black/40 border border-red-500/30 rounded px-3 py-2 text-xs text-white placeholder-gray-600 focus:ring-1 focus:ring-red-500 outline-none"
            />
            <button className="absolute right-1 top-1 w-5 h-5 rounded bg-red-500/20 hover:bg-red-500 text-[10px] text-white flex items-center justify-center transition-colors">
              &gt;
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveChat;