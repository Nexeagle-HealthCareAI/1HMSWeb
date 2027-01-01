import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { useHrLook } from '../useHrLook';
import {
  CalendarDays,
  ClipboardList,
  IndianRupee,
  KeyRound,
  ShieldAlert,
  Sun,
  UmbrellaOff,
  Users2,
  Cpu,
} from 'lucide-react';
import { useAuthStore } from '@/store';
import { EmployeeVault } from '../components/EmployeeVault';
import { EmployeeDrawer } from '../components/EmployeeDrawer';
import { AddEmployeeModal } from '../components/AddEmployeeModal';
import { DutyRosterPlanner } from '../components/DutyRosterPlanner';
import { LeaveConsole } from '../components/LeaveConsole';
import { AttendanceView } from '../components/AttendanceView';
import { BiometricDevicesPanel } from '../components/BiometricDevicesPanel';
import { PersonPage } from '../components/PersonPage';
import type { NewStaff } from '../components/LoginsWithoutRecord';
import { PayrollWizard } from '../components/PayrollWizard';
import { PayrollSettingsCard } from '../components/PayrollSettingsCard';
import { LicenseAlertsPanel } from '../components/LicenseAlertsPanel';
import { HrTodayPanel } from '../components/HrTodayPanel';
import { HrAccessPanel } from '../components/HrAccessPanel';
import { RoleService } from '@/features/auth/services/roleService';
import { fetchAndStoreUserPermissions } from '@/features/auth/services/authApi';
import { useHrKpi, useBiometricDevices } from '../hrApi';
import type { HrEmployee } from '../types';

type HrTab = 'today' | 'employees' | 'roster' | 'leave' | 'attendance' | 'devices' | 'payroll' | 'licenses' | 'access';

const HR_TABS: { id: HrTab; label: string; icon: React.ElementType }[] = [
  { id: 'today', label: 'Today', icon: Sun },
  { id: 'employees', label: 'Staff', icon: Users2 },
  { id: 'roster', label: 'Duties', icon: CalendarDays },
  { id: 'leave', label: 'Leave', icon: UmbrellaOff },
  { id: 'attendance', label: 'Attendance', icon: ClipboardList },
  { id: 'devices', label: 'Readers', icon: Cpu },
  { id: 'payroll', label: 'Payroll', icon: IndianRupee },
  { id: 'licenses', label: 'Licences', icon: ShieldAlert },
  { id: 'access', label: 'Who can do what', icon: KeyRound },
];

/** Which sections a person sees: the Admin doctor all of them, an HR manager the ones their switches allow. */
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

const PAYROLL_WORDS: Record<string, string> = {
  NOT_RUN: 'not run yet',
  DRAFT: 'waiting for approval',
  APPROVED: 'approved',
  DISBURSED: 'paid',
};

export const HrDashboardPage: React.FC = () => {
  useHrLook();
  const hospitalId = useAuthStore(s => s.hospitalId) || 'hosp-1';
  // The open section lives in the address, so refresh, Back and shared links land on it.
  const [params, setParams] = useSearchParams();
  const asked = params.get('tab') as HrTab | null;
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
  const activeTab: HrTab = asked && tabs.some(t => t.id === asked) ? asked : 'today';
  const setActiveTab = (tab: HrTab) => setParams(tab === 'today' ? {} : { tab });
  // On phones the sections are a sideways strip: keep the open one in view.
  const activeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { activeButton.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [activeTab]);
  const can = (k: string) => RoleService.hasPermission(k) || RoleService.hasAnyRole(['Admin', 'AdminDoctor']);

  const [selectedEmployee, setSelectedEmployee] = useState<HrEmployee | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [prefill, setPrefill] = useState<NewStaff | null>(null);

  // One person's leave and attendance opens over the section it was asked from, so Back returns there.
  const person = params.get('person');
  const askedMonth = params.get('month') ?? '';
  const nowMonth = format(new Date(), 'yyyy-MM');
  const personMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(askedMonth) && askedMonth <= nowMonth ? askedMonth : nowMonth;
  const openPerson = (id: string, month?: string) => setParams({ tab: activeTab, person: id, ...(month ? { month } : {}) });

  const { data: kpi } = useHrKpi(hospitalId);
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

  const month = format(new Date(), 'MMMM');
  const facts = kpi
    ? [
        `${kpi.totalStaff} staff`,
        `${kpi.activeOnDutyToday} on duty today`,
        kpi.absentToday > 0 ? `${kpi.absentToday} not punched in` : '',
        activeDevices.length > 0 ? `${onlineDevices} of ${activeDevices.length} reader${activeDevices.length === 1 ? '' : 's'} online` : '',
        `${month} payroll ${PAYROLL_WORDS[kpi.payrollStatus] ?? kpi.payrollStatus.toLowerCase()}`,
      ].filter(Boolean)
    : [];

  const counts: Partial<Record<HrTab, number>> = {
    leave: kpi?.pendingLeaveApprovals ?? 0,
    licenses: kpi?.licenseExpiringSoon?.length ?? 0,
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100">
      <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 py-6">
        <header className="flex flex-wrap items-end justify-between gap-3 pb-5 border-b border-gray-200 dark:border-gray-800">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">1HR Suite</h1>
            <p className="mt-1 hidden text-sm text-gray-600 dark:text-gray-400 sm:block">
              {facts.length > 0 ? facts.join(' · ') : 'Staff, duties, leave, attendance and payroll'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/my-hr"
              className="inline-flex items-center h-10 px-4 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800"
            >
              My leave and attendance
            </Link>
          </div>
        </header>

        <div className="mt-5 flex flex-col lg:flex-row gap-6">
          {/* Sections: a column on wide screens, a scrolling row on phones */}
          <nav aria-label="HR sections" className="lg:w-56 flex-none">
            <ul className="flex lg:flex-col gap-1 overflow-x-auto -mx-4 px-4 lg:mx-0 lg:px-0 pb-1 lg:pb-0">
              {tabs.map(tab => {
                const Icon = tab.icon;
                const on = activeTab === tab.id;
                const n = counts[tab.id] ?? 0;
                return (
                  <li key={tab.id} className="flex-none">
                    <button
                      type="button"
                      ref={on ? activeButton : undefined}
                      aria-current={on ? 'page' : undefined}
                      onClick={() => setActiveTab(tab.id)}
                      className={`w-full flex items-center gap-2.5 min-h-[44px] px-3 rounded-lg text-sm whitespace-nowrap text-left ${
                        on
                          ? 'bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 font-semibold text-gray-900 dark:text-white'
                          : 'border border-transparent text-gray-600 dark:text-gray-400 hover:bg-white dark:hover:bg-gray-900 hover:text-gray-900 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 flex-none" aria-hidden="true" />
                      <span className="flex-1">{tab.label}</span>
                      {n > 0 && (
                        <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200 text-xs font-semibold flex items-center justify-center">
                          {n}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          <main className="flex-1 min-w-0">
            {person && (
              <PersonPage
                key={person}
                hospitalId={hospitalId}
                employeeId={person}
                month={personMonth}
                onMonth={month => setParams({ tab: activeTab, person, month }, { replace: true })}
                onBack={() => setActiveTab(activeTab)}
                canFix={can('hr.manage_attendance')}
                canLeave={can('hr.manage_leaves') || can('hr.manage_employees')}
                canStaff={can('hr.manage_employees')}
                onOpenLeave={tabs.some(t => t.id === 'leave') ? () => setActiveTab('leave') : undefined}
              />
            )}
            {!person && activeTab === 'today' && (
              <HrTodayPanel
                hospitalId={hospitalId}
                canLeave={can('hr.manage_leaves')}
                canAttendance={can('hr.manage_attendance')}
                canSeeAlerts={can('hr.view_dashboard')}
                onOpen={tab => (tab === 'attendance' ? setParams({ tab, view: 'fix' }) : setActiveTab(tab))}
              />
            )}
            {!person && activeTab === 'employees' && (
              <EmployeeVault
                hospitalId={hospitalId}
                onEmployeeSelect={handleEmployeeSelect}
                canStaff={can('hr.manage_employees')}
                onAddEmployee={p => { setPrefill(p ?? null); setIsAddModalOpen(true); }}
              />
            )}
            {!person && activeTab === 'roster' && <DutyRosterPlanner hospitalId={hospitalId} />}
            {!person && activeTab === 'leave' && <LeaveConsole hospitalId={hospitalId} onOpenPerson={openPerson} />}
            {!person && activeTab === 'attendance' && (
              <AttendanceView
                hospitalId={hospitalId}
                canFix={can('hr.manage_attendance')}
                canLeave={can('hr.manage_leaves')}
                canStaff={can('hr.manage_employees')}
                onOpenPerson={openPerson}
                onOpenReaders={tabs.some(t => t.id === 'devices') ? () => setActiveTab('devices') : undefined}
              />
            )}
            {!person && activeTab === 'devices' && <BiometricDevicesPanel hospitalId={hospitalId} />}
            {!person && activeTab === 'payroll' && (
              <div className="space-y-6">
                <PayrollWizard
                  hospitalId={hospitalId}
                  onOpenAttendance={tabs.some(t => t.id === 'attendance')
                    ? (view, month) => setParams(view === 'fix' ? { tab: 'attendance', view, month } : { tab: 'attendance' })
                    : undefined}
                />
                <PayrollSettingsCard hospitalId={hospitalId} />
              </div>
            )}
            {!person && activeTab === 'licenses' && <LicenseAlertsPanel hospitalId={hospitalId} />}
            {!person && activeTab === 'access' && <HrAccessPanel hospitalId={hospitalId} />}
          </main>
        </div>
      </div>

      <EmployeeDrawer employee={selectedEmployee} hospitalId={hospitalId} isOpen={isDrawerOpen} onClose={handleDrawerClose} onOpenAttendance={id => { handleDrawerClose(); openPerson(id); }} />
      <AddEmployeeModal hospitalId={hospitalId} isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} prefill={prefill} />
    </div>
  );
};

export default HrDashboardPage;
