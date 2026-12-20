import { useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { EyeOff, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { deleteDict, getDictItem, refreshAdmin, saveDict, useDict, type DictKind } from '@/api/admin';
import { ApiError, type Schemas } from '@/api/client';
import { ErrorState } from '@/components/ErrorState';
import { useMoney } from '@/components/Money';
import { toast } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Field } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { TableScroll } from '@/components/ui/TableScroll';
import { cn } from '@/lib/cn';
import { formatDecimal } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { Dialog, Empty, PageHead, SaveError, SkeletonRows, table, td, TextArea, th, useUrlState, type DialogHandle } from '@/features/staff/ui';
import { isPhotoUrl, PhotoField } from '@/features/staff/ui';
import { RowButton, Segmented, StateTag, useTitle } from './ui';

type Country = Schemas['CountryListItemDto'];
type Destination = Schemas['DestinationListItemDto'];
type Hotel = Schemas['HotelListItemDto'];
type MealPlan = Schemas['MealPlanListItemDto'];
type RoomType = Schemas['RoomTypeListItemDto'];
type ExtraService = Schemas['ExtraServiceListItemDto'];
type Row = { id?: string; name?: string | null; isActive?: boolean } & Record<string, unknown>;

const KINDS: DictKind[] = ['destinations', 'countries', 'hotels', 'meal-plans', 'room-types', 'extra-services'];
/** Эти справочники умеют «Сделать неактивным» вместо удаления (ФФ-5.3). */
const HIDEABLE: DictKind[] = ['destinations', 'hotels', 'extra-services'];
const PRICE_TYPES = ['PerBooking', 'PerPerson', 'PerPersonPerDay'] as const;
const MEAL_CODES = ['RO', 'BB', 'HB', 'FB', 'AI'] as const;

/** Значения формы: строки и флаги; в тело запроса переводятся при сохранении. */
type Values = Record<string, string | boolean>;

/** Полная запись для правки: русская, английская и таджикская версии. Перевод, совпавший с русским, — значит, перевода нет. */
async function loadValues(kind: DictKind, row: Row): Promise<Values> {
  if (kind === 'meal-plans' || kind === 'room-types' || kind === 'extra-services') {
    return Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v === 'boolean' ? v : String(v ?? '')]));
  }
  const [ru, en, tg] = await Promise.all((['ru', 'en', 'tg'] as const).map((lang) => getDictItem<Record<string, unknown>>(kind, row.id!, lang)));
  const own = (tr: Record<string, unknown>, k: string) => (tr[k] && tr[k] !== ru[k] ? String(tr[k]) : '');
  const values: Values = Object.fromEntries(Object.entries(ru).map(([k, v]) => [k, typeof v === 'boolean' ? v : typeof v === 'object' ? '' : String(v ?? '')]));
  return { ...values, nameEn: own(en, 'name'), descriptionEn: own(en, 'description'), nameTg: own(tg, 'name'), descriptionTg: own(tg, 'description'), tours: String((ru.tours as unknown[] | undefined)?.length ?? 0) };
}

/** Тело запроса по виду справочника (Create*Dto). */
function toBody(kind: DictKind, v: Values) {
  const s = (k: string) => String(v[k] ?? '').trim();
  const opt = (k: string) => s(k) || null;
  const num = (k: string) => Number(s(k).replace(',', '.'));
  switch (kind) {
    case 'countries':
      return { name: s('name'), nameEn: opt('nameEn'), nameTg: opt('nameTg'), visaRequired: Boolean(v.visaRequired) };
    case 'destinations':
      return { countryId: s('countryId'), name: s('name'), nameEn: opt('nameEn'), nameTg: opt('nameTg'), description: opt('description'), descriptionEn: opt('descriptionEn'), descriptionTg: opt('descriptionTg'), imageUrl: opt('imageUrl'), altitudeMeters: s('altitudeMeters') ? num('altitudeMeters') : null, isActive: Boolean(v.isActive) };
    case 'hotels':
      return { destinationId: s('destinationId'), name: s('name'), nameEn: opt('nameEn'), nameTg: opt('nameTg'), stars: num('stars'), address: opt('address'), description: opt('description'), descriptionEn: opt('descriptionEn'), descriptionTg: opt('descriptionTg'), isActive: Boolean(v.isActive) };
    case 'meal-plans':
      return { code: s('code'), name: s('name'), pricePerNight: num('pricePerNight') };
    case 'room-types':
      return { name: s('name'), priceCoefficient: num('priceCoefficient') };
    case 'extra-services':
      return { name: s('name'), priceType: s('priceType'), price: num('price'), isActive: Boolean(v.isActive) };
  }
}

const EMPTY: Record<DictKind, Values> = {
  countries: { name: '', nameEn: '', nameTg: '', visaRequired: false },
  destinations: { countryId: '', name: '', nameEn: '', nameTg: '', description: '', descriptionEn: '', descriptionTg: '', imageUrl: '', altitudeMeters: '', isActive: true },
  hotels: { destinationId: '', name: '', nameEn: '', nameTg: '', stars: '3', address: '', description: '', descriptionEn: '', descriptionTg: '', isActive: true },
  'meal-plans': { code: 'BB', name: '', pricePerNight: '0' },
  'room-types': { name: '', priceCoefficient: '1' },
  'extra-services': { name: '', priceType: 'PerPerson', price: '', isActive: true },
};

/** Справочники Э-5.4 (ФФ-5.3): вкладки по видам, вкладка — в адресе страницы. */
export function DictionariesPage() {
  const { t } = useTranslation();
  useTitle('layout.dictionaries');
  const { get, set } = useUrlState();
  const kind = (KINDS.includes(get('tab') as DictKind) ? get('tab') : 'destinations') as DictKind;
  return (
    <div className="flex flex-col gap-6">
      <PageHead title={t('layout.dictionaries')} lead={t('admin.dict.lead')} />
      <Segmented label={t('admin.dict.kinds')} value={kind} onChange={(v) => set({ tab: v === 'destinations' ? undefined : v })} options={KINDS.map((k) => ({ value: k, label: t(`admin.dict.tab.${k}`) }))} />
      <DictTable key={kind} kind={kind} />
    </div>
  );
}

function DictTable({ kind }: { kind: DictKind }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const list = useDict<Row>(kind);
  const [filter, setFilter] = useState('');
  const formDialog = useRef<DialogHandle>(null);
  const removeDialog = useRef<DialogHandle>(null);
  const [editing, setEditing] = useState<{ row?: Row; values: Values } | null>(null);
  const [removing, setRemoving] = useState<Row | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [openError, setOpenError] = useState<unknown>(null);

  const openEdit = async (row?: Row) => {
    setOpenError(null);
    if (!row) {
      setEditing({ values: EMPTY[kind] });
      formDialog.current?.open();
      return;
    }
    setOpening(row.id!);
    try {
      setEditing({ row, values: await loadValues(kind, row) });
      formDialog.current?.open();
    } catch (e) {
      setOpenError(e);
    } finally {
      setOpening(null);
    }
  };

  const needle = filter.trim().toLowerCase();
  const rows = list.data?.filter((r) => !needle || JSON.stringify([r.name, r.countryName, r.destinationName, r.code]).toLowerCase().includes(needle));
  const cols: { head: string; right?: boolean; cell: (r: Row) => React.ReactNode }[] = {
    countries: [{ head: t('admin.dict.visa'), cell: (r: Row) => t((r as Country).visaRequired ? 'admin.dict.visaYes' : 'admin.dict.visaNo') }],
    destinations: [{ head: t('admin.dict.country'), cell: (r: Row) => (r as Destination).countryName }],
    hotels: [
      { head: t('admin.dict.destination'), cell: (r: Row) => (r as Hotel).destinationName },
      { head: t('admin.dict.stars'), right: true, cell: (r: Row) => '★'.repeat((r as Hotel).stars ?? 0) },
    ],
    'meal-plans': [
      { head: t('admin.dict.code'), cell: (r: Row) => <span className="font-label">{(r as MealPlan).code}</span> },
      { head: t('admin.dict.pricePerNight'), right: true, cell: (r: Row) => money.short((r as MealPlan).pricePerNight ?? 0) },
    ],
    'room-types': [{ head: t('admin.dict.coefficient'), right: true, cell: (r: Row) => `× ${formatDecimal((r as RoomType).priceCoefficient ?? 1, language)}` }],
    'extra-services': [
      { head: t('admin.dict.priceType'), cell: (r: Row) => t(`admin.dict.priceTypes.${(r as ExtraService).priceType}`) },
      { head: t('admin.dict.price'), right: true, cell: (r: Row) => money.short((r as ExtraService).price ?? 0) },
    ],
  }[kind];
  const withState = HIDEABLE.includes(kind);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Field type="search" label={t('admin.dict.filter')} icon={<Search />} value={filter} onChange={(e) => setFilter(e.target.value)} className="w-80" />
        <Button icon={<Plus strokeWidth={2} />} onClick={() => void openEdit()}>
          {t(`admin.dict.add.${kind}`)}
        </Button>
      </div>
      <SaveError error={openError} />
      {list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : rows && rows.length === 0 ? (
        <Empty>{needle ? t('admin.dict.nothing', { text: filter.trim() }) : t('admin.dict.none')}</Empty>
      ) : (
        <TableScroll label={t(`admin.dict.tab.${kind}`)}>
          <table className={table}>
            <thead>
              <tr>
                <th scope="col" className={th}>
                  {t('admin.dict.name')}
                </th>
                {cols.map((c) => (
                  <th key={c.head} scope="col" className={cn(th, c.right && 'text-right')}>
                    {c.head}
                  </th>
                ))}
                {withState ? (
                  <th scope="col" className={th}>
                    {t('admin.users.state')}
                  </th>
                ) : null}
                <th scope="col" className={th}>
                  <span className="sr-only">{t('staff.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows
                ? rows.map((r) => (
                    <tr key={r.id} className={cn(r.isActive === false && 'text-dark-on-surface-variant')}>
                      <td className={cn(td, 'font-label text-label-lg')}>{r.name}</td>
                      {cols.map((c) => (
                        <td key={c.head} className={cn(td, c.right && 'whitespace-nowrap text-right tabular-nums')}>
                          {c.cell(r)}
                        </td>
                      ))}
                      {withState ? <td className={td}>{r.isActive ? <StateTag tone="ok">{t('admin.dict.active')}</StateTag> : <StateTag tone="off">{t('admin.dict.inactive')}</StateTag>}</td> : null}
                      <td className={td}>
                        <span className="flex justify-end gap-2">
                          <RowButton label={t('admin.dict.editOne', { name: r.name })} onClick={() => void openEdit(r)}>
                            <Pencil aria-hidden />
                            {opening === r.id ? '…' : t('admin.rates.edit')}
                          </RowButton>
                          <RowButton
                            label={t('admin.dict.removeOne', { name: r.name })}
                            onClick={() => {
                              setRemoving(r);
                              removeDialog.current?.open();
                            }}
                          >
                            <Trash2 aria-hidden />
                          </RowButton>
                        </span>
                      </td>
                    </tr>
                  ))
                : <SkeletonRows cols={cols.length + (withState ? 3 : 2)} />}
            </tbody>
          </table>
        </TableScroll>
      )}

      <Dialog ref={formDialog} wide={kind === 'destinations' || kind === 'hotels'} title={editing?.row ? t('admin.dict.editOne', { name: editing.row.name }) : t(`admin.dict.add.${kind}`)} onClose={() => setEditing(null)}>
        {editing ? (
          <DictForm
            key={editing.row?.id ?? 'new'}
            kind={kind}
            initial={editing.values}
            onSubmit={async (values) => {
              const r = await saveDict(kind, editing.row?.id, toBody(kind, values));
              toast(r.message ?? '');
              formDialog.current?.close();
              await refreshAdmin();
            }}
          />
        ) : null}
      </Dialog>
      <Dialog ref={removeDialog} title={removing ? t('admin.dict.removeOne', { name: removing.name }) : ''} onClose={() => setRemoving(null)}>
        {removing ? <RemoveForm key={removing.id} kind={kind} row={removing} onDone={() => removeDialog.current?.close()} /> : null}
      </Dialog>
    </div>
  );
}

/**
 * Удаление: направление с турами удалить нельзя — окно сразу предлагает «Сделать неактивным» (ФФ-5.3).
 * Если сервер всё же отказал (туры, отели, брони), то же предложение появляется после ответа.
 */
function RemoveForm({ kind, row, onDone }: { kind: DictKind; row: Row; onDone: () => void }) {
  const { t } = useTranslation();
  const hideable = HIDEABLE.includes(kind) && row.isActive !== false;
  const full = useQuery({ queryKey: ['admin', 'dict-full', kind, row.id], queryFn: () => loadValues(kind, row), enabled: hideable, staleTime: 0 });
  const remove = useMutation({
    mutationFn: () => deleteDict(kind, row.id!),
    onSuccess: async (r) => {
      toast(r.message ?? '');
      onDone();
      await refreshAdmin();
    },
  });
  const hide = useMutation({
    mutationFn: () => saveDict(kind, row.id, toBody(kind, { ...full.data!, isActive: false })),
    onSuccess: async () => {
      toast(t('admin.dict.hidden', { name: row.name }));
      onDone();
      await refreshAdmin();
    },
  });
  const hasTours = Number(full.data?.tours ?? 0) > 0;
  const refused = remove.error instanceof ApiError && remove.error.status === 409;
  const offerHide = hideable && (hasTours || refused);
  return (
    <div className="flex flex-col gap-4">
      {hasTours ? (
        <p className="font-body text-body-lg" data-testid="has-tours">
          {t('admin.dict.hasTours', { count: Number(full.data!.tours) })}
        </p>
      ) : (
        <p className="font-body text-body-lg">{t('admin.dict.removeText')}</p>
      )}
      <SaveError error={remove.error ?? hide.error} />
      <span className="flex flex-wrap justify-end gap-3">
        <Button variant="secondary" onClick={onDone}>
          {t('staff.close')}
        </Button>
        {offerHide ? (
          <Button icon={<EyeOff strokeWidth={2} />} onClick={() => hide.mutate()} disabled={hide.isPending || !full.data}>
            {t('admin.dict.makeInactive')}
          </Button>
        ) : null}
        {hasTours ? null : (
          <Button variant={offerHide ? 'secondary' : 'primary'} onClick={() => remove.mutate()} disabled={remove.isPending || (hideable && full.isPending)}>
            {t('admin.dict.remove')}
          </Button>
        )}
      </span>
    </div>
  );
}

function DictForm({ kind, initial, onSubmit }: { kind: DictKind; initial: Values; onSubmit: (v: Values) => Promise<void> }) {
  const { t } = useTranslation();
  const [v, setV] = useState<Values>(initial);
  const [touched, setTouched] = useState(false);
  const countries = useDict<Country>('countries');
  const destinations = useDict<Destination>('destinations');
  const s = (k: string) => String(v[k] ?? '');
  const num = (k: string) => Number(s(k).replace(',', '.'));
  const errors: Record<string, string | undefined> = {
    name: s('name').trim() ? undefined : t('staff.required'),
    countryId: kind === 'destinations' && !s('countryId') ? t('admin.dict.pick') : undefined,
    destinationId: kind === 'hotels' && !s('destinationId') ? t('admin.dict.pick') : undefined,
    imageUrl: kind === 'destinations' && !isPhotoUrl(s('imageUrl').trim()) ? t('staff.tours.urlError') : undefined,
    altitudeMeters: kind === 'destinations' && s('altitudeMeters') && (!Number.isInteger(num('altitudeMeters')) || num('altitudeMeters') < 0 || num('altitudeMeters') > 9000) ? t('map.altitudeError') : undefined,
    pricePerNight: kind === 'meal-plans' && !(s('pricePerNight') !== '' && num('pricePerNight') >= 0) ? t('admin.dict.priceError') : undefined,
    price: kind === 'extra-services' && !(s('price') !== '' && num('price') >= 0) ? t('admin.dict.priceError') : undefined,
    priceCoefficient: kind === 'room-types' && !(num('priceCoefficient') >= 1 && num('priceCoefficient') <= 3) ? t('admin.dict.coefficientError') : undefined,
  };
  const show = (k: string) => (touched ? errors[k] : undefined);
  const send = useMutation({ mutationFn: () => onSubmit(v) });
  const text = (k: string, label: string, extra: object = {}) => <Field label={label} value={s(k)} onChange={(e) => setV((p) => ({ ...p, [k]: e.target.value }))} error={show(k)} {...extra} />;
  const flag = (k: string, label: string, hint?: string) => <Checkbox label={label} hint={hint} checked={Boolean(v[k])} onChange={(e) => setV((p) => ({ ...p, [k]: e.target.checked }))} />;
  const area = (k: string, label: string, lang?: string) => (
    <div lang={lang}>
      <TextArea id={`dict-${k}`} label={label} value={s(k)} onChange={(x) => setV((p) => ({ ...p, [k]: x }))} maxLength={4000} rows={3} />
    </div>
  );
  const pick = (k: string, label: string, options: { id?: string; name?: string | null }[] | undefined) => (
    <Select label={label} value={s(k)} aria-invalid={show(k) ? true : undefined} onChange={(e) => setV((p) => ({ ...p, [k]: e.target.value }))}>
      <option value="">{t('admin.dict.pick')}</option>
      {options?.map((o) => (
        <option key={o.id} value={o.id}>
          {o.name}
        </option>
      ))}
    </Select>
  );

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
        {kind === 'meal-plans' ? (
          <Select label={t('admin.dict.code')} value={s('code')} onChange={(e) => setV((p) => ({ ...p, code: e.target.value }))}>
            {MEAL_CODES.map((c) => (
              <option key={c} value={c}>
                {c} — {t(`admin.dict.meal.${c}`)}
              </option>
            ))}
          </Select>
        ) : null}
        {text('name', t('admin.dict.name'), { maxLength: kind === 'hotels' ? 150 : kind === 'meal-plans' || kind === 'room-types' ? 50 : 100, autoFocus: true })}
        {kind === 'countries' || kind === 'destinations' || kind === 'hotels' ? text('nameEn', t('admin.dict.nameEn'), { maxLength: 150, lang: 'en' }) : null}
        {kind === 'countries' || kind === 'destinations' || kind === 'hotels' ? text('nameTg', t('admin.dict.nameTg'), { maxLength: kind === 'hotels' ? 150 : 100, lang: 'tg' }) : null}
        {kind === 'destinations' ? pick('countryId', t('admin.dict.country'), countries.data) : null}
        {kind === 'destinations' ? text('altitudeMeters', t('map.altitude'), { type: 'number', min: 0, max: 9000, step: 1, inputMode: 'numeric' }) : null}
        {kind === 'hotels' ? pick('destinationId', t('admin.dict.destination'), destinations.data) : null}
        {kind === 'hotels' ? (
          <Select label={t('admin.dict.stars')} value={s('stars')} onChange={(e) => setV((p) => ({ ...p, stars: e.target.value }))}>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {'★'.repeat(n)}
              </option>
            ))}
          </Select>
        ) : null}
        {kind === 'hotels' ? text('address', t('partner.stays.address'), { maxLength: 300 }) : null}
        {kind === 'meal-plans' ? text('pricePerNight', t('admin.dict.pricePerNight'), { inputMode: 'decimal' }) : null}
        {kind === 'room-types' ? text('priceCoefficient', t('admin.dict.coefficient'), { inputMode: 'decimal' }) : null}
        {kind === 'extra-services' ? (
          <Select label={t('admin.dict.priceType')} value={s('priceType')} onChange={(e) => setV((p) => ({ ...p, priceType: e.target.value }))}>
            {PRICE_TYPES.map((c) => (
              <option key={c} value={c}>
                {t(`admin.dict.priceTypes.${c}`)}
              </option>
            ))}
          </Select>
        ) : null}
        {kind === 'extra-services' ? text('price', t('admin.dict.price'), { inputMode: 'decimal' }) : null}
      </div>
      {kind === 'room-types' ? <p className="font-body text-body-sm text-dark-on-surface-variant">{t('admin.dict.coefficientHint')}</p> : null}
      {kind === 'destinations' ? <PhotoField value={s('imageUrl')} onChange={(imageUrl) => setV((p) => ({ ...p, imageUrl }))} error={show('imageUrl')} /> : null}
      {kind === 'destinations' || kind === 'hotels' ? (
        <div className="grid grid-cols-2 gap-3">
          {area('description', t('admin.dict.description'))}
          {area('descriptionEn', t('admin.dict.descriptionEn'), 'en')}
          {area('descriptionTg', t('admin.dict.descriptionTg'), 'tg')}
        </div>
      ) : null}
      {kind === 'countries' ? flag('visaRequired', t('admin.dict.visaRequired')) : null}
      {HIDEABLE.includes(kind) ? flag('isActive', t('admin.dict.activeLabel'), t('admin.dict.activeHint')) : null}
      <SaveError error={send.error} />
      <Button type="submit" className="self-end" disabled={send.isPending}>
        {t('staff.save')}
      </Button>
    </form>
  );
}
