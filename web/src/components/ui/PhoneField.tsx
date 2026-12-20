import { useId, useMemo } from 'react';
import { Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import PhoneInput, { getCountries, getCountryCallingCode, type Country } from 'react-phone-number-input/input';
import { getExampleNumber, type E164Number } from 'libphonenumber-js';
import examples from 'libphonenumber-js/examples.mobile.json';
import { usePrefs } from '@/lib/prefs';
import { FieldError, fieldShellClass, inputClass } from './Field';
import { Select } from './Select';

/** Флаг страны из букв кода (TJ → 🇹🇯). */
const flag = (country: string) =>
  String.fromCodePoint(...[...country.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));

const PINNED: Country[] = ['TJ', 'RU', 'UZ', 'KG', 'KZ', 'US', 'DE', 'TR'];

interface PhoneFieldProps {
  label: string;
  value?: string;
  onChange: (value: string | undefined) => void;
  country: Country;
  onCountryChange: (country: Country) => void;
  error?: string;
  name?: string;
  onBlur?: () => void;
}

/**
 * Телефон любой страны (ТЗ 6.1, ФФ-1.6): выбор страны «+992» внутри поля, по умолчанию Таджикистан.
 * Логика номеров — libphonenumber-js, как PhoneNumbers в backend.
 */
export function PhoneField({ label, value, onChange, country, onCountryChange, error, name, onBlur }: PhoneFieldProps) {
  const placeholder = useMemo(() => {
    if (country === 'TJ') return '93 000 00 00';
    // Код уже виден в переключателе. Не добавляем местный префикс (например, 8 для РФ).
    const example = getExampleNumber(country, examples);
    return example?.formatInternational().slice(1 + example.countryCallingCode.length).trim() || examples[country];
  }, [country]);
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const id = useId();
  const errorId = `${id}-error`;

  const options = useMemo(() => {
    const names = new Intl.DisplayNames([language === 'tg' ? 'ru' : language], { type: 'region' });
    const all = getCountries().map((c) => ({ code: c, name: names.of(c) ?? c }));
    const pinned = PINNED.map((c) => all.find((o) => o.code === c)!).filter(Boolean);
    const rest = all.filter((o) => !PINNED.includes(o.code)).sort((a, b) => a.name.localeCompare(b.name, language));
    return [...pinned, ...rest];
  }, [language]);

  return (
    <div>
      <div className={fieldShellClass(Boolean(error), 'gap-2.5')}>
        <Phone className="size-5 shrink-0 text-ice-blue" strokeWidth={1.75} aria-hidden />
        <span className="flex min-w-0 flex-1 flex-col justify-center">
          <label htmlFor={id} className="mb-1 font-label text-label-sm leading-none text-sky-light">
            {label}
          </label>
          <span className="flex items-center gap-1.5">
            <Select
              compact
              shellClassName="h-6! gap-1! rounded-sm! border-0! bg-transparent! px-0!"
              label={t('customRoute.country')}
              className="shrink-0"
              popupMinWidth={260}
              displayValue={`+${getCountryCallingCode(country)} ${flag(country)}`}
              value={country}
              onChange={(e) => onCountryChange(e.target.value as Country)}
            >
              {options.map((o) => (
                <option key={o.code} value={o.code}>
                  {o.name} +{getCountryCallingCode(o.code)}
                </option>
              ))}
            </Select>
            <PhoneInput
              id={id}
              name={name}
              country={country}
              international={false}
              value={value as E164Number | undefined}
              onChange={(v) => onChange(v ?? undefined)}
              onBlur={onBlur}
              placeholder={placeholder}
              autoComplete="tel"
              inputMode="tel"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              className={inputClass}
            />
          </span>
        </span>
      </div>
      <FieldError id={errorId} message={error} />
    </div>
  );
}
