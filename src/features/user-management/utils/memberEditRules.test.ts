import { describe, expect, it } from 'vitest';
import { canEditMember, isAdminMember } from './memberEditRules';

const member = (over: Record<string, unknown> = {}) => ({ userId: 'u1', isPrimary: false, roles: [{ roleName: 'Receptionist' }], ...over });

describe('canEditMember', () => {
  it('offers Edit on staff and doctors', () => {
    expect(canEditMember(member(), 'admin1')).toBe(true);
    expect(canEditMember(member({ roles: [{ roleName: 'Doctor' }] }), 'admin1')).toBe(true);
  });

  it('does not offer Edit on another admin or admin-doctor, whatever the capitalisation', () => {
    expect(canEditMember(member({ roles: [{ roleName: 'Admin' }] }), 'admin1')).toBe(false);
    expect(canEditMember(member({ roles: [{ roleName: 'AdminDoctor' }] }), 'admin1')).toBe(false);
    expect(canEditMember(member({ roles: [{ roleName: ' admindoctor ' }] }), 'admin1')).toBe(false);
  });

  it('does not offer Edit on the primary admin', () => {
    expect(canEditMember(member({ isPrimary: true, roles: [] }), 'admin1')).toBe(false);
  });

  it('always offers Edit on yourself, even as an admin', () => {
    expect(canEditMember(member({ userId: 'admin1', roles: [{ roleName: 'Admin' }], isPrimary: true }), 'admin1')).toBe(true);
  });

  it('treats a member with no roles listed as editable', () => {
    expect(isAdminMember({})).toBe(false);
    expect(canEditMember({ userId: 'u2' }, 'admin1')).toBe(true);
  });
});
