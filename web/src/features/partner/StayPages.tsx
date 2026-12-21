import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { CalendarRange, ChevronRight, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import { ApiError } from '@/api/client';
import {
  addRoom,
  createStay,
  deleteRoom,
  refreshPartner,
  updateRoom,
  updateStay,
  useMyStays,
  usePartnerMe,
  useStayForEdit,
  type PartnerStay,
  type Room,
  type RoomInput,
  type StayFull,
  type StayInput,
} from '@/api/partner';
import { useHomeDestinations } from '@/api/tours';
import { ErrorState } from '@/components/ErrorState';
import { useMoney } from '@/components/Money';
import { toast } from '@/components/Toast';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Field } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { TableScroll } from '@/components/ui/TableScroll';
import { cn } from '@/lib/cn';
import { Dialog, Empty, isPhotoUrl, LangTabs, LeaveGuard, PageHead, Panel, GalleryField, rowHover, SaveError, SkeletonRows, table, td, TextArea, th, useReportDirty, type DialogHandle, type TextLang } from '../staff/ui';
import { ModerationBadge, ModerationNote } from './Moderation';

/** Мои гостевые дома Э-4.3: статус проверки, число комнат, переход к комнатам и календарю. */
export function PartnerStaysPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const me = usePartnerMe();
  const stays = useMyStays();
  const approved = me.data?.status === 'Approved';

  useEffect(() => {
    document.title = `${t('layout.partnerStays')} — TravelAgency`;
  }, [t]);

  return (
    <div className="flex flex-col gap-6">
      <PageHead
        title={t('layout.partnerStays')}
        lead={stays.data ? t('partner.stays.found', { count: stays.data.length }) : undefined}
        actions={
          approved ? (
            <ButtonLink to="/partner/stays/new">
              <Plus className="size-5" strokeWidth={2} aria-hidden />
              {t('partner.stays.new')}
            </ButtonLink>
          ) : undefined
        }
      />
      {me.data && !approved ? <Empty>{t('partner.notApproved')}</Empty> : null}
      {stays.isError ? (
        <ErrorState error={stays.error} onRetry={() => void stays.refetch()} />
      ) : stays.data && stays.data.length === 0 ? (
        <Empty>{t('partner.stays.none')}</Empty>
      ) : (
        <TableScroll label={t('layout.partnerStays')}>
          <table className={table}>
            <thead>
              <tr>
                <th scope="col" className={th}>
                  {t('staff.col.stay')}
                </th>
                <th scope="col" className={th}>
                  {t('partner.check')}
                </th>
                <th scope="col" className={cn(th, 'text-right')}>
                  {t('partner.stays.rooms')}
                </th>
                <th scope="col" className={th}>
                  <span className="sr-only">{t('staff.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {stays.data
                ? stays.data.map((x) => (
                    <tr key={x.id} className={rowHover} onClick={() => navigate(`/partner/stays/${x.id}`)}>
                      <td className={td}>
                        <Link to={`/partner/stays/${x.id}`} className="font-label text-label-lg hover:text-sky-accent" onClick={(e) => e.stopPropagation()}>
                          {x.name}
                        </Link>
                        <span className="block text-body-sm text-dark-on-surface-variant">
                          {x.destinationName}
                          {x.isActive ? '' : ` · ${t('partner.hidden')}`}
                        </span>
                      </td>
                      <td className={td}>
                        <ModerationBadge status={x.moderationStatus!} />
                        {x.moderationStatus === 'Rejected' && x.moderationComment ? <span className="mt-1 block max-w-80 text-body-sm text-dark-on-surface-variant">{x.moderationComment}</span> : null}
                      </td>
                      <td className={cn(td, 'whitespace-nowrap text-right tabular-nums')}>
                        {t('partner.stays.roomsCount', { count: x.roomsTotal ?? 0 })}
                        <span className="block text-body-sm text-dark-on-surface-variant">{t('partner.stays.typesCount', { count: x.roomTypesCount ?? 0 })}</span>
                      </td>
                      <td className={td}>
                        <span className="flex items-center justify-end gap-3">
                          {approved ? (
                            <Link
                              to={`/partner/stays/${x.id}/calendar`}
                              className="flex items-center gap-1.5 whitespace-nowrap font-label text-label-md text-sky-accent hover:underline"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <CalendarRange className="size-4" aria-hidden />
                              {t('partner.calendar.title')}
                            </Link>
                          ) : null}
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

const emptyStay: StayInput = { destinationId: '', name: '', nameEn: '', nameTg: '', description: '', descriptionEn: '', descriptionTg: '', address: '', altitudeMeters: null, latitude: null, longitude: null, phone: '', imageUrl: '', photoUrls: [], breakfastIncluded: false, isActive: true };

const fromStay = (s: StayFull): StayInput => ({
  destinationId: s.destinationId ?? '',
  name: s.name ?? '',
  nameEn: s.nameEn ?? '',
  nameTg: s.nameTg ?? '',
  description: s.description ?? '',
  descriptionEn: s.descriptionEn ?? '',
  descriptionTg: s.descriptionTg ?? '',
  address: s.address ?? '',
  altitudeMeters: s.altitudeMeters ?? null,
  latitude: s.latitude ?? null,
  longitude: s.longitude ?? null,
  phone: s.phone ?? '',
  imageUrl: s.imageUrl ?? '',
  photoUrls: s.photos ?? [],
  breakfastIncluded: s.breakfastIncluded ?? false,
  isActive: s.isActive ?? true,
});

/** Дом партнёра Э-4.3 (ФФ-4.2): описание на трёх языках, фото по ссылке, комнаты с ценами; статус проверки сверху. */
export function StayEditorPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const isNew = id === 'new';
  const stay = useStayForEdit(isNew ? '' : id);
  const mine = useMyStays();
  const own = mine.data?.find((x) => x.id === id);

  useEffect(() => {
    document.title = `${isNew ? t('partner.stays.new') : (stay.data?.name ?? t('layout.partnerStays'))} — TravelAgency`;
  }, [t, isNew, stay.data?.name]);

  if (!isNew && stay.isError) {
    return stay.error instanceof ApiError && stay.error.status === 404 ? (
      <Panel title={t('partner.stays.notFound')}>
        <ButtonLink to="/partner/stays" className="self-start">
          {t('layout.partnerStays')}
        </ButtonLink>
      </Panel>
    ) : (
      <ErrorState error={stay.error} onRetry={() => void stay.refetch()} />
    );
  }
  if ((!isNew && !stay.data) || !mine.data) return <div className="h-96 animate-pulse rounded-pill bg-dark-surface-container-low" aria-busy />;
  return (
    <LeaveGuard>
      <StayEditor key={id} id={isNew ? undefined : id} own={own} initial={stay.data ? fromStay(stay.data) : emptyStay} rooms={stay.data?.rooms ?? []} />
    </LeaveGuard>
  );
}

function StayEditor({ id, initial, own, rooms }: { id?: string; initial: StayInput; own?: PartnerStay; rooms: Room[] }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const destinations = useHomeDestinations();
  const [v, setV] = useState<StayInput>(initial);
  const [lang, setLang] = useState<TextLang>('ru');
  const [touched, setTouched] = useState(false);
  const changed = JSON.stringify(v) !== JSON.stringify(initial);
  useReportDirty('stay', changed);
  const set = (patch: Partial<StayInput>) => setV((p) => ({ ...p, ...patch }));
  const errors = {
    name: v.name.trim() ? undefined : t('staff.required'),
    destinationId: v.destinationId ? undefined : t('staff.required'),
    imageUrl: (v.photoUrls ?? []).every(isPhotoUrl) ? undefined : t('staff.tours.urlError'),
    altitudeMeters: v.altitudeMeters != null && (!Number.isInteger(v.altitudeMeters) || v.altitudeMeters < 0 || v.altitudeMeters > 9000) ? t('map.altitudeError') : undefined,
  };
  const valid = !Object.values(errors).some(Boolean);
  const show = (key: keyof typeof errors) => (touched ? errors[key] : undefined);
  const rejected = own?.moderationStatus === 'Rejected';
  const save = useMutation({
    mutationFn: () => {
      const trim = (x?: string | null) => x?.trim() || null;
      const body: StayInput = {
        ...v,
        name: v.name.trim(),
        nameEn: trim(v.nameEn),
        nameTg: trim(v.nameTg),
        description: trim(v.description),
        descriptionEn: trim(v.descriptionEn),
        descriptionTg: trim(v.descriptionTg),
        address: trim(v.address),
        phone: trim(v.phone),
        imageUrl: v.photoUrls?.[0] ?? null,
        photoUrls: v.photoUrls ?? [],
      };
      return id ? updateStay(id, body) : createStay(body);
    },
    onSuccess: async (r) => {
      toast(r.message);
      await refreshPartner();
      if (!id) navigate(`/partner/stays/${r.data!.id}`, { replace: true });
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <Link to="/partner/stays" className="self-start font-label text-label-md text-dark-on-surface-variant hover:text-sky-accent">
        ← {t('layout.partnerStays')}
      </Link>
      <PageHead
        title={id ? initial.name : t('partner.stays.new')}
        actions={
          id ? (
            <span className="flex items-center gap-5">
              {own?.moderationStatus === 'Approved' ? (
                <Link to={`/stays/${id}`} target="_blank" className="flex items-center gap-1.5 font-label text-label-md hover:text-sky-accent">
                  <ExternalLink className="size-4" aria-hidden />
                  {t('staff.openStay')}
                </Link>
              ) : null}
              <ButtonLink to={`/partner/stays/${id}/calendar`} variant="secondary">
                <CalendarRange className="size-5" aria-hidden />
                {t('partner.calendar.title')}
              </ButtonLink>
            </span>
          ) : undefined
        }
      />
      <ModerationNote status={own?.moderationStatus} comment={own?.moderationComment} kind="stay" />
      {id && <Rooms stayId={id} rooms={rooms} />}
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
              <Field label={t('partner.stays.name')} value={v.nameTg ?? ''} maxLength={150} onChange={(e) => set({ nameTg: e.target.value })} lang="tg" />
              <TextArea id="stay-desc-tg" label={t('staff.tours.description')} rows={5} maxLength={8000} value={v.descriptionTg ?? ''} onChange={(descriptionTg) => set({ descriptionTg })} />
            </>
          ) : lang === 'ru' ? (
            <>
              <Field label={t('partner.stays.name')} value={v.name} maxLength={150} onChange={(e) => set({ name: e.target.value })} error={show('name')} />
              <TextArea id="stay-desc-ru" label={t('staff.tours.description')} rows={5} maxLength={8000} value={v.description ?? ''} onChange={(description) => set({ description })} />
            </>
          ) : (
            <>
              <p className="font-body text-body-sm text-dark-on-surface-variant">{t('staff.tours.optionalEn')}</p>
              <Field label={t('partner.stays.name')} value={v.nameEn ?? ''} maxLength={150} onChange={(e) => set({ nameEn: e.target.value })} lang="en" />
              <TextArea id="stay-desc-en" label={t('staff.tours.description')} rows={5} maxLength={8000} value={v.descriptionEn ?? ''} onChange={(descriptionEn) => set({ descriptionEn })} />
            </>
          )}
        </Panel>

        <Panel title={t('staff.tours.params')}>
          <div className="grid grid-cols-2 gap-3">
            <Select label={t('staff.tours.destination')} value={v.destinationId} onChange={(e) => set({ destinationId: e.target.value })} aria-invalid={Boolean(show('destinationId')) || undefined}>
              <option value="">{t('staff.tours.pick')}</option>
              {(destinations ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
            <Field label={t('partner.stays.phone')} type="tel" autoComplete="tel" maxLength={30} value={v.phone ?? ''} onChange={(e) => set({ phone: e.target.value })} />
            <Field label={t('partner.stays.address')} className="col-span-2" maxLength={300} value={v.address ?? ''} onChange={(e) => set({ address: e.target.value })} />
            <Field label={t('map.altitude')} type="number" min={0} max={9000} step={1} value={v.altitudeMeters ?? ''} onChange={(e) => set({ altitudeMeters: e.target.value === '' ? null : Number(e.target.value) })} error={show('altitudeMeters')} />
            <Field label={t('map.latitude')} type="number" step="0.000001" min={-90} max={90} value={v.latitude ?? ''} onChange={(e) => set({ latitude: e.target.value === '' ? null : Number(e.target.value) })} />
            <Field label={t('map.longitude')} type="number" step="0.000001" min={-180} max={180} value={v.longitude ?? ''} onChange={(e) => set({ longitude: e.target.value === '' ? null : Number(e.target.value) })} />
          </div>
          <p className="font-body text-body-sm text-dark-on-surface-variant">{t('partner.stays.phoneHint')}</p>
          <Checkbox label={t('partner.stays.breakfast')} checked={v.breakfastIncluded ?? false} onChange={(e) => set({ breakfastIncluded: e.target.checked })} />
          <Checkbox label={t('partner.stays.active')} hint={t('partner.stays.activeHint')} checked={v.isActive ?? true} onChange={(e) => set({ isActive: e.target.checked })} />
        </Panel>

        <Panel title={t('staff.tours.photo')}>
          <GalleryField value={v.photoUrls ?? []} onChange={(photoUrls) => set({ photoUrls })} error={show('imageUrl')} />
        </Panel>

        <SaveError error={save.error} />
        <div className={cn('-mx-2 flex items-center justify-end gap-3 rounded-field p-2', (changed || !id) && 'sticky bottom-0 z-10 bg-dark-background/90 backdrop-blur')}>
          {touched && !valid ? <p className="mr-auto font-body text-body-md text-sky-light">{t('staff.fixErrors')}</p> : null}
          <Button type="submit" size="lg" disabled={save.isPending || (Boolean(id) && !changed)} aria-busy={save.isPending || undefined}>
            {rejected ? t('partner.resubmit') : id ? t('staff.save') : t('partner.sendToCheck')}
          </Button>
        </div>
      </form>
      {!id && <p className="font-body text-body-md text-dark-on-surface-variant">{t('partner.stays.roomsAfter')}</p>}
    </div>
  );
}

/** Комнаты дома: тип, вместимость, сколько таких, цена за ночь; добавить, изменить, удалить. */
function Rooms({ stayId, rooms }: { stayId: string; rooms: Room[] }) {
  const { t } = useTranslation();
  const money = useMoney();
  const [editing, setEditing] = useState<Room | null>(null);
  const [removing, setRemoving] = useState<Room | null>(null);
  const formDialog = useRef<DialogHandle>(null);
  const removeDialog = useRef<DialogHandle>(null);
  const remove = useMutation({
    mutationFn: () => deleteRoom(stayId, removing!.id!),
    onSuccess: async (r) => {
      toast(r.message);
      removeDialog.current?.close();
      await refreshPartner();
    },
  });

  return (
    <Panel
      className="room-inventory"
      title={t('partner.stays.roomsTitle')}
      actions={
        <Button
          variant="secondary"
          icon={<Plus strokeWidth={2} />}
          onClick={() => {
            setEditing(null);
            formDialog.current?.open();
          }}
        >
          {t('partner.stays.addRoom')}
        </Button>
      }
    >
      {rooms.length === 0 ? (
        <Empty>{t('partner.stays.noRooms')}</Empty>
      ) : (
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
                  {t('partner.stays.quantity')}
                </th>
                <th scope="col" className={cn(th, 'text-right')}>
                  {t('stayBooking.pricePerNight')}
                </th>
                <th scope="col" className={th}>
                  <span className="sr-only">{t('staff.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rooms.map((r) => (
                <tr key={r.id} className={cn(!r.isActive && 'text-dark-on-surface-variant')}>
                  <td className={td}>
                    {r.name}
                    {r.isActive ? null : <span className="block text-body-sm">{t('partner.hidden')}</span>}
                  </td>
                  <td className={cn(td, 'text-right tabular-nums')}>{r.capacity}</td>
                  <td className={cn(td, 'text-right tabular-nums')}>{r.quantity}</td>
                  <td className={cn(td, 'whitespace-nowrap text-right tabular-nums')}>{money.short(r.pricePerNight ?? 0)}</td>
                  <td className={td}>
                    <span className="flex justify-end gap-2">
                      <button
                        type="button"
                        aria-label={t('partner.stays.editRoom', { name: r.name })}
                        className="flex size-11 items-center justify-center rounded-field border border-white/20 hover:bg-white/10"
                        onClick={() => {
                          setEditing(r);
                          formDialog.current?.open();
                        }}
                      >
                        <Pencil className="size-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        aria-label={t('partner.stays.removeRoom', { name: r.name })}
                        className="flex size-11 items-center justify-center rounded-field border border-white/20 hover:bg-white/10"
                        onClick={() => {
                          remove.reset();
                          setRemoving(r);
                          removeDialog.current?.open();
                        }}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      )}

      <Dialog inline ref={formDialog} title={editing ? t('partner.stays.editRoom', { name: editing.name }) : t('partner.stays.addRoom')} onClose={() => setEditing(null)}>
        <RoomForm
          key={editing?.id ?? 'new'}
          initial={editing ?? undefined}
          onSubmit={async (body) => {
            const r = editing ? await updateRoom(stayId, editing.id!, body) : await addRoom(stayId, body);
            toast(r.message);
            formDialog.current?.close();
            await refreshPartner();
          }}
        />
      </Dialog>
      <Dialog ref={removeDialog} title={removing ? t('partner.stays.removeRoom', { name: removing.name }) : ''} onClose={() => setRemoving(null)}>
        <p className="font-body text-body-lg">{t('partner.stays.removeText')}</p>
        <SaveError error={remove.error} />
        <span className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => removeDialog.current?.close()}>
            {t('staff.close')}
          </Button>
          <Button onClick={() => remove.mutate()} disabled={remove.isPending}>
            {t('partner.stays.removeButton')}
          </Button>
        </span>
      </Dialog>
    </Panel>
  );
}

function RoomForm({ initial, onSubmit }: { initial?: Room; onSubmit: (b: RoomInput) => Promise<void> }) {
  const { t } = useTranslation();
  const [name, setName] = useState(initial?.name ?? '');
  const [nameEn, setNameEn] = useState(initial?.nameEn ?? '');
  const [nameTg, setNameTg] = useState(initial?.nameTg ?? '');
  const [capacity, setCapacity] = useState(String(initial?.capacity ?? 2));
  const [quantity, setQuantity] = useState(String(initial?.quantity ?? 1));
  const [price, setPrice] = useState(initial?.pricePerNight ? String(initial.pricePerNight) : '');
  const [active, setActive] = useState(initial?.isActive ?? true);
  const [touched, setTouched] = useState(false);
  const n = { capacity: Number(capacity), quantity: Number(quantity), price: Number(price.replace(',', '.')) };
  const errors = {
    name: name.trim() ? undefined : t('staff.required'),
    capacity: Number.isInteger(n.capacity) && n.capacity >= 1 && n.capacity <= 10 ? undefined : t('partner.stays.capacityError'),
    quantity: Number.isInteger(n.quantity) && n.quantity >= 1 && n.quantity <= 100 ? undefined : t('partner.stays.quantityError'),
    price: n.price > 0 ? undefined : t('staff.tours.priceError'),
  };
  const send = useMutation({ mutationFn: () => onSubmit({ name: name.trim(), nameEn: nameEn.trim() || null, nameTg: nameTg.trim() || null, capacity: n.capacity, quantity: n.quantity, pricePerNight: n.price, isActive: active }) });
  const show = (k: keyof typeof errors) => (touched ? errors[k] : undefined);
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
        <Field label={t('partner.stays.roomName')} maxLength={100} placeholder={t('partner.stays.roomExample')} value={name} onChange={(e) => setName(e.target.value)} error={show('name')} />
        <Field label={t('partner.stays.roomNameEn')} maxLength={100} lang="en" value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
        <Field label={t('partner.stays.roomNameTg')} maxLength={100} lang="tg" value={nameTg} onChange={(e) => setNameTg(e.target.value)} />
        <Field label={t('partner.stays.capacity')} type="number" min={1} max={10} value={capacity} onChange={(e) => setCapacity(e.target.value)} error={show('capacity')} />
        <Field label={t('partner.stays.quantity')} type="number" min={1} max={100} value={quantity} onChange={(e) => setQuantity(e.target.value)} error={show('quantity')} />
        <Field label={t('partner.stays.price')} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} error={show('price')} />
      </div>
      <Checkbox label={t('partner.stays.roomActive')} hint={t('partner.stays.roomActiveHint')} checked={active} onChange={(e) => setActive(e.target.checked)} />
      <SaveError error={send.error} />
      <Button type="submit" className="self-end" disabled={send.isPending}>
        {t('staff.save')}
      </Button>
    </form>
  );
}
