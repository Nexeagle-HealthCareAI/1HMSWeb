import { describe, expect, it } from 'vitest';
import { streetFromPlaceName, toPersonalAddressPatch } from '../personalAddress';

describe('toPersonalAddressPatch', () => {
  it('keeps the street and area, and puts city, state, country and pincode in their own fields', () => {
    const patch = toPersonalAddressPatch({
      location: '12 Park Road, Salt Lake, Kolkata, West Bengal 700091, India',
      city: 'Kolkata', state: 'West Bengal', country: 'India', pincode: '700091',
    });
    expect(patch).toEqual({ addressLine1: '12 Park Road, Salt Lake', city: 'Kolkata', state: 'West Bengal', country: 'India', pincode: '700091' });
  });

  it('leaves out what the lookup did not find, so typed text is not wiped', () => {
    expect(toPersonalAddressPatch({ location: '', city: 'Pune', state: '', country: '', pincode: '' })).toEqual({ city: 'Pune' });
    expect(toPersonalAddressPatch({})).toEqual({});
  });

  it('drops a pincode that is not six digits, because the profile would refuse it', () => {
    expect(toPersonalAddressPatch({ city: 'Pune', pincode: '4110' })).toEqual({ city: 'Pune' });
  });

  it('removes characters the address line does not accept', () => {
    const patch = toPersonalAddressPatch({ location: 'Flat (4B) & Co, Baner, Pune, India', city: 'Pune', country: 'India' });
    expect(patch.addressLine1).toBe('Flat 4B Co, Baner');
  });

  it('keeps letters only in city, state and country', () => {
    expect(toPersonalAddressPatch({ city: 'Pune 2', state: 'Maharashtra', country: 'India' }).city).toBe('Pune');
  });
});

describe('streetFromPlaceName', () => {
  it('cuts a long address at a comma, within 120 characters', () => {
    const long = Array.from({ length: 12 }, (_, i) => `Building number ${i + 1} Some Long Street`).join(', ');
    const out = streetFromPlaceName(long, { city: '', state: '', country: '', pincode: '' });
    expect(out.length).toBeLessThanOrEqual(120);
    expect(out.endsWith(',')).toBe(false);
  });
});
