import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users2,
  CalendarDays,
  UmbrellaOff,
  IndianRupee,
  Stethoscope,
  LayoutDashboard,
  Fingerprint,
  ChevronDown,
  Building2,
  Cpu,
  ShieldAlert,
  KeyRound,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '@/store';
import { HrKpiMatrix } from '../components/HrKpiMatrix';
import { EmployeeVault } from '../components/EmployeeVault';
import { EmployeeDrawer } from '../components/EmployeeDrawer';
import { AddEmployeeModal } from '../components/AddEmployeeModal';
import { DutyRosterPlanner } from '../components/DutyRosterPlanner';
import { LeaveConsole } from '../components/LeaveConsole';
import { AttendanceExceptions } from '../components/AttendanceExceptions';
import { BiometricDevicesPanel } from '../components/BiometricDevicesPanel';
import { PayrollWizard } from '../components/PayrollWizard';
import { PayrollSettingsCard } from '../components/PayrollSettingsCard';
import { LicenseAlertsPanel } from '../components/LicenseAlertsPanel';
import { HrTodayPanel } from '../components/HrTodayPanel';
import { HrAccessPanel } from '../components/HrAccessPanel';
import { RoleService } from '@/features/auth/services/roleService';
import { fetchAndStoreUserPermissions } from '@/features/auth/services/authApi';
import { useHrKpi, useBiometricDevices } from '../hrApi';
import { format } from 'date-fns';
import type { HrEmployee } from '../types';

type HrTab = 'today' | 'employees' | 'roster' | 'leave' | 'attendance' | 'devices' | 'payroll' | 'licenses' | 'access';

const HR_TABS: { id: HrTab; label: string; icon: React.ReactNode; description: string }[] = [
  {
    id: 'today',
    label: 'Today',
    icon: <LayoutDashboard className="h-4 w-4" />,
    description: 'What needs you',
  },
  {
    id: 'employees',
    label: 'Staff Directory',
    icon: <Users2 className="h-4 w-4" />,
    description: 'Employee Vault',
  },
  {
    id: 'roster',
    label: '24/7 Roster',
    icon: <CalendarDays className="h-4 w-4" />,
    description: 'Duty Planner',
  },
  {
    id: 'leave',
    label: 'Leave Console',
    icon: <UmbrellaOff className="h-4 w-4" />,
    description: 'Leave & Comp-Off',
  },
  {
    id: 'attendance',
    label: 'Attendance',
    icon: <Fingerprint className="h-4 w-4" />,
    description: 'Exceptions & Punches',
  },
  {
    id: 'devices',
    label: 'Devices',
    icon: <Cpu className="h-4 w-4" />,
    description: 'Fingerprint terminals',
  },
  {
    id: 'payroll',
    label: 'Payroll',
    icon: <IndianRupee className="h-4 w-4" />,
    description: '1-Click Payroll',
  },
  {
    id: 'licenses',
    label: 'License Alerts',
    icon: <ShieldAlert className="h-4 w-4" />,
    description: 'Compliance Watchdog',
  },
  {
    id: 'access',
    label: 'Who can do what',
    icon: <KeyRound className="h-4 w-4" />,
    description: 'HR managers and their switches',
  },
];

/** Which tabs a person sees: the Admin doctor all of them, an HR manager the ones their switches allow. */
function visibleTabs(): HrTab[] {
  const has = (k: string) => RoleService.hasPermission(k);
  const head = RoleService.hasAnyRole(['Admin', 'AdminDoctor']);
  const view = head || has('hr.view_dashboard') || has('hr.manage_employees');
  return HR_TABS.map(t => t.id).filter(id => {
    switch (id) {
      case 'today': return true;
      case 'employees': return view;
      case 'roster': return view || has('hr.manage_roster');
      case 'leave': return head || has('hr.manage_leaves');
      case 'attendance': return view || has('hr.manage_attendance');
      case 'devices': return head || has('hr.manage_attendance');
      case 'payroll': return head || has('hr.manage_payroll');
      case 'licenses': return view;
      case 'access': return view;
      default: return false;
    }
  });
}

// ─── Main Dashboard Page ──────────────────────────────────────────────────────

export const HrDashboardPage: React.FC = () => {
  const hospitalId = useAuthStore(s => s.hospitalId) || 'hosp-1';
  const [activeTab, setActiveTab] = useState<HrTab>('today');
  const [permsVersion, setPermsVersion] = useState(0);
  // The Admin doctor may have changed this person's switches since they signed in: refresh them.
  useEffect(() => {
    const s = useAuthStore.getState();
    const userId = s.getUserId();
    const token = s.getToken();
    if (userId && token) fetchAndStoreUserPermissions(userId, token).then(() => setPermsVersion(v => v + 1));
  }, []);
  const tabs = useMemo(() => {
    const ids = visibleTabs();
    return HR_TABS.filter(t => ids.includes(t.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [permsVersion]);
  const can = (k: string) => RoleService.hasPermission(k) || RoleService.hasAnyRole(['Admin', 'AdminDoctor']);
  const [selectedEmployee, setSelectedEmployee] = useState<HrEmployee | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const { data: kpi, isLoading: kpiLoading } = useHrKpi(hospitalId);
  const { data: devices = [] } = useBiometricDevices(hospitalId);
  const activeDevices = devices.filter(d => d.isActive);
  const onlineDevices = activeDevices.filter(d => d.isOnline).length;

  const handleEmployeeSelect = (employee: HrEmployee) => {
    setSelectedEmployee(employee);
    setIsDrawerOpen(true);
  };

  const handleDrawerClose = () => {
    setIsDrawerOpen(false);
    setTimeout(() => setSelectedEmployee(null), 300);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
      <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 py-6 space-y-6">

        {/* Page Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-gradient-to-br from-brand-500 to-purple-600 shadow-lg shadow-brand-500/30">
                <Users2 className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
                  1HR Suite
                </h1>
                <p className="text-sm text-gray-500 dark:text-gray-400">Hospital Workforce Management — {format(new Date(), 'MMMM yyyy')}</p>
              </div>
            </div>
          </div>

          {/* Quick actions */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link to="/my-hr" className="flex items-center gap-1.5 px-3 min-h-[44px] rounded-xl bg-brand-50 dark:bg-brand-900/20 border border-brand-200 dark:border-brand-800 text-brand-700 dark:text-brand-300 font-semibold">
              My leave and attendance
            </Link>
            {activeDevices.length > 0 && (
              <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border ${onlineDevices > 0
                ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300'}`}>
                <Fingerprint className="h-3.5 w-3.5" />
                {onlineDevices}/{activeDevices.length} device{activeDevices.length === 1 ? '' : 's'} online
              </div>
            )}
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400">
              <Building2 className="h-3.5 w-3.5" />
              {kpi ? `${kpi.totalStaff} Staff` : '— Staff'}
            </div>
          </div>
        </motion.div>

        {/* KPI Matrix — always visible */}
        {kpi && (
          <HrKpiMatrix
            kpi={kpi}
            onLeaveClick={() => setActiveTab('leave')}
            onPayrollClick={() => setActiveTab('payroll')}
            onLicenseAlertClick={() => setActiveTab('licenses')}
          />
        )}
        {kpiLoading && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-28 rounded-2xl bg-gray-100 dark:bg-gray-800 animate-pulse" />
            ))}
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 p-1 bg-gray-100/80 dark:bg-gray-900/50 rounded-2xl border border-gray-200/60 dark:border-gray-700/40 overflow-x-auto">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap flex-shrink-0 ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm border border-gray-200 dark:border-gray-700'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-white/50 dark:hover:bg-gray-800/50'
              }`}
            >
              {tab.icon}
              {tab.label}
              {tab.id === 'leave' && kpi && kpi.pendingLeaveApprovals > 0 && (
                <span className="ml-1 min-w-[18px] h-[18px] flex items-center justify-center text-[10px] font-bold rounded-full bg-amber-500 text-white">
                  {kpi.pendingLeaveApprovals}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
          >
            {activeTab === 'today' && (
              <HrTodayPanel
                hospitalId={hospitalId}
                canLeave={can('hr.manage_leaves')}
                canAttendance={can('hr.manage_attendance')}
                canSeeAlerts={can('hr.view_dashboard')}
                onOpen={tab => setActiveTab(tab)}
              />
            )}

            {activeTab === 'employees' && (
              <EmployeeVault
                hospitalId={hospitalId}
                onEmployeeSelect={handleEmployeeSelect}
                onAddEmployee={() => setIsAddModalOpen(true)}
              />
            )}

            {activeTab === 'roster' && <DutyRosterPlanner hospitalId={hospitalId} />}
            {activeTab === 'leave' && <LeaveConsole hospitalId={hospitalId} />}
            {activeTab === 'attendance' && <AttendanceExceptions hospitalId={hospitalId} />}
            {activeTab === 'devices' && <BiometricDevicesPanel hospitalId={hospitalId} />}
            {activeTab === 'payroll' && (
              <div className="space-y-6">
                <PayrollWizard hospitalId={hospitalId} />
                <PayrollSettingsCard hospitalId={hospitalId} />
              </div>
            )}
            {activeTab === 'licenses' && <LicenseAlertsPanel hospitalId={hospitalId} />}
            {activeTab === 'access' && <HrAccessPanel hospitalId={hospitalId} />}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Employee Detail Drawer */}
      <EmployeeDrawer
        employee={selectedEmployee}
        hospitalId={hospitalId}
        isOpen={isDrawerOpen}
        onClose={handleDrawerClose}
      />

      {/* Add Employee Modal */}
      <AddEmployeeModal
        hospitalId={hospitalId}
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
      />
    </div>
  );
};

export default HrDashboardPage;
