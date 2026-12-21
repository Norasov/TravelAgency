import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshCw } from 'lucide-react';
import { Button } from './ui/Button';

const BUILD_ID = import.meta.env.VITE_BUILD_ID as string;
const CHECK_EVERY = 5 * 60_000;

/**
 * «Доступна новая версия — Обновить» (ФФ-7.5): номер сборки сверяется с /version.json раз в 5 минут и при
 * возврате на вкладку. Страница сама не перезагружается — посреди формы данные не пропадут.
 */
export function UpdateBanner({ check = import.meta.env.PROD }: { check?: boolean }) {
  const { t } = useTranslation();
  const [outdated, setOutdated] = useState(false);
  useEffect(() => {
    if (!check || outdated) return;
    const compare = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const res = await fetch('/version.json', { cache: 'no-store' });
        if (res.ok && ((await res.json()) as { id?: string }).id !== BUILD_ID) setOutdated(true);
      } catch {
        // Нет сети — проверим в следующий раз.
      }
    };
    const timer = window.setInterval(compare, CHECK_EVERY);
    document.addEventListener('visibilitychange', compare);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', compare);
    };
  }, [check, outdated]);
  if (!outdated) return null;
  return (
    <div role="status" className="flex items-center justify-center gap-4 bg-ice-blue px-6 py-2 font-body text-body-md text-on-ice-blue">
      {t('notices.update')}
      <Button onClick={() => window.location.reload()} icon={<RefreshCw className="size-4" aria-hidden />}>
        {t('notices.reload')}
      </Button>
    </div>
  );
}
