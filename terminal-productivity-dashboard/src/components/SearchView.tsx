/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo } from 'react';
import { VesselRecord } from '../types';
import { Search, Download, ArrowUpDown, Filter, X } from 'lucide-react';
import InfoTooltip from './InfoTooltip';

interface SearchViewProps {
  records: VesselRecord[];
}

export default function SearchView({ records }: SearchViewProps) {
  const [keyword, setKeyword] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [sortField, setSortField] = useState<keyof VesselRecord | ''>('');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  // Apply filters in memory
  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const searchString = [r.vesselName, r.cargoType, r.imoNumber].join(' ').toLowerCase();
      const keywordMatch = searchString.includes(keyword.trim().toLowerCase());
      
      const arrivalTime = r.arrival ? new Date(r.arrival).getTime() : 0;
      const startMatch = !startDate || (arrivalTime >= new Date(startDate).getTime());
      
      // Pad end date to cover the entire day
      const endLimit = endDate ? new Date(endDate + 'T23:59:59Z').getTime() : 0;
      const endMatch = !endDate || (arrivalTime <= endLimit);

      return keywordMatch && startMatch && endMatch;
    });
  }, [records, keyword, startDate, endDate]);

  // Sort records
  const sortedRecords = useMemo(() => {
    if (!sortField) return filteredRecords;

    return [...filteredRecords].sort((a, b) => {
      let aVal = a[sortField];
      let bVal = b[sortField];

      // Convert format strings representing floats for correct numeric ordering
      if (['cargoQty', 'arrivalDraught', 'grossTonnage', 'loa', 'breadth'].includes(sortField as string)) {
        aVal = parseFloat(String(aVal)) || 0;
        bVal = parseFloat(String(bVal)) || 0;
      } else if (['netRate', 'shipRate', 'idleTimePct', 'turnaroundTimeHrs'].includes(sortField as string)) {
        aVal = parseFloat(String(aVal || '0')) || 0;
        bVal = parseFloat(String(bVal || '0')) || 0;
      }

      if (aVal === undefined || aVal === null) return 1;
      if (bVal === undefined || bVal === null) return -1;

      if (aVal < bVal) return sortAsc ? -1 : 1;
      if (aVal > bVal) return sortAsc ? 1 : -1;
      return 0;
    });
  }, [filteredRecords, sortField, sortAsc]);

  const toggleSort = (field: keyof VesselRecord) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const clearFilters = () => {
    setKeyword('');
    setStartDate('');
    setEndDate('');
    setSortField('');
  };

  // CSV Generator
  const handleExportCsv = () => {
    if (sortedRecords.length === 0) {
      alert("No data available to export.");
      return;
    }

    const headers = [
      "Vessel Name",
      "IMO Number",
      "Cargo Type",
      "Cargo Qty (MT)",
      "Arrival Date",
      "Departure Date",
      "Arrival Draught (m)",
      "Turnaround Hrs",
      "Net Ops Rate (MT/Hr)",
      "Ship Rate (MT/Hr)",
      "Idle Time %"
    ];

    const rows = sortedRecords.map(r => [
      r.vesselName,
      `'${r.imoNumber || 'N/A'}`, // prefix with tick to force string in Excel
      r.cargoType,
      r.cargoQty,
      r.arrival ? new Date(r.arrival).toISOString().slice(0, 10) : 'N/A',
      r.departure ? new Date(r.departure).toISOString().slice(0, 10) : 'N/A',
      r.arrivalDraught || 0,
      r.turnaroundTimeHrs || '0.00',
      r.netRate || '0.00',
      r.shipRate || '0.00',
      r.idleTimePct || '0.00'
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(","), ...rows.map(e => e.map(val => `"${String(val).replace(/"/g, '""')}"`).join(","))].join("\n");
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `terminal_productivity_report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };


  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* Search Filters Card */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200/80 p-5 md:p-6 no-print">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-5">
          <h2 className="text-base font-semibold tracking-tight text-slate-900 font-sans flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-500" />
            Query & Search Parameters
          </h2>
          {(keyword || startDate || endDate || sortField) && (
            <button
              onClick={clearFilters}
              className="text-xs text-rose-500 hover:text-rose-600 font-medium flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Reset Filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          
          {/* Keyword search input */}
          <div className="flex flex-col relative">
            <label htmlFor="keywordSearch" className="text-xs font-semibold text-slate-500 font-sans mb-1.5 uppercase tracking-wider">Search Keywords</label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                id="keywordSearch"
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                className="text-sm w-full py-2.0 pl-9 pr-3 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
                placeholder="Vessel Name, IMO, Coal, Iron..."
              />
            </div>
          </div>

          {/* Date range filter: Start */}
          <div className="flex flex-col">
            <label htmlFor="startDateInput" className="text-xs font-semibold text-slate-500 font-sans mb-1.5 uppercase tracking-wider">Arrival Date (From)</label>
            <input
              id="startDateInput"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="text-sm w-full py-2 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 px-3 bg-white"
            />
          </div>

          {/* Date range filter: End */}
          <div className="flex flex-col">
            <label htmlFor="endDateInput" className="text-xs font-semibold text-slate-500 font-sans mb-1.5 uppercase tracking-wider">Arrival Date (To)</label>
            <input
              id="endDateInput"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="text-sm w-full py-2 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 px-3 bg-white"
            />
          </div>

        </div>

        {/* Action Panel */}
        <div className="mt-6 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-xs text-slate-500 font-mono">
            Filtered matched: <span className="font-bold text-slate-800">{sortedRecords.length}</span> of {records.length} records
          </div>
          <div>
            <button
              onClick={handleExportCsv}
              className="px-4 py-2 text-xs border border-slate-300 text-slate-800 font-semibold bg-white rounded shadow-sm hover:bg-slate-50 transition-all flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export as CSV Spreadsheet
            </button>
          </div>
        </div>

      </div>

      {/* Printable Master Data Block */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200/80 p-6 printable-card">
        <div className="hidden print:block border-b border-blue-900 pb-4 mb-6">
          <h1 className="text-3xl font-bold font-sans text-blue-950 tracking-tight">Bulk Carrier Terminal Master Logs</h1>
          <p className="text-slate-500 text-xs font-mono mt-1">Generated: {new Date().toISOString().split('T')[0]} • Scope: Performance KPI Spreadsheet</p>
        </div>

        <div className="flex items-center justify-between mb-4 no-print">
          <div>
            <h3 className="text-base font-semibold text-slate-900 font-sans">Terminal Performance Matrix</h3>
            <p className="text-xs text-slate-400 font-sans mt-0.5">Click column headers below to toggle dynamic sorting criteria.</p>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs md:text-sm font-sans">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold uppercase tracking-wider text-[11px] select-none">
                <th onClick={() => toggleSort('vesselName')} className="py-3 px-3 cursor-pointer hover:bg-slate-100 transition-colors">
                  <div className="flex items-center gap-1">
                    Vessel Name <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th onClick={() => toggleSort('imoNumber')} className="py-3 px-3 cursor-pointer hover:bg-slate-100 font-mono transition-colors">
                  <div className="flex items-center gap-1">
                    IMO <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th onClick={() => toggleSort('cargoType')} className="py-3 px-3 cursor-pointer hover:bg-slate-100 transition-colors">
                  <div className="flex items-center gap-1">
                    Cargo <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th onClick={() => toggleSort('cargoQty')} className="py-3 px-3 cursor-pointer hover:bg-slate-100 text-right transition-colors">
                  <div className="flex items-center gap-1 justify-end">
                    Qty (MT) <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th onClick={() => toggleSort('arrival')} className="py-3 px-3 cursor-pointer hover:bg-slate-100 transition-colors">
                  <div className="flex items-center gap-1">
                    Arrival Date <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th onClick={() => toggleSort('arrivalDraught')} className="py-3 px-3 cursor-pointer hover:bg-slate-100 text-right transition-colors">
                  <div className="flex items-center gap-1 justify-end">
                    Draught <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                 <th onClick={() => toggleSort('netRate')} className="py-3 px-3 cursor-pointer hover:bg-slate-100 text-right transition-colors">
                  <div className="flex items-center gap-1 justify-end text-blue-700">
                    <span>Net Rate (MT/h)</span>
                    <InfoTooltip
                      title="Net Operating Rate (NR)"
                      description="Active handling speed excluding all delays."
                      formula="NR = Total Cargo / Net Operating Time"
                      example="75,000 MT / 112 Hrs = 669.6 MT/Hr"
                      insight="Reflects physical machine capabilities when running."
                      position="bottom"
                      align="right"
                    />
                    <ArrowUpDown className="w-3 h-3 text-blue-400" />
                  </div>
                </th>
                <th onClick={() => toggleSort('idleTimePct')} className="py-3 px-3 cursor-pointer hover:bg-slate-100 text-right transition-colors">
                  <div className="flex items-center gap-1 justify-end">
                    <span>Idle Time %</span>
                    <InfoTooltip
                      title="Idle Time Ratio"
                      description="Percentage of the overall operations stay spent waiting on operational, mechanical, weather, or crew delays."
                      formula="Idle % = (Total Delay Hrs / Gross Time) * 100"
                      example="28hr delays / 140hr gross = 20.0%"
                      position="bottom"
                      align="right"
                    />
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedRecords.length > 0 ? (
                sortedRecords.map((r) => (
                  <tr key={r.recordId} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-3 px-3 text-slate-900 font-semibold">
                      {r.vesselName}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-500">
                      {r.imoNumber || 'N/A'}
                    </td>
                    <td className="py-3 px-3 text-slate-700">
                      {r.cargoType}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">
                      {r.cargoQty.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-slate-600 font-mono text-[11px] md:text-xs">
                      <div>{r.arrival ? new Date(r.arrival).toLocaleDateString() : 'N/A'}</div>
                      {r.stayDays && (
                        <div className="text-[10px] text-slate-450 font-sans mt-0.5" title={`${r.turnaroundTimeHrs} Hours Turnaround`}>
                          Stay: <span className="font-mono font-medium text-slate-600">{r.stayDays}</span> Days
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-600">
                      {(r.arrivalDraught || 0).toFixed(2)}m
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-blue-600 font-bold">
                      {r.netRate || '0.00'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-700 font-semibold">
                      {r.idleTimePct || '0.00'}%
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No matching records found.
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
