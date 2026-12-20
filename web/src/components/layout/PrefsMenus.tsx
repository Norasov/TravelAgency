import { Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LANGUAGES, usePrefs } from '@/lib/prefs';
import { MenuHeading, MenuRadio, PopoverMenu } from './PopoverMenu';

/** Кнопка языка: глобус и название (ТЗ 6.1, 11.3), до 1280 px — код. Названия языков пишутся на самих языках. */
export function LanguageMenu() {
  const { t } = useTranslation();
  const { language, setLanguage } = usePrefs();
  return (
    <PopoverMenu
      label={t('language.label')}
      triggerLabel={`${t('language.label')}: ${t(`language.${language}`)}`}
      trigger={
        <>
          <Globe className="size-[18px] text-ice-blue" strokeWidth={1.75} aria-hidden />
          {/* До 1280 px — код языка (RU), шире — полное название. */}
          <span className="font-label text-label-md xl:hidden">{language === 'tg' ? 'TJ' : language.toUpperCase()}</span>
          <span className="hidden font-label text-label-md xl:inline">{t(`language.${language}`)}</span>
        </>
      }
    >
      {(close) => (
        <>
          <MenuHeading>{t('language.label')}</MenuHeading>
          {LANGUAGES.map((lang) => (
            <MenuRadio
              key={lang}
              lang={lang}
              checked={lang === language}
              onSelect={() => {
                setLanguage(lang);
                close();
              }}
            >
              <span className="flex-1">{t(`language.${lang}`)}</span>
            </MenuRadio>
          ))}
        </>
      )}
    </PopoverMenu>
  );
}
