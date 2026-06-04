/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { VesselRecord, DailyLog } from '../types';
import { X, Calendar, Clock, Plus, Trash2, Edit3, Settings } from 'lucide-react';
import InfoTooltip from './InfoTooltip';

interface DailyLogModalProps {
  vessel: VesselRecord;
  logs: DailyLog[];
  onClose: () => void;
  onSaveLog: (log: Omit<DailyLog, 'logId'> & { logId?: string }) => void;
  onDeleteLog: (logId: string) => void;
}

export default function DailyLogModal({ vessel, logs, onClose, onSaveLog, onDeleteLog }: DailyLogModalProps) {
  // Form State
  const [logId, setLogId] = useState<string>('');
  const [logDate, setLogDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [shift, setShift] = useState<'Day' | 'Night'>('Day');
  const [opsStart, setOpsStart] = useState<string>('');
  const [opsEnd, setOpsEnd] = useState<string>('');
  const [quantityHandled, setQuantityHandled] = useState<number>(0);
  const [gangSize, setGangSize] = useState<number>(12);
  const [mechDelay, setMechDelay] = useState<number>(0);
  const [operDelay, setOperDelay] = useState<number>(0);
  const [weatherDelay, setWeatherDelay] = useState<number>(0);
  const [otherDelay, setOtherDelay] = useState<number>(0);
  const [comments, setComments] = useState<string>('');

  // Live calculations
  const [deletingLogId, setDeletingLogId] = useState<string | null>(null);
  const [calcOpHrs, setCalcOpHrs] = useState<number>(0);
  const [calcTotalDelay, setCalcTotalDelay] = useState<number>(0);

  // Recalculate operational hours & total delay hours live
  useEffect(() => {
    let hrs = 0;
    if (opsStart && opsEnd) {
      const start = new Date(opsStart).getTime();
      const end = new Date(opsEnd).getTime();
      if (!isNaN(start) && !isNaN(end) && end > start) {
        hrs = (end - start) / 36e5;
      }
    }
    setCalcOpHrs(hrs);
  }, [opsStart, opsEnd]);

  useEffect(() => {
    const total = 
      (parseFloat(String(mechDelay)) || 0) + 
      (parseFloat(String(operDelay)) || 0) + 
      (parseFloat(String(weatherDelay)) || 0) + 
      (parseFloat(String(otherDelay)) || 0);
    setCalcTotalDelay(total);
  }, [mechDelay, operDelay, weatherDelay, otherDelay]);

  // Clear or reset local form to fresh
  const handleClearForm = () => {
    setLogId('');
    setLogDate(new Date().toISOString().split('T')[0]);
    setShift('Day');
    setOpsStart('');
    setOpsEnd('');
    setQuantityHandled(0);
    setGangSize(12);
    setMechDelay(0);
    setOperDelay(0);
    setWeatherDelay(0);
    setOtherDelay(0);
    setComments('');
  };

  // Populate form to edit
  const handleEditClick = (log: DailyLog) => {
    setLogId(log.logId);
    setLogDate(log.logDate);
    setShift(log.shift);
    
    // Convert UTC or sheet ISO to local datetime-local format
    const toLocalDatetimeLocal = (isoString?: string) => {
      if (!isoString) return '';
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return '';
      d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
      return d.toISOString().slice(0, 16);
    };

    setOpsStart(toLocalDatetimeLocal(log.opsStart));
    setOpsEnd(toLocalDatetimeLocal(log.opsEnd));
    setQuantityHandled(log.quantityHandled);
    setGangSize(log.gangSize);
    setMechDelay(log.mechDelay);
    setOperDelay(log.operDelay);
    setWeatherDelay(log.weatherDelay);
    setOtherDelay(log.otherDelay);
    setComments(log.comments || '');

    // Scroll form into view
    const formElement = document.getElementById('daily-log-form-container');
    if (formElement) {
      formElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!opsStart || !opsEnd) {
      alert("Please specify log operation start and end times.");
      return;
    }

    if (new Date(opsEnd).getTime() <= new Date(opsStart).getTime()) {
      alert("Ops End must be greater than Ops Start.");
      return;
    }

    // Prepare log structure matching original columns
    const logData: Omit<DailyLog, 'logId'> & { logId?: string } = {
      recordId: vessel.recordId,
      logDate,
      shift,
      opsStart: new Date(opsStart).toISOString(),
      opsEnd: new Date(opsEnd).toISOString(),
      quantityHandled: parseFloat(String(quantityHandled)) || 0,
      mechDelay: parseFloat(String(mechDelay)) || 0,
      operDelay: parseFloat(String(operDelay)) || 0,
      weatherDelay: parseFloat(String(weatherDelay)) || 0,
      otherDelay: parseFloat(String(otherDelay)) || 0,
      gangSize: parseInt(String(gangSize)) || 0,
      comments: comments.trim()
    };

    if (logId) {
      logData.logId = logId;
    }

    onSaveLog(logData);
    handleClearForm();
  };

  // Live cargo progress calculations
  const otherLogsTotal = logs
    .filter(l => l.logId !== logId)
    .reduce((sum, l) => sum + (parseFloat(String(l.quantityHandled)) || 0), 0);
  
  const liveTotalHandled = otherLogsTotal + (parseFloat(String(quantityHandled)) || 0);
  const remainingBalance = Math.max(0, vessel.cargoQty - liveTotalHandled);
  const progressPercent = vessel.cargoQty > 0 ? Math.min(100, (liveTotalHandled / vessel.cargoQty) * 100) : 0;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto animate-fade-in" id="daily-log-modal">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        
        {/* Modal Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-700">
          <div>
            <h3 className="text-lg font-bold font-sans tracking-tight text-white">
              Shift Records & Operations Logs
            </h3>
            <span className="text-xs text-slate-400 font-mono">
              VESSEL BERTH: {vessel.vesselName} • CARGO: {vessel.cargoType} • TONNAGE: {vessel.cargoQty.toLocaleString()} MT
            </span>
          </div>
          <button 
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors p-1.5 hover:bg-slate-800 rounded-lg"
            id="close-modal-btn"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body (Scrollable container index) */}
        <div className="flex-grow overflow-y-auto p-6 space-y-6">
          
          {/* Section 1: Previous Daily Logs */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 md:p-5">
            <h4 className="text-xs font-semibold text-slate-400 font-sans tracking-wider uppercase mb-3">
              Existing Logs Matrix
            </h4>

            <div className="overflow-x-auto border border-slate-200 rounded-lg bg-white">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100/80 text-slate-700 font-sans font-semibold border-b border-slate-200">
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Shift</th>
                    <th className="py-2.5 px-3 text-right">Op Hours</th>
                    <th className="py-2.5 px-3 text-right">Delay Hrs</th>
                    <th className="py-2.5 px-3 text-right">Qty (MT)</th>
                    <th className="py-2.5 px-3 text-right text-rose-600">Mech</th>
                    <th className="py-2.5 px-3 text-right text-amber-600">Oper</th>
                    <th className="py-2.5 px-3 text-right text-cyan-600">Weather</th>
                    <th className="py-2.5 px-3 text-right text-slate-500">Crew/Oth</th>
                    <th className="py-2.5 px-3 text-center">Gang Size</th>
                    <th className="py-2.5 px-3">Logs Note / Remarks</th>
                    <th className="py-2.5 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {logs.length > 0 ? (
                    logs.map((log) => {
                      const computedOp = log.opsStart && log.opsEnd
                        ? (new Date(log.opsEnd).getTime() - new Date(log.opsStart).getTime()) / 36e5
                        : 0;
                      const computedDelay = log.mechDelay + log.operDelay + log.weatherDelay + log.otherDelay;

                      return (
                        <tr key={log.logId} className="hover:bg-slate-50 transition-colors">
                          <td className="py-2.5 px-3 font-semibold text-slate-900">{log.logDate}</td>
                          <td className="py-2.5 px-3">
                            <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider ${log.shift === 'Day' ? 'bg-amber-50 text-amber-800 border border-amber-200/50' : 'bg-slate-900 text-slate-100'}`}>
                              {log.shift}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">{computedOp.toFixed(2)}</td>
                          <td className="py-2.5 px-3 text-right font-semibold text-slate-800">{computedDelay.toFixed(2)}</td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-900">{log.quantityHandled.toLocaleString()}</td>
                          <td className="py-2.5 px-3 text-right text-rose-600">{log.mechDelay.toFixed(1)}</td>
                          <td className="py-2.5 px-3 text-right text-amber-600">{log.operDelay.toFixed(1)}</td>
                          <td className="py-2.5 px-3 text-right text-cyan-600">{log.weatherDelay.toFixed(1)}</td>
                          <td className="py-2.5 px-3 text-right text-slate-500">{log.otherDelay.toFixed(1)}</td>
                          <td className="py-2.5 px-3 text-center text-slate-700">{log.gangSize}</td>
                          <td className="py-2.5 px-3 max-w-[150px] truncate font-sans text-slate-500 text-[11px]" title={log.comments}>
                            {log.comments || 'N/A'}
                          </td>
                          <td className="py-2.5 px-3 text-center flex items-center justify-center gap-1.5">
                            {deletingLogId === log.logId ? (
                              <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 rounded p-0.5 shadow-sm">
                                <span className="text-[9px] font-bold text-rose-700 font-sans px-1">Delete?</span>
                                <button
                                  onClick={() => {
                                    onDeleteLog(log.logId);
                                    setDeletingLogId(null);
                                  }}
                                  className="px-1.5 py-0.5 text-[9px] font-bold bg-rose-600 hover:bg-rose-700 text-white rounded cursor-pointer"
                                  title="Confirm delete"
                                >
                                  Yes
                                </button>
                                <button
                                  onClick={() => setDeletingLogId(null)}
                                  className="px-1.5 py-0.5 text-[9px] text-slate-605 hover:bg-slate-200 rounded cursor-pointer font-medium"
                                  title="Cancel delete"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <>
                                <button
                                  onClick={() => handleEditClick(log)}
                                  className="p-1 hover:bg-slate-100 rounded text-slate-500 hover:text-blue-600 transition-colors cursor-pointer"
                                  title="Edit Entry"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => setDeletingLogId(log.logId)}
                                  className="p-1 hover:bg-rose-50 rounded text-rose-400 hover:text-rose-600 transition-colors cursor-pointer"
                                  title="Delete Entry"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={12} className="py-6 px-3 text-center text-slate-400 font-sans text-sm">
                        No operations logs found for this vessel berth.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Live Cargo Progress & Remaining Balance Tracker */}
          <div className="bg-slate-900 text-white rounded-xl p-5 border border-slate-800 shadow-xl relative">
            {/* Ambient subtle pattern */}
            <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#3b82f6_1px,transparent_1px)] [background-size:16px_16px]" />
            
            <div className="relative z-10 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-bold text-blue-400 uppercase tracking-widest block font-mono">Live Operations Tracker</span>
                  <h4 className="text-base font-bold font-sans text-white">Cargo Performance & Remaining Balance</h4>
                </div>
                <div className="shrink-0">
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold font-sans ${remainingBalance === 0 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-blue-500/10 text-blue-300 border border-blue-500/20'}`}>
                    <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                    {remainingBalance === 0 ? "Target Capacity Completed" : "Loading/Discharging Balance Screen"}
                  </span>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono font-bold">
                  <span className="text-slate-400 uppercase tracking-wider text-[10px]">Operations Completion rate</span>
                  <span className="text-blue-400 text-sm">{progressPercent.toFixed(1)}% Completed</span>
                </div>
                <div className="h-3 w-full bg-slate-800 rounded-full overflow-hidden border border-slate-700/60 p-[1px]">
                  <div 
                    className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-500 rounded-full transition-all duration-300 shadow-inner"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1 font-sans">
                <div className="bg-slate-950/50 border border-slate-800/80 rounded-lg p-3">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block font-mono">1. Total Vessel Target</span>
                  <span className="text-lg font-bold text-slate-100 font-mono block mt-0.5">
                    {vessel.cargoQty.toLocaleString()} <span className="text-xs font-normal text-slate-400">MT</span>
                  </span>
                </div>
                <div className="bg-slate-950/50 border border-slate-800/80 rounded-lg p-3">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block font-mono">2. Total Cargo Handled (Live)</span>
                  <span className="text-lg font-bold text-emerald-400 font-mono block mt-0.5">
                    {liveTotalHandled.toLocaleString()} <span className="text-xs font-normal text-slate-400">MT</span>
                  </span>
                </div>
                <div className="bg-blue-950/40 border border-blue-900/30 rounded-lg p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-blue-400 uppercase tracking-wider block font-mono">3. Remaining Balance</span>
                    <InfoTooltip
                      title="Remaining Vessel Balance"
                      description="Outstanding tonnage left to process on this vessel. Auto-updates as you record shift amounts."
                      formula="Total Target - Sum of Shift Logs"
                      example="75,000 MT target - 55,000 MT processed = 20,000 MT remaining."
                      align="right"
                    />
                  </div>
                  <span className="text-lg font-bold text-blue-300 font-mono block mt-0.5 animate-pulse">
                    {remainingBalance.toLocaleString()} <span className="text-xs font-normal text-blue-400">MT</span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Input / Edit Form */}
          <div id="daily-log-form-container" className="bg-white border border-slate-200 shadow-sm rounded-xl p-5 space-y-4">
            <h4 className="text-sm font-semibold text-slate-800 font-sans flex items-center gap-2 border-b border-slate-100 pb-2">
              <Plus className="w-4 h-4 text-blue-600" />
              {logId ? 'Modify Sheet Shift Record' : 'Record New Operations Shift Log'}
            </h4>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                
                {/* Log Date */}
                <div className="flex flex-col">
                  <label className="text-[11px] font-semibold text-slate-500 font-sans mb-1 uppercase tracking-wider">Log Date</label>
                  <div className="relative">
                    <input
                      type="date"
                      value={logDate}
                      onChange={(e) => setLogDate(e.target.value)}
                      className="text-sm w-full py-2 px-3 border border-slate-300 rounded hover:border-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      required
                    />
                  </div>
                </div>

                {/* Shift */}
                <div className="flex flex-col">
                  <label className="text-[11px] font-semibold text-slate-500 font-sans mb-1 uppercase tracking-wider">Shift Type</label>
                  <select
                    value={shift}
                    onChange={(e) => setShift(e.target.value as 'Day' | 'Night')}
                    className="text-sm w-full py-2 px-3 border border-slate-300 rounded hover:border-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
                    required
                  >
                    <option value="Day">☀️ Day Shift</option>
                    <option value="Night">🌙 Night Shift</option>
                  </select>
                </div>

                {/* Operations Start */}
                <div className="flex flex-col">
                  <label className="text-[11px] font-semibold text-slate-500 font-sans mb-1 uppercase tracking-wider">Ops Start (Shift)</label>
                  <input
                    type="datetime-local"
                    value={opsStart}
                    onChange={(e) => setOpsStart(e.target.value)}
                    className="text-sm w-full py-2 px-3 border border-slate-300 rounded hover:border-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    required
                  />
                </div>

                {/* Operations End */}
                <div className="flex flex-col">
                  <label className="text-[11px] font-semibold text-slate-500 font-sans mb-1 uppercase tracking-wider">Ops End (Shift)</label>
                  <input
                    type="datetime-local"
                    value={opsEnd}
                    onChange={(e) => setOpsEnd(e.target.value)}
                    className="text-sm w-full py-2 px-3 border border-slate-300 rounded hover:border-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    required
                  />
                </div>

                {/* Quantity Handled */}
                <div className="flex flex-col">
                  <label className="text-[11px] font-semibold text-slate-500 font-sans mb-1 uppercase tracking-wider">Qty Handled (MT)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={quantityHandled}
                    onChange={(e) => setQuantityHandled(parseFloat(e.target.value) || 0)}
                    className="text-sm w-full py-2 px-3 border border-slate-300 rounded hover:border-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono"
                    placeholder="Enter MT handled"
                    required
                  />
                  {vessel.cargoQty - otherLogsTotal > 0 ? (
                    <span className="text-[10px] text-slate-400 mt-1 block">
                      Remaining target: <strong className="font-mono text-slate-600">{(vessel.cargoQty - otherLogsTotal).toLocaleString()}</strong> MT
                    </span>
                  ) : (
                    <span className="text-[10px] text-emerald-600 mt-1 font-semibold block">
                      Vessel balance fully resolved
                    </span>
                  )}
                  {quantityHandled > (vessel.cargoQty - otherLogsTotal) && (
                    <span className="text-[10px] text-rose-600 mt-1 font-bold block animate-pulse">
                      ⚠️ Alert: Exceeds outstanding balance by {(quantityHandled - (vessel.cargoQty - otherLogsTotal)).toLocaleString()} MT!
                    </span>
                  )}
                </div>

                {/* Gang Size */}
                <div className="flex flex-col">
                  <label className="text-[11px] font-semibold text-slate-500 font-sans mb-1 uppercase tracking-wider">Gang Size (Labor)</label>
                  <input
                    type="number"
                    min="0"
                    value={gangSize}
                    onChange={(e) => setGangSize(parseInt(e.target.value) || 0)}
                    className="text-sm w-full py-2 px-3 border border-slate-300 rounded hover:border-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono"
                    placeholder="Enter gang workers count"
                    required
                  />
                </div>

                {/* Live Output: Operational Hours */}
                <div className="bg-slate-50 border border-slate-200/60 p-3 rounded flex flex-col justify-center">
                  <span className="text-[10px] font-sans font-bold uppercase tracking-wide text-slate-400">Op. Hours (Calc)</span>
                  <p className="text-xl font-mono font-bold text-slate-800">{calcOpHrs.toFixed(2)} <span className="text-xs font-normal text-slate-400">hrs</span></p>
                </div>

                {/* Live Output: Total Delay Hours */}
                <div className="bg-slate-50 border border-slate-200/60 p-3 rounded flex flex-col justify-center">
                  <span className="text-[10px] font-sans font-bold uppercase tracking-wide text-rose-500">Total Idle (Calc)</span>
                  <p className="text-xl font-mono font-bold text-rose-600">{calcTotalDelay.toFixed(2)} <span className="text-xs font-normal text-slate-400">hrs</span></p>
                </div>

              </div>

              {/* Delays breakdown */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-150 space-y-3">
                <div className="flex items-center justify-between">
                  <h5 className="text-[11px] font-semibold text-slate-500 font-sans uppercase tracking-wider">Structural Delays Decomposition (Hours)</h5>
                  <InfoTooltip
                    title="Decomposition of Delays"
                    description="Non-productive hours that pause operations. Categorizing idle times helps identify operational leaks."
                    formula="Total Idle = Mechanical + Operational + Weather + Crew Breaks"
                    example="28h lost = 10h Mech Repair + 6h Op Move + 4h Rain + 8h Crew Handovers."
                    insight="Squeezing idle times restores lost berthing windows and boosts net throughput rates."
                    align="right"
                  />
                </div>
                
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="flex flex-col">
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label className="text-[10px] font-semibold text-rose-600 font-sans">Mechanical Delay</label>
                      <InfoTooltip
                        title="Mechanical Downtime"
                        description="Physical terminal breakdowns like crane repair, conveyor blocks, or hydraulic failure."
                        example="Crane hydraulic valve repair: 2.5 hrs delay."
                        insight="Direct hit to capacity. Managed via routine preventive maintenance."
                      />
                    </div>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={mechDelay}
                      onChange={(e) => setMechDelay(parseFloat(e.target.value) || 0)}
                      className="text-sm w-full py-1.5 px-3 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white font-mono"
                    />
                  </div>

                  <div className="flex flex-col">
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label className="text-[10px] font-semibold text-amber-600 font-sans">Operational Delay</label>
                      <InfoTooltip
                        title="Operational Buffers"
                        description="Non-breakdown stoppages such as hatch cover movements, draft surveys, and handovers."
                        example="Vessel shifting & ballast adjustments: 1.5 hrs."
                        insight="Can be minimized by tighter synchronization and scheduled agent visits."
                      />
                    </div>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={operDelay}
                      onChange={(e) => setOperDelay(parseFloat(e.target.value) || 0)}
                      className="text-sm w-full py-1.5 px-3 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white font-mono"
                    />
                  </div>

                  <div className="flex flex-col">
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label className="text-[10px] font-semibold text-cyan-600 font-sans">Weather Delay</label>
                      <InfoTooltip
                        title="Weather Interruptions"
                        description="Shutdowns owing to lightning risks, swell movements, or heavy rain."
                        example="Rain squall suspension: 3.5 hrs delay."
                        insight="A key log parameter to support legal demurrage and laytime claims."
                      />
                    </div>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={weatherDelay}
                      onChange={(e) => setWeatherDelay(parseFloat(e.target.value) || 0)}
                      className="text-sm w-full py-1.5 px-3 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white font-mono"
                    />
                  </div>

                  <div className="flex flex-col">
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label className="text-[10px] font-semibold text-slate-500 font-sans">Crew Change / Breaks</label>
                      <InfoTooltip
                        title="Crew Handover & Breaks"
                        description="Idle periods due to scheduled changeovers, team safety toolbox briefings, and mandated shift rests."
                        example="Toolbox briefings & handover: 1.5 hrs per shift change."
                        insight="Optimize handover workflows to preserve berthing hour productivity."
                        align="right"
                      />
                    </div>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={otherDelay}
                      onChange={(e) => setOtherDelay(parseFloat(e.target.value) || 0)}
                      className="text-sm w-full py-1.5 px-3 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Comments */}
              <div className="flex flex-col">
                <label className="text-[11px] font-semibold text-slate-500 font-sans mb-1 uppercase tracking-wider">Comments / Remarks</label>
                <textarea
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  className="text-sm w-full p-2.5 border border-slate-300 rounded hover:border-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
                  rows={2}
                  placeholder="Record delay triggers, vessel berthing safety details, or tidal wait states..."
                />
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleClearForm}
                  className="px-4 py-2 text-xs border border-slate-300 text-slate-600 rounded bg-white hover:bg-slate-50 transition-colors cursor-pointer font-sans"
                >
                  Clear / New Entry
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs bg-slate-900 border border-slate-950 hover:bg-slate-800 text-white font-semibold rounded shadow transition-colors flex items-center gap-1.5 cursor-pointer font-sans"
                >
                  <Clock className="w-3.5 h-3.5" />
                  {logId ? 'Update Log Entry' : 'Save To Sheet'}
                </button>
              </div>

            </form>
          </div>

        </div>

        {/* Modal Footer */}
        <div className="bg-slate-50 px-6 py-3.5 border-t border-slate-200 flex justify-between text-[11px] text-slate-500 font-sans">
          <span>* Real-time validation active according to Code.gs operational pipeline.</span>
          <span>Click outside forms or close to escape.</span>
        </div>

      </div>
    </div>
  );
}
