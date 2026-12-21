// Stitch illustrations only for matching destinations without a listing image.
export function listingImage(src: string | null | undefined, title: string, kind: 'tours' | 'stays') {
  // Demo URLs in the seed point at a placeholder host. Never override an owner's uploaded photo.
  if (src && !/^https:\/\/images\.travelagency\.tj\/(?:tours|domestic|guesthouses)\/\d+\.jpg$/.test(src)) return src;
  const foreign = src?.match(/\/tours\/(\d+)\.jpg$/);
  if (foreign) {
    const file = ['Konyaltii', 'Alanya', 'Istanbul', 'Dubai', 'Abu', 'Sharm', 'Hurghada', 'Phuket', 'Pattaya', 'Batumi'][
      Math.floor((Number(foreign[1]) - 1) / 2)
    ];
    return file ? '/lake/' + file + '.webp' : null;
  }
  const demo = src?.match(/\/(domestic|guesthouses)\/(\d+)\.jpg$/);
  if (demo) {
    const shots =
      demo[1] === 'domestic'
        ? ['2', 'Varzob', '4', 'Alaudin', 'Ancient', 'Pamir', 'Landscape', 'Khujand', 'Dushanbe', '2']
        : ['5', '8', '8', 'Landscape', 'Landscape', '6', 'Varzob', '2'];
    const file = shots[Number(demo[2]) - 1];
    if (file) return '/lake/' + file + '.webp';
  }
  const places =
    kind === 'tours'
      ? [/исканд[ае]рк|iskand[ae]rk/i, /саритаг|sarit[ao]g/i, /ҳафткӯл|хафткул|семь оз[её]р|seven lakes/i]
      : [/хору?ғ|хорог|khorog/i, /варзоб|varzob/i, /я[ғг]ноб|yaghnob/i];
  const match = places.findIndex((pattern) => pattern.test(title));
  return match < 0 ? src : '/lake/' + (match + (kind === 'tours' ? 2 : 5)) + '.webp';
}

/** Normalize the demo URLs in legacy covers and the newer Photos array alike. */
export function listingGallery(photos: string[] | null | undefined, cover: string | null | undefined, title: string, kind: 'tours' | 'stays') {
  return (photos?.length ? photos : [cover])
    .map(src => listingImage(src, title, kind))
    .filter((url): url is string => Boolean(url));
}
