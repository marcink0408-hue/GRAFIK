import React from 'react';
import { ShieldAlert } from 'lucide-react';
import type { OverlayConfig } from '@/types';
import { ColorPicker } from '@/components/ui/ColorPicker';

interface SidebarProps {
  config: OverlayConfig;
  updateText: (field: string, value: string) => void;
  updateColor: (field: string, value: string) => void;
  toggleVisibility: (field: string) => void;
}

export const Sidebar = ({
  config,
  updateText,
  updateColor,
  toggleVisibility,
}: SidebarProps): React.JSX.Element => {
  return (
    <aside className="w-[380px] bg-[#0a0a0a] border-r border-red-500/20 flex flex-col shadow-[0_0_30px_rgba(255,0,60,0.1)]">
      <div className="p-5 border-b border-red-500/20 bg-black/40 backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-gradient-to-br from-red-600 to-red-900 flex items-center justify-center shadow-[0_0_15px_rgba(255,0,60,0.6)]">
            <span className="text-xs font-bold text-white">SP</span>
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight">RED PLASMA</h2>
            <p className="text-[10px] text-red-500/70 font-mono uppercase tracking-widest">STREAM OVERLAY GENERATOR</p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-6">
        <section>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold text-red-400 uppercase tracking-wider">EDYCJA TEKSTÓW</h3>
            <div className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
          </div>
          <div className="space-y-3">
            <div>
              <label className="text-[10px] text-gray-400 font-mono block mb-1 uppercase">Stream Starting</label>
              <input
                type="text"
                value={config.streamStartingText}
                onChange={(e) => updateText('streamStartingText', e.target.value)}
                className="w-full bg-black/50 border border-red-500/30 rounded px-3 py-2 text-xs text-white focus:ring-1 focus:ring-red-500 outline-none"
              />
            </div>
            <div>
              <label className="text-[10px] text-gray-400 font-mono block mb-1 uppercase">Nazwa Streamera</label>
              <input
                type="text"
                value={config.streamerName}
                onChange={(e) => updateText('streamerName', e.target.value)}
                className="w-full bg-black/50 border border-red-500/30 rounded px-3 py-2 text-xs text-white focus:ring-1 focus:ring-red-500 outline-none"
              />
            </div>
            <div>
              <label className="text-[10px] text-gray-400 font-mono block mb-1 uppercase">Nowy Obserwujący</label>
              <input
                type="text"
                value={config.followerName}
                onChange={(e) => updateText('followerName', e.target.value)}
                className="w-full bg-black/50 border border-red-500/30 rounded px-3 py-2 text-xs text-white focus:ring-1 focus:ring-red-500 outline-none"
              />
            </div>
            <div>
              <label className="text-[10px] text-gray-400 font-mono block mb-1 uppercase">Nazwa Darczyńcy</label>
              <input
                type="text"
                value={config.donationName}
                onChange={(e) => updateText('donationName', e.target.value)}
                className="w-full bg-black/50 border border-red-500/30 rounded px-3 py-2 text-xs text-white focus:ring-1 focus:ring-red-500 outline-none"
              />
            </div>
            <div>
              <label className="text-[10px] text-gray-400 font-mono block mb-1 uppercase">Kwota Donacji</label>
              <input
                type="text"
                value={config.donationAmount}
                onChange={(e) => updateText('donationAmount', e.target.value)}
                className="w-full bg-black/50 border border-red-500/30 rounded px-3 py-2 text-xs text-white focus:ring-1 focus:ring-red-500 outline-none"
              />
            </div>
          </div>
        </section>

        {/* Sekcja: Kolory */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold text-red-400 uppercase tracking-wider">KOLORY RED PLASMA</h3>
            <div className="w-2 h-2 rounded-full bg-red-400/60 animate-pulse" />
          </div>
          <div className="space-y-4">
            <ColorPicker
              value={config.primaryRed}
              onChange={(v) => updateColor('primaryRed', v)}
              label="Czerwień Główna"
            />
            <ColorPicker
              value={config.glowRed}
              onChange={(v) => updateColor('glowRed', v)}
              label="Poświata"
            />
            <ColorPicker
              value={config.neonRed}
              onChange={(v) => updateColor('neonRed', v)}
              label="Neon"
            />
            <ColorPicker
              value={config.bgColor}
              onChange={(v) => updateColor('bgColor', v)}
              label="Tło"
              presets={['#050505', '#030303', '#0a0a0a', '#1a0a0a', '#000000']}
            />
          </div>
        </section>

        {/* Sekcja: Widoczność elementów */}
        <section>
          <h3 className="text-xs font-bold text-red-400 uppercase tracking-wider mb-3">WIDOCZNOŚĆ ELEMENTÓW</h3>
          <div className="space-y-2">
            <VisibilityToggle
              label="Stream Is Starting"
              checked={config.showStreamStarting}
              onToggle={() => toggleVisibility('showStreamStarting')}
            />
            <VisibilityToggle
              label="Gameplay Frame"
              checked={config.showGameplay}
              onToggle={() => toggleVisibility('showGameplay')}
            />
            <VisibilityToggle
              label="Small Frame (Cam)"
              checked={config.showSmallFrame}
              onToggle={() => toggleVisibility('showSmallFrame')}
            />
            <VisibilityToggle
              label="Frame 16:9"
              checked={config.showFrame16x9}
              onToggle={() => toggleVisibility('showFrame16x9')}
            />
            <VisibilityToggle
              label="Frame 4:3"
              checked={config.showFrame4x3}
              onToggle={() => toggleVisibility('showFrame4x3')}
            />
            <VisibilityToggle
              label="Frame 9:16"
              checked={config.showFrame9x16}
              onToggle={() => toggleVisibility('showFrame9x16')}
            />
            <VisibilityToggle
              label="Alert: Follower"
              checked={config.showAlertFollower}
              onToggle={() => toggleVisibility('showAlertFollower')}
            />
            <VisibilityToggle
              label="Alert: Donation"
              checked={config.showAlertDonation}
              onToggle={() => toggleVisibility('showAlertDonation')}
            />
            <VisibilityToggle
              label="Recent Events"
              checked={config.showRecentEvents}
              onToggle={() => toggleVisibility('showRecentEvents')}
            />
            <VisibilityToggle
              label="Live Chat"
              checked={config.showLiveChat}
              onToggle={() => toggleVisibility('showLiveChat')}
            />
            <VisibilityToggle
              label="Button Panel"
              checked={config.showButtonPanel}
              onToggle={() => toggleVisibility('showButtonPanel')}
            />
            <VisibilityToggle
              label="Watermark"
              checked={config.showWatermark}
              onToggle={() => toggleVisibility('showWatermark')}
            />
          </div>
        </section>
      </div>

      <div className="p-4 border-t border-red-500/20 bg-black/40">
        <div className="flex items-center gap-3 text-[10px] text-gray-500">
          <ShieldAlert className="w-4 h-4 text-red-500" />
          <span>Wersja 1.0.0 • RED PLASMA</span>
        </div>
      </div>
    </aside>
  );
};

interface VisibilityToggleProps {
  label: string;
  checked: boolean;
  onToggle: () => void;
}

const VisibilityToggle = ({ label, checked, onToggle }: VisibilityToggleProps): React.JSX.Element => {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-gray-300">{label}</span>
      <button
        onClick={onToggle}
        className={`relative w-10 h-5 rounded-full p-1 transition-colors duration-200 ${
          checked ? 'bg-red-500' : 'bg-gray-700'
        }`}
      >
        <div
          className={`w-3 h-3 rounded-full bg-white transition-transform duration-200 ${
            checked ? 'translate-x-4' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
};

export default Sidebar;