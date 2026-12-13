import React from 'react';
import { StreamStarting } from '@/components/overlays/StreamStarting';
import { GameplayFrame } from '@/components/overlays/GameplayFrame';
import { SmallFrame } from '@/components/overlays/SmallFrame';
import { AspectRatioFrame } from '@/components/overlays/AspectRatioFrame';
import { AlertNewFollower } from '@/components/overlays/AlertNewFollower';
import { AlertNewDonation } from '@/components/overlays/AlertNewDonation';
import { RecentEvents } from '@/components/overlays/RecentEvents';
import { LiveChat } from '@/components/overlays/LiveChat';
import { ButtonPanel } from '@/components/overlays/ButtonPanel';
import { Watermark } from '@/components/overlays/Watermark';
import type { OverlayConfig } from '@/types';

/**
 * PreviewCanvas – główny podgląd pakietu overlay.
 * Układ dokładnie jak na mockupie:
 * Lewa strona: STREAM IS STARTING + GAMEPLAY + mała ramka 16:9
 * Prawa strona: 3 ramki (16:9, 4:3, 9:16) + alerty + LIVE CHAT + przyciski
 */
interface PreviewCanvasProps {
  config: OverlayConfig;
}

export const PreviewCanvas = ({ config }: PreviewCanvasProps): React.JSX.Element => {
  return (
    <div className="flex-1 bg-[#050505] overflow-hidden relative">
      {/* Tło z poświatami plasma na całym podglądzie */}
      <div className="absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-red-900/20 blur-[100px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-red-900/20 blur-[100px]" />
        <div className="absolute top-[30%] left-[50%] w-[30%] h-[30%] rounded-full bg-red-900/10 blur-[80px] -translate-x-1/2 -translate-y-1/2" />
      </div>

      {/* Główny kontener układu - dwukolumnowy */}
      <div className="flex w-full h-full gap-6 p-8 max-w-[1600px] mx-auto">
        {/* ========== LEWA STRONA ========== */}
        <div className="flex flex-col gap-6 w-[55%] min-w-0">
          {/* Duży ekran STREAM IS STARTING */}
          <div className="flex-1 bg-[#050505] rounded-xl border border-red-500/30 shadow-plasma-red-strong relative overflow-hidden">
            <StreamStarting config={config} />
          </div>

          {/* Kontener GAMEPLAY + mała ramka */}
          <div className="flex gap-4 h-[42%] min-h-[260px]">
            {/* Duży GAMEPLAY */}
            <div className="flex-1 bg-[#050505] rounded-xl border border-red-500/30 shadow-plasma-red-strong relative overflow-hidden">
              <GameplayFrame config={config} />
            </div>

            {/* Mała ramka 16:9 (facecam) */}
            <div className="w-[34%] bg-[#050505] rounded-xl border border-red-500/30 shadow-plasma-red relative overflow-hidden">
              <SmallFrame />
            </div>
          </div>
        </div>

        {/* ========== PRAWA STRONA ========== */}
        <div className="flex flex-col gap-6 w-[45%] min-w-0">
          {/* Górne trzy ramki (16:9, 4:3, 9:16) */}
          <div className="grid grid-cols-3 gap-3 h-[38%] min-h-[220px]">
            <div className="bg-[#050505] rounded-xl border border-red-500/30 shadow-plasma-red relative overflow-hidden">
              <AspectRatioFrame config={config} ratio="16:9" label="FRAME 16:9" />
            </div>
            <div className="bg-[#050505] rounded-xl border border-red-500/30 shadow-plasma-red relative overflow-hidden">
              <AspectRatioFrame config={config} ratio="4:3" label="FRAME 4:3" />
            </div>
            <div className="bg-[#050505] rounded-xl border border-red-500/30 shadow-plasma-red relative overflow-hidden">
              <AspectRatioFrame config={config} ratio="9:16" label="FRAME 9:16" />
            </div>
          </div>

          {/* Alerty i Recent Events (wiersz) */}
          <div className="grid grid-cols-2 gap-3 h-[22%] min-h-[150px]">
            <div className="bg-[#050505] rounded-xl border border-red-500/30 shadow-plasma-red relative overflow-hidden">
              <AlertNewFollower config={config} />
            </div>
            <div className="bg-[#050505] rounded-xl border border-red-500/30 shadow-plasma-red relative overflow-hidden">
              <AlertNewDonation config={config} />
            </div>
          </div>

          {/* Recent Events + Live Chat (wiersz) */}
          <div className="flex gap-3 h-[28%] min-h-[200px]">
            <div className="flex-1 bg-[#050505] rounded-xl border border-red-500/30 shadow-plasma-red relative overflow-hidden">
              <RecentEvents />
            </div>
            <div className="w-[40%] bg-[#050505] rounded-xl border border-red-500/30 shadow-plasma-red relative overflow-hidden">
              <LiveChat />
            </div>
          </div>

          {/* Przyciski na dole */}
          <div className="bg-[#050505] rounded-xl border border-red-500/30 shadow-plasma-red relative overflow-hidden">
            <ButtonPanel />
          </div>
        </div>
      </div>

      {/* Watermark w lewym dolnym rogu całego podglądu */}
      <div className="absolute bottom-6 left-6 z-50 pointer-events-none">
        <Watermark config={config} />
      </div>
    </div>
  );
};

export default PreviewCanvas;