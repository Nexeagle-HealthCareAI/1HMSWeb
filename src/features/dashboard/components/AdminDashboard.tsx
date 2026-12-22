import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';

import { CityMap } from './CityMap';
import {
  Users,
  Calendar,
  DollarSign,
  Star,
  TrendingUp,
  TrendingDown,
  Activity,
  Clock,
  UserCheck,
  FileText,
  Download,
  Search,
  Filter,
  Bell,
  Settings,
  LogOut,
  MoreVertical,
  Eye,
  Building2,
  Map as MapIcon,
  Stethoscope,
  PieChart,
  Shield,
  CreditCard,
  BarChart3,
  Cog,
  ShieldCheck,
  X,
  User,
  CheckCircle2,
  ArrowRight,
  Ban,
  MessageSquare,
  LayoutDashboard,
  Receipt,
  Copy,
  IndianRupee,
  Sparkles,
  MapPinned,
} from 'lucide-react';
import {
  UserManagementModule,
  PatientManagementModule,
} from './index';
// Removed ProfileCompletionBanner from Admin panel
import { useHospitalApi } from '@/hooks/useApi';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { SystemConfigModule } from './SystemConfigModule';
// import { BillingDashboard } from '@/features/billing/pages/BillingDashboard';
import { LapsedPatientsPanel } from './LapsedPatientsPanel';
import { GrowthCurveCard } from './GrowthCurveCard';
import { CatchmentPage } from '../catchment/CatchmentPage';
import { ClinicalBoard } from '@/features/analytics/components/ClinicalBoard';
import { GrowthBoard } from '@/features/analytics/components/GrowthBoard';
import { DecisionSupportPill } from '@/features/analytics/components/analyticsUi';

// Old links to the analytics board (?view=growth / ?view=clinical) open the matching tab.
const VIEW_FROM_QUERY: Record<string, string> = { growth: 'dashboard', clinical: 'ai-predictive-analysis', catchment: 'catchment' };





export const AdminDashboard = () => {

  const { toast } = useToast();
  const { t } = useTranslation();
  const hospitalId = useAuthStore(state => state.hospitalId) ?? '';
  // Fix: Ensure setCurrentView is defined
  const [dateFilter, setDateFilter] = useState('today');
  const [searchTerm, setSearchTerm] = useState('');
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [currentView, setCurrentView] = useState<string>((location.state as any)?.view || VIEW_FROM_QUERY[searchParams.get('view') ?? ''] || 'dashboard');

  useEffect(() => {
    if ((location.state as any)?.view) {
      setCurrentView((location.state as any).view);
    }
  }, [location.state]);
  const [showSetupDialog, setShowSetupDialog] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [regulatoryBannerDismissed, setRegulatoryBannerDismissed] = useState(() => {
    return localStorage.getItem(`regulatory_banner_dismissed_${hospitalId}`) === 'true';
  });

  const [showHospitalRegistrationDialog, setShowHospitalRegistrationDialog] = useState(false);

  // Fetch hospital profile status and compute completion from API
  const {
    data: hospitalData,
    isLoading: hospitalLoading,
    isFetching: hospitalFetching,
    isError: hospitalError
  } = useHospitalApi.getHospitalById(hospitalId);
  const hospitalScore = hospitalData?.profileStatus?.profileCompletionPercent ?? 0;
  const isBasicInfoComplete = hospitalData?.profileStatus?.isBasicInfoComplete ?? false;
  const isLocationInfoComplete = hospitalData?.profileStatus?.isLocationInfoComplete ?? false;
  const isContactInfoComplete = hospitalData?.profileStatus?.isContactInfoComplete ?? false;
  const accessUnlocked = isBasicInfoComplete && isLocationInfoComplete; // allow admin access if both true
  const hasCompletedHospitalProfileFetch = !!hospitalId && !hospitalLoading && !hospitalFetching;

  const userRole = useAuthStore(state => state.userRole) ?? 'Admin';
  const hospitalAccessRestricted = useAuthStore(state => state.hospitalAccessRestricted);
  const hospitalAccessMessage = useAuthStore(state => state.hospitalAccessMessage);
  const setHospitalAccessRestriction = useAuthStore(state => state.setHospitalAccessRestriction);
  const isAdminRole = userRole === 'Admin' || userRole === 'AdminDoctor';
  const shouldShowPopupForIncompleteProfile = hasCompletedHospitalProfileFetch && hospitalScore < 100;
  const shouldShowPopupForMissingHospital = isAdminRole && hospitalAccessRestricted && (!hospitalId || (!hospitalData && (hospitalError || hasCompletedHospitalProfileFetch)));
  const shouldShowHospitalPopup = !bannerDismissed && (shouldShowPopupForIncompleteProfile || shouldShowPopupForMissingHospital);
  const dashboardRootRef = useRef<HTMLDivElement | null>(null);

  const isRegulatoryDataMissing = !!hospitalData && (!hospitalData.gstin || !hospitalData.pan || !hospitalData.nabhNumber);
  const shouldShowRegulatoryBanner = !regulatoryBannerDismissed && isRegulatoryDataMissing && isAdminRole;

  const handleDismissRegulatoryBanner = () => {
    setRegulatoryBannerDismissed(true);
    localStorage.setItem(`regulatory_banner_dismissed_${hospitalId}`, 'true');
  };

  // Show Hospital Registration Dialog when admin lands on admin board and hospital is not 100% complete
  useEffect(() => {
    if (shouldShowHospitalPopup) {
      setShowHospitalRegistrationDialog(true);
    }
  }, [shouldShowHospitalPopup]);

  useEffect(() => {
    if (!hasCompletedHospitalProfileFetch) return;
    if (hospitalScore >= 100) {
      if (hospitalAccessRestricted) {
        setHospitalAccessRestriction(false, null);
      }
      if (showHospitalRegistrationDialog) {
        setShowHospitalRegistrationDialog(false);
      }
      if (!bannerDismissed) {
        setBannerDismissed(true);
      }
    }
  }, [hasCompletedHospitalProfileFetch, hospitalScore, hospitalAccessRestricted, setHospitalAccessRestriction, showHospitalRegistrationDialog, bannerDismissed]);



  const adminModules = [
    { id: 'dashboard', name: t('admin.dashboard'), icon: LayoutDashboard, description: 'Growth, forecasts and where patients come from' },
    { id: 'catchment', name: 'Where patients come from', icon: MapPinned, description: 'Distance circle, blocks and patient flow' },
    { id: 'ai-predictive-analysis', name: 'AI Predictive Analysis', icon: Sparkles, description: 'Inpatient risk, alerts and how right they were' },
    { id: 'user-management', name: t('admin.userManagement'), icon: Users, description: t('admin.usersRolesPermissions') },
    { id: 'patient-management', name: t('admin.patientManagement'), icon: UserCheck, description: t('admin.patientRecordsData') },
    //{ id: 'appointment-oversight', name: t('admin.appointmentOversight') || 'Appointments', icon: Calendar, description: t('admin.appointmentManagement') || 'Manage System Appointments' },
    // 'billing-management' (Configuration) moved to top-level nav at /configuration
    // { id: 'billing-insurance', name: t('admin.billingInsurance'), icon: CreditCard, description: t('admin.financialManagement') },
    //{ id: 'bulk-messaging', name: t('admin.bulkMessaging'), icon: MessageSquare, description: t('admin.communicationManagement') },
    { id: 'system-config', name: 'Settings', icon: Settings, description: 'General system preferences' },
    // { id: 'audit-security', name: t('admin.auditSecurity'), icon: ShieldCheck, description: t('admin.logsSecurity') }
  ];

  // Unused profile checklist and executive insights removed for clarity

  const handleCopyHospitalId = useCallback(async () => {
    if (!hospitalId) {
      return;
    }

    const copyFallback = () => {
      const textArea = document.createElement('textarea');
      textArea.value = hospitalId;
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
    };

    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(hospitalId);
      } else {
        copyFallback();
      }
    } catch (error) {
      console.error('Unable to copy hospital ID:', error);
      toast({
        title: t('admin.copyFailed') || 'Copy failed',
        description: t('admin.copyFailedDescription') || 'Please copy the hospital ID manually.',
        variant: 'destructive'
      });
    }
  }, [hospitalId, toast, t]);

  const focusHospitalBranding = useCallback(() => {
    setCurrentView('system-config-hospital');
  }, [setCurrentView]);





  return (
    <div ref={dashboardRootRef} className={`min-h-screen w-full bg-slate-50 dark:bg-zinc-950 relative z-0 pt-2 overflow-x-hidden ${(currentView === 'system-config' || currentView === 'system-config-hospital') ? 'px-0 pb-0' : 'px-3 sm:px-4 lg:px-6 pb-28 sm:pb-6 space-y-4 sm:space-y-6'}`}>
      {/* Hospital Registration Progress Dialog/Popup */}
      <Dialog
        open={showHospitalRegistrationDialog}
        onOpenChange={(open) => {
          // Only allow closing explicitly through button clicks, not outside clicks
          if (!open) {
            setBannerDismissed(true);
            setShowHospitalRegistrationDialog(false);
          }
        }}
      >
        <DialogContent
          className="max-w-[95vw] sm:max-w-md md:max-w-lg lg:max-w-2xl w-full mx-4"
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <div className="bg-gradient-to-r from-brand-50 to-brand-50 dark:from-brand-950/20 dark:to-brand-950/20 rounded-lg p-4 sm:p-5 md:p-6">
            {/* Header Section - Stack on mobile */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
              <div className="flex items-center gap-3 sm:gap-4 flex-1">
                <div className="p-2 sm:p-3 bg-brand-600 rounded-full flex-shrink-0">
                  <Building2 className="h-6 w-6 sm:h-7 sm:w-7 md:h-8 md:w-8 text-white" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg sm:text-xl font-bold text-brand-900 dark:text-brand-100">
                    {t('admin.hospitalRegistrationProgress')}
                  </h2>
                  <p className="text-xs sm:text-sm text-brand-700 dark:text-brand-300 mt-0.5">
                    {t('admin.completeHospitalDetails')}
                  </p>
                </div>
              </div>
              <div className="text-center sm:text-right flex-shrink-0">
                <div className="text-3xl sm:text-4xl font-bold text-brand-600 mb-0.5">{hospitalScore}%</div>
                <div className="text-xs sm:text-sm text-brand-500 uppercase tracking-wide">{t('admin.complete')}</div>
              </div>
            </div>

            {/* Progress Bar Section */}
            <div className="mb-4">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs sm:text-sm font-medium text-brand-800 dark:text-brand-200">{t('admin.progress')}</span>
                <span className="text-xs sm:text-sm text-brand-600">{hospitalScore}/100%</span>
              </div>
              <div className="w-full bg-brand-200 dark:bg-brand-800 rounded-full h-3 sm:h-4 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-brand-600 to-brand-500 h-3 sm:h-4 rounded-full transition-all duration-500 ease-out relative"
                  style={{ width: `${hospitalScore}%` }}
                >
                  <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
                </div>
              </div>
            </div>

            {/* Footer Section - Stack on mobile */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
              <div className="flex items-center gap-2 text-xs sm:text-sm">
                {!accessUnlocked ? (
                  <>
                    <X className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-red-500 flex-shrink-0" />
                    <span className="text-red-700 dark:text-red-300 font-medium">
                      {t('admin.adminFeaturesLocked')}
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-green-500 flex-shrink-0" />
                    <span className="text-green-700 dark:text-green-300 font-medium">
                      {t('admin.basicFeaturesUnlocked')}
                    </span>
                  </>
                )}
              </div>

              <Button
                onClick={() => {
                  setShowHospitalRegistrationDialog(false);
                  setBannerDismissed(true);
                  setCurrentView('system-config-hospital');
                }}
                className="w-full sm:w-auto bg-brand-600 hover:bg-brand-700 text-white font-medium px-4 sm:px-6 py-2 text-sm sm:text-base"
              >
                <span className="hidden sm:inline">
                  {!accessUnlocked ? t('admin.completeHospitalInfo') : t('admin.updateHospitalDetails')}
                </span>
                <span className="sm:hidden">
                  {!accessUnlocked ? t('admin.cta.completeInfo') : t('admin.cta.updateDetails')}
                </span>
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Setup Dialog */}
      <Dialog open={showSetupDialog} onOpenChange={setShowSetupDialog}>
        <DialogContent className="w-[92vw] sm:w-full sm:max-w-4xl max-h-[90vh] overflow-auto px-2 sm:px-0">
          <div className="text-center py-6 sm:py-8 px-1 sm:px-0">
            <h2 className="text-2xl font-bold mb-4">{t('admin.setupComplete')}</h2>
            <p className="text-muted-foreground mb-6">
              {t('admin.welcomeToNexEagle')}
            </p>
            <Button onClick={() => setShowSetupDialog(false)}>
              {t('admin.getStarted')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>




      {/* Regulatory Details Update notification */}
      <AnimatePresence>
        {shouldShowRegulatoryBanner && (
          <motion.div
            initial={{ height: 0, opacity: 0, y: -20 }}
            animate={{ height: 'auto', opacity: 1, y: 0 }}
            exit={{ height: 0, opacity: 0, y: -20 }}
            className="overflow-hidden mb-4"
          >
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/10 border border-amber-200/50 dark:border-amber-500/20 px-4 py-3 sm:px-6 shadow-sm backdrop-blur-md">
              {/* Decorative background flare */}
              <div className="absolute -top-24 -right-24 w-48 h-48 bg-amber-400/10 rounded-full blur-3xl pointer-events-none"></div>
              
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 relative z-10">
                <div className="flex items-center gap-3">
                  <div className="shrink-0 p-2 bg-amber-100 dark:bg-amber-900/30 rounded-xl">
                    <ShieldCheck className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-amber-900 dark:text-amber-100 leading-tight">
                      {t('admin.regulatoryUpdateRequired')}
                    </h4>
                    <p className="text-xs text-amber-800/80 dark:text-amber-300/80 mt-0.5 max-w-2xl">
                      {t('admin.regulatoryUpdateDescription')}
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <Button
                    size="sm"
                    onClick={() => setCurrentView('system-config-hospital')}
                    className="flex-1 sm:flex-none bg-amber-600 hover:bg-amber-700 text-white border-none shadow-md shadow-amber-600/20 font-semibold"
                  >
                    {t('admin.updateNow')}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={handleDismissRegulatoryBanner}
                    className="h-8 w-8 text-amber-800/40 hover:text-amber-800/80 dark:text-amber-300/40 dark:hover:text-amber-300/80 hover:bg-amber-100 dark:hover:bg-amber-900/40 rounded-lg shrink-0"
                    aria-label="Dismiss"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Enhanced Top Navigation with Hospital ID and Modernized Nav Tabs - Mobile Optimized */}
      <section className={`z-40 ${(currentView === 'system-config' || currentView === 'system-config-hospital') ? 'mx-2 sm:mx-4 lg:mx-6' : ''}`}>
        {/* Slim bar: title and hospital ID on the left, sections on the right, so the boards start high on the screen. */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-brand-900 dark:bg-brand-950 rounded-2xl px-4 py-3 text-white shadow-sm relative">

          {/* Left: Title, badges, hospital ID */}
          <div className="relative z-10 flex flex-col gap-1 min-w-0 shrink-0 w-full xl:w-auto">
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              <h1 className="text-base sm:text-lg font-bold text-white tracking-tight leading-tight flex items-center gap-2">
                <Building2 className="h-5 w-5 text-brand-200 shrink-0" />
                {t('admin.adminBoard')}
              </h1>
              {hospitalAccessRestricted && (
                <button
                  type="button"
                  onClick={focusHospitalBranding}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/10 px-3 py-1 text-xs font-semibold text-white shadow-sm hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 transition-all"
                >
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-[10px] font-bold text-white">
                    {Math.round(hospitalScore)}
                  </span>
                  <span className="hidden sm:inline">{hospitalAccessMessage || t('admin.hospitalAccessFallback')}</span>
                  <span className="sm:hidden">{Math.round(hospitalScore)}%</span>
                </button>
              )}
              {hospitalScore === 100 && (
                <Badge className="bg-white/20 text-white border-white/30 text-xs font-semibold shadow-sm px-2 py-0.5">
                  <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                  {t('admin.hospitalSetup100')}
                </Badge>
              )}
            </div>
            {hospitalId && (
              <div className="flex items-center gap-2 text-[11px] text-brand-100 pl-1 flex-wrap">
                <span className="font-medium whitespace-nowrap">{t('admin.hospitalIdLabel')}</span>
                <span className="relative group">
                  <span className="font-mono bg-white/15 px-2 py-0.5 rounded border border-white/10 select-all cursor-pointer font-bold tracking-wider hover:bg-white/20 transition-all" title="Click to select and copy ID">
                    {hospitalId}
                  </span>
                </span>
              </div>
            )}
          </div>

          {/* Right: Navigation Tabs inside capsule */}
          <nav aria-label="Admin sections" className="relative z-10 w-full xl:w-auto xl:flex-1 min-w-0 xl:ml-4 flex flex-nowrap overflow-x-auto gap-1.5 bg-black/20 dark:bg-black/40 rounded-xl p-1">
            {adminModules.map((module) => {
              const isActive = currentView === module.id;
              const isLocked = !accessUnlocked && module.id !== 'dashboard' && module.id !== 'system-config' && module.id !== 'ai-predictive-analysis';
              return (
                <button
                  key={module.id}
                  onClick={() => {
                    if (!isLocked) setCurrentView(module.id);
                    else toast({
                      title: t('admin.featureLocked'),
                      description: t('admin.completeHospitalRegistration'),
                      variant: 'destructive'
                    });
                  }}
                  disabled={isLocked}
                  aria-disabled={isLocked}
                  aria-pressed={isActive}
                  tabIndex={isLocked ? -1 : 0}
                  title={isLocked ? t('admin.adminFeaturesLocked') : module.description}
                  className={`group flex-none sm:flex-1 min-h-[44px] flex flex-col justify-center items-start text-left gap-0.5 rounded-lg px-3 py-1.5 border transition-colors sm:min-w-[120px] ${isActive
                    ? 'bg-white text-brand-600 dark:text-brand-400 border-transparent shadow-xl shadow-black/10'
                    : 'bg-transparent border-transparent text-brand-50 hover:bg-white/10 hover:text-white'
                    } ${isLocked ? 'opacity-40 cursor-not-allowed' : ''}`}
                >
                  <div className="flex items-center justify-center sm:justify-start gap-1.5 font-semibold w-full">
                    <span className={`p-1 rounded-lg ${isActive ? 'bg-brand-50 dark:bg-zinc-800' : 'bg-white/10 dark:bg-slate-800'}`}>
                      <module.icon className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-brand-600 dark:text-brand-400' : 'text-white'}`} />
                    </span>
                    <span className={`hidden sm:inline text-[12px] line-clamp-1 ${isActive ? 'font-bold' : 'font-medium'}`}>{module.name}</span>
                  </div>
                  <span className="sm:hidden text-[13px] font-semibold whitespace-nowrap leading-tight">{module.name}</span>
                  <p className={`hidden sm:block text-[10px] leading-snug w-full line-clamp-2 opacity-90 mt-0.5 ${isActive ? 'text-brand-600/90 dark:text-brand-400/90 font-semibold' : 'text-brand-100/80 dark:text-gray-400'}`}>
                    {module.description}
                  </p>
                </button>
              );
            })}
          </nav>
        </div>
      </section>

      {currentView === 'dashboard' && hospitalId && (
        <div className="space-y-6 animate-in fade-in duration-500">
          <header>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Hospital growth and forecast</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">Forecasts by day, week and month, where patients come from, who they are, seasons and the time each visit takes</p>
          </header>
          <GrowthCurveCard hospitalId={hospitalId} />
          <GrowthBoard hospitalId={hospitalId} />
          <LapsedPatientsPanel hospitalId={hospitalId} />
        </div>
      )}

      {currentView === 'catchment' && hospitalId && (
        <div className="space-y-6 animate-in fade-in duration-500">
          <CatchmentPage hospitalId={hospitalId} />
        </div>
      )}

      {currentView === 'ai-predictive-analysis' && hospitalId && (
        <div className="space-y-6 animate-in fade-in duration-500">
          <header className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">AI predictive analysis</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">Who needs attention now, why, and how often these warnings have been right</p>
            </div>
            <DecisionSupportPill />
          </header>
          <ClinicalBoard hospitalId={hospitalId} />
        </div>
      )}

      {/* User Management Module */}
      {currentView === 'user-management' && <UserManagementModule />}

      {/* Patient Management Module */}
      {currentView === 'patient-management' && <PatientManagementModule />}

      {/* Configuration module has been promoted to a top-level route (/configuration). */}



      {/* System Configuration Module */}
      {
        (currentView === 'system-config' || currentView === 'system-config-hospital') && (
          <div className="animate-in fade-in duration-500 p-2 sm:p-0 h-[calc(100vh-140px)] w-full relative z-10" data-module={currentView === 'system-config-hospital' ? 'system-config-hospital' : 'system-config'}>
            <SystemConfigModule focusTab={currentView === 'system-config-hospital' ? 'hospital' : undefined} />
          </div>
        )
      }
    </div >
  );
};
