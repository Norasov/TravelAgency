/** Б-1: фото, загруженное через POST /uploads: /uploads/<id>-1600.webp, рядом лежат -400 и -800. */
const UPLOADED = /^\/uploads\/([0-9a-f]{32})-(\d{3,4})\.webp$/;

export const PHOTO_MAX_BYTES = 10 * 1024 * 1024;
export const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif';

/** Ссылка на фото: пусто, http(s)-адрес без пробелов или своё загруженное фото. */
export const isPhotoUrl = (v?: string | null) => !v || /^https?:\/\/\S+$/.test(v) || UPLOADED.test(v);

/** Проверка до отправки: тип по расширению или MIME (HEIC в Windows часто без MIME) и размер. */
export function photoFileError(file: File): 'type' | 'size' | null {
  const okType = /^image\/(jpeg|png|webp|heic|heif)$/.test(file.type) || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
  if (!okType) return 'type';
  return file.size > PHOTO_MAX_BYTES ? 'size' : null;
}
