import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SessionProvider } from './shared';
import { Book } from './public';
import { todayISO } from './api';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
describe('appointment request form', () => {
  it('explains the missing time when the request button is pressed', async () => {
    const date = todayISO();
    const post = vi.fn();
    vi.stubGlobal('fetch', vi.fn(async (url, options) => {
      let data;
      if (url.endsWith('/auth/me')) data = { user: { _id: 'p1', role: 'PATIENT' } };
      else if (url.endsWith('/doctors')) data = [{ _id: 'd1', fullName: 'Dr. Test', specialty: 'General' }];
      else if (url.endsWith('/profile')) data = { user: { fullName: 'Test Patient' }, profile: {} };
      else if (url.endsWith('/payment-options')) data = { feePaise: null, onlineAvailable: false };
      else if (url.includes('/availability?')) data = { timezone: 'Asia/Kolkata', days: [{ date, slots: [] }] };
      else if (url.endsWith('/appointments')) { post(options); data = {}; }
      else throw new Error('Unexpected request');
      return { ok: true, status: 200, json: async () => ({ success: true, data }) };
    }));
    render(<MemoryRouter><SessionProvider><Book/></SessionProvider></MemoryRouter>);
    await screen.findByText('Dr. Test · General');
    fireEvent.change(screen.getByLabelText('Doctor'), { target: { value: 'd1' } });
    await screen.findByText(/No upcoming appointment times/);
    fireEvent.click(screen.getByLabelText('I do not know the diagnosis'));
    fireEvent.change(screen.getByLabelText(/Symptoms and reason/), { target: { value: 'Headache for two days' } });
    fireEvent.click(screen.getByRole('button', { name: /Request appointment/ }));
    await screen.findByText(/Select an available time before requesting/);
    expect(post).not.toHaveBeenCalled();
  });
  it('keeps the selected time when a request has a validation error and allows retry', async () => {
    const date = todayISO();
    const startAt = new Date(Date.now() + 86400000).toISOString();
    let attempts = 0;
    vi.stubGlobal('fetch', vi.fn(async (url, options) => {
      let data;
      if (url.endsWith('/auth/me')) data = { user: { _id: 'p1', role: 'PATIENT', fullName: 'Test Patient', email: 'patient@example.test' } };
      else if (url.endsWith('/doctors')) data = [{ _id: 'd1', fullName: 'Dr. Test', specialty: 'General' }];
      else if (url.endsWith('/profile')) data = { user: { fullName: 'Test Patient', email: 'patient@example.test' }, profile: {} };
      else if (url.endsWith('/payment-options')) data = { feePaise: null, onlineAvailable: false };
      else if (url.includes('/availability?')) data = { timezone: 'Asia/Kolkata', days: [{ date, slots: [{ startAt, label: '10:00 AM', state: 'AVAILABLE' }] }] };
      else if (url.endsWith('/appointments') && options.method === 'POST') {
        attempts++;
        if (attempts === 1) return { ok: false, status: 400, json: async () => ({ success: false, error: { message: 'Invalid input', fields: { symptoms: ['Describe symptoms'] } } }) };
        data = { _id: 'a1', reference: 'HV-TEST', paymentMethod: 'CASH', paymentStatus: 'PENDING' };
      } else throw new Error('Unexpected request');
      return { ok: true, status: 200, json: async () => ({ success: true, data }) };
    }));
    render(<MemoryRouter><SessionProvider><Book/></SessionProvider></MemoryRouter>);
    await waitFor(() => expect(screen.getByText('Dr. Test · General')).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Doctor'), { target: { value: 'd1' } });
    const time = await screen.findByRole('button', { name: /10:00 AM/ });
    fireEvent.click(time);
    fireEvent.click(screen.getByLabelText('I do not know the diagnosis'));
    fireEvent.change(screen.getByLabelText(/Symptoms and reason/), { target: { value: 'Headache for two days' } });
    fireEvent.click(screen.getByRole('button', { name: /Request appointment/ }));
    await screen.findByText('Describe symptoms');
    expect(time.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /Request appointment/ }));
    await screen.findByText(/Reference HV-TEST/);
    expect(attempts).toBe(2);
  });
});
