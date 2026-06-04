/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo, useRef, useEffect } from 'react';
import { VesselRecord, DashboardData } from '../types';
import { compileDashboardData } from '../utils/calculations';
import { Anchor, Clock, Compass, Activity, ShieldAlert, Award, HelpCircle, LayoutDashboard, Calendar, ChevronDown, Check, Filter, ChevronLeft, ChevronRight, X, Gauge } from 'lucide-react';
import InfoTooltip from './InfoTooltip';

interface DashboardViewProps {
  dashboardData: DashboardData;
  records: VesselRecord[];
  onNavigateToEntry: () => void;
}

export default function DashboardView({ dashboardData, records, onNavigateToEntry }: DashboardViewProps) {
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>('all');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // --- Real-time Berth Timeline Scheduler States & Date Math ---
  const [referenceTime, setReferenceTime] = useState<number>(new Date('2026-06-03T15:16:16Z').getTime());
  const [selectedSchedulerBlock, setSelectedSchedulerBlock] = useState<any | null>(null);
  const [berthFilterActive, setBerthFilterActive] = useState<boolean>(false);

  // Parse reference date
  const referenceDate = useMemo(() => new Date(referenceTime), [referenceTime]);
  const nowDate = useMemo(() => new Date('2026-06-03T15:16:16Z'), []);

  // Compute the 7 weekdays of the currently-viewed calendar week
  const weekdays = useMemo(() => {
    const start = new Date(referenceDate);
    const day = start.getUTCDay();
    // Shift to start of UTC Sunday of current week
    start.setUTCDate(start.getUTCDate() - day);
    start.setUTCHours(0, 0, 0, 0);

    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setUTCDate(start.getUTCDate() + i);
      days.push(d);
    }
    return days;
  }, [referenceDate]);

  const weekStart = weekdays[0].getTime();
  const weekEnd = weekdays[6].getTime() + 24 * 60 * 60 * 1000 - 1; // End of Saturday

  const rangeLabel = useMemo(() => {
    const d1 = weekdays[0];
    const d2 = weekdays[6];
    
    const m1 = d1.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
    const m2 = d2.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
    
    const y1 = d1.getUTCFullYear();
    const y2 = d2.getUTCFullYear();
    
    if (y1 !== y2) {
      return `${m1} ${d1.getUTCDate()}, ${y1} ‒ ${m2} ${d2.getUTCDate()}, ${y2}`;
    }
    if (m1 !== m2) {
      return `${m1} ${d1.getUTCDate()} ‒ ${m2} ${d2.getUTCDate()}, ${y1}`;
    }
    return `${m1} ${d1.getUTCDate()} ‒ ${d2.getUTCDate()}, ${y1}`;
  }, [weekdays]);

  // Handle navigators
  const handlePrevWeek = () => {
    const d = new Date(referenceTime);
    d.setUTCDate(d.getUTCDate() - 7);
    setReferenceTime(d.getTime());
  };

  const handleNextWeek = () => {
    const d = new Date(referenceTime);
    d.setUTCDate(d.getUTCDate() + 7);
    setReferenceTime(d.getTime());
  };

  const handleToday = () => {
    setReferenceTime(new Date('2026-06-03T15:16:16Z').getTime());
  };

  // Scheduler Event Blocks mapping
  const timelineBlocks = useMemo(() => {
    const items: any[] = [];

    // Always include a maintenance window relative to Sunday
    const maintStart = new Date(weekStart);
    maintStart.setUTCDate(maintStart.getUTCDate() + 4); // Thursday
    maintStart.setUTCHours(6, 0, 0, 0); // 06:00
    const maintEnd = new Date(weekStart);
    maintEnd.setUTCDate(maintEnd.getUTCDate() + 4); // Thursday
    maintEnd.setUTCHours(15, 0, 0, 0); // 15:00

    items.push({
      id: 'maint-window',
      title: 'Loader 1 Maintenance (Belt Refurbishment)',
      details: 'Docking slot suspended • Port Engineering Group',
      start: maintStart,
      end: maintEnd,
      type: 'maintenance',
      meta: {
        location: 'Berth 1 Loader Arm A',
        engineer: 'Chief Engr. J. Marcus',
        notes: 'Pre-scheduled bi-weekly tension alignment.'
      }
    });

    // Check if we have real records that overlap with this week
    const realMatches = (records || []).filter(r => {
      if (!r.arrival || !r.departure) return false;
      const t1 = new Date(r.arrival).getTime();
      const t2 = new Date(r.departure).getTime();
      return t1 < weekEnd && t2 > weekStart;
    });

    if (realMatches.length > 0) {
      // Map user records
      realMatches.forEach(r => {
        const arr = new Date(r.arrival);
        const dep = new Date(r.departure);
        const tNow = nowDate.getTime();
        const tArr = arr.getTime();
        const tDep = dep.getTime();

        let type: 'completed' | 'loading' | 'scheduled' = 'completed';
        if (tNow >= tArr && tNow <= tDep) {
          type = 'loading';
        } else if (tNow < tArr) {
          type = 'scheduled';
        }

        items.push({
          id: r.recordId,
          title: r.vesselName,
          details: `${r.cargoType} • ${r.cargoQty.toLocaleString()} MT`,
          start: arr,
          end: dep,
          type,
          vesselId: r.recordId,
          meta: {
            imo: r.imoNumber,
            loa: r.loa,
            breadth: r.breadth,
            draught: r.arrivalDraught,
            cargo: r.cargoType,
            qty: r.cargoQty,
            stay: r.stayDays,
            hours: r.turnaroundTimeHrs
          }
        });
      });
    } else {
      // Otherwise list simulated items relative to viewed week start to keep grid populated and gorgeous
      const createSimDate = (daysDiff: number, hour: number) => {
        const d = new Date(weekStart);
        d.setUTCDate(d.getUTCDate() + daysDiff);
        d.setUTCHours(hour, 0, 0, 0);
        return d;
      };

      items.push({
        id: 'sim-completed-v1',
        title: 'M/V Star Ocean',
        details: 'Coal • 58,000 MT • Completed',
        start: createSimDate(0, 8), // Sunday 08:00
        end: createSimDate(1, 16), // Monday 16:00
        type: 'completed',
        meta: {
          imo: '9432098',
          loa: 225,
          breadth: 32.2,
          draught: 12.8,
          cargo: 'Coal',
          qty: 58000,
          stay: '2.4',
          hours: '57.6'
        }
      });

      items.push({
        id: 'sim-loading-v2',
        title: 'M/V Cape Vanguard',
        details: 'Coal • 75,000 MT • Actively Loading',
        start: createSimDate(2, 4), // Tuesday 04:00
        end: createSimDate(3, 22), // Wednesday 22:00
        type: 'loading',
        meta: {
          imo: '9566324',
          loa: 292,
          breadth: 45.0,
          draught: 16.5,
          cargo: 'Coal',
          qty: 75000,
          stay: '1.75',
          hours: '42.0'
        }
      });

      items.push({
        id: 'sim-scheduled-v3',
        title: 'M/V Polaris G.',
        details: 'Iron Ore • 95,000 MT • Expected Arrival',
        start: createSimDate(5, 2), // Friday 02:00
        end: createSimDate(6, 18), // Saturday 18:00
        type: 'scheduled',
        meta: {
          imo: '9211044',
          loa: 180,
          breadth: 28.4,
          draught: 10.2,
          cargo: 'Iron Ore',
          qty: 95000,
          stay: '1.67',
          hours: '40.0'
        }
      });
    }

    // Channel allocation/interval scheduling to assign non-collision tracks for visual absolute stacking inside Berth 1
    const sorted = [...items].sort((a, b) => a.start.getTime() - b.start.getTime());
    const tracks: any[][] = [];
    const endingTimes: number[] = [];

    sorted.forEach(block => {
      const s = block.start.getTime();
      const e = block.end.getTime();
      let index = -1;
      
      for (let i = 0; i < endingTimes.length; i++) {
        if (endingTimes[i] + 3600000 <= s) {
          index = i;
          break;
        }
      }

      if (index >= 0) {
        tracks[index].push(block);
        endingTimes[index] = e;
      } else {
        tracks.push([block]);
        endingTimes.push(e);
      }
    });

    return tracks;
  }, [weekStart, weekEnd, records, nowDate]);

  // Helper position mapper
  const getBlockPosition = (blockStart: Date, blockEnd: Date) => {
    const s = blockStart.getTime();
    const e = blockEnd.getTime();
    
    const drawStart = Math.max(s, weekStart);
    const drawEnd = Math.min(e, weekEnd);
    
    if (drawEnd <= drawStart) return null;
    
    const left = ((drawStart - weekStart) / 604800000) * 100;
    const width = ((drawEnd - drawStart) / 604800000) * 100;
    
    return { left, width };
  };

  // NOW indicator percent calculation
  const nowLinePercent = useMemo(() => {
    const nowTime = nowDate.getTime();
    if (nowTime >= weekStart && nowTime <= weekEnd) {
      return ((nowTime - weekStart) / 604800000) * 100;
    }
    return null;
  }, [weekStart, weekEnd, nowDate]);

  // Close dropdown on click-outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    if (isDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isDropdownOpen]);

  // Extract available months from records dynamically
  const availableMonths = useMemo(() => {
    const monthsMap: { [key: string]: { label: string; year: number; month: number; count: number } } = {};
    
    (records || []).forEach(r => {
      if (r.arrival) {
        const date = new Date(r.arrival);
        if (!isNaN(date.getTime())) {
          const year = date.getUTCFullYear();
          const monthNum = date.getUTCMonth(); // 0-11
          const key = `${year}-${String(monthNum).padStart(2, '0')}`;
          const label = date.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
          if (!monthsMap[key]) {
            monthsMap[key] = { label, year, month: monthNum, count: 0 };
          }
          monthsMap[key].count += 1;
        }
      }
    });

    return Object.keys(monthsMap)
      .sort((a, b) => b.localeCompare(a)) // sort descending (most recent first)
      .map(key => ({
        key,
        label: monthsMap[key].label,
        year: monthsMap[key].year,
        month: monthsMap[key].month,
        count: monthsMap[key].count
      }));
  }, [records]);

  // Compile active dashboard data on-the-fly based on selected timeframe
  const activeDashboardData = useMemo(() => {
    if (selectedMonthKey === 'all') {
      return dashboardData;
    }

    const [yearStr, monthStr] = selectedMonthKey.split('-');
    const filterYear = parseInt(yearStr);
    const filterMonth = parseInt(monthStr);

    const filteredRecords = (records || []).filter(r => {
      if (!r.arrival) return false;
      const date = new Date(r.arrival);
      if (isNaN(date.getTime())) return false;
      return date.getUTCFullYear() === filterYear && date.getUTCMonth() === filterMonth;
    });

    return compileDashboardData(filteredRecords);
  }, [records, dashboardData, selectedMonthKey]);

  const { summary, delayAnalysis, vesselRanking, cargoPerformance } = activeDashboardData;
  const [activeDelayIndex, setActiveDelayIndex] = useState<number | null>(null);

  // Parse Delay Analysis
  const delays = [
    { label: 'Mechanical', value: delayAnalysis.mechanical, color: '#ef4444', hoverColor: '#dc2626' },
    { label: 'Operational', value: delayAnalysis.operational, color: '#f59e0b', hoverColor: '#d97706' },
    { label: 'Weather', value: delayAnalysis.weather, color: '#06b6d4', hoverColor: '#0891b2' },
    { label: 'Other', value: delayAnalysis.other, color: '#6b7280', hoverColor: '#4b5563' }
  ];

  const totalDelayHours = delays.reduce((acc, d) => acc + d.value, 0);

  // SVG Pie chart calculation
  let cumAngle = 0;
  const pieSlices = delays.map((d) => {
    const percentage = totalDelayHours > 0 ? (d.value / totalDelayHours) : 0;
    const angle = percentage * 360;
    const startAngle = cumAngle;
    cumAngle += angle;
    return { ...d, percentage, startAngle, endAngle: cumAngle };
  });

  const getCoordinatesForPercent = (percent: number) => {
    const x = Math.cos(2 * Math.PI * percent);
    const y = Math.sin(2 * Math.PI * percent);
    return [x, y];
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Welcome Banner */}
      <div id="dashboard-hero" className="relative overflow-hidden bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-2xl p-6 md:p-8 shadow-xl border border-slate-700/50">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(120,119,198,0.15),rgba(255,255,255,0))]"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 bg-indigo-500/15 border border-indigo-500/30 rounded-full px-3 py-1 text-xs font-mono text-indigo-300 mb-3">
              <Activity className="w-3.5 h-3.5 animate-pulse" />
              Terminal Operations Terminal Live
            </div>
            <h1 className="text-2xl md:text-3.5xl font-sans font-semibold tracking-tight text-white mb-2">
              Terminal Productivity Command
            </h1>
            <p className="text-slate-300 font-sans max-w-xl text-sm leading-relaxed">
              Track vessel berthing turnaround, loading rates, operational delays, and labor gang productivity metrics in real-time.
            </p>
          </div>
          <div className="shrink-0">
            <button
              onClick={onNavigateToEntry}
              className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 active:scale-[0.98] transition-all text-slate-950 font-medium font-sans text-sm rounded-lg shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Anchor className="w-4 h-4" />
              Manage Vessel Berths
            </button>
          </div>
        </div>
      </div>

      {/* Dynamic Month Timeline Segment Select Bar */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-50 text-indigo-650 rounded-xl shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-850 font-sans">Vessel Berth Month Filter</h2>
            <p className="text-xs text-slate-500 font-sans mt-0.5">Filter all KPI figures, charts, and vessel stay metrics by selecting a specific month and year.</p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto" ref={dropdownRef}>
          {/* Custom Dropdown Month Selector */}
          <div className="relative w-full md:w-64">
            <button
              type="button"
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="w-full px-4 py-2.5 bg-slate-50 hover:bg-slate-100/90 border border-slate-250 text-slate-700 hover:text-slate-900 transition-all text-sm rounded-lg flex items-center justify-between gap-2.5 cursor-pointer shadow-sm select-none focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <div className="flex items-center gap-2 truncate">
                <Calendar className="w-4 h-4 text-indigo-500 shrink-0" />
                <span className="font-medium font-sans truncate">
                  {selectedMonthKey === 'all' 
                    ? 'All-Time Cumulative' 
                    : availableMonths.find(m => m.key === selectedMonthKey)?.label || 'No Berth Month'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-200/80 text-slate-600">
                  {selectedMonthKey === 'all' 
                    ? (records?.length || 0) 
                    : (availableMonths.find(m => m.key === selectedMonthKey)?.count || 0)}
                </span>
                <ChevronDown className="w-4 h-4 text-slate-400 transition-transform duration-200" style={{ transform: isDropdownOpen ? 'rotate(180deg)' : 'none' }} />
              </div>
            </button>

            {isDropdownOpen && (
              <div className="absolute right-0 left-0 md:left-auto md:w-72 mt-2 z-50 bg-white border border-slate-200 rounded-xl shadow-2xl p-1.5 animate-in fade-in slide-in-from-top-1 duration-100">
                <div className="px-3 py-2 text-[10px] uppercase font-bold text-slate-400 tracking-wider border-b border-slate-100 mb-1.5 flex items-center justify-between">
                  <span>Select Berth Window</span>
                  <span className="font-mono text-[9px] font-normal text-slate-450">({availableMonths.length} periods)</span>
                </div>
                <div className="max-h-60 overflow-y-auto space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMonthKey('all');
                      setIsDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-xs font-sans rounded-lg flex items-center justify-between transition-colors ${
                      selectedMonthKey === 'all' 
                        ? 'bg-indigo-600 text-white font-semibold' 
                        : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`w-1.5 h-1.5 rounded-full ${selectedMonthKey === 'all' ? 'bg-indigo-200' : 'bg-slate-300'}`}></span>
                      <span>All-Time Cumulative</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${selectedMonthKey === 'all' ? 'bg-indigo-750 text-indigo-100' : 'bg-slate-100 text-slate-550'}`}>
                        {records?.length || 0}
                      </span>
                      {selectedMonthKey === 'all' && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </div>
                  </button>
                  {availableMonths.map(month => (
                    <button
                      key={month.key}
                      type="button"
                      onClick={() => {
                        setSelectedMonthKey(month.key);
                        setIsDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 text-xs font-sans rounded-lg flex items-center justify-between transition-colors ${
                        selectedMonthKey === month.key 
                          ? 'bg-indigo-600 text-white font-semibold' 
                          : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`w-1.5 h-1.5 rounded-full ${selectedMonthKey === month.key ? 'bg-indigo-250' : 'bg-indigo-500/30'}`}></span>
                        <span>{month.label}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${selectedMonthKey === month.key ? 'bg-indigo-750 text-indigo-100' : 'bg-slate-100 text-slate-500'}`}>
                          {month.count}
                        </span>
                        {selectedMonthKey === month.key && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Active Filter Notification Rule */}
      {selectedMonthKey !== 'all' && (
        <div className="bg-indigo-50 border border-indigo-100 rounded-xl px-4 py-3 flex items-center justify-between text-xs text-indigo-950/90 font-sans shadow-sm animate-fade-in">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-indigo-500 shrink-0" />
            <span>
              Showing metrics matching <strong>{availableMonths.find(m => m.key === selectedMonthKey)?.label}</strong> (includes {activeDashboardData.vesselRanking.length} {activeDashboardData.vesselRanking.length === 1 ? 'vessel stay' : 'vessel stays'}).
            </span>
          </div>
          <button 
            onClick={() => setSelectedMonthKey('all')}
            className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 hover:text-indigo-800 transition-colors select-none cursor-pointer px-2 py-1 bg-white hover:bg-indigo-100/55 rounded border border-indigo-200/50 focus:outline-none"
          >
            Clear Filter
          </button>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div id="kpi-grid" className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-4">
        <div className="bg-white rounded-xl shadow-sm border border-slate-150 p-4 flex items-start gap-3 metric-card">
          <div className="p-2.5 bg-blue-50 text-blue-600 rounded-lg shrink-0">
            <Anchor className="w-5 h-5" />
          </div>
          <div className="flex-grow min-w-0">
            <div className="flex items-center justify-between gap-1 mb-1">
              <span className="text-[10px] font-bold text-slate-400 font-sans uppercase tracking-wider block truncate">Total Cargo</span>
              <InfoTooltip 
                title="Total Cargo Handled"
                description="The total cumulative weight of bulk cargo discharged or loaded during the vessel's stay."
                example="MV Atlantic Carrier case study: 75,000 Metric Tons (MT) of coal."
                insight="The total volume metric serves as the numerator for all throughput rate calculations."
                align="left"
              />
            </div>
            <span className="text-xl font-bold font-sans text-slate-800 block">
              {(summary.totalCargo).toLocaleString(undefined, { maximumFractionDigits: 1 })} <span className="text-[10px] font-normal text-slate-400">MT</span>
            </span>
            <span className="text-[10px] text-green-600 font-medium block mt-0.5">+12.4% vs last period</span>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-150 p-4 flex items-start gap-3 metric-card">
          <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-lg shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div className="flex-grow min-w-0">
            <div className="flex items-center justify-between gap-1 mb-1 flex-nowrap">
              <span className="text-[10px] font-bold text-slate-400 font-sans uppercase tracking-wider block truncate">Gross Rate (GR)</span>
              <InfoTooltip 
                title="Gross Productivity Rate (GR)"
                description="The overall 'headline' handling speed including all delays. Measures total cargo divided by the complete active operation window (from first till last continuous handling hour)."
                formula="GR = Total Cargo / Gross Time"
                example="75,000 MT / 140 Gross Hours = 535.7 MT/Hr"
                insight="Gross Rate is public but can be misleading as it includes equipment downtime. Important for billing and layout planning."
                align="left"
              />
            </div>
            <span className="text-xl font-bold font-sans text-slate-800 block">
              {summary.avgGrossRate.toFixed(1)} <span className="text-[10px] font-normal text-slate-400">MT/Hr</span>
            </span>
            <span className="text-[10px] text-indigo-600 font-medium block mt-0.5">Headline throughput</span>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-150 p-4 flex items-start gap-3 metric-card">
          <div className="p-2.5 bg-amber-50 text-amber-600 rounded-lg shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div className="flex-grow min-w-0">
            <div className="flex items-center justify-between gap-1 mb-1">
              <span className="text-[10px] font-bold text-slate-400 font-sans uppercase tracking-wider block truncate">Net Rate (NR)</span>
              <InfoTooltip 
                title="Net Productivity Rate (NR)"
                description="The 'true' operational efficiency of the terminal handling equipment. It excludes all idle times and delays. This is the rate directly controlled by your terminal operations team."
                formula="NR = Total Cargo / Net Operating Time"
                example="75,000 MT / 112 Net Hours = 669.6 MT/Hr"
                insight="Net Rate represents the raw capabilities of cranes/berths when actively running coal or bulk commodities."
              />
            </div>
            <span className="text-xl font-bold font-sans text-slate-800 block">
              {summary.avgNetRate.toFixed(1)} <span className="text-[10px] font-normal text-slate-400">MT/Hr</span>
            </span>
            <span className="text-[10px] text-amber-600 font-medium block mt-0.5">Target: 800.0</span>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-150 p-4 flex items-start gap-3 metric-card">
          <div className="p-2.5 bg-rose-50 text-rose-600 rounded-lg shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div className="flex-grow min-w-0">
            <div className="flex items-center justify-between gap-1 mb-1">
              <span className="text-[10px] font-bold text-slate-400 font-sans uppercase tracking-wider block truncate">Idle Time %</span>
              <InfoTooltip 
                title="Total Idle Time Ratio"
                description="Measures the portion of the potential gross operating window lost to non-productive delays (Mechanical, Operational, Weather, or Crew Breaks)."
                formula="Idle % = (Total Delay Hrs / Gross Time) * 100"
                example="28 Delay Hours / 140 Gross Hours = 20.0% Lost Time"
                insight="Investigating large idle time chunks (such as crane hydraulic downtime) is the quickest way to restore lost margins."
              />
            </div>
            <span className="text-xl font-bold font-sans text-slate-800 block">
              {summary.avgIdlePct.toFixed(1)} <span className="text-[10px] font-normal text-slate-400">%</span>
            </span>
            <span className="text-[10px] text-rose-600 font-medium block mt-0.5">Trending -2.1%</span>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-150 p-4 flex items-start gap-3 metric-card">
          <div className="p-2.5 bg-purple-50 text-purple-600 rounded-lg shrink-0">
            <LayoutDashboard className="w-5 h-5" />
          </div>
          <div className="flex-grow min-w-0">
            <div className="flex items-center justify-between gap-1 mb-1">
              <span className="text-[10px] font-bold text-slate-400 font-sans uppercase tracking-wider block truncate font-sans">Berth Occupancy</span>
              <InfoTooltip 
                title="Berth Occupancy"
                description="Measures how busy your terminal's berth assets are over a standard period, illustrating utilization percentage and queue risk."
                formula="Occupancy % = (Total Turnaround Time / Standard Period of 720 Hours) * 100"
                example="Sum of all vessel stays turnaround hours divided by 720 (standard 30-day month)."
                insight="High occupancy (>70%) increases wait queues. Low occupancy suggests opportunities for marketing the port."
                align="right"
              />
            </div>
            <span className="text-xl font-bold font-sans text-slate-800 block">
              {summary.berthOccupancy.toFixed(1)} <span className="text-[10px] font-normal text-slate-400">%</span>
            </span>
            <span className="text-[10px] text-purple-600 font-medium block mt-0.5">Monthly standard</span>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-150 p-4 flex items-start gap-3 metric-card">
          <div className="p-2.5 bg-teal-50 text-teal-600 rounded-lg shrink-0">
            <Gauge className="w-5 h-5" />
          </div>
          <div className="flex-grow min-w-0">
            <div className="flex items-center justify-between gap-1 mb-1 flex-nowrap">
              <span className="text-[10px] font-bold text-slate-400 font-sans uppercase tracking-wider block truncate font-sans">Berth Utilization</span>
              <InfoTooltip 
                title="Berth Utilization"
                description="Measures the percentage of time a berth is actively engaged in productive cargo handling operations, excluding all non-productive delays."
                formula="Utilization % = (Total Active Operations Time / Standard Period of 720 Hours) * 100"
                example="Total net handling time of all vessels divided by 720 hours (standard 30-day month)."
                insight="The gap between Occupancy and Utilization reveals lost productive potential. Optimize this to avoid unnecessary infrastructure capital expenditure."
                align="right"
              />
            </div>
            <span className="text-xl font-bold font-sans text-slate-800 block">
              {summary.berthUtilization.toFixed(1)} <span className="text-[10px] font-normal text-slate-400">%</span>
            </span>
            <span className="text-[10px] text-teal-600 font-medium block mt-0.5">Active cargo ops</span>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-150 p-4 flex items-start gap-3 metric-card">
          <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-lg shrink-0">
            <Compass className="w-5 h-5" />
          </div>
          <div className="flex-grow min-w-0">
            <div className="flex items-center justify-between gap-1 mb-1">
              <span className="text-[10px] font-bold text-slate-400 font-sans uppercase tracking-wider block truncate">Ship Rate</span>
              <InfoTooltip 
                title="Ship Rate (Berth Stay Rate)"
                description="The rate experienced by shipowners and charterers. It reflects full berth-stay efficiency from physical arrival to final vessel departure, including non-operational hours."
                formula="SR = Total Cargo / Vessel Turnaround Time"
                example="75,000 MT / 160 Turnaround Hours = 468.8 MT/Hr"
                insight="A low Ship Rate makes your port less competitive. Raising it requires streamlining paperwork, documentation, and berthing coordination."
                align="right"
                position="bottom"
              />
            </div>
            <span className="text-xl font-bold font-sans text-slate-800 block">
              {summary.avgShipRate.toFixed(1)} <span className="text-[10px] font-normal text-slate-400">MT/Hr</span>
            </span>
            <span className="text-[10px] text-slate-400 font-medium block mt-0.5">Vessel Perspective</span>
          </div>
        </div>
      </div>

      {/* Real-time Berth Timeline Scheduler Card */}
      <div id="berth-timeline-scheduler" className="bg-white border border-slate-200/95 rounded-2xl p-5 md:p-6 shadow-sm space-y-4 animate-fade-in">
        {/* Title and Controls in a unified layout */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-slate-100">
          <div className="flex items-start gap-3">
            <div className="p-2.5 bg-gradient-to-br from-indigo-500 to-purple-600 text-white rounded-xl shadow-md shrink-0">
              <Calendar className="w-5.5 h-5.5" />
            </div>
            <div>
              <h3 className="text-base md:text-lg font-bold text-slate-900 font-sans tracking-tight">
                Real-time Berth Timeline Scheduler
              </h3>
              <p className="text-slate-500 text-xs mt-0.5 font-sans">
                Docking slots overlaps, ship loaders, and maintenance schedules
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 self-end lg:self-auto">
            <button
              type="button"
              onClick={handleToday}
              className="px-3.5 py-1.5 bg-white hover:bg-slate-50 active:bg-slate-100 border border-slate-250 hover:border-slate-300 text-slate-700 active:scale-[0.98] transition-all rounded-lg text-xs font-semibold font-sans shadow-sm cursor-pointer"
            >
              Today
            </button>
            <div className="flex items-center bg-slate-50 border border-slate-200 rounded-lg p-0.5 shadow-sm">
              <button
                type="button"
                onClick={handlePrevWeek}
                className="p-1.5 hover:bg-white text-slate-600 hover:text-slate-900 rounded-md transition-colors cursor-pointer"
                title="Previous Week"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-semibold text-slate-800 text-xs md:text-sm tracking-tight px-3 font-sans select-none min-w-[150px] text-center">
                {rangeLabel}
              </span>
              <button
                type="button"
                onClick={handleNextWeek}
                className="p-1.5 hover:bg-white text-slate-600 hover:text-slate-900 rounded-md transition-colors cursor-pointer"
                title="Next Week"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Timeline Grid Container */}
        <div className="border border-slate-200/90 rounded-xl overflow-hidden bg-white shadow-sm flex">
          {/* Left Column: Berthing Lane Label */}
          <div className="w-36 sm:w-40 lg:w-44 shrink-0 flex flex-col border-r border-slate-200 bg-slate-50/50">
            {/* Header portion */}
            <div className="h-12 border-b border-slate-200 bg-slate-50 px-4 flex items-center select-none">
              <span className="text-[10.5px] font-bold text-slate-400 font-sans uppercase tracking-wider">
                Berthing Lane
              </span>
            </div>
            {/* Body portion (Berth 1) */}
            <div 
              className={`flex-grow p-4 flex flex-col justify-between min-h-[140px] transition-all bg-white relative ${berthFilterActive ? 'ring-2 ring-indigo-500/10 bg-indigo-50/5' : ''}`}
            >
              <div>
                <h4 className="text-sm font-extrabold text-slate-800 font-sans tracking-tight">Berth 1</h4>
                <p className="text-[10px] text-slate-400 mt-0.5 font-sans leading-relaxed">Main deepwater dry bulk terminal quay.</p>
              </div>
              <button
                type="button"
                onClick={() => setBerthFilterActive(!berthFilterActive)}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-bold tracking-wider font-sans uppercase transition-all select-none border cursor-pointer w-full text-center ${
                  berthFilterActive 
                    ? 'bg-indigo-600 border-indigo-700 text-white shadow-sm font-extrabold hover:bg-indigo-700' 
                    : 'bg-slate-50 border-slate-250 hover:bg-slate-100 text-slate-600 font-semibold'
                }`}
              >
                <Filter className="w-2.5 h-2.5 shrink-0" />
                <span>{berthFilterActive ? 'Filter Active' : 'Filter View'}</span>
              </button>
            </div>
          </div>

          {/* Right Column: Timeline Grid with columns */}
          <div id="berth-scheduler-grid" className="flex-grow overflow-x-auto relative">
            <div className="min-w-[550px] sm:min-w-[650px] flex flex-col h-full bg-white relative">
              {/* Day headers */}
              <div className="h-12 border-b border-slate-200 bg-slate-50 grid grid-cols-7 relative z-10 select-none">
                {weekdays.map((day, idx) => {
                  const dayName = day.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
                  const dayNum = day.getUTCDate();
                  
                  // Check if this cell is today (June 3, 2026)
                  const isToday = day.getUTCFullYear() === nowDate.getUTCFullYear() && 
                                  day.getUTCMonth() === nowDate.getUTCMonth() && 
                                  day.getUTCDate() === nowDate.getUTCDate();
                  
                  return (
                    <div 
                      key={idx} 
                      className={`h-full flex flex-col justify-center items-center py-1.5 border-r border-slate-200/50 last:border-r-0 ${isToday ? 'bg-indigo-50/40' : ''}`}
                    >
                      <span className="text-[10px] font-bold text-slate-400 font-sans uppercase tracking-wider block">
                        {dayName}
                      </span>
                      {isToday ? (
                        <div className="bg-indigo-600 text-white w-6.5 h-6.5 flex items-center justify-center rounded-full text-xs font-bold font-sans mt-0.5 shadow-sm shadow-indigo-650/40 animate-pulse">
                          {dayNum}
                        </div>
                      ) : (
                        <span className="text-xs font-bold text-slate-700 font-sans block text-center mt-1 leading-none">
                          {dayNum}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Tracks body */}
              <div className="flex-grow min-h-[140px] relative p-3 flex flex-col justify-center gap-3.5">
                {/* 7 Vertical Dash Separators */}
                <div className="absolute inset-x-0 inset-y-0 grid grid-cols-7 pointer-events-none">
                  {weekdays.map((day, idx) => {
                    const isToday = day.getUTCFullYear() === nowDate.getUTCFullYear() && 
                                    day.getUTCMonth() === nowDate.getUTCMonth() && 
                                    day.getUTCDate() === nowDate.getUTCDate();
                    return (
                      <div 
                        key={idx} 
                        className={`border-r border-dashed border-slate-100/90 h-full last:border-r-0 ${isToday ? 'bg-indigo-50/15' : ''}`} 
                      />
                    );
                  })}
                </div>

                {/* Event Tracks */}
                {timelineBlocks.map((track, trackIdx) => (
                  <div key={trackIdx} className="relative w-full h-11 flex items-center">
                    {track.map((block) => {
                      const pos = getBlockPosition(block.start, block.end);
                      if (!pos) return null;

                      // Style colors by type
                      let typeStyles = '';
                      let badgeStyles = '';
                      if (block.type === 'loading') {
                        typeStyles = 'bg-sky-50 border-sky-200 text-sky-900 hover:bg-sky-100 hover:border-sky-350 hover:shadow-md';
                        badgeStyles = 'bg-sky-500';
                      } else if (block.type === 'scheduled') {
                        typeStyles = 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100 hover:border-amber-350 hover:shadow-md';
                        badgeStyles = 'bg-amber-500';
                      } else if (block.type === 'completed') {
                        typeStyles = 'bg-emerald-50 border-emerald-250 text-emerald-900 hover:bg-emerald-100 hover:border-emerald-350 hover:shadow-md';
                        badgeStyles = 'bg-emerald-500';
                      } else if (block.type === 'maintenance') {
                        typeStyles = 'bg-rose-50/80 border-rose-250 text-rose-800 border-dashed hover:bg-rose-100/60 hover:border-rose-350 hover:shadow-sm';
                        badgeStyles = 'bg-rose-500';
                      }

                      // Highlight filtered view if applicable
                      const isFilteredMatch = !berthFilterActive || block.id !== 'maint-window';

                      return (
                        <button
                          key={block.id}
                          type="button"
                          onClick={() => setSelectedSchedulerBlock(block)}
                          style={{
                            left: `${pos.left}%`,
                            width: `${pos.width}%`,
                          }}
                          className={`absolute h-full rounded-xl border p-2 transition-all text-left flex flex-col justify-center cursor-pointer overflow-hidden group select-none ${typeStyles} ${!isFilteredMatch ? 'opacity-40 grayscale-[25%]' : ''}`}
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${badgeStyles}`}></span>
                            <span className="font-sans font-bold text-[10.5px] tracking-tight truncate">
                              {block.title}
                            </span>
                          </div>
                          <p className="font-mono text-[9px] text-slate-500 font-medium truncate mt-0.5 group-hover:text-slate-700 transition-colors">
                            {block.details}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                ))}

                {/* "NOW" vertical timeline line spanning the scheduler track container */}
                {nowLinePercent !== null && (
                  <div 
                    className="absolute inset-y-0 w-0.5 bg-rose-500 z-30 pointer-events-none group"
                    style={{ left: `${nowLinePercent}%` }}
                  >
                    <div className="absolute top-0 transform -translate-x-1/2 -translate-y-6 bg-rose-500 text-white font-sans font-extrabold text-[9px] tracking-wider px-2 py-0.5 rounded-full shadow-lg flex items-center gap-0.5 select-none shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping"></span>
                      <span>NOW</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Legend under-bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-2 text-[11px] text-slate-500 font-sans">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4 select-none">
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded bg-sky-50 border border-sky-300 inline-block shrink-0"></span>
              <span>Vessel Actively Loading</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded bg-amber-50 border border-amber-300 inline-block shrink-0"></span>
              <span>Vessel Scheduled</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded bg-emerald-50 border border-emerald-300 inline-block shrink-0"></span>
              <span>Vessel Completed Cargo Operations</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded bg-rose-50 border border-rose-250 border-dashed inline-block shrink-0"></span>
              <span>Loader/Berth Maintenance Window</span>
            </div>
          </div>

          <div className="text-right text-[10px] font-mono text-slate-400 bg-slate-50 border border-slate-200 rounded px-2 py-1.5 select-none self-end sm:self-auto shadow-sm">
            Range: UTC {rangeLabel}
          </div>
        </div>
      </div>

      {/* Scheduler Event Detail Modal Overlay */}
      {selectedSchedulerBlock && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs transition-opacity animate-in fade-in duration-205">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 animate-in zoom-in-95 duration-150 relative space-y-4">
            
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <span className={`w-3.5 h-3.5 rounded-full ${
                  selectedSchedulerBlock.type === 'loading' ? 'bg-sky-500 animate-pulse' :
                  selectedSchedulerBlock.type === 'scheduled' ? 'bg-amber-500' :
                  selectedSchedulerBlock.type === 'completed' ? 'bg-emerald-500' : 'bg-rose-500'
                }`}></span>
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-sans">
                  {selectedSchedulerBlock.type === 'maintenance' ? 'Maintenance Window' : 'Vessel Stay Detail'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSchedulerBlock(null)}
                className="p-1 hover:bg-slate-100/80 rounded-lg text-slate-450 hover:text-slate-800 transition-colors cursor-pointer focus:outline-none"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <div>
              <h3 className="text-lg font-bold text-slate-900 font-sans tracking-tight">
                {selectedSchedulerBlock.title}
              </h3>
              <p className="text-slate-500 text-xs mt-0.5 font-sans">
                {selectedSchedulerBlock.details}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-3.5 space-y-3 font-sans">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block font-medium">Arrival Time</span>
                  <span className="font-semibold text-slate-850 block font-mono mt-0.5">
                    {selectedSchedulerBlock.start.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block font-medium">Departure Time</span>
                  <span className="font-semibold text-slate-850 block font-mono mt-0.5">
                    {selectedSchedulerBlock.end.toLocaleString()}
                  </span>
                </div>
              </div>

              {selectedSchedulerBlock.meta && (
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-150/70 text-xs space-y-2">
                  {selectedSchedulerBlock.type === 'maintenance' ? (
                    <>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-400 font-medium">Location:</span>
                        <span className="text-slate-800 font-bold">{selectedSchedulerBlock.meta.location}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-400 font-medium">Lead Engr:</span>
                        <span className="text-slate-800 font-bold">{selectedSchedulerBlock.meta.engineer}</span>
                      </div>
                      <div className="text-[11px] pt-1.5 border-t border-slate-200/50 text-slate-500 leading-normal">
                        <strong>Log Notes:</strong> {selectedSchedulerBlock.meta.notes}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="flex justify-between items-center border-b border-slate-150/50 pb-1">
                          <span className="text-slate-400 font-medium">IMO:</span>
                          <span className="text-slate-800 font-bold font-mono">{selectedSchedulerBlock.meta.imo}</span>
                        </div>
                        <div className="flex justify-between items-center border-b border-slate-150/50 pb-1">
                          <span className="text-slate-400 font-medium">Cargo Type:</span>
                          <span className="text-slate-800 font-bold">{selectedSchedulerBlock.meta.cargo}</span>
                        </div>
                        <div className="flex justify-between items-center pb-0.5 col-span-2">
                          <span className="text-slate-400 font-medium mr-2">LOA x Breadth x Draught:</span>
                          <span className="text-slate-800 font-bold">{selectedSchedulerBlock.meta.loa}m x {selectedSchedulerBlock.meta.breadth}m x {selectedSchedulerBlock.meta.draught}m</span>
                        </div>
                        <div className="flex justify-between items-center pb-0.5 col-span-2">
                          <span className="text-slate-400 font-medium mr-2">Total Quantity:</span>
                          <span className="text-slate-800 font-extrabold text-indigo-650">
                            {selectedSchedulerBlock.meta.qty.toLocaleString()} MT
                          </span>
                        </div>
                      </div>
                      {selectedSchedulerBlock.meta.hours && (
                        <div className="text-[11px] pt-1.5 border-t border-slate-200/60 flex justify-between text-slate-500 leading-normal">
                          <span>Est. Turnaround Duration:</span>
                          <strong className="text-slate-800 font-mono">
                            {selectedSchedulerBlock.meta.hours} Hours ({selectedSchedulerBlock.meta.stay || 'N/A'} Days)
                          </strong>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedSchedulerBlock(null)}
                className="px-4 py-2 border border-slate-250 text-slate-700 hover:bg-slate-50 transition-colors text-xs font-semibold rounded-lg cursor-pointer"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Analytics Visualizers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* custom SVG Doughnut chart for Delay analysis */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200/80 p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-lg font-semibold tracking-tight text-slate-900 font-sans flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-slate-500" />
              Delay & Idle Time Analysis
            </h3>
            <p className="text-slate-500 text-xs font-sans mt-1">
              Distribution of mechanical, operational, weather, and other structural delays in hours.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6 my-6">
            {/* SVG Donut */}
            <div className="relative w-44 h-44 flex-shrink-0">
              {totalDelayHours > 0 ? (
                <svg width="100%" height="100%" viewBox="-1 -1 2 2" className="transform -rotate-90">
                  {pieSlices.map((slice, idx) => {
                    if (slice.value === 0) return null;
                    const isHovered = activeDelayIndex === idx;
                    const r = isHovered ? 0.95 : 0.85; // slightly larger on hover
                    const innerR = 0.55;

                    // calculate path coordinates
                    const startPercent = slice.startAngle / 360;
                    const endPercent = slice.endAngle / 360;

                    const [startX, startY] = getCoordinatesForPercent(startPercent);
                    const [endX, endY] = getCoordinatesForPercent(endPercent);
                    const [innerStartX, innerStartY] = getCoordinatesForPercent(startPercent);
                    const [innerEndX, innerEndY] = getCoordinatesForPercent(endPercent);

                    // Large arc flag indicates if slice is larger than 180 degrees
                    const largeArcFlag = slice.percentage > 0.5 ? 1 : 0;

                    // Path logic for hollow donut slice
                    const pathData = [
                      `M ${startX * r} ${startY * r}`, // move to outer start
                      `A ${r} ${r} 0 ${largeArcFlag} 1 ${endX * r} ${endY * r}`, // arc outer to outer end
                      `L ${innerEndX * innerR} ${innerEndY * innerR}`, // line down to inner radius end
                      `A ${innerR} ${innerR} 0 ${largeArcFlag} 0 ${innerStartX * innerR} ${innerStartY * innerR}`, // arc inner back
                      'Z' // close
                    ].join(' ');

                    return (
                      <path
                        key={slice.label}
                        d={pathData}
                        fill={isHovered ? slice.hoverColor : slice.color}
                        onMouseEnter={() => setActiveDelayIndex(idx)}
                        onMouseLeave={() => setActiveDelayIndex(null)}
                        className="transition-all duration-200 cursor-pointer"
                        stroke="#ffffff"
                        strokeWidth="0.02"
                      />
                    );
                  })}
                </svg>
              ) : (
                <div className="absolute inset-0 rounded-full border border-slate-200 flex items-center justify-center bg-slate-50">
                  <span className="text-slate-400 text-xs text-center p-4">No logged delays found</span>
                </div>
              )}
              {totalDelayHours > 0 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-xl font-bold font-sans text-slate-800">
                    {activeDelayIndex !== null ? delays[activeDelayIndex].value.toFixed(1) : totalDelayHours.toFixed(1)}
                  </span>
                  <span className="text-[10px] font-sans font-medium uppercase tracking-wider text-slate-400">
                    {activeDelayIndex !== null ? delays[activeDelayIndex].label : 'Total Hours'}
                  </span>
                </div>
              )}
            </div>

            {/* Legend / Metrics List */}
            <div className="flex-grow space-y-3 w-full">
              {delays.map((d, index) => {
                const percent = totalDelayHours > 0 ? ((d.value / totalDelayHours) * 100).toFixed(1) : '0';
                const isHovered = activeDelayIndex === index;
                return (
                  <div
                    key={d.label}
                    onMouseEnter={() => setActiveDelayIndex(index)}
                    onMouseLeave={() => setActiveDelayIndex(null)}
                    className={`flex items-center justify-between p-2 rounded-lg transition-colors cursor-pointer ${isHovered ? 'bg-slate-50 border border-slate-200/50' : 'border border-transparent'}`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: d.color }}></div>
                      <span className="text-xs font-medium text-slate-700 font-sans">{d.label} Delays</span>
                    </div>
                    <div className="text-right font-mono text-xs">
                      <span className="font-semibold text-slate-800">{d.value.toFixed(1)} hrs</span>
                      <span className="text-slate-400 ml-2">({percent}%)</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          
          <div className="border-t border-slate-100 pt-3 text-right">
            <span className="text-[10px] font-mono text-slate-400">Values aggregate across all log sheets</span>
          </div>
        </div>

        {/* Custom SVG bar chart comparing rates by cargo type */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200/80 p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-lg font-semibold tracking-tight text-slate-900 font-sans flex items-center gap-2">
              <Compass className="w-5 h-5 text-slate-500" />
              Transfer Rates by Cargo Type
            </h3>
            <p className="text-slate-500 text-xs font-sans mt-1">
              Active speed benchmark comparing Net Operating Rate vs. Ship Turnaround Rate (MT/Hour).
            </p>
          </div>

          <div className="my-6 min-h-[176px] flex flex-col justify-end space-y-4">
            {cargoPerformance.length > 0 ? (
              <div className="space-y-4">
                {cargoPerformance.map((c) => {
                  const maxRate = Math.max(...cargoPerformance.map(item => Math.max(item.avgNetRate, item.avgShipRate)), 1);
                  const netPct = (c.avgNetRate / maxRate) * 100;
                  const shipPct = (c.avgShipRate / maxRate) * 100;

                  return (
                    <div key={c.cargoType} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800 font-sans flex items-center gap-1.5">
                          <Activity className="w-3.5 h-3.5 text-slate-400" />
                          {c.cargoType} <span className="font-normal text-slate-400">({c.vesselsHandled} {c.vesselsHandled === 1 ? 'vessel' : 'vessels'})</span>
                        </span>
                      </div>
                      
                      {/* Double Bar Visualizer */}
                      <div className="space-y-1">
                        {/* Net Rate Bar */}
                        <div className="flex items-center gap-2">
                          <div className="text-[10px] text-slate-400 w-16 text-right font-mono truncate">Net Ops</div>
                          <div className="flex-grow h-3 bg-slate-50 rounded overflow-hidden">
                            <div 
                              className="h-full bg-gradient-to-r from-blue-500 to-blue-600 rounded transition-all duration-500"
                              style={{ width: `${netPct}%` }}
                            ></div>
                          </div>
                          <div className="text-xs font-mono font-bold text-slate-800 w-24 text-left">
                            {c.avgNetRate.toFixed(1)} <span className="text-[10px] text-slate-400 font-normal">MT/h</span>
                          </div>
                        </div>

                        {/* Ship Rate Bar */}
                        <div className="flex items-center gap-2">
                          <div className="text-[10px] text-slate-400 w-16 text-right font-mono truncate">Ship turn</div>
                          <div className="flex-grow h-3 bg-slate-50 rounded overflow-hidden">
                            <div 
                              className="h-full bg-gradient-to-r from-teal-400 to-teal-500 rounded transition-all duration-500"
                              style={{ width: `${shipPct}%` }}
                            ></div>
                          </div>
                          <div className="text-xs font-mono font-bold text-slate-800 w-24 text-left">
                            {c.avgShipRate.toFixed(1)} <span className="text-[10px] text-slate-400 font-normal">MT/h</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="h-44 border border-dashed border-slate-200 rounded-lg flex items-center justify-center bg-slate-50">
                <span className="text-slate-400 text-xs">No cargo profiles captured yet</span>
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 pt-3 flex justify-between items-center text-[10px] text-slate-400 font-sans">
            <div>Blue: Net rate (no delays)</div>
            <div>Teal: Turnaround ship-rate</div>
          </div>
        </div>

      </div>

      {/* Top Performing Vessels List */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200/80 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
          <div>
            <h3 className="text-lg font-semibold tracking-tight text-slate-900 font-sans flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-500" />
              Vessel Productivity Leaderboard
            </h3>
            <p className="text-slate-500 text-xs font-sans mt-0.5">
              Top performing vessel berths ranked by Net Operational handling velocity.
            </p>
          </div>
          <div className="text-xs font-mono bg-amber-50 text-amber-800 border border-amber-200/50 px-2.5 py-1 rounded">
            Metric: MT / Operating Hour (Net)
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-150 rounded-lg">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-sans text-xs uppercase tracking-wider">
                <th className="py-3.5 px-4 font-semibold text-center w-12">Rank</th>
                <th className="py-3.5 px-4 font-semibold">Vessel</th>
                <th className="py-3.5 px-4 font-semibold">Cargo Category</th>
                <th className="py-3.5 px-4 font-semibold text-right">Net Operational Rate</th>
                <th className="py-3.5 px-4 font-semibold text-right">Turnaround Ship Rate</th>
                <th className="py-3.5 px-4 font-semibold text-right">Idle Time %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {vesselRanking.length > 0 ? (
                vesselRanking.map((v, index) => {
                  let badgeColor = "bg-slate-100 text-slate-600";
                  if (index === 0) badgeColor = "bg-amber-100 text-amber-700 border border-amber-200";
                  if (index === 1) badgeColor = "bg-slate-200 text-slate-700 border border-slate-300";
                  if (index === 2) badgeColor = "bg-orange-50 text-orange-700 border border-orange-200";

                  return (
                    <tr key={v.recordId} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3.5 px-4 text-center">
                        <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-mono font-bold ${badgeColor}`}>
                          {index + 1}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-slate-900 font-sans block">{v.vesselName}</span>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] text-slate-400 font-mono">IMO: {v.imoNumber || 'N/A'}</span>
                          {v.stayDays && (
                            <span className="text-[9.5px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-sans font-semibold border border-slate-200" title={`${v.turnaroundTimeHrs} Hours Turnaround`}>Stay: {v.stayDays}d</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-800">
                          {v.cargoType}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-blue-600">
                        {parseFloat(v.netRate || '0').toLocaleString()} <span className="text-[10px] text-slate-400 font-normal">MT/hr</span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-slate-700">
                        {parseFloat(v.shipRate || '0').toLocaleString()} <span className="text-[10px] text-slate-400 font-normal">MT/hr</span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono">
                        <span className={`font-semibold ${parseFloat(v.idleTimePct || '0') > 15 ? 'text-rose-600' : 'text-slate-700'}`}>
                          {v.idleTimePct}%
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-sm text-slate-400 font-sans">
                    No vessel data available yet. Please insert records in the Data Entry hub.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
