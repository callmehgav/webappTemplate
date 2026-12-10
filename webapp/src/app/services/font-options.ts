import catalog from '../../assets/fonts/catalog.json';

export interface FontOption {
  family: string;
  category: string;
  name?: string;
}

export const FONT_LIBRARY: readonly FontOption[] = catalog.fonts;
export const SYSTEM_FONTS: readonly string[] = catalog.systemFonts;
export const BUILT_IN_FONTS = [...FONT_LIBRARY.map(font => font.family), ...SYSTEM_FONTS];

export const FONT_PAIRINGS = [
  { id: 'modern', name: 'Modern business', heading: 'Space Grotesk', body: 'Inter' },
  { id: 'elegant', name: 'Elegant boutique', heading: 'Playfair Display', body: 'Lato' },
  { id: 'editorial', name: 'Editorial', heading: 'Cormorant Garamond', body: 'DM Sans' },
  { id: 'friendly', name: 'Friendly and playful', heading: 'Fredoka', body: 'Nunito Sans' },
  { id: 'handwritten', name: 'Handwritten warmth', heading: 'Caveat', body: 'Quicksand' },
  { id: 'retro', name: 'Vintage character', heading: 'Abril Fatface', body: 'Work Sans' },
  { id: 'bold', name: 'Bold and direct', heading: 'Bebas Neue', body: 'Roboto' },
  { id: 'technical', name: 'Technical', heading: 'JetBrains Mono', body: 'Manrope' }
] as const;

export function fontStack(family: string): string {
  family = family || 'Georgia';
  if (family === 'system-ui') return 'system-ui, sans-serif';
  const safe = family.replace(/["'\\\n\r\f]/g, '');
  const category = FONT_LIBRARY.find(font => font.family.toLowerCase() === family.toLowerCase())?.category;
  if (category === 'Handwritten') return `"${safe}", "Segoe Print", cursive`;
  if (category === 'Monospace' || ['Courier New', 'Lucida Console'].includes(family))
    return `"${safe}", monospace`;
  if (category === 'Sans serif' || category === 'Display' ||
      ['Trebuchet MS', 'Arial', 'Verdana', 'Tahoma', 'Segoe UI', 'Calibri', 'Impact', 'Century Gothic'].includes(family))
    return `"${safe}", Arial, sans-serif`;
  return `"${safe}", Georgia, serif`;
}
