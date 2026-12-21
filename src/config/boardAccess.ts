import type { LucideIcon } from 'lucide-react';
import {
  Shield,
  Crown,
  LayoutDashboard,
  Calendar,
  Users,
  Hotel,
  IndianRupee,
  FileBadge2,
  FlaskConical,
  Pill,
  Boxes,
  Activity as ActivityIcon,
  HeartPulse,
  ClipboardList,
  Megaphone,
  BookOpen,
} from 'lucide-react';

/**
 * Single source of truth for "which PermissionKey does this board require," replacing
 * three previously-duplicated, hand-maintained sources that disagreed with each other:
 * AppRoutes.tsx's inline requiredRoles arrays, the dead routeConfig.ts, and MainLayout.tsx's
 * own sidebar-visibility switch. Keys match apps EasyHMSAPI.Api's RequiresPermissionAttribute
 * usage and easyHMSDatabase's seed_global_min.sql exactly -- keep both in sync when adding a
 * board. One key per board (OR semantics if a route ever needs more than one).
 */
export type PermissionKey =
  | 'admin_panel'
  | 'appointment_scheduler'
  | 'appointment_booking'
  | 'billing'
  | 'doc_board'
  | 'ipd'
  | 'nursing_station'
  | 'ot_board'
  | 'icu_board'
  | 'pathology'
  | 'pharmacy'
  | 'inventory'
  | 'patients'
  | 'doctor_calendar'
  | 'abdm'
  | 'leads'
  | 'print_preview'
  | 'health_wiki'
  | 'hr.manage_employees'
  | 'hr.view_dashboard'
  | 'hr.manage_payroll'
  | 'hr.manage_leaves';

export interface BoardAccessRule {
  id: string;
  path: string; // route pattern -- ":param" segments match anything
  permissionKeys: PermissionKey[];
  navLabel?: string;
  navIcon?: LucideIcon;
  showInSidebar?: boolean;
  showInMobileNav?: boolean;
}

export const BOARD_ACCESS: BoardAccessRule[] = [
  { id: 'admin', path: '/admin', permissionKeys: ['admin_panel'], navLabel: 'Admin Panel', navIcon: Shield, showInSidebar: true },
  { id: 'configuration', path: '/configuration', permissionKeys: ['admin_panel'] },
  // NHCX claims (side menu entry in MainLayout). Administrators edit; the billing desk sees the settings read-only
  // (the API enforces admin_panel on every change).
  { id: 'claims', path: '/claims', permissionKeys: ['admin_panel', 'billing'] },
  { id: 'claims-new', path: '/claims/new', permissionKeys: ['admin_panel', 'billing'] },
  { id: 'claims-discover', path: '/claims/discover', permissionKeys: ['admin_panel', 'billing'] },
  { id: 'claims-settings', path: '/claims/settings', permissionKeys: ['admin_panel', 'billing'] },
  { id: 'claims-settings-payers', path: '/claims/settings/payers', permissionKeys: ['admin_panel', 'billing'] },
  { id: 'claims-validating', path: '/claims/:id/validating', permissionKeys: ['admin_panel', 'billing'] },
  { id: 'claims-case', path: '/claims/:id', permissionKeys: ['admin_panel', 'billing'] },
  { id: 'settings', path: '/settings', permissionKeys: ['admin_panel'], showInMobileNav: true },
  { id: 'subscription', path: '/subscription', permissionKeys: ['admin_panel'], navLabel: 'Subscription', navIcon: Crown, showInSidebar: true },
  { id: 'chain', path: '/chain', permissionKeys: ['admin_panel'] },
  { id: 'abdm', path: '/abdm', permissionKeys: ['abdm'], navLabel: 'ABHA / ABDM', navIcon: FileBadge2, showInSidebar: true },
  { id: 'leads', path: '/leads', permissionKeys: ['leads'], navLabel: 'HCRM', navIcon: Megaphone, showInSidebar: true },
  { id: 'ipd-workspace', path: '/ipd-workspace', permissionKeys: ['ipd'], navLabel: 'IPD', navIcon: Hotel, showInSidebar: true, showInMobileNav: true },
  { id: 'ipd-workspace-patient', path: '/ipd-workspace/patient/:id', permissionKeys: ['ipd'] },
  { id: 'inventory', path: '/inventory', permissionKeys: ['inventory'], navLabel: 'Inventory', navIcon: Boxes, showInSidebar: true },
  { id: 'pathology', path: '/pathology', permissionKeys: ['pathology'], navLabel: 'Pathology Lab', navIcon: FlaskConical, showInSidebar: true },
  { id: 'pathology-order', path: '/pathology/orders/:orderId', permissionKeys: ['pathology'] },
  { id: 'ot-board', path: '/ot-board', permissionKeys: ['ot_board'], navLabel: 'OT Board', navIcon: ActivityIcon, showInSidebar: true },
  { id: 'icu-board', path: '/icu-board', permissionKeys: ['icu_board'], navLabel: 'ICU Board', navIcon: HeartPulse, showInSidebar: true },
  { id: 'nursing-station', path: '/nursing-station', permissionKeys: ['nursing_station'], navLabel: 'Nursing Station', navIcon: ClipboardList, showInSidebar: true },
  { id: 'dashboard', path: '/dashboard', permissionKeys: ['doc_board'], navLabel: 'Doctor Board', navIcon: LayoutDashboard, showInSidebar: true },
  { id: 'calendar', path: '/calendar', permissionKeys: ['doctor_calendar'] },
  { id: 'appointment-dashboard', path: '/appointment-dashboard', permissionKeys: ['appointment_scheduler'], navLabel: 'Appointments', navIcon: Calendar, showInSidebar: true, showInMobileNav: true },
  { id: 'appointment-booking', path: '/appointment-booking', permissionKeys: ['appointment_booking'] },
  { id: 'patients', path: '/patients', permissionKeys: ['patients'], navLabel: 'Patients', navIcon: Users, showInSidebar: true },
  { id: 'patient-detail', path: '/patient/:patientId', permissionKeys: ['patients'] },
  { id: 'patient-new', path: '/patient/new', permissionKeys: ['patients'] },
  { id: 'billing', path: '/billing', permissionKeys: ['billing'], navLabel: 'Billing', navIcon: IndianRupee, showInSidebar: true, showInMobileNav: true },
  { id: 'billing-ledger', path: '/billing/ledger', permissionKeys: ['billing'] },
  { id: 'billing-appointment', path: '/billing/:appointmentId', permissionKeys: ['billing'] },
  { id: 'billing-encounter', path: '/billing/encounter/:encounterId', permissionKeys: ['billing'] },
  { id: 'pharmacy-retail', path: '/pharmacy-retail', permissionKeys: ['pharmacy'], navLabel: 'Pharmacy Retail', navIcon: Pill, showInSidebar: true },
  // Health Wiki: articles waiting for this doctor's medical review. The key must exist in the backend's
  // permission seed and be granted to doctor roles before the menu item appears for anyone.
  { id: 'health-wiki', path: '/health-wiki', permissionKeys: ['health_wiki'], navLabel: 'Health Wiki', navIcon: BookOpen, showInSidebar: true },
  { id: 'health-wiki-topics', path: '/health-wiki/topics', permissionKeys: ['health_wiki'] },
  { id: 'health-wiki-article', path: '/health-wiki/:slug', permissionKeys: ['health_wiki'] },
  { id: 'hr', path: '/hr', permissionKeys: ['hr.manage_employees', 'hr.view_dashboard'] },
  { id: 'print-preview', path: '/print-preview', permissionKeys: ['print_preview'] },
];

function pathSegmentsMatch(pattern: string, actual: string): boolean {
  const patternParts = pattern.split('/').filter(Boolean);
  const actualParts = actual.split('/').filter(Boolean);
  if (patternParts.length !== actualParts.length) return false;
  return patternParts.every((part, i) => part.startsWith(':') || part === actualParts[i]);
}

export function getBoardAccessRule(path: string): BoardAccessRule | undefined {
  return BOARD_ACCESS.find((rule) => pathSegmentsMatch(rule.path, path));
}

export function getRequiredPermissions(path: string): PermissionKey[] | undefined {
  return getBoardAccessRule(path)?.permissionKeys;
}

/**
 * Doc Board redesign (D39, D64, D80): a doctor-only account sees just these items, in this order.
 * UI hiding only. The server still grants the Doctor role more keys, see docs/docboard/backend-needs.md.
 */
export const DOCTOR_NAV_IDS = ['dashboard', 'ipd-workspace', 'ot-board', 'icu-board', 'chat', 'health-wiki'] as const;

/** Pure Doctor role (not Admin or AdminDoctor) gets the doctor strip; everyone else is unchanged. */
export function isDoctorOnlyRole(roles: string[]): boolean {
  return roles.includes('Doctor') && !roles.includes('Admin') && !roles.includes('AdminDoctor');
}

/** Whether a nav item id may be shown for these roles. */
export function isNavIdAllowedForRoles(id: string, roles: string[]): boolean {
  return !isDoctorOnlyRole(roles) || (DOCTOR_NAV_IDS as readonly string[]).includes(id);
}
