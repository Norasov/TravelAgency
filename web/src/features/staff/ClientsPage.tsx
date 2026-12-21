import { useEffect, useRef, useState } from 'react';
import { ChevronRight, MessageCircle, Pencil, Phone, Plus, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import { ApiError } from '@/api/client';
import { SEARCH_DELAY, useDebounced } from '@/api/tours';
import { useClient, useClients } from '@/api/staff';
import { ErrorState } from '@/components/ErrorState';
import { useMoney } from '@/components/Money';
import { StatusBadge, type BookingStatus } from '@/components/StatusBadge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Pagination } from '@/components/ui/Pagination';
import { TableScroll } from '@/components/ui/TableScroll';
import { cn } from '@/lib/cn';
import { formatDay, parseDateOnly } from '@/lib/format';
import { maskPassport } from '@/lib/cabinetDisplay';
import { usePrefs } from '@/lib/prefs';
import { ClientForm } from './ClientForm';
import { Dialog, Empty, LeaveGuard, PageHead, Panel, rowHover, SkeletonRows, SortTh, table, td, th, useSlashFocus, useUrlState, type DialogHandle } from './ui';

/** Ссылка WhatsApp: только цифры номера, текст — по желанию. */
export const whatsapp = (phone: string, text?: string) => `https://wa.me/${phone.replace(/\D/g, '')}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

/** Клиенты Э-3.2 (ФФ-3.2): поиск по ФИО, телефону и email прямо во время набора, «/» ставит курсор в поиск. */
export function ClientsPage() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const navigate = useNavigate();
  const { get, set, page } = useUrlState();
  const [text, setText] = useState(get('q') ?? '');
  const typed = useDebounced(text.trim(), SEARCH_DELAY);
  const search = useRef<HTMLInputElement>(null);
  const dialog = useRef<DialogHandle>(null);
  useSlashFocus(search);
  const sortBy = get('sort');
  const desc = get('desc') === '1';
  const clients = useClients(typed, page, sortBy, sortBy ? desc : undefined);

  useEffect(() => {
    document.title = `${t('layout.clients')} — TravelAgency`;
  }, [t]);
  useEffect(() => {
    if (typed !== (get('q') ?? '')) set({ q: typed });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- адрес меняется только от набранного текста
  }, [typed]);

  const rows = clients.data?.data;
  const onSort = (field: string, d: boolean) => set({ sort: field, desc: d ? 1 : undefined });

  return (
    <div className="flex flex-col gap-6">
      <PageHead
        title={t('layout.clients')}
        lead={clients.data ? t('staff.clientsFound', { count: clients.data.totalRecords }) : undefined}
        actions={
          <Button icon={<Plus strokeWidth={2} />} onClick={() => dialog.current?.open()}>
            {t('staff.client.new')}
          </Button>
        }
      />
      <Field
        ref={search}
        type="search"
        label={t('staff.client.search')}
        placeholder={t('staff.client.searchHint')}
        icon={<Search />}
        value={text}
        autoFocus
        onChange={(e) => setText(e.target.value)}
      />
      {clients.isError ? (
        <ErrorState error={clients.error} onRetry={() => void clients.refetch()} />
      ) : rows && rows.length === 0 ? (
        <Empty>{typed ? t('staff.client.nothing', { text: typed }) : t('staff.client.none')}</Empty>
      ) : (
        <TableScroll label={t('layout.clients')}>
          <table className={cn(table, clients.isPlaceholderData && 'opacity-60')}>
            <thead>
              <tr>
                <SortTh label={t('staff.col.client')} field="name" sortBy={sortBy ?? 'name'} desc={desc} onSort={onSort} />
                <th scope="col" className={th}>
                  {t('staff.client.phone')}
                </th>
                <th scope="col" className={th}>
                  {t('staff.client.email')}
                </th>
                <SortTh label={t('staff.client.birthDate')} field="birthDate" sortBy={sortBy} desc={desc} onSort={onSort} />
                <SortTh label={t('staff.client.since')} field="createdAt" sortBy={sortBy} desc={desc} onSort={onSort} />
              </tr>
            </thead>
            <tbody>
              {rows
                ? rows.map((c) => (
                    <tr key={c.id} className={rowHover} onClick={() => navigate(`/staff/clients/${c.id}`)}>
                      <td className={td}>
                        <Link to={`/staff/clients/${c.id}`} className="font-label text-label-lg hover:text-sky-accent" onClick={(e) => e.stopPropagation()}>
                          {c.fullName}
                        </Link>
                      </td>
                      <td className={cn(td, 'whitespace-nowrap tabular-nums')}>{c.phone}</td>
                      <td className={cn(td, 'max-w-56 truncate')}>{c.email ?? '—'}</td>
                      <td className={cn(td, 'whitespace-nowrap tabular-nums')}>{formatDay(parseDateOnly(c.birthDate!), language)}</td>
                      <td className={cn(td, 'whitespace-nowrap tabular-nums')}>
                        <span className="flex items-center justify-between gap-2">
                          {formatDay(new Date(c.createdAt!), language)}
                          <ChevronRight className="size-5 text-dark-on-surface-variant" aria-hidden />
                        </span>
                      </td>
                    </tr>
                  ))
                : <SkeletonRows cols={5} />}
            </tbody>
          </table>
        </TableScroll>
      )}
      <Pagination page={page} total={clients.data?.totalPages ?? 1} onChange={(p) => set({ page: p })} />
      <Dialog ref={dialog} title={t('staff.client.new')} wide>
        <ClientForm
          onSaved={(c) => {
            dialog.current?.close();
            navigate(`/staff/clients/${c.id}`);
          }}
          onCancel={() => dialog.current?.close()}
        />
      </Dialog>
    </div>
  );
}

/** Карточка клиента: брони, сумма покупок и число поездок, «Новая бронь для клиента» (ФФ-3.2). */
export function ClientPage() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const { id = '' } = useParams();
  const client = useClient(id);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (client.data) document.title = `${client.data.lastName} ${client.data.firstName} — TravelAgency`;
  }, [client.data]);

  if (client.isError) {
    return client.error instanceof ApiError && (client.error.status === 404 || client.error.status === 400) ? (
      <Panel title={t('staff.client.notFound')}>
        <ButtonLink to="/staff/clients" className="self-start">
          {t('layout.clients')}
        </ButtonLink>
      </Panel>
    ) : (
      <ErrorState error={client.error} onRetry={() => void client.refetch()} />
    );
  }
  if (!client.data) return <div className="h-96 animate-pulse rounded-pill bg-dark-surface-container-low" aria-busy />;
  const c = client.data;
  const name = [c.lastName, c.firstName, c.middleName].filter(Boolean).join(' ');
  const day = (v: string) => formatDay(parseDateOnly(v), language);

  return (
    <LeaveGuard>
      <div className="flex flex-col gap-6">
        <Link to="/staff/clients" className="self-start font-label text-label-md text-dark-on-surface-variant hover:text-sky-accent">
          ← {t('layout.clients')}
        </Link>
        <PageHead
          title={name}
          lead={t('staff.client.born', { date: day(c.birthDate!) })}
          actions={
            <ButtonLink to={`/staff/bookings/new?client=${c.id}`}>
              <Plus className="size-5" strokeWidth={2} aria-hidden />
              {t('staff.client.newBooking')}
            </ButtonLink>
          }
        />
        <ul className="grid grid-cols-3 gap-4">
          <Stat label={t('staff.client.purchases')} value={money.short(c.totalPurchases ?? 0)} />
          <Stat label={t('staff.client.trips')} value={String(c.completedTrips ?? 0)} />
          <Stat label={t('staff.client.bookings')} value={String(c.bookings?.length ?? 0)} />
        </ul>
        <Panel
          title={t('staff.client.contacts')}
          actions={
            editing ? null : (
              <Button variant="secondary" icon={<Pencil strokeWidth={2} />} onClick={() => setEditing(true)}>
                {t('staff.change')}
              </Button>
            )
          }
        >
          {editing ? (
            <ClientForm client={c} onSaved={() => setEditing(false)} onCancel={() => setEditing(false)} />
          ) : (
            <>
              <div className="flex flex-wrap gap-3">
                <a href={`tel:${c.phone!.replace(/[^\d+]/g, '')}`} className="flex min-h-[44px] items-center gap-2 rounded-field border border-white/20 px-4 font-label text-label-lg hover:bg-white/10">
                  <Phone className="size-5 text-sky-accent" aria-hidden />
                  {c.phone}
                </a>
                <a href={whatsapp(c.phone!)} target="_blank" rel="noreferrer" className="flex min-h-[44px] items-center gap-2 rounded-field border border-white/20 px-4 font-label text-label-lg hover:bg-white/10">
                  <MessageCircle className="size-5 text-sky-accent" aria-hidden />
                  WhatsApp
                </a>
              </div>
              <dl className="grid grid-cols-3 gap-x-6 gap-y-3 font-body text-body-md">
                <Item label={t('staff.client.email')} value={c.email ?? '—'} />
                <Item label={t('booking.passport')} value={c.passportNumber ? `${maskPassport(c.passportNumber)}${c.passportExpiry ? ` · ${t('staff.client.until', { date: day(c.passportExpiry) })}` : ''}` : '—'} />
                <Item label={t('staff.client.account')} value={c.hasAccount ? t('staff.client.hasAccount') : t('staff.client.noAccount')} />
                {c.notes ? <Item label={t('staff.client.notes')} value={c.notes} wide /> : null}
              </dl>
            </>
          )}
        </Panel>
        <Panel title={t('staff.client.bookings')}>
          {c.bookings?.length ? (
            <ul className="flex flex-col divide-y divide-dark-outline-variant font-body text-body-md">
              {c.bookings.map((b) => (
                <li key={b.id}>
                  <Link to={`/staff/bookings/${b.id}`} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-4 py-3 hover:text-sky-accent">
                    <span className="min-w-0">
                      <span className="font-label text-label-lg">{b.number}</span> · {b.tourTitle}
                      <span className="block text-body-sm text-dark-on-surface-variant">
                        {day(b.startDate!)} — {day(b.endDate!)}
                      </span>
                    </span>
                    <span className="tabular-nums">{money.short(b.totalAmount ?? 0)}</span>
                    <StatusBadge status={b.status as BookingStatus} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="font-body text-body-md text-dark-on-surface-variant">{t('staff.client.noBookings')}</p>
          )}
        </Panel>
      </div>
    </LeaveGuard>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <li className="flex flex-col gap-1 rounded-pill border border-dark-outline-variant bg-dark-surface-container-low p-5">
      <span className="font-label text-label-md text-dark-on-surface-variant">{label}</span>
      <span className="font-headline text-headline-sm tabular-nums">{value}</span>
    </li>
  );
}

function Item({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={cn('min-w-0', wide && 'col-span-3')}>
      <dt className="font-label text-label-sm text-dark-on-surface-variant">{label}</dt>
      <dd className="break-words">{value}</dd>
    </div>
  );
}
