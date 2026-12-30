import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ConsultToolsRow } from './ConsultToolsRow';
import { InvestigationsDialog } from './InvestigationsDialog';
import { MOCK_TEMPLATES } from './padMock';
import type { VoiceRxFields } from '../../services/voiceRxApi';
import { MY_TEMPLATES_KEY, loadMyTemplates } from './myTemplates';

const row = (mockOn: boolean, over: Partial<React.ComponentProps<typeof ConsultToolsRow>> = {}) =>
  render(
    <ConsultToolsRow
      mockOn={mockOn}
      onRepeatLast={vi.fn()}
      onApplyTemplate={vi.fn()}
      {...over}
    />,
  );

describe('ConsultToolsRow', () => {
  it('shows only Repeat last Rx and Templates', () => {
    row(true);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Repeat last Rx', 'Templates']);
  });
  it('shows nothing when there is no data for them', () => {
    row(false);
    expect(screen.queryByTestId('consult-tools-row')).toBeNull();
  });
  it('Repeat last Rx calls back', () => {
    const onRepeatLast = vi.fn();
    row(true, { onRepeatLast });
    fireEvent.click(screen.getByTestId('tool-repeat'));
    expect(onRepeatLast).toHaveBeenCalledTimes(1);
  });
  it('a template hands its fields to the pad', () => {
    const onApplyTemplate = vi.fn();
    row(true, { onApplyTemplate });
    fireEvent.click(screen.getByTestId('tool-templates'));
    fireEvent.click(screen.getByText(MOCK_TEMPLATES[0].name));
    expect(onApplyTemplate).toHaveBeenCalledWith(MOCK_TEMPLATES[0].fields);
  });
});

describe('My templates (D35)', () => {
  beforeEach(() => localStorage.removeItem(MY_TEMPLATES_KEY));
  const padFields = { chiefComplaint: 'Fever', diagnosis: 'Viral fever', medications: [{ name: 'Paracetamol 500 mg', frequency: '1-1-1' }], notes: 'x' } as VoiceRxFields;

  it('refuses to save an empty pad and says why', () => {
    row(true, { getPadFields: () => ({}) });
    fireEvent.click(screen.getByTestId('tool-templates'));
    fireEvent.click(screen.getByTestId('template-save'));
    expect(screen.getByTestId('template-hint')).toHaveTextContent('Write something on the pad first');
    expect(loadMyTemplates()).toHaveLength(0);
  });
  it('saves the pad under a name, then lists it under My templates', () => {
    row(true, { getPadFields: () => padFields });
    fireEvent.click(screen.getByTestId('tool-templates'));
    fireEvent.click(screen.getByTestId('template-save'));
    fireEvent.change(screen.getByTestId('template-name'), { target: { value: 'Fever visit' } });
    fireEvent.click(screen.getByTestId('template-save-confirm'));
    const saved = loadMyTemplates();
    expect(saved).toHaveLength(1);
    expect(saved[0].name).toBe('Fever visit');
    expect(saved[0].fields.chiefComplaint).toBe('Fever');
    expect((saved[0].fields as Record<string, unknown>).notes).toBeUndefined(); // only the five template parts are kept
    expect(screen.getByText('Fever visit')).toBeInTheDocument();
  });
  it('applies and removes my own template; hospital ones have no remove', () => {
    const onApplyTemplate = vi.fn();
    row(true, { getPadFields: () => padFields, onApplyTemplate });
    fireEvent.click(screen.getByTestId('tool-templates'));
    fireEvent.click(screen.getByTestId('template-save'));
    fireEvent.click(screen.getByTestId('template-save-confirm'));
    expect(screen.getAllByTestId('template-remove')).toHaveLength(1);
    fireEvent.click(screen.getByTestId('template-remove'));
    expect(loadMyTemplates()).toHaveLength(0);
    expect(screen.queryByTestId('template-remove')).toBeNull();
  });
  it('Edit quick picks opens My saved items', () => {
    const onOpenSavedItems = vi.fn();
    row(true, { onOpenSavedItems });
    fireEvent.click(screen.getByTestId('tool-templates'));
    fireEvent.click(screen.getByTestId('template-open-saved'));
    expect(onOpenSavedItems).toHaveBeenCalledTimes(1);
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
