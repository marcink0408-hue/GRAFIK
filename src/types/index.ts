/**
 * Typy konfiguracyjne dla generatora pakietu graficznego RED PLASMA.
 */

export type OverlayId =
  | 'stream-starting'
  | 'gameplay'
  | 'small-frame'
  | 'frame-16-9'
  | 'frame-4-3'
  | 'frame-9-16'
  | 'alert-follower'
  | 'alert-donation'
  | 'recent-events'
  | 'live-chat'
  | 'button-panel'
  | 'watermark';

export type AspectRatio = '16:9' | '9:16' | '4:3';

export interface OverlayConfig {
  // Teksty edytowalne
  streamerName: string;
  streamStartingText: string;
  followerName: string;
  donationName: string;
  donationAmount: string;

  // Kolory (odcienie czerwieni)
  primaryRed: string;
  glowRed: string;
  neonRed: string;
  bgColor: string;

  // Widoczność elementów
  showStreamStarting: boolean;
  showGameplay: boolean;
  showSmallFrame: boolean;
  showFrame16x9: boolean;
  showFrame4x3: boolean;
  showFrame9x16: boolean;
  showAlertFollower: boolean;
  showAlertDonation: boolean;
  showRecentEvents: boolean;
  showLiveChat: boolean;
  showButtonPanel: boolean;
  showWatermark: boolean;

  // Ustawienia animacji
  particleCount: number;
  glowIntensity: number;
}

export const DEFAULT_CONFIG: OverlayConfig = {
  streamerName: 'SYLPH VISUALS',
  streamStartingText: 'STREAM IS STARTING',
  followerName: 'Nowy Obserwujący',
  donationName: 'Anonimowy Darczyńca',
  donationAmount: '50,00 PLN',
  primaryRed: '#ff003c',
  glowRed: '#ff4d55',
  neonRed: '#ff0055',
  bgColor: '#050505',
  showStreamStarting: true,
  showGameplay: true,
  showSmallFrame: true,
  showFrame16x9: true,
  showFrame4x3: true,
  showFrame9x16: true,
  showAlertFollower: true,
  showAlertDonation: true,
  showRecentEvents: true,
  showLiveChat: true,
  showButtonPanel: true,
  showWatermark: true,
  particleCount: 40,
  glowIntensity: 0.6,
};

export interface ExportOptions {
  format: 'png' | 'zip';
  elementId?: OverlayId;
  includeTransparent: boolean;
}