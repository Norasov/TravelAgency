import * as Dropdown from '@radix-ui/react-dropdown-menu';
import { Check, Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCIES, LANGUAGES, usePrefs, type Currency, type Language } from '@/lib/prefs';
import { cn } from '@/lib/cn';

const triggerClass = cn(
  'inline-flex items-center justify-center gap-2 min-h-[44px] px-3 py-2 rounded-field whitespace-nowrap xl:px-4',
  'border border-white/20 bg-white/10 text-on-lapis hover:bg-white/15',
  'transition-colors duration-state-change ease-state-change data-[state=open]:bg-white/15',
);

const contentClass = cn(
  'z-50 min-w-[220px] rounded-field border border-white/20 bg-dark-surface-container-high p-1.5 text-on-lapis shadow-lg',
  'origin-[var(--radix-dropdown-menu-content-transform-origin)]',
  'data-[state=open]:animate-[menu-in_240ms_cubic-bezier(0.2,0,0,1)] data-[state=closed]:animate-[menu-out_160ms_cubic-bezier(0.3,0,1,1)]',
);

const itemClass = cn(
  'flex min-h-[44px] cursor-pointer select-none items-center gap-3 rounded-sm px-3 outline-none',
  'font-label text-label-md transition-colors duration-state-change',
  'data-[highlighted]:bg-white/10 focus-visible:outline-2 focus-visible:outline-sky-accent',
);

/** Кнопка языка: глобус и название (ТЗ 6.1, 11.3), до 1280 px — код. Названия языков пишутся на самих языках. */
export function LanguageMenu() {
  const { t } = useTranslation();
  const { language, setLanguage } = usePrefs();
  return (
    <Dropdown.Root modal={false}>
      <Dropdown.Trigger className={triggerClass} aria-label={`${t('language.label')}: ${t(`language.${language}`)}`}>
        <Globe className="size-[18px] text-ice-blue" strokeWidth={1.75} aria-hidden />
        {/* До 1280 px — код языка (RU), шире — полное название. */}
        <span className="font-label text-label-md xl:hidden">{language.toUpperCase()}</span>
        <span className="hidden font-label text-label-md xl:inline">{t(`language.${language}`)}</span>
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content className={contentClass} sideOffset={8} align="end">
          <Dropdown.Label className="px-3 pb-1 pt-2 font-label text-label-sm text-sky-light">{t('language.label')}</Dropdown.Label>
          <Dropdown.RadioGroup value={language} onValueChange={(v) => setLanguage(v as Language)}>
            {LANGUAGES.map((lang) => (
              <Dropdown.RadioItem key={lang} value={lang} className={itemClass} lang={lang}>
                <span className="flex-1">{t(`language.${lang}`)}</span>
                <Dropdown.ItemIndicator>
                  <Check className="size-[18px] text-sky-accent" strokeWidth={2} aria-hidden />
                </Dropdown.ItemIndicator>
              </Dropdown.RadioItem>
            ))}
          </Dropdown.RadioGroup>
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}

/** Кнопка валюты показа: код слева, название на языке сайта, галочка у выбранной, внизу пояснение (ТЗ 6.1). */
export function CurrencyMenu() {
  const { t } = useTranslation();
  const { currency, setCurrency } = usePrefs();
  return (
    <Dropdown.Root modal={false}>
      <Dropdown.Trigger className={triggerClass} aria-label={`${t('currency.label')}: ${t(`currency.${currency}`)}`}>
        <span className="font-label text-label-md">{t(`currency.short.${currency}`)}</span>
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content className={cn(contentClass, 'w-[300px]')} sideOffset={8} align="end">
          <Dropdown.Label className="px-3 pb-1 pt-2 font-label text-label-sm text-sky-light">{t('currency.label')}</Dropdown.Label>
          <Dropdown.RadioGroup value={currency} onValueChange={(v) => setCurrency(v as Currency)}>
            {CURRENCIES.map((code) => (
              <Dropdown.RadioItem key={code} value={code} className={itemClass}>
                <span className="w-10 font-label text-label-md tabular-nums text-ice-blue">{code}</span>
                <span className="flex-1">{t(`currency.${code}`)}</span>
                <Dropdown.ItemIndicator>
                  <Check className="size-[18px] text-sky-accent" strokeWidth={2} aria-hidden />
                </Dropdown.ItemIndicator>
              </Dropdown.RadioItem>
            ))}
          </Dropdown.RadioGroup>
          <Dropdown.Separator className="my-1.5 h-px bg-white/15" />
          <p className="px-3 pb-2 pt-1 font-body text-body-sm text-sky-light">{t('currency.note')}</p>
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}
