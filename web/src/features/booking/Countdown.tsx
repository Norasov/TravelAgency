import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

/** Сколько осталось до срока: «71 ч 58 мин». Обновляется раз в 30 секунд; для чтения с экрана — без живого обновления. */
export function Countdown({ to, className }: { to: Date; className?: string }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const left = Math.max(0, to.getTime() - now);
  const hours = Math.floor(left / 3_600_000);
  const minutes = Math.floor((left % 3_600_000) / 60_000);
  return (
    <span className={className} data-testid="countdown">
      {left === 0 ? t('booking.expired') : t('booking.left', { hours, minutes })}
    </span>
  );
}
