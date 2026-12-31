import { DateTime } from 'luxon';
import { zone } from './appointments.js';

export function buildOverview({ appointments, patients, doctors, departments, schedules, paymentSettings, enquiries, audit }, clock = DateTime.now()) {
  const now = clock.setZone(zone);
  const today = now.toISODate();
  const monthStart = now.startOf('month');
  const inMonth = value => {
    const date = DateTime.fromISO(value || '', { zone });
    return date.isValid && date >= monthStart && date <= now.endOf('month');
  };
  const activeDoctors = doctors.filter(d => d.publiclyListed);
  const scheduled = new Set(schedules.filter(s => s.isActive && (!s.effectiveTo || s.effectiveTo >= today)).map(s => s.doctorId));
  const priced = new Set(paymentSettings.filter(p => p.feePaise > 0).map(p => p.doctorId));
  const monthAppointments = appointments.filter(a => inMonth(a.startAt));
  const received = monthAppointments.filter(a => a.paymentStatus === 'RECEIVED');
  const sum = rows => rows.reduce((total, a) => total + (a.paymentAmountPaise || 0), 0);
  const byDay = Array.from({ length: 7 }, (_, i) => {
    const date = now.startOf('day').minus({ days: 6 - i }).toISODate();
    return { date, count: appointments.filter(a => DateTime.fromISO(a.startAt).setZone(zone).toISODate() === date).length };
  });
  const statusCounts = Object.fromEntries(['REQUESTED','CONFIRMED','CHECKED_IN','COMPLETED','CANCELLED','REJECTED']
    .map(status => [status, monthAppointments.filter(a => a.status === status).length]));
  const upcoming = appointments.filter(a => ['REQUESTED','CONFIRMED','CHECKED_IN'].includes(a.status)
    && DateTime.fromISO(a.startAt) >= now).sort((a,b) => a.startAt.localeCompare(b.startAt)).slice(0, 6)
    .map(({ _id, reference, doctorId, startAt, status }) => ({ _id, reference, doctorId, startAt, status }));
  return {
    timezone: zone, today, month: now.toFormat('yyyy-MM'),
    totals: {
      patients: patients.length, doctors: activeDoctors.length, departments: departments.filter(d => d.isActive).length,
      todayAppointments: appointments.filter(a => DateTime.fromISO(a.startAt).setZone(zone).toISODate() === today).length,
      monthAppointments: monthAppointments.length, pendingRequests: appointments.filter(a => a.status === 'REQUESTED').length,
      enquiries: enquiries.length, receivedThisMonthPaise: sum(received),
      cashReceivedPaise: sum(received.filter(a => a.paymentMethod === 'CASH')),
      onlineReceivedPaise: sum(received.filter(a => a.paymentMethod === 'ONLINE'))
    },
    attention: {
      doctorsWithoutSchedule: activeDoctors.filter(d => !scheduled.has(d._id)).length,
      doctorsWithoutFee: activeDoctors.filter(d => !priced.has(d._id)).length,
      pendingPayments: appointments.filter(a => !['CANCELLED','REJECTED'].includes(a.status)
        && ['PENDING','REPORTED'].includes(a.paymentStatus)).length
    },
    byDay, statusCounts, upcoming,
    departments: departments.filter(d => d.isActive).map(d => ({ name: d.name, doctorCount: activeDoctors.filter(x => x.departmentId === d._id).length })),
    activity: [...audit].sort((a,b) => String(b.occurredAt).localeCompare(String(a.occurredAt))).slice(0, 6)
      .map(({ action, resourceType, occurredAt }) => ({ action, resourceType, occurredAt }))
  };
}
