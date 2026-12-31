import { DateTime } from 'luxon';

export const ACTIVE = ['REQUESTED', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED'];
export const transitions = {
  REQUESTED: ['CONFIRMED', 'CANCELLED', 'REJECTED'],
  CONFIRMED: ['CHECKED_IN', 'CANCELLED'],
  CHECKED_IN: ['COMPLETED'],
  COMPLETED: [], CANCELLED: [], REJECTED: []
};
export const zone = process.env.HOSPITAL_TIMEZONE || 'Asia/Kolkata';
export function slotsForDate(schedules, doctorId, date, now = DateTime.now()) {
  const day = DateTime.fromISO(date, { zone });
  if (!day.isValid || day.toISODate() !== date) return [];
  const result = [];
  for (const schedule of schedules.filter(s => s.doctorId === doctorId && s.isActive && s.dayOfWeek === day.weekday % 7
    && (!s.effectiveFrom || date >= s.effectiveFrom) && (!s.effectiveTo || date <= s.effectiveTo))) {
    const start = DateTime.fromISO(`${date}T${schedule.startTime}`, { zone });
    const end = DateTime.fromISO(`${date}T${schedule.endTime}`, { zone });
    const duration = schedule.slotDurationMinutes;
    if (!start.isValid || !end.isValid || duration !== 30) continue;
    for (let time = start; time.plus({ minutes: duration }) <= end; time = time.plus({ minutes: duration })) {
      if (time > now) result.push({ startAt: time.toUTC().toISO(), endAt: time.plus({ minutes: duration }).toUTC().toISO(), label: time.toFormat('hh:mm a') });
    }
  }
  return [...new Map(result.map(s => [s.startAt, s])).values()].sort((a,b) => a.startAt.localeCompare(b.startAt));
}
export function slotKey(doctorId, startAt) { return `${doctorId}:${startAt}`; }
