import { parseDateOnly, toDateOnly } from './format';

const compact = (date: string) => date.replace(/-/g, '');
const escape = (text: string) => text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

/** Событие календаря на все дни поездки (RFC 5545): конец — следующий день после возвращения, как требует формат. */
export interface Trip {
  id: string;
  number: string;
  title: string;
  place: string;
  start: string;
  end: string;
}

export function bookingIcs(b: Trip): string {
  const end = parseDateOnly(b.end);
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
    `DTSTART;VALUE=DATE:${compact(b.start)}`,
    `DTEND;VALUE=DATE:${compact(toDateOnly(end))}`,
    `SUMMARY:${escape(b.title)}`,
    `DESCRIPTION:${escape(`${b.number} · ${b.place}`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

/** «Добавить в календарь» (ФФ-2.5): файл .ics скачивается и открывается календарём устройства. */
export function downloadIcs(b: Trip) {
  const url = URL.createObjectURL(new Blob([bookingIcs(b)], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${b.number}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
