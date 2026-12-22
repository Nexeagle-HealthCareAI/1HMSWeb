import { apiClient } from '@/services/axiosClient';
import { API_ENDPOINTS } from '@/app/api';

/** Each array is male, female, other, not recorded. */
export interface CatchmentCounts {
  patients: number[];
  visits: number[];
  admissions: number[];
  prevPatients: number[];
  prevVisits: number[];
  prevAdmissions: number[];
}

export interface CatchmentArea {
  key: string;
  name: string;
  blockKey: string | null;
  block: string | null;
  district: string | null;
  state: string | null;
  pincode: string | null;
  latitude: number;
  longitude: number;
  distanceKm: number;
  /** pincode, block or district: how the position was found. */
  placedBy: string;
  counts: CatchmentCounts;
}

export interface CatchmentBucket {
  start: string;
  /** The five bands, over 160 km, not placed. */
  bands: number[];
  /** Male, female, other, not recorded. */
  sexes: number[];
}

export interface CatchmentData {
  from: string;
  to: string;
  hospitalName: string;
  hospitalLatitude: number | null;
  hospitalLongitude: number | null;
  bandEdgesKm: number[];
  blocks: CatchmentArea[];
  places: CatchmentArea[];
  unplaced: CatchmentCounts;
  seriesUnit: 'week' | 'month';
  series: CatchmentBucket[];
}

export interface CatchmentResponse {
  success: boolean;
  message: string;
  data: CatchmentData | null;
}

export const fetchCatchment = (hospitalId: string, from?: string, to?: string) =>
  apiClient.get<CatchmentResponse>(API_ENDPOINTS.HOSPITALS.GET_CATCHMENT(hospitalId, from, to));
