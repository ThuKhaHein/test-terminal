/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { VesselRecord, DailyLog, DashboardData, CargoPerformanceItem } from '../types';

// Helper to calculate calculations precisely
export function calculateVesselKPIs(record: Omit<VesselRecord, 'opsStart' | 'opsEnd'>, logs: DailyLog[]): VesselRecord {
  const recordId = record.recordId;
  const vesselLogs = logs.filter(log => log.recordId === recordId);

  const startTimes: number[] = [];
  const endTimes: number[] = [];
  let totalMechDelay = 0;
  let totalOperDelay = 0;
  let totalWeatherDelay = 0;
  let totalOtherDelay = 0;
  let totalGangSize = 0;
  let logCount = 0;

  vesselLogs.forEach(log => {
    const opsStart = log.opsStart ? new Date(log.opsStart).getTime() : 0;
    const opsEnd = log.opsEnd ? new Date(log.opsEnd).getTime() : 0;
    if (opsStart > 0) startTimes.push(opsStart);
    if (opsEnd > 0) endTimes.push(opsEnd);

    totalMechDelay += parseFloat(String(log.mechDelay)) || 0;
    totalOperDelay += parseFloat(String(log.operDelay)) || 0;
    totalWeatherDelay += parseFloat(String(log.weatherDelay)) || 0;
    totalOtherDelay += parseFloat(String(log.otherDelay)) || 0;
    totalGangSize += parseInt(String(log.gangSize)) || 0;
    logCount++;
  });

  const parsedArrival = record.arrival ? new Date(record.arrival).getTime() : 0;

  const minOpsStart = startTimes.length > 0 ? Math.min(...startTimes) : 0;
  const maxOpsEnd = endTimes.length > 0 ? Math.max(...endTimes) : 0;

  // Dynamic departure logic: "departure datetime logic should be the end of the daily log after the final loading or discharging"
  // If daily logs are available, the departure is set dynamically to the max opsEnd timestamp.
  const parsedDeparture = record.departure ? new Date(record.departure).getTime() : 0;
  const computedDeparture = maxOpsEnd > 0 ? maxOpsEnd : parsedDeparture;

  const turnaroundTime = computedDeparture > parsedArrival ? (computedDeparture - parsedArrival) / 36e5 : 0;

  const grossTime = (minOpsStart > 0 && maxOpsEnd > 0) ? (maxOpsEnd - minOpsStart) / 36e5 : 0;
  const totalIdleHrs = totalMechDelay + totalOperDelay + totalWeatherDelay + totalOtherDelay;
  const netTime = grossTime > totalIdleHrs ? grossTime - totalIdleHrs : 0;
  const avgGangSize = logCount > 0 ? totalGangSize / logCount : 0;

  const cargoQty = parseFloat(String(record.cargoQty)) || 0;

  return {
    ...record,
    departure: computedDeparture > 0 ? new Date(computedDeparture).toISOString() : record.departure,
    opsStart: minOpsStart > 0 ? new Date(minOpsStart).toISOString() : null,
    opsEnd: maxOpsEnd > 0 ? new Date(maxOpsEnd).toISOString() : null,
    mechDelay: totalMechDelay,
    operDelay: totalOperDelay,
    weatherDelay: totalWeatherDelay,
    otherDelay: totalOtherDelay,
    gangSize: avgGangSize.toFixed(1),
    turnaroundTimeHrs: turnaroundTime.toFixed(2),
    stayDays: (turnaroundTime / 24).toFixed(2),
    grossTimeHrs: grossTime.toFixed(2),
    totalIdleHrs: totalIdleHrs.toFixed(2),
    netTimeHrs: netTime.toFixed(2),
    grossRate: grossTime > 0 ? (cargoQty / grossTime).toFixed(2) : '0.00',
    netRate: netTime > 0 ? (cargoQty / netTime).toFixed(2) : '0.00',
    shipRate: turnaroundTime > 0 ? (cargoQty / turnaroundTime).toFixed(2) : '0.00',
    idleTimePct: grossTime > 0 ? ((totalIdleHrs / grossTime) * 100).toFixed(2) : '0.00',
  };
}

export function compileDashboardData(records: VesselRecord[]): DashboardData {
  if (records.length === 0) {
    return {
      summary: { totalCargo: 0, avgNetRate: 0, avgShipRate: 0, avgIdlePct: 0, avgGrossRate: 0, berthOccupancy: 0, berthUtilization: 0 },
      delayAnalysis: { mechanical: 0, operational: 0, weather: 0, other: 0 },
      vesselRanking: [],
      cargoPerformance: []
    };
  }

  const totalCargo = records.reduce((sum, r) => sum + (parseFloat(String(r.cargoQty)) || 0), 0);
  const avgNetRate = records.length > 0 ? records.reduce((sum, r) => sum + (parseFloat(r.netRate || '0') || 0), 0) / records.length : 0;
  const avgShipRate = records.length > 0 ? records.reduce((sum, r) => sum + (parseFloat(r.shipRate || '0') || 0), 0) / records.length : 0;
  const avgGrossRate = records.length > 0 ? records.reduce((sum, r) => sum + (parseFloat(r.grossRate || '0') || 0), 0) / records.length : 0;

  const totalGrossTime = records.reduce((sum, r) => sum + (parseFloat(r.grossTimeHrs || '0') || 0), 0);
  const totalIdleTime = records.reduce((sum, r) => sum + (parseFloat(r.totalIdleHrs || '0') || 0), 0);
  const avgIdlePct = totalGrossTime > 0 ? (totalIdleTime / totalGrossTime) * 100 : 0;

  const totalTurnaroundTime = records.reduce((sum, r) => sum + (parseFloat(r.turnaroundTimeHrs || '0') || 0), 0);
  // Using a 30-day month (720 Hrs) as default period to calculate Berth Occupancy % as described in Step 3
  const berthOccupancy = Math.min((totalTurnaroundTime / 720) * 100, 100);

  // Calculate Berth Utilization %: (total active cargo ops time / 720 hours) * 100
  // totalNetTime represents the net operating hours where cargo is actively moving (excluding delay/idle hours)
  const totalNetTime = records.reduce((sum, r) => sum + (parseFloat(r.netTimeHrs || '0') || 0), 0);
  const berthUtilization = Math.min((totalNetTime / 720) * 100, 100);

  const delayAnalysis = {
    mechanical: records.reduce((sum, r) => sum + (r.mechDelay || 0), 0),
    operational: records.reduce((sum, r) => sum + (r.operDelay || 0), 0),
    weather: records.reduce((sum, r) => sum + (r.weatherDelay || 0), 0),
    other: records.reduce((sum, r) => sum + (r.otherDelay || 0), 0)
  };

  const vesselRanking = [...records]
    .sort((a, b) => (parseFloat(b.netRate || '0') || 0) - (parseFloat(a.netRate || '0') || 0))
    .slice(0, 5);

  const cargoPerformanceMap: { [key: string]: { vessels: number, totalNetRate: number, totalShipRate: number, totalIdlePct: number } } = {};
  
  records.forEach(r => {
    const cargoType = r.cargoType || 'Unknown';
    if (!cargoPerformanceMap[cargoType]) {
      cargoPerformanceMap[cargoType] = { vessels: 0, totalNetRate: 0, totalShipRate: 0, totalIdlePct: 0 };
    }
    cargoPerformanceMap[cargoType].vessels++;
    cargoPerformanceMap[cargoType].totalNetRate += parseFloat(r.netRate || '0') || 0;
    cargoPerformanceMap[cargoType].totalShipRate += parseFloat(r.shipRate || '0') || 0;
    cargoPerformanceMap[cargoType].totalIdlePct += parseFloat(r.idleTimePct || '0') || 0;
  });

  const cargoPerformance: CargoPerformanceItem[] = Object.keys(cargoPerformanceMap).map(type => {
    const data = cargoPerformanceMap[type];
    return {
      cargoType: type,
      vesselsHandled: data.vessels,
      avgNetRate: data.vessels > 0 ? data.totalNetRate / data.vessels : 0,
      avgShipRate: data.vessels > 0 ? data.totalShipRate / data.vessels : 0,
      avgIdlePct: data.vessels > 0 ? data.totalIdlePct / data.vessels : 0,
    };
  });

  return {
    summary: { totalCargo, avgNetRate, avgShipRate, avgIdlePct, avgGrossRate, berthOccupancy, berthUtilization },
    delayAnalysis,
    vesselRanking,
    cargoPerformance
  };
}

// 2026 Seeding Data
export const INITIAL_VESSELS: Omit<VesselRecord, 'opsStart' | 'opsEnd'>[] = [
  {
    recordId: "vessel-1",
    vesselName: "M/V Star Ocean",
    imoNumber: "9432098",
    grossTonnage: 43500,
    loa: 225,
    breadth: 32.2,
    arrivalDraught: 12.8,
    cargoType: "Coal",
    cargoQty: 58000,
    arrival: "2026-05-15T06:00:00Z",
    departure: "2026-05-17T18:00:00Z",
  },
  {
    recordId: "vessel-2",
    vesselName: "M/V Capricorn Miner",
    imoNumber: "9566324",
    grossTonnage: 91200,
    loa: 292,
    breadth: 45.0,
    arrivalDraught: 16.5,
    cargoType: "Iron Ore",
    cargoQty: 115000,
    arrival: "2026-05-19T10:00:00Z",
    departure: "2026-05-22T22:00:00Z",
  },
  {
    recordId: "vessel-3",
    vesselName: "M/V Pacific Wheat",
    imoNumber: "9211044",
    grossTonnage: 31000,
    loa: 180,
    breadth: 28.4,
    arrivalDraught: 10.2,
    cargoType: "Grain",
    cargoQty: 38000,
    arrival: "2026-05-24T08:00:00Z",
    departure: "2026-05-26T12:00:00Z",
  },
  {
    recordId: "vessel-4",
    vesselName: "M/V Atlantic Bauxite",
    imoNumber: "9781190",
    grossTonnage: 48000,
    loa: 229,
    breadth: 32.2,
    arrivalDraught: 13.1,
    cargoType: "Bauxite",
    cargoQty: 64000,
    arrival: "2026-05-28T14:00:00Z",
    departure: "2026-05-31T02:00:00Z",
  }
];

export const INITIAL_LOGS: DailyLog[] = [
  // M/V Star Ocean Logs (vessel-1)
  {
    logId: "log-1",
    recordId: "vessel-1",
    logDate: "2026-05-15",
    shift: "Day",
    opsStart: "2026-05-15T08:00:00Z",
    opsEnd: "2026-05-15T20:00:00Z",
    quantityHandled: 15000,
    mechDelay: 0.5,
    operDelay: 1.0,
    weatherDelay: 0,
    otherDelay: 0.5,
    gangSize: 12,
    comments: "Shift start, hatches opened, loader aligned, slight mechanical issue with belt conveyor."
  },
  {
    logId: "log-2",
    recordId: "vessel-1",
    logDate: "2026-05-15",
    shift: "Night",
    opsStart: "2026-05-15T20:00:00Z",
    opsEnd: "2026-05-16T08:00:00Z",
    quantityHandled: 16000,
    mechDelay: 0,
    operDelay: 0.5,
    weatherDelay: 0,
    otherDelay: 0,
    gangSize: 10,
    comments: "Steady operations, good visibility."
  },
  {
    logId: "log-3",
    recordId: "vessel-1",
    logDate: "2026-05-16",
    shift: "Day",
    opsStart: "2026-05-16T08:00:00Z",
    opsEnd: "2026-05-16T20:00:00Z",
    quantityHandled: 14000,
    mechDelay: 1.5,
    operDelay: 0.5,
    weatherDelay: 0,
    otherDelay: 0,
    gangSize: 12,
    comments: "Loader boom system hydraulic line leak resolved, 1.5hr mechanical delay."
  },
  {
    logId: "log-4",
    recordId: "vessel-1",
    logDate: "2026-05-16",
    shift: "Night",
    opsStart: "2026-05-16T20:00:00Z",
    opsEnd: "2026-05-17T08:00:00Z",
    quantityHandled: 13000,
    mechDelay: 0,
    operDelay: 1.0,
    weatherDelay: 1.5,
    otherDelay: 0,
    gangSize: 10,
    comments: "Heavy rain squalls from midnight, operations suspended for safety."
  },

  // M/V Capricorn Miner (vessel-2)
  {
    logId: "log-5",
    recordId: "vessel-2",
    logDate: "2026-05-19",
    shift: "Night",
    opsStart: "2026-05-19T12:00:00Z",
    opsEnd: "2026-05-19T23:59:00Z",
    quantityHandled: 25000,
    mechDelay: 0,
    operDelay: 0.5,
    weatherDelay: 0,
    otherDelay: 0.5,
    gangSize: 14,
    comments: "Initial draught survey completed, loading commenced."
  },
  {
    logId: "log-6",
    recordId: "vessel-2",
    logDate: "2026-05-20",
    shift: "Day",
    opsStart: "2026-05-20T00:00:00Z",
    opsEnd: "2026-05-20T12:00:00Z",
    quantityHandled: 30000,
    mechDelay: 0.5,
    operDelay: 0,
    weatherDelay: 0,
    otherDelay: 0,
    gangSize: 16,
    comments: "Optimal loading rate, high grade ore."
  },
  {
    logId: "log-7",
    recordId: "vessel-2",
    logDate: "2026-05-20",
    shift: "Night",
    opsStart: "2026-05-20T12:00:00Z",
    opsEnd: "2026-05-21T00:00:00Z",
    quantityHandled: 28000,
    mechDelay: 0,
    operDelay: 1.0,
    weatherDelay: 0,
    otherDelay: 1.0,
    gangSize: 14,
    comments: "Trimming required, vessel shifting hold sequence."
  },
  {
    logId: "log-8",
    recordId: "vessel-2",
    logDate: "2026-05-21",
    shift: "Day",
    opsStart: "2026-05-21T00:00:00Z",
    opsEnd: "2026-05-21T12:00:00Z",
    quantityHandled: 32000,
    mechDelay: 0,
    operDelay: 0,
    weatherDelay: 0,
    otherDelay: 0,
    gangSize: 16,
    comments: "Excellent dry day, peak rates."
  }
];
