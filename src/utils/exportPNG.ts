/**
 * Eksport wybranego elementu DOM jako PNG z przezroczystym tłem.
 * Używa biblioteki html-to-image (oparta na svg foreignObject).
 */

import { toPng } from 'html-to-image';

export const exportElementToPNG = async (
  elementId: string,
  fileName: string,
): Promise<void> => {
  const node = document.getElementById(elementId);
  if (!node) {
    console.error(`Element o id "${elementId}" nie został znaleziony.`);
    return;
  }

  try {
    const dataUrl = await toPng(node, {
      cacheBust: true,
      pixelRatio: 2, // wysoka rozdzielczość dla eksportu
      backgroundColor: undefined, // przezroczystość
      filter: () => true, // zachowaj wszystkie węzły
    });

    const link = document.createElement('a');
    link.download = `${fileName}.png`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (error) {
    console.error('Błąd podczas eksportu do PNG:', error);
    throw error;
  }
};

export const exportMultipleToPNG = async (
  elements: { id: string; fileName: string }[],
): Promise<void> => {
  for (const { id, fileName } of elements) {
    await exportElementToPNG(id, fileName);
  }
};