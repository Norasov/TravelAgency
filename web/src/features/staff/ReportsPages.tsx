import { useEffect, useState } from 'react';
import { MessageCircle, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { useDebtors, useOccupancy, useStayOccupancy, type Debtor } from '@/api/staff';
import { DatesField } from '@/components/DatesField';
import { ErrorState } from '@/components/ErrorState';
import { useMoney } from '@/components/Money';
import { StatusBadge, type BookingStatus } from '@/components/StatusBadge';
import { Select } from '@/components/ui/Select';
import { TableScroll } from '@/components/ui/TableScroll';
import { cn } from '@/lib/cn';
import { formatDay, formatNumber, parseDateOnly, toDateOnly } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { whatsapp } from './ClientsPage';
import { Empty, PageHead, rowHover, SkeletonRows, SortTh, table, td, th, useUrlState } from './ui';

/** Полоса загрузки: число рядом всегда, цвет — только подсказка (ТЗ 6.2). */
export function Load({ percent }: { percent: number }) {
  const language = usePrefs((s) => s.language);
  return (
    <span className="flex items-center gap-3 whitespace-nowrap">
      <span className="h-2 w-24 shrink-0 overflow-hidden rounded-full bg-dark-surface-container-high" aria-hidden>
        <span className="block h-full rounded-full bg-sky-accent" style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
      </span>
      <span className="tabular-nums">{formatNumber(Math.round(percent), language)} %</span>
    </span>
  );
}

/**
 * Должники Э-3.9 (ФФ-3.6, ФТ-8.5): кто должен доплатить и сколько дней до выезда.
 * «Позвонить» и «Написать в WhatsApp» с готовым текстом напоминания.
 */
export function DebtorsPage() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const navigate = useNavigate();
  const debtors = useDebtors();
  const { get, set } = useUrlState();
  const sortBy = get('sort') ?? 'daysLeft';
  const desc = get('desc') === '1';

  useEffect(() => {
    document.title = `${t('layout.debtors')} — TravelAgency`;
  }, [t]);

  if (debtors.isError) return <ErrorState error={debtors.error} onRetry={() => void debtors.refetch()} />;
  const key = (d: Debtor) => (sortBy === 'debt' ? (d.debt ?? 0) : (d.daysLeft ?? 0));
  const rows = debtors.data?.slice().sort((a, b) => (key(a) - key(b)) * (desc ? -1 : 1));
  const total = debtors.data?.reduce((s, d) => s + (d.debt ?? 0), 0) ?? 0;
  const day = (v: string) => formatDay(parseDateOnly(v), language);
  const reminder = (d: Debtor) =>
    t('staff.debtors.reminder', { name: d.clientName, debt: money.short(d.debt ?? 0), number: d.number, tour: d.tourTitle, date: day(d.startDate!) });

  return (
    <div className="flex flex-col gap-6">
      <PageHead title={t('layout.debtors')} lead={debtors.data ? t('staff.debtors.lead', { count: debtors.data.length, total: money.short(total) }) : undefined} />
      {rows && rows.length === 0 ? (
        <Empty>{t('staff.debtors.none')}</Empty>
      ) : (
        <TableScroll label={t('layout.debtors')}>
          <table className={table}>
            <thead>
              <tr>
                <th scope="col" className={th}>
                  {t('staff.col.number')}
                </th>
                <th scope="col" className={th}>
                  {t('staff.col.client')}
                </th>
                <th scope="col" className={th}>
                  {t('staff.col.tour')}
                </th>
                <SortTh label={t('staff.debtors.daysLeft')} field="daysLeft" sortBy={sortBy} desc={desc} onSort={(f, d) => set({ sort: f, desc: d ? 1 : undefined })} />
                <SortTh label={t('staff.debtors.debt')} field="debt" sortBy={sortBy} desc={desc} onSort={(f, d) => set({ sort: f, desc: d ? 1 : undefined })} className="text-right" />
                <th scope="col" className={th}>
                  <span className="sr-only">{t('staff.debtors.contact')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows
                ? rows.map((d) => (
                    <tr key={d.bookingId} className={rowHover} onClick={() => navigate(`/staff/bookings/${d.bookingId}`)}>
                      <td className={cn(td, 'whitespace-nowrap')}>
                        <Link to={`/staff/bookings/${d.bookingId}`} className="font-label text-label-lg hover:text-sky-accent" onClick={(e) => e.stopPropagation()}>
                          {d.number}
                        </Link>
                        <StatusBadge status={d.status as BookingStatus} className="mt-1 flex w-fit" />
                      </td>
                      <td className={td}>
                        {d.clientName}
                        <span className="block whitespace-nowrap text-body-sm tabular-nums text-dark-on-surface-variant">{d.phone}</span>
                      </td>
                      <td className={td}>
                        {d.tourTitle}
                        <span className="block text-body-sm text-dark-on-surface-variant">{day(d.startDate!)}</span>
                      </td>
                      <td className={cn(td, 'tabular-nums')}>{t('staff.debtors.days', { count: d.daysLeft ?? 0 })}</td>
                      <td className={cn(td, 'whitespace-nowrap text-right tabular-nums')}>
                        {money.short(d.debt ?? 0)}
                        <span className="block text-body-sm text-dark-on-surface-variant">{t('staff.paidOf', { paid: money.short(d.paidAmount ?? 0) })}</span>
                      </td>
                      <td className={td} onClick={(e) => e.stopPropagation()}>
                        <span className="flex justify-end gap-2">
                          <a href={`tel:${d.phone!.replace(/[^\d+]/g, '')}`} aria-label={t('staff.debtors.call', { name: d.clientName })} className="flex size-11 items-center justify-center rounded-field border border-white/20 hover:bg-white/10">
                            <Phone className="size-5 text-sky-accent" aria-hidden />
                          </a>
                          <a
                            href={whatsapp(d.phone!, reminder(d))}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={t('staff.debtors.whatsapp', { name: d.clientName })}
                            className="flex size-11 items-center justify-center rounded-field border border-white/20 hover:bg-white/10"
                          >
                            <MessageCircle className="size-5 text-sky-accent" aria-hidden />
                          </a>
                        </span>
                      </td>
                    </tr>
                  ))
                : <SkeletonRows cols={6} />}
            </tbody>
          </table>
        </TableScroll>
      )}
    </div>
  );
}

const PERIODS = [7, 30, 90];

/** Выезды и загрузка Э-3.4: свободные места по ближайшим выездам; строка открывает брони на эту дату. */
export function DeparturesPage() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const navigate = useNavigate();
  const { get, set } = useUrlState();
  const days = PERIODS.includes(Number(get('days'))) ? Number(get('days')) : 30;
  const occupancy = useOccupancy(days);
  const [picked, setPicked] = useState('');
  const today = new Date();
  const dates = Array.from({ length: days }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + i));
  const locale = language === 'tg' ? 'tg-TJ' : language;

  useEffect(() => {
    document.title = `${t('layout.departures')} — TravelAgency`;
  }, [t]);

  if (occupancy.isError) return <ErrorState error={occupancy.error} onRetry={() => void occupancy.refetch()} />;
  const rows = occupancy.data;
  const selected = dates.some(d => toDateOnly(d) === picked) ? picked : '';
  const totals = rows?.reduce((sum, trip) => ({
    free: sum.free + (trip.freeSeats ?? 0),
    reserved: sum.reserved + (trip.reservedSeats ?? 0),
    capacity: sum.capacity + (trip.totalSeats ?? 0),
  }), { free: 0, reserved: 0, capacity: 0 });
  const shown = selected ? rows?.filter(d => d.startDate === selected) : rows;
  const day = (v: string) => formatDay(parseDateOnly(v), language);

  return (
    <div className="flex flex-col gap-6">
      <PageHead
        title={t('layout.departures')}
        actions={
          <div role="group" aria-label={t('staff.period')} className="flex gap-1 rounded-field border border-white/20 p-1">
            {PERIODS.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={p === days}
                onClick={() => set({ days: p })}
                className={cn('min-h-[40px] rounded-[10px] px-4 font-label text-label-md', p === days ? 'bg-sky-accent text-on-sky-accent' : 'hover:bg-white/10')}
              >
                {t('staff.departures.days', { count: p })}
              </button>
            ))}
          </div>
        }
      />
      {totals && rows && rows.length > 0 && (
        <dl className="departure-totals">
          <div><dt>{t('staff.departures.load')}</dt><dd>{totals.capacity ? Math.round(100 * totals.reserved / totals.capacity) + '%' : '—'}</dd></div>
          <div><dt>{t('staff.departures.tripCount')}</dt><dd>{rows.length}</dd></div>
          <div><dt>{t('staff.departures.freeCount')}</dt><dd>{totals.free}</dd></div>
          <div><dt>{t('staff.departures.seats')}</dt><dd>{totals.reserved}</dd></div>
        </dl>
      )}
      {rows && rows.length === 0 ? (
        <Empty>{t('staff.departures.none')}</Empty>
      ) : (
        <div className="departure-calendar">
          <section className="calendar-surface" aria-label={t('layout.departures')}>
            <h2>{day(toDateOnly(today))} — {day(toDateOnly(dates[dates.length - 1]!))}</h2>
            <div className="calendar-days">
              {dates.slice(0, 7).map(date => (
                <strong key={date.getDay()}>{date.toLocaleDateString(locale, { weekday: 'short' })}</strong>
              ))}
              {dates.map(date => {
                const key = toDateOnly(date);
                const trips = rows?.filter(d => d.startDate === key) ?? [];
                const free = trips.reduce((sum,d) => sum + (d.freeSeats ?? 0), 0);
                return <button type="button" key={key} disabled={!trips.length} aria-pressed={selected === key}
                  aria-label={day(key) + ' · ' + t('staff.departures.free', { count: free })}
                  onClick={() => setPicked(selected === key ? '' : key)}>
                  <time dateTime={key}>{date.getDate()}</time>
                  {trips.length > 0 && <span>{t('staff.departures.free', { count: free })}</span>}
                </button>;
              })}
            </div>
          </section>
          <div className="departure-agenda">
          {selected && <button className="mb-3 text-sky-accent" onClick={() => setPicked('')}>{day(selected)} ×</button>}
        <TableScroll label={t('layout.departures')}>
          <table className={cn(table, occupancy.isPlaceholderData && 'opacity-60')}>
            <thead>
              <tr>
                <th scope="col" className={th}>
                  {t('staff.col.start')}
                </th>
                <th scope="col" className={th}>
                  {t('staff.col.tour')}
                </th>
                <th scope="col" className={th}>
                  {t('staff.departures.status')}
                </th>
                <th scope="col" className={cn(th, 'text-right')}>
                  {t('staff.departures.seats')}
                </th>
                <th scope="col" className={th}>
                  {t('staff.departures.load')}
                </th>
              </tr>
            </thead>
            <tbody>
              {shown
                ? shown.map((d) => (
                    <tr key={d.departureId} tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.click(); }} className={cn(rowHover, d.status === 'Cancelled' && 'text-dark-on-surface-variant')} onClick={() => navigate(`/staff/bookings?from=${d.startDate}&to=${d.startDate}`)}>
                      <td className={cn(td, 'whitespace-nowrap tabular-nums')}>{day(d.startDate!)}</td>
                      <td className={td}>
                        {d.tourTitle}
                        <span className="block text-body-sm text-dark-on-surface-variant">{d.destinationName}</span>
                      </td>
                      <td className={td}>{t(`staff.departureStatus.${d.status}`)}</td>
                      <td className={cn(td, 'whitespace-nowrap text-right tabular-nums')}>
                        {t('staff.seats', { reserved: d.reservedSeats, total: d.totalSeats })}
                        <span className="block text-body-sm text-dark-on-surface-variant">{t('staff.departures.free', { count: d.freeSeats })}</span>
                      </td>
                      <td className={td}>
                        <Load percent={d.loadPercent ?? 0} />
                      </td>
                    </tr>
                  ))
                : <SkeletonRows cols={5} />}
            </tbody>
          </table>
        </TableScroll>
          </div>
        </div>
      )}
    </div>
  );
}

/** Загрузка гостевых домов Э-3.10 (ФТ-8.7): за выбранный период по домам и по направлениям. */
export function StayOccupancyPage() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const { get, set } = useUrlState();
  const [from, to] = [get('from'), get('to')];
  const report = useStayOccupancy(from && to ? from : undefined, from && to ? to : undefined);
  const [sort, setSort] = useState<{ by: string; desc: boolean }>({ by: 'occupancy', desc: true });

  useEffect(() => {
    document.title = `${t('layout.stayOccupancy')} — TravelAgency`;
  }, [t]);

  if (report.isError) return <ErrorState error={report.error} onRetry={() => void report.refetch()} />;
  const data = report.data;
  const region = get('region') ?? '';
  const house = get('house') ?? '';
  const regionHouses = data?.guesthouses?.filter(h => !region || h.destinationId === region);
  const houses = regionHouses
    ?.filter(h => !house || h.guesthouseId === house)
    .sort((a, b) => (sort.by === 'name' ? (a.name ?? '').localeCompare(b.name ?? '') : (a.occupancyPercent ?? 0) - (b.occupancyPercent ?? 0)) * (sort.desc ? -1 : 1));
  const day = (v: string) => formatDay(parseDateOnly(v), language);

  return (
    <div className="flex flex-col gap-6">
      <PageHead
        title={t('layout.stayOccupancy')}
        lead={data ? t('staff.stayOccupancy.lead', { from: day(data.from!), to: day(data.to!) }) : undefined}
        actions={<DatesField className="w-80" label={t('staff.period')} placeholder={t('staff.stayOccupancy.next30')} from={from} to={to} onChange={(f, tt) => set({ from: f, to: tt })} />}
      />
      <div className="grid max-w-2xl grid-cols-2 gap-3">
        <Select label={t('staff.stayOccupancy.destination')} value={region} onChange={event => set({ region: event.target.value || undefined, house: undefined })}>
          <option value="">{t('staff.stayOccupancy.allRegions')}</option>
          {Array.from(new Map(data?.guesthouses?.map(h => [h.destinationId, h.destinationName]))).map(([id, name]) =>
            <option key={id} value={id}>{name}</option>)}
        </Select>
        <Select label={t('staff.col.stay')} value={house} onChange={event => set({ house: event.target.value || undefined })}>
          <option value="">{t('staff.stayOccupancy.allHouses')}</option>
          {regionHouses?.map(h => <option key={h.guesthouseId} value={h.guesthouseId}>{h.name}</option>)}
        </Select>
      </div>
      <div className="occupancy-tables grid grid-cols-12 items-start gap-6">
        <div className="col-span-12 xl:col-span-8">
          <TableScroll label={t('staff.stayOccupancy.houses')}>
            <table className={cn(table, report.isPlaceholderData && 'opacity-60')}>
              <caption className="px-4 pt-4 text-left font-title text-title-lg">{t('staff.stayOccupancy.houses')}</caption>
              <thead>
                <tr>
                  <SortTh label={t('staff.col.stay')} field="name" sortBy={sort.by} desc={sort.desc} onSort={(by, desc) => setSort({ by, desc })} />
                  <th scope="col" className={cn(th, 'text-right')}>
                    {t('staff.stayOccupancy.nights')}
                  </th>
                  <th scope="col" className={cn(th, 'text-right')}>{t('staff.stayOccupancy.available')}</th>
                  <th scope="col" className={cn(th, 'text-right')}>{t('staff.stayOccupancy.closed')}</th>
                  <SortTh label={t('staff.departures.load')} field="occupancy" sortBy={sort.by} desc={sort.desc} onSort={(by, desc) => setSort({ by, desc })} />
                </tr>
              </thead>
              <tbody>
                {houses
                  ? houses.map((h) => (
                      <tr key={h.guesthouseId}>
                        <td className={td}>
                          <Link to={`/staff/stay-bookings?house=${h.guesthouseId}`} className="hover:text-sky-accent">
                            {h.name}
                          </Link>
                          <span className="block text-body-sm text-dark-on-surface-variant">{h.destinationName}</span>
                        </td>
                        <td className={cn(td, 'whitespace-nowrap text-right tabular-nums')}>
                          {t('staff.stayOccupancy.booked', { booked: h.bookedNights, total: h.roomNights })}
                        </td>
                        <td className={cn(td, 'text-right')}>{formatNumber(Math.max(0, (h.roomNights ?? 0) - (h.bookedNights ?? 0) - (h.blockedNights ?? 0)), language)}</td>
                        <td className={cn(td, 'text-right')}>{formatNumber(h.blockedNights ?? 0, language)}</td>
                        <td className={td}>
                          <Load percent={h.occupancyPercent ?? 0} />
                        </td>
                      </tr>
                    ))
                  : <SkeletonRows cols={5} />}
              </tbody>
            </table>
          </TableScroll>
        </div>
        <div className="col-span-12 xl:col-span-4">
          <TableScroll label={t('staff.stayOccupancy.destinations')}>
            <table className={table}>
              <caption className="px-4 pt-4 text-left font-title text-title-lg">{t('staff.stayOccupancy.destinations')}</caption>
              <thead>
                <tr>
                  <th scope="col" className={th}>
                    {t('staff.stayOccupancy.destination')}
                  </th>
                  <th scope="col" className={th}>
                    {t('staff.departures.load')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {data?.destinations
                  ? data.destinations.map((d) => (
                      <tr key={d.destinationId}>
                        <td className={td}>
                          {d.destinationName}
                          <span className="block text-body-sm text-dark-on-surface-variant">{t('staff.stayOccupancy.houseCount', { count: d.guesthouses })}</span>
                        </td>
                        <td className={td}>
                          <Load percent={d.occupancyPercent ?? 0} />
                        </td>
                      </tr>
                    ))
                  : <SkeletonRows cols={2} rows={3} />}
              </tbody>
            </table>
          </TableScroll>
        </div>
      </div>
    </div>
  );
}
