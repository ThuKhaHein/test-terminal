/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { VesselRecord } from '../types';
import { Anchor, Cpu, Plus, Trash2, Edit2, Calendar, ClipboardList } from 'lucide-react';
import InfoTooltip from './InfoTooltip';

interface DataEntryViewProps {
  records: VesselRecord[];
  onSaveRecord: (vessel: Omit<VesselRecord, 'recordId'> & { recordId?: string }) => void;
  onEditRecord: (recordId: string) => void;
  onDeleteRecord: (recordId: string) => void;
  onOpenLogs: (recordId: string) => void;
}

export default function DataEntryView({
  records,
  onSaveRecord,
  onDeleteRecord,
  onOpenLogs
}: DataEntryViewProps) {
  // Vessel local form states
  const [recordId, setRecordId] = useState<string>('');
  const [vesselName, setVesselName] = useState<string>('');
  const [imoNumber, setImoNumber] = useState<string>('');
  const [grossTonnage, setGrossTonnage] = useState<number>(0);
  const [loa, setLoa] = useState<number>(0);
  const [breadth, setBreadth] = useState<number>(0);
  const [arrivalDraught, setArrivalDraught] = useState<number>(0);
  const [cargoType, setCargoType] = useState<string>('Coal');
  const [cargoQty, setCargoQty] = useState<number>(0);
  const [arrival, setArrival] = useState<string>('');
  const [departure, setDeparture] = useState<string>('');
  const [deletingRecordId, setDeletingRecordId] = useState<string | null>(null);

  // Local helper to format dates from string back to local datetime-local input matches
  const toLocalDatetimeLocal = (isoString?: string) => {
    if (!isoString) return '';
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return '';
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  };

  const handleEdit = (v: VesselRecord) => {
    setRecordId(v.recordId);
    setVesselName(v.vesselName);
    setImoNumber(v.imoNumber || '');
    setGrossTonnage(v.grossTonnage || 0);
    setLoa(v.loa || 0);
    setBreadth(v.breadth || 0);
    setArrivalDraught(v.arrivalDraught || 0);
    setCargoType(v.cargoType || '');
    setCargoQty(v.cargoQty || 0);
    setArrival(toLocalDatetimeLocal(v.arrival));
    setDeparture(toLocalDatetimeLocal(v.departure));
    
    // Scroll window smoothly to form
    const formElement = document.getElementById('vessel-form-header');
    if (formElement) {
      formElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleClear = () => {
    setRecordId('');
    setVesselName('');
    setImoNumber('');
    setGrossTonnage(0);
    setLoa(0);
    setBreadth(0);
    setArrivalDraught(0);
    setCargoType('Coal');
    setCargoQty(0);
    setArrival('');
    setDeparture('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!vesselName || !cargoType || !arrival || !departure) {
      alert("Please complete all required vessel metadata fields.");
      return;
    }

    if (new Date(departure).getTime() <= new Date(arrival).getTime()) {
      alert("Departure date/time must be strictly after the Arrival date/time.");
      return;
    }

    const payload: Omit<VesselRecord, 'recordId'> & { recordId?: string } = {
      vesselName: vesselName.trim(),
      imoNumber: imoNumber.trim(),
      grossTonnage: parseFloat(String(grossTonnage)) || 0,
      loa: parseFloat(String(loa)) || 0,
      breadth: parseFloat(String(breadth)) || 0,
      arrivalDraught: parseFloat(String(arrivalDraught)) || 0,
      cargoType: cargoType.trim(),
      cargoQty: parseFloat(String(cargoQty)) || 0,
      arrival: new Date(arrival).toISOString(),
      departure: new Date(departure).toISOString()
    };

    if (recordId) {
      payload.recordId = recordId;
    }

    onSaveRecord(payload);
    handleClear();
  };

  return (
    <div className="space-y-8 animate-fade-in">
      
      {/* Upper Grid Layout: Splitting for optimal viewports */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Vessel Form Column (lg:col-span-5) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200/80 p-5 space-y-4">
            <div className="border-b border-slate-100 pb-3" id="vessel-form-header">
              <h2 className="text-lg font-semibold tracking-tight text-slate-900 font-sans flex items-center gap-2">
                <Plus className="w-5 h-5 text-blue-600" />
                {recordId ? 'Edit Vessel Berth Record' : 'Create New Vessel Record'}
              </h2>
              <p className="text-slate-500 text-xs font-sans mt-0.5">
                Register generic parameters first, and write operational delay metrics afterwards in Daily Logs.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" id="vessel-record-form">
              <input type="hidden" value={recordId} />

              <div className="space-y-3">
                {/* Vessel Name */}
                <div className="flex flex-col">
                  <label htmlFor="vesselNameInput" className="text-xs font-semibold text-slate-500 font-sans mb-1 uppercase tracking-wider">Vessel Name *</label>
                  <input
                    id="vesselNameInput"
                    type="text"
                    value={vesselName}
                    onChange={(e) => setVesselName(e.target.value)}
                    className="text-sm w-full py-2 px-3 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 hover:border-slate-400 bg-white"
                    placeholder="e.g., M/V Star Ocean"
                    required
                  />
                </div>

                {/* IMO Number */}
                <div className="flex flex-col">
                  <label htmlFor="imoNumberInput" className="text-xs font-semibold text-slate-500 font-sans mb-1 uppercase tracking-wider">IMO Number</label>
                  <input
                    id="imoNumberInput"
                    type="text"
                    value={imoNumber}
                    onChange={(e) => setImoNumber(e.target.value)}
                    className="text-sm w-full py-2 px-3 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 hover:border-slate-400 bg-white font-mono"
                    placeholder="e.g., 9432098"
                  />
                </div>

                {/* Dimensions (Grid of 3 columns) */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="flex flex-col">
                    <label htmlFor="grossTonnageInput" className="text-[10px] font-bold text-slate-500 font-sans mb-1 uppercase tracking-wide">Gross Ton</label>
                    <input
                      id="grossTonnageInput"
                      type="number"
                      value={grossTonnage || ''}
                      onChange={(e) => setGrossTonnage(parseFloat(e.target.value) || 0)}
                      className="text-sm w-full py-2 px-2.5 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono bg-white"
                      placeholder="Tons"
                    />
                  </div>

                  <div className="flex flex-col">
                    <label htmlFor="loaInput" className="text-[10px] font-bold text-slate-500 font-sans mb-1 uppercase tracking-wide">LOA (m)</label>
                    <input
                      id="loaInput"
                      type="number"
                      step="0.01"
                      value={loa || ''}
                      onChange={(e) => setLoa(parseFloat(e.target.value) || 0)}
                      className="text-sm w-full py-2 px-2.5 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono bg-white"
                      placeholder="Meters"
                    />
                  </div>

                  <div className="flex flex-col">
                    <label htmlFor="breadthInput" className="text-[10px] font-bold text-slate-500 font-sans mb-1 uppercase tracking-wide">Breadth (m)</label>
                    <input
                      id="breadthInput"
                      type="number"
                      step="0.01"
                      value={breadth || ''}
                      onChange={(e) => setBreadth(parseFloat(e.target.value) || 0)}
                      className="text-sm w-full py-2 px-2.5 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono bg-white"
                      placeholder="Meters"
                    />
                  </div>
                </div>

                {/* Draft & Product Category */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col">
                    <label htmlFor="draughtInput" className="text-xs font-semibold text-slate-500 font-sans mb-1 uppercase tracking-wider">Arrival Draft (m)</label>
                    <input
                      id="draughtInput"
                      type="number"
                      step="0.01"
                      value={arrivalDraught || ''}
                      onChange={(e) => setArrivalDraught(parseFloat(e.target.value) || 0)}
                      className="text-sm w-full py-2 px-3 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono bg-white"
                      placeholder="Draught"
                    />
                  </div>

                  <div className="flex flex-col">
                    <label htmlFor="cargoTypeInput" className="text-xs font-semibold text-slate-500 font-sans mb-1 uppercase tracking-wider">Cargo Type *</label>
                    <input
                      id="cargoTypeInput"
                      type="text"
                      value={cargoType}
                      onChange={(e) => setCargoType(e.target.value)}
                      className="text-sm w-full py-2 px-3 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
                      placeholder="e.g., Coal, Grain"
                      required
                    />
                  </div>
                </div>

                 {/* Quantity */}
                <div className="flex flex-col">
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <label htmlFor="cargoQtyInput" className="text-xs font-semibold text-slate-500 font-sans uppercase tracking-wider">Total Cargo Weight (MT) *</label>
                    <InfoTooltip
                      title="Total Cargo Weight"
                      description="The total quantitative weight of bulk cargo (e.g., Coal, Iron Ore) on the vessel bills of lading."
                      example="MV Atlantic Carrier: 75,000 Metric Tons (MT)."
                      insight="Used directly as the numerator: Rates = Total Cargo / Time Block."
                    />
                  </div>
                  <input
                    id="cargoQtyInput"
                    type="number"
                    step="0.01"
                    value={cargoQty || ''}
                    onChange={(e) => setCargoQty(parseFloat(e.target.value) || 0)}
                    className="text-sm w-full py-2 px-3 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono bg-white"
                    placeholder="Metric Tons"
                    required
                  />
                </div>

                {/* Berthing Timestamps */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col">
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label htmlFor="arrivalInput" className="text-xs font-semibold text-slate-500 font-sans uppercase tracking-wider">Arrival Datetime *</label>
                      <InfoTooltip
                        title="Arrival Datetime"
                        description="Represents the physical time the vessel berths stably at the terminal, triggering the berth turnaround timeline."
                        example="MV Atlantic Carrier base arrival: 2026-05-15 06:00"
                        insight="The anchor start point of Vessel Turnaround and Gross cargo operation bounds."
                      />
                    </div>
                    <input
                      id="arrivalInput"
                      type="datetime-local"
                      value={arrival}
                      onChange={(e) => setArrival(e.target.value)}
                      className="text-sm w-full py-2 px-3 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
                      required
                    />
                  </div>

                  <div className="flex flex-col">
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label htmlFor="departureInput" className="text-xs font-semibold text-slate-500 font-sans uppercase tracking-wider">Departure [Draft/Est] *</label>
                      <InfoTooltip
                        title="Departure Datetime (Dynamic)"
                        description="Used to calculate Turnaround. Note: If Daily Logs exist, this departure datetime is automatically overridden by the End of Operations on the final daily log sheet."
                        example="If last daily log shift ends at 2026-05-17 18:00, that becomes departure, bypassing early estimates."
                        insight="End of Daily Log after loading/discharging guarantees strict turnaround time compliance."
                      />
                    </div>
                    <input
                      id="departureInput"
                      type="datetime-local"
                      value={departure}
                      onChange={(e) => setDeparture(e.target.value)}
                      className="text-sm w-full py-2 px-3 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Form buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleClear}
                  className="px-4 py-2 text-xs border border-slate-300 text-slate-600 rounded bg-white hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Clear Form
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs bg-blue-600 hover:bg-blue-700 font-sans font-semibold text-white rounded shadow cursor-pointer transition-colors"
                >
                  {recordId ? 'Update Record' : 'Save Vessel Record'}
                </button>
              </div>

            </form>
          </div>
        </div>

        {/* Existing Tonnage and Berthing List (lg:col-span-7) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200/80 p-5">
            <div className="border-b border-slate-100 pb-3 mb-4">
              <h2 className="text-lg font-semibold tracking-tight text-slate-900 font-sans flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-blue-600" />
                Active Berth Roster & Logs
              </h2>
              <p className="text-slate-500 text-xs font-sans mt-0.5">
                Each vessel below contains individual shift-level logs containing gang weights and operating delays.
              </p>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-sans text-xs uppercase tracking-wider">
                    <th className="py-3 px-4 font-semibold">Vessel</th>
                    <th className="py-3 px-4 font-semibold">Cargo Profile</th>
                    <th className="py-3 px-4 font-semibold">Berthing Timeline</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {records.length > 0 ? (
                    records.map((v) => (
                      <tr key={v.recordId} className="hover:bg-slate-50/50 transition-all font-sans">
                        <td className="py-3.5 px-4">
                          <span className="font-semibold text-slate-900 block">{v.vesselName}</span>
                          <span className="text-[10px] text-slate-400 font-mono block">IMO: {v.imoNumber || 'N/A'}</span>
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          <span className="inline-flex px-2 py-0.5 rounded font-medium bg-blue-50 text-blue-800 border border-blue-150 mb-1">
                            {v.cargoType}
                          </span>
                          <div className="text-[10px] text-slate-500 font-mono">{(parseFloat(String(v.cargoQty)) || 0).toLocaleString()} MT</div>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono text-slate-650">
                          <div className="flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            <span>In: {new Date(v.arrival).toLocaleDateString()}</span>
                          </div>
                          <div>Out: {new Date(v.departure).toLocaleDateString()}</div>
                          {v.stayDays && (
                            <div className="mt-1">
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-sans font-medium bg-slate-100 text-slate-600 border border-slate-200" title={`${v.turnaroundTimeHrs} Hours Total`}>
                                Stay: {v.stayDays} Days
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right no-print">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {deletingRecordId === v.recordId ? (
                              <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 rounded px-2 py-1 shadow-sm">
                                <span className="text-[10px] font-bold text-rose-700 font-sans">Cascade?</span>
                                <button
                                  onClick={() => {
                                    onDeleteRecord(v.recordId);
                                    setDeletingRecordId(null);
                                  }}
                                  className="px-2 py-0.5 text-[10px] font-bold bg-rose-600 hover:bg-rose-700 text-white rounded transition-colors cursor-pointer"
                                  title="Confirm delete"
                                >
                                  Yes
                                </button>
                                <button
                                  onClick={() => setDeletingRecordId(null)}
                                  className="px-2 py-0.5 text-[10px] font-medium bg-slate-200 hover:bg-slate-300 text-slate-700 rounded transition-colors cursor-pointer"
                                  title="Cancel delete"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <>
                                <button
                                  onClick={() => onOpenLogs(v.recordId)}
                                  className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded transition-colors shadow-sm cursor-pointer"
                                  title="Manage Daily Shifts"
                                >
                                  Daily Log
                                </button>
                                <button
                                  onClick={() => handleEdit(v)}
                                  className="p-1 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                                  title="Edit Vessel Parameters"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => setDeletingRecordId(v.recordId)}
                                  className="p-1 text-slate-450 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                                  title="Delete Vessel"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="py-12 text-center text-slate-400 text-xs font-medium">
                        No berth logs found. Fill the form to spawn a vessel.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}
