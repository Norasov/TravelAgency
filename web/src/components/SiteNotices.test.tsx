import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UpdateBanner } from './SiteNotices';
import { minutesLeft } from './SessionWarning';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

describe('minutesLeft', () => {
  const now = Date.UTC(2026, 11, 18, 12);
  it('молчит, пока до конца больше пяти минут или срок неизвестен', () => {
    expect(minutesLeft(now + 6 * 60_000, now)).toBeNull();
    expect(minutesLeft(null, now)).toBeNull();
    expect(minutesLeft(now - 1, now)).toBeNull();
  });
  it('округляет вверх и не показывает ноль', () => {
    expect(minutesLeft(now + 5 * 60_000, now)).toBe(5);
    expect(minutesLeft(now + 61_000, now)).toBe(2);
    expect(minutesLeft(now + 5_000, now)).toBe(1);
  });
});

describe('UpdateBanner', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });
  const visible = async (id: string) => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ id }))));
    render(<UpdateBanner check />);
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await Promise.resolve();
    });
  };
  it('появляется, когда на сервере другая сборка', async () => {
    await visible('другая-сборка');
    expect(await screen.findByRole('status')).toHaveTextContent('notices.update');
  });
  it('молчит, когда сборка та же', async () => {
    await visible(import.meta.env.VITE_BUILD_ID as string);
    expect(screen.queryByRole('status')).toBeNull();
  });
});
