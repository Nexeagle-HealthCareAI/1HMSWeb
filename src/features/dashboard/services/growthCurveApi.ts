import { apiClient } from '@/services/axiosClient';
import { API_ENDPOINTS } from '@/app/api';

export type GrowthMeasure = 'visits' | 'patients' | 'admissions' | 'revenue';
export type GrowthPeriod = 'day' | 'week' | 'month' | 'year';

export interface GrowthCurvePoint {
  start: string;
  end: string;
  actual: number | null;
  forecast: number | null;
  low: number | null;
  high: number | null;
  /** What the forecast said for this period on the day before it began. */
  earlierForecast: number | null;
  isCurrent: boolean;
  soFar: number | null;
}

export interface GrowthCurveData {
  measure: GrowthMeasure;
  period: GrowthPeriod;
  unit: 'count' | 'rupees';
  today: string;
  hasForecast: boolean;
  points: GrowthCurvePoint[];
  lastCompleteValue: number | null;
  previousCompleteValue: number | null;
  lastChangePercent: number | null;
  recentChangePercent: number | null;
  recentPeriods: number;
  averageErrorPercent: number | null;
  backtestCount: number;
  trendPercent: number;
  busiestWeekday: string | null;
  busiestWeekdayPercent: number | null;
  quietestWeekday: string | null;
  quietestWeekdayPercent: number | null;
  highestMonth: number | null;
  highestMonthPercent: number | null;
  lowestMonth: number | null;
  lowestMonthPercent: number | null;
  completePeriods: number;
}

export interface GrowthCurveResponse {
  success: boolean;
  message: string;
  data: GrowthCurveData | null;
}

export const fetchGrowthCurve = (hospitalId: string, measure: GrowthMeasure, period: GrowthPeriod) =>
  apiClient.get<GrowthCurveResponse>(API_ENDPOINTS.HOSPITALS.GET_GROWTH_CURVE(hospitalId, measure, period));
