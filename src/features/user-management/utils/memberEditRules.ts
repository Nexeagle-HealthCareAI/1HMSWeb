const ADMIN_ROLE_NAMES = ['admin', 'admindoctor'];

interface MemberLike {
  userId: string;
  isPrimary?: boolean;
  roles?: { roleName?: string }[];
}

/** True for an administrator or admin-doctor: the two roles the server will not let another admin edit. */
export const isAdminMember = (u: Pick<MemberLike, 'roles'>): boolean =>
  (u.roles ?? []).some((r) => ADMIN_ROLE_NAMES.includes((r.roleName ?? '').trim().toLowerCase()));

/**
 * Whether the signed-in admin is offered "Edit" on a team member. The server refuses an edit of the hospital's primary admin or of
 * another administrator (each edits their own details), so the screen does not offer it. Anyone can edit themselves.
 */
export const canEditMember = (u: MemberLike, currentUserId: string | null | undefined): boolean =>
  u.userId === currentUserId || !(u.isPrimary || isAdminMember(u));
