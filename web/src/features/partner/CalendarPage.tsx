import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Lock, LockOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { blockDates, refreshPartner, useMyStays, useStayCalendar, type RoomCalendar } from '@/api/partner';
import { ErrorState } from '@/components/ErrorState';
import { toast } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { TableScroll } from '@/components/ui/TableScroll';
import { cn } from '@/lib/cn';
import { formatDay, parseDateOnly, toDateOnly } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { PageHead, Panel, SaveError, useUrlState } from '../staff/ui';

/** Сколько ночей видно за раз: три недели помещаются на экране 1280 px без прокрутки. */
const DAYS = 14;

const addDays = (date: string, n: number) => {
  const d = parseDateOnly(date);
  d.setDate(d.getDate() + n);
  return toDateOnly(d);
};

type Day = NonNullable<RoomCalendar['days']>[number];
type Look = 'free' | 'part' | 'full' | 'blocked';
const lookOf = (d: Day, quantity: number): Look => ((d.blocked ?? 0) > 0 ? 'blocked' : (d.booked ?? 0) === 0 ? 'free' : (d.booked ?? 0) >= quantity ? 'full' : 'part');

/** Цвет и подпись вместе (ТЗ 6.2): закрытые ночи ещё и заштрихованы, чтобы не зависеть от цвета. */
const LOOK: Record<Look, string> = {
  free: 'bg-[#0a4147] text-[#74f5cc]',
  part: 'bg-[#153b60] text-[#a9d5ff]',
  full: 'bg-[#563604] text-[#ffd288]',
  blocked: 'bg-[repeating-linear-gradient(135deg,#1B3452_0_5px,#7A91A8_5px_6px)] text-dark-on-surface',
};

interface Selection {
  roomId: string;
  a: string;
  b?: string;
}

/**
 * Календарь комнат Э-4.4 (ФФ-4.3): по каждой комнате на три недели — свободно, занято, закрыто цветом и числом.
 * Нажатие на две ночи одной комнаты выбирает период; дальше «Закрыть даты» или «Открыть». Ночи, где закрыть
 * нельзя из-за броней, перечислены до отправки; сервер проверяет то же самое и отвечает 409.
 */
export function CalendarPage() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const { id = '' } = useParams();
  const { get, set } = useUrlState();
  const today = toDateOnly(new Date());
  const asked = get('from');
  const from = asked && asked > today ? asked : today;
  const to = addDays(from, DAYS - 1);
  const calendar = useStayCalendar(id, from, to);
  const stays = useMyStays();
  const name = stays.data?.find((s) => s.id === id)?.name;
  const [selection, setSelection] = useState<Selection | null>(null);

  useEffect(() => {
    document.title = `${t('partner.calendar.title')}${name ? ` · ${name}` : ''} — TravelAgency`;
  }, [t, name]);

  const dates = Array.from({ length: DAYS }, (_, i) => addDays(from, i));
  const weekday = new Intl.DateTimeFormat(language === 'tg' ? 'ru' : language, { weekday: 'short' });
  const monthName = new Intl.DateTimeFormat(language === 'tg' ? 'ru' : language, { month: 'short' });
  const day = (v: string) => formatDay(parseDateOnly(v), language, false);
  const [start, end] = selection ? [selection.a, selection.b ?? selection.a].sort() : [];
  const inRange = (roomId: string, date: string) => selection?.roomId === roomId && date >= start! && date <= end!;

  const pick = (roomId: string, date: string) =>
    setSelection((s) => (!s || s.roomId !== roomId || s.b ? { roomId, a: date } : { ...s, b: date }));
  const move = (n: number) => {
    setSelection(null);
    set({ from: n === 0 ? undefined : addDays(from, n) });
  };

  return (
    <div className="flex flex-col gap-6">
      <Link to={`/partner/stays/${id}`} className="self-start font-label text-label-md text-dark-on-surface-variant hover:text-sky-accent">
        ← {name ?? t('layout.partnerStays')}
      </Link>
      <PageHead
        title={t('partner.calendar.title')}
        lead={t('partner.calendar.lead', { from: day(from), to: day(to) })}
        actions={
          <span className="flex items-center gap-2">
            <Button variant="secondary" icon={<ChevronLeft />} onClick={() => move(-DAYS)} disabled={from <= today} aria-label={t('partner.calendar.earlier')}>
              {t('partner.calendar.earlier')}
            </Button>
            <Button variant="secondary" onClick={() => move(0)} disabled={from === today}>
              {t('partner.calendar.today')}
            </Button>
            <Button variant="secondary" onClick={() => move(DAYS)} aria-label={t('partner.calendar.later')}>
              {t('partner.calendar.later')}
              <ChevronRight className="size-5" aria-hidden />
            </Button>
          </span>
        }
      />
      <Legend />
      {calendar.isError ? (
        <ErrorState error={calendar.error} onRetry={() => void calendar.refetch()} />
      ) : (
        <TableScroll label={t('partner.calendar.title')}>
          <table className={cn('availability w-full min-w-[760px] table-fixed border-collapse bg-dark-surface-container-low font-body text-body-sm', calendar.isPlaceholderData && 'opacity-60')}>
            <colgroup>
              <col className="w-40" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col" className="border-b border-dark-outline-variant px-3 py-2 text-left font-label text-label-md font-normal text-dark-on-surface-variant">
                  {t('partner.stays.roomName')}
                </th>
                {dates.map((d, i) => {
                  const date = parseDateOnly(d);
                  const weekend = date.getDay() === 0 || date.getDay() === 6;
                  return (
                    <th key={d} scope="col" className={cn('border-b border-dark-outline-variant px-0 py-2 text-center font-normal', weekend ? 'text-sky-light' : 'text-dark-on-surface-variant')}>
                      {i === 0 || date.getDate() === 1 ? <span className="block text-[11px] leading-tight">{monthName.format(date)}</span> : <span className="block text-[11px] leading-tight">&nbsp;</span>}
                      <span className="block font-label text-label-md text-dark-on-surface tabular-nums">{date.getDate()}</span>
                      <span className="block text-[11px] leading-tight">{weekday.format(date)}</span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {calendar.data
                ? calendar.data.map((room) => (
                    <tr key={room.roomId}>
                      <th scope="row" className="border-b border-dark-outline-variant px-3 py-2 text-left font-normal">
                        <span className="block truncate font-label text-label-lg" title={room.roomName ?? ''}>
                          {room.roomName}
                        </span>
                        <span className="text-dark-on-surface-variant">{t('partner.calendar.ofType', { count: room.quantity })}</span>
                      </th>
                      {(room.days ?? []).map((d) => {
                        const look = lookOf(d, room.quantity ?? 0);
                        const selected = inRange(room.roomId!, d.date!);
                        return (
                          <td key={d.date} className="border-b border-dark-outline-variant p-0.5">
                            <button
                              type="button"
                              onClick={() => pick(room.roomId!, d.date!)}
                              data-night={look}
                              aria-pressed={selected}
                              aria-label={t('partner.calendar.cell', { date: day(d.date!), room: room.roomName, free: d.free, total: room.quantity, booked: d.booked, blocked: d.blocked })}
                              className={cn(
                                'flex h-11 w-full items-center justify-center rounded-[6px] font-label text-label-md tabular-nums transition-shadow',
                                LOOK[look],
                                selected && 'ring-2 ring-ice-blue ring-offset-2 ring-offset-dark-surface-container-low',
                              )}
                            >
                              {d.free}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))
                : Array.from({ length: 2 }, (_, i) => (
                    <tr key={i}>
                      <td colSpan={DAYS + 1} className="p-2">
                        <div className="h-11 animate-pulse rounded-field bg-dark-surface-container" />
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </TableScroll>
      )}
      {calendar.data && calendar.data.length === 0 ? <p className="font-body text-body-md text-dark-on-surface-variant">{t('partner.calendar.noRooms')}</p> : null}
      {selection && calendar.data ? (
        <SelectionPanel
          key={`${selection.roomId}-${start}-${end}`}
          room={calendar.data.find((r) => r.roomId === selection.roomId)!}
          start={start!}
          end={end!}
          single={!selection.b}
          onDone={() => setSelection(null)}
        />
      ) : (
        <p className="font-body text-body-md text-dark-on-surface-variant">{t('partner.calendar.howTo')}</p>
      )}
    </div>
  );
}

function Legend() {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-wrap gap-x-6 gap-y-2 font-body text-body-md" aria-label={t('partner.calendar.legend')}>
      {(['free', 'part', 'full', 'blocked'] as const).map((look) => (
        <li key={look} className="flex items-center gap-2">
          <span className={cn('size-5 rounded-[4px] border border-dark-outline-variant', LOOK[look])} aria-hidden />
          {t(`partner.calendar.look.${look}`)}
        </li>
      ))}
      <li className="text-dark-on-surface-variant">{t('partner.calendar.number')}</li>
    </ul>
  );
}

function SelectionPanel({ room, start, end, single, onDone }: { room: RoomCalendar; start: string; end: string; single: boolean; onDone: () => void }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const quantity = room.quantity ?? 0;
  const days = (room.days ?? []).filter((d) => d.date! >= start && d.date! <= end);
  const maxBooked = Math.max(0, ...days.map((d) => d.booked ?? 0));
  const [count, setCount] = useState(String(Math.max(1, quantity - maxBooked)));
  const n = Number(count);
  const validCount = Number.isInteger(n) && n >= 1 && n <= quantity;
  // Ночи, где брони не оставляют места закрыть столько комнат: их показываем до отправки.
  const blockers = validCount ? days.filter((d) => (d.booked ?? 0) + n > quantity) : [];
  const anyBlocked = days.some((d) => (d.blocked ?? 0) > 0);
  const day = (v: string) => formatDay(parseDateOnly(v), language, false);
  const send = useMutation({
    mutationFn: (blockedCount: number) => blockDates(room.roomId!, { from: start, to: end, blockedCount }),
    onSuccess: async (r) => {
      toast(r.message);
      await refreshPartner();
      onDone();
    },
  });

  return (
    <Panel title={`${room.roomName} · ${start === end ? day(start) : `${day(start)} — ${day(end)}`}`}>
      <p className="font-body text-body-md text-dark-on-surface-variant">
        {t('partner.calendar.nights', { count: days.length })}
        {single ? ` · ${t('partner.calendar.pickEnd')}` : ''}
      </p>
      <div className="grid grid-cols-[minmax(0,16rem)_minmax(0,1fr)] items-start gap-6">
        <Field
          label={t('partner.calendar.count', { total: quantity })}
          type="number"
          min={1}
          max={quantity}
          value={count}
          onChange={(e) => setCount(e.target.value)}
          error={count && !validCount ? t('partner.calendar.countError', { total: quantity }) : undefined}
        />
        {blockers.length ? (
          <div className="rounded-field border border-white/40 p-4 font-body text-body-md" role="alert" data-testid="calendar-blockers">
            <p className="font-label text-label-lg">{t('partner.calendar.blockers')}</p>
            <ul className="mt-2 flex flex-col gap-1">
              {blockers.map((d) => (
                <li key={d.date}>{t('partner.calendar.blocker', { date: day(d.date!), booked: d.booked, total: quantity })}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="font-body text-body-md">{t('partner.calendar.closeHint')}</p>
        )}
      </div>
      <SaveError error={send.error} />
      <span className="flex flex-wrap justify-end gap-3">
        <Button variant="secondary" onClick={onDone}>
          {t('partner.calendar.clear')}
        </Button>
        <Button variant="secondary" icon={<LockOpen />} disabled={!anyBlocked || send.isPending} onClick={() => send.mutate(0)}>
          {t('partner.calendar.open')}
        </Button>
        <Button icon={<Lock />} disabled={!validCount || blockers.length > 0 || send.isPending} onClick={() => send.mutate(n)}>
          {t('partner.calendar.close')}
        </Button>
      </span>
    </Panel>
  );
}
