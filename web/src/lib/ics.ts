import type { Booking } from '@/api/bookings';
import { parseDateOnly, toDateOnly } from './format';

const compact = (date: string) => date.replace(/-/g, '');
const escape = (text: string) => text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

/** Событие календаря на все дни поездки (RFC 5545): конец — следующий день после возвращения, как требует формат. */
export function bookingIcs(b: Booking): string {
  const end = parseDateOnly(b.endDate!);
  end.setDate(end.getDate() + 1);
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TravelAgency//Booking//RU',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${b.id}@travelagency.tj`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(b.startDate!)}`,
    `DTEND;VALUE=DATE:${compact(toDateOnly(end))}`,
    `SUMMARY:${escape(b.tourTitle ?? '')}`,
    `DESCRIPTION:${escape(`${b.number} · ${b.destinationName ?? ''}`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

/** «Добавить в календарь» (ФФ-2.5): файл .ics скачивается и открывается календарём устройства. */
export function downloadIcs(b: Booking) {
  const url = URL.createObjectURL(new Blob([bookingIcs(b)], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${b.number}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
