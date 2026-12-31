import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { FacilitiesSection } from './FacilitiesSection';

afterEach(cleanup);
describe('hospital facilities', () => {
  it('shows facility descriptions and a contact link', () => {
    render(<MemoryRouter><FacilitiesSection content={{ title: 'Hospital facilities', body: 'Diagnostic Lab | Sample collection' }}/></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Hospital facilities' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Diagnostic Lab' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /ask about facilities/i }).getAttribute('href')).toBe('/contact');
  });
  it('does not show unconfigured facilities', () => {
    const { container } = render(<MemoryRouter><FacilitiesSection/></MemoryRouter>);
    expect(container.textContent).toBe('');
  });
});
