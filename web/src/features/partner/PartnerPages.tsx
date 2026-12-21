import { destinationScene } from '@/lib/destinationScene';
import { useEffect, useState, type ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { CalendarPlus, ChevronRight, MapPinned, Phone, Plus, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { api, ApiError } from '@/api/client';
import { queryClient } from '@/api/queryClient';
import { usePartnerDashboard, type DashboardBooking } from '@/api/dashboard';
import { refreshPartner, updatePartnerMe, useMyTours, usePartnerBookings, usePartnerMe, usePayouts, type PartnerMe } from '@/api/partner';
import { useHomeDestinations } from '@/api/tours';
import { DatesField } from '@/components/DatesField';
import { ErrorState } from '@/components/ErrorState';
import { useMoney } from '@/components/Money';
import { StatusBadge, type BookingStatus } from '@/components/StatusBadge';
import { toast } from '@/components/Toast';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { TableScroll } from '@/components/ui/TableScroll';
import { cn } from '@/lib/cn';
import { formatDay, formatDecimal, parseDateOnly } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { PasswordAction } from '@/features/account/ProfilePage';
import { Counter, Empty, isPhotoUrl, LeaveGuard, PageHead, Panel, PhotoField, rowHover, SaveError, SkeletonRows, table, td, TextArea, th, useReportDirty, useUrlState } from '../staff/ui';
import { ModerationBadge } from './Moderation';

const STATUSES: BookingStatus[] = ['New', 'Confirmed', 'Paid', 'Completed', 'Cancelled', 'Expired'];

/** Кабинет показывает данные партнёра; заблокированному сервер отвечает 403 — объясняем, а не показываем «ошибку». */
function useTitle(key: string) {
  const { t } = useTranslation();
  useEffect(() => {
    document.title = `${t(key)} — TravelAgency`;
  }, [t, key]);
}

function MeError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useTranslation();
  if (error instanceof ApiError && error.status === 403) return <Panel title={t('partner.blocked.title')}>{t('partner.blocked.text')}</Panel>;
  return <ErrorState error={error} onRetry={onRetry} />;
}

/** Полоса статуса проверки партнёра (ФФ-4.1). */
function StatusBand({ me }: { me: PartnerMe }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const approved = me.status === 'Approved';
  return (
    <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 rounded-pill border p-5', approved ? 'border-dark-outline-variant bg-dark-surface-container-low' : 'border-dashed border-ice-blue bg-dark-surface-container')} data-testid="partner-status">
      <ModerationBadge status={approved ? 'Approved' : 'Pending'} />
      <p className="min-w-0 flex-1 font-body text-body-md">
        {approved ? t('partner.status.approved', { percent: formatDecimal(me.commissionPercent ?? 0, language) }) : t('partner.status.pending')}
      </p>
      {approved ? null : (
        <Link to="/partner/profile" className="font-label text-label-lg text-sky-accent hover:underline">
          {t('partner.status.fillProfile')}
        </Link>
      )}
    </div>
  );
}

/** Объяснение вместо раздела, который откроется после одобрения партнёра. */
function NotApproved() {
  const { t } = useTranslation();
  return <Empty>{t('partner.notApproved')}</Empty>;
}

/** Главная Э-4.1: короткая сводка с сервера, рассчитанная по всем броням партнёра. */
export function PartnerHomePage() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  useTitle('layout.partnerHome');
  const me = usePartnerMe();
  const approved = me.data?.status === 'Approved';
  const summary = usePartnerDashboard(approved);

  if (me.isError) return <MeError error={me.error} onRetry={() => void me.refetch()} />;
  if (summary.isError) return <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />;

  const trips = summary.data?.upcoming;
  const fresh = summary.data?.recent;
  const earned = summary.data?.pendingPayoutAmount;
  const lastPayout = summary.data?.lastPayoutAmount != null && summary.data?.lastPayoutStatus ? summary.data : null;
  const day = (v: string) => formatDay(parseDateOnly(v), language, false);

  return (
    <div className="flex flex-col gap-6">
      <PageHead title={me.data ? me.data.companyName! : t('layout.partnerHome')} lead={formatDay(new Date(), language)} />
      {me.data ? <StatusBand me={me.data} /> : <div className="h-20 animate-pulse rounded-pill bg-dark-surface-container-low" aria-busy />}
      {me.data && !approved ? (
        <NotApproved />
      ) : (
        <>
          <ul className="grid grid-cols-3 gap-4">
            <Counter to="/partner/bookings?sort=date" icon={<MapPinned />} label={t('partner.home.trips')} value={summary.data?.upcomingTrips} />
            <Counter to="/partner/bookings" icon={<CalendarPlus />} label={t('partner.home.fresh')} value={summary.data?.newBookings} />
            <Counter
              to="/partner/payouts"
              icon={<Wallet />}
              label={t('partner.home.earned')}
              value={earned === undefined ? undefined : Math.round(earned)}
              note={lastPayout ? t('partner.home.lastPayout', { amount: money.short(lastPayout.lastPayoutAmount ?? 0), status: t(`partner.payoutStatus.${lastPayout.lastPayoutStatus}`) }) : t('partner.home.earnedHint')}
            />
          </ul>
          <div className="desk-feed partner-feed">
            <Panel title={t('partner.home.tripsList')}>
              <BookingLines rows={trips} empty={t('partner.home.noTrips')} render={(b) => `${day(b.startDate!)} — ${day(b.endDate!)}`} />
            </Panel>
            <Panel title={t('partner.home.freshList')}>
              <BookingLines rows={fresh} empty={t('partner.home.noFresh')} render={(b) => <StatusBadge status={b.status as BookingStatus} />} />
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}

function BookingLines({ rows, empty, render }: { rows?: DashboardBooking[]; empty: string; render: (b: DashboardBooking) => ReactNode }) {
  const { t } = useTranslation();
  if (!rows) return <div className="h-40 animate-pulse rounded-field bg-dark-surface-container" aria-busy />;
  if (!rows.length) return <p className="font-body text-body-md text-dark-on-surface-variant">{empty}</p>;
  return (
    <ul className="flex flex-col divide-y divide-dark-outline-variant font-body text-body-md">
      {rows.slice(0, 8).map((b) => (
        <li key={b.id} className="desk-entry">
          <span className="min-w-0">
            <span className="font-label text-label-lg">{b.clientName}</span> · {t('partner.persons', { count: b.persons })}
          </span>
          <span>{b.objectTitle}</span>
          <span className="shrink-0 text-right tabular-nums">{render(b)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Мои туры Э-4.2: статус проверки у каждого, причина отказа видна прямо в списке. */
export function PartnerToursPage() {
  const { t } = useTranslation();
  const money = useMoney();
  const navigate = useNavigate();
  useTitle('layout.tours');
  const me = usePartnerMe();
  const tours = useMyTours();
  const approved = me.data?.status === 'Approved';

  if (me.isError) return <MeError error={me.error} onRetry={() => void me.refetch()} />;
  return (
    <div className="flex flex-col gap-6">
      <PageHead
        title={t('partner.tours.title')}
        lead={tours.data ? t('staff.tours.found', { count: tours.data.length }) : undefined}
        actions={
          approved ? (
            <ButtonLink to="/partner/tours/new">
              <Plus className="size-5" strokeWidth={2} aria-hidden />
              {t('staff.tours.new')}
            </ButtonLink>
          ) : undefined
        }
      />
      {me.data && !approved ? <NotApproved /> : null}
      {tours.isError ? (
        <ErrorState error={tours.error} onRetry={() => void tours.refetch()} />
      ) : tours.data && tours.data.length === 0 ? (
        <Empty>{t('partner.tours.none')}</Empty>
      ) : (
        <TableScroll label={t('partner.tours.title')}>
          <table className={table}>
            <thead>
              <tr>
                <th scope="col" className={th}>
                  {t('staff.col.tour')}
                </th>
                <th scope="col" className={th}>
                  {t('partner.check')}
                </th>
                <th scope="col" className={cn(th, 'text-right')}>
                  {t('staff.tours.basePrice')}
                </th>
                <th scope="col" className={cn(th, 'text-right')}>
                  {t('staff.tours.departures')}
                </th>
              </tr>
            </thead>
            <tbody>
              {tours.data
                ? tours.data.map((x) => (
                    <tr key={x.id} className={rowHover} onClick={() => navigate(`/partner/tours/${x.id}`)}>
                      <td className={td}>
                        <Link to={`/partner/tours/${x.id}`} className="font-label text-label-lg hover:text-sky-accent" onClick={(e) => e.stopPropagation()}>
                          {destinationScene(x.destinationName || x.title || '') && (
                            <img alt="" className="object-cover float-left mr-3 h-11 w-14 rounded-lg" loading="lazy"
                              src={destinationScene(x.destinationName || x.title || '') ?? undefined} />
                          )}
                          {x.title}
                        </Link>
                        <span className="block text-body-sm text-dark-on-surface-variant">
                          {x.destinationName} · {t(`tourTypes.${x.tourType}`)} · {t('staff.tours.nights', { count: x.nights })}
                          {x.isActive ? '' : ` · ${t('partner.hidden')}`}
                        </span>
                      </td>
                      <td className={td}>
                        <ModerationBadge status={x.moderationStatus!} />
                        {x.moderationStatus === 'Rejected' && x.moderationComment ? <span className="mt-1 block max-w-80 text-body-sm text-dark-on-surface-variant">{x.moderationComment}</span> : null}
                      </td>
                      <td className={cn(td, 'whitespace-nowrap text-right tabular-nums')}>{money.short(x.basePrice ?? 0)}</td>
                      <td className={cn(td, 'whitespace-nowrap text-right tabular-nums')}>
                        <span className="flex items-center justify-end gap-2">
                          {x.departuresCount}
                          <ChevronRight className="size-5 text-dark-on-surface-variant" aria-hidden />
                        </span>
                      </td>
                    </tr>
                  ))
                : <SkeletonRows cols={4} rows={3} />}
            </tbody>
          </table>
        </TableScroll>
      )}
    </div>
  );
}

/**
 * Брони на мои объекты Э-4.5 (ФФ-4.4): клиент с кнопкой «Позвонить», даты, состав, оплата. Паспортов сервер не отдаёт.
 * Фильтры и страница — в адресе.
 */
export function PartnerBookingsPage() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  useTitle('layout.staffBookings');
  const { get, set, page } = useUrlState();
  const me = usePartnerMe();
  const approved = me.data?.status === 'Approved';
  const query = { kind: get('kind'), status: get('status'), dateFrom: get('from'), dateTo: get('to'), sortBy: get('sort') === 'date' ? ('date' as const) : undefined, page };
  const list = usePartnerBookings(query, approved);
  const rows = list.data?.data;
  const day = (v: string) => formatDay(parseDateOnly(v), language, false);

  if (me.isError) return <MeError error={me.error} onRetry={() => void me.refetch()} />;
  return (
    <div className="flex flex-col gap-6">
      <PageHead title={t('layout.staffBookings')} lead={list.data ? t('staff.found', { count: list.data.totalRecords }) : undefined} />
      {me.data && !approved ? (
        <NotApproved />
      ) : (
        <>
          <div className="grid grid-cols-4 gap-3">
            <Select label={t('partner.bookings.kind')} value={query.kind ?? ''} onChange={(e) => set({ kind: e.target.value })}>
              <option value="">{t('partner.bookings.allKinds')}</option>
              <option value="Tour">{t('partner.bookings.tours')}</option>
              <option value="Guesthouse">{t('partner.bookings.stays')}</option>
            </Select>
            <Select label={t('staff.status')} value={query.status ?? ''} onChange={(e) => set({ status: e.target.value })}>
              <option value="">{t('staff.anyStatus')}</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t(`status.${s}`)}
                </option>
              ))}
            </Select>
            <DatesField label={t('partner.bookings.dates')} placeholder={t('staff.anyDates')} from={query.dateFrom} to={query.dateTo} onChange={(from, to) => set({ from, to })} />
            <Select label={t('partner.bookings.sort')} value={query.sortBy ?? ''} onChange={(e) => set({ sort: e.target.value })}>
              <option value="">{t('partner.bookings.newFirst')}</option>
              <option value="date">{t('partner.bookings.byDate')}</option>
            </Select>
          </div>
          {list.isError ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          ) : rows && rows.length === 0 ? (
            <Empty>{t('partner.bookings.none')}</Empty>
          ) : (
            <TableScroll label={t('layout.staffBookings')}>
              <table className={cn(table, list.isPlaceholderData && 'opacity-60')}>
                <thead>
                  <tr>
                    <th scope="col" className={th}>
                      {t('staff.col.number')}
                    </th>
                    <th scope="col" className={th}>
                      {t('partner.bookings.object')}
                    </th>
                    <th scope="col" className={th}>
                      {t('partner.bookings.guests')}
                    </th>
                    <th scope="col" className={cn(th, 'text-right')}>
                      {t('partner.bookings.money')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows
                    ? rows.map((b) => (
                        <tr key={b.id}>
                          <td className={cn(td, 'whitespace-nowrap')}>
                            <span className="font-label text-label-lg">{b.number}</span>
                            <div className="mt-1">
                              <StatusBadge status={b.status as BookingStatus} />
                            </div>
                          </td>
                          <td className={td}>
                            {b.objectTitle}
                            <span className="block whitespace-nowrap text-body-sm tabular-nums text-dark-on-surface-variant">
                              {day(b.startDate!)} — {day(b.endDate!)}
                            </span>
                          </td>
                          <td className={td}>
                            {b.clientName} · <span className="whitespace-nowrap">{t('partner.persons', { count: b.persons })}</span>
                            {b.tourists?.length ? (
                              <span className="block text-body-sm text-dark-on-surface-variant">{b.tourists.map((x) => `${x.lastName} ${x.firstName}`).join(', ')}</span>
                            ) : null}
                            <a href={`tel:${b.clientPhone?.replace(/[^\d+]/g, '')}`} className="mt-1 flex items-center gap-1.5 whitespace-nowrap font-label text-label-md text-sky-accent hover:underline" aria-label={t('partner.call', { name: b.clientName })}>
                              <Phone className="size-4" aria-hidden />
                              {b.clientPhone}
                            </a>
                          </td>
                          <td className={cn(td, 'whitespace-nowrap text-right tabular-nums')}>
                            <span className="font-label text-label-lg">{money.short(b.partnerAmount ?? 0)}</span>
                            <span className="block text-body-sm text-dark-on-surface-variant">{t('partner.bookings.paid', { paid: money.short(b.paidAmount ?? 0), total: money.short(b.totalAmount ?? 0) })}</span>
                          </td>
                        </tr>
                      ))
                    : <SkeletonRows cols={4} />}
                </tbody>
              </table>
            </TableScroll>
          )}
          <Pagination page={page} total={list.data?.totalPages ?? 1} onChange={(p) => set({ page: p })} />
        </>
      )}
    </div>
  );
}

/** Выплаты Э-4.6 (ФФ-4.5): по месяцам — брони, выручка, комиссия, к выплате, статус. */
export function PartnerPayoutsPage() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  useTitle('layout.payouts');
  const { set, page } = useUrlState();
  const payouts = usePayouts(page);
  const rows = payouts.data?.data;
  const month = (v: string) => new Intl.DateTimeFormat(language === 'tg' ? 'tg' : language, { month: 'long', year: 'numeric' }).format(parseDateOnly(v));

  return (
    <div className="flex flex-col gap-6">
      <PageHead title={t('layout.payouts')} lead={t('partner.payouts.lead')} />
      {payouts.isError ? (
        <ErrorState error={payouts.error} onRetry={() => void payouts.refetch()} />
      ) : rows && rows.length === 0 ? (
        <Empty>{t('partner.payouts.none')}</Empty>
      ) : (
        <TableScroll label={t('layout.payouts')}>
          <table className={table}>
            <thead>
              <tr>
                <th scope="col" className={th}>
                  {t('partner.payouts.month')}
                </th>
                <th scope="col" className={cn(th, 'text-right')}>
                  {t('partner.payouts.bookings')}
                </th>
                <th scope="col" className={cn(th, 'text-right')}>
                  {t('partner.payouts.gross')}
                </th>
                <th scope="col" className={cn(th, 'text-right')}>
                  {t('partner.payouts.commission')}
                </th>
                <th scope="col" className={cn(th, 'text-right')}>
                  {t('partner.payouts.amount')}
                </th>
                <th scope="col" className={th}>
                  {t('staff.status')}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows
                ? rows.map((p) => (
                    <tr key={p.id}>
                      <td className={cn(td, 'first-letter:uppercase')}>{month(p.periodFrom!)}</td>
                      <td className={cn(td, 'text-right tabular-nums')}>{p.bookingsCount}</td>
                      <td className={cn(td, 'whitespace-nowrap text-right tabular-nums')}>{money.short(p.grossAmount ?? 0)}</td>
                      <td className={cn(td, 'whitespace-nowrap text-right tabular-nums')}>−{money.short(p.commissionAmount ?? 0)}</td>
                      <td className={cn(td, 'whitespace-nowrap text-right font-label text-label-lg tabular-nums')}>{money.short(p.payoutAmount ?? 0)}</td>
                      <td className={td}>
                        <span className={cn('inline-flex min-h-7 items-center rounded-full px-3 font-label text-label-md', p.status === 'Paid' ? 'bg-success text-on-success' : 'border border-dashed border-ice-blue text-ice-blue')}>
                          {t(`partner.payoutStatus.${p.status}`)}
                        </span>
                        {p.paidAt ? <span className="block text-body-sm text-dark-on-surface-variant">{formatDay(new Date(p.paidAt), language)}</span> : null}
                      </td>
                    </tr>
                  ))
                : <SkeletonRows cols={6} rows={3} />}
            </tbody>
          </table>
        </TableScroll>
      )}
      <Pagination page={page} total={payouts.data?.totalPages ?? 1} onChange={(p) => set({ page: p })} />
    </div>
  );
}

/** Профиль партнёра Э-4.7: название, телефон, регион, реквизиты; статус и комиссию меняет только администратор. */
export function PartnerProfilePage() {
  useTitle('layout.profile');
  const me = usePartnerMe();
  if (me.isError) return <MeError error={me.error} onRetry={() => void me.refetch()} />;
  if (!me.data) return <div className="h-96 animate-pulse rounded-pill bg-dark-surface-container-low" aria-busy />;
  return (
    <LeaveGuard>
      <ProfileForm me={me.data} />
    </LeaveGuard>
  );
}

function ProfileForm({ me }: { me: PartnerMe }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const destinations = useHomeDestinations();
  const initial = { companyName: me.companyName ?? '', phone: me.phone ?? '', destinationId: me.destinationId ?? '', payoutDetails: me.payoutDetails ?? '', avatarUrl: me.avatarUrl ?? '', aboutRu: me.aboutRu ?? '', aboutTg: me.aboutTg ?? '', aboutEn: me.aboutEn ?? '' };
  const [v, setV] = useState(initial);
  const [touched, setTouched] = useState(false);
  const changed = JSON.stringify(v) !== JSON.stringify(initial);
  useReportDirty('profile', changed);
  const set = (patch: Partial<typeof v>) => setV((p) => ({ ...p, ...patch }));
  const errors = { companyName: v.companyName.trim() ? undefined : t('staff.required'), phone: v.phone.trim() ? undefined : t('staff.required') };
  const save = useMutation({
    mutationFn: () => updatePartnerMe({ companyName: v.companyName.trim(), phone: v.phone.trim(), destinationId: v.destinationId || null, payoutDetails: v.payoutDetails.trim() || null, avatarUrl: v.avatarUrl.trim() || null, aboutRu: v.aboutRu.trim() || null, aboutTg: v.aboutTg.trim() || null, aboutEn: v.aboutEn.trim() || null }),
    onSuccess: async (r) => {
      toast(r.message);
      await refreshPartner();
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="partner-identity">
      <span aria-hidden>{(me.companyName ?? '').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()}</span>
      <PageHead title={me.companyName || t('layout.profile')} actions={<><PasswordAction />{me.status === 'Approved' ? <ButtonLink to={`/partners/${me.id}`}>{t('partner.profile.publicProfile')}</ButtonLink> : null}</>} />
      </div>
      <StatusBand me={me} />
      <div className="partner-settings">
        <form
          className="contents"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            setTouched(true);
            if (!errors.companyName && !errors.phone) save.mutate();
          }}
        >
          <Panel title={t('partner.profile.about')}>
            <Field label={t('partner.profile.companyName')} maxLength={200} value={v.companyName} onChange={(e) => set({ companyName: e.target.value })} error={touched ? errors.companyName : undefined} />
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('staff.client.phone')} type="tel" autoComplete="tel" maxLength={30} value={v.phone} onChange={(e) => set({ phone: e.target.value })} error={touched ? errors.phone : undefined} />
              <Select label={t('partner.profile.region')} value={v.destinationId} onChange={(e) => set({ destinationId: e.target.value })}>
                <option value="">{t('partner.profile.noRegion')}</option>
                {(destinations ?? []).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </div>
            <TextArea id="payout-details" label={t('partner.profile.payoutDetails')} rows={3} maxLength={500} value={v.payoutDetails} onChange={(payoutDetails) => set({ payoutDetails })} />
            <p className="font-body text-body-sm text-dark-on-surface-variant">{t('partner.profile.payoutHint')}</p>
            <div className="partner-bio">
              <h3>{t('partner.profile.publicSection')}</h3>
            <PhotoField label={t('partner.profile.avatarUrl')} value={v.avatarUrl} onChange={(avatarUrl) => set({ avatarUrl })} error={isPhotoUrl(v.avatarUrl.trim()) ? undefined : t('staff.tours.urlError')} />
            <TextArea id="partner-about-ru" label={t('partner.profile.aboutRu')} rows={3} maxLength={2000} value={v.aboutRu} onChange={(aboutRu) => set({ aboutRu })} />
            <TextArea id="partner-about-tg" label={t('partner.profile.aboutTg')} rows={3} maxLength={2000} value={v.aboutTg} onChange={(aboutTg) => set({ aboutTg })} />
            <TextArea id="partner-about-en" label={t('partner.profile.aboutEn')} rows={3} maxLength={2000} value={v.aboutEn} onChange={(aboutEn) => set({ aboutEn })} />
            </div>
            <SaveError error={save.error} />
            <Button type="submit" className="self-end" disabled={!changed || save.isPending} aria-busy={save.isPending || undefined}>
              {t('staff.save')}
            </Button>
          </Panel>
        </form>
        <Panel title={t('partner.profile.account')}>
          <AccountNameForm fullName={me.fullName ?? ''} phone={me.phone ?? ''} />
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-3 font-body text-body-md [overflow-wrap:anywhere]">
            <dt className="text-dark-on-surface-variant">Email</dt>
            <dd className="break-all">{me.email}</dd>
            <dt className="text-dark-on-surface-variant">{t('partner.profile.type')}</dt>
            <dd>{t(`partner.type.${me.type}`)}</dd>
            <dt className="text-dark-on-surface-variant">{t('partner.profile.commission')}</dt>
            <dd className="tabular-nums">{formatDecimal(me.commissionPercent ?? 0, language)} %</dd>
            <dt className="text-dark-on-surface-variant">{t('partner.profile.since')}</dt>
            <dd>{formatDay(new Date(me.createdAt!), language)}</dd>
          </dl>
          <p className="font-body text-body-sm text-dark-on-surface-variant">{t('partner.profile.adminOnly')}</p>
        </Panel>
      </div>
    </div>
  );
}

function AccountNameForm({ fullName, phone }: { fullName: string; phone: string }) {
  const { t } = useTranslation();
  const [name, setName] = useState(fullName);
  const save = useMutation({
    mutationFn: () => api.put('/auth/me', { fullName: name.trim(), phone }),
    onSuccess: async () => {
      await Promise.all([refreshPartner(), queryClient.invalidateQueries({ queryKey: ['auth', 'me'] })]);
    },
  });
  return (
    <form className="mb-5 flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); if (name.trim()) save.mutate(); }}>
      <Field label={t('partner.profile.contact')} required maxLength={150} value={name} onChange={(e) => setName(e.target.value)} />
      <SaveError error={save.error} />
      {save.isSuccess ? <p role="status">{t('account.saved')}</p> : null}
      <Button type="submit" disabled={save.isPending || !name.trim() || name.trim() === fullName} className="self-start">{t('partner.profile.saveContact')}</Button>
    </form>
  );
}
