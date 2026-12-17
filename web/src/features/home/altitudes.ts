/**
 * Высота места для бейджа на карточке (эталон 11.3). В backend поля высоты пока нет — это предложение Б-14
 * в docs/DECISIONS.md; до него высоты известных направлений лежат здесь. Ключ — название на любом из трёх языков.
 */
const ALTITUDES: Array<[number, string[]]> = [
  [800, ['Душанбе', 'Dushanbe']],
  [1100, ['Варзоб', 'Varzob']],
  [1000, ['Пенджикент', 'Панҷакент', 'Panjakent', 'Penjikent']],
  [2195, ['Искандеркуль', 'Искандаркӯл', 'Iskanderkul']],
  [2400, ['Семь озёр', 'Ҳафткӯл', 'Seven Lakes']],
  [2770, ['Алаудинские озёра', 'Alauddin Lakes']],
  [300, ['Худжанд', 'Хуҷанд', 'Khujand']],
  [2200, ['Хорог', 'Хоруғ', 'Khorog']],
  [2900, ['Лангар', 'Langar']],
  [3650, ['Мургаб', 'Мурғоб', 'Murghab']],
];

const byName = new Map(ALTITUDES.flatMap(([m, names]) => names.map((n) => [n.toLowerCase(), m] as const)));

export const altitudeOf = (destination?: string | null) => (destination ? byName.get(destination.trim().toLowerCase()) : undefined);
