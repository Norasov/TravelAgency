import { listingImage } from '@/lib/listingImage';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ChevronRight, ExternalLink, Pencil, Plus, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import { ApiError } from '@/api/client';
import type { ModerationStatus } from '@/api/partner';
import { queryClient } from '@/api/queryClient';
import {
  cancelDeparture,
  createDeparture,
  createTour,
  refreshStaff,
  updateDeparture,
  updateTour,
  useCurrencies,
  useHotels,
  useOccupancy,
  useStaffTours,
  useTourForEdit,
  type TourFull,
  type TourInput,
} from '@/api/staff';
import { refreshPartner, useMyTours, type PartnerTour } from '@/api/partner';
import {
  SEARCH_DELAY,
  useDebounced,
  TOUR_TYPES,
  useDestinations,
  useHomeDestinations,
  useTourDepartures,
  type Departure,
} from '@/api/tours';
import { ErrorState } from '@/components/ErrorState';
import { useMoney } from '@/components/Money';
import { toast } from '@/components/Toast';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Field } from '@/components/ui/Field';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { TableScroll } from '@/components/ui/TableScroll';
import { cn } from '@/lib/cn';
import { formatDay, parseDateOnly, toDateOnly } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { ModerationBadge, ModerationNote } from '@/features/partner/Moderation';
import { Load } from './ReportsPages';
import {
  Dialog,
  Empty,
  isPhotoUrl,
  LangTabs,
  LeaveGuard,
  GalleryField,
  type TextLang,
  PageHead,
  Panel,
  rowHover,
  SaveError,
  SkeletonRows,
  table,
  td,
  TextArea,
  th,
  useReportDirty,
  useSlashFocus,
  useUrlState,
  type DialogHandle,
} from './ui';

/** Туры Э-3.3: все туры агентства и партнёров, серверный поиск и пагинация. */
export function ToursPage() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const navigate = useNavigate();
  const { get, set, page } = useUrlState();
  const text = get('q') ?? '';
  const searchText = useDebounced(text.trim(), SEARCH_DELAY);
  const search = useRef<HTMLInputElement>(null);
  useSlashFocus(search);
  const tours = useStaffTours(searchText, page);

  useEffect(() => {
    document.title = `${t('layout.tours')} — TravelAgency`;
  }, [t]);

  const rows = tours.data?.data;

  return (
    <div className="flex flex-col gap-6">
      <PageHead
        title={t('layout.tours')}
        lead={tours.data ? t('staff.tours.found', { count: tours.data.totalRecords }) : undefined}
        actions={
          <div className="flex items-center gap-3">
            <Field
              ref={search}
              type="search"
              label={t('staff.tours.search')}
              icon={<Search />}
              value={text}
              onChange={(e) => set({ q: e.target.value })}
            />
            <ButtonLink to="/staff/tours/new">
              <Plus className="size-5" strokeWidth={2} aria-hidden />
              {t('staff.tours.new')}
            </ButtonLink>
          </div>
        }
      />
      <p className="font-body text-body-sm text-dark-on-surface-variant">{t('staff.tours.allTours')}</p>
      {tours.isError ? (
        <ErrorState error={tours.error} onRetry={() => void tours.refetch()} />
      ) : rows && rows.length === 0 ? (
        <Empty>{t('staff.tours.none')}</Empty>
      ) : (
        <TableScroll label={t('layout.tours')}>
          <table className={table}>
            <thead>
              <tr>
                <th scope="col" className={th}>
                  {t('staff.col.tour')}
                </th>
                <th scope="col" className={th}>
                  {t('staff.tours.type')}
                </th>
                <th scope="col" className={cn(th, 'text-right')}>
                  {t('staff.tours.basePrice')}
                </th>
                <th scope="col" className={th}>
                  {t('staff.tours.nearest')}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows ? (
                rows.map((x) => (
                  <tr key={x.id} className={rowHover} onClick={() => navigate(`/staff/tours/${x.id}`)}>
                    <td className={td}>
                      {x.imageUrl && (
                        <img
                          src={listingImage(x.imageUrl, x.title ?? '', 'tours') ?? undefined}
                          alt=""
                          loading="lazy"
                          width={56}
                          height={44}
                          className="float-left mr-3 h-11 w-14 rounded-lg object-cover"
                          onError={(event) => {
                            event.currentTarget.hidden = true;
                          }}
                        />
                      )}
                      <Link
                        to={`/staff/tours/${x.id}`}
                        className="font-label text-label-lg hover:text-sky-accent"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {x.title}
                      </Link>
                      <span className="block text-body-sm text-dark-on-surface-variant">
                        {x.destinationName}, {x.countryName}
                        {x.hotelName ? ` · ${x.hotelName}` : ''}
                      </span>
                      {!x.isActive ? (
                        <span className="block text-body-sm text-dark-on-surface-variant">{t('staff.tours.inactive')}</span>
                      ) : null}
                      {x.moderationStatus && x.moderationStatus !== 'Approved' ? (
                        <ModerationBadge status={x.moderationStatus as ModerationStatus} className="mt-1" />
                      ) : null}
                    </td>
                    <td className={td}>
                      {t(`tourTypes.${x.tourType}`)}
                      <span className="block text-body-sm text-dark-on-surface-variant">
                        {t('staff.tours.nights', { count: x.nights })}
                      </span>
                    </td>
                    <td className={cn(td, 'whitespace-nowrap text-right tabular-nums')}>
                      {x.basePriceCurrency === 'TJS' ? money.short(x.basePrice ?? 0) : `${x.basePrice} ${x.basePriceCurrency}`}
                    </td>
                    <td className={cn(td, 'whitespace-nowrap tabular-nums')}>
                      <span className="flex items-center justify-between gap-2">
                        {x.nearestDeparture ? formatDay(parseDateOnly(x.nearestDeparture), language) : '—'}
                        <ChevronRight className="size-5 text-dark-on-surface-variant" aria-hidden />
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <SkeletonRows cols={4} />
              )}
            </tbody>
          </table>
        </TableScroll>
      )}
      <Pagination page={page} total={tours.data?.totalPages ?? 1} onChange={(p) => set({ page: p })} />
    </div>
  );
}

const GUIDE_LANGUAGES = ['ru', 'en', 'tg', 'uz', 'de', 'fr'];

const emptyTour: TourInput = {
  title: '',
  titleEn: '',
  titleTg: '',
  destinationId: '',
  hotelId: null,
  tourType: 'Excursion',
  nights: 0,
  basePrice: 0,
  basePriceCurrency: 'TJS',
  description: '',
  descriptionEn: '',
  descriptionTg: '',
  included: '',
  includedEn: '',
  includedTg: '',
  imageUrl: '',
  photoUrls: [],
  isActive: true,
  meetingPoint: '',
  latitude: null,
  longitude: null,
  minParticipants: 0,
  guideLanguages: 'ru',
};

/** Английский текст, который сервер подставил из русского, считаем пустым (useTourForEdit). */
const enOrEmpty = (en?: string | null, ru?: string | null) => (en && en !== ru ? en : '');

function fromTour(ru: TourFull, en: TourFull, meetingPoint?: string | null): TourInput {
  return {
    title: ru.title ?? '',
    titleEn: enOrEmpty(en.title, ru.title),
    titleTg: ru.titleTg ?? '',
    destinationId: ru.destinationId ?? '',
    hotelId: ru.hotelId ?? null,
    tourType: ru.tourType ?? 'Excursion',
    nights: ru.nights ?? 0,
    basePrice: ru.basePrice ?? 0,
    basePriceCurrency: ru.basePriceCurrency ?? 'TJS',
    description: ru.description ?? '',
    descriptionEn: enOrEmpty(en.description, ru.description),
    descriptionTg: ru.descriptionTg ?? '',
    included: ru.included ?? '',
    includedEn: enOrEmpty(en.included, ru.included),
    includedTg: ru.includedTg ?? '',
    imageUrl: ru.imageUrl ?? '',
    photoUrls: ru.photos ?? [],
    isActive: ru.isActive ?? true,
    meetingPoint: meetingPoint ?? '',
    latitude: ru.latitude ?? null,
    longitude: ru.longitude ?? null,
    minParticipants: ru.minParticipants ?? 0,
    guideLanguages: ru.guideLanguages ?? 'ru',
  };
}

/**
 * Тур для редактора: новый или существующий. У партнёра (Э-4.2) — свои туры: место встречи и статус проверки
 * приходят из списка «Мои туры», направления — только по Таджикистану.
 */
export function TourEditorPage({ partner = false }: { partner?: boolean }) {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const isNew = id === 'new';
  const tour = useTourForEdit(isNew ? '' : id);
  const mine = useMyTours(partner);
  const own = mine.data?.find((x) => x.id === id);
  const base = partner ? '/partner/tours' : '/staff/tours';

  useEffect(() => {
    document.title = `${isNew ? t('staff.tours.new') : (tour.data?.ru.title ?? t('layout.tours'))} — TravelAgency`;
  }, [t, isNew, tour.data?.ru.title]);

  if (!isNew && tour.isError) {
    return tour.error instanceof ApiError && tour.error.status === 404 ? (
      <Panel title={t('tourPage.notFound')}>
        <ButtonLink to={base} className="self-start">
          {t('layout.tours')}
        </ButtonLink>
      </Panel>
    ) : (
      <ErrorState error={tour.error} onRetry={() => void tour.refetch()} />
    );
  }
  if ((!isNew && !tour.data) || (partner && !mine.data)) return <div className="h-96 animate-pulse rounded-pill bg-dark-surface-container-low" aria-busy />;
  return (
    <LeaveGuard>
      <TourEditor key={id} id={isNew ? undefined : id} partner={partner} own={own} initial={tour.data ? fromTour(tour.data.ru, tour.data.en, own?.meetingPoint) : emptyTour} />
    </LeaveGuard>
  );
}

/**
 * Редактор тура (ФФ-3.3): вкладки RU, EN и TJ (TJ и EN необязательны), выбор валюты базовой цены, выезды таблицей.
 * Таджикский и английский тексты необязательны; фото пока задаётся ссылкой.
 */
function TourEditor({ id, initial, partner, own }: { id?: string; initial: TourInput; partner: boolean; own?: PartnerTour }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const base = partner ? '/partner/tours' : '/staff/tours';
  const allDestinations = useDestinations();
  const homeDestinations = useHomeDestinations();
  const destinations = partner ? homeDestinations : allDestinations.data;
  const rejected = partner && own?.moderationStatus === 'Rejected';
  const hotels = useHotels();
  const currencies = useCurrencies();
  const [v, setV] = useState<TourInput>(initial);
  const [lang, setLang] = useState<TextLang>('ru');
  const [touched, setTouched] = useState(false);
  const changed = JSON.stringify(v) !== JSON.stringify(initial);
  useReportDirty('tour', changed);
  const set = (patch: Partial<TourInput>) => setV((prev) => ({ ...prev, ...patch }));
  const destHotels = (hotels.data ?? []).filter((h) => h.destinationId === v.destinationId && h.isActive !== false);
  const languages = (v.guideLanguages ?? '').split(',').filter(Boolean);
  const errors = {
    title: !v.title.trim() ? t('staff.required') : undefined,
    destinationId: !v.destinationId ? t('staff.required') : undefined,
    basePrice: !((v.basePrice ?? 0) > 0) ? t('staff.tours.priceError') : undefined,
    nights: (v.nights ?? 0) < 0 || (v.nights ?? 0) > 30 ? t('staff.tours.nightsError') : undefined,
    imageUrl: (v.photoUrls ?? []).every(isPhotoUrl) ? undefined : t('staff.tours.urlError'),
  };
  const valid = !Object.values(errors).some(Boolean);
  const save = useMutation({
    mutationFn: async () => {
      const body: TourInput = {
        ...v,
        title: v.title.trim(),
        titleEn: v.titleEn?.trim() || null,
        titleTg: v.titleTg?.trim() || null,
        description: v.description?.trim() || null,
        descriptionEn: v.descriptionEn?.trim() || null,
        descriptionTg: v.descriptionTg?.trim() || null,
        included: v.included?.trim() || null,
        includedEn: v.includedEn?.trim() || null,
        includedTg: v.includedTg?.trim() || null,
        imageUrl: v.photoUrls?.[0] ?? null,
        photoUrls: v.photoUrls ?? [],
        meetingPoint: v.meetingPoint?.trim() || null,
        hotelId: v.hotelId || null,
        guideLanguages: v.guideLanguages || null,
        basePriceCurrency: (v.basePriceCurrency ?? 'TJS').toUpperCase(),
      };
      return id ? updateTour(id, body) : createTour(body);
    },
    onSuccess: async (r) => {
      toast(r.message);
      await Promise.all([partner ? refreshPartner() : refreshStaff(), queryClient.invalidateQueries({ queryKey: ['tour'] })]);
      if (!id) navigate(`${base}/${r.data!.id}`, { replace: true });
    },
  });
  const show = (key: keyof typeof errors) => (touched ? errors[key] : undefined);
  return (
    <div className="flex flex-col gap-6">
      <Link to={base} className="self-start font-label text-label-md text-dark-on-surface-variant hover:text-sky-accent">
        ← {t('layout.tours')}
      </Link>
      <PageHead
        title={id ? initial.title : t('staff.tours.new')}
        actions={
          id && (!partner || own?.moderationStatus === 'Approved') ? (
            <Link to={`/tours/${id}`} target="_blank" className="flex items-center gap-1.5 font-label text-label-md hover:text-sky-accent">
              <ExternalLink className="size-4" aria-hidden />
              {t('staff.openTour')}
            </Link>
          ) : undefined
        }
      />
      {partner ? <ModerationNote status={own?.moderationStatus} comment={own?.moderationComment} kind="tour" /> : null}
      <form
        className="flex flex-col gap-6"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setTouched(true);
          if (valid) save.mutate();
        }}
      >
        <Panel title={t('staff.tours.texts')}>
          <LangTabs value={lang} onChange={setLang} />
          {lang === 'tg' ? (
            <>
              <p className="font-body text-body-sm text-dark-on-surface-variant">{t('staff.tours.optionalTg')}</p>
              <Field label={t('staff.tours.title')} value={v.titleTg ?? ''} maxLength={150} onChange={(e) => set({ titleTg: e.target.value })} lang="tg" />
              <TextArea id="desc-tg" label={t('staff.tours.description')} rows={5} maxLength={8000} value={v.descriptionTg ?? ''} onChange={(descriptionTg) => set({ descriptionTg })} />
              <TextArea id="incl-tg" label={t('staff.tours.included')} rows={3} maxLength={4000} value={v.includedTg ?? ''} onChange={(includedTg) => set({ includedTg })} />
            </>
          ) : lang === 'ru' ? (
            <>
              <Field label={t('staff.tours.title')} value={v.title} maxLength={150} onChange={(e) => set({ title: e.target.value })} error={show('title')} />
              <TextArea id="desc-ru" label={t('staff.tours.description')} rows={5} maxLength={8000} value={v.description ?? ''} onChange={(description) => set({ description })} />
              <TextArea id="incl-ru" label={t('staff.tours.included')} rows={3} maxLength={4000} value={v.included ?? ''} onChange={(included) => set({ included })} />
            </>
          ) : (
            <>
              <p className="font-body text-body-sm text-dark-on-surface-variant">{t('staff.tours.optionalEn')}</p>
              <Field label={t('staff.tours.title')} value={v.titleEn ?? ''} maxLength={150} onChange={(e) => set({ titleEn: e.target.value })} lang="en" />
              <TextArea id="desc-en" label={t('staff.tours.description')} rows={5} maxLength={8000} value={v.descriptionEn ?? ''} onChange={(descriptionEn) => set({ descriptionEn })} />
              <TextArea id="incl-en" label={t('staff.tours.included')} rows={3} maxLength={4000} value={v.includedEn ?? ''} onChange={(includedEn) => set({ includedEn })} />
            </>
          )}
        </Panel>

        <Panel title={t('staff.tours.params')}>
          <div className="grid grid-cols-3 gap-3">
            <Select label={t('staff.tours.destination')} value={v.destinationId} onChange={(e) => set({ destinationId: e.target.value, hotelId: null })}>
              <option value="">{t('staff.tours.pick')}</option>
              {(destinations ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}, {d.countryName}
                </option>
              ))}
            </Select>
            <Select label={t('staff.tours.hotel')} value={v.hotelId ?? ''} onChange={(e) => set({ hotelId: e.target.value || null })} disabled={!v.destinationId}>
              <option value="">{t('staff.tours.noHotel')}</option>
              {destHotels.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} {h.stars ? `${h.stars}★` : ''}
                </option>
              ))}
            </Select>
            <Select label={t('staff.tours.type')} value={v.tourType} onChange={(e) => set({ tourType: e.target.value as TourInput['tourType'] })}>
              {TOUR_TYPES.map((x) => (
                <option key={x} value={x}>
                  {t(`tourTypes.${x}`)}
                </option>
              ))}
            </Select>
            <Field label={t('staff.tours.nightsLabel')} type="number" min={0} max={30} value={v.nights} onChange={(e) => set({ nights: Number(e.target.value) })} error={show('nights')} />
            <Field label={t('staff.tours.basePrice')} type="number" min={0} step="0.01" value={v.basePrice || ''} onChange={(e) => set({ basePrice: Number(e.target.value) })} error={show('basePrice')} />
            <Select label={t('staff.tours.currency')} value={v.basePriceCurrency} onChange={(e) => set({ basePriceCurrency: e.target.value })}>
              <option value="TJS">TJS · {t('staff.tours.somoni')}</option>
              {(currencies.data ?? [])
                .filter((c) => c.code !== 'TJS')
                .map((c) => (
                  <option key={c.code} value={c.code ?? ''}>
                    {c.code} · {c.name}
                  </option>
                ))}
            </Select>
            <Field label={t('staff.tours.minGroup')} type="number" min={0} max={100} value={v.minParticipants} onChange={(e) => set({ minParticipants: Number(e.target.value) })} />
            <Field
              label={t('staff.tours.meetingPoint')}
              className="col-span-2"
              maxLength={300}
              value={v.meetingPoint ?? ''}
              onChange={(e) => set({ meetingPoint: e.target.value })}
            />
            <Field label={t('map.latitude')} type="number" step="0.000001" min={-90} max={90} value={v.latitude ?? ''} onChange={(e) => set({ latitude: e.target.value === '' ? null : Number(e.target.value) })} />
            <Field label={t('map.longitude')} type="number" step="0.000001" min={-180} max={180} value={v.longitude ?? ''} onChange={(e) => set({ longitude: e.target.value === '' ? null : Number(e.target.value) })} />
          </div>
          {id && !partner ? <p className="font-body text-body-sm text-dark-on-surface-variant">{t('staff.tours.meetingPointHint')}</p> : null}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 font-label text-label-md text-dark-on-surface-variant">{t('staff.tours.guideLanguages')}</legend>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {GUIDE_LANGUAGES.map((code) => (
                <Checkbox
                  key={code}
                  label={code.toUpperCase()}
                  checked={languages.includes(code)}
                  onChange={(e) => set({ guideLanguages: (e.target.checked ? [...languages, code] : languages.filter((x) => x !== code)).join(',') })}
                />
              ))}
            </div>
          </fieldset>
          <Checkbox label={t('staff.tours.active')} hint={t('staff.tours.activeHint')} checked={v.isActive ?? true} onChange={(e) => set({ isActive: e.target.checked })} />
        </Panel>

        <Panel title={t('staff.tours.photo')}>
          <GalleryField value={v.photoUrls ?? []} onChange={(photoUrls) => set({ photoUrls })} error={show('imageUrl')} />
        </Panel>

        <SaveError error={save.error} />
        {/* Прилипает к низу окна, только когда есть что сохранять. */}
        <div className={cn('-mx-2 flex items-center justify-end gap-3 rounded-field p-2', (changed || !id) && 'sticky bottom-0 z-10 bg-dark-background/90 backdrop-blur')}>
          {touched && !valid ? <p className="mr-auto font-body text-body-md text-sky-light">{t('staff.fixErrors')}</p> : null}
          <Button type="submit" size="lg" disabled={save.isPending || (Boolean(id) && !changed)} aria-busy={save.isPending || undefined}>
            {rejected ? t('partner.resubmit') : id ? t('staff.save') : partner ? t('partner.sendToCheck') : t('staff.tours.create')}
          </Button>
        </div>
      </form>

      {id ? <Departures tourId={id} staff={!partner} /> : <p className="font-body text-body-md text-dark-on-surface-variant">{t('staff.tours.departuresAfter')}</p>}
    </div>
  );
}

/**
 * Выезды тура таблицей со свободными местами (ФФ-3.3). Всего и занято мест — из отчёта загрузки на год вперёд.
 * Перед отменой выезда диалог говорит, сколько туристов затронет.
 */
function Departures({ tourId, staff }: { tourId: string; staff: boolean }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const departures = useTourDepartures(tourId);
  // Отчёт загрузки — только сотрудникам; партнёр видит свободные места из списка выездов.
  const occupancy = useOccupancy(365, staff);
  const seats = useMemo(() => new Map((occupancy.data ?? []).map((o) => [o.departureId, o])), [occupancy.data]);
  const addDialog = useRef<DialogHandle>(null);
  const [editing, setEditing] = useState<Departure | null>(null);
  const [cancelling, setCancelling] = useState<Departure | null>(null);
  const editDialog = useRef<DialogHandle>(null);
  const cancelDialog = useRef<DialogHandle>(null);
  const day = (v: string) => formatDay(parseDateOnly(v), language);
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: ['tour'] }), staff ? refreshStaff() : refreshPartner()]);

  return (
    <Panel
      title={t('staff.tours.departures')}
      actions={
        <Button variant="secondary" icon={<Plus strokeWidth={2} />} onClick={() => addDialog.current?.open()}>
          {t('staff.tours.addDeparture')}
        </Button>
      }
    >
      {departures.isError ? (
        <ErrorState error={departures.error} onRetry={() => void departures.refetch()} />
      ) : departures.data && departures.data.length === 0 ? (
        <Empty>{t('staff.tours.noDepartures')}</Empty>
      ) : (
        <TableScroll label={t('staff.tours.departures')}>
          <table className={table}>
            <thead>
              <tr>
                <th scope="col" className={th}>
                  {t('booking.dates')}
                </th>
                <th scope="col" className={th}>
                  {t('staff.departures.status')}
                </th>
                <th scope="col" className={cn(th, 'text-right')}>
                  {t(staff ? 'staff.departures.seats' : 'staff.departures.freeSeats')}
                </th>
                {staff ? (
                  <th scope="col" className={th}>
                    {t('staff.departures.load')}
                  </th>
                ) : null}
                <th scope="col" className={cn(th, 'text-right')}>
                  {t('staff.tours.priceFrom')}
                </th>
                <th scope="col" className={th}>
                  <span className="sr-only">{t('staff.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {departures.data
                ? departures.data.map((d) => {
                    const o = seats.get(d.id);
                    const open = d.status === 'Open' || d.status === 'Closed';
                    return (
                      <tr key={d.id} className={cn(d.status === 'Cancelled' && 'text-dark-on-surface-variant')}>
                        <td className={cn(td, 'whitespace-nowrap tabular-nums')}>
                          {day(d.startDate!)} — {day(d.endDate!)}
                          {d.seasonCoefficient !== 1 ? <span className="block text-body-sm text-dark-on-surface-variant">{t('staff.tours.coefficient', { value: d.seasonCoefficient })}</span> : null}
                        </td>
                        <td className={td}>{t(`staff.departureStatus.${d.status}`)}</td>
                        <td className={cn(td, 'whitespace-nowrap text-right tabular-nums')}>
                          {staff ? (
                            <>
                              {o ? t('staff.seats', { reserved: o.reservedSeats, total: o.totalSeats }) : '—'}
                              <span className="block text-body-sm text-dark-on-surface-variant">{t('staff.departures.free', { count: d.freeSeats })}</span>
                            </>
                          ) : (
                            <>{t('staff.seats', { reserved: (d.totalSeats ?? 0) - (d.freeSeats ?? 0), total: d.totalSeats })}<span className="block text-body-sm text-dark-on-surface-variant">{t('staff.departures.free', { count: d.freeSeats })}</span></>
                          )}
                        </td>
                        {staff ? <td className={td}>{o ? <Load percent={o.loadPercent ?? 0} /> : '—'}</td> : null}
                        <td className={cn(td, 'whitespace-nowrap text-right tabular-nums')}>{money.short(d.priceFrom ?? 0)}</td>
                        <td className={td}>
                          {open ? (
                            <span className="flex justify-end gap-2">
                              <button
                                type="button"
                                aria-label={t('staff.tours.editDeparture', { date: day(d.startDate!) })}
                                className="flex size-11 items-center justify-center rounded-field border border-white/20 hover:bg-white/10"
                                onClick={() => {
                                  setEditing(d);
                                  editDialog.current?.open();
                                }}
                              >
                                <Pencil className="size-4" aria-hidden />
                              </button>
                              <button
                                type="button"
                                aria-label={t('staff.tours.cancelDeparture', { date: day(d.startDate!) })}
                                className="flex size-11 items-center justify-center rounded-field border border-white/20 hover:bg-white/10"
                                onClick={() => {
                                  setCancelling(d);
                                  cancelDialog.current?.open();
                                }}
                              >
                                <X className="size-4" aria-hidden />
                              </button>
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })
                : <SkeletonRows cols={staff ? 6 : 5} rows={3} />}
            </tbody>
          </table>
        </TableScroll>
      )}

      <Dialog ref={addDialog} title={t('staff.tours.addDeparture')}>
        <DepartureForm
          onSubmit={async (body) => {
            const r = await createDeparture(tourId, { startDate: body.startDate!, totalSeats: body.totalSeats, seasonCoefficient: body.seasonCoefficient });
            toast(r.message);
            addDialog.current?.close();
            await refresh();
          }}
        />
      </Dialog>
      <Dialog ref={editDialog} title={editing ? t('staff.tours.editDeparture', { date: day(editing.startDate!) }) : ''} onClose={() => setEditing(null)}>
        {editing ? (
          <DepartureForm
            key={editing.id}
            initial={{ totalSeats: seats.get(editing.id)?.totalSeats, seasonCoefficient: editing.seasonCoefficient ?? 1 }}
            minSeats={seats.get(editing.id)?.reservedSeats ?? 1}
            onSubmit={async (body) => {
              const r = await updateDeparture(editing.id!, { totalSeats: body.totalSeats, seasonCoefficient: body.seasonCoefficient });
              toast(r.message);
              editDialog.current?.close();
              await refresh();
            }}
          />
        ) : null}
      </Dialog>
      <Dialog ref={cancelDialog} title={cancelling ? t('staff.tours.cancelDeparture', { date: day(cancelling.startDate!) }) : ''} onClose={() => setCancelling(null)}>
        {cancelling ? (
          <CancelDepartureForm
            key={cancelling.id}
            tourists={seats.get(cancelling.id)?.reservedSeats}
            onSubmit={async (reason) => {
              const r = await cancelDeparture(cancelling.id!, reason);
              toast(r.message);
              cancelDialog.current?.close();
              await refresh();
            }}
          />
        ) : null}
      </Dialog>
    </Panel>
  );
}

function DepartureForm({ initial, minSeats = 1, onSubmit }: { initial?: { totalSeats?: number; seasonCoefficient: number }; minSeats?: number; onSubmit: (b: { startDate?: string; totalSeats: number; seasonCoefficient: number }) => Promise<void> }) {
  const { t } = useTranslation();
  const [startDate, setStartDate] = useState('');
  // Всего мест партнёру не видно (нет отчёта загрузки) — поле тогда пустое, а не выдуманное число.
  const [totalSeats, setSeats] = useState(initial ? String(initial.totalSeats ?? '') : '16');
  const [coefficient, setCoefficient] = useState(String(initial?.seasonCoefficient ?? 1));
  const [touched, setTouched] = useState(false);
  const seats = Number(totalSeats);
  const k = Number(coefficient.replace(',', '.'));
  const errors = {
    startDate: !initial && !startDate ? t('staff.required') : undefined,
    seats: !(Number.isInteger(seats) && seats >= minSeats && seats <= 1000) ? t('staff.tours.seatsError', { min: minSeats }) : undefined,
    k: !(k >= 0.8 && k <= 2) ? t('staff.tours.coefficientError') : undefined,
  };
  const send = useMutation({ mutationFn: () => onSubmit({ startDate, totalSeats: seats, seasonCoefficient: k }) });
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
      {initial ? null : <Field label={t('staff.tours.startDate')} type="date" min={toDateOnly(new Date())} value={startDate} onChange={(e) => setStartDate(e.target.value)} error={touched ? errors.startDate : undefined} />}
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('staff.tours.totalSeats')} type="number" min={minSeats} max={1000} value={totalSeats} onChange={(e) => setSeats(e.target.value)} error={touched ? errors.seats : undefined} />
        <Field label={t('staff.tours.seasonCoefficient')} inputMode="decimal" value={coefficient} onChange={(e) => setCoefficient(e.target.value)} error={touched ? errors.k : undefined} />
      </div>
      <p className="font-body text-body-sm text-dark-on-surface-variant">{t('staff.tours.coefficientHint')}</p>
      <SaveError error={send.error} />
      <Button type="submit" className="self-end" disabled={send.isPending}>
        {t('staff.save')}
      </Button>
    </form>
  );
}

function CancelDepartureForm({ tourists, onSubmit }: { tourists?: number; onSubmit: (reason: string) => Promise<void> }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [agree, setAgree] = useState(false);
  const [touched, setTouched] = useState(false);
  const send = useMutation({ mutationFn: () => onSubmit(reason.trim()) });
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (reason.trim() && agree) send.mutate();
      }}
    >
      <p className="rounded-field bg-dark-surface-container p-4 font-body text-body-lg" data-testid="departure-impact">
        {tourists === undefined ? t('staff.tours.impactUnknown') : tourists ? t('staff.tours.impact', { count: tourists }) : t('staff.tours.impactNone')}
      </p>
      <p className="font-body text-body-sm text-dark-on-surface-variant">{t('staff.tours.cancelHint')}</p>
      <TextArea id="departure-reason" label={t('myBookings.reason')} value={reason} onChange={setReason} required error={touched && !reason.trim() ? t('myBookings.reasonRequired') : undefined} />
      <Checkbox label={t('myBookings.cancelAgree')} checked={agree} onChange={(e) => setAgree(e.target.checked)} />
      <SaveError error={send.error} />
      <Button type="submit" className="self-end" disabled={send.isPending || !agree}>
        {t('staff.tours.cancelDepartureButton')}
      </Button>
    </form>
  );
}
