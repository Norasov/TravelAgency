import { CalendarDays, IdCard, User, UserCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Field } from '@/components/ui/Field';
import { toDateOnly } from '@/lib/format';
import type { Category, TouristDraft, TouristErrors } from './tourists';

interface Props {
  index: number;
  category: Category;
  value: TouristDraft;
  errors?: TouristErrors;
  passports: boolean;
  minExpiry: string;
  onChange: (patch: Partial<TouristDraft>) => void;
  /** «Я тоже еду» — у первого взрослого. */
  onMe?: () => void;
  /** Подпись кнопки быстрого заполнения: у менеджера — «Заполнить из карточки клиента». */
  meLabel?: string;
}

/** Один турист: ФИО, дата рождения и, если вносятся сейчас, паспорт (ФФ-2.1). */
export function TouristFields({ index, category, value, errors = {}, passports, minExpiry, onChange, onMe, meLabel }: Props) {
  const { t } = useTranslation();
  const err = (key?: string) => (key ? t(key) : undefined);
  const titleId = `tourist-${index}`;
  return (
    <fieldset className="flex flex-col gap-4 rounded-lg border border-white/20 bg-white/5 p-5" aria-labelledby={titleId}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <legend id={titleId} className="contents">
          <span className="font-title text-title-md">
            {t('booking.tourist', { n: index + 1 })} · <span className="text-sky-light">{t(`booking.category.${category}`)}</span>
          </span>
        </legend>
        {onMe ? (
          <button
            type="button"
            onClick={onMe}
            className="flex min-h-[44px] items-center gap-2 rounded-field border border-white/25 px-4 font-label text-label-md hover:bg-white/10"
          >
            <UserCheck className="size-[18px] text-ice-blue" strokeWidth={1.75} aria-hidden />
            {meLabel ?? t('booking.me')}
          </button>
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
        <Field
          label={t('booking.lastName')}
          icon={<User strokeWidth={1.75} />}
          value={value.lastName}
          autoComplete="off"
          onChange={(e) => onChange({ lastName: e.target.value })}
          error={err(errors.lastName)}
        />
        <Field
          label={t('booking.firstName')}
          icon={<User strokeWidth={1.75} />}
          value={value.firstName}
          autoComplete="off"
          onChange={(e) => onChange({ firstName: e.target.value })}
          error={err(errors.firstName)}
        />
        <Field
          label={t('booking.birthDate')}
          icon={<CalendarDays strokeWidth={1.75} />}
          type="date"
          max={toDateOnly(new Date())}
          style={{ colorScheme: 'dark' }}
          value={value.birthDate}
          onChange={(e) => onChange({ birthDate: e.target.value })}
          error={err(errors.birthDate)}
        />
      </div>
      {passports ? (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
          <Field
            className="col-span-1"
            label={t('booking.passport')}
            icon={<IdCard strokeWidth={1.75} />}
            value={value.passportNumber}
            autoComplete="off"
            onChange={(e) => onChange({ passportNumber: e.target.value })}
            error={err(errors.passportNumber)}
          />
          <Field
            className="col-span-1"
            label={t('booking.passportExpiry')}
            icon={<CalendarDays strokeWidth={1.75} />}
            type="date"
            min={minExpiry}
            style={{ colorScheme: 'dark' }}
            value={value.passportExpiry}
            onChange={(e) => onChange({ passportExpiry: e.target.value })}
            error={err(errors.passportExpiry)}
          />
        </div>
      ) : null}
    </fieldset>
  );
}
