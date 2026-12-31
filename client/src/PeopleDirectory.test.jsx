import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PeopleDirectory } from './PeopleDirectory';

afterEach(cleanup);
it('shows names, filters the directory and selects a doctor', () => {
  const select = vi.fn();
  render(<PeopleDirectory kind="Doctor" people={[
    { _id: '1', fullName: 'Dr. Asha', specialty: 'General' },
    { _id: '2', fullName: 'Dr. Ravi', specialty: 'Dental' }
  ]} onSelect={select}/>);
  expect(screen.getByText('Dr. Asha')).toBeTruthy();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Ravi' } });
  expect(screen.queryByText('Dr. Asha')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Dr. Ravi/ }));
  expect(select).toHaveBeenCalledWith('2');
});
