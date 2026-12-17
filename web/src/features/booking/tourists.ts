import type { TFunction } from 'i18next';
import type { TouristInput } from '@/api/bookings';
import { parseDateOnly, toDateOnly } from '@/lib/format';

export type Category = 'Adult' | 'Child' | 'Infant';

/** Поля туриста в форме: строки, как в полях ввода. */
export interface TouristDraft {
  lastName: string;
  firstName: string;
  birthDate: string;
  passportNumber: string;
  passportExpiry: string;
}

/** «2 взрослых, 1 ребёнок» — без нулевых групп. */
export function personsText(t: TFunction, c: { adults?: number | null; children?: number | null; infants?: number | null }) {
  return (['adults', 'children', 'infants'] as const)
    .filter((k) => (c[k] ?? 0) > 0)
    .map((k) => t(`booking.${k}`, { count: c[k] ?? 0 }))
    .join(', ');
}

export const emptyTourist = (): TouristDraft => ({ lastName: '', firstName: '', birthDate: '', passportNumber: '', passportExpiry: '' });

/** Категория по возрасту на дату начала выезда — как TouristCategory в backend (5.1): до 2 лет, до 12 лет, старше. */
export function categoryFor(birthDate: string, start: string): Category {
  const b = parseDateOnly(birthDate);
  const s = parseDateOnly(start);
  let age = s.getFullYear() - b.getFullYear();
  if (s.getMonth() < b.getMonth() || (s.getMonth() === b.getMonth() && s.getDate() < b.getDate())) age--;
  return age < 2 ? 'Infant' : age < 12 ? 'Child' : 'Adult';
}

/** Ожидаемые категории по порядку: сначала взрослые, потом дети, потом младенцы. */
export function expectedCategories(adults: number, children: number, infants: number): Category[] {
  return [...Array<Category>(adults).fill('Adult'), ...Array<Category>(children).fill('Child'), ...Array<Category>(infants).fill('Infant')];
}

/** Паспорт должен действовать минимум 6 месяцев после окончания поездки (Booking:PassportValidMonthsAfterEnd). */
export function passportMinExpiry(end: string) {
  const d = parseDateOnly(end);
  d.setMonth(d.getMonth() + 6);
  return toDateOnly(d);
}

export type TouristErrors = Partial<Record<keyof TouristDraft, string>>;

/** Проверка до отправки: ключи переводов, по туристу; плюс общая ошибка состава по возрасту. */
export function validateTourists(
  list: TouristDraft[],
  counts: { adults: number; children: number; infants: number },
  start: string,
  end: string,
  passportsNow: boolean,
) {
  const today = toDateOnly(new Date());
  const minExpiry = passportMinExpiry(end);
  const errors: TouristErrors[] = list.map((t) => {
    const e: TouristErrors = {};
    if (!t.lastName.trim()) e.lastName = 'booking.err.lastName';
    if (!t.firstName.trim()) e.firstName = 'booking.err.firstName';
    if (!t.birthDate) e.birthDate = 'booking.err.birthDate';
    else if (t.birthDate > today || t.birthDate < '1900-01-01') e.birthDate = 'booking.err.birthDateInvalid';
    if (passportsNow) {
      if (t.passportNumber.trim() && !t.passportExpiry) e.passportExpiry = 'booking.err.passportExpiry';
      if (!t.passportNumber.trim() && t.passportExpiry) e.passportNumber = 'booking.err.passportNumber';
      if (t.passportExpiry && t.passportExpiry < minExpiry) e.passportExpiry = 'booking.err.passportShort';
    }
    return e;
  });
  let composition: { adults: number; children: number; infants: number } | null = null;
  if (list.every((t) => t.birthDate)) {
    const cats = list.map((t) => categoryFor(t.birthDate, start));
    const got = {
      adults: cats.filter((c) => c === 'Adult').length,
      children: cats.filter((c) => c === 'Child').length,
      infants: cats.filter((c) => c === 'Infant').length,
    };
    if (got.adults !== counts.adults || got.children !== counts.children || got.infants !== counts.infants) composition = got;
  }
  const passports = list.map((t) => t.passportNumber.trim().toUpperCase()).filter(Boolean);
  const duplicatePassport = passportsNow && new Set(passports).size !== passports.length;
  const ok = errors.every((e) => Object.keys(e).length === 0) && !composition && !duplicatePassport;
  return { ok, errors, composition, duplicatePassport, minExpiry };
}

export function toInput(t: TouristDraft, withPassport: boolean): TouristInput {
  return {
    lastName: t.lastName.trim(),
    firstName: t.firstName.trim(),
    birthDate: t.birthDate,
    passportNumber: withPassport && t.passportNumber.trim() ? t.passportNumber.trim().toUpperCase() : null,
    passportExpiry: withPassport && t.passportNumber.trim() && t.passportExpiry ? t.passportExpiry : null,
  };
}
