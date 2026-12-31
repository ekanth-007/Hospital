import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Doctors } from './public';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it('filters doctor cards and restores the list with clear filters', async () => {
  const doctors = [{ _id: 'd1', fullName: 'Dr. Asha', specialty: 'General', departmentId: 'g' },
    { _id: 'd2', fullName: 'Dr. Ravi', specialty: 'Dental', departmentId: 'd' }];
  vi.stubGlobal('fetch', vi.fn(async url => ({ ok: true, json: async () => ({
    success: true, data: url.endsWith('/doctors') ? doctors : [{ _id: 'g', name: 'General' }, { _id: 'd', name: 'Dental' }]
  }) })));
  render(<MemoryRouter><Doctors/></MemoryRouter>);
  await screen.findByRole('heading', { name: 'Dr. Asha' });
  fireEvent.change(screen.getByLabelText('Search doctors'), { target: { value: 'Ravi' } });
  expect(screen.queryByRole('heading', { name: 'Dr. Asha' })).toBeNull();
  expect(screen.getByRole('link', { name: 'Book a visit' }).getAttribute('href')).toBe('/book?doctor=d2');
  fireEvent.change(screen.getByLabelText('Search doctors'), { target: { value: 'unknown' } });
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(screen.getByRole('heading', { name: 'Dr. Asha' })).toBeTruthy();
});
