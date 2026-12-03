import React, { useState, useEffect, useRef, useCallback } from 'react';
import { toast } from '@/hooks/use-toast';
import { useAuthStore } from '@/store/authStore';
import { useAuthApi } from '@/hooks/useApi';
import { fetchAndStoreUserPermissions } from '@/features/auth/services/authApi';
import { ValidationUtils } from '@/utils/validation';
import { useHospitalUser } from '@/features/appointment/hooks/useHospitalUser';
import { API_ENDPOINTS } from '@/app/api';
import { axiosInstance } from '@/services/axiosClient';
import { hospitalApi } from '@/features/hospital/services/hospitalApi';
import { useQueryClient } from '@tanstack/react-query';
// Align registration with login: if hospital mapping exists, also try to load doctor profile
import {
  RegistrationLayout,
  UserTypeSelection,
  MobileVerification,
  EmailPasswordSetup,
  HospitalBasicsStep,
  HospitalLocationStep
} from '@/features/auth/components';
import { emptyQuickHospital, validateHospitalBasics, validateQuickHospital, type QuickHospitalData } from '@/features/auth/components/HospitalQuickSetup';
import { clearRegistrationDraft, loadValidRegistrationDraft, saveRegistrationDraft } from '@/features/auth/services/registrationDraft';
import { useTranslation } from 'react-i18next';
import { isNewOnboardingEnabled } from '@/features/auth/config/onboardingFlag';
import { OnboardingLayout } from '@/features/auth/components/onboarding/OnboardingLayout';
import { StepYou, getMobileBlock, type MobileBlock } from '@/features/auth/components/onboarding/StepYou';
import { StepClinic, getMissingClinicDetails } from '@/features/auth/components/onboarding/StepClinic';
import { StepSecure, SetupDone, getInviteCode } from '@/features/auth/components/onboarding/StepSecure';
import { translateServerMessage } from '@/features/auth/components/onboarding/serverMessages';

/**
 * Set-password refusals that mean an earlier attempt saved the account but its answer never arrived: a new account has no email or
 * password of its own yet. The wording is the server's (SetOrResetPasswordHandler.cs).
 */
const ACCOUNT_ALREADY_SAVED = /cannot be same as the current (email|password)/i;

interface RegistrationProps {
  onRegister: (userRole?: string) => void;
  onSwitchToLogin: () => void;
}

export const Registration: React.FC<RegistrationProps> = ({ onRegister, onSwitchToLogin }) => {
  // Using useAuthApi instead of AuthService
  // New registration: without a connection, show an error to retry from. The default would wait silently until the internet returns.
  const requestOptions = isNewOnboardingEnabled() ? { networkMode: 'always' as const } : undefined;
  const registerMutation = useAuthApi.register(requestOptions);
  const sendOTPMutation = useAuthApi.sendOTP(requestOptions);
  const verifyOTPMutation = useAuthApi.verifyOTP(requestOptions);
  const setPasswordMutation = useAuthApi.setPassword(requestOptions);
  
  // Auth store actions
  const { setToken, setUserId, setUserRole, getUserId, getToken, setAuthenticatedUser, setHospitalId, setEmployeeId } = useAuthStore();
  const currentUserId = getUserId();
  const { refetch: refetchHospitalUser } = useHospitalUser(currentUserId || '');
  const queryClient = useQueryClient();
  
  const { t } = useTranslation();
  // New registration (onboardingFlag.ts): one first step collects name, role and mobile, replacing the role and OTP steps (1 and 2).
  const [newOnboarding] = useState(isNewOnboardingEnabled);

  // Resume point when the page was reloaded after the OTP was verified (see registrationDraft.ts).
  const [draft] = useState(() => loadValidRegistrationDraft());
  // The new flow has one clinic screen (3), so a saved location screen (4) reopens there.
  const [step, setStep] = useState<number>(newOnboarding && draft?.step === 4 ? 3 : draft?.step ?? 1);
  // The new first step starts with "I also treat patients" switched on.
  const [userType, setUserType] = useState(draft?.userType || (newOnboarding ? 'Doctor & Admin' : ''));
  // New Step 3 only: the referral code from an invite link, why the last attempt failed, and the moment between saving and signing in.
  const [inviteCode] = useState(() => (newOnboarding ? getInviteCode() : ''));
  const [confirmPassword, setConfirmPassword] = useState('');
  const [secureError, setSecureError] = useState('');
  const [setupDone, setSetupDone] = useState(false);
  // New first step only. The server saves the role when a number is first registered and does not change it afterwards.
  const [registeredRoles, setRegisteredRoles] = useState<Record<string, string>>({});
  const [mobileBlock, setMobileBlock] = useState<MobileBlock | null>(null);
  const [otpChannel, setOtpChannel] = useState<'whatsapp' | 'email' | null>(null);
  const [mobile, setMobile] = useState(draft?.mobile ?? '');
  const [email, setEmail] = useState(draft?.email ?? '');
  const [fullName, setFullName] = useState(draft?.fullName ?? '');
  const [password, setPassword] = useState('');
  // Registration order: role -> mobile OTP -> hospital details + map pin -> name/email/password. The hospital is created together with the
  // account at the last step (so it can use the admin's email and name), and each part is done only once however many times the user goes back.
  const [hospital, setHospital] = useState<QuickHospitalData>(draft?.hospital ?? { ...emptyQuickHospital(), referralCode: inviteCode });
  const [accountDone, setAccountDone] = useState(draft?.accountDone ?? false);
  const [hospitalDone, setHospitalDone] = useState(draft?.hospitalDone ?? false);
  const [isFinishing, setIsFinishing] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(!!draft);
  const [otpVerified, setOtpVerified] = useState(!!draft);
  const [resendTimer, setResendTimer] = useState(0);
  const [localUserId, setLocalUserId] = useState<string | null>(null);
  const [isVerifyingOTP, setIsVerifyingOTP] = useState(false);
  const [hasVerificationError, setHasVerificationError] = useState(false);
  const [verificationErrorMessage, setVerificationErrorMessage] = useState('');
  const [originalMobile, setOriginalMobile] = useState('');
  const [allowSendOTP, setAllowSendOTP] = useState(true);
  const verificationInProgressRef = useRef(false);

  // Remember where the person is once the mobile is verified, so a reload resumes here instead of treating them as signed in.
  useEffect(() => {
    if (!otpVerified || step < 3) return;
    saveRegistrationDraft({ step: step >= 5 ? 5 : step === 4 ? 4 : 3, userType, mobile, hospital, fullName, email, accountDone, hospitalDone });
  }, [otpVerified, step, userType, mobile, hospital, fullName, email, accountDone, hospitalDone]);

  // Leaving registration for sign-in: drop the half-finished session so it cannot linger as a ghost login.
  const leaveToLogin = () => {
    clearRegistrationDraft();
    if (otpVerified) useAuthStore.getState().clearSession();
    onSwitchToLogin();
  };

  // Handler to clear verification errors
  const handleClearVerificationError = () => {
    setHasVerificationError(false);
    setVerificationErrorMessage('');
  };

  const handleMobileChange = (value: string) => {
    setMobile(value);
    
    // Enable send OTP if mobile number has changed from original
    if (originalMobile && value !== originalMobile) {
      setAllowSendOTP(true);
    }
  };

  const fetchAndStoreHospitalMapping = useCallback(async (
    userId: string
  ): Promise<'found' | 'not_registered' | 'error'> => {
    const authStore = useAuthStore.getState();
    authStore.setHospitalId(null);
    authStore.setEmployeeId(null);
    authStore.setHospitalAccessRestriction(false, null);

    queryClient.removeQueries({ queryKey: ['hospitalUserByUserId'] });
    queryClient.removeQueries({ queryKey: ['hospital'] });

    try {
      const response = await axiosInstance.get(API_ENDPOINTS.HOSPITALS.GET_BY_USER_ID(userId), {
        validateStatus: (status) => !!status && [200, 204, 404].includes(status),
      });

      const statusCode = response.status || 0;
      const data = response.data as Record<string, any> | undefined;
      const message = typeof data?.message === 'string' ? data.message : undefined;
      const normalizedMessage = message?.toLowerCase() || '';

      if (statusCode === 204) {
        authStore.setHospitalAccessRestriction(true, message || 'Complete hospital information to unlock full access.');
        return 'not_registered';
      }

      if (statusCode === 200) {
        const hospitalId = data?.hospitalId ?? data?.hospitalID ?? null;
        const employeeId = data?.employeeID ?? data?.employeeId ?? null;

        if (!hospitalId || normalizedMessage.includes('not registered')) {
          authStore.setHospitalAccessRestriction(true, message || 'Hospital not registered. Complete mandatory information to get full access.');
          return 'not_registered';
        }

        authStore.setHospitalId(hospitalId);
        if (employeeId) {
          authStore.setEmployeeId(employeeId);
        }
        // Populate the full hospital list for the switcher (multi-hospital chains). Non-blocking.
        try {
          const mine = await hospitalApi.getMyHospitals();
          if (mine.length) {
            authStore.setHospitals(mine);
            const primary = mine.find(h => h.isPrimary) ?? mine[0];
            if (primary?.hospitalId) authStore.setHospitalId(primary.hospitalId);
          }
        } catch { /* non-blocking — single-hospital flow still works */ }

        authStore.setHospitalAccessRestriction(false, null);
        return 'found';
      }

      if (statusCode === 404) {
        authStore.setHospitalAccessRestriction(true, message || 'Hospital mapping not found. Complete hospital information to unlock full access.');
        return 'not_registered';
      }

      authStore.setHospitalAccessRestriction(true, message || 'Unexpected hospital mapping response.');
      return 'error';
    } catch (error: any) {
      const statusCode = error?.response?.status ?? error?.response?.statusCode;
      const message = error?.response?.data?.message || error?.message || 'Failed to fetch hospital mapping.';
      const authStore = useAuthStore.getState();
      authStore.setHospitalAccessRestriction(true, message);

      if (statusCode === 404) {
        return 'not_registered';
      }

      console.warn('Hospital mapping fetch failed:', error);
      return 'error';
    }
  }, [queryClient]);

  const fetchDoctorProfileIfMapped = useCallback(async (userId: string, hospitalResult: 'found' | 'not_registered' | 'error') => {
    if (hospitalResult !== 'found') return;
    try {
      const { doctorApi } = await import('@/features/doctor/services/doctorApi');
      await doctorApi.getDoctorProfile(userId);
    } catch (doctorError: any) {
      if (doctorError?.response?.status === 404) {
        console.warn('Doctor profile not found (404) post-registration:', doctorError);
      } else {
        console.warn('Doctor profile fetch failed post-registration (non-blocking):', doctorError);
      }
    }
  }, []);

  // The message shown to the person. In the new registration, known server sentences appear in the chosen language.
  const getErrorMessage = (error: any): string => {
    const message = readErrorMessage(error);
    return newOnboarding ? translateServerMessage(message, t) : message;
  };

  // Helper function to get user-friendly error messages
  const readErrorMessage = (error: any): string => {
    // The request got no answer at all: no internet, or the server cannot be reached.
    if (newOnboarding && !error?.response && error?.code === 'ERR_NETWORK') {
      return t('onboarding.noConnection');
    }

    // If it's already a user-friendly message, return it
    if (error instanceof Error && !error.message.includes('Request failed')) {
      return error.message;
    }

    // Handle Axios errors
    if (error?.response) {
      const { status, data } = error.response;
      
      switch (status) {
        case 400:
          if (data?.message) {
            return data.message;
          }
          return 'Invalid request. Please check your input and try again.';
        case 401:
          return 'Authentication failed. Please try again.';
        case 403:
          return 'Access denied. You don\'t have permission for this action.';
        case 404:
          return 'Resource not found. Please try again.';
        case 422:
          if (data?.message) {
            return data.message;
          }
          return 'Validation failed. Please check your input.';
        case 429:
          return 'Too many requests. Please wait a moment and try again.';
        case 500:
          return 'Server error. Please try again later.';
        case 502:
        case 503:
        case 504:
          return 'Service temporarily unavailable. Please try again later.';
        default:
          return 'Something went wrong. Please try again.';
      }
    }

    // Handle network errors
    if (error?.request) {
      return 'Network error. Please check your connection and try again.';
    }

    // Handle timeout errors
    if (error?.code === 'ECONNABORTED' || error?.message?.includes('timeout')) {
      return 'Request timed out. Please try again.';
    }

    // Handle generic error messages
    if (error?.message) {
      const message = error.message;
      if (message.includes('Request failed with status code 400')) {
        return 'Invalid request. Please check your input and try again.';
      }
      if (message.includes('Request failed with status code 401')) {
        return 'Authentication failed. Please try again.';
      }
      if (message.includes('Request failed with status code 403')) {
        return 'Access denied. You don\'t have permission for this action.';
      }
      if (message.includes('Request failed with status code 404')) {
        return 'Resource not found. Please try again.';
      }
      if (message.includes('Request failed with status code 422')) {
        return 'Validation failed. Please check your input.';
      }
      if (message.includes('Request failed with status code 429')) {
        return 'Too many requests. Please wait a moment and try again.';
      }
      if (message.includes('Request failed with status code 500')) {
        return 'Server error. Please try again later.';
      }
      if (message.includes('Request failed with status code')) {
        return 'Something went wrong. Please try again.';
      }
    }

    // Default fallback
    return 'Something went wrong. Please try again.';
  };

  // Resend timer effect
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer(prev => prev - 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [resendTimer]);

  // Monitor otpSent state changes
  useEffect(() => {
    console.log('🔄 otpSent state changed to:', otpSent);
  }, [otpSent]);

  // Handler functions for child components
  const handleUserTypeSelection = (type: string) => {
    setUserType(type);
  };

  const handleNextFromStep1 = (selectedType?: string) => {
    console.log('handleNextFromStep1 called with selectedType:', selectedType, 'current userType:', userType);
    const typeToCheck = selectedType || userType;
    console.log('Type to check:', typeToCheck);
    
    if (!typeToCheck) {
      console.log('No type selected, showing error toast');
      toast({
        title: "Selection Required",
        description: "Please select a user type to continue",
        variant: "destructive"
      });
      return;
    }
    // If selectedType is provided, update the state
    if (selectedType && selectedType !== userType) {
      console.log('Updating userType from', userType, 'to', selectedType);
      setUserType(selectedType);
    }    
    setStep(2);
  };

  const handleBackFromStep2 = () => {
    // Reset mobile tracking when going back to step 1
    setOriginalMobile('');
    setAllowSendOTP(true);
    setStep(1);
  };

  const handleNextFromStep2 = () => {
    if (!otpSent) {
      toast({
        title: "OTP Required",
        description: "Please send and verify OTP to continue",
        variant: "destructive"
      });
      return;
    }
    goToHospitalStep();
  };

  // Entering the hospital step: start the contact number from the verified mobile, which the admin can change.
  const goToHospitalStep = () => {
    setHospital(prev => (prev.contact ? prev : { ...prev, contact: ValidationUtils.cleanMobileNumber(mobile) }));
    setStep(3);
  };

  const handleBackFromStep3 = () => {
    // Store the current mobile as original and disable send OTP
    setOriginalMobile(mobile);
    setAllowSendOTP(false);
    setStep(newOnboarding ? 1 : 2);
  };

  const handleNextFromStep3 = () => setStep(4);

  const handleNextFromStep4 = () => setStep(5);

  const handleBackFromStep4 = () => setStep(3);

  const handleBackFromStep5 = () => setStep(newOnboarding ? 3 : 4);

  // During sign-up, a hospital already on the account means an earlier attempt saved it but its answer never arrived.
  const hasSavedHospital = async (userId: string): Promise<boolean> => {
    const response = await axiosInstance.get(API_ENDPOINTS.HOSPITALS.GET_BY_USER_ID(userId), {
      validateStatus: status => !!status && [200, 204, 404].includes(status),
    });
    const data = response.data as { hospitalId?: string; hospitalID?: string } | undefined;
    return response.status === 200 && !!(data?.hospitalId ?? data?.hospitalID);
  };

  // Creates the hospital for the signed-in admin once. Returns false when it could not be created. In the old flow the caller carries on,
  // and the post-login hospital form picks it up, so a registration problem never strands a user who already has an account. The new
  // Step 3 stays on screen and offers "Try again".
  const registerHospitalOnce = async (userId: string, hospitalEmail: string): Promise<boolean> => {
    if (hospitalDone) return true;
    const incomplete = newOnboarding
      ? getMissingClinicDetails(hospital).length > 0
      : Object.keys(validateQuickHospital(hospital)).length > 0;
    if (incomplete) {
      setStep(newOnboarding || Object.keys(validateHospitalBasics(hospital)).length > 0 ? 3 : 4);
      toast({ title: 'Hospital details incomplete', description: 'Please complete the hospital details.', variant: 'destructive' });
      return false;
    }
    try {
      // New flow: never create a second hospital on "Try again" or after a reload.
      if (newOnboarding && (await hasSavedHospital(userId))) {
        setHospitalDone(true);
        return true;
      }
      const response = await hospitalApi.registerHospital({
        userId,
        name: hospital.name.trim(),
        type: hospital.type,
        registrationNumber: hospital.registrationNumber.trim(),
        email: hospitalEmail,
        // The new flow does not ask for a clinic contact: the verified mobile number is used.
        contact: newOnboarding ? ValidationUtils.cleanMobileNumber(mobile) : hospital.contact.trim(),
        alternateContact: '',
        website: '',
        location: hospital.location.trim(),
        city: hospital.city.trim(),
        state: hospital.state.trim(),
        country: hospital.country.trim(),
        pincode: hospital.pincode.trim(),
        timeZone: 'Asia/Kolkata',
        gstin: (hospital.gstin ?? '').trim() || undefined,
        latitude: hospital.latitude,
        longitude: hospital.longitude,
        referralCode: hospital.referralCode.trim() || undefined,
      });
      if (!response.success) throw new Error(response.message || 'Hospital registration failed');
      setHospitalDone(true);
      if (hospital.referralCode.trim()) {
        toast(response.referralCodeApplied
          ? { title: 'Referral Code Applied', description: response.referralCodeMessage || 'Referral code applied.' }
          : { title: 'Referral Code Not Applied', description: response.referralCodeMessage || 'This referral code could not be recognized.', variant: 'destructive' });
      }
      return true;
    } catch (error) {
      console.error('Hospital registration during sign-up failed:', error);
      if (newOnboarding) {
        setSecureError(getErrorMessage(error));
        return false;
      }
      toast({
        title: 'Account created, hospital not saved',
        description: `${getErrorMessage(error)} You can add the hospital details right after signing in.`,
        variant: 'destructive',
      });
      return false;
    }
  };

  // Map user type to role for API
  const getUserRole = (userType: string): string => {
    switch (userType) {
      case 'Admin Only':
        return 'Admin';
      case 'Doctor & Admin':
        return 'AdminDoctor';      
    }
  };

  const sendOTP = async () => {
    const cleanMobile = ValidationUtils.cleanMobileNumber(mobile);
    if (!cleanMobile) {
      toast({
        title: "Invalid Mobile",
        description: "Please enter a valid mobile number",
        variant: "destructive"
      });
      return;
    }

    try {
      // Step 1: Call register API first
      const role = getUserRole(userType);
      
      const signUpResponse = await registerMutation.mutateAsync({
        mobileNumber: cleanMobile,
        roles: role,
        ...(newOnboarding ? { fullName: fullName.trim() } : {})
      });

      console.log('📋 Full registration response:', signUpResponse);

      // Check if registration was successful
      if (!signUpResponse.success) {
        // New first step: a number that cannot be registered is explained on the screen, with what to do next.
        const block = newOnboarding ? getMobileBlock(signUpResponse.message) : null;
        if (block) {
          setMobileBlock(block);
          return;
        }
        throw new Error(signUpResponse.message || 'Registration failed');
      }
      if (newOnboarding) {
        setRegisteredRoles(prev => ({ ...prev, [cleanMobile]: prev[cleanMobile] ?? userType }));
      }
      
      // Nothing is stored in the auth store here: the mobile number is not verified yet. The session token and user id are saved only after
      // the OTP is verified below. (The server no longer issues a token at registration either.)
      if (signUpResponse.userId) {
        setLocalUserId(signUpResponse.userId);
      }    
      
      const otpResponse = await sendOTPMutation.mutateAsync({ mobileNumber: cleanMobile });
      console.log('✅ SendOTP API response:', otpResponse);

      if (otpResponse.devCode) {
        // Tester number on the Dev server: nothing is sent, the code is shown on the next step.
        toast({
          title: "Test number",
          description: "Nothing was sent. Your code is shown on the page."
        });
      } else if (!otpResponse.success || (!otpResponse.isWhatsappSent && !otpResponse.isEmailSent)) {
        // OTP delivery (WhatsApp/Email) can fail for infra reasons outside the user's control, but
        // the code is generated and stored server-side before delivery is even attempted — so
        // verification still works against that stored value. Don't block the step; just warn
        // that delivery failed and still move to the OTP-entry screen.
        // Note: the backend always returns success=true even when both channels fail to deliver
        // (so the stored OTP can still be retrieved for support), so isWhatsappSent/isEmailSent —
        // not success — are the real signal that something didn't arrive.
        console.warn('⚠️ OTP delivery failed, proceeding to verification step anyway:', otpResponse.message);
        toast({
          title: "Couldn't deliver the verification code",
          description: otpResponse.message || "We couldn't send the OTP via WhatsApp or Email, but you can still enter it below.",
          variant: "destructive"
        });
      } else if (!newOnboarding) {
        // The new first step has no success pop-ups: the screen itself shows that the code was sent.
        toast({
          title: "Registration & OTP Sent!",
          description: "Registration successful! Please check your mobile for the verification code"
        });
      }

      setOtpChannel(otpResponse.isWhatsappSent ? 'whatsapp' : otpResponse.isEmailSent ? 'email' : null);
      setOtpSent(true);
      setResendTimer(30);
      // Reset mobile tracking after successful OTP send
      setOriginalMobile('');
      setAllowSendOTP(true);
    } catch (error) {
      console.error('❌ Error in sendOTP flow:', error);
      toast({
        title: "Error",
        description: getErrorMessage(error),
        variant: "destructive"
      });
    }
  };

  const resendOTP = async () => {
    
    const cleanMobile = ValidationUtils.cleanMobileNumber(mobile);
    if (!cleanMobile) {
      toast({
        title: "Invalid Mobile",
        description: "Please enter a valid mobile number",
        variant: "destructive"
      });
      return;
    }

    try {
      
      const otpResponse = await sendOTPMutation.mutateAsync({ mobileNumber: cleanMobile });     
      
      if (!otpResponse.success) {
        throw new Error(otpResponse.message || 'Failed to resend OTP');
      }

      setOtpChannel(otpResponse.isWhatsappSent ? 'whatsapp' : otpResponse.isEmailSent ? 'email' : null);
      setResendTimer(30);

      if (otpResponse.devCode) {
        toast({ title: "Test number", description: "Nothing was sent. Your new code is shown on the page." });
      } else if (!newOnboarding) {
        toast({ title: "OTP Resent!", description: "Please check your mobile for the new verification code" });
      }
    } catch (error) {
      console.error('Error in resendOTP:', error);
      toast({
        title: "Error",
        description: getErrorMessage(error),
        variant: "destructive"
      });
    }
  };

  // `code` is given by the new first step, which verifies in the same keystroke that completes the OTP (before `otp` state updates).
  const verifyOTP = async (code?: string) => {

    if (verificationInProgressRef.current) {      
      return;
    }

    const cleanMobile = ValidationUtils.cleanMobileNumber(mobile);
    const cleanOtp = (code ?? otp).replace(/\D/g, '');

    if (!cleanOtp || cleanOtp.length !== 6) {     
      toast({
        title: "Invalid OTP",
        description: "Please enter a valid 6-digit OTP",
        variant: "destructive"
      });
      return;
    }    
    verificationInProgressRef.current = true;
    setIsVerifyingOTP(true);

    try {      
      // Step 3: Call verifyOTP API     
      const response = await verifyOTPMutation.mutateAsync({
        mobileNumber: cleanMobile,
        otp: cleanOtp
      });
      
      console.log('📋 Full OTP verification response:', response);   
      

      if (response.success) {
        // Store userId from verifyOTP response if available
        if (response.userId) {
          console.log('🔑 Storing userId from OTP verification:', response.userId);
          setUserId(response.userId);
          setLocalUserId(response.userId);
          console.log('🔍 After setUserId from OTP - userId from store:', getUserId());
        }
        
        // Store accessToken from verifyOTP response
        if (response.accessToken) {
          console.log('🔑 Storing accessToken from OTP verification:', response.accessToken);
          setToken(response.accessToken);
        }
        
        if (!newOnboarding) {
          toast({
            title: "OTP Verified!",
            description: "Mobile number verified successfully"
          });
        }
        setOtpVerified(true);
        goToHospitalStep();
      } else {
        throw new Error(response.message || 'OTP verification failed');
      }
    } catch (error) {      
      const errorMessage = getErrorMessage(error);
      setHasVerificationError(true);
      setVerificationErrorMessage(errorMessage);
      // The new first step shows the message under the OTP field, so no pop-up is needed.
      if (!newOnboarding) {
        toast({
          title: "OTP Verification Failed",
          description: errorMessage,
          variant: "destructive"
        });
      }
    } finally {
      setIsVerifyingOTP(false);
      verificationInProgressRef.current = false;
    }
  };

  const handleFinalStep = async () => {
    const userId = getUserId();
    console.log('🔍 handleFinalStep - userId from store:', userId);
    if (!userId) {
      toast({
        title: "Error",
        description: "User ID not found. Please try again from the beginning.",
        variant: "destructive"
      });
      return;
    }
  };

  const handleEmailPasswordSetup = async () => {
    const userId = getUserId();
    console.log('🔍 handleEmailPasswordSetup - userId from store:', userId);
    if (!userId) {
      toast({
        title: "Error",
        description: "User ID not found. Please try again from the beginning.",
        variant: "destructive"
      });
      return;
    }

    // Validate email before proceeding
    const trimmedEmail = email.trim();
    const emailError = ValidationUtils.validateEmail(trimmedEmail);
    if (emailError) {
      toast({
        title: "Invalid Email",
        description: emailError,
        variant: "destructive"
      });
      return;
    }

    // Validate password strength
    const trimmedPassword = password.trim();
    if (trimmedPassword) {
      const passwordValidation = ValidationUtils.validatePassword(trimmedPassword);
      if (!passwordValidation.isValid) {
        toast({
          title: "Invalid Password",
          description: passwordValidation.errors[0] || "Password does not meet requirements",
          variant: "destructive"
        });
        return;
      }
    }

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      toast({ title: 'Name required', description: 'Please enter your full name.', variant: 'destructive' });
      return;
    }

    setIsFinishing(true);
    try {
      const setPasswordData = {
        userId: userId,
        fullName: trimmedName,
        email: trimmedEmail,
        password: trimmedPassword
      };

      // Skip when an earlier attempt already saved the account (the server refuses to set the same email twice).
      const response = accountDone ? { success: true, message: '' } : await setPasswordMutation.mutateAsync(setPasswordData);
      
      if (response.success) {
        setAccountDone(true);
        await registerHospitalOnce(userId, trimmedEmail);
        clearRegistrationDraft();
        // Properly authenticate the user after successful registration
        const userRole = userType === 'Admin Only' ? 'Admin' : 'AdminDoctor';
        await signInNewUser(userId);

        toast({
          title: "Account Setup Complete!",
          description: "Your email and password have been set successfully"
        });
        onRegister(userRole); // Complete registration directly
      } else {
        throw new Error(response.message || 'Failed to set password');
      }
    } catch (error) {
      console.error('Error in handleEmailPasswordSetup:', error);
      toast({
        title: "Error",
        description: getErrorMessage(error),
        variant: "destructive"
      });
    } finally {
      setIsFinishing(false);
    }
  };

  const handleSkipEmailPassword = async () => {
    // Skip email/password setup and complete registration directly
    const userRole = userType === 'Admin Only' ? 'Admin' : 'AdminDoctor';
    const userId = getUserId();
    setIsFinishing(true);
    // The hospital details were already entered, so create it even when the email/password step is skipped (the hospital email is left empty).
    if (userId) await registerHospitalOnce(userId, email.trim());
    setIsFinishing(false);
    clearRegistrationDraft();
    if (userId) await signInNewUser(userId);
    onRegister(userRole);
  };

  // Signs the new account in and loads its hospital, doctor profile and permissions.
  const signInNewUser = async (userId: string) => {
    const token = getToken();
    if (!token) return;
    setAuthenticatedUser(userId, token);
    const hospitalResult = await fetchAndStoreHospitalMapping(userId);
    await fetchDoctorProfileIfMapped(userId, hospitalResult);

    // Fetch and store user permissions
    try {
      await fetchAndStoreUserPermissions(userId, token);
    } catch (error) {
      console.error('Failed to fetch permissions:', error);
      // Continue with registration even if permissions fetch fails
    }
  };

  // New Step 3: save the account, then the hospital. A failure keeps everything on screen with "Try again".
  const handleStart = async () => {
    const userId = getUserId();
    if (!userId) {
      setSecureError(t('onboarding.secure.sessionError'));
      return;
    }
    setSecureError('');
    setIsFinishing(true);
    try {
      // Skipped when an earlier attempt already saved the account (the server refuses to set the same email twice).
      if (!accountDone) {
        const response = await setPasswordMutation.mutateAsync({ userId, fullName: fullName.trim(), email: email.trim(), password });
        if (!response.success && !ACCOUNT_ALREADY_SAVED.test(response.message ?? '')) {
          throw new Error(response.message || 'Failed to set password');
        }
        setAccountDone(true);
      }
      if (await registerHospitalOnce(userId, email.trim())) setSetupDone(true);
    } catch (error) {
      console.error('Account setup failed:', error);
      setSecureError(getErrorMessage(error));
    } finally {
      setIsFinishing(false);
    }
  };

  // Show "ready" for a moment, then sign in and leave registration.
  useEffect(() => {
    if (!setupDone) return;
    const timer = setTimeout(async () => {
      const userId = getUserId();
      clearRegistrationDraft();
      if (userId) await signInNewUser(userId);
      onRegister(getUserRole(userType));
    }, 1400);
    return () => clearTimeout(timer);
    // Runs once, when saving has finished.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setupDone]);

  const handleSkip = async () => {
    const userId = getUserId();
    if (!userId) {
      toast({
        title: "Error",
        description: "User ID not found. Please try again from the beginning.",
        variant: "destructive"
      });
      return;
    }
  };

  // Determine current step content
  const renderCurrentStep = () => {
    switch (step) {
      case 1:
        return (
          <UserTypeSelection
            selectedType={userType}
            onSelectType={handleUserTypeSelection}
            onNext={handleNextFromStep1}
            isLoading={registerMutation.isPending || sendOTPMutation.isPending}
          />
        );
      case 2:
        console.log('🎨 Rendering step 2 with otpSent:', otpSent, 'mobile:', mobile, 'otp:', otp);
        return (
          <MobileVerification
            mobile={mobile}
            otp={otp}
            otpSent={otpSent}
            resendTimer={resendTimer}
            isLoading={registerMutation.isPending || sendOTPMutation.isPending || verifyOTPMutation.isPending}
            onMobileChange={handleMobileChange}
            onOtpChange={setOtp}
            onSendOTP={sendOTP}
            onResendOTP={resendOTP}
            onVerifyOTP={verifyOTP}
            onClearVerificationError={handleClearVerificationError}
            hasVerificationError={hasVerificationError}
            verificationErrorMessage={verificationErrorMessage}
            originalMobile={originalMobile}
            allowSendOTP={allowSendOTP}
            onBack={handleBackFromStep2}
            onNext={handleNextFromStep2}
          />
        );
      case 3:
        return (
          <HospitalBasicsStep
            data={hospital}
            onChange={patch => setHospital(prev => ({ ...prev, ...patch }))}
            onNext={handleNextFromStep3}
            onBack={handleBackFromStep3}
          />
        );
      case 4:
        return (
          <HospitalLocationStep
            data={hospital}
            onChange={patch => setHospital(prev => ({ ...prev, ...patch }))}
            onNext={handleNextFromStep4}
            onBack={handleBackFromStep4}
          />
        );
      case 5:
        return (
          <EmailPasswordSetup
            fullName={fullName}
            onFullNameChange={setFullName}
            email={email}
            password={password}
            isLoading={setPasswordMutation.isPending || isFinishing}
            onEmailChange={setEmail}
            onPasswordChange={setPassword}
            onComplete={handleEmailPasswordSetup}
            onSkip={handleSkipEmailPassword}
            onBack={handleBackFromStep5}
          />
        );

      default:
        return null;
    }
  };

  if (newOnboarding && step <= 2) {
    const clearOtpEntry = () => {
      setOtp('');
      handleClearVerificationError();
    };
    return (
      <OnboardingLayout
        key={step}
        currentStep={1}
        onBack={leaveToLogin}
        backLabel={t('onboarding.backToLogin')}
        backDisabled={registerMutation.isPending || sendOTPMutation.isPending || isVerifyingOTP}
        liveName={fullName.trim()}
      >
        <StepYou
          name={fullName}
          onNameChange={setFullName}
          treatsPatients={userType !== 'Admin Only'}
          onTreatsPatientsChange={on => setUserType(on ? 'Doctor & Admin' : 'Admin Only')}
          roleLocked={otpSent || otpVerified || !!registeredRoles[mobile]}
          mobile={mobile}
          onMobileChange={value => {
            handleMobileChange(value);
            setMobileBlock(null);
            // Going back to a number already registered here: show the role the server saved for it.
            if (registeredRoles[value]) setUserType(registeredRoles[value]);
          }}
          mobileBlock={mobileBlock}
          otp={otp}
          onOtpChange={value => {
            setOtp(value);
            handleClearVerificationError();
          }}
          otpSent={otpSent}
          otpChannel={otpChannel}
          otpError={hasVerificationError ? verificationErrorMessage : ''}
          verified={otpVerified}
          resendTimer={resendTimer}
          isSending={registerMutation.isPending || sendOTPMutation.isPending}
          isVerifying={isVerifyingOTP}
          onSendOtp={() => {
            clearOtpEntry();
            sendOTP();
          }}
          onVerifyOtp={verifyOTP}
          onResendOtp={() => {
            clearOtpEntry();
            resendOTP();
          }}
          onChangeNumber={() => {
            clearOtpEntry();
            setOtpSent(false);
            setResendTimer(0);
          }}
          onUseDifferentNumber={() => {
            setMobile('');
            setMobileBlock(null);
          }}
          onContinue={goToHospitalStep}
          onSignIn={leaveToLogin}
        />
      </OnboardingLayout>
    );
  }

  const goBack =
    step === 2 ? handleBackFromStep2 :
    step === 3 ? handleBackFromStep3 :
    step === 4 ? handleBackFromStep4 :
    step === 5 ? handleBackFromStep5 :
    undefined;

  const stepContent = (
    <div className="space-y-6">
      {/* Current Step Content */}
      {renderCurrentStep()}

      {/* Login Link */}
      <div className="text-center pt-4 border-t border-border">
        <p className="text-sm text-muted-foreground">
          Already have an account?{' '}
          <button
            onClick={leaveToLogin}
            className="text-primary hover:underline font-medium"
            disabled={registerMutation.isPending || sendOTPMutation.isPending || verifyOTPMutation.isPending || setPasswordMutation.isPending || isFinishing}
          >
            Sign in here
          </button>
        </p>
      </div>
    </div>
  );

  // New flow: Step 2 is the clinic screen (3) and Step 3 the password screen (5). A new key per screen makes every screen start at the top.
  if (newOnboarding) {
    const onSecure = step === 5;
    return (
      <OnboardingLayout
        key={step}
        currentStep={onSecure ? 3 : 2}
        onBack={onSecure ? handleBackFromStep5 : handleBackFromStep3}
        backLabel={t('onboarding.back')}
        backDisabled={isFinishing || setupDone}
        liveName={[fullName.trim(), hospital.name.trim()].filter(Boolean).join(' · ')}
      >
        {!onSecure ? (
          <StepClinic
            data={hospital}
            onChange={patch => setHospital(prev => ({ ...prev, ...patch }))}
            treatsPatients={userType !== 'Admin Only'}
            onContinue={() => setStep(5)}
          />
        ) : setupDone ? (
          <SetupDone />
        ) : (
          <StepSecure
            mobile={mobile}
            email={email}
            onEmailChange={setEmail}
            accountSaved={accountDone}
            password={password}
            onPasswordChange={setPassword}
            confirmPassword={confirmPassword}
            onConfirmPasswordChange={setConfirmPassword}
            referralCode={hospital.referralCode}
            onReferralCodeChange={referralCode => setHospital(prev => ({ ...prev, referralCode }))}
            inviteCode={inviteCode}
            isSaving={isFinishing}
            error={secureError}
            onStart={handleStart}
          />
        )}
      </OnboardingLayout>
    );
  }

  return (
    <RegistrationLayout
      currentStep={step}
      onBack={goBack}
      onSwitchToLogin={leaveToLogin}
    >
      {stepContent}
    </RegistrationLayout>
  );
};