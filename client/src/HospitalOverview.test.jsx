import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { HospitalOverview } from './HospitalOverview';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('renders live overview totals and opens the relevant workspace', async () => {
  const data = {
    today: '2026-12-30', timezone: 'Asia/Kolkata',
    totals: { patients: 12, doctors: 3, departments: 2, todayAppointments: 4, pendingRequests: 1,
      receivedThisMonthPaise: 10000, cashReceivedPaise: 10000, onlineReceivedPaise: 0, enquiries: 0 },
    attention: { doctorsWithoutSchedule: 1, doctorsWithoutFee: 0, pendingPayments: 0 },
    byDay: [{ date: '2026-12-30', count: 4 }], statusCounts: { REQUESTED: 1, CONFIRMED: 3 },
    upcoming: [], departments: [], activity: []
  };
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ success: true, data }) })));
  const openPatients = vi.fn();
  const openSection = vi.fn();
  render(<HospitalOverview openPatients={openPatients} openSection={openSection} openAppointments={vi.fn()}/>);
  await screen.findByRole('heading', { name: 'Hospital overview' });
  fireEvent.click(await screen.findByRole('button', { name: /Patients 12/ }));
  expect(openPatients).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: /Doctors without active schedules/ }));
  expect(openSection).toHaveBeenCalledWith('Schedules');
  expect(screen.getByText('No upcoming appointments.')).toBeTruthy();
});
