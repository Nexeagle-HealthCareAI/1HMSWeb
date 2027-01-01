import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useIsAuthenticated, useAuthLoading, useAuthStore } from '@/store';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { MainLayout } from '@/components/layout/MainLayout';
import { RouteGuard } from '@/components/guards/RouteGuard';
import { getRequiredPermissions } from '@/config/boardAccess';
import { getLandingPath } from '@/config/landing';
import NoAccessPage from '@/components/shared/NoAccessPage';

// Role-based landing: resolved from the user's granted permissions (config/landing.ts), so every
// seeded role (incl. Pharmacist / Lab Technician / Coordinator) lands on a page it can open. A user
// with no permitted board sees a "no access" screen instead of being silently logged out.
const RoleBasedRedirect = () => {
  const store = useAuthStore.getState();
  const target = getLandingPath(store.getUserRoles(), store.getPermissions(), window.innerWidth < 1024);
  if (target) return <Navigate to={target} replace />;
  // A login with no role is for the person's own leave and attendance.
  return store.getUserRoles().length === 0 ? <Navigate to="/my-hr" replace /> : <NoAccessPage />;
};

// Lazy load pages for better performance


const SubscriptionPage = lazy(() => import('@/features/subscription/pages/SubscriptionPage').then(m => ({ default: m.SubscriptionPage })));
const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage').then(module => ({ default: module.default })));
const MagicLoginPage = lazy(() => import('@/features/auth/pages/MagicLoginPage').then(module => ({ default: module.default })));
const AdminDashboard = lazy(() => import('@/features/dashboard/components/AdminDashboard').then(module => ({ default: module.AdminDashboard })));
// DEV-ONLY: unauthenticated mobile-UI preview harness for the Admin dashboard (see route below).
const AdminDashboardPreview = lazy(() => import('@/features/dashboard/pages/AdminDashboardPreview').then(module => ({ default: module.default })));
const AdminConfigModule = lazy(() => import('@/features/dashboard/components/AdminConfigModule').then(module => ({ default: module.AdminConfigModule })));
const IpdWorkflowApp = lazy(() => import('@/features/ipd-redesign/IpdWorkflowApp').then(module => ({ default: module.default })));
// DEV-ONLY: unauthenticated mobile-UI preview harnesses for IPD screens (see routes below).
const IpdDashboardPreview = lazy(() => import('@/features/ipd-redesign/pages/IpdDashboardPreview').then(module => ({ default: module.default })));
const BedBoardPreview = lazy(() => import('@/features/ipd-redesign/pages/BedBoardPreview').then(module => ({ default: module.default })));
const KpiDashboardPreview = lazy(() => import('@/features/ipd-redesign/pages/KpiDashboardPreview').then(module => ({ default: module.default })));
const AdmitPatientPreview = lazy(() => import('@/features/ipd-redesign/pages/AdmitPatientPreview').then(module => ({ default: module.default })));
const PatientWorkspacePreview = lazy(() => import('@/features/ipd-redesign/pages/PatientWorkspacePreview').then(module => ({ default: module.default })));
const IpdMobileReview = lazy(() => import('@/features/ipd-redesign/pages/IpdMobileReview').then(module => ({ default: module.default })));
const ConsultantLedgerPreview = lazy(() => import('@/features/ipd-redesign/pages/ConsultantLedgerPreview').then(module => ({ default: module.default })));
const ReferredAdmissionsPreview = lazy(() => import('@/features/ipd-redesign/pages/ReferredAdmissionsPreview').then(module => ({ default: module.default })));
const IpdPatientWorkspacePage = lazy(() => import('@/features/ipd-redesign/pages/IpdPatientWorkspacePage').then(module => ({ default: module.default })));
const InventoryManagementPage = lazy(() => import('@/features/ipd-redesign/pages/InventoryManagementPage').then(module => ({ default: module.default })));
const OtBoardPage = lazy(() => import('@/features/ipd-redesign/pages/OtBoardPage').then(module => ({ default: module.default })));
const IcuBoardPage = lazy(() => import('@/features/ipd-redesign/pages/IcuBoardPage').then(module => ({ default: module.default })));
const NursingStationPage = lazy(() => import('@/features/ipd-redesign/pages/NursingStationPage').then(module => ({ default: module.default })));
const ClinicalDashboard = lazy(() => import('@/features/doctor/components/DocBoard').then(module => ({ default: module.ClinicalDashboard })));
// DEV-ONLY: unauthenticated mobile-UI preview harness for the Doc Board (see route below).
const DocBoardPreview = lazy(() => import('@/features/doctor/pages/DocBoardPreview').then(module => ({ default: module.default })));
const PatientProfilePagePreview = lazy(() => import('@/features/patient/pages/PatientProfilePagePreview').then(module => ({ default: module.default })));
const AppointmentDashboard = lazy(() => import('@/features/appointment/components/AppointmentDashboard').then(module => ({ default: module.AppointmentDashboard })));
const AppointmentBooking = lazy(() => import('@/features/appointment/components/AppointmentBooking').then(module => ({ default: module.AppointmentBooking })));

const HealthWikiInboxPage = lazy(() => import('@/features/healthWiki/pages/HealthWikiInboxPage'));
const HealthWikiTopicsPage = lazy(() => import('@/features/healthWiki/pages/HealthWikiTopicsPage'));
const HealthWikiArticlePage = lazy(() => import('@/features/healthWiki/pages/HealthWikiArticlePage'));
// DEV-ONLY: unauthenticated Health Wiki preview with example data (see route below).
const HealthWikiPreview = lazy(() => import('@/features/healthWiki/pages/HealthWikiPreview'));
const DoctorCalendar = lazy(() => import('@/features/doctor-calendar/DoctorCalendarPage').then(module => ({ default: module.DoctorCalendarPage })));
const ProfilePage = lazy(() => import('@/features/profile/components/ProfilePage').then(module => ({ default: module.ProfilePage })));

const TokenDetailsPage = lazy(() => import('@/features/appointment/pages/TokenDetailsPage').then(module => ({ default: module.default })));
const NotFoundPage = lazy(() => import('@/components/shared/NotFoundPage').then(module => ({ default: module.default })));
const PrescriptionVerificationPage = lazy(() => import('@/features/patient/pages/PrescriptionVerificationPage').then(module => ({ default: module.default })));
const ClaimsListPage = lazy(() => import('@/features/claims/pages/ClaimsListPage').then(module => ({ default: module.ClaimsListPage })));
const NewClaimPage = lazy(() => import('@/features/claims/pages/NewClaimPage').then(module => ({ default: module.NewClaimPage })));
const ValidatingPage = lazy(() => import('@/features/claims/pages/ValidatingPage').then(module => ({ default: module.ValidatingPage })));
const ClaimCasePage = lazy(() => import('@/features/claims/pages/ClaimCasePage').then(module => ({ default: module.ClaimCasePage })));
const DiscoveryPage = lazy(() => import('@/features/claims/pages/DiscoveryPage').then(module => ({ default: module.DiscoveryPage })));
const ClaimsSettingsPage = lazy(() => import('@/features/claims/pages/ClaimsSettingsPage').then(module => ({ default: module.ClaimsSettingsPage })));
const PayerConfigPage = lazy(() => import('@/features/claims/pages/PayerConfigPage').then(module => ({ default: module.PayerConfigPage })));
const SettingsPage = lazy(() => import('@/features/settings/pages/SettingsPage').then(module => ({ default: module.SettingsPage })));

// Patient routes
const PatientsPage = lazy(() => import('@/features/patient/components/PatientsPage').then(module => ({ default: module.PatientsPage })));
const ChainManagement = lazy(() => import('@/features/hospital/components/ChainManagement').then(module => ({ default: module.ChainManagement })));
const AbdmDashboard = lazy(() => import('@/features/abdm/components/AbdmDashboard').then(module => ({ default: module.AbdmDashboard })));
const LeadGenerationPage = lazy(() => import('@/features/leads/pages/LeadGenerationPage').then(module => ({ default: module.LeadGenerationPage })));
const PatientProfilePage = lazy(() => import('@/features/patient/pages/PatientProfilePage').then(module => ({ default: module.PatientProfilePage })));
const BillingPage = lazy(() => import('@/features/billing/pages/BillingPage').then(module => ({ default: module.BillingPage })));
const BillingDashboard = lazy(() => import('@/features/billing/pages/BillingDashboard').then(module => ({ default: module.BillingDashboard })));
// DEV-ONLY: unauthenticated mobile-UI preview harness for the Billing dashboard (see route below).
const BillingDashboardPreview = lazy(() => import('@/features/billing/pages/BillingDashboardPreview').then(module => ({ default: module.default })));
const BillingLedgerPreview = lazy(() => import('@/features/billing/pages/BillingLedgerPreview').then(module => ({ default: module.default })));
const PrintPreviewPage = lazy(() => import('@/features/billing/pages/PrintPreviewPage').then(module => ({ default: module.PrintPreviewPage })));
const EncounterBillingPage = lazy(() => import('@/features/billing/pages/EncounterBillingPage').then(module => ({ default: module.default })));
const PathologyDashboard = lazy(() => import('@/features/pathology/components/PathologyDashboard').then(module => ({ default: module.PathologyDashboard })));
const PathologyOrderDetailPage = lazy(() => import('@/features/pathology/pages/PathologyOrderDetailPage').then(module => ({ default: module.default })));
const PharmacyRetailDashboard = lazy(() => import('@/features/pharmacy/components/PharmacyRetailDashboard').then(module => ({ default: module.PharmacyRetailDashboard })));
const HrDashboardPage = lazy(() => import('@/features/hr/pages/HrDashboardPage').then(module => ({ default: module.HrDashboardPage })));
const ChatPage = lazy(() => import('@/features/chat/pages/ChatPage').then(module => ({ default: module.ChatPage })));
const MyHrPage = lazy(() => import('@/features/hr/pages/MyHrPage').then(module => ({ default: module.MyHrPage })));


// Loading component for lazy routes
const RouteLoadingSpinner = () => (
  <div className="min-h-screen flex items-center justify-center bg-gradient-subtle">
    <div className="text-center space-y-4">
      <LoadingSpinner size="lg" />
      <p className="text-muted-foreground">Loading page...</p>
    </div>
  </div>
);

export const AppRoutes: React.FC = () => {
  const isAuthenticated = useIsAuthenticated();
  const isLoading = useAuthLoading();
  const { isTokenValid, logout } = useAuthStore();

  // Note: We don't automatically clear invalid tokens on app startup
  // Authentication state is preserved across browser refreshes
  // Users will only be logged out when they explicitly logout or when token expires during active session

  // Check if user is authenticated - on refresh, we trust the persisted state
  // Only validate token during active sessions, not on page refresh
  const isActuallyAuthenticated = isAuthenticated;



  // Show loading spinner while checking authentication
  // Temporarily disable loading check to fix login issue
  // if (isLoading === true) {
  //   return (
  //     <div className="min-h-screen flex items-center justify-center bg-gradient-subtle">
  //       <div className="text-center space-y-4">
  //         <LoadingSpinner size="lg" />
  //         <p className="text-muted-foreground">Checking authentication...</p>
  //       </div>
  //     </div>
  //   );
  // }

  return (
    <Suspense fallback={<RouteLoadingSpinner />}>
      <Routes>
        {/* Token View - Publicly accessible */}
        <Route
          path="/token-view"
          element={<TokenDetailsPage />}
        />

        {/* DEV-ONLY: unauthenticated IPD dashboard preview for mobile-UI iteration. */}
        {import.meta.env.DEV && (
          <Route
            path="/ipd-preview"
            element={
              <MainLayout>
                <IpdDashboardPreview />
              </MainLayout>
            }
          />
        )}

        {/* DEV-ONLY: unauthenticated Bed Board preview for mobile-UI iteration. */}
        {import.meta.env.DEV && (
          <Route
            path="/bedboard-preview"
            element={
              <MainLayout>
                <BedBoardPreview />
              </MainLayout>
            }
          />
        )}

        {/* DEV-ONLY: unauthenticated KPI Dashboard preview for mobile-UI iteration. */}
        {import.meta.env.DEV && (
          <Route
            path="/kpi-preview"
            element={
              <MainLayout>
                <KpiDashboardPreview />
              </MainLayout>
            }
          />
        )}

        {/* DEV-ONLY: unauthenticated Admit Patient sheet preview for mobile-UI iteration. */}
        {import.meta.env.DEV && (
          <Route path="/admit-preview" element={<AdmitPatientPreview />} />
        )}

        {/* DEV-ONLY: unauthenticated Patient Workspace preview for mobile-UI iteration. */}
        {import.meta.env.DEV && (
          <Route
            path="/workspace-preview"
            element={
              <MainLayout>
                <PatientWorkspacePreview />
              </MainLayout>
            }
          />
        )}

        {/* DEV-ONLY: Consultant Ledger + Referred Admissions previews for mobile-UI iteration. */}
        {import.meta.env.DEV && (
          <Route
            path="/ledger-preview"
            element={
              <MainLayout>
                <ConsultantLedgerPreview />
              </MainLayout>
            }
          />
        )}
        {import.meta.env.DEV && (
          <Route
            path="/referrals-preview"
            element={
              <MainLayout>
                <ReferredAdmissionsPreview />
              </MainLayout>
            }
          />
        )}

        {/* DEV-ONLY: unauthenticated Billing dashboard preview for mobile-UI iteration. */}
        {import.meta.env.DEV && (
          <Route
            path="/billing-preview"
            element={
              <MainLayout>
                <BillingDashboardPreview />
              </MainLayout>
            }
          />
        )}

        {/* DEV-ONLY: unauthenticated Billing Ledger ("+ New Bill") preview for mobile-UI iteration. */}
        {import.meta.env.DEV && (
          <Route
            path="/billing-ledger-preview"
            element={
              <MainLayout>
                <BillingLedgerPreview />
              </MainLayout>
            }
          />
        )}

        {/* DEV-ONLY: unauthenticated Admin dashboard preview for mobile-UI iteration. */}
        {import.meta.env.DEV && (
          <Route
            path="/admin-preview"
            element={
              <MainLayout>
                <AdminDashboardPreview />
              </MainLayout>
            }
          />
        )}

        {/* DEV-ONLY: unauthenticated Doc Board preview for mobile-UI iteration. */}
        {import.meta.env.DEV && (
          <Route
            path="/docboard-preview"
            element={
              <MainLayout>
                <DocBoardPreview />
              </MainLayout>
            }
          />
        )}

        {/* DEV-ONLY: unauthenticated Health Wiki preview with example data, for UI iteration. */}
        {import.meta.env.DEV && (
          <Route
            path="/health-wiki-preview/*"
            element={
              <MainLayout>
                <HealthWikiPreview />
              </MainLayout>
            }
          />
        )}

        {/* DEV-ONLY: unauthenticated prescription-writing (patient profile) preview for mobile-UI iteration. */}
        {import.meta.env.DEV && (
          <Route
            path="/rx-preview"
            element={
              <MainLayout>
                <PatientProfilePagePreview />
              </MainLayout>
            }
          />
        )}

        {/* DEV-ONLY: one-page mobile review gallery embedding every IPD preview in a phone frame. */}
        {import.meta.env.DEV && (
          <Route path="/ipd-mobile-review" element={<IpdMobileReview />} />
        )}

        <Route
          path="/login"
          element={
            isActuallyAuthenticated ? (
              <RoleBasedRedirect />
            ) : (
              <LoginPage />
            )
          }
        />

        {/* One-tap sign-in link from WhatsApp/email notifications -- public: it establishes the session. */}
        <Route path="/magic-login" element={<MagicLoginPage />} />

        {/* Print Preview Route - Public or Protected? usually protected but lets keep open for iframe/window access simplicity or protect appropriately */}
        <Route
          path="/print-preview"
          element={
            <RouteGuard requiredPermissions={getRequiredPermissions('/print-preview')}>
              <PrintPreviewPage />
            </RouteGuard>
          }
        />

        {/* Verification Route - Public */}
        <Route
          path="/verify/:appointmentId"
          element={<PrescriptionVerificationPage />}
        />

        <Route
          path="/404"
          element={<NotFoundPage />}
        />

        {/* Root Route */}
        <Route
          path="/"
          element={
            isActuallyAuthenticated ? (
              <RoleBasedRedirect />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

          <Route
            path="/pharmacy-retail"
            element={
              <MainLayout>
                <RouteGuard requiredPermissions={getRequiredPermissions('/pharmacy-retail')}>
                  <PharmacyRetailDashboard />
                </RouteGuard>
              </MainLayout>
            }
          />

        {/* Protected Routes - Require Authentication */}
        {isActuallyAuthenticated ? (
          <>
            {/* Admin Route */}
            <Route
              path="/admin"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/admin')}>
                  <MainLayout>
                    <AdminDashboard />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/configuration"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/configuration')}>
                  <MainLayout>
                    <AdminConfigModule />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/claims"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/claims')}>
                  <MainLayout>
                    <ClaimsListPage />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/claims/new"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/claims/new')}>
                  <MainLayout>
                    <NewClaimPage />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/claims/discover"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/claims/discover')}>
                  <MainLayout>
                    <DiscoveryPage />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/claims/:id/validating"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/claims/:id/validating')}>
                  <MainLayout>
                    <ValidatingPage />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/claims/:id"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/claims/:id')}>
                  <MainLayout>
                    <ClaimCasePage />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/claims/settings"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/claims/settings')}>
                  <MainLayout>
                    <ClaimsSettingsPage />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/claims/settings/payers"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/claims/settings/payers')}>
                  <MainLayout>
                    <PayerConfigPage />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/settings"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/settings')}>
                  <MainLayout>
                    <SettingsPage />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/subscription"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/subscription')}>
                  <MainLayout>
                    <SubscriptionPage />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/chain"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/chain')}>
                  <MainLayout>
                    <ChainManagement />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/abdm"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/abdm')}>
                  <MainLayout>
                    <AbdmDashboard />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/leads"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/leads')}>
                  <MainLayout>
                    <LeadGenerationPage />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/ipd-workspace"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/ipd-workspace')}>
                  <MainLayout>
                    <IpdWorkflowApp />
                  </MainLayout>
                </RouteGuard>
              }
            />

            <Route
              path="/ipd-workspace/patient/:id"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/ipd-workspace/patient/:id')}>
                  <MainLayout>
                    <IpdPatientWorkspacePage />
                  </MainLayout>
                </RouteGuard>
              }
            />

            <Route
              path="/inventory"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/inventory')}>
                  <MainLayout>
                    <InventoryManagementPage />
                  </MainLayout>
                </RouteGuard>
              }
            />

            <Route
              path="/pathology"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/pathology')}>
                  <MainLayout>
                    <PathologyDashboard />
                  </MainLayout>
                </RouteGuard>
              }
            />

            <Route
              path="/pathology/orders/:orderId"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/pathology/orders/:orderId')}>
                  <MainLayout>
                    <PathologyOrderDetailPage />
                  </MainLayout>
                </RouteGuard>
              }
            />

            <Route
              path="/ot-board"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/ot-board')}>
                  <MainLayout>
                    <OtBoardPage />
                  </MainLayout>
                </RouteGuard>
              }
            />

            <Route
              path="/icu-board"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/icu-board')}>
                  <MainLayout>
                    <IcuBoardPage />
                  </MainLayout>
                </RouteGuard>
              }
            />

            <Route
              path="/nursing-station"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/nursing-station')}>
                  <MainLayout>
                    <NursingStationPage />
                  </MainLayout>
                </RouteGuard>
              }
            />

            {/* Clinical Dashboard Route - Restricted to Doctor and AdminDoctor roles */}
            <Route
              path="/dashboard"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/dashboard')}>
                  <MainLayout>
                    <ClinicalDashboard />
                  </MainLayout>
                </RouteGuard>
              }
            />

            {/* Doctor Calendar Route - Doctor manages their own; Admin/AdminDoctor/Receptionist can manage any doctor's availability */}
            <Route
              path="/calendar"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/calendar')}>
                  <MainLayout>
                    <DoctorCalendar />
                  </MainLayout>
                </RouteGuard>
              }
            />

            {/* Health Wiki - articles waiting for this doctor's medical review, and the ones they approved */}
            <Route
              path="/health-wiki"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/health-wiki')}>
                  <MainLayout>
                    <HealthWikiInboxPage />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/health-wiki/topics"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/health-wiki/topics')}>
                  <MainLayout>
                    <HealthWikiTopicsPage />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/health-wiki/:slug"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/health-wiki/x')}>
                  <MainLayout>
                    <HealthWikiArticlePage />
                  </MainLayout>
                </RouteGuard>
              }
            />

            {/* Redirect /docboard to /dashboard for consistency */}
            <Route
              path="/docboard"
              element={<Navigate to="/dashboard" replace />}
            />

            {/* Appointment Routes - Accessible to Admin, AdminDoctor, Receptionist, and Nurse roles */}
            <Route
              path="/appointment-dashboard"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/appointment-dashboard')}>
                  <MainLayout>
                    <AppointmentDashboard />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/appointment-booking"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/appointment-booking')}>
                  <MainLayout>
                    <AppointmentBooking />
                  </MainLayout>
                </RouteGuard>
              }
            />

            {/* Profile Routes */}
            <Route
              path="/profile"
              element={
                <RouteGuard>
                  <MainLayout>
                    <ProfilePage onBack={() => window.history.back()} />
                  </MainLayout>
                </RouteGuard>
              }
            />


            {/* Patient Routes - Restricted to Admin and AdminDoctor roles */}
            <Route
              path="/patients"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/patients')}>
                  <MainLayout>
                    <PatientsPage />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/patient/:patientId"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/patient/:patientId')}>
                  <MainLayout>
                    <PatientProfilePage />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/patient/new"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/patient/new')}>
                  <MainLayout>
                    <PatientProfilePage />
                  </MainLayout>
                </RouteGuard>
              }
            />

            {/* Billing Route - Restricted to Admin and AdminDoctor roles */}
            {/* Billing Route - Restricted to Admin and AdminDoctor roles */}
            <Route
              path="/billing"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/billing')}>
                  <MainLayout>
                    <BillingDashboard />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/billing/ledger"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/billing/ledger')}>
                  <MainLayout>
                    <BillingPage />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/billing/:appointmentId"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/billing/:appointmentId')}>
                  <MainLayout>
                    <BillingPage />
                  </MainLayout>
                </RouteGuard>
              }
            />
            <Route
              path="/billing/encounter/:encounterId"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/billing/encounter/:encounterId')}>
                  <MainLayout>
                    <EncounterBillingPage />
                  </MainLayout>
                </RouteGuard>
              }
            />


            {/* 1HR Suite — Hospital Workforce Management */}
            <Route
              path="/hr"
              element={
                <RouteGuard requiredPermissions={getRequiredPermissions('/hr')}>
                  <MainLayout>
                    <HrDashboardPage />
                  </MainLayout>
                </RouteGuard>
              }
            />

            {/* Team chat: everyone who signs in */}
            <Route
              path="/chat"
              element={
                <RouteGuard>
                  <MainLayout>
                    <ChatPage />
                  </MainLayout>
                </RouteGuard>
              }
            />

            {/* My leave and attendance: everyone who signs in, doctors and HR managers included */}
            <Route
              path="/my-hr"
              element={
                <RouteGuard>
                  <MainLayout>
                    <MyHrPage />
                  </MainLayout>
                </RouteGuard>
              }
            />

          </>
        ) : null}

        {/* Catch-all route - show 404 page */}
        <Route
          path="*"
          element={<NotFoundPage />}
        />
      </Routes>
    </Suspense >
  );
};
