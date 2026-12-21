import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Clock } from 'lucide-react';
import { expiresAt, useToken } from '@/lib/token';

// Только для кабинетов: отдельно от SiteNotices, чтобы не попадать в основной JS публичной части (ТЗ 8.2).

/** Сколько целых минут осталось до конца сессии, если меньше пяти; иначе null. */
export function minutesLeft(exp: number | null, now: number): number | null {
  if (exp === null) return null;
  const left = exp - now;
  return left > 0 && left <= 5 * 60_000 ? Math.max(1, Math.ceil(left / 60_000)) : null;
}

/** За 5 минут до конца срока токена кабинет предупреждает, чтобы не потерять несохранённую форму (ТЗ 8.1). */
export function SessionWarning() {
  const { t } = useTranslation();
  const token = useToken((s) => s.token);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const minutes = minutesLeft(token ? expiresAt(token) : null, now);
  if (minutes === null) return null;
  return (
    <div role="alert" className="flex items-center justify-center gap-3 bg-ice-blue px-6 py-2 font-body text-body-md text-on-ice-blue">
      <Clock className="size-5 shrink-0" aria-hidden />
      {t('notices.session', { count: minutes })}
    </div>
  );
}
