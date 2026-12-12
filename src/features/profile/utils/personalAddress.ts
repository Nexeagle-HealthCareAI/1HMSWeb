/** What the map found for a pin, in the shape of the profile's address fields. */
export interface PersonalAddressPatch {
  addressLine1: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
}

/** Only these characters are accepted in an address line on the profile. */
const NOT_ALLOWED_IN_ADDRESS = /[^a-zA-Z0-9\s,.'#/-]/g;
const MAX_ADDRESS_LINE = 120;

/**
 * Address line 1 from the map's full address ("12 Park Road, Salt Lake, Kolkata, West Bengal 700091, India"):
 * the street and area part only, since the city, state, country and pincode have fields of their own.
 */
export const streetFromPlaceName = (placeName: string, parts: { city: string; state: string; country: string; pincode: string }): string => {
  const drop = [parts.city, parts.state, parts.country, parts.pincode].map(p => p.trim().toLowerCase()).filter(Boolean);
  const kept = placeName
    .split(',')
    .map(segment => segment.trim())
    .filter(segment => {
      const lower = segment.toLowerCase();
      if (!lower) return false;
      if (drop.includes(lower)) return false;
      // "West Bengal 700091" : a state followed by the pincode
      if (parts.pincode && lower.includes(parts.pincode.toLowerCase())) return false;
      return true;
    });
  const cleaned = kept.join(', ').replace(NOT_ALLOWED_IN_ADDRESS, ' ').replace(/\s+/g, ' ').trim();
  if (cleaned.length <= MAX_ADDRESS_LINE) return cleaned;
  // Cut at the last comma that fits, so the line does not end in the middle of a word.
  const cut = cleaned.slice(0, MAX_ADDRESS_LINE);
  const comma = cut.lastIndexOf(',');
  return (comma > 20 ? cut.slice(0, comma) : cut).trim();
};

/** The letters-only fields (city, state, country) accept no digits or symbols. */
export const lettersOnly = (value: string): string => value.replace(/[^a-zA-Z\s.'-]/g, ' ').replace(/\s+/g, ' ').trim();

/** Turns what the pin lookup found into the profile's address fields. Empty values are left out so typed text is not wiped. */
export const toPersonalAddressPatch = (found: { location?: string; city?: string; state?: string; country?: string; pincode?: string }): Partial<PersonalAddressPatch> => {
  const city = lettersOnly(found.city ?? '');
  const state = lettersOnly(found.state ?? '');
  const country = lettersOnly(found.country ?? '');
  const pincode = /^\d{6}$/.test((found.pincode ?? '').trim()) ? (found.pincode as string).trim() : '';
  const street = streetFromPlaceName(found.location ?? '', { city: found.city ?? '', state: found.state ?? '', country: found.country ?? '', pincode });
  const patch: Partial<PersonalAddressPatch> = {};
  if (street) patch.addressLine1 = street;
  if (city) patch.city = city;
  if (state) patch.state = state;
  if (country) patch.country = country;
  if (pincode) patch.pincode = pincode;
  return patch;
};
