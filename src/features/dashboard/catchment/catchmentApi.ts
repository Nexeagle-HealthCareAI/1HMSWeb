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
  /** Km from the hospital to the nearest edge of the block's outline; the same as distanceKm without one. */
  nearestKm?: number;
  /** The block's code in the Local Government Directory, when its name matched. */
  blockCode?: number | null;
  /** The block has an official outline on the map. */
  hasShape?: boolean;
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
  /** Official block outlines are loaded on the server. */
  hasBlockShapes?: boolean;
}

export interface CatchmentResponse {
  success: boolean;
  message: string;
  data: CatchmentData | null;
}

export const fetchCatchment = (hospitalId: string, from?: string, to?: string) =>
  apiClient.get<CatchmentResponse>(API_ENDPOINTS.HOSPITALS.GET_CATCHMENT(hospitalId, from, to));

export interface CatchmentShapesResponse {
  success: boolean;
  message: string;
  /** Credit for the boundaries, shown on the map. */
  attribution: string;
  /** Block outlines within 200 km: properties code, name, district, state, lat, lng, nearestKm. */
  shapes: GeoJSON.FeatureCollection | null;
}

export const fetchCatchmentShapes = (hospitalId: string) =>
  apiClient.get<CatchmentShapesResponse>(API_ENDPOINTS.HOSPITALS.GET_CATCHMENT_SHAPES(hospitalId));
