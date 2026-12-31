import { describe, expect, it } from 'vitest';
import { DateTime } from 'luxon';
import { buildOverview } from '../src/overview.js';
import { zone } from '../src/appointments.js';

describe('hospital overview', () => {
  it('summarizes actual appointment and payment records by hospital date', () => {
    const now = DateTime.fromISO('2026-12-15T10:00', { zone });
    const overview = buildOverview({
      patients: [{ _id: 'p1' }],
      doctors: [{ _id: 'd1', publiclyListed: true }, { _id: 'd2', publiclyListed: true }],
      departments: [{ _id: 'dept', name: 'Medicine', isActive: true }],
      schedules: [{ doctorId: 'd1', isActive: true }], paymentSettings: [{ doctorId: 'd1', feePaise: 50000 }],
      enquiries: [], audit: [],
      appointments: [
        { _id: 'a1', doctorId: 'd1', startAt: now.plus({ hours: 1 }).toUTC().toISO(), status: 'CONFIRMED', paymentStatus: 'RECEIVED', paymentMethod: 'CASH', paymentAmountPaise: 50000 },
        { _id: 'a2', doctorId: 'd1', startAt: now.minus({ days: 1 }).toUTC().toISO(), status: 'CANCELLED', paymentStatus: 'PENDING' }
      ]
    }, now);
    expect(overview.totals.todayAppointments).toBe(1);
    expect(overview.totals.monthAppointments).toBe(2);
    expect(overview.totals.cashReceivedPaise).toBe(50000);
    expect(overview.attention.doctorsWithoutFee).toBe(1);
    expect(overview.attention.doctorsWithoutSchedule).toBe(1);
    expect(overview.attention.pendingPayments).toBe(0);
    expect(overview.upcoming.map(a => a._id)).toEqual(['a1']);
  });
});
