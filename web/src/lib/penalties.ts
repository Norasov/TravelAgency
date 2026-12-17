import { parseDateOnly, toDateOnly } from './format';

/**
 * Штрафы за отмену — копия Penalties из appsettings backend (раздел 6.2, ФТ-12.6), пока нет Б-3
 * (GET /bookings/{id}/cancel-preview). Сумму при отмене всё равно считает сервер, и она показывается после отмены.
 */
export type PenaltyKind = 'Foreign' | 'Domestic' | 'Guesthouse';

const TABLES: Record<PenaltyKind, { rules: { minDays: number; percent: number }[]; otherwise: number }> = {
  Foreign: {
    rules: [
      { minDays: 30, percent: 0 },
      { minDays: 15, percent: 25 },
      { minDays: 7, percent: 50 },
    ],
    otherwise: 100,
  },
  Domestic: {
    rules: [
      { minDays: 3, percent: 0 },
      { minDays: 1, percent: 50 },
    ],
    otherwise: 100,
  },
  Guesthouse: {
    rules: [
      { minDays: 7, percent: 0 },
      { minDays: 2, percent: 30 },
    ],
    otherwise: 100,
  },
};

/** Дней до начала, как DaysBefore в backend: разница календарных дат. */
export function daysBefore(start: string, today = new Date()): number {
  const s = parseDateOnly(start);
  const t = parseDateOnly(toDateOnly(today));
  return Math.round((s.getTime() - t.getTime()) / 86_400_000);
}

export function penaltyPercent(kind: PenaltyKind, days: number): number {
  const table = TABLES[kind];
  return table.rules.find((r) => days >= r.minDays)?.percent ?? table.otherwise;
}

/** Деньги — до целого, половина вверх (Money.Round в backend). */
const round = (v: number) => Math.sign(v) * Math.round(Math.abs(v));

/** Предпросмотр отмены. Бронь в статусе New отменяется без штрафа. */
export function penaltyEstimate(kind: PenaltyKind, start: string, total: number, paid: number, isNew: boolean) {
  const days = daysBefore(start);
  const percent = isNew ? 0 : penaltyPercent(kind, days);
  const penalty = round((total * percent) / 100);
  return { days, percent, penalty, refund: Math.max(paid - penalty, 0) };
}

/** Таблица «до какой даты сколько штраф» для конкретной даты начала: строки по убыванию срока. */
export function penaltySchedule(kind: PenaltyKind, start: string): { from: string | null; to: string; percent: number }[] {
  const s = parseDateOnly(start);
  const day = (offset: number) => {
    const d = new Date(s);
    d.setDate(d.getDate() - offset);
    return toDateOnly(d);
  };
  const { rules, otherwise } = TABLES[kind];
  // Правило «≥ N дней» действует до даты start − N включительно; после последнего — otherwise до самого выезда.
  const rows: { from: string | null; to: string; percent: number }[] = [];
  let from: string | null = null;
  for (const rule of rules) {
    rows.push({ from, to: day(rule.minDays), percent: rule.percent });
    from = day(rule.minDays - 1);
  }
  rows.push({ from, to: start, percent: otherwise });
  const today = toDateOnly(new Date());
  // Прошедшие периоды не показываем.
  return rows.filter((r) => r.to >= today).map((r) => (r.from && r.from < today ? { ...r, from: today } : r));
}
