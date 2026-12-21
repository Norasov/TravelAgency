import { Photo } from '@/components/Photo';
import { listingImage } from '@/lib/listingImage';
import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Check, ExternalLink, Search, Users, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { moderate, refreshAdmin, usePartners, usePendingModeration, type PendingModerationItem } from '@/api/admin';
import { getData, type Schemas } from '@/api/client';
import type { ModerationStatus } from '@/api/partner';
import { ErrorState } from '@/components/ErrorState';
import { useMoney } from '@/components/Money';
import { toast } from '@/components/Toast';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Pagination } from '@/components/ui/Pagination';
import { TableScroll } from '@/components/ui/TableScroll';
import { cn } from '@/lib/cn';
import { ModerationBadge } from '@/features/partner/Moderation';
import { Empty, PageHead, Panel, SaveError, table, td, TextArea, th, useUrlState } from '@/features/staff/ui';
import { Facts, Segmented, useTitle } from './ui';

type Kind = 'tour' | 'stay';
type Tour = Schemas['TourDto'];
type Stay = Schemas['GuesthouseDto'];
const GUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** Ссылка с сайта («…/tours/…», «…/stays/…») сама говорит, что это; голый номер берёт вид из переключателя. */
export function parseTarget(text: string, fallback: Kind): { kind: Kind; id: string } | null {
  const id = text.match(GUID)?.[0]?.toLowerCase();
  if (!id) return null;
  const kind: Kind = /\/(stays|guesthouses)\//i.test(text) ? 'stay' : /\/tours\//i.test(text) ? 'tour' : fallback;
  return { kind, id };
}

/**
 * Модерация Э-5.3 (ФФ-5.2): заявки партнёров — в разделе «Партнёры», здесь — проверка тура или дома.
 * Очередь туров и домов берётся из защищённого API; поиск по ссылке остаётся для повторной проверки.
 * Перед решением он показан так, как его увидит клиент; отказ без причины невозможен.
 */
export function ModerationPage() {
  const { t } = useTranslation();
  useTitle('layout.moderation');
  const { get, set } = useUrlState();
  const [text, setText] = useState(get('id') ?? '');
  const [kind, setKind] = useState<Kind>((get('kind') as Kind) ?? 'tour');
  const [touched, setTouched] = useState(false);
  const [tourPage, setTourPage] = useState(1);
  const [stayPage, setStayPage] = useState(1);
  const queue = usePartners({ status: 'Pending', page: 1 });
  const pendingTours = usePendingModeration('tour', tourPage);
  const pendingStays = usePendingModeration('stay', stayPage);
  const target = parseTarget(text, kind);
  const current = get('id') ? { kind: (get('kind') as Kind) ?? 'tour', id: get('id')! } : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHead title={t('layout.moderation')} lead={t('admin.moderation.lead')} />
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start gap-6">
        <Panel title={t('admin.moderation.find')}>
          <form
            className="flex flex-col gap-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              setTouched(true);
              if (target) set({ kind: target.kind, id: target.id });
            }}
          >
            <Segmented
              label={t('admin.moderation.kind')}
              value={target?.kind ?? kind}
              onChange={setKind}
              options={[
                { value: 'tour', label: t('admin.moderation.tour') },
                { value: 'stay', label: t('admin.moderation.stay') },
              ]}
            />
            <div className="flex items-start gap-3">
              <Field
                label={t('admin.moderation.link')}
                placeholder={t('admin.moderation.linkHint')}
                icon={<Search />}
                value={text}
                onChange={(e) => setText(e.target.value)}
                error={touched && !target ? t('admin.moderation.linkError') : undefined}
                className="flex-1"
              />
              <Button type="submit" size="lg">
                {t('admin.moderation.open')}
              </Button>
            </div>
          </form>
        </Panel>
        <Panel title={t('admin.moderation.applications')}>
          <p className="font-headline text-headline-md tabular-nums" data-testid="queue">
            {queue.data ? queue.data.totalRecords : '…'}
          </p>
          <p className="font-body text-body-md text-dark-on-surface-variant">{t('admin.moderation.applicationsText')}</p>
          <ButtonLink to="/admin/partners" variant="secondary" className="self-start">
            <Users className="size-5" aria-hidden />
            {t('admin.moderation.openApplications')}
          </ButtonLink>
        </Panel>
      </div>
      <div className="moderation-workbench">
      <div className="grid grid-cols-2 items-start gap-6">
        <PendingList kind="tour" items={pendingTours.data?.data ?? []} total={pendingTours.data?.totalRecords}
          page={tourPage} totalPages={pendingTours.data?.totalPages ?? 1} onPage={setTourPage}
          loading={pendingTours.isPending} error={pendingTours.error} onRetry={() => void pendingTours.refetch()}
          onOpen={(id) => set({ kind: 'tour', id })} />
        <PendingList kind="stay" items={pendingStays.data?.data ?? []} total={pendingStays.data?.totalRecords}
          page={stayPage} totalPages={pendingStays.data?.totalPages ?? 1} onPage={setStayPage}
          loading={pendingStays.isPending} error={pendingStays.error} onRetry={() => void pendingStays.refetch()}
          onOpen={(id) => set({ kind: 'stay', id })} />
      </div>
      {current ? <Review key={`${current.kind}-${current.id}`} kind={current.kind} id={current.id} /> : null}
      </div>
    </div>
  );
}

function PendingList({ kind, items, total, page, totalPages, onPage, loading, error, onRetry, onOpen }: {
  kind: Kind; items: PendingModerationItem[]; total?: number; page: number; totalPages: number;
  onPage: (page: number) => void; loading: boolean; error: Error | null;
  onRetry: () => void; onOpen: (id: string) => void;
}) {
  const { t } = useTranslation();
  return <Panel title={`${t(`admin.moderation.${kind}`)} · ${total ?? '…'}`}>
    {error ? <ErrorState error={error} onRetry={onRetry} /> : loading ?
      <div className="h-24 animate-pulse rounded-pill bg-dark-surface-container-low" aria-busy /> : items.length === 0 ?
      <Empty>{t('admin.moderation.queueEmpty')}</Empty> :
      <ul className="flex flex-col gap-2" data-testid={`pending-${kind}`}>
        {items.map((item) => <li key={item.id}>
          <button type="button" className="w-full rounded-field border border-dark-outline-variant p-3 text-left hover:border-sky-accent focus-visible:outline-2 focus-visible:outline-sky-accent"
            onClick={() => { if (item.id) onOpen(item.id); }} disabled={!item.id}>
            <span className="block font-label text-label-lg">{item.title}</span>
            <span className="block font-body text-body-sm text-dark-on-surface-variant">{item.partnerName} · {item.destinationName}</span>
          </button>
        </li>)}
      </ul>}
    <Pagination page={page} total={totalPages} onChange={onPage} />
  </Panel>;
}

function Review({ kind, id }: { kind: Kind; id: string }) {
  const { t } = useTranslation();
  const money = useMoney();
  const item = useQuery({
    queryKey: ['admin', 'review', kind, id],
    queryFn: () => getData<Tour | Stay>(kind === 'tour' ? `/tours/${id}` : `/guesthouses/${id}`),
    retry: false,
  });
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const decide = useMutation({
    mutationFn: (status: ModerationStatus) => moderate(kind, id, { status, comment: status === 'Rejected' ? reason.trim() : null }),
    onSuccess: async (r) => {
      toast(r.message ?? '');
      setRejecting(false);
      setReason('');
      await refreshAdmin();
    },
  });

  if (item.isError) return <ErrorState error={item.error} onRetry={() => void item.refetch()} />;
  if (!item.data) return <div className="h-80 animate-pulse rounded-pill bg-dark-surface-container-low" aria-busy />;
  const tour = kind === 'tour' ? (item.data as Tour) : null;
  const stay = kind === 'stay' ? (item.data as Stay) : null;
  const title = tour?.title ?? stay?.name ?? '';
  const status = item.data.moderationStatus as ModerationStatus;
  const clientUrl = kind === 'tour' ? `/tours/${id}` : `/stays/${id}`;
  const reasonError = touched && !reason.trim() ? t('admin.moderation.reasonRequired') : undefined;

  return (
    <article className="review-detail grid grid-cols-2 items-start gap-6" aria-label={title}>
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ModerationBadge status={status} />
          <a href={clientUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-label text-label-md text-sky-accent hover:underline">
            <ExternalLink className="size-4" aria-hidden />
            {t('admin.moderation.asClient')}
          </a>
        </div>
        <h2 className="font-headline text-headline-sm uppercase">{title}</h2>
        {item.data.imageUrl ? (
          <div className="aspect-[16/7] overflow-hidden rounded-field bg-dark-surface-container">
            <Photo src={listingImage(item.data.imageUrl, title, kind === 'tour' ? 'tours' : 'stays')} alt={title} sizes="48vw" className="size-full" />
          </div>
        ) : (
          <p className="font-body text-body-md text-ice-blue">{t('admin.moderation.noPhoto')}</p>
        )}
        <p className="whitespace-pre-line font-body text-body-lg">{item.data.description || t('admin.moderation.noDescription')}</p>
        {tour?.included ? (
          <div>
            <h3 className="font-title text-title-md">{t('staff.tours.included')}</h3>
            <p className="whitespace-pre-line font-body text-body-md text-dark-on-surface-variant">{tour.included}</p>
          </div>
        ) : null}
        {stay ? (
          stay.rooms?.length ? (
            <TableScroll label={t('partner.stays.roomsTitle')}>
              <table className={table}>
                <thead>
                  <tr>
                    <th scope="col" className={th}>
                      {t('partner.stays.roomName')}
                    </th>
                    <th scope="col" className={cn(th, 'text-right')}>
                      {t('partner.stays.capacity')}
                    </th>
                    <th scope="col" className={cn(th, 'text-right')}>
                      {t('stayBooking.pricePerNight')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {stay.rooms.map((r) => (
                    <tr key={r.id}>
                      <td className={td}>
                        {r.name}
                        <span className="block text-body-sm text-dark-on-surface-variant">
                          {t('partner.stays.quantity')}: {r.quantity}
                        </span>
                      </td>
                      <td className={cn(td, 'text-right tabular-nums')}>{r.capacity}</td>
                      <td className={cn(td, 'whitespace-nowrap text-right tabular-nums')}>{money.short(r.pricePerNight ?? 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          ) : (
            <Empty>{t('admin.moderation.noRooms')}</Empty>
          )
        ) : null}
      </Panel>
      <div className="flex flex-col gap-6">
        <Panel title={t('admin.moderation.facts')}>
          <Facts
            items={
              tour
                ? [
                    [t('admin.moderation.partner'), tour.partnerName ?? t('admin.moderation.agency')],
                    [t('admin.moderation.where'), `${tour.destinationName}, ${tour.countryName}`],
                    [t('catalog.type'), t(`tourTypes.${tour.tourType}`)],
                    [t('admin.moderation.nights'), String(tour.nights)],
                    [t('admin.moderation.price'), money.short(tour.basePrice ?? 0)],
                    [t('admin.moderation.hotel'), tour.hotelName ?? '—'],
                    [t('admin.moderation.departures'), String(tour.nearestDepartures?.length ?? 0)],
                  ]
                : [
                    [t('admin.moderation.partner'), stay!.partnerName ?? t('admin.moderation.agency')],
                    [t('admin.moderation.where'), stay!.destinationName ?? '—'],
                    [t('partner.stays.address'), stay!.address || '—'],
                    [t('admin.moderation.price'), stay!.priceFrom ? money.short(stay!.priceFrom) : '—'],
                    [t('partner.stays.breakfast'), t(stay!.breakfastIncluded ? 'admin.yes' : 'admin.no')],
                  ]
            }
          />
        </Panel>
        <Panel title={t('admin.moderation.decision')}>
          {status === 'Approved' ? <p className="font-body text-body-md text-dark-on-surface-variant">{t('admin.moderation.approvedNote')}</p> : null}
          {rejecting ? (
            <form
              className="flex flex-col gap-3"
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                setTouched(true);
                if (reason.trim()) decide.mutate('Rejected');
              }}
            >
              <TextArea id="reject-reason" label={t('admin.moderation.reason')} value={reason} onChange={setReason} maxLength={500} rows={4} required error={reasonError} />
              <p className="font-body text-body-sm text-dark-on-surface-variant">{t('admin.moderation.reasonHint')}</p>
              <SaveError error={decide.error} />
              <span className="flex justify-end gap-3">
                <Button variant="secondary" onClick={() => setRejecting(false)}>
                  {t('staff.close')}
                </Button>
                <Button type="submit" disabled={decide.isPending}>
                  {t('admin.moderation.rejectSend')}
                </Button>
              </span>
            </form>
          ) : (
            <>
              <SaveError error={decide.error} />
              <span className="flex flex-col gap-3">
                {status !== 'Approved' ? (
                  <Button icon={<Check strokeWidth={2} />} onClick={() => decide.mutate('Approved')} disabled={decide.isPending}>
                    {t('admin.moderation.approve')}
                  </Button>
                ) : null}
                <Button variant="secondary" icon={<X strokeWidth={2} />} onClick={() => setRejecting(true)}>
                  {t('admin.moderation.reject')}
                </Button>
              </span>
            </>
          )}
        </Panel>
      </div>
    </article>
  );
}
