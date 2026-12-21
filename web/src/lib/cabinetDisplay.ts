// Display helpers used only by lazy cabinet pages; one module keeps them out of the main JS.
import { listingImage } from './listingImage';

// Illustrate the destination only when the list endpoint omits the cover.
const scenery: [RegExp, string][] = [
  [/антал|antalya/i, 'Konyaltii'], [/аланья|alanya/i, 'Alanya'],
  [/стамбул|istanbul/i, 'Istanbul'], [/дубай|dubai/i, 'Dubai'],
  [/абу.даб|abu.dhab/i, 'Abu'], [/шарм|sharm/i, 'Sharm'],
  [/хургад|hurghada/i, 'Hurghada'], [/пхукет|phuket/i, 'Phuket'],
  [/паттай|pattaya/i, 'Pattaya'], [/батуми|batumi/i, 'Batumi'],
  [/варзоб|varzob/i, 'Varzob'], [/ал[ао]уд[ид]|alaudin/i, 'Alaudin'],
  [/душанбе|dushanbe/i, 'Dushanbe'], [/памир|помир|pamir/i, 'Pamir'],
  [/худжанд|хуҷанд|khujand/i, 'Khujand'],
];

export function destinationScene(title: string) {
  const file = scenery.find(([pattern]) => pattern.test(title))?.[1];
  return file ? '/lake/' + file + '.webp' : listingImage(null, title, 'tours');
}

/** Паспорт на экране — только последние 4 знака («•••• 4567»). */
export function maskPassport(value: string): string {
  const v = value.replace(/\s+/g, '');
  return v.length > 4 ? `•••• ${v.slice(-4)}` : '••••';
}
