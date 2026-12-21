import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useMe } from '@/api/auth';
import { useMyBookings, tabOf } from '@/api/bookings';
import { toDateOnly } from '@/lib/format';
import { useSaved } from '@/lib/saved';
import { BookingCard } from './MyBookingsPage';
import { SavedPage } from './SavedPage';
import { ErrorState } from '@/components/ErrorState';

export function OverviewPage() {
  const { t } = useTranslation();
  const me = useMe().data;
  const bookings = useMyBookings();
  const saved = useSaved();
  const today = toDateOnly(new Date());
  const trips = (bookings.data ?? []).filter((b) => tabOf(b, today) === 'active').sort((a, b) => a.start.localeCompare(b.start));
  return (
    <div className="customer-home grid gap-6">
      <header className="overview-head">
        <h1>{t('lake.greeting', { name: me?.fullName.split(' ')[1] ?? me?.fullName })}</h1>
        <div className="flex gap-6 text-ice-blue">
          <Link to="/account/bookings">
            {t('layout.bookings')} · {trips.length}
          </Link>
          <Link to="/favorites">
            {t('lake.saved')} · {saved.tours.length + saved.stays.length}
          </Link>
        </div>
      </header>
      {bookings.isError ? (
        <ErrorState error={bookings.error} onRetry={() => void bookings.refetch()} />
      ) : bookings.isPending ? (
        <div aria-busy className="h-44 animate-pulse bg-dark-surface-container" />
      ) : (
        <div className="lake-bookings-banner">
          {trips[0] ? (
            <>
              <h2>{t('lake.upcoming')}</h2>
              <BookingCard booking={trips[0]} />
            </>
          ) : (
            <Link to="/tours">{t('search.submit')}</Link>
          )}
        </div>
      )}
      <SavedPage preview />
    </div>
  );
}
