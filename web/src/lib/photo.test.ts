import { describe, expect, it } from 'vitest';
import { isPhotoUrl, photoFileError } from './photo';

const UP = '/uploads/0123456789abcdef0123456789abcdef-1600.webp';

describe('photo', () => {
  it('принимает https и свои загрузки, отклоняет остальное', () => {
    expect(isPhotoUrl('')).toBe(true);
    expect(isPhotoUrl('https://example.com/a.jpg')).toBe(true);
    expect(isPhotoUrl(UP)).toBe(true);
    expect(isPhotoUrl('/uploads/../x.webp')).toBe(false);
    expect(isPhotoUrl('javascript:alert(1)')).toBe(false);
  });

  it('проверяет тип и размер файла', () => {
    expect(photoFileError(new File(['x'], 'a.heic'))).toBeNull();
    expect(photoFileError(new File(['x'], 'a.gif', { type: 'image/gif' }))).toBe('type');
    const big = new File(['x'], 'a.jpg', { type: 'image/jpeg' });
    Object.defineProperty(big, 'size', { value: 11 * 1024 * 1024 });
    expect(photoFileError(big)).toBe('size');
  });
});
