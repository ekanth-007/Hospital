import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { DepartmentCard, DoctorCard, Notice } from './shared';

afterEach(cleanup);
describe('public catalogue cards', () => {
  it('links departments to their detail page', () => {
    render(<MemoryRouter><DepartmentCard item={{ name: 'Cardiology', slug: 'cardiology', description: 'Heart care' }}/></MemoryRouter>);
    expect(screen.getByRole('link').getAttribute('href')).toBe('/departments/cardiology');
  });
  it('shows doctor details and accessible feedback', () => {
    render(<MemoryRouter><DoctorCard item={{ _id: 'doc-1', fullName: 'Dr. Example', specialty: 'Family Medicine', experienceYears: 5, bio: 'Primary care' }}/><Notice error>Unable to save</Notice></MemoryRouter>);
    expect(screen.getByText('Dr. Example')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('Unable to save');
  });
});
