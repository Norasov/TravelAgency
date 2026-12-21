import { useNavigate } from 'react-router';
import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Languages, KeyRound, Mail, Save, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Dialog, PageHead, type DialogHandle } from '../staff/ui';
import { endSession, useMe, type CurrentUser } from '@/api/auth';
import { api, postData } from '@/api/client';
import { queryClient } from '@/api/queryClient';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { FormNotice, PasswordField, ServerErrors, PASSWORD_RULES } from '@/features/auth/parts';

const card = 'flex flex-col gap-5 rounded-pill border border-dark-outline-variant bg-dark-surface-container-low p-6 xl:p-8';

/** Профиль клиента Э-2.5 (ФФ-2.7). */
export function ProfilePage() {
  const { t } = useTranslation();
  const me = useMe();
  const navigate = useNavigate();

  useEffect(() => {
    document.title = `${t('account.title')} — TravelAgency`;
  }, [t]);

  if (!me.data) {
    return <div className="h-96 animate-pulse rounded-pill bg-dark-surface-container-low" aria-busy />;
  }
  return (
    <div className="flex flex-col gap-6">
      <div className="sr-only"><PageHead title={t('account.title')} /></div>
      <ProfileDetailsCard key={me.data.id} user={me.data} />
      <section className="profile-settings">
        <h2>{t('account.prefs')}</h2>
        <div><span>{t('auth.password')}</span><PasswordAction /></div>
        <div><span>{t('account.title')}</span><Button variant="secondary" onClick={() => {
          void navigate('/', { flushSync: true });
          endSession();
        }}>{t('nav.logout')}</Button></div>
      </section>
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

function ProfileDetailsCard({ user }: { user: CurrentUser }) {
  const { t } = useTranslation();
  const [editing,setEditing] = useState(false);
  const [firstName, setFirstName] = useState(user.firstName ?? '');
  const [lastName, setLastName] = useState(user.lastName ?? '');
  const [middleName, setMiddleName] = useState(user.middleName ?? '');
  const [phone, setPhone] = useState(user.phone ?? '');
  const [language, setLanguage] = useState(user.preferredLanguage === 'en' || user.preferredLanguage === 'tg' ? user.preferredLanguage : 'ru');

  const save = useMutation({
    mutationFn: async () => {
      await api.put('/auth/me', {
        firstName: firstName.trim(), lastName: lastName.trim(), middleName: middleName.trim() || null,
        phone: phone.trim(), preferredLanguage: language, displayCurrency: 'TJS',
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
  });

  if (!editing) return (
    <section className="identity-panel lake-switch rounded-pill bg-dark-surface-container-low p-8">
      <div className="mb-8 flex items-center gap-5">
        <span className="grid size-16 place-items-center rounded-full bg-teal-deep font-title text-title-lg">{user.fullName.split(' ').slice(0,2).map(x=>x[0]).join('')}</span>
        <h2 className="mr-auto font-title text-headline-md">{user.fullName}</h2>
        <Button variant="secondary" onClick={()=>setEditing(true)}>{t('lake.edit')}</Button>
      </div>
      <h2 className="font-title text-title-lg">{t('account.person')}</h2>
      <dl className="grid grid-cols-3 gap-6">
        <Row icon={<UserRound/>} label={t('account.phone')} value={user.phone || '—'} />
        <Row icon={<Mail/>} label={t('auth.email')} value={user.email} />
        <Row icon={<Languages/>} label={t('account.letters')} value={t(`language.${language}`)} />
      </dl>
    </section>
  );
  return (
    <form
      className="grid grid-cols-2 items-start gap-6"
      aria-labelledby="profile-person"
      onSubmit={(e) => {
        e.preventDefault();
        if (!firstName.trim() || !lastName.trim() || !phone.trim()) return;
        save.mutate();
      }}
    >
      <section className={card}>
        <h2 id="profile-person" className="font-title text-title-lg">{t('account.person')}</h2>
        <p className="font-body text-body-md">{user.fullName}</p>
        <Field label={t('account.lastName')} autoComplete="family-name" required maxLength={100} icon={<UserRound />} value={lastName} onChange={(e) => setLastName(e.target.value)} />
        <Field label={t('account.firstName')} autoComplete="given-name" required maxLength={100} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
        <Field label={t('account.middleName')} autoComplete="additional-name" maxLength={100} value={middleName} onChange={(e) => setMiddleName(e.target.value)} />
        <Field label={t('account.phone')} type="tel" autoComplete="tel" required maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} />
        <dl><Row icon={<Mail strokeWidth={1.75} />} label={t('auth.email')} value={user.email} /></dl>
      </section>
      <section className={card}>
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
          <option value="tg">Тоҷикӣ</option>
          <option value="en">English</option>
        </Select>
        <p className="font-body text-body-sm text-dark-on-surface-variant">{t('account.prefsHint')}</p>
      </section>
      <div className="col-span-2 flex flex-col gap-3">
        {save.isSuccess ? <FormNotice tone="success">{t('account.saved')}</FormNotice> : null}
        <ServerErrors error={save.error} />
        <Button type="submit" icon={<Save strokeWidth={2} />} disabled={save.isPending} className="self-start">
          {t('account.save')}
        </Button>
        <Button type="button" className="self-start" variant="secondary" disabled={save.isPending} onClick={()=>{
          setFirstName(user.firstName ?? '');
          setLastName(user.lastName ?? '');
          setMiddleName(user.middleName ?? '');
          setPhone(user.phone ?? '');
          setLanguage(user.preferredLanguage || 'ru');
          setEditing(false);
          save.reset();
        }}>{t('lake.back')}</Button>
      </div>
    </form>
  );
}

export function PasswordAction() {
  const { t } = useTranslation();
  const dialog = useRef<DialogHandle>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="secondary" icon={<KeyRound />} aria-haspopup="dialog"
        onClick={() => { setOpen(true); dialog.current?.open(); }}>
        {t('account.passwordSend')}
      </Button>
      <Dialog ref={dialog} title={t('account.passwordSend')} onClose={() => setOpen(false)}>
        {open && <PasswordForm />}
      </Dialog>
    </>
  );
}

function PasswordForm() {
  const { t } = useTranslation();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const change = useMutation({
    mutationFn: () => postData('/auth/change-password', { currentPassword, newPassword }),
    onSuccess: () => { setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); },
  });
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (newPassword === confirmPassword && PASSWORD_RULES.every((r) => r.test(newPassword))) change.mutate(); }}>
      <PasswordField label={t('account.currentPassword')} autoComplete="current-password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
      <PasswordField label={t('account.newPassword')} autoComplete="new-password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} hints={newPassword} />
      <PasswordField label={t('account.confirmPassword')} autoComplete="new-password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} error={confirmPassword && confirmPassword !== newPassword ? t('account.passwordMismatch') : undefined} />
      {change.isSuccess ? <FormNotice tone="success">{t('account.passwordChanged')}</FormNotice> : null}
      <ServerErrors error={change.error} />
      <Button type="submit" variant="secondary" disabled={change.isPending || !currentPassword || !PASSWORD_RULES.every((r) => r.test(newPassword)) || newPassword !== confirmPassword} className="self-start">
        {t('account.passwordSend')}
      </Button>
    </form>
  );
}
