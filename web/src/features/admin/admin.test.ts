import { describe, expect, it } from 'vitest';
import { niceTicks } from './Charts';
import { parseTarget } from './ModerationPage';
import { periodOf } from './ReportsPage';

const ID = '80000000-0000-0000-0000-000000000010';

describe('niceTicks', () => {
  it('покрывает максимум круглыми шагами', () => {
    expect(niceTicks(9_300)).toEqual([0, 2_500, 5_000, 7_500, 10_000]);
    expect(niceTicks(1)).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect(niceTicks(0)).toEqual([0]);
  });
});

describe('parseTarget', () => {
  it('узнаёт вид по ссылке и берёт вид из переключателя для голого номера', () => {
    expect(parseTarget(`http://localhost:5173/stays/${ID}?checkIn=2027-01-01`, 'tour')).toEqual({ kind: 'stay', id: ID });
    expect(parseTarget(`https://site.tj/tours/${ID.toUpperCase()}`, 'stay')).toEqual({ kind: 'tour', id: ID });
    expect(parseTarget(ID, 'stay')).toEqual({ kind: 'stay', id: ID });
    expect(parseTarget('тур в Искандеркуль', 'tour')).toBeNull();
  });
});

describe('periodOf', () => {
  const today = new Date(2026, 0, 15);
  it('прошлый месяц переходит через год', () => {
    expect(periodOf('last', today)).toEqual({ from: '2025-12-01', to: '2025-12-31' });
  });
  it('этот месяц и год — по сегодня', () => {
    expect(periodOf('month', today)).toEqual({ from: '2026-01-01', to: '2026-01-15' });
    expect(periodOf('year', today)).toEqual({ from: '2026-01-01', to: '2026-01-15' });
  });
  it('свой период берётся из адреса', () => {
    expect(periodOf('custom', today, '2025-06-01', '2025-08-31')).toEqual({ from: '2025-06-01', to: '2025-08-31' });
  });
});
