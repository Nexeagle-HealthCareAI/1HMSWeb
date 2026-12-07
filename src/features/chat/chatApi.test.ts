import { describe, expect, it } from 'vitest';
import { initials, parseBody, patientToken, userToken } from './chatApi';
import { plainPreview } from './pages/ChatPage';

const U = '3f2b1c4d-0000-4000-8000-00000000abcd';

describe('team chat tags', () => {
  it('splits person, everyone and patient tags out of the text', () => {
    const body = `Hi @[Asha Rao](user:${U}) and @[Everyone](all), see #[Ravi Kumar](patient:UHID-1042) now`;
    expect(parseBody(body)).toEqual([
      { kind: 'text', text: 'Hi ' },
      { kind: 'user', name: 'Asha Rao', userId: U },
      { kind: 'text', text: ' and ' },
      { kind: 'user', name: 'Everyone', userId: null },
      { kind: 'text', text: ', see ' },
      { kind: 'patient', name: 'Ravi Kumar', patientId: 'UHID-1042' },
      { kind: 'text', text: ' now' },
    ]);
  });

  it('shows a hidden patient without a link or name', () => {
    expect(parseBody('#[A patient](patient:hidden)')).toEqual([{ kind: 'patient', name: 'A patient', patientId: null }]);
    expect(plainPreview('Check #[A patient](patient:hidden)')).toBe('Check a patient');
  });

  it('leaves ordinary brackets and @ signs alone', () => {
    expect(parseBody('BP [high] (150/95) email a@b.com')).toEqual([{ kind: 'text', text: 'BP [high] (150/95) email a@b.com' }]);
  });

  it('builds tokens that the parser reads back, stripping brackets from names', () => {
    const t = userToken('Dr. S [Ortho]', U);
    expect(parseBody(t)).toEqual([{ kind: 'user', name: 'Dr. S  Ortho', userId: U }]);
    expect(userToken('Everyone', null)).toBe('@[Everyone](all)');
    expect(parseBody(patientToken({ patientId: 'P9', name: 'Meena' }))[0]).toMatchObject({ kind: 'patient', patientId: 'P9' });
  });

  it('makes initials without titles', () => {
    expect(initials('Dr. Asha Rao')).toBe('AR');
    expect(initials('Sr Mary')).toBe('M');
  });
});
