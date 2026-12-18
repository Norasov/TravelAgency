import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { useChangeTourRequestStatus, useTourRequests, type TourRequestStatus } from '@/api/tourRequests';
import { ErrorState } from '@/components/ErrorState';
import { Pagination } from '@/components/ui/Pagination';
import { TableScroll } from '@/components/ui/TableScroll';
import { formatDay } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { Empty, PageHead, Panel, SkeletonRows, table, td, th } from './ui';

const statuses: TourRequestStatus[] = ['New', 'Contacted', 'Closed'];

export function TourRequestsPage() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const status = params.get('status') || undefined;
  const requests = useTourRequests(page, status);
  const change = useChangeTourRequestStatus();

  useEffect(() => { document.title = `${t('layout.tourRequests')} — TravelAgency`; }, [t]);
  const setFilter = (next: string) => setParams(next ? { status: next } : {});

  return <div className="flex flex-col gap-6">
    <PageHead title={t('layout.tourRequests')} lead={requests.data ? t('staff.requests.count', { count: requests.data.totalRecords }) : undefined} />
    <label className="flex items-center gap-3 font-body text-body-md">
      {t('staff.requests.filter')}
      <select aria-label={t('staff.requests.filter')} value={status ?? ''} onChange={(e) => setFilter(e.target.value)} className="rounded-field border border-white/25 bg-dark-surface-container px-3 py-2 text-on-lapis">
        <option value="">{t('staff.requests.all')}</option>
        {statuses.map((s) => <option key={s} value={s}>{t(`staff.requests.status.${s}`)}</option>)}
      </select>
    </label>
    {requests.isError ? <ErrorState error={requests.error} onRetry={() => void requests.refetch()} /> :
      requests.data?.data?.length === 0 ? <Empty>{t('staff.requests.empty')}</Empty> :
      <Panel>
        <TableScroll label={t('layout.tourRequests')}><table className={table}>
          <thead><tr>
            <th scope="col" className={th}>{t('staff.requests.created')}</th>
            <th scope="col" className={th}>{t('staff.requests.contact')}</th>
            <th scope="col" className={th}>{t('staff.requests.dates')}</th>
            <th scope="col" className={th}>{t('staff.requests.wishes')}</th>
            <th scope="col" className={th}>{t('staff.requests.statusLabel')}</th>
          </tr></thead>
          <tbody>{requests.data?.data ? requests.data.data.map((r) => <tr key={r.id}>
            <td className={td}>{formatDay(new Date(r.createdAt), language)}</td>
            <td className={td}><strong className="block">{r.name}</strong><a className="text-sky-accent hover:underline" href={`tel:${r.phone}`}>{r.phone}</a><span className="block text-body-sm">{r.language}</span></td>
            <td className={td}>{r.dateFrom && r.dateTo ? `${r.dateFrom} — ${r.dateTo}` : '—'}</td>
            <td className={`${td} max-w-80 whitespace-pre-wrap break-words`}>{r.wishes || '—'}</td>
            <td className={td}>
              <select aria-label={`${t('staff.requests.statusLabel')}: ${r.name}`} value={r.status} disabled={change.isPending} onChange={(e) => change.mutate({ id: r.id, status: e.target.value as TourRequestStatus })} className="rounded-field border border-white/25 bg-dark-surface-container px-2 py-2 text-on-lapis">
                {statuses.map((s) => <option key={s} value={s}>{t(`staff.requests.status.${s}`)}</option>)}
              </select>
            </td>
          </tr>) : <SkeletonRows cols={5} />}</tbody>
        </table></TableScroll>
        {change.isError ? <p role="alert">{t('errors.generic')}</p> : null}
      </Panel>}
    {requests.data && requests.data.totalPages > 1 ? <Pagination page={page} total={requests.data.totalPages} onChange={(next) => setParams({ ...(status ? { status } : {}), page: String(next) })} /> : null}
  </div>;
}
