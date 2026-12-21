import { useTranslation } from 'react-i18next';
import { useDomestic, useManagers, usePartnerReport, useSales, useTop, type Period } from '@/api/admin';
import { ErrorState } from '@/components/ErrorState';
import { useMoney } from '@/components/Money';
import { DatesField } from '@/components/DatesField';
import { TableScroll } from '@/components/ui/TableScroll';
import { cn } from '@/lib/cn';
import { formatDecimal, formatNumber, parseDateOnly, toDateOnly } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { Empty, PageHead, Panel, table, td, th, useUrlState } from '@/features/staff/ui';
import { RevenueList } from './Charts';
import { Segmented, useTitle } from './ui';

type Preset = 'month' | 'last' | 'year' | 'custom';

/** Период отчёта (ФФ-5.5): этот месяц, прошлый, год с начала, свой. */
export function periodOf(preset: Preset, today: Date, from?: string, to?: string): Period {
  const y = today.getFullYear();
  const m = today.getMonth();
  const d = (yy: number, mm: number, dd: number) => toDateOnly(new Date(yy, mm, dd));
  switch (preset) {
    case 'last':
      return { from: d(y, m - 1, 1), to: d(y, m, 0) };
    case 'year':
      return { from: d(y, 0, 1), to: toDateOnly(today) };
    case 'custom':
      return { from: from ?? d(y, m, 1), to: to ?? toDateOnly(today) };
    default:
      return { from: d(y, m, 1), to: toDateOnly(today) };
  }
}

export function ReportsPage() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  useTitle('layout.reports');
  const { get, set } = useUrlState();
  const preset = (['month', 'last', 'year', 'custom'].includes(get('p') ?? '') ? get('p') : 'month') as Preset;
  const period = periodOf(preset, new Date(), get('from'), get('to'));
  const sales = useSales(period);
  const top = useTop(period);
  const managers = useManagers(period);
  const partners = usePartnerReport(period);
  const domestic = useDomestic(period);
  const num = (n: number) => formatNumber(n, language);
  // Год пишется у первого месяца и у января, остальные — только месяц: подписи оси не налезают друг на друга.
  const monthName = (yy: number, mm: number, first: boolean) =>
    new Intl.DateTimeFormat(
      language === 'en' ? 'en-GB' : 'ru-RU',
      first || mm === 1 ? { month: 'short', year: 'numeric' } : { month: 'short' },
    )
      .format(new Date(yy, mm - 1, 1))
      .replace(/\s+г\.$/, ''); // \s+, not \s?: otherwise "авг." loses its "г."
  const months = domestic.data?.months ?? [];
  const sums = months.map((x) => (x.domesticRevenue ?? 0) + (x.abroadRevenue ?? 0));
  const sum = sums.reduce((a, b) => a + b, 0);
  const inside = domestic.data?.domesticRevenue ?? 0;
  const outside = domestic.data?.abroadRevenue ?? 0;
  const domesticShare = inside + outside > 0 ? Math.max(0, Math.min(100, (100 * inside) / (inside + outside))) : 0;
  const labels = months.map((x, i) => monthName(x.year!, x.month!, i === 0));
  const s = sales.data;

  return (
    <div className="flex flex-col gap-6">
      <div className="report-heading">
      <PageHead
        title={t('layout.reports')}
        lead={t('admin.reports.lead', {
          from: parseDateOnly(period.from).toLocaleDateString(language === 'en' ? 'en-GB' : 'ru-RU'),
          to: parseDateOnly(period.to).toLocaleDateString(language === 'en' ? 'en-GB' : 'ru-RU'),
        })}
      />
      <div className="flex flex-wrap items-end gap-4">
        <Segmented
          label={t('admin.reports.period')}
          value={preset}
          onChange={(p) =>
            set({
              p: p === 'month' ? undefined : p,
              from: p === 'custom' ? period.from : undefined,
              to: p === 'custom' ? period.to : undefined,
            })
          }
          options={(['month', 'last', 'year', 'custom'] as const).map((p) => ({
            value: p,
            label: t(`admin.reports.preset.${p}`),
          }))}
        />
        {preset === 'custom' ? (
          <DatesField
            label={t('admin.reports.dates')}
            placeholder={t('admin.reports.pickDates')}
            from={period.from}
            to={period.to}
            onChange={(from, to) => {
              if (from && to) set({ from, to });
            }}
          />
        ) : null}
      </div>

      </div>
      {sales.isError ? (
        <ErrorState error={sales.error} onRetry={() => void sales.refetch()} />
      ) : (
        <dl className={cn('grid grid-cols-3 gap-4', sales.isPlaceholderData && 'opacity-60')} data-testid="sales">
          {(
            [
              ['revenue', s ? money.short(s.revenue ?? 0) : undefined],
              ['received', s ? money.short(s.paymentsReceived ?? 0) : undefined],
              ['refunds', s ? money.short(s.refundsPaid ?? 0) : undefined],
              ['bookings', s ? num(s.bookingsCount ?? 0) : undefined],
              ['tourists', s ? num(s.touristsCount ?? 0) : undefined],
              ['cancelled', s ? num((s.cancellationsCount ?? 0) + (s.expiredCount ?? 0)) : undefined],
            ] as const
          ).map(([key, value]) => (
            <div
              key={key}
              className="flex flex-col gap-2 rounded-pill border border-dark-outline-variant bg-dark-surface-container-low p-5"
            >
              <dt className="font-label text-label-md text-dark-on-surface-variant">{t(`admin.reports.kpi.${key}`)}</dt>
              <dd className="font-headline text-title-lg tabular-nums">
                {value ?? <span className="block h-7 w-20 animate-pulse rounded bg-dark-surface-container-high" aria-busy />}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <div className="report-pair">
      <Panel title={t('admin.reports.byMonth')}>
        {domestic.isError ? (
          <ErrorState error={domestic.error} onRetry={() => void domestic.refetch()} />
        ) : !domestic.data ? (
          <div className="h-64 animate-pulse rounded-field bg-dark-surface-container" aria-busy />
        ) : months.length === 0 ? (
          <Empty>{t('admin.reports.noData')}</Empty>
        ) : (
          <>
            <section className="revenue-summary lake-switch grid gap-4">
              <h3>{t('admin.reports.revenue')}</h3>
              <strong className="font-headline text-headline-lg">{money.long(sum)}</strong>
              {sums.length > 0 && (
                <p>
                  {t('lake.avg')} · {money.short(sum / sums.length)}
                </p>
              )}
              <div className="monthly-values">
                {sums.map((amount, i) => (
                  <div key={i} className="grid gap-1">
                    <span>{labels[i]}</span>
                    <strong>{money.short(amount)}</strong>
                    {amount > 0 && amount === Math.max(...sums) && <small className="text-sky-accent">{t('lake.peak')}</small>}
                  </div>
                ))}
              </div>
            </section>
            <NumbersTable
              caption={t('admin.reports.byMonth')}
              head={[t('admin.reports.month'), t('admin.reports.revenue'), t('admin.reports.tourists')]}
              rows={months.map((x, i) => [
                labels[i],
                money.short((x.domesticRevenue ?? 0) + (x.abroadRevenue ?? 0)),
                num((x.domesticTourists ?? 0) + (x.abroadTourists ?? 0)),
              ])}
            />
          </>
        )}
      </Panel>

      <Panel title={t('admin.reports.domestic')}>
        {domestic.data && months.length ? (
          <>
            <p className="font-body text-body-md text-dark-on-surface-variant">
              {t('admin.reports.domesticLead', {
                domestic: money.short(domestic.data.domesticRevenue ?? 0),
                abroad: money.short(domestic.data.abroadRevenue ?? 0),
                share: formatDecimal(domestic.data.foreignClientsShare ?? 0, language, 1),
              })}
            </p>
            <div className="revenue-split">
              <div
                role="img"
                aria-label={t('admin.reports.domestic')}
                style={{
                  background: inside + outside > 0 ? 'conic-gradient(#24d7dd ' + domesticShare + '%, #f59e0b 0)' : '#344861',
                }}
              >
                <strong>{inside + outside > 0 ? formatDecimal(domesticShare, language, 1) + '%' : '—'}</strong>
              </div>
              <dl>
                <dt>{t('admin.reports.inside')}</dt>
                <dd>{money.long(inside)}</dd>
                <dt>{t('admin.reports.outside')}</dt>
                <dd>{money.long(outside)}</dd>
              </dl>
            </div>
            <NumbersTable
              caption={t('admin.reports.domestic')}
              head={[
                t('admin.reports.month'),
                t('admin.reports.inside'),
                t('admin.reports.tourists'),
                t('admin.reports.outside'),
                t('admin.reports.tourists'),
              ]}
              rows={months.map((x, i) => [
                labels[i],
                money.short(x.domesticRevenue ?? 0),
                num(x.domesticTourists ?? 0),
                money.short(x.abroadRevenue ?? 0),
                num(x.abroadTourists ?? 0),
              ])}
            />
          </>
        ) : domestic.data ? (
          <Empty>{t('admin.reports.noData')}</Empty>
        ) : (
          <div className="h-64 animate-pulse rounded-field bg-dark-surface-container" aria-busy />
        )}
      </Panel>

      </div>
      <div className="report-ledger">
        <Panel title={t('admin.reports.top')}>
          {top.isError ? (
            <ErrorState error={top.error} onRetry={() => void top.refetch()} />
          ) : !top.data ? (
            <div className="h-48 animate-pulse rounded-field bg-dark-surface-container" aria-busy />
          ) : top.data.destinationsByRevenue?.length ? (
            <>
              <RevenueList
                label={t('admin.reports.top')}
                format={money.short}
                items={top.data.destinationsByRevenue
                  .slice(0, 8)
                  .map((d) => ({
                    id: d.id!,
                    label: d.name!,
                    value: d.revenue ?? 0,
                    note: t('admin.reports.bookingsN', { count: d.bookingsCount ?? 0 }),
                  }))}
              />
              <NumbersTable
                caption={t('admin.reports.top')}
                head={[t('admin.reports.destination'), t('admin.reports.bookings'), t('admin.reports.revenue')]}
                rows={top.data.destinationsByRevenue.map((d) => [
                  d.name!,
                  num(d.bookingsCount ?? 0),
                  money.short(d.revenue ?? 0),
                ])}
              />
            </>
          ) : (
            <Empty>{t('admin.reports.noData')}</Empty>
          )}
        </Panel>
        <Panel title={t('admin.reports.managers')}>
          {managers.isError ? (
            <ErrorState error={managers.error} onRetry={() => void managers.refetch()} />
          ) : !managers.data ? (
            <div className="h-48 animate-pulse rounded-field bg-dark-surface-container" aria-busy />
          ) : managers.data.length ? (
            <>
              <RevenueList
                label={t('admin.reports.managers')}
                format={money.short}
                items={[...managers.data]
                  .sort((a, b) => (b.revenue ?? 0) - (a.revenue ?? 0))
                  .map((m) => ({
                    id: m.managerId!,
                    label: m.fullName!,
                    value: m.revenue ?? 0,
                    note: t('admin.reports.bookingsN', { count: m.bookingsCount ?? 0 }),
                  }))}
              />
              <NumbersTable
                caption={t('admin.reports.managers')}
                head={[t('admin.reports.manager'), t('admin.reports.bookings'), t('admin.reports.revenue')]}
                rows={managers.data.map((m) => [m.fullName!, num(m.bookingsCount ?? 0), money.short(m.revenue ?? 0)])}
              />
            </>
          ) : (
            <Empty>{t('admin.reports.noData')}</Empty>
          )}
        </Panel>
      </div>

      <Panel title={t('admin.reports.partners')}>
        {partners.isError ? (
          <ErrorState error={partners.error} onRetry={() => void partners.refetch()} />
        ) : !partners.data ? (
          <div className="h-32 animate-pulse rounded-field bg-dark-surface-container" aria-busy />
        ) : partners.data.length ? (
          <NumbersTable
            open
            caption={t('admin.reports.partners')}
            head={[
              t('admin.partners.company'),
              t('admin.reports.bookings'),
              t('admin.reports.revenue'),
              t('partner.payouts.commission'),
              t('partner.payouts.amount'),
            ]}
            rows={partners.data.map((p) => [
              <>
                {p.companyName}
                <span className="block text-body-sm text-dark-on-surface-variant">
                  {t(`partner.type.${p.type}`)} · {formatDecimal(p.commissionPercent ?? 0, language)} %
                </span>
              </>,
              num(p.bookingsCount ?? 0),
              money.short(p.revenue ?? 0),
              money.short(p.commissionAmount ?? 0),
              money.short(p.partnerAmount ?? 0),
            ])}
          />
        ) : (
          <Empty>{t('admin.reports.noData')}</Empty>
        )}
      </Panel>
    </div>
  );
}

/** Таблица с числами под графиком (ФФ-5.5): свёрнута, чтобы не удлинять страницу, но всегда доступна. */
function NumbersTable({
  caption,
  head,
  rows,
  open,
}: {
  caption: string;
  head: string[];
  rows: React.ReactNode[][];
  open?: boolean;
}) {
  const { t } = useTranslation();
  const body = (
    <TableScroll label={caption}>
      <table className={table}>
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={`${h}-${i}`} scope="col" className={cn(th, i > 0 && 'text-right')}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={cn(td, j > 0 && 'whitespace-nowrap text-right tabular-nums')}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
  if (open) return body;
  return (
    <details className="group">
      <summary className="cursor-pointer font-label text-label-md text-sky-accent hover:underline">
        {t('admin.reports.showNumbers')}
      </summary>
      <div className="mt-3">{body}</div>
    </details>
  );
}
