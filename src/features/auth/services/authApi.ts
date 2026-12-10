import { apiClient, ApiResponse } from '@/services/axiosClient';
import { API_ENDPOINTS } from '@/app/api';
import { useAuthStore } from '@/store/authStore';
import { clearDevOtp, rememberDevOtp } from './devOtp';

// Types
export interface LoginRequest {
  isLoginWithOtp: boolean;
  emailOrPhone: string;
  password: string;
  otp: string;
}

export interface RegisterRequest {
  mobileNumber: string;
  roles: string;
  // Saved on the new account's profile. Optional: today's registration sends the name later, with the password.
  fullName?: string;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  userId: string | null;
  accessToken: string | null;
}

export interface SendOTPRequest {
  mobileNumber: string;
}

export interface SendOTPResponse {
  success: boolean;
  isWhatsappSent: boolean;
  isEmailSent: boolean;
  message: string;
  userId: string;
  /** Dev server + tester number only: the code itself, shown on the page (nothing is sent). */
  devCode?: string | null;
}

export interface VerifyOTPRequest {
  mobileNumber: string;
  otp: string;
}

export interface VerifyOTPResponse {
  success: boolean;
  message: string;
  userId: string;
  accessToken: string;
}

/** Why a sign-up code was refused (SignupOtpSendHandler.cs). */
export type SignupSendErrorCode =
  | 'TOO_SOON' | 'TOO_MANY_CODES' | 'DAILY_LIMIT' | 'ALREADY_EXISTS' | 'DEACTIVATED' | 'INVALID_MOBILE' | 'TRY_AGAIN';

export interface SignupSendOtpResponse {
  success: boolean;
  message: string;
  errorCode?: SignupSendErrorCode | null;
  /** When a code was refused for the limits: how long to wait. */
  retryAfterSeconds?: number | null;
  retryAfterMinutes?: number | null;
  isWhatsappSent: boolean;
  /** Dev server + tester number only: the code itself, shown on the page (nothing is sent). */
  devCode?: string | null;
}

export interface SignupVerifyOtpResponse {
  success: boolean;
  message: string;
  /** Proves only "this person controls this number". Works for sign-up complete and nothing else. */
  signupToken?: string | null;
  expiresInSeconds?: number | null;
}

export interface SignupCompleteRequest {
  signupToken: string;
  fullName: string;
  /** Admin or AdminDoctor. */
  role: string;
  email: string;
  password: string;
  hospitalName: string;
  hospitalType: string;
  registrationNumber?: string;
  contact?: string;
  location: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  timeZone?: string;
  latitude?: number;
  longitude?: number;
  gstIn?: string;
  referralCode?: string;
  // The doctor's practice details (AdminDoctor only).
  /** A standard department. Without it, `departmentName` is a department of the clinic's own. */
  departmentId?: string;
  departmentName?: string;
  /** Standard specialities chosen, and the doctor's own typed ones. */
  specializationIds?: string[];
  customSpecialities?: string[];
  degree?: string;
  /** OPD consultation fee in whole rupees. */
  consultationFee?: number;
}

/** A shared department with its specialities, for sign-up Step 1. */
export interface SignupDepartment {
  id: string;
  name: string;
  specialities: { id: string; name: string }[];
}

export interface SignupCompleteResponse {
  success: boolean;
  message: string;
  /** The token was already used and the account exists: send the person to the login page. */
  alreadyCreated: boolean;
  /** The token is missing, wrong or expired: send the person back to verify the number again. */
  tokenInvalid: boolean;
  userId?: string | null;
  accessToken?: string | null;
  hospitalId?: string | null;
  referralCodeApplied: boolean;
  referralCodeMessage?: string | null;
}

export interface ForgotPasswordRequest {
  mobileNumber: string;
}

export interface ResetPasswordRequest {
  mobileNumber: string;
  otp: string;
  newPassword: string;
}

export interface SetPasswordRequest {
  userId: string;
  // The admin's own name (saved on their profile).
  fullName?: string;
  email: string;
  password: string;
}

export interface SetPasswordResponse {
  success: boolean;
  message: string;
}

export interface ResetPasswordWithUserIdRequest {
  userId: string;
  email: string;
  password: string;
}

export interface ResetPasswordWithUserIdResponse {
  success: boolean;
  message: string;
}

// Change password from an authenticated session (My Profile) — the backend resolves the
// target user from the caller's own JWT, so no userId is sent here.
export interface ChangePasswordRequest {
  currentPassword: string;
  password: string;
}

export interface ChangePasswordResponse {
  success: boolean;
  message: string;
}

export interface UserPermissionsRequest {
  userId: string;
}

export interface UserPermissionsResponse {
  roleId: string;
  roleName: string; // e.g., AdminDoctor
  description?: string;
  permissionKeys: string[];
}

// Auth API service
export const authApi = {
  // Login
  login: (data: LoginRequest): Promise<AuthResponse> => {
    return apiClient.post(API_ENDPOINTS.AUTH.LOGIN, data);
  },

  // Register
  register: (data: RegisterRequest): Promise<AuthResponse> => {
    return apiClient.post(API_ENDPOINTS.AUTH.SIGN_UP, data);
  },

  // Send OTP
  sendOTP: async (data: SendOTPRequest): Promise<SendOTPResponse> => {
    const response = await apiClient.post<SendOTPResponse>(API_ENDPOINTS.AUTH.SEND_OTP, data);
    // A tester number on the Dev server gets its code back here; the code-entry screen shows it (devOtp.ts).
    rememberDevOtp(data.mobileNumber, response?.devCode);
    return response;
  },

  // Verify OTP
  verifyOTP: async (data: VerifyOTPRequest): Promise<VerifyOTPResponse> => {
    const response = await apiClient.post<VerifyOTPResponse>(API_ENDPOINTS.AUTH.OTP_CHECKER, data);
    if (response?.success) clearDevOtp();
    return response;
  },

  // New sign-up: the department and speciality lists for a doctor, before any account exists.
  signupPracticeOptions: (): Promise<{ departments: SignupDepartment[] }> => {
    return apiClient.get(API_ENDPOINTS.AUTH.SIGNUP_PRACTICE_OPTIONS);
  },

  // New sign-up: send a code to a number that has no account yet.
  signupSendOtp: async (data: SendOTPRequest): Promise<SignupSendOtpResponse> => {
    const response = await apiClient.post<SignupSendOtpResponse>(API_ENDPOINTS.AUTH.SIGNUP_SEND_OTP, data);
    // A tester number on the Dev server gets its code back here; the code-entry screen shows it (devOtp.ts).
    rememberDevOtp(data.mobileNumber, response?.devCode);
    return response;
  },

  // New sign-up: check the code. A right code returns the signup token.
  signupVerifyOtp: async (data: VerifyOTPRequest): Promise<SignupVerifyOtpResponse> => {
    const response = await apiClient.post<SignupVerifyOtpResponse>(API_ENDPOINTS.AUTH.SIGNUP_VERIFY_OTP, data);
    if (response?.success) clearDevOtp();
    return response;
  },

  // New sign-up: create the account, role, password and clinic together (all or nothing).
  signupComplete: (data: SignupCompleteRequest): Promise<SignupCompleteResponse> => {
    return apiClient.post(API_ENDPOINTS.AUTH.SIGNUP_COMPLETE, data);
  },

    // Set password (for registration)
  setPassword: (data: SetPasswordRequest): Promise<SetPasswordResponse> => {
    return apiClient.patch(API_ENDPOINTS.AUTH.SET_PASSWORD, data);
  },

  // Reset password with userId (for forgot password)
  resetPasswordWithUserId: (data: ResetPasswordWithUserIdRequest): Promise<ResetPasswordWithUserIdResponse> => {
    return apiClient.patch(API_ENDPOINTS.AUTH.RESET_PASSWORD, data);
  },

  // Change password from My Profile (requires the current password)
  changePassword: (data: ChangePasswordRequest): Promise<ChangePasswordResponse> => {
    return apiClient.patch(API_ENDPOINTS.AUTH.CHANGE_PASSWORD, data);
  },

  // Get user permissions
  getUserPermissions: (data: UserPermissionsRequest): Promise<UserPermissionsResponse> => {
    return apiClient.get(`${API_ENDPOINTS.USER.PERMISSIONS}?userId=${data.userId}`);
  },
};

// Utility function to fetch and store user permissions
export const fetchAndStoreUserPermissions = async (userId: string, token: string) => {
  try {
    // Set token for the API call
    const authStore = useAuthStore.getState();
    authStore.setToken(token);
    
    // Fetch permissions
    const perms = await authApi.getUserPermissions({ userId });
    if (perms && perms.roleName) {
      // Use the original role name from API
      authStore.setUserRole(perms.roleName);
      authStore.setPermissions(perms.permissionKeys || []);
      
      return { success: true, message: 'ok', role: perms.roleName, permissions: perms.permissionKeys || [] } as any;
    } else {     
      return { success: false, message: 'empty', role: '', permissions: [] } as any;
    }
  } catch (error) {    
    return { success: false, message: 'Failed to fetch permissions', role: '', permissions: [] } as any;
  }
};
