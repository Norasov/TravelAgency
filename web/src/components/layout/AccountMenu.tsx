import { LayoutDashboard, LogOut, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { endSession, homeFor, useMe } from '@/api/auth';
import { MenuItem, MenuSeparator, PopoverMenu } from './PopoverMenu';

/** Вместо «Войти» у вошедшего: имя и меню «Мой кабинет», «Профиль», «Выйти». */
export function AccountMenu() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useMe().data;
  // В ФИО сначала фамилия: на кнопке — имя.
  const firstName = user?.fullName.split(' ').filter(Boolean)[1] ?? user?.fullName ?? '';
  const profile = user?.roles.includes('Client') ? '/account/profile' : user?.roles.includes('Partner') ? '/partner/profile' : null;

  return (
    <PopoverMenu
      label={t('nav.account')}
      triggerLabel={t('nav.accountMenu', { name: user?.fullName ?? '' })}
      width="w-[280px]"
      trigger={
        <>
          <span aria-hidden className="grid size-8 place-items-center rounded-full bg-sky-accent font-title text-title-md text-on-sky-accent">{firstName.slice(0,1)}</span>
          <span className="max-w-[9rem] truncate font-label text-label-md">{firstName || t('nav.account')}</span>
        </>
      }
    >
      {(close) => (
        <>
          {user ? (
            <div className="px-3 pb-2 pt-2">
              <span className="block font-label text-label-md">{user.fullName}</span>
              <span className="block truncate font-body text-body-sm text-sky-light">{user.email}</span>
            </div>
          ) : null}
          {user ? (
            <MenuItem to={homeFor(user)} onSelect={close} icon={<LayoutDashboard strokeWidth={1.75} />}>
              {t('nav.account')}
            </MenuItem>
          ) : null}
          {profile ? (
            <MenuItem to={profile} onSelect={close} icon={<UserRound strokeWidth={1.75} />}>
              {t('nav.profile')}
            </MenuItem>
          ) : null}
          <MenuSeparator />
          <MenuItem
            onSelect={() => {
              close();
              // Сначала уходим со страницы кабинета, потом выходим: иначе кабинет успеет отправить на страницу входа.
              void navigate('/', { flushSync: true });
              endSession();
            }}
            icon={<LogOut strokeWidth={1.75} />}
          >
            {t('nav.logout')}
          </MenuItem>
        </>
      )}
    </PopoverMenu>
  );
}
