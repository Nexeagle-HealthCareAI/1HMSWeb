import React, { useState, useEffect, Suspense, lazy } from 'react';
import { VITA_API_URL } from '@/features/vita/config';
import { VitaNavButton } from '@/features/vita/components/VitaNavButton';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store';
import { useAppStore } from '@/store/appStore';
import { useProfileCompletion } from '@/hooks/useProfileCompletion';
import { useUserDetails } from '@/hooks/useUserProfileApi';
import { useLanguage } from '@/hooks/useLanguage';
import { useTranslation } from 'react-i18next';
import { usePendingCount } from '@/features/healthWiki/hooks';
import { useLogout } from '@/hooks/useLogout';
import { TesterResetDialog, TesterResetMenuItem } from '@/features/auth/components/TesterResetMenuItem';
import { useSubscriptionApi } from '@/features/subscription/hooks/useSubscriptionApi';
import { SubscriptionExpiryBanner } from '@/features/subscription/components/SubscriptionExpiryBanner';
import { FreeTierUsageBadge } from '@/features/subscription/components/FreeTierUsageBadge';
import { SubscriptionReadOnlyBanner } from '@/features/subscription/components/SubscriptionReadOnlyBanner';
import { SubscriptionUpsellModal } from '@/features/subscription/components/SubscriptionUpsellModal';
import {
  Calendar,
  Users,
  Clock,
  UserX,
  TrendingUp,
  Bell,
  User,
  Globe,
  Menu,
  X,
  Settings,
  LogOut,
  Stethoscope,
  Home,
  UserCheck,
  Building2,
  ChevronDown,
  Check,
  CreditCard,
  Bot,
  MessageCircle,
  Send,
  Zap,
  Phone,
  DollarSign,
  Activity,
  UserPlus,
  Heart,
  FlaskConical,
  CheckCircle,
  List,
  CalendarDays,
  Eye,
  Filter,
  Search,
  FileText,
  ChevronLeft,
  ChevronRight,
  History as HistoryIcon,
  LayoutDashboard,
  Receipt,
  Shield,
  IndianRupee,
  Hotel,
  FileCheck,
  Boxes,
  BookLock,
  Droplet,
  FolderSearch,
  Activity as ActivityIcon,
  Siren,
  Wrench,
  Ambulance,
  UserSquare,
  Crown,
  Droplets,
  ShieldAlert,
  ListChecks,
  ShieldOff,
  MessageSquareText,
  FileCheck2,
  AlertTriangle,
  FileBadge2,
  Megaphone,
  BookOpen,
  CheckSquare,
  XSquare,
  HeartPulse,
  Wifi,
  LayoutGrid,
  GitBranch,
  ClipboardList,
  Pill,
  Users2,
  CalendarCheck2,
  MessageSquare,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { HospitalSwitcher } from './HospitalSwitcher';
import { PWAInstallBanner } from './PWAInstallBanner';
import { DemoWelcomeBanner } from './DemoWelcomeBanner';
import { HeaderLanguageSelector } from '@/components/shared/HeaderLanguageSelector';
import { AlertBell } from '@/features/alerts/components/AlertBell';
import { ChatBell } from '@/features/chat/components/ChatBell';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { BOARD_ACCESS } from '@/config/boardAccess';
import { RoleService } from '@/features/auth/services/roleService';

// --- Animated Gamified Clock Component ---
const GamifiedClock = ({ currentTime }: { currentTime: Date }) => {
  const hours = currentTime.getHours().toString().padStart(2, '0');
  const minutes = currentTime.getMinutes().toString().padStart(2, '0');
  const seconds = currentTime.getSeconds().toString().padStart(2, '0');

  const flipVariants = {
    initial: { y: -15, opacity: 0, scale: 0.9 },
    animate: { y: 0, opacity: 1, scale: 1 },
    exit: { y: 15, opacity: 0, scale: 0.9, position: 'absolute' }
  };

  const DigitRender = ({ val, id }: { val: string, id: string }) => (
    <div className="relative overflow-hidden bg-white/20 dark:bg-black/40 rounded-md min-w-[28px] h-[32px] flex items-center justify-center font-mono font-bold shadow-inner border border-white/10 dark:border-gray-700/50 backdrop-blur-sm">
      <AnimatePresence initial={false}>
        <motion.span
          key={`${id}-${val}`}
          variants={flipVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="absolute"
        >
          {val}
        </motion.span>
      </AnimatePresence>
    </div>
  );

  return (
    <motion.div
      whileHover={{ scale: 1.02 }}
      className="hidden lg:flex items-center gap-3 pl-1.5 pr-4 py-1.5 bg-gradient-to-r from-brand-50/80 to-brand-50/80 dark:from-brand-900/20 dark:to-brand-900/20 backdrop-blur-md border border-brand-200/50 dark:border-brand-800/50 rounded-2xl shadow-sm hover:shadow-md transition-all duration-300 group cursor-default relative overflow-hidden"
    >
      {/* Background sweep effect */}
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 dark:via-white/5 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000"></div>

      {/* Clock Icon container with pulse */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 60, repeat: Infinity, ease: "linear" }}
        className="p-2 bg-gradient-to-br from-brand-500 to-purple-600 rounded-xl shadow-lg shadow-brand-500/30 text-white relative"
      >
        <motion.div
          animate={{ scale: [1, 1.2, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="absolute inset-0 bg-white/20 rounded-xl"
        />
        <Clock className="h-4 w-4 relative z-10" />
      </motion.div>

      <div className="flex flex-col items-start pt-0.5">
        <span className="text-[10px] font-bold text-brand-600/80 dark:text-brand-400/80 uppercase tracking-widest leading-none mb-1">
          {currentTime.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
        </span>

        {/* Gamified Time Display */}
        <div className="flex items-center gap-1 text-base lg:text-lg text-gray-800 dark:text-gray-100 leading-none tracking-tight">
          <DigitRender val={hours} id="h" />
          <span className="text-brand-400 dark:text-brand-500 animate-pulse font-bold">:</span>
          <DigitRender val={minutes} id="m" />
          <span className="text-brand-400 dark:text-brand-500 font-bold">:</span>
          <DigitRender val={seconds} id="s" />
        </div>
      </div>
    </motion.div>
  );
};
// ----------------------------------------

// Vita assistant dock (Ctrl+K). Loaded only when VITE_VITA_API_URL is set.
const VitaDock = lazy(() => import('@/features/vita/components/VitaDock'));

interface MainLayoutProps {
  children: React.ReactNode;
}

interface NavigationItem {
  id: string;
  name: string;
  icon: React.ComponentType<any>;
  path: string;
  subItems?: NavigationItem[];
  /** Small count shown on the icon, for example articles waiting for review. */
  badge?: number;
}

export const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const hospitalAccessRestricted = useAuthStore(state => state.hospitalAccessRestricted);
  const hospitalAccessMessage = useAuthStore(state => state.hospitalAccessMessage);
  const hospitalId = useAuthStore(state => state.hospitalId) || '';
  const roles = useAuthStore(state => state.userRoles) || [];
  const isAdminRole = roles.includes('Admin') || roles.includes('AdminDoctor');
  const { getStatus } = useSubscriptionApi();
  const { data: subscriptionStatus } = getStatus(hospitalId);
  const isSubscriptionExpired = subscriptionStatus?.status === 'Expired' || subscriptionStatus?.status === 'Blocked';
  // Same 3-day runway regardless of billing cycle (Monthly/Quarterly/Half-Yearly/Yearly) — it's
  // purely a function of how close SubscriptionEndDate is, not which cycle the plan is on.
  const showExpiryWarning = isAdminRole
    && subscriptionStatus?.status === 'Active'
    && subscriptionStatus?.daysLeft != null
    && subscriptionStatus.daysLeft <= 3
    && !!subscriptionStatus?.subscriptionEndDate;
  // Sidebar is a fixed icon-rail (collapsed only) — no expand/collapse toggle.
  const sidebarCollapsed = true;
  const triggerLogout = useLogout();
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [isTileMenuOpen, setIsTileMenuOpen] = useState(false);
  const { currentLanguage, isRTL } = useLanguage();
  const { t } = useTranslation();
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Profile completion hook
  const { completionPercentage, doctorProfileCompletion } = useProfileCompletion();

  const profileScore = completionPercentage;
  const authStore = useAuthStore.getState();
  const { isLowBandwidthMode, setLowBandwidthMode } = useAppStore();
  const userRoles = authStore.getUserRoles() || ['Doctor'];
  const userId = authStore.getUserId();
  const isDoc = userRoles.includes('Doctor') || userRoles.includes('AdminDoctor');
  const profileTarget = isDoc ? '/profile?tab=professional' : '/profile';
  const personalProfileLabel = t('header.personalProfile');



  // Fetch user details for profile dropdown
  const { data: userDetailsResponse } = useUserDetails(userId || '');

  // Get user name or fallback to contact number
  const getUserDisplayName = () => {
    if (userDetailsResponse?.userProfile?.fullName) {
      return userDetailsResponse.userProfile.fullName;
    }
    return userDetailsResponse?.mobileNumber || 'User';
  };

  // Articles waiting for this doctor's review. Only asked for when the doctor holds the permission.
  const canUseHealthWiki = RoleService.hasPermission('health_wiki');
  const { data: healthWikiPending } = usePendingCount(canUseHealthWiki);

  // Navigation items with role-based filtering
  const allNavigationItems: NavigationItem[] = [
    { id: 'admin', name: t('header.adminPanel'), icon: Shield, path: '/admin' },
    { id: 'configuration', name: t('header.configuration') || 'Hospital Info', icon: Building2, path: '/configuration' },
    { id: 'subscription', name: t('mainNav.subscription'), icon: Crown, path: '/subscription' },
    { id: 'dashboard', name: t('header.clinicalDashboard'), icon: LayoutDashboard, path: '/dashboard' },
    { id: 'appointment-dashboard', name: t('header.appointments') || 'Appointments', icon: Calendar, path: '/appointment-dashboard' },
    { id: 'patients', name: t('header.patients') || 'Patients', icon: Users, path: '/patients' },
    { id: 'ipd-workspace', name: t('mainNav.ipd'), icon: Hotel, path: '/ipd-workspace' },
    { id: 'billing', name: t('header.billing') || 'Billing', icon: IndianRupee, path: '/billing' },
    // NHCX cashless claims; opens the claims settings until the claims list arrives.
    { id: 'claims-settings', name: 'Claims', icon: FileCheck2, path: '/claims/settings' },
    { id: 'abdm', name: t('mainNav.abdm'), icon: FileBadge2, path: '/abdm' },
    { id: 'pathology', name: t('mainNav.pathology'), icon: FlaskConical, path: '/pathology' },
    { id: 'pharmacy-retail', name: t('mainNav.pharmacy'), icon: Pill, path: '/pharmacy-retail' },
    { id: 'inventory', name: t('mainNav.inventory'), icon: Boxes, path: '/inventory' },
    { id: 'ot-board', name: t('mainNav.otBoard'), icon: ActivityIcon, path: '/ot-board' },
    { id: 'icu-board', name: t('mainNav.icuBoard'), icon: HeartPulse, path: '/icu-board' },
    { id: 'nursing-station', name: t('mainNav.nursingStation'), icon: ClipboardList, path: '/nursing-station' },
    { id: 'leads', name: t('mainNav.hcrm'), icon: Megaphone, path: '/leads' },
    { id: 'health-wiki', name: 'Health Wiki', icon: BookOpen, path: '/health-wiki', badge: healthWikiPending },
    { id: 'hr', name: t('mainNav.hr'), icon: Users2, path: '/hr' },
    { id: 'my-hr', name: t('mainNav.myHr'), icon: CalendarCheck2, path: '/my-hr' },
    { id: 'chat', name: t('mainNav.chat'), icon: MessageSquare, path: '/chat' },
  ];

  // Filter navigation items by real backend-granted PermissionKeys (boardAccess.ts is the
  // single source of truth for role->board access, replacing this file's own previously
  // hand-maintained per-id role checks, AppRoutes.tsx's inline requiredRoles arrays, and the
  // dead routeConfig.ts, all three of which had drifted out of sync with each other). An id
  // with no matching BOARD_ACCESS rule stays unrestricted, matching the old switch's default.
  const navigation: NavigationItem[] = allNavigationItems.filter(item => {
    const rule = BOARD_ACCESS.find(b => b.id === item.id);
    if (!rule) return true;
    return rule.permissionKeys.some(key => RoleService.hasPermission(key));
  });

  // Same rule lookup, used to gate the mobile bottom nav's buttons (previously shown to
  // every authenticated role with no check at all, regardless of whether tapping them would
  // actually succeed).
  const canAccessBoard = (boardId: string): boolean => {
    const rule = BOARD_ACCESS.find(b => b.id === boardId);
    if (!rule) return true;
    return rule.permissionKeys.some(key => RoleService.hasPermission(key));
  };

  // Get current page from location
  useEffect(() => {
    const currentPath = location.pathname;
    const navItem = navigation.find(item => item.path === currentPath);
    if (navItem) {
      setCurrentPage(navItem.id);
    }
    // Auto-close floating menu on any page/route transition
    setIsTileMenuOpen(false);
  }, [location.pathname]);

  const handleNavigation = (item: NavigationItem) => {
    // Hospital-registration lockdown only makes sense for the role that can actually resolve it
    // (complete the hospital's registration on /admin) — Receptionist/Nurse/Doctor/etc. can never
    // reach /admin (RouteGuard requires Admin/AdminDoctor there), so gating them here left no
    // escape route: every nav item disabled, forced toward a page they're blocked from entering.
    if (hospitalAccessRestricted && isAdminRole && item.id !== 'admin') {
      setCurrentPage('admin');
      navigate('/admin');
      setIsTileMenuOpen(false);
      return;
    }
    setCurrentPage(item.id);
    navigate(item.path);
    setIsTileMenuOpen(false);
  };

  const handleLogout = async () => {
    try {
      await triggerLogout({ redirectTo: '/login' });
    } catch (error) {
      console.error('Failed to logout cleanly', error);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 transition-all duration-300 overflow-x-hidden">
      {/* Sidebar (Desktop Only) */}
      <div className="hidden lg:flex fixed top-0 left-0 z-50 h-full w-24 bg-brand-900 dark:bg-brand-950 border-r border-white/10 dark:border-gray-700 shadow-xl shadow-black/20 flex-col">
        <div className="relative h-full w-full overflow-hidden flex flex-col">
          {/* Brand */}
          <div className="flex items-center justify-center shrink-0 h-16 border-b border-white/10">
            <img src="/Images/77834bc6-d9bc-41d2-8676-026af7cf79bc.png" alt="Company Logo" className="h-10 w-10 object-contain" />
          </div>

          {/* Navigation — fixed icon rail */}
          <nav className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-2 py-3 space-y-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {navigation.map((item) => {
              const isActive = currentPage === item.id || currentPage.startsWith(item.id + '-');
              const isDisabled = hospitalAccessRestricted && isAdminRole && item.id !== 'admin';
              return (
                <div key={item.id} className="relative group">
                  {/* Active accent on the rail edge */}
                  {isActive && <span className="absolute -left-2 top-1/2 -translate-y-1/2 h-8 w-1 rounded-r-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.5)]" />}
                  <button
                    type="button"
                    onClick={() => handleNavigation(item)}
                    disabled={isDisabled}
                    title={item.name}
                    className={cn(
                      'w-full flex flex-col items-center justify-center gap-1.5 h-16 rounded-2xl px-1 transition-all duration-200',
                      isActive
                        ? 'bg-white/15 text-white ring-1 ring-inset ring-white/25 shadow-lg shadow-black/10'
                        : 'text-white/65 hover:bg-white/10 hover:text-white',
                      isDisabled && 'opacity-50 cursor-not-allowed hover:bg-transparent hover:text-white/65',
                    )}
                  >
                    <span className="relative">
                      <item.icon className={cn('h-[18px] w-[18px] shrink-0 transition-transform duration-200', !isDisabled && 'group-hover:scale-110')} />
                      {!!item.badge && (
                        <span aria-label={`${item.badge} waiting`} className="absolute -right-2.5 -top-2 min-w-[16px] rounded-full bg-amber-400 px-1 text-center text-[10px] font-bold leading-4 text-slate-900">{item.badge}</span>
                      )}
                    </span>
                    <span className="text-[10px] font-semibold leading-tight text-center line-clamp-2 w-full px-0.5">{item.name}</span>
                  </button>

                  {/* Hover tooltip with the full name */}
                  <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-2.5 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-50 whitespace-nowrap shadow-xl">
                    {item.name}
                  </div>
                </div>
              );
            })}
          </nav>



          {/* Bottom Section - Logout (compact, red) */}
          <div className="flex-none px-2.5 py-2.5 border-t border-white/10">
            <button
              type="button"
              onClick={handleLogout}
              title={t('common.logout')}
              className="group w-full flex items-center justify-center gap-1.5 h-9 rounded-lg px-1 bg-red-500/15 text-red-200 ring-1 ring-inset ring-red-400/30 hover:bg-red-500 hover:text-white hover:ring-red-500 transition-all duration-200"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span className="text-[11px] font-semibold">{t('common.logout')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="lg:ml-24 flex flex-col h-[100dvh] overflow-x-hidden relative z-0 pb-16 lg:pb-0">
        {/* Top Bar */}
        <div className="sticky top-0 z-30 flex flex-col bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 shadow-sm">
          {/* Main Header Row */}
          <header className="px-4 lg:px-6 py-3 lg:py-4 flex items-center justify-between">
            <div className="flex items-center gap-4 lg:gap-6">
              {/* Brand on Mobile */}
              <div className="flex lg:hidden items-center justify-center shrink-0">
                <img src="/Images/77834bc6-d9bc-41d2-8676-026af7cf79bc.png" alt="Company Logo" className="h-9 w-9 object-contain" />
              </div>

              {/* Brand moved to the sidebar; the hospital control anchors the top nav. */}
              <HospitalSwitcher />

              {/* Page Title and Welcome */}
              <div className="hidden lg:block border-l border-gray-200 dark:border-gray-700 pl-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white capitalize tracking-tight">
                  {currentPage === 'dashboard' ? t('header.clinicalDashboard') : navigation.find(n => n.id === currentPage)?.name}
                </h2>
                <p className="text-sm text-gray-600 dark:text-gray-300 mt-0.5 font-medium">
                  {t('header.welcomeBack')}, {getUserDisplayName()}
                </p>
              </div>
            </div>

            {/* Center Section - Date/Time Display */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-auto">
              <GamifiedClock currentTime={currentTime} />
            </div>

            <div className="flex items-center gap-2 lg:gap-4">
              {/* Free-Tier Usage — visible to everyone at the hospital, not just Admin, since
                  anyone's action can get blocked once the monthly quota is used up. Renders
                  nothing for a hospital on a paid plan. */}
              <FreeTierUsageBadge />

              {/* Profile Completion Indicator */}
              {profileScore < 100 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(profileTarget)}
                  className="hidden md:flex items-center gap-2 border-amber-200 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/30 hover:border-amber-300 dark:hover:border-amber-600"
                >
                  <div className="w-2 h-2 bg-amber-500 rounded-full animate-pulse"></div>
                  <span className="text-sm font-medium">{personalProfileLabel} ({profileScore}%)</span>
                </Button>
              )}

              {/* Vita assistant: opens the side drawer (also Ctrl+K) */}
              {VITA_API_URL && <VitaNavButton />}

              {/* Team chat: shown on phones too */}
              <ChatBell />

              {/* Alerts */}
              <div className="hidden md:block">
                <AlertBell />
              </div>


              {/* Theme Toggle */}
              <ThemeToggle
                variant="ghost"
                size="sm"
                className="p-2 hover:bg-muted/50 rounded-lg"
              />

              {/* Enhanced Language Selector */}
              <HeaderLanguageSelector />

              {/* User Profile */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-9 w-9 rounded-full p-0 hover:bg-muted/50">
                    <Avatar className="h-9 w-9">
                      <AvatarImage src="/avatars/01.png" alt="User" />
                      <AvatarFallback className="bg-brand-600 text-white text-sm font-medium">
                        {getUserDisplayName().charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 shadow-lg" align="end" forceMount>
                  <DropdownMenuItem className="font-normal text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-gray-700 focus:bg-gray-100 dark:focus:bg-gray-700">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none text-gray-900 dark:text-white">
                        {getUserDisplayName()}
                      </p>
                      <p className="text-xs leading-none text-gray-600 dark:text-gray-300">
                        {userRoles.join(', ')}
                      </p>
                    </div>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="bg-gray-200 dark:bg-gray-600" />
                  <DropdownMenuItem onClick={() => navigate(profileTarget)} className="text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-gray-700 focus:bg-gray-100 dark:focus:bg-gray-700">
                    <User className="mr-2 h-4 w-4 text-gray-600 dark:text-gray-300" />
                    <span>{t('header.profile')}</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="bg-gray-200 dark:bg-gray-600" />
                  <DropdownMenuItem 
                    className="flex items-center justify-between text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-gray-700 focus:bg-gray-100 dark:focus:bg-gray-700"
                    onSelect={(e) => e.preventDefault()} // Keep menu open when toggling
                  >
                    <div className="flex items-center">
                      <Wifi className="mr-2 h-4 w-4 text-gray-600 dark:text-gray-300" />
                      <div className="flex flex-col">
                        <span>Data Saver Mode</span>
                        <span className="text-[10px] text-gray-500">Reduces background fetching</span>
                      </div>
                    </div>
                    <Switch 
                      checked={isLowBandwidthMode}
                      onCheckedChange={setLowBandwidthMode}
                    />
                  </DropdownMenuItem>
                  <TesterResetMenuItem />
                  <DropdownMenuSeparator className="bg-gray-200 dark:bg-gray-600" />
                  <DropdownMenuItem onClick={handleLogout} className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 focus:bg-red-50 dark:focus:bg-red-500/10 cursor-pointer font-medium">
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>{t('common.logout')}</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>
        </div>

        <TesterResetDialog />
        {showExpiryWarning && <SubscriptionExpiryBanner endDate={subscriptionStatus!.subscriptionEndDate!} />}
        {isSubscriptionExpired && <SubscriptionReadOnlyBanner isAdminRole={isAdminRole} />}
        <SubscriptionUpsellModal isAdminRole={isAdminRole} />

        {/* Page Content */}
        <main className={cn(
          "flex-1 relative overflow-x-hidden overflow-y-auto hide-scrollbar transition-all duration-300 bg-gray-50 dark:bg-gray-950",
          "p-6"
        )}>
          <DemoWelcomeBanner />
          {children}
          
          {/* Floating Navigation Card Menu (Sitting above the bottom navigation bar) */}
          <AnimatePresence>
            {isTileMenuOpen && (
              <>
                {/* Backdrop overlay */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setIsTileMenuOpen(false)}
                  className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm lg:hidden"
                />

                {/* Floating Card */}
                <motion.div
                  initial={{ y: '20px', opacity: 0, scale: 0.97 }}
                  animate={{ y: 0, opacity: 1, scale: 1 }}
                  exit={{ y: '20px', opacity: 0, scale: 0.97 }}
                  transition={{ type: 'spring', damping: 25, stiffness: 220 }}
                  className="fixed bottom-[80px] left-4 right-4 z-[55] bg-white dark:bg-zinc-900 border border-gray-150 dark:border-zinc-800/80 rounded-[2rem] shadow-[0_20px_50px_rgba(0,0,0,0.15)] flex flex-col p-4 max-h-[70vh] overflow-y-auto lg:hidden"
                >
                  {/* Card Header */}
                  <div className="px-1 pb-3 mb-3 border-b border-gray-150 dark:border-zinc-800 flex items-center justify-between shrink-0">
                    <div>
                      <h3 className="text-sm font-bold text-gray-900 dark:text-zinc-50 flex items-center gap-1.5">
                        <LayoutGrid className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                        Clinical Modules
                      </h3>
                      <p className="text-[10px] text-gray-500 dark:text-zinc-400">
                        Tap a module to open, tap outside to close.
                      </p>
                    </div>
                  </div>

                  {/* 3-Column Compact Grid */}
                  <div className="grid grid-cols-3 gap-2.5">
                    {navigation.filter(item => item.id !== 'billing').map((item) => {
                      const isActive = currentPage === item.id || currentPage.startsWith(item.id + '-');
                      const isDisabled = hospitalAccessRestricted && item.id !== 'admin';
                      
                      const getModuleColorDetails = (id: string, active: boolean) => {
                        if (active) return { bg: "bg-white/20 text-white" };
                        switch (id) {
                          case 'admin':
                            return { bg: "bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:border-amber-400" };
                          case 'configuration':
                            return { bg: "bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400" };
                          case 'subscription':
                            return { bg: "bg-indigo-50 dark:bg-indigo-950/20 text-indigo-600 dark:text-indigo-400" };
                          case 'dashboard':
                            return { bg: "bg-cyan-50 dark:bg-cyan-950/20 text-cyan-600 dark:text-cyan-400" };
                          case 'inventory':
                            return { bg: "bg-blue-50 dark:bg-blue-950/20 text-blue-600 dark:text-blue-400" };
                          case 'ot-board':
                            return { bg: "bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400" };
                          case 'icu-board':
                            return { bg: "bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400" };
                          case 'nursing-station':
                            return { bg: "bg-teal-50 dark:bg-teal-950/20 text-teal-600 dark:text-teal-400" };
                          default:
                            return { bg: "bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400" };
                        }
                      };

                      const colors = getModuleColorDetails(item.id, isActive);

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setIsTileMenuOpen(false);
                            setTimeout(() => {
                              handleNavigation(item);
                            }, 150);
                          }}
                          disabled={isDisabled}
                          className={cn(
                            "w-full flex flex-col items-center justify-center p-3 rounded-2xl gap-2 transition-all relative overflow-hidden active:scale-95",
                            isActive 
                              ? "bg-gradient-to-br from-brand-600 to-violet-600 text-white shadow-md shadow-brand-500/20"
                              : "bg-gray-50 dark:bg-zinc-900 text-gray-800 dark:text-gray-100 border border-gray-150/40 dark:border-zinc-800/80 hover:bg-white dark:hover:bg-zinc-800/60 shadow-sm",
                            isDisabled && "opacity-40 cursor-not-allowed grayscale active:scale-100"
                          )}
                        >
                          <div className={cn(
                            "p-2 rounded-xl relative z-10",
                            colors.bg
                          )}>
                            <item.icon className="h-5 w-5" strokeWidth={2.2} />
                          </div>
                          
                          <span className={cn(
                            "font-bold text-[10px] text-center leading-tight relative z-10 line-clamp-1",
                            isActive ? "text-white" : "text-gray-700 dark:text-gray-300"
                          )}>
                            {item.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </main>
      </div>

      {/* --- MOBILE BOTTOM NAVIGATION & TILE GRID --- */}

      {/* Floating PWA Install Prompt for Mobile */}
      <PWAInstallBanner />

      {/* Fixed Bottom Bar */}
      <div className="flex lg:hidden fixed bottom-0 left-0 right-0 h-[68px] z-[60] bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 shadow-[0_-10px_30px_rgba(0,0,0,0.05)] dark:shadow-[0_-10px_30px_rgba(0,0,0,0.5)] justify-around items-center px-1 pb-[max(4px,env(safe-area-inset-bottom))] backdrop-blur-md bg-white/95 dark:bg-gray-900/95">
        {canAccessBoard('appointment-dashboard') && (
        <button
          onClick={() => {
            setIsTileMenuOpen(false);
            setTimeout(() => {
              navigate('/appointment-dashboard');
            }, 100);
          }}
          className={cn(
            "flex flex-col items-center justify-center h-full w-14 transition-colors",
            location.pathname.includes('/appointment-dashboard') && !isTileMenuOpen ? "text-brand-600 dark:text-brand-400" : "text-gray-500 hover:text-gray-900 dark:hover:text-gray-200"
          )}
        >
          <Calendar className="h-5 w-5 mb-1" strokeWidth={location.pathname.includes('/appointment-dashboard') && !isTileMenuOpen ? 2.5 : 2} />
          <span className="text-[9px] font-medium tracking-wide leading-tight text-center">OPD<br/>Appt</span>
        </button>
        )}

        {canAccessBoard('ipd-workspace') && (
        <button
          onClick={() => {
            setIsTileMenuOpen(false);
            setTimeout(() => {
              navigate('/ipd-workspace');
            }, 100);
          }}
          className={cn(
            "flex flex-col items-center justify-center h-full w-14 transition-colors",
            location.pathname.includes('/ipd-workspace') ? "text-brand-600 dark:text-brand-400" : "text-gray-500 hover:text-gray-900 dark:hover:text-gray-200"
          )}
        >
          <Hotel className="h-5 w-5 mb-1" strokeWidth={location.pathname.includes('/ipd-workspace') ? 2.5 : 2} />
          <span className="text-[9px] font-medium tracking-wide">IPD</span>
        </button>
        )}

        <button
          onClick={() => setIsTileMenuOpen(!isTileMenuOpen)}
          className="flex flex-col items-center justify-center h-full w-14 transition-colors"
        >
          <div className={cn(
            "rounded-full p-2.5 transition-transform active:scale-95 mb-1 shadow-sm",
            isTileMenuOpen ? "bg-gray-800 text-white dark:bg-gray-200 dark:text-gray-900" : "bg-brand-600 text-white"
          )}>
            {isTileMenuOpen ? <X className="h-4.5 w-4.5" strokeWidth={2.5} /> : <LayoutGrid className="h-4.5 w-4.5" strokeWidth={2.5} />}
          </div>
          <span className={cn(
            "text-[9px] font-bold tracking-wide",
            isTileMenuOpen ? "text-gray-800 dark:text-gray-200" : "text-brand-600 dark:text-brand-400"
          )}>
            {isTileMenuOpen ? 'Close' : 'Menu'}
          </span>
        </button>

        {canAccessBoard('billing') && (
        <button
          onClick={() => {
            setIsTileMenuOpen(false);
            setTimeout(() => {
              navigate('/billing');
            }, 100);
          }}
          className={cn(
            "flex flex-col items-center justify-center h-full w-14 transition-colors",
            location.pathname.includes('/billing') ? "text-brand-600 dark:text-brand-400" : "text-gray-500 hover:text-gray-900 dark:hover:text-gray-200"
          )}
        >
          <IndianRupee className="h-5 w-5 mb-1" strokeWidth={location.pathname.includes('/billing') ? 2.5 : 2} />
          <span className="text-[9px] font-medium tracking-wide">Billing</span>
        </button>
        )}

        {canAccessBoard('settings') && (
        <button
          onClick={() => {
            setIsTileMenuOpen(false);
            setTimeout(() => {
              navigate('/settings');
            }, 100);
          }}
          className={cn(
            "flex flex-col items-center justify-center h-full w-14 transition-colors",
            location.pathname.includes('/settings') ? "text-brand-600 dark:text-brand-400" : "text-gray-500 hover:text-gray-900 dark:hover:text-gray-200"
          )}
        >
          <Building2 className="h-5 w-5 mb-1" strokeWidth={location.pathname.includes('/settings') ? 2.5 : 2} />
          <span className="text-[9px] font-medium tracking-wide leading-tight text-center">Info</span>
        </button>
        )}
      </div>

      {VITA_API_URL && (
        <Suspense fallback={null}>
          <VitaDock />
        </Suspense>
      )}
    </div>
  );
};