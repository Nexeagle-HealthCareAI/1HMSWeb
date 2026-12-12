import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@/i18n';
import { PersonalAddressFinder } from './PersonalAddressFinder';

vi.mock('@/features/auth/components/HospitalQuickSetup', () => ({
  reverseGeocode: vi.fn(async () => ({
    location: '12 Park Road, Salt Lake, Kolkata, West Bengal 700091, India',
    city: 'Kolkata', state: 'West Bengal', country: 'India', pincode: '700091',
  })),
}));
vi.mock('@/components/map/MapLocationPicker', () => ({ MapLocationPicker: () => <div>map</div> }));

const setLocation = (impl: unknown) => Object.defineProperty(globalThis.navigator, 'geolocation', { value: impl, configurable: true });

afterEach(() => vi.clearAllMocks());

describe('PersonalAddressFinder', () => {
  it('fills the address fields from the current location', async () => {
    setLocation({ getCurrentPosition: (ok: (p: unknown) => void) => ok({ coords: { latitude: 22.58, longitude: 88.41 } }) });
    const onFill = vi.fn();
    render(<PersonalAddressFinder onFill={onFill} />);
    fireEvent.click(screen.getByRole('button', { name: /use my current location/i }));
    await waitFor(() => expect(onFill).toHaveBeenCalledWith({
      addressLine1: '12 Park Road, Salt Lake', city: 'Kolkata', state: 'West Bengal', country: 'India', pincode: '700091',
    }));
    expect(await screen.findByText(/Filled from the map/i)).toBeInTheDocument();
  });

  it('says what to do when the location is blocked, and fills nothing', async () => {
    setLocation({ getCurrentPosition: (_ok: unknown, fail: () => void) => fail() });
    const onFill = vi.fn();
    render(<PersonalAddressFinder onFill={onFill} />);
    fireEvent.click(screen.getByRole('button', { name: /use my current location/i }));
    expect(await screen.findByText(/allow location/i)).toBeInTheDocument();
    expect(onFill).not.toHaveBeenCalled();
  });

  it('opens the map only when asked', async () => {
    setLocation({ getCurrentPosition: vi.fn() });
    render(<PersonalAddressFinder onFill={vi.fn()} />);
    expect(screen.queryByText('map')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /find on map/i }));
    expect(await screen.findByText('map')).toBeInTheDocument();
  });
});
