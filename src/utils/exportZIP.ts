/**
 * Eksport całego pakietu overlay jako archiwum ZIP.
 * Każdy element jest eksportowany osobno do PNG i dodawany do ZIP.
 */

import JSZip from 'jszip';
import { toPng } from 'html-to-image';

export const exportPackageToZIP = async (
  elements: { id: string; fileName: string }[],
  packageName: string = 'stream-package-red-plasma',
): Promise<void> => {
  const zip = new JSZip();

  for (const { id, fileName } of elements) {
    const node = document.getElementById(id);
    if (!node) {
      console.warn(`Pomijam element "${id}" - nie znaleziono w DOM.`);
      continue;
    }

    try {
      const dataUrl = await toPng(node, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: undefined,
      });

      // Konwersja data URL na blob
      const response = await fetch(dataUrl);
      const blob = await response.blob();

      zip.file(`${fileName}.png`, blob);
    } catch (error) {
      console.error(`Błąd eksportu elementu "${id}":`, error);
    }
  }

  // Dodaj plik konfiguracyjny (meta.json)
  const configBlob = new Blob([JSON.stringify({ packageName, exportedAt: new Date().toISOString() }, null, 2)], {
    type: 'application/json',
  });
  zip.file('meta.json', configBlob);

  const content = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });

  const link = document.createElement('a');
  link.download = `${packageName}.zip`;
  link.href = URL.createObjectURL(content);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
};