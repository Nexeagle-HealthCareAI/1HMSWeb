import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { SecureLogin, type LoginNotice } from '@/features/auth/components/SecureLogin';
import { Registration } from '@/features/auth/components/Registration';
import { useIsAuthenticated } from '@/store';
import { useAuthStore } from '@/store/authStore';
import { getLandingPath } from '@/config/landing';
import { hasSignupDraft, loadValidRegistrationDraft } from '@/features/auth/services/registrationDraft';
import { isNewOnboardingEnabled } from '@/features/auth/config/onboardingFlag';
import { getInviteCode } from '@/features/auth/components/onboarding/StepSecure';

type AppState = 'login' | 'register';

const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthenticated = useIsAuthenticated();
  // Reopen registration where it was left when the page reloaded after the mobile was verified. An invite link opens registration too.
  const [currentState, setCurrentState] = useState<AppState>(() => {
    const invited = !isAuthenticated && isNewOnboardingEnabled() && !!getInviteCode();
    // The new sign-up keeps its own same-tab draft (nothing is on the server before the last step).
    const resumeNew = !isAuthenticated && isNewOnboardingEnabled() && hasSignupDraft();
    return loadValidRegistrationDraft() || invited || resumeNew ? 'register' : 'login';
  });
  // Set when sign-up finds the account already created: the login page then opens with the number filled in and a line of explanation.
  const [loginNotice, setLoginNotice] = useState<LoginNotice | null>(null);


  // Where to send the user once signed in: the page they originally asked for, else the landing
  // page resolved from their granted permissions (config/landing.ts). A user with no permitted
  // board goes to "/" which renders the "no access" screen (never a silent logout).
  const goAfterAuth = () => {
    const store = useAuthStore.getState();
    const intendedPath = location.state?.from?.pathname;
    if (intendedPath && intendedPath !== '/') {
      navigate(intendedPath);
      return;
    }
    const target = getLandingPath(store.getUserRoles(), store.getPermissions(), window.innerWidth < 1024);
    navigate(target ?? '/');
  };

  // Redirect already-authenticated visitors to their landing page.
  useEffect(() => {
    if (isAuthenticated && currentState === 'login') {
      goAfterAuth();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, currentState, navigate, location.state]);

  const handleLogin = (userRole?: string) => {
    if (userRole) {
      useAuthStore.getState().setUserRole(userRole);
    }
    goAfterAuth();
  };

  const handleRegister = (userRole?: string) => {
    if (userRole) {
      useAuthStore.getState().setUserRole(userRole);
    }
    goAfterAuth();
  };

  const renderCurrentView = () => {
    switch (currentState) {
      case 'login':
        return (
          <SecureLogin
            onLogin={handleLogin}
            onSwitchToRegister={() => {
              setLoginNotice(null);
              setCurrentState('register');
            }}
            notice={loginNotice}
          />
        );
      case 'register':
        return (
          <Registration
            onRegister={handleRegister}
            onSwitchToLogin={notice => {
              setLoginNotice(notice ?? null);
              setCurrentState('login');
            }}
          />
        );     
      default:
        return (
          <SecureLogin
            onLogin={handleLogin}
            onSwitchToRegister={() => setCurrentState('register')}
          />
        );
    }
  };

  return renderCurrentView();
};

export default LoginPage;
