/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useMemo } from 'react';
import { VesselRecord, DailyLog } from './types';
import { calculateVesselKPIs, compileDashboardData, INITIAL_VESSELS, INITIAL_LOGS } from './utils/calculations';
import DashboardView from './components/DashboardView';
import DataEntryView from './components/DataEntryView';
import SearchView from './components/SearchView';
import DailyLogModal from './components/DailyLogModal';
import { Ship, LayoutDashboard, FileSpreadsheet, FileText, AlertCircle, RefreshCw, Menu, X } from 'lucide-react';

export default function App() {
  const [currentPage, setCurrentPage] = useState<'Dashboard' | 'DataEntry' | 'Search'>('Dashboard');
  const [vessels, setVessels] = useState<Omit<VesselRecord, 'opsStart' | 'opsEnd'>[]>([]);
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Modal control State
  const [activeVesselId, setActiveVesselId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);

  // Automatically close sidebar on small screens initially, or handle resizing
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1024) {
        setIsSidebarOpen(false);
      } else {
        setIsSidebarOpen(true);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const WORKER_URL = 'https://vessel-api-worker.gadsuser12.workers.dev/';

  const [syncStatus, setSyncStatus] = useState<'connecting' | 'synced' | 'fallback'>('connecting');
  const [syncError, setSyncError] = useState<string | null>(null);

  // Load from Worker API on mount, fallback to localStorage
  const loadDatabase = async (showLoadingOverlay = true) => {
    if (showLoadingOverlay) setIsLoading(true);
    setSyncStatus('connecting');
    try {
      const response = await fetch(WORKER_URL);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      
      // If worker storage is completely empty (new KV namespace), seed it
      if ((!data.vessels || data.vessels.length === 0) && (!data.logs || data.logs.length === 0)) {
        console.log('Worker is empty. Seeding worker with initial datasets...');
        setVessels(INITIAL_VESSELS);
        setLogs(INITIAL_LOGS);
        setSyncStatus('synced');
        setSyncError(null);
        // Try to seed the worker in background
        fetch(WORKER_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ vessels: INITIAL_VESSELS, logs: INITIAL_LOGS })
        }).catch(err => console.error('Seeding KV failed:', err));
        
        localStorage.setItem('terminal_vessel_records', JSON.stringify(INITIAL_VESSELS));
        localStorage.setItem('terminal_daily_logs', JSON.stringify(INITIAL_LOGS));
      } else {
        setVessels(data.vessels || []);
        setLogs(data.logs || []);
        setSyncStatus('synced');
        setSyncError(null);
        
        // Also update local storage so they match the Live database
        localStorage.setItem('terminal_vessel_records', JSON.stringify(data.vessels || []));
        localStorage.setItem('terminal_daily_logs', JSON.stringify(data.logs || []));
      }
    } catch (err: any) {
      console.warn('Could not load from Cloudflare Worker, falling back to offline LocalStorage:', err);
      setSyncStatus('fallback');
      setSyncError(err.message || 'Connection failed');
      
      // Offline fallback load
      const storedVessels = localStorage.getItem('terminal_vessel_records');
      const storedLogs = localStorage.getItem('terminal_daily_logs');
      if (storedVessels && storedLogs) {
        setVessels(JSON.parse(storedVessels));
        setLogs(JSON.parse(storedLogs));
      } else {
        setVessels(INITIAL_VESSELS);
        setLogs(INITIAL_LOGS);
      }
    } finally {
      setIsLoaded(true);
      if (showLoadingOverlay) {
        setTimeout(() => setIsLoading(false), 300);
      }
    }
  };

  useEffect(() => {
    loadDatabase(true);
  }, []);

  // Save to LocalStorage & Sync to Cloudflare Worker helper
  const syncDatabase = async (newVessels: Omit<VesselRecord, 'opsStart' | 'opsEnd'>[], newLogs: DailyLog[]) => {
    // Local persistence immediately
    localStorage.setItem('terminal_vessel_records', JSON.stringify(newVessels));
    localStorage.setItem('terminal_daily_logs', JSON.stringify(newLogs));

    // Async push to Cloudflare Worker Sync Endpoint
    try {
      const response = await fetch(WORKER_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ vessels: newVessels, logs: newLogs }),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      setSyncStatus('synced');
      setSyncError(null);
    } catch (err: any) {
      console.error('Failed to sync changes with Cloudflare Worker:', err);
      setSyncStatus('fallback');
      setSyncError(err.message || 'Worker sync failed');
    }
  };

  // Helper: dynamic computed vessel records (calculated live via logs to avoid stale states)
  const computedVesselRecords = useMemo(() => {
    return vessels.map(v => calculateVesselKPIs(v, logs));
  }, [vessels, logs]);

  // Helper: compile overall dashboard metrics
  const dashboardData = useMemo(() => {
    return compileDashboardData(computedVesselRecords);
  }, [computedVesselRecords]);

  // CRUD OPERATIONS FOR RECORDS (Vessel accounts)
  const handleSaveRecord = async (payload: Omit<VesselRecord, 'recordId'> & { recordId?: string }) => {
    setIsLoading(true);
    let updatedVessels: Omit<VesselRecord, 'opsStart' | 'opsEnd'>[] = [];
    
    if (payload.recordId) {
      // Edit flow
      updatedVessels = vessels.map(v => 
        v.recordId === payload.recordId ? { ...v, ...payload } : v
      );
    } else {
      // Create flow
      const newRecord: Omit<VesselRecord, 'opsStart' | 'opsEnd'> = {
        ...payload,
        recordId: `vessel-${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 9)}`,
      };
      updatedVessels = [...vessels, newRecord];
    }

    setVessels(updatedVessels);
    await syncDatabase(updatedVessels, logs);
    setIsLoading(false);
  };

  const handleDeleteRecord = async (vesselId: string) => {
    setIsLoading(true);
    // Delete vessel
    const updatedVessels = vessels.filter(v => v.recordId !== vesselId);
    // Cascade delete associated logs
    const updatedLogs = logs.filter(l => l.recordId !== vesselId);

    setVessels(updatedVessels);
    setLogs(updatedLogs);
    await syncDatabase(updatedVessels, updatedLogs);
    
    if (activeVesselId === vesselId) {
      setActiveVesselId(null);
    }
    setIsLoading(false);
  };

  // CRUD OPERATIONS FOR DAILY LOGS
  const handleSaveLog = async (logPayload: Omit<DailyLog, 'logId'> & { logId?: string }) => {
    setIsLoading(true);
    let updatedLogs: DailyLog[] = [];

    if (logPayload.logId) {
      // Edit flow
      updatedLogs = logs.map(l => 
        l.logId === logPayload.logId ? { ...l, ...logPayload } as DailyLog : l
      );
    } else {
      // Create flow & push to stack
      const newLog: DailyLog = {
        ...logPayload,
        logId: `log-${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 9)}`,
      };
      updatedLogs = [...logs, newLog];
    }

    setLogs(updatedLogs);
    await syncDatabase(vessels, updatedLogs);
    setIsLoading(false);
  };

  const handleDeleteLog = async (logId: string) => {
    setIsLoading(true);
    const updatedLogs = logs.filter(l => l.logId !== logId);
    setLogs(updatedLogs);
    await syncDatabase(vessels, updatedLogs);
    setIsLoading(false);
  };

  // Helper for opening daily logs
  const selectedVessel = useMemo(() => {
    return computedVesselRecords.find(v => v.recordId === activeVesselId);
  }, [computedVesselRecords, activeVesselId]);

  const selectedVesselLogs = useMemo(() => {
    if (!activeVesselId) return [];
    return logs
      .filter(l => l.recordId === activeVesselId)
      .sort((a, b) => new Date(b.logDate).getTime() - new Date(a.logDate).getTime());
  }, [logs, activeVesselId]);

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-800 antialiased selection:bg-blue-500/10 font-sans">
      
      {/* Mobile Sidebar Overlay Backdrop */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1.5px] z-40 lg:hidden no-print"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sleek LEFT SIDEBAR */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 lg:static lg:z-auto
        w-64 bg-slate-900 flex flex-col text-white no-print shrink-0 border-r border-slate-800
        transition-all duration-300 ease-in-out
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:w-0 lg:border-r-0 lg:overflow-hidden'}
      `}>
        {/* Title/Logo area */}
        <div className="p-6 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Ship className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-[15px] tracking-tight text-white uppercase font-sans">TERMINAL OPS</span>
          </div>
          <button 
            onClick={() => setIsSidebarOpen(false)}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 lg:hidden cursor-pointer"
            title="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sidebar Nav Links */}
        <nav className="flex-1 px-4 py-6 space-y-2 font-sans">
          <button
            onClick={() => {
              setCurrentPage('Dashboard');
              if (window.innerWidth < 1024) setIsSidebarOpen(false);
            }}
            className={`w-full flex items-center px-4 py-3 rounded-lg font-medium text-xs uppercase tracking-wider transition-all cursor-pointer ${
              currentPage === 'Dashboard'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <LayoutDashboard className="w-4 h-4 mr-3 shrink-0" />
            Dashboard
          </button>
          
          <button
            onClick={() => {
              setCurrentPage('DataEntry');
              if (window.innerWidth < 1024) setIsSidebarOpen(false);
            }}
            className={`w-full flex items-center px-4 py-3 rounded-lg font-medium text-xs uppercase tracking-wider transition-all cursor-pointer ${
              currentPage === 'DataEntry'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4 mr-3 shrink-0" />
            Data Entry
          </button>

          <button
            onClick={() => {
              setCurrentPage('Search');
              if (window.innerWidth < 1024) setIsSidebarOpen(false);
            }}
            className={`w-full flex items-center px-4 py-3 rounded-lg font-medium text-xs uppercase tracking-wider transition-all cursor-pointer ${
              currentPage === 'Search'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <FileText className="w-4 h-4 mr-3 shrink-0" />
            Search & Export
          </button>
        </nav>

        {/* Bottom status region */}
        <div className="p-4 mt-auto border-t border-slate-800 bg-slate-950/40 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider font-mono">Terminal Sync Status</span>
            <button 
              onClick={() => loadDatabase(true)}
              className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-all cursor-pointer bg-transparent border-none"
              title="Refresh Live Data"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          </div>
          
          {syncStatus === 'connecting' && (
            <div className="flex items-center space-x-2">
              <span className="w-2 h-2 bg-amber-500 rounded-full animate-ping"></span>
              <span className="text-xs font-semibold text-slate-350 font-mono">Connecting Cloudflare...</span>
            </div>
          )}

          {syncStatus === 'synced' && (
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center space-x-2">
                <span className="w-2 h-2 bg-emerald-500 rounded-full"></span>
                <span className="text-xs font-semibold text-emerald-400 font-mono">Worker Live Sync</span>
              </div>
              <span className="text-[9px] text-slate-400 font-sans block leading-none truncate max-w-[200px]" title="vessel-api-worker.gadsuser12.workers.dev">
                vessel-api-worker.gadsuser12
              </span>
            </div>
          )}

          {syncStatus === 'fallback' && (
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center space-x-2" title={syncError || 'Connection timed out'}>
                <span className="w-2.5 h-2.5 bg-rose-500 rounded-full"></span>
                <span className="text-xs font-semibold text-rose-450 font-mono">Offline Local Cache</span>
              </div>
              <span className="text-[9px] text-slate-400 font-sans block leading-normal leading-3">
                Server connection error. Work is saved locally.
              </span>
            </div>
          )}
        </div>
      </aside>

      {/* Dynamic RIGHT Main Content Frame */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Sleek Top Header Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between no-print shrink-0 shadow-sm gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-1.5 hover:bg-slate-100 rounded text-slate-600 transition-colors cursor-pointer shrink-0"
              title={isSidebarOpen ? "Hide Sidebar" : "Show Sidebar"}
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-sm sm:text-base font-semibold text-slate-800 tracking-tight font-sans truncate">
              {currentPage === 'Dashboard' && "Operational Performance Dashboard"}
              {currentPage === 'DataEntry' && "Berth Log & Data Sheet Management"}
              {currentPage === 'Search' && "Productivity Search & Export Reports"}
            </h1>
          </div>
          
          {/* User shift details & Initials circle */}
          <div className="flex items-center space-x-3 shrink-0">
            <div className="text-right hidden sm:block">
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Shift Status</div>
              <div className="text-xs font-semibold text-slate-700 font-mono">Day Shift (08:00 - 20:00)</div>
            </div>
            <div 
              title="gadsuser12@gmail.com"
              className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center text-slate-600 font-bold border border-slate-200 shadow-sm text-xs select-none"
            >
              GU
            </div>
          </div>
        </header>

        {/* Scrollable Main body viewport */}
        <main className="flex-1 p-6 md:p-8 overflow-y-auto no-print-margin">
          {currentPage === 'Dashboard' && (
            <DashboardView 
              dashboardData={dashboardData} 
              records={computedVesselRecords}
              onNavigateToEntry={() => setCurrentPage('DataEntry')}
            />
          )}
          
          {currentPage === 'DataEntry' && (
            <DataEntryView
              records={computedVesselRecords}
              onSaveRecord={handleSaveRecord}
              onEditRecord={(id) => setCurrentPage('DataEntry')} // handled internally via edit click on data form
              onDeleteRecord={handleDeleteRecord}
              onOpenLogs={(recordId) => setActiveVesselId(recordId)}
            />
          )}

          {currentPage === 'Search' && (
            <SearchView records={computedVesselRecords} />
          )}
        </main>
      </div>

      {/* Loading Overlay */}
      {isLoading && (
        <div className="fixed inset-0 bg-white/75 backdrop-blur-[2px] flex flex-col items-center justify-center z-[99] no-print">
          <div className="flex flex-col items-center gap-3">
            <RefreshCw className="w-10 h-10 text-indigo-600 animate-spin" />
            <span className="text-xs font-bold tracking-widest text-slate-500 font-mono uppercase animate-pulse">
              Contacting Data Sheets...
            </span>
          </div>
        </div>
      )}

      {/* Daily Shifts Log Modal Panel */}
      {activeVesselId && selectedVessel && (
        <DailyLogModal
          vessel={selectedVessel}
          logs={selectedVesselLogs}
          onClose={() => setActiveVesselId(null)}
          onSaveLog={handleSaveLog}
          onDeleteLog={handleDeleteLog}
        />
      )}

    </div>
  );
}
