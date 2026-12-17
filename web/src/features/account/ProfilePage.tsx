import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Coins, KeyRound, Languages, LogOut, Mail, Save, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { endSession, useMe, type CurrentUser } from '@/api/auth';
import { api, postData } from '@/api/client';
import { queryClient } from '@/api/queryClient';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { FormNotice, ServerErrors } from '@/features/auth/parts';
import { CURRENCIES, usePrefs, type Currency } from '@/lib/prefs';

const card = 'flex flex-col gap-5 rounded-pill border border-dark-outline-variant bg-dark-surface-container-low p-6 xl:p-8';

/**
 * Профиль клиента Э-2.5 (ФФ-2.7) на текущем API: имя и email — для просмотра, язык писем и валюта —
 * PUT /auth/me/preferences, смена пароля — письмом со ссылкой. Правка ФИО и телефона и смена пароля
 * без письма появятся с Б-4.
 */
export function ProfilePage() {
  const { t } = useTranslation();
  const me = useMe();

  useEffect(() => {
    document.title = `${t('account.title')} — TravelAgency`;
  }, [t]);

  if (!me.data) {
    return <div className="h-96 animate-pulse rounded-pill bg-dark-surface-container-low" aria-busy />;
  }
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-headline text-headline-md uppercase">{t('account.title')}</h1>
      <div className="grid grid-cols-2 items-start gap-6">
        <PersonCard user={me.data} />
        <PreferencesCard key={me.data.id} user={me.data} />
        <PasswordCard email={me.data.email} />
        <LogoutCard />
      </div>
    </div>
  );
}

function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex text-sky-accent [&_svg]:size-5">{icon}</span>
      <div className="min-w-0">
        <dt className="font-label text-label-sm text-dark-on-surface-variant">{label}</dt>
        <dd className="break-words font-body text-body-lg">{value}</dd>
      </div>
    </div>
  );
}

function PersonCard({ user }: { user: CurrentUser }) {
  const { t } = useTranslation();
  return (
    <section className={card} aria-labelledby="profile-person">
      <h2 id="profile-person" className="font-title text-title-lg">
        {t('account.person')}
      </h2>
      <dl className="flex flex-col gap-4">
        <Row icon={<UserRound strokeWidth={1.75} />} label={t('account.fullName')} value={user.fullName} />
        <Row icon={<Mail strokeWidth={1.75} />} label={t('auth.email')} value={user.email} />
      </dl>
      <p className="font-body text-body-sm text-dark-on-surface-variant">{t('account.personHint')}</p>
    </section>
  );
}

function PreferencesCard({ user }: { user: CurrentUser }) {
  const { t } = useTranslation();
  const setCurrency = usePrefs((s) => s.setCurrency);
  const [language, setLanguage] = useState(user.preferredLanguage === 'en' ? 'en' : 'ru');
  const [currency, setServerCurrency] = useState(user.displayCurrency ?? '');

  const save = useMutation({
    mutationFn: async () => {
      await api.put('/auth/me/preferences', { preferredLanguage: language, displayCurrency: currency || null });
    },
    onSuccess: async () => {
      if (currency) setCurrency(currency as Currency);
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
  });

  return (
    <form
      className={card}
      aria-labelledby="profile-prefs"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <h2 id="profile-prefs" className="font-title text-title-lg">
        {t('account.prefs')}
      </h2>
      <Select
        label={t('account.letters')}
        icon={<Languages strokeWidth={1.75} />}
        value={language}
        onChange={(e) => {
          setLanguage(e.target.value);
          save.reset();
        }}
      >
        <option value="ru">Русский</option>
        <option value="en">English</option>
      </Select>
      <Select
        label={t('account.currency')}
        icon={<Coins strokeWidth={1.75} />}
        value={currency}
        onChange={(e) => {
          setServerCurrency(e.target.value);
          save.reset();
        }}
      >
        {/* «По языку» можно только оставить: выбранную валюту API назад не сбрасывает (пустое значение — «не менять»). */}
        {user.displayCurrency ? null : <option value="">{t('account.currencyAuto')}</option>}
        {CURRENCIES.map((c) => (
          <option key={c} value={c}>
            {c} · {t(`currency.${c}`)}
          </option>
        ))}
      </Select>
      <p className="font-body text-body-sm text-dark-on-surface-variant">{t('account.prefsHint')}</p>
      {save.isSuccess ? <FormNotice tone="success">{t('account.saved')}</FormNotice> : null}
      <ServerErrors error={save.error} />
      <Button type="submit" icon={<Save strokeWidth={2} />} disabled={save.isPending} className="self-start">
        {t('account.save')}
      </Button>
    </form>
  );
}

function PasswordCard({ email }: { email: string }) {
  const { t } = useTranslation();
  const send = useMutation({ mutationFn: () => postData('/auth/forgot-password', { email }) });
  return (
    <section className={card} aria-labelledby="profile-password">
      <h2 id="profile-password" className="font-title text-title-lg">
        {t('account.password')}
      </h2>
      <p className="font-body text-body-md text-dark-on-surface-variant">{t('account.passwordHint', { email })}</p>
      {send.isSuccess ? <FormNotice tone="success">{t('account.passwordSent', { email })}</FormNotice> : null}
      <ServerErrors error={send.error} />
      <Button variant="secondary" icon={<KeyRound strokeWidth={2} />} disabled={send.isPending || send.isSuccess} onClick={() => send.mutate()} className="self-start">
        {t('account.passwordSend')}
      </Button>
    </section>
  );
}

function LogoutCard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <section className={card} aria-labelledby="profile-logout">
      <h2 id="profile-logout" className="font-title text-title-lg">
        {t('account.logoutTitle')}
      </h2>
      <p className="font-body text-body-md text-dark-on-surface-variant">{t('account.logoutHint')}</p>
      <Button
        variant="secondary"
        icon={<LogOut strokeWidth={2} />}
        className="self-start"
        onClick={() => {
          // Сначала уходим со страницы кабинета, потом выходим: иначе кабинет успеет отправить на страницу входа.
          void navigate('/', { flushSync: true });
          endSession();
        }}
      >
        {t('nav.logout')}
      </Button>
    </section>
  );
}
