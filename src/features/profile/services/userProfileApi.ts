import { apiClient } from '@/services/axiosClient';
import { API_ENDPOINTS } from '@/app/api';

// Interfaces for user profile API
export interface UserProfileUpdateRequest {
  userId: string;
  mobileNumber: string;
  email?: string;
  isActive: boolean;
  fullName: string;
  gender: string;
  language?: string;
  profilePictureURL: string;
  employeeID: string;
  dateOfBirth: string;
  bloodGroup: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  emergencyContactName: string;
  emergencyContactNumber: string;
}

export interface UserProfileUpdateResponse {
  success: boolean;
  message: string;
  userId: string;
  updatedAt: string;
  updatedFields: string[];
  errors: string[];
}

export interface UserAuth {
  userAuthId: string;
  loginMethod: string;
  failedLoginAttempts: number;
  isLocked: boolean;
  lastLoginIP: string;
  lastLoginTime: string;
  passwordSetAt: string;
  createdAt: string;
}

export interface UserProfileDetails {
  userProfileId: string;
  fullName: string;
  gender: string;
  language: string;
  profilePictureURL: string;
  employeeID: string;
  dateOfBirth: string;
  bloodGroup: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  emergencyContactName: string;
  emergencyContactNumber: string;
  profileCompletionPercentage: number;
  createdAt: string;
  updatedAt: string;
}

export interface UserDetailsResponse {
  userId: string;
  mobileNumber: string;
  email: string;
  isActive: boolean;
  createdAt: string;
  userAuth: UserAuth;
  userProfile: UserProfileDetails;
}

export type ContactChannel = 'mobile' | 'email';

export interface ContactChangeRequestBody {
  channel: ContactChannel;
  newValue: string;
  /** Asked of admins and admin-doctors only. Leave empty for an account with no password. */
  currentPassword?: string;
}

export interface ContactChangeRequestResult {
  success: boolean;
  message?: string;
  errorCode?: string | null;
  /** True when a second code went to the current mobile number (admin whose account has no password). */
  needsCurrentOtp: boolean;
  retryAfterSeconds?: number | null;
  /** Development servers only, for a tester number: the code is shown instead of sent. */
  devCode?: string | null;
  devCurrentCode?: string | null;
}

export interface ContactChangeConfirmBody {
  channel: ContactChannel;
  otp: string;
  currentOtp?: string;
}

export interface ContactChangeConfirmResult {
  success: boolean;
  message?: string;
  errorCode?: string | null;
  newValue?: string | null;
}

// User Profile API service
export const userProfileApi = {
  // Get user details by userId
  getUserDetails: async (userId: string): Promise<UserDetailsResponse> => {
    return apiClient.get(API_ENDPOINTS.USER.GET_DETAILS(userId));
  },

  // Update user details
  updateUserDetails: async (data: UserProfileUpdateRequest): Promise<UserProfileUpdateResponse> => {
    return apiClient.put(API_ENDPOINTS.USER.UPDATE_DETAILS, data);
  },

  // Change your own mobile number or e-mail: step 1 sends the code(s), step 2 saves the new value.
  requestContactChange: async (body: ContactChangeRequestBody): Promise<ContactChangeRequestResult> => {
    return apiClient.post(API_ENDPOINTS.USER.CONTACT_CHANGE_REQUEST, body);
  },

  confirmContactChange: async (body: ContactChangeConfirmBody): Promise<ContactChangeConfirmResult> => {
    return apiClient.post(API_ENDPOINTS.USER.CONTACT_CHANGE_CONFIRM, body);
  },
};
