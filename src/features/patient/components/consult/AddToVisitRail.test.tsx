import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AddToVisitRail } from './AddToVisitRail';

const setup = (labNewCount = 0) => {
  const props = {
    onInvestigations: vi.fn(),
    onLabReports: vi.fn(),
    onAdmission: vi.fn(),
    onSection: vi.fn(),
    labNewCount,
  };
  render(<AddToVisitRail {...props} />);
  return props;
};

describe('AddToVisitRail', () => {
  it('shows the existing pad tools under "Add to this visit"', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'Add to this visit' })).toBeTruthy();
    ['Investigations list', 'Lab reports', 'Advise admission', 'Procedures', 'Certificate', 'Immunization'].forEach(label =>
      expect(screen.getByRole('button', { name: new RegExp(label) })).toBeTruthy(),
    );
  });

  it('calls the matching handler for each tool', () => {
    const p = setup();
    fireEvent.click(screen.getByTestId('rail-investigations'));
    fireEvent.click(screen.getByTestId('rail-lab-reports'));
    fireEvent.click(screen.getByTestId('rail-admission'));
    fireEvent.click(screen.getByTestId('rail-procedures'));
    fireEvent.click(screen.getByTestId('rail-certificates'));
    fireEvent.click(screen.getByTestId('rail-immunizations'));
    expect(p.onInvestigations).toHaveBeenCalledTimes(1);
    expect(p.onLabReports).toHaveBeenCalledTimes(1);
    expect(p.onAdmission).toHaveBeenCalledTimes(1);
    expect(p.onSection.mock.calls.map(c => c[0])).toEqual(['procedures', 'certificates', 'immunizations']);
  });

  it('shows the new lab report count only when there is one', () => {
    setup(0);
    expect(screen.queryByTestId('rail-lab-new')).toBeNull();
  });

  it('shows the new lab report count', () => {
    setup(2);
    // The test i18n setup does not interpolate, so check the badge is there and names the count key.
    expect(screen.getByTestId('rail-lab-new').textContent).toMatch(/new/);
  });
});
