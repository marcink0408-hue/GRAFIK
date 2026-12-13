import { useCallback } from 'react';
import { exportElementToPNG } from '@/utils/exportPNG';
import { exportPackageToZIP } from '@/utils/exportZIP';
import type { OverlayId } from '@/types';

/**
 * Hook do eksportu elementów overlay jako PNG lub całego pakietu jako ZIP.
 */
export const useExport = () => {
  const exportPNG = useCallback((elementId: OverlayId, fileName: string) => {
    exportElementToPNG(elementId, fileName);
  }, []);

  const exportAllPNG = useCallback(() => {
    const elements = [
      { id: 'stream-starting', fileName: 'stream-is-starting' },
      { id: 'gameplay-frame', fileName: 'gameplay-frame' },
      { id: 'small-frame', fileName: 'small-frame-16-9' },
      { id: 'frame-16-9', fileName: 'frame-16-9' },
      { id: 'frame-4-3', fileName: 'frame-4-3' },
      { id: 'frame-9-16', fileName: 'frame-9-16' },
      { id: 'alert-follower', fileName: 'alert-new-follower' },
      { id: 'alert-donation', fileName: 'alert-new-donation' },
      { id: 'recent-events', fileName: 'recent-events' },
      { id: 'live-chat', fileName: 'live-chat' },
      { id: 'button-panel', fileName: 'button-panel' },
      { id: 'watermark', fileName: 'watermark' },
    ];
    void exportPackageToZIP(elements, 'stream-package-red-plasma');
  }, []);

  const exportZIP = useCallback(() => {
    const elements = [
      { id: 'stream-starting', fileName: 'stream-is-starting' },
      { id: 'gameplay-frame', fileName: 'gameplay-frame' },
      { id: 'small-frame', fileName: 'small-frame-16-9' },
      { id: 'frame-16-9', fileName: 'frame-16-9' },
      { id: 'frame-4-3', fileName: 'frame-4-3' },
      { id: 'frame-9-16', fileName: 'frame-9-16' },
      { id: 'alert-follower', fileName: 'alert-new-follower' },
      { id: 'alert-donation', fileName: 'alert-new-donation' },
      { id: 'recent-events', fileName: 'recent-events' },
      { id: 'live-chat', fileName: 'live-chat' },
      { id: 'button-panel', fileName: 'button-panel' },
      { id: 'watermark', fileName: 'watermark' },
    ];
    void exportPackageToZIP(elements, 'stream-package-red-plasma');
  }, []);

  return { exportPNG, exportAllPNG, exportZIP };
};