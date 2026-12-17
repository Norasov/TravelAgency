import { describe, expect, it } from 'vitest';
import { penaltyPercent, penaltySchedule } from './penalties';
import { categoryFor } from '@/features/booking/tourists';

describe('штрафы как в backend (6.2)', () => {
  it('заграничный тур: 30 / 15 / 7 дней', () => {
    expect(penaltyPercent('Foreign', 30)).toBe(0);
    expect(penaltyPercent('Foreign', 29)).toBe(25);
    expect(penaltyPercent('Foreign', 15)).toBe(25);
    expect(penaltyPercent('Foreign', 14)).toBe(50);
    expect(penaltyPercent('Foreign', 7)).toBe(50);
    expect(penaltyPercent('Foreign', 6)).toBe(100);
  });

  it('по Таджикистану: 3 / 1 день', () => {
    expect(penaltyPercent('Domestic', 3)).toBe(0);
    expect(penaltyPercent('Domestic', 2)).toBe(50);
    expect(penaltyPercent('Domestic', 0)).toBe(100);
  });

  it('таблица по датам выезда: границы включительно', () => {
    const rows = penaltySchedule('Foreign', '2099-03-02');
    expect(rows).toEqual([
      { from: null, to: '2099-01-31', percent: 0 },
      { from: '2099-02-01', to: '2099-02-15', percent: 25 },
      { from: '2099-02-16', to: '2099-02-23', percent: 50 },
      { from: '2099-02-24', to: '2099-03-02', percent: 100 },
    ]);
  });
});

describe('категория туриста на дату выезда', () => {
  it('день рождения в день выезда уже считается', () => {
    expect(categoryFor('2015-03-02', '2027-03-02')).toBe('Adult');
    expect(categoryFor('2015-03-03', '2027-03-02')).toBe('Child');
    expect(categoryFor('2025-03-03', '2027-03-02')).toBe('Infant');
  });
});
