// @vitest-environment jsdom
import React, { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StaffPickList, findStaff } from '../components/StaffPickList';

const people = [
  ...Array.from({ length: 21 }, (_, i) => ({ id: `p${i}`, firstName: `Staff ${String.fromCharCode(65 + i)}`, lastName: 'Test', employeeCode: `EMP-2026-${String(22 - i).padStart(4, '0')}` })),
  { id: 'fahim', firstName: 'Md Fahim', lastName: 'Reza', employeeCode: 'EMP-2026-0001' },
];

describe('StaffPickList', () => {
  it('finds a person by words in any order, or by staff ID', () => {
    expect(findStaff(people, 'reza fahim').map(p => p.id)).toEqual(['fahim']);
    expect(findStaff(people, '0001').map(p => p.id)).toEqual(['fahim']);
  });

  it('lists names A to Z, whatever order the server sends', () => {
    expect(findStaff(people, '')[0].id).toBe('fahim');
  });

  it('types a name and picks it', () => {
    const Host = () => { const [v, setV] = useState(''); return <><StaffPickList people={people} value={v} onChange={setV} emptyText="none" /><output>{v}</output></>; };
    render(<Host />);
    expect(screen.getAllByRole('radio')).toHaveLength(22);
    fireEvent.change(screen.getByLabelText('Find staff'), { target: { value: 'fahim' } });
    expect(screen.getAllByRole('radio')).toHaveLength(1);
    fireEvent.click(screen.getByLabelText(/Md Fahim Reza/));
    expect(screen.getByRole('status').textContent).toBe('fahim');
    cleanup();
  });
});
