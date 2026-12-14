import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@/i18n';
import { ContactChangeDialog } from './ContactChangeDialog';

const request = vi.fn();
const confirm = vi.fn();
vi.mock('@/features/profile/services/userProfileApi', () => ({
  userProfileApi: {
    requestContactChange: (...a: unknown[]) => request(...a),
    confirmContactChange: (...a: unknown[]) => confirm(...a),
  },
}));

afterEach(() => vi.clearAllMocks());

const setup = (over: Partial<React.ComponentProps<typeof ContactChangeDialog>> = {}) => {
  const onChanged = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <ContactChangeDialog open onOpenChange={onOpenChange} channel="mobile" currentValue="9000000001" isAdmin={false} onChanged={onChanged} {...over} />,
  );
  return { onChanged, onOpenChange };
};

const typeNew = (value: string) => fireEvent.change(screen.getByLabelText(/new mobile number/i), { target: { value } });

describe('ContactChangeDialog', () => {
  it('staff: asks for no password, sends a code, then saves only after the code is entered', async () => {
    request.mockResolvedValue({ success: true, needsCurrentOtp: false });
    confirm.mockResolvedValue({ success: true, newValue: '9111111111' });
    const { onChanged } = setup();

    expect(screen.queryByLabelText(/current password/i)).not.toBeInTheDocument();
    typeNew('9111111111');
    fireEvent.click(screen.getByRole('button', { name: /send code/i }));

    await waitFor(() => expect(request).toHaveBeenCalledWith({ channel: 'mobile', newValue: '9111111111', currentPassword: undefined }));
    expect(confirm).not.toHaveBeenCalled();
    expect(onChanged).not.toHaveBeenCalled();

    fireEvent.change(await screen.findByLabelText(/code sent to the new/i), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: /verify and save/i }));

    await waitFor(() => expect(confirm).toHaveBeenCalledWith({ channel: 'mobile', otp: '123456', currentOtp: undefined }));
    await waitFor(() => expect(onChanged).toHaveBeenCalledWith('9111111111'));
  });

  it('admin: sends the current password with the request', async () => {
    request.mockResolvedValue({ success: true, needsCurrentOtp: false });
    setup({ isAdmin: true });

    typeNew('9111111111');
    fireEvent.change(screen.getByLabelText(/current password/i), { target: { value: 'Secret-1' } });
    fireEvent.click(screen.getByRole('button', { name: /send code/i }));

    await waitFor(() => expect(request).toHaveBeenCalledWith({ channel: 'mobile', newValue: '9111111111', currentPassword: 'Secret-1' }));
  });

  it('admin with no password: asks for the second code and sends both', async () => {
    request.mockResolvedValue({ success: true, needsCurrentOtp: true });
    confirm.mockResolvedValue({ success: true, newValue: '9111111111' });
    const { onChanged } = setup({ isAdmin: true });

    typeNew('9111111111');
    fireEvent.click(screen.getByRole('button', { name: /send code/i }));
    fireEvent.change(await screen.findByLabelText(/code sent to the new/i), { target: { value: '111111' } });
    fireEvent.change(screen.getByLabelText(/code sent to your current mobile/i), { target: { value: '222222' } });
    fireEvent.click(screen.getByRole('button', { name: /verify and save/i }));

    await waitFor(() => expect(confirm).toHaveBeenCalledWith({ channel: 'mobile', otp: '111111', currentOtp: '222222' }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
  });

  it('shows the server message and does not move on when the request is refused', async () => {
    request.mockResolvedValue({ success: false, errorCode: 'WRONG_PASSWORD', message: 'The password is incorrect.' });
    setup({ isAdmin: true });

    typeNew('9111111111');
    fireEvent.click(screen.getByRole('button', { name: /send code/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('The password is incorrect.');
    expect(screen.queryByLabelText(/code sent to the new/i)).not.toBeInTheDocument();
  });

  it('refuses a bad mobile number without calling the server', async () => {
    setup();

    typeNew('12345');
    fireEvent.click(screen.getByRole('button', { name: /send code/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/10-digit/i);
    expect(request).not.toHaveBeenCalled();
  });

  it('a wrong code keeps the dialog open and does not report a change', async () => {
    request.mockResolvedValue({ success: true, needsCurrentOtp: false });
    confirm.mockResolvedValue({ success: false, errorCode: 'INVALID_OTP', message: 'The code is incorrect.' });
    const { onChanged, onOpenChange } = setup();

    typeNew('9111111111');
    fireEvent.click(screen.getByRole('button', { name: /send code/i }));
    fireEvent.change(await screen.findByLabelText(/code sent to the new/i), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: /verify and save/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('The code is incorrect.');
    expect(onChanged).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});
