import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { AlertTriangle, Ban, Check, Pencil, Phone, Plus, RotateCcw, Search, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  createStaff,
  markPaid,
  refreshAdmin,
  setPartnerStatus,
  setUserActive,
  updateRate,
  usePartners,
  usePayouts,
  useRates,
  useUsers,
  isStale,
  type Currency,
  type Partner,
  type Payout,
  type StaffUser,
} from '@/api/admin';
import { useMe } from '@/api/auth';
import { SEARCH_DELAY, useDebounced } from '@/api/tours';
import { ErrorState } from '@/components/ErrorState';
import { useMoney } from '@/components/Money';
import { toast } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { TableScroll } from '@/components/ui/TableScroll';
import { cn } from '@/lib/cn';
import { formatDay, formatDecimal, formatNumber, parseDateOnly } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { useDateTime } from '@/features/staff/BookingDetails';
import { Dialog, Empty, PageHead, SaveError, SkeletonRows, table, td, th, useSlashFocus, useUrlState, type DialogHandle } from '@/features/staff/ui';
import { Facts, RowButton, Segmented, StateTag, useTitle } from './ui';

const tel = (phone?: string | null) => `tel:${(phone ?? '').replace(/[^\d+]/g, '')}`;

/** Поиск, который пишет набранное в адрес страницы с задержкой. */
function useSearchBox(key = 'q') {
  const { get, set } = useUrlState();
  const [text, setText] = useState(get(key) ?? '');
  const typed = useDebounced(text.trim(), SEARCH_DELAY);
  useEffect(() => {
    if (typed !== (get(key) ?? '')) set({ [key]: typed });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- адрес меняется только от набранного текста
  }, [typed]);
  return { text, setText, typed };
}

/* ---------- Э-5.1 Пользователи ---------- */

const ROLES = ['Admin', 'Manager', 'Client', 'Partner'] as const;

export function UsersPage() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  useTitle('layout.users');
  const me = useMe();
  const { get, set, page } = useUrlState();
  const box = useSearchBox();
  const search = useRef<HTMLInputElement>(null);
  useSlashFocus(search);
  const users = useUsers({ search: box.typed, role: get('role'), active: get('active'), page });
  const createDialog = useRef<DialogHandle>(null);
  const blockDialog = useRef<DialogHandle>(null);
  const [blocking, setBlocking] = useState<StaffUser | null>(null);
  const toggle = useMutation({
    mutationFn: (u: StaffUser) => setUserActive(u.id!, !u.isActive),
    onSuccess: async (r) => {
      toast(r.message);
      blockDialog.current?.close();
      await refreshAdmin();
    },
  });
  const rows = users.data?.data;

  return (
    <div className="flex flex-col gap-6">
      <PageHead
        title={t('layout.users')}
        lead={users.data ? t('admin.users.found', { count: users.data.totalRecords }) : undefined}
        actions={
          <Button icon={<Plus strokeWidth={2} />} onClick={() => createDialog.current?.open()}>
            {t('admin.users.new')}
          </Button>
        }
      />
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)] gap-3">
        <Field ref={search} type="search" label={t('admin.users.search')} placeholder={t('admin.users.searchHint')} icon={<Search />} value={box.text} onChange={(e) => box.setText(e.target.value)} />
        <Select label={t('admin.users.role')} value={get('role') ?? ''} onChange={(e) => set({ role: e.target.value })}>
          <option value="">{t('admin.users.allRoles')}</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {t(`admin.role.${r}`)}
            </option>
          ))}
        </Select>
        <Select label={t('admin.users.state')} value={get('active') ?? ''} onChange={(e) => set({ active: e.target.value })}>
          <option value="">{t('admin.users.anyState')}</option>
          <option value="1">{t('admin.users.activeMany')}</option>
          <option value="0">{t('admin.users.blockedMany')}</option>
        </Select>
      </div>
      {users.isError ? (
        <ErrorState error={users.error} onRetry={() => void users.refetch()} />
      ) : rows && rows.length === 0 ? (
        <Empty>{t('admin.users.none')}</Empty>
      ) : (
        <TableScroll label={t('layout.users')}>
          <table className={cn(table, users.isPlaceholderData && 'opacity-60')}>
            <thead>
              <tr>
                <th scope="col" className={th}>
                  {t('admin.users.person')}
                </th>
                <th scope="col" className={th}>
                  {t('admin.users.role')}
                </th>
                <th scope="col" className={th}>
                  {t('admin.users.state')}
                </th>
                <th scope="col" className={th}>
                  <span className="sr-only">{t('staff.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows
                ? rows.map((u) => (
                    <tr key={u.id} className={cn(!u.isActive && 'text-dark-on-surface-variant')}>
                      <td className={cn(td, '[overflow-wrap:anywhere]')}>
                        <span className="font-label text-label-lg">{u.fullName}</span>
                        <span className="block text-body-sm text-dark-on-surface-variant">
                          {u.email}
                          {u.phoneNumber ? ` · ${u.phoneNumber}` : ''}
                        </span>
                      </td>
                      <td className={td}>
                        {(u.roles ?? []).map((r) => t(`admin.role.${r}`)).join(', ')}
                        <span className="block whitespace-nowrap text-body-sm tabular-nums text-dark-on-surface-variant">{t('admin.partners.since', { date: formatDay(new Date(u.createdAt!), language) })}</span>
                      </td>
                      <td className={td}>{u.isActive ? <StateTag tone="ok">{t('admin.users.active')}</StateTag> : <StateTag tone="off">{t('admin.users.blocked')}</StateTag>}</td>
                      <td className={cn(td, 'text-right')}>
                        {u.id === me.data?.id ? (
                          <span className="font-body text-body-sm text-dark-on-surface-variant">{t('admin.users.you')}</span>
                        ) : u.isActive ? (
                          <RowButton
                            label={t('admin.users.blockOne', { name: u.fullName })}
                            onClick={() => {
                              toggle.reset();
                              setBlocking(u);
                              blockDialog.current?.open();
                            }}
                          >
                            <Ban aria-hidden />
                            {t('admin.users.block')}
                          </RowButton>
                        ) : (
                          <RowButton label={t('admin.users.unblockOne', { name: u.fullName })} onClick={() => toggle.mutate(u)}>
                            <RotateCcw aria-hidden />
                            {t('admin.users.unblock')}
                          </RowButton>
                        )}
                      </td>
                    </tr>
                  ))
                : <SkeletonRows cols={5} />}
            </tbody>
          </table>
        </TableScroll>
      )}
      <Pagination page={page} total={users.data?.totalPages ?? 1} onChange={(p) => set({ page: p })} />

      <Dialog ref={createDialog} title={t('admin.users.new')}>
        <StaffForm
          onSaved={async (message) => {
            toast(message);
            createDialog.current?.close();
            await refreshAdmin();
          }}
        />
      </Dialog>
      <Dialog ref={blockDialog} title={blocking ? t('admin.users.blockOne', { name: blocking.fullName }) : ''} onClose={() => setBlocking(null)}>
        <p className="font-body text-body-lg">{t('admin.users.blockText')}</p>
        <SaveError error={toggle.error} />
        <span className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => blockDialog.current?.close()}>
            {t('staff.close')}
          </Button>
          <Button onClick={() => blocking && toggle.mutate(blocking)} disabled={toggle.isPending}>
            {t('admin.users.block')}
          </Button>
        </span>
      </Dialog>
    </div>
  );
}

function StaffForm({ onSaved }: { onSaved: (message: string) => Promise<void> }) {
  const { t } = useTranslation();
  const [v, setV] = useState({ fullName: '', email: '', phone: '', password: '', role: 'Manager' });
  const [touched, setTouched] = useState(false);
  const errors = {
    fullName: v.fullName.trim() ? undefined : t('staff.required'),
    email: /^\S+@\S+\.\S+$/.test(v.email.trim()) ? undefined : t('admin.users.emailError'),
    password: v.password.length >= 8 && /\d/.test(v.password) ? undefined : t('admin.users.passwordRule'),
  };
  const send = useMutation({
    mutationFn: () => createStaff({ fullName: v.fullName.trim(), email: v.email.trim(), phone: v.phone.trim() || null, password: v.password, role: v.role }),
    onSuccess: (r) => onSaved(r.message ?? ''),
  });
  const show = (k: keyof typeof errors) => (touched ? errors[k] : undefined);
  const upd = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));
  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (!Object.values(errors).some(Boolean)) send.mutate();
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('admin.users.fullName')} maxLength={200} autoComplete="off" value={v.fullName} onChange={upd('fullName')} error={show('fullName')} />
        <Select label={t('admin.users.role')} value={v.role} onChange={upd('role')}>
          <option value="Manager">{t('admin.role.Manager')}</option>
          <option value="Admin">{t('admin.role.Admin')}</option>
        </Select>
        <Field label={t('admin.users.email')} type="email" maxLength={256} autoComplete="off" value={v.email} onChange={upd('email')} error={show('email')} />
        <Field label={t('admin.users.phone')} type="tel" maxLength={30} value={v.phone} onChange={upd('phone')} />
        <Field label={t('admin.users.password')} type="text" autoComplete="new-password" maxLength={100} value={v.password} onChange={upd('password')} error={show('password')} className="col-span-2" />
      </div>
      <p className="font-body text-body-sm text-dark-on-surface-variant">{t('admin.users.passwordHint')}</p>
      <SaveError error={send.error} />
      <Button type="submit" className="self-end" disabled={send.isPending}>
        {t('admin.users.create')}
      </Button>
    </form>
  );
}

/* ---------- Э-5.2 Партнёры и их проверка ---------- */

type PartnerView = 'Pending' | 'Approved' | 'Blocked' | 'all';

export function PartnersPage() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  useTitle('layout.partners');
  const { get, set, page } = useUrlState();
  const view = (get('status') ?? 'Pending') as PartnerView;
  const box = useSearchBox();
  const partners = usePartners({ status: view === 'all' ? undefined : view, type: get('type'), search: box.typed, page });
  const dialog = useRef<DialogHandle>(null);
  const [action, setAction] = useState<{ partner: Partner; to: 'Approved' | 'Blocked' } | null>(null);
  const open = (partner: Partner, to: 'Approved' | 'Blocked') => {
    setAction({ partner, to });
    dialog.current?.open();
  };
  const rows = partners.data?.data;
  const firstApplicant = !action && view === 'Pending' ? rows?.[0] : undefined;

  return (
    <div className="partner-queue flex flex-col gap-6">
      <PageHead title={t('layout.partners')} lead={partners.data ? t('admin.partners.found', { count: partners.data.totalRecords }) : undefined} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Segmented
          label={t('admin.partners.view')}
          value={view}
          onChange={(v) => set({ status: v === 'Pending' ? undefined : v })}
          options={(['Pending', 'Approved', 'Blocked', 'all'] as const).map((v) => ({ value: v, label: t(`admin.partners.tab.${v}`) }))}
        />
      </div>
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3">
        <Field type="search" label={t('admin.partners.search')} icon={<Search />} value={box.text} onChange={(e) => box.setText(e.target.value)} />
        <Select label={t('admin.partners.type')} value={get('type') ?? ''} onChange={(e) => set({ type: e.target.value })}>
          <option value="">{t('admin.partners.allTypes')}</option>
          {(['Guide', 'TourOperator', 'GuesthouseOwner'] as const).map((v) => (
            <option key={v} value={v}>
              {t(`partner.type.${v}`)}
            </option>
          ))}
        </Select>
      </div>
      <div className="decision-grid">
      {partners.isError ? (
        <ErrorState error={partners.error} onRetry={() => void partners.refetch()} />
      ) : rows && rows.length === 0 ? (
        <Empty>{view === 'Pending' ? t('admin.partners.noQueue') : t('admin.partners.none')}</Empty>
      ) : (
        <TableScroll label={t('layout.partners')}>
          <table className={cn(table, partners.isPlaceholderData && 'opacity-60')}>
            <thead>
              <tr>
                <th scope="col" className={th}>
                  {t('admin.partners.company')}
                </th>
                <th scope="col" className={th}>
                  {t('admin.partners.contact')}
                </th>
                <th scope="col" className={cn(th, 'text-right')}>
                  {t('admin.partners.commission')}
                </th>
                <th scope="col" className={th}>
                  {t('admin.users.state')}
                </th>
                <th scope="col" className={th}>
                  <span className="sr-only">{t('staff.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows
                ? rows.map((p) => (
                    <tr key={p.id}>
                      <td className={cn(td, '[overflow-wrap:anywhere]')}>
                        <span className="font-label text-label-lg">{p.companyName}</span>
                        <span className="block text-body-sm text-dark-on-surface-variant">
                          {t(`partner.type.${p.type}`)}
                          {p.destinationName ? ` · ${p.destinationName}` : ''} · {t('admin.partners.tours', { count: p.toursCount ?? 0 })}
                        </span>
                      </td>
                      <td className={cn(td, '[overflow-wrap:anywhere]')}>
                        {p.fullName}
                        <a href={tel(p.phone)} className="mt-1 flex items-center gap-1.5 whitespace-nowrap font-label text-label-md text-sky-accent hover:underline">
                          <Phone className="size-4" aria-hidden />
                          {p.phone}
                        </a>
                        <span className="block text-body-sm text-dark-on-surface-variant">{p.email}</span>
                      </td>
                      <td className={cn(td, 'text-right tabular-nums')}>{p.status === 'Pending' ? '—' : `${formatDecimal(p.commissionPercent ?? 0, language)} %`}</td>
                      <td className={td}>
                        <PartnerState status={p.status!} />
                        <span className="mt-1 block whitespace-nowrap text-body-sm text-dark-on-surface-variant">{t('admin.partners.since', { date: formatDay(new Date(p.createdAt!), language) })}</span>
                      </td>
                      <td className={td}>
                        <span className="flex flex-wrap justify-end gap-2">
                          {p.status === 'Pending' ? (
                            <RowButton onClick={() => open(p, 'Approved')} label={t('admin.partners.approveOne', { name: p.companyName })}>
                              <Check aria-hidden />
                              {t('admin.partners.approve')}
                            </RowButton>
                          ) : null}
                          {p.status === 'Approved' ? (
                            <RowButton onClick={() => open(p, 'Approved')} label={t('admin.partners.commissionOne', { name: p.companyName })}>
                              <Pencil aria-hidden />
                              {t('admin.partners.commissionShort')}
                            </RowButton>
                          ) : null}
                          {p.status === 'Blocked' ? (
                            <RowButton onClick={() => open(p, 'Approved')} label={t('admin.partners.unblockOne', { name: p.companyName })}>
                              <RotateCcw aria-hidden />
                              {t('admin.users.unblock')}
                            </RowButton>
                          ) : (
                            <RowButton onClick={() => open(p, 'Blocked')} label={t('admin.partners.blockOne', { name: p.companyName })}>
                              <Ban aria-hidden />
                              {p.status === 'Pending' ? t('admin.partners.decline') : t('admin.users.block')}
                            </RowButton>
                          )}
                        </span>
                      </td>
                    </tr>
                  ))
                : <SkeletonRows cols={5} />}
            </tbody>
          </table>
        </TableScroll>
      )}
      {firstApplicant && (
        <aside className="applicant-summary">
          <h2>{firstApplicant.companyName}</h2>
          <PartnerState status={firstApplicant.status!} />
          <Facts items={[
            [t('admin.partners.type'), t(`partner.type.${firstApplicant.type}`)],
            [t('partner.profile.region'), firstApplicant.destinationName ?? t('partner.profile.noRegion')],
            [t('admin.partners.contact'), firstApplicant.fullName],
            [t('account.phone'), firstApplicant.phone],
            [t('admin.users.email'), firstApplicant.email],
          ]} />
          <Button onClick={() => open(firstApplicant, 'Approved')}>{t('admin.partners.approve')}</Button>
        </aside>
      )}
      <Dialog inline ref={dialog} title={action ? t(action.to === 'Approved' ? (action.partner.status === 'Approved' ? 'admin.partners.commissionOne' : 'admin.partners.approveOne') : 'admin.partners.blockOne', { name: action.partner.companyName }) : ''} onClose={() => setAction(null)}>
        {action ? <PartnerDecision key={`${action.partner.id}-${action.to}`} partner={action.partner} to={action.to} onDone={() => dialog.current?.close()} /> : null}
      </Dialog>
      </div>
      <Pagination page={page} total={partners.data?.totalPages ?? 1} onChange={(p) => set({ page: p })} />
    </div>
  );
}

function PartnerState({ status }: { status: string }) {
  const { t } = useTranslation();
  return <StateTag tone={status === 'Approved' ? 'ok' : status === 'Pending' ? 'wait' : 'off'}>{t(`admin.partners.status.${status}`)}</StateTag>;
}

/** Одобрение — только с процентом комиссии (ФФ-5.2); перед решением видны контакты, регион и реквизиты партнёра. */
function PartnerDecision({ partner, to, onDone }: { partner: Partner; to: 'Approved' | 'Blocked'; onDone: () => void }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const [percent, setPercent] = useState(String(partner.status === 'Approved' ? partner.commissionPercent : 10));
  const [touched, setTouched] = useState(false);
  const value = Number(percent.replace(',', '.'));
  const error = to === 'Approved' && !(percent.trim() !== '' && value >= 0 && value <= 30) ? t('admin.partners.commissionError') : undefined;
  const send = useMutation({
    mutationFn: () => setPartnerStatus(partner.id!, to, to === 'Approved' ? value : undefined),
    onSuccess: async (r) => {
      toast(r.message ?? '');
      onDone();
      await refreshAdmin();
    },
  });
  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (!error) send.mutate();
      }}
    >
      <Facts
        items={[
          [t('admin.partners.type'), t(`partner.type.${partner.type}`)],
          [t('admin.partners.contact'), `${partner.fullName}, ${partner.phone}`],
          [t('admin.users.email'), partner.email],
          [t('partner.profile.region'), partner.destinationName ?? t('partner.profile.noRegion')],
          [t('partner.profile.payoutDetails'), partner.payoutDetails || t('admin.partners.noDetails')],
          [t('admin.partners.sinceLabel'), formatDay(new Date(partner.createdAt!), language)],
        ]}
      />
      {to === 'Approved' ? (
        <Field
          label={t('admin.partners.commissionLabel')}
          inputMode="decimal"
          value={percent}
          onChange={(e) => setPercent(e.target.value)}
          error={touched ? error : undefined}
          className="max-w-xs"
        />
      ) : (
        <p className="font-body text-body-lg">{t(partner.status === 'Pending' ? 'admin.partners.declineText' : 'admin.partners.blockText')}</p>
      )}
      <SaveError error={send.error} />
      <Button type="submit" className="self-end" disabled={send.isPending}>
        {to === 'Blocked' ? (partner.status === 'Pending' ? t('admin.partners.decline') : t('admin.users.block')) : partner.status === 'Approved' ? t('staff.save') : t('admin.partners.approve')}
      </Button>
    </form>
  );
}

/* ---------- Э-5.7 Выплаты партнёрам ---------- */

type PayoutView = 'Pending' | 'Paid' | 'all';

export function PayoutsPage() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const dateTime = useDateTime();
  useTitle('layout.adminPayouts');
  const { get, set, page } = useUrlState();
  const view = (get('status') ?? 'Pending') as PayoutView;
  const payouts = usePayouts({ status: view === 'all' ? undefined : view, page });
  const dialog = useRef<DialogHandle>(null);
  const [paying, setPaying] = useState<Payout | null>(null);
  const pay = useMutation({
    mutationFn: () => markPaid(paying!.id!),
    onSuccess: async (r) => {
      toast(r.message ?? '');
      dialog.current?.close();
      await refreshAdmin();
    },
  });
  const month = (p: Payout) => new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'ru-RU', { month: 'long', year: 'numeric' }).format(parseDateOnly(p.periodFrom!));
  const rows = payouts.data?.data;

  return (
    <div className="flex flex-col gap-6">
      <PageHead title={t('layout.adminPayouts')} lead={t('admin.payouts.lead')} />
      <Segmented
        label={t('admin.partners.view')}
        value={view}
        onChange={(v) => set({ status: v === 'Pending' ? undefined : v })}
        options={(['Pending', 'Paid', 'all'] as const).map((v) => ({ value: v, label: t(`admin.payouts.tab.${v}`) }))}
      />
      {payouts.isError ? (
        <ErrorState error={payouts.error} onRetry={() => void payouts.refetch()} />
      ) : rows && rows.length === 0 ? (
        <Empty>{view === 'Pending' ? t('admin.payouts.noneWaiting') : t('admin.payouts.none')}</Empty>
      ) : (
        <TableScroll label={t('layout.adminPayouts')}>
          <table className={cn(table, payouts.isPlaceholderData && 'opacity-60')}>
            <thead>
              <tr>
                <th scope="col" className={th}>
                  {t('admin.payouts.partner')}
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
                  {t('admin.users.state')}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows
                ? rows.map((p) => (
                    <tr key={p.id}>
                      <td className={td}>
                        <span className="font-label text-label-lg">{p.partnerName}</span>
                        <span className="block text-body-sm first-letter:uppercase text-dark-on-surface-variant">
                          {month(p)}
                          <span className="block">{t('admin.reports.bookingsN', { count: p.bookingsCount ?? 0 })}</span>
                        </span>
                      </td>
                      <td className={cn(td, 'whitespace-nowrap text-right tabular-nums')}>{money.short(p.grossAmount ?? 0)}</td>
                      <td className={cn(td, 'whitespace-nowrap text-right tabular-nums')}>{money.short(p.commissionAmount ?? 0)}</td>
                      <td className={cn(td, 'whitespace-nowrap text-right font-label text-label-lg tabular-nums')}>{money.short(p.payoutAmount ?? 0)}</td>
                      <td className={td}>
                        {p.status === 'Paid' ? (
                          <>
                            <StateTag tone="ok">{t('partner.payoutStatus.Paid')}</StateTag>
                            {p.paidAt ? <span className="mt-1 block whitespace-nowrap text-body-sm tabular-nums text-dark-on-surface-variant">{dateTime(p.paidAt)}</span> : null}
                          </>
                        ) : (
                          <RowButton
                            label={t('admin.payouts.payOne', { name: p.partnerName })}
                            onClick={() => {
                              pay.reset();
                              setPaying(p);
                              dialog.current?.open();
                            }}
                          >
                            <Wallet aria-hidden />
                            {t('admin.payouts.markPaid')}
                          </RowButton>
                        )}
                      </td>
                    </tr>
                  ))
                : <SkeletonRows cols={6} />}
            </tbody>
          </table>
        </TableScroll>
      )}
      <Pagination page={page} total={payouts.data?.totalPages ?? 1} onChange={(p) => set({ page: p })} />
      <Dialog ref={dialog} title={t('admin.payouts.confirmTitle')} onClose={() => setPaying(null)}>
        {paying ? (
          <>
            <p className="font-body text-body-lg">{t('admin.payouts.confirmText', { amount: money.short(paying.payoutAmount ?? 0), name: paying.partnerName })}</p>
            <Facts
              items={[
                [t('admin.payouts.partner'), paying.partnerName],
                [t('partner.payouts.month'), <span className="first-letter:uppercase">{month(paying)}</span>],
                [t('partner.payouts.amount'), <strong className="font-label text-label-lg tabular-nums">{money.short(paying.payoutAmount ?? 0)}</strong>],
                [t('partner.profile.payoutDetails'), paying.payoutDetails || t('admin.partners.noDetails')],
              ]}
            />
          </>
        ) : null}
        <SaveError error={pay.error} />
        <span className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => dialog.current?.close()}>
            {t('staff.close')}
          </Button>
          <Button onClick={() => pay.mutate()} disabled={pay.isPending}>
            {t('admin.payouts.confirm')}
          </Button>
        </span>
      </Dialog>
    </div>
  );
}

/* ---------- Э-5.5 Валюты и курсы ---------- */

export function CurrenciesPage() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const dateTime = useDateTime();
  useTitle('layout.currencies');
  const rates = useRates();
  const [now] = useState(() => Date.now());
  const dialog = useRef<DialogHandle>(null);
  const [editing, setEditing] = useState<Currency | null>(null);
  const list = rates.data?.filter((c) => c.code === 'USD');
  const stale = list?.filter((c) => isStale(c, now)) ?? [];

  return (
    <div className="rate-editor flex flex-col gap-6">
      <PageHead title={t('layout.currencies')} lead={t('admin.rates.lead')} />
      {stale.length ? (
        <p role="alert" className="flex items-start gap-3 rounded-field border border-dashed border-ice-blue/70 bg-white/5 p-4 font-body text-body-md">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-ice-blue" aria-hidden />
          {t('admin.rates.staleBanner', { codes: stale.map((c) => c.code).join(', ') })}
        </p>
      ) : null}
      {rates.isError ? (
        <ErrorState error={rates.error} onRetry={() => void rates.refetch()} />
      ) : (
        <TableScroll label={t('layout.currencies')}>
          <table className={table}>
            <thead>
              <tr>
                <th scope="col" className={th}>
                  {t('admin.rates.currency')}
                </th>
                <th scope="col" className={cn(th, 'text-right')}>
                  {t('admin.rates.rate')}
                </th>
                <th scope="col" className={th}>
                  {t('admin.rates.updated')}
                </th>
                <th scope="col" className={th}>
                  <span className="sr-only">{t('staff.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list
                ? list.map((c) => {
                    const old = isStale(c, now);
                    return (
                      <tr key={c.code}>
                        <td className={td}>
                          <span className="font-label text-label-lg">{c.code}</span>
                          <span className="block text-body-sm text-dark-on-surface-variant">
                            {c.name} · {c.symbol}
                          </span>
                        </td>
                        <td className={cn(td, 'whitespace-nowrap text-right tabular-nums')}>{t('admin.rates.oneIs', { code: c.code, value: formatDecimal(c.rateToTjs ?? 0, language, 4) })}</td>
                        <td className={td}>
                          <span className="whitespace-nowrap tabular-nums">{dateTime(c.updatedAt!)}</span>
                          {old ? (
                            <span className="mt-1 flex">
                              <StateTag tone="wait">
                                <AlertTriangle className="mr-1 size-3.5" aria-hidden />
                                {t('admin.rates.stale')}
                              </StateTag>
                            </span>
                          ) : null}
                        </td>
                        <td className={cn(td, 'text-right')}>
                          <RowButton
                            label={t('admin.rates.editOne', { code: c.code })}
                            onClick={() => {
                              setEditing(c);
                              dialog.current?.open();
                            }}
                          >
                            <Pencil aria-hidden />
                            {t('admin.rates.edit')}
                          </RowButton>
                        </td>
                      </tr>
                    );
                  })
                : <SkeletonRows cols={4} rows={3} />}
            </tbody>
          </table>
        </TableScroll>
      )}
      {!editing && list?.[0] && <div className="rate-entry">
        <RateForm key={list[0].rateToTjs} currency={list[0]} onDone={() => setEditing(null)} />
      </div>}
      <Dialog inline ref={dialog} title={editing ? t('admin.rates.editOne', { code: editing.code }) : ''} onClose={() => setEditing(null)}>
        {editing ? <RateForm key={editing.code} currency={editing} onDone={() => dialog.current?.close()} /> : null}
      </Dialog>
    </div>
  );
}

function RateForm({ currency, onDone }: { currency: Currency; onDone: () => void }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const [rate, setRate] = useState(String(currency.rateToTjs ?? ''));
  const [touched, setTouched] = useState(false);
  const value = Number(rate.replace(',', '.'));
  const error = value > 0 && value <= 1_000_000 ? undefined : t('admin.rates.rateError');
  const change = currency.rateToTjs ? (value - currency.rateToTjs) / currency.rateToTjs : 0;
  const send = useMutation({
    mutationFn: () => updateRate(currency.code!, value),
    onSuccess: async (r) => {
      toast(r.message ?? '');
      onDone();
      await refreshAdmin();
    },
  });
  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (!error) send.mutate();
      }}
    >
      <div className="rate-comparison">
        <span>{t('admin.rates.oneIs', { code: currency.code, value: formatDecimal(currency.rateToTjs ?? 0, language, 4) })}</span>
        <strong aria-live="polite">{!error && t('admin.rates.oneIs', { code: currency.code, value: formatDecimal(value, language, 4) })}</strong>
      </div>
      <Field label={t('admin.rates.rateLabel', { code: currency.code })} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} error={touched ? error : undefined} />
      {!error ? (
        <p className="font-body text-body-md text-dark-on-surface-variant">
          {t('admin.rates.preview', { value: formatDecimal(100 / value, language), code: currency.code })}
          {Math.abs(change) >= 0.1 ? <strong className="mt-1 block text-ice-blue">{t('admin.rates.bigChange', { percent: formatNumber(Math.round(change * 100), language) })}</strong> : null}
        </p>
      ) : null}
      <SaveError error={send.error} />
      <Button type="submit" className="self-end" disabled={send.isPending}>
        {t('staff.save')}
      </Button>
    </form>
  );
}
