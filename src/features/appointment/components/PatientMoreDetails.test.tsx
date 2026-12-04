import { useState } from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { PatientMoreDetails, type MoreDetailsValues } from './PatientMoreDetails';

const empty: MoreDetailsValues = {
  bloodGroup: '', alternateMobile: '', email: '',
  emergencyContactName: '', emergencyContactRelation: '', emergencyContactPhone: '',
};

// The form keeps these values in one state object; this stand-in does the same.
const Harness = ({ initial = empty, onValues }: { initial?: MoreDetailsValues; onValues?: (v: MoreDetailsValues) => void }) => {
  const [values, setValues] = useState(initial);
  onValues?.(values);
  return <PatientMoreDetails values={values} onChange={(patch) => setValues(prev => ({ ...prev, ...patch }))} />;
};

const toggle = () => screen.getByRole('button', { name: /More details/ });

describe('PatientMoreDetails', () => {
  it('starts closed when nothing is filled, and opens on click', () => {
    render(<Harness />);
    expect(toggle()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByLabelText('Alternate Mobile')).not.toBeInTheDocument();

    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Alternate Mobile')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Contact Name')).toBeInTheDocument();
    expect(screen.getByLabelText('Phone')).toBeInTheDocument();
  });

  it('opens by itself when a value is already there (saved details loaded in Edit)', () => {
    render(<Harness initial={{ ...empty, email: 'a@b.com' }} />);
    expect(toggle()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Email')).toHaveValue('a@b.com');
  });

  it('opens by itself when values arrive after the first render, until the user has chosen', () => {
    const { rerender } = render(<PatientMoreDetails values={empty} onChange={() => {}} />);
    expect(toggle()).toHaveAttribute('aria-expanded', 'false');
    rerender(<PatientMoreDetails values={{ ...empty, bloodGroup: 'B+' }} onChange={() => {}} />);
    expect(toggle()).toHaveAttribute('aria-expanded', 'true');
  });

  it('stays as the user leaves it once they have used the toggle', () => {
    const { rerender } = render(<PatientMoreDetails values={{ ...empty, email: 'a@b.com' }} onChange={() => {}} />);
    fireEvent.click(toggle()); // user closes it
    expect(toggle()).toHaveAttribute('aria-expanded', 'false');
    rerender(<PatientMoreDetails values={{ ...empty, email: 'a@b.com', alternateMobile: '9000000000' }} onChange={() => {}} />);
    expect(toggle()).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps digits only, at most 10, for the two phone fields, and writes into the shared values', () => {
    let latest = empty;
    render(<Harness onValues={(v) => { latest = v; }} />);
    fireEvent.click(toggle());

    fireEvent.change(screen.getByLabelText('Alternate Mobile'), { target: { value: '98a76-54321 099' } });
    expect(latest.alternateMobile).toBe('9876543210');

    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '12ab345' } });
    expect(latest.emergencyContactPhone).toBe('12345');

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'x@y.com' } });
    fireEvent.change(screen.getByLabelText('Contact Name'), { target: { value: 'Rita' } });
    expect(latest.email).toBe('x@y.com');
    expect(latest.emergencyContactName).toBe('Rita');
  });
});
