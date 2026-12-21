import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ConsultToolsRow } from './ConsultToolsRow';
import { InvestigationsDialog } from './InvestigationsDialog';
import { MOCK_TEMPLATES } from './padMock';

const row = (mockOn: boolean, over: Partial<React.ComponentProps<typeof ConsultToolsRow>> = {}) =>
  render(
    <ConsultToolsRow
      mockOn={mockOn}
      onRepeatLast={vi.fn()}
      onApplyTemplate={vi.fn()}
      onOpenInvestigations={vi.fn()}
      labReports={<button>Lab reports</button>}
      adviseAdmission={<button>Advise admission</button>}
      {...over}
    />,
  );

describe('ConsultToolsRow', () => {
  it('keeps the prototype order', () => {
    row(true);
    const labels = screen.getAllByRole('button').map((b) => b.textContent);
    expect(labels).toEqual(['Repeat last Rx', 'Templates', 'Investigations', 'Lab reports', 'Advise admission']);
  });
  it('disables Repeat last Rx and Templates when the mock is off', () => {
    row(false);
    expect(screen.getByTestId('tool-repeat')).toBeDisabled();
    expect(screen.getByTestId('tool-templates')).toBeDisabled();
    expect(screen.getByTestId('tool-investigations')).toBeEnabled();
  });
  it('Repeat last Rx and Investigations call back when the mock is on', () => {
    const onRepeatLast = vi.fn();
    const onOpenInvestigations = vi.fn();
    row(true, { onRepeatLast, onOpenInvestigations });
    fireEvent.click(screen.getByTestId('tool-repeat'));
    fireEvent.click(screen.getByTestId('tool-investigations'));
    expect(onRepeatLast).toHaveBeenCalledTimes(1);
    expect(onOpenInvestigations).toHaveBeenCalledTimes(1);
  });
  it('a template hands its fields to the pad', () => {
    const onApplyTemplate = vi.fn();
    row(true, { onApplyTemplate });
    fireEvent.click(screen.getByTestId('tool-templates'));
    fireEvent.click(screen.getByText(MOCK_TEMPLATES[0].name));
    expect(onApplyTemplate).toHaveBeenCalledWith(MOCK_TEMPLATES[0].fields);
  });
});

describe('InvestigationsDialog', () => {
  it('adds an unselected test and removes a selected one', () => {
    const onAdd = vi.fn();
    const onRemove = vi.fn();
    render(<InvestigationsDialog open onOpenChange={vi.fn()} options={['CBC', 'LFT']} selected={['LFT']} onAdd={onAdd} onRemove={onRemove} />);
    fireEvent.click(screen.getByText('CBC'));
    fireEvent.click(screen.getByText('LFT'));
    expect(onAdd).toHaveBeenCalledWith('CBC');
    expect(onRemove).toHaveBeenCalledWith('LFT');
  });
});
