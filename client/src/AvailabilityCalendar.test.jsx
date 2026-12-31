import React, { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AvailabilityCalendar } from './AvailabilityCalendar';

function CalendarExample() {
  const [date, setDate] = useState('2099-01-01');
  const [slot, setSlot] = useState('');
  return <AvailabilityCalendar doctorId="doctor-1" date={date} setDate={setDate} slot={slot} setSlot={setSlot}/>;
}
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it('offers the next available date and keeps the calendar visible during refresh', async () => {
  const data = { timezone: 'Asia/Kolkata', days: [
    { date: '2099-01-01', slots: [] },
    { date: '2099-01-02', slots: [{ startAt: '2099-01-02T04:30:00Z', label: '10:00 AM', state: 'AVAILABLE' }] }
  ] };
  let finishRefresh;
  const fetchMock = vi.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data }) })
    .mockImplementationOnce(() => new Promise(resolve => { finishRefresh = resolve; }));
  vi.stubGlobal('fetch', fetchMock);
  render(<MemoryRouter><CalendarExample/></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: /Show available times/ }));
  fireEvent.click(await screen.findByRole('button', { name: /10:00 AM/ }));
  fireEvent.focus(window);
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  expect(screen.getByRole('button', { name: /10:00 AM/ }).getAttribute('aria-pressed')).toBe('true');
  finishRefresh({ ok: true, json: async () => ({ success: true, data }) });
});
