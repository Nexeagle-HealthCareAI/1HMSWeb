import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';

// Types
export interface User {
  id?: string;
  email?: string;
  mobile?: string;
  name?: string;
  role?: string;
  roles?: string[];
  permissions?: string[];
  profilePicture?: string;
  doctorId?: string;
}

// A hospital the user belongs to (for the multi-hospital switcher).
export interface HospitalSummary {
  hospitalId: string;
  name: string;
  city?: string | null;
  isPrimary?: boolean;
  employeeId?: string | null;
  chainId?: string | null;
  chainName?: string | null;
  isChainOwner?: boolean;
}

/** Fetches the signed-in user's hospitals again and puts them in the session, so a renamed hospital
 * shows its new name in the header and the switcher without signing out. Best-effort: on failure the
 * list stays as it was. */
export const refreshMyHospitals = async (): Promise<void> => {
  try {
    const { hospitalApi } = await import('@/features/hospital/services/hospitalApi');
    const mine = await hospitalApi.getMyHospitals();
    if (mine.length) useAuthStore.getState().setHospitals(mine);
  } catch {
    /* non-blocking */
  }
};

export interface AuthState {
  // State
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  token: string | null;
  tokenExpiry: number | null;
  userId: string | null;
  userRole: string | null;
  userRoles: string[];
  permissions: string[];
  hospitalId: string | null;
  hospitals: HospitalSummary[];
  employeeId: string | null;
  doctorId: string | null;
  hospitalAccessRestricted: boolean;
  hospitalAccessMessage: string | null;
  doctorProfileRestricted: boolean;
  doctorProfileMessage: string | null;
}

export interface AuthActions {
  // Actions
  setUser: (user: User | null) => void;
  setToken: (token: string) => void;
  getToken: () => string | null;
  clearToken: () => void;
  isTokenValid: () => boolean;
  isTokenExpiringSoon: () => boolean;
  refreshToken: () => Promise<void>;
  setUserId: (userId: string) => void;
  getUserId: () => string | null;
  setUserRole: (role: string | null) => void;
  getUserRole: () => string | null;
  setUserRoles: (roles: string[]) => void;
  getUserRoles: () => string[];
  setPermissions: (permissions: string[]) => void;
  getPermissions: () => string[];
  setHospitalId: (hospitalId: string) => void;
  getHospitalId: () => string | null;
  setHospitals: (hospitals: HospitalSummary[]) => void;
  getHospitals: () => HospitalSummary[];
  switchHospital: (hospitalId: string) => void;
  setEmployeeId: (employeeId: string) => void;
  getEmployeeId: () => string | null;
  setDoctorId: (doctorId: string) => void;
  getDoctorId: () => string | null;
  setAuthenticatedUser: (userId: string, token: string) => void;
  setLoading: (loading: boolean) => void;
  clearSession: () => void;
  logout: () => void;
  setHospitalAccessRestriction: (restricted: boolean, message?: string | null) => void;
  getHospitalAccessRestriction: () => boolean;
  getHospitalAccessMessage: () => string | null;
  setDoctorProfileRestriction: (restricted: boolean, message?: string | null) => void;
  getDoctorProfileRestriction: () => boolean;
  getDoctorProfileMessage: () => string | null;
}

export type AuthStore = AuthState & AuthActions;

// Reads the real `exp` claim (seconds since epoch) out of a JWT's payload, so the client's
// notion of session validity matches what the server will actually accept — the backend token
// lives 1h (see JwtAuthService.cs), not the 24h this store used to assume unconditionally.
const decodeJwtExpiryMs = (token: string): number | null => {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(normalized)
        .split('')
        .map(c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
        .join('')
    );
    const exp = JSON.parse(json)?.exp;
    return typeof exp === 'number' ? exp * 1000 : null;
  } catch {
    return null;
  }
};
// Fallback only used if a token can't be decoded — matches the backend's real token lifetime (30 days).
const FALLBACK_TOKEN_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

// Initial state
const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  isLoading: false,
  token: null,
  tokenExpiry: null,
  userId: null,
  userRole: null,
  userRoles: [],
  permissions: [],
  hospitalId: null,
  hospitals: [],
  employeeId: null,
  doctorId: null,
  hospitalAccessRestricted: false,
  hospitalAccessMessage: null,
  doctorProfileRestricted: false,
  doctorProfileMessage: null,
};

// Create auth store
export const useAuthStore = create<AuthStore>()(
  devtools(
    persist(
      (set, get) => ({
        ...initialState,

        // Set user data. Deliberately preserves the existing userRole/userRoles when `user`
        // doesn't carry its own role/roles (the login flow always calls this with a bare
        // {id, email, mobile, name} — role is set separately, earlier, via setUserRole() inside
        // fetchAndStoreUserPermissions). Previously this unconditionally recomputed
        // userRole/userRoles from `user`, which wiped the just-fetched role back to null on
        // every call — even ones that ran after the role was correctly set — silently breaking
        // role-based post-login navigation with no thrown error. Logout doesn't go through this
        // (clearSession()/logout() fully reset state via set(initialState)), so preserving here
        // is safe.
        setUser: (user: User | null) => {
          const current = get();
          set({
            user,
            isAuthenticated: !!user,
            userId: user?.id || null,
            userRole: user?.role || user?.roles?.[0] || current.userRole,
            userRoles: user?.roles || (user?.role ? [user.role] : current.userRoles),
            hospitalAccessRestricted: false,
            hospitalAccessMessage: null,
            doctorProfileRestricted: false,
            doctorProfileMessage: null,
          });
        },

        // Token management
        setToken: (token: string) => {
          const tokenExpiry = decodeJwtExpiryMs(token) ?? (Date.now() + FALLBACK_TOKEN_LIFETIME_MS);
          set({ token, tokenExpiry });
        },

        // Set authenticated user
        setAuthenticatedUser: (userId: string, token: string) => {
          const tokenExpiry = decodeJwtExpiryMs(token) ?? (Date.now() + FALLBACK_TOKEN_LIFETIME_MS);
          const user: User = {
            id: userId,
          };
          set({
            user,
            isAuthenticated: true,
            token,
            tokenExpiry,
            userId,
            hospitalAccessRestricted: false,
            hospitalAccessMessage: null,
            doctorProfileRestricted: false,
            doctorProfileMessage: null,
          });
        },

        getToken: () => {
          return get().token;
        },

        clearToken: () => {
          set({ token: null, tokenExpiry: null });
        },

        isTokenValid: () => {
          const { token, tokenExpiry } = get();
          return !!(token && tokenExpiry && Date.now() < tokenExpiry);
        },

        // Check if token is about to expire (within 5 minutes)
        isTokenExpiringSoon: () => {
          const { token, tokenExpiry } = get();
          if (!token || !tokenExpiry) return false;
          const fiveMinutes = 5 * 60 * 1000; // 5 minutes in milliseconds
          return Date.now() > (tokenExpiry - fiveMinutes);
        },

        // No refresh-token endpoint exists on the backend today — this intentionally does NOT
        // fake-extend tokenExpiry. Faking it previously made the client believe a session was
        // still good for up to 24h after the real JWT (1h lifetime) had already died server-side,
        // so every subsequent API call would 401 despite the UI showing "logged in". The 401
        // response interceptor (axiosClient.ts) already logs out + redirects to /login when the
        // real token is rejected, which is the correct behavior until a real refresh endpoint exists.
        refreshToken: async () => {},

        setUserId: (userId: string) => {
          set({ userId });
        },

        getUserId: () => {
          return get().userId;
        },

        setUserRole: (role: string | null) => {
          set({ 
            userRole: role, 
            userRoles: role ? role.split(',').map(r => r.trim()).filter(Boolean) : [] 
          });
        },

        getUserRole: () => {
          return get().userRole;
        },

        setUserRoles: (roles: string[]) => {
          set({ userRoles: roles, userRole: roles.length > 0 ? roles[0] : null });
        },

        getUserRoles: () => {
          const roles = get().userRoles;
          if (roles && roles.length > 0) return roles;
          const role = get().userRole;
          return role ? [role] : [];
        },

        setPermissions: (permissions: string[]) => {
          set({ permissions });
        },

        getPermissions: () => {
          return get().permissions;
        },

        setHospitalId: (hospitalId: string) => {
          set({ hospitalId });
        },

        getHospitalId: () => {
          return get().hospitalId;
        },

        setHospitals: (hospitals: HospitalSummary[]) => {
          set({ hospitals: hospitals ?? [] });
        },

        getHospitals: () => {
          return get().hospitals ?? [];
        },

        // Switch the active hospital (multi-hospital chains). Updates the employeeId to match and
        // leaves hospitalId as the single source of truth used everywhere for data scoping.
        switchHospital: (hospitalId: string) => {
          const match = (get().hospitals ?? []).find(h => h.hospitalId === hospitalId);
          set({ hospitalId, employeeId: match?.employeeId ?? get().employeeId });
        },

        setEmployeeId: (employeeId: string) => {
          set({ employeeId });
        },

        getEmployeeId: () => {
          return get().employeeId;
        },

        setDoctorId: (doctorId: string) => {
          set({ doctorId });
        },

        getDoctorId: () => {
          return get().doctorId;
        },

        setHospitalAccessRestriction: (restricted: boolean, message?: string | null) => {
          set({
            hospitalAccessRestricted: restricted,
            hospitalAccessMessage: restricted ? (message ?? null) : null,
          });
        },

        getHospitalAccessRestriction: () => {
          return get().hospitalAccessRestricted;
        },

        getHospitalAccessMessage: () => {
          return get().hospitalAccessMessage;
        },

        setDoctorProfileRestriction: (restricted: boolean, message?: string | null) => {
          set({
            doctorProfileRestricted: restricted,
            doctorProfileMessage: restricted ? (message ?? null) : null,
          });
        },

        getDoctorProfileRestriction: () => {
          return get().doctorProfileRestricted;
        },

        getDoctorProfileMessage: () => {
          return get().doctorProfileMessage;
        },

        setLoading: (loading: boolean) => {
          set({ isLoading: loading });
        },

        clearSession: () => {
          set(initialState);
        },

        logout: () => {
          // Stop team chat notifications on this device, so a shared phone does not keep getting
          // the last person's alerts. Uses the token before it is cleared below.
          const signedOutToken = get().token;
          if (signedOutToken) void import('@/features/chat/chatPush').then(m => m.forgetThisDevice(signedOutToken)).catch(() => { /* best-effort */ });
          // Wipe all device-side PHI: encrypted Query cache, encryption key, conflict log and any
          // queued writes (their bodies contain PHI). Dynamic import avoids a module cycle.
          void import('@/offline').then(m => m.wipeAll()).catch(() => { /* best-effort */ });
          // Clear localStorage
          localStorage.removeItem('auth-storage');
          // Reset to initial state
          set(initialState);

        },
      }),
      {
        name: 'auth-storage',
        partialize: (state) => ({
          token: state.token,
          tokenExpiry: state.tokenExpiry,
          userId: state.userId,
          userRole: state.userRole,
          userRoles: state.userRoles,
          // Persisted so permission-gated routes don't incorrectly deny access on every
          // browser refresh -- previously excluded, so `permissions` silently reset to []
          // on reload even though userRoles/isAuthenticated survived. App.tsx's bootstrap
          // effect still re-fetches fresh permissions on mount; this is the fallback that
          // covers the gap between rehydration and that fetch completing.
          permissions: state.permissions,
          hospitalId: state.hospitalId,
          hospitals: state.hospitals,
          employeeId: state.employeeId,
          doctorId: state.doctorId,
          isAuthenticated: state.isAuthenticated,
          hospitalAccessRestricted: state.hospitalAccessRestricted,
          hospitalAccessMessage: state.hospitalAccessMessage,
          doctorProfileRestricted: state.doctorProfileRestricted,
          doctorProfileMessage: state.doctorProfileMessage,
        }),
      }
    )
  )
);
