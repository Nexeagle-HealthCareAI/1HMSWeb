import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { VoiceRxSheet } from './VoiceRxSheet';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

const base = { hospitalId: 'h', doctorId: 'd', onApply: vi.fn() };

describe('VoiceRxSheet (D16: driven by the mode switch)', () => {
  it('shows its own Voice Rx button when not controlled', () => {
    render(<VoiceRxSheet {...base} />);
    expect(screen.getByRole('button', { name: /voice rx/i })).toBeTruthy();
  });

  it('has no trigger button when controlled, and opens from the open prop', () => {
    const { rerender } = render(<VoiceRxSheet {...base} open={false} onOpenChange={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /voice rx/i })).toBeNull();
    rerender(<VoiceRxSheet {...base} open onOpenChange={vi.fn()} />);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});
