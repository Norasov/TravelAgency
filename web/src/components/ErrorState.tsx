import { RefreshCw, WifiOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '@/api/client';
import { Button } from './ui/Button';

/** «Не получилось» или «Нет связи с сервером» с кнопкой «Повторить» (ТЗ 6.3, 7.4). */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useTranslation();
  const network = error instanceof ApiError && error.isNetwork;
  return (
    <div className="flex items-center justify-between gap-6 rounded-lg border border-white/20 bg-white/10 p-6" role="alert">
      <div className="flex items-center gap-3">
        {network ? <WifiOff className="size-6 text-ice-blue" aria-hidden /> : null}
        <p className="font-body text-body-md">{network ? t('errors.network') : t('errors.generic')}</p>
      </div>
      <Button variant="secondary" onClick={onRetry} icon={<RefreshCw className="size-4" aria-hidden />}>
        {t('errors.retry')}
      </Button>
    </div>
  );
}
