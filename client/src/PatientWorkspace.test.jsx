import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PatientWorkspace } from './PatientWorkspace';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it('shows the patient overview and opens visit history', async () => {
  const visit = { _id: 'visit1', reference: 'HV-123', doctorName: 'Dr. Asha', status: 'COMPLETED',
    startAt: '2020-01-01T10:00:00Z', reasonForVisit: 'Patient-reported headache' };
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ success: true, data: [visit] }) })));
  render(<MemoryRouter><PatientWorkspace user={{ _id: 'p1', fullName: 'Asha' }}
    renderAppointments={() => <p>Appointments view</p>} renderProfile={() => <p>Profile view</p>}/></MemoryRouter>);
  expect(screen.getByRole('heading', { name: 'Welcome, Asha' })).toBeTruthy();
  await screen.findByText('Dr. Asha');
  fireEvent.click(screen.getByRole('button', { name: 'View history' }));
  expect(screen.getByText('Patient-reported headache')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Download summary' })).toBeTruthy();
});
