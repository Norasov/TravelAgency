import { describe, expect, it } from 'vitest';
import { maskPassport } from './cabinetDisplay';

describe('маска паспорта', () => {
  it('оставляет 4 последних знака, короткий номер скрывает целиком', () => {
    expect(maskPassport('P6158563')).toBe('•••• 8563');
    expect(maskPassport('AB 123 4567')).toBe('•••• 4567');
    expect(maskPassport('1234')).toBe('••••');
  });
});
