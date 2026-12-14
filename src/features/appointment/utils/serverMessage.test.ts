import { describe, expect, it } from 'vitest';
import { isMoveRefusal, serverMessage } from './serverMessage';

describe('serverMessage', () => {
  it('uses the sentence the server sent', () => {
    expect(serverMessage({ response: { data: { message: 'That time has already passed.' } }, message: 'Request failed with status code 409' }))
      .toBe('That time has already passed.');
  });
  it('falls back to the plain error text, then to a default', () => {
    expect(serverMessage(new Error('Network Error'))).toBe('Network Error');
    expect(serverMessage(undefined)).toMatch(/try again/i);
  });
});

describe('isMoveRefusal', () => {
  it('recognises a refused move', () => {
    expect(isMoveRefusal({ response: { status: 409, data: { code: 'APPT_CHANGE_PAST', message: 'x' } } })).toBe(true);
    expect(isMoveRefusal({ response: { status: 409, data: { code: 'REASON_REQUIRED' } } })).toBe(false);
    expect(isMoveRefusal({ response: { status: 500, data: { code: 'APPT_CHANGE_PAST' } } })).toBe(false);
    expect(isMoveRefusal(new Error('x'))).toBe(false);
  });
});
