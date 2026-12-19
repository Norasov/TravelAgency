import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Plus, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import type { BookingStatus } from '@/components/StatusBadge';
import { StatusBadge } from '@/components/StatusBadge';
import { useStaffBookings, useStaffStayBookings } from '@/api/staff';
import { SEARCH_DELAY, useDebounced } from '@/api/tours';
import { ErrorState } from '@/components/ErrorState';
import { DatesField } from '@/components/DatesField';
import { useMoney } from '@/components/Money';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { TableScroll } from '@/components/ui/TableScroll';
import { cn } from '@/lib/cn';
import { formatDay, parseDateOnly } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { BookingDetails, useDateTime } from './BookingDetails';
import { StayBookingDetails } from './StayBookingDetails';
import { Empty, LeaveGuard, PageHead, SkeletonRows, SortTh, table, td, th, useSlashFocus, useUrlState } from './ui';

const STATUSES: BookingStatus[] = ['New', 'Confirmed', 'Paid', 'Completed', 'Cancelled', 'Expired'];

interface Row {
  id: string;
  number: string;
  status: BookingStatus;
  client: string;
  title: string;
  start: string;
  end: string;
  total: number;
  paid: number;
  expires?: string;
  prepay?: number;
}

/**
 * Брони туров Э-3.5 и гостевых домов Э-3.8: список слева, карточка брони справа на одном экране (ТЗ 3.1).
 * Фильтры, сортировка и страница — в адресе; переход к другой брони с открытой формой спрашивает подтверждение.
 */
export function BookingsPage({ kind }: { kind: 'tour' | 'stay' }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const dateTime = useDateTime();
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { get, set, page } = useUrlState();
  const search = useRef<HTMLInputElement>(null);
  useSlashFocus(search);
  const base = kind === 'tour' ? '/staff/bookings' : '/staff/stay-bookings';
  const query = {
    status: get('status'),
    startFrom: get('from'),
    startTo: get('to'),
    number: get('number'),
    guesthouseId: get('house'),
    sortBy: get('sort'),
    sortDesc: get('sort') ? get('desc') === '1' : undefined,
    page,
  };
  const tours = useStaffBookings(query, kind === 'tour');
  const stays = useStaffStayBookings({ ...query, sortBy: query.sortBy === 'startDate' ? 'checkin' : query.sortBy === 'createdAt' ? 'created' : query.sortBy }, kind === 'stay');
  // Номер ищем после паузы в наборе, а не на каждую букву.
  const [number, setNumber] = useState(query.number ?? '');
  const typed = useDebounced(number.trim(), SEARCH_DELAY);
  useEffect(() => {
    if (typed !== (query.number ?? '')) set({ number: typed });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- реагируем только на набранный текст
  }, [typed]);
  const list = kind === 'tour' ? tours : stays;

  useEffect(() => {
    document.title = `${t(kind === 'tour' ? 'layout.staffBookings' : 'layout.stayBookings')} — TravelAgency`;
  }, [t, kind]);

  const rows: Row[] | undefined =
    kind === 'tour'
      ? tours.data?.data?.map((b) => ({ id: b.id!, number: b.number!, status: b.status as BookingStatus, client: b.clientName!, title: b.tourTitle!, start: b.startDate!, end: b.endDate!, total: b.totalAmount ?? 0, paid: b.paidAmount ?? 0, expires: b.expiresAt, prepay: b.prepaymentAmount }))
      : stays.data?.data?.map((b) => ({ id: b.id!, number: b.number!, status: b.status as BookingStatus, client: b.clientName!, title: `${b.guesthouseName} · ${b.roomName}`, start: b.checkIn!, end: b.checkOut!, total: b.totalAmount ?? 0, paid: b.paidAmount ?? 0 }));
  const open = (rowId: string) => navigate({ pathname: `${base}/${rowId}`, search: location.search });
  const day = (v: string) => formatDay(parseDateOnly(v), language, false);
  const onSort = (field: string, desc: boolean) => set({ sort: field, desc: desc ? 1 : undefined });

  return (
    <LeaveGuard>
      <div className="flex flex-col gap-6">
        <PageHead
          title={t(kind === 'tour' ? 'layout.staffBookings' : 'layout.stayBookings')}
          lead={list.data ? t('staff.found', { count: list.data.totalRecords }) : undefined}
          actions={
            kind === 'tour' ? (
              <ButtonLink to="/staff/bookings/new">
                <Plus className="size-5" strokeWidth={2} aria-hidden />
                {t('staff.newBooking')}
              </ButtonLink>
            ) : undefined
          }
        />
        <div className="grid grid-cols-3 gap-3">
          <Field
            ref={search}
            label={t('staff.numberSearch')}
            placeholder="TA-2026-000001"
            icon={<Search />}
            value={number}
            onChange={(e) => setNumber(e.target.value)}
          />
          <Select label={t('staff.status')} value={query.status ?? ''} onChange={(e) => set({ status: e.target.value })}>
            <option value="">{t('staff.anyStatus')}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}`)}
              </option>
            ))}
          </Select>
          <DatesField
            label={t(kind === 'tour' ? 'staff.startDates' : 'staff.stayDates')}
            placeholder={t('staff.anyDates')}
            from={query.startFrom}
            to={query.startTo}
            onChange={(from, to) => set({ from, to })}
          />
        </div>

        {query.status || query.startFrom || query.number || query.guesthouseId ? (
          <Button
            variant="secondary"
            className="self-start"
            onClick={() => {
              setNumber('');
              set({ status: undefined, from: undefined, to: undefined, number: undefined, house: undefined, sort: undefined, desc: undefined });
            }}
          >
            {t('catalog.reset')}
          </Button>
        ) : null}
        {list.isError ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : (
          <div className={cn('grid items-start gap-6', id ? 'grid-cols-[minmax(0,5fr)_minmax(0,7fr)]' : 'grid-cols-1')}>
            <div className="flex min-w-0 flex-col gap-4">
              {rows && rows.length === 0 ? (
                <Empty>{t('staff.noBookings')}</Empty>
              ) : (
                <TableScroll label={t('staff.bookingsTable')}>
                  <table className={cn(table, list.isPlaceholderData && 'opacity-60')}>
                    <thead>
                      <tr>
                        <th scope="col" className={th}>
                          {t('staff.col.number')}
                        </th>
                        <th scope="col" className={th}>
                          {t('staff.col.client')}
                        </th>
                        {id ? null : (
                          <>
                            <th scope="col" className={th}>
                              {t(kind === 'tour' ? 'staff.col.tour' : 'staff.col.stay')}
                            </th>
                            <SortTh label={t(kind === 'tour' ? 'staff.col.start' : 'staff.col.checkIn')} field="startDate" sortBy={query.sortBy} desc={query.sortDesc} onSort={onSort} />
                            <SortTh label={t('staff.col.total')} field="total" sortBy={query.sortBy} desc={query.sortDesc} onSort={onSort} className="text-right" />
                          </>
                        )}
                        {id ? null : (
                          <th scope="col" className={th}>
                            {t('staff.status')}
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {rows
                        ? rows.map((r) => (
                            <tr
                              key={r.id}
                              onClick={() => open(r.id)}
                              aria-selected={r.id === id}
                              className={cn('cursor-pointer transition-colors duration-state-change hover:bg-dark-surface-container', r.id === id && 'bg-dark-surface-container-high')}
                            >
                              <td className={cn(td, 'whitespace-nowrap')}>
                                {/* Ссылка — для клавиатуры и «открыть в новой вкладке»; клик по строке делает то же самое. */}
                                <Link to={{ pathname: `${base}/${r.id}`, search: location.search }} className="font-label text-label-lg hover:text-sky-accent" onClick={(e) => e.stopPropagation()}>
                                  {r.number}
                                </Link>
                                {kind === 'tour' && r.status === 'New' && r.expires ? <span className="mt-1 block text-body-sm text-dark-on-surface-variant">{t('myBookings.prepayBy', { amount: money.short(r.prepay ?? 0), date: dateTime(r.expires) })}</span> : null}
                                {id ? (
                                  <div className="mt-1">
                                    <StatusBadge status={r.status} className="whitespace-nowrap" />
                                  </div>
                                ) : null}
                              </td>
                              <td className={td}>
                                {r.client}
                                {id ? <span className="block text-body-sm text-dark-on-surface-variant">{day(r.start)}</span> : null}
                              </td>
                              {id ? null : (
                                <>
                                  <td className={cn(td, 'max-w-64 truncate')} title={r.title}>
                                    {r.title}
                                  </td>
                                  <td className={cn(td, 'whitespace-nowrap tabular-nums')}>{day(r.start)}</td>
                                  <td className={cn(td, 'whitespace-nowrap text-right tabular-nums')}>
                                    {money.short(r.total)}
                                    {r.paid > 0 && r.paid < r.total ? <span className="block text-body-sm text-dark-on-surface-variant">{t('staff.paidOf', { paid: money.short(r.paid) })}</span> : null}
                                  </td>
                                </>
                              )}
                              {id ? null : (
                                <td className={td}>
                                  <span className="flex items-center justify-between gap-2">
                                    <StatusBadge status={r.status} className="whitespace-nowrap" />
                                    <ChevronRight className="size-5 shrink-0 text-dark-on-surface-variant" aria-hidden />
                                  </span>
                                </td>
                              )}
                            </tr>
                          ))
                        : <SkeletonRows cols={id ? 2 : 6} />}
                    </tbody>
                  </table>
                </TableScroll>
              )}
              <Pagination page={page} total={list.data?.totalPages ?? 1} onChange={(p) => set({ page: p })} />
            </div>
            {id ? <div className="min-w-0">{kind === 'tour' ? <BookingDetails key={id} id={id} /> : <StayBookingDetails key={id} id={id} />}</div> : null}
          </div>
        )}
      </div>
    </LeaveGuard>
  );
}
