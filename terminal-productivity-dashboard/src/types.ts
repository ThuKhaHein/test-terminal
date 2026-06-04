/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface DailyLog {
  logId: string;
  recordId: string;
  logDate: string; // YYYY-MM-DD
  shift: 'Day' | 'Night';
  opsStart: string; // ISO datetime
  opsEnd: string; // ISO datetime
  quantityHandled: number; // MT
  mechDelay: number; // hours
  operDelay: number; // hours
  weatherDelay: number; // hours
  otherDelay: number; // hours
  gangSize: number;
  comments: string;
  // Calculated fields for UI
  operatingHrs?: number; 
  totalDelayHrs?: number;
}

export interface VesselRecord {
  recordId: string;
  vesselName: string;
  imoNumber: string;
  grossTonnage: number;
  loa: number; // Length Overall in meters
  breadth: number; // breadth in meters
  arrivalDraught: number; // draught in meters
  cargoType: string;
  cargoQty: number; // Metric Tons (MT)
  arrival: string; // ISO datetime
  departure: string; // ISO datetime
  
  // Aggregated / Calculated KPIs
  opsStart?: string | null;
  opsEnd?: string | null;
  mechDelay?: number;
  operDelay?: number;
  weatherDelay?: number;
  otherDelay?: number;
  gangSize?: string; // formatted string or number
  turnaroundTimeHrs?: string;
  stayDays?: string;
  grossTimeHrs?: string;
  totalIdleHrs?: string;
  netTimeHrs?: string;
  grossRate?: string;
  netRate?: string;
  shipRate?: string;
  idleTimePct?: string;
}

export interface DashboardSummary {
  totalCargo: number;
  avgNetRate: number;
  avgShipRate: number;
  avgIdlePct: number;
  avgGrossRate: number;
  berthOccupancy: number; // calculated as (total turnaround hours / default 720 hours monthly period) * 100
  berthUtilization: number; // calculated as (total active cargo ops time / default 720 hours monthly period) * 100
}

export interface DelayAnalysis {
  mechanical: number;
  operational: number;
  weather: number;
  other: number;
}

export interface CargoPerformanceItem {
  cargoType: string;
  vesselsHandled: number;
  avgNetRate: number;
  avgShipRate: number;
  avgIdlePct: number;
}

export interface DashboardData {
  summary: DashboardSummary;
  delayAnalysis: DelayAnalysis;
  vesselRanking: VesselRecord[];
  cargoPerformance: CargoPerformanceItem[];
}
