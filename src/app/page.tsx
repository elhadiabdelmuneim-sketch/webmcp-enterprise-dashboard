'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { EQUIPMENT, getEquipmentById, type Equipment } from '@/lib/equipment';

interface QuoteResult {
  equipmentId: string;
  name: string;
  days: number;
  dailyRate: number;
  total: number;
  currency: string;
}

interface ComparisonResult {
  items: Equipment[];
  cheapest: Equipment;
  mostExpensive: Equipment;
}

/** Fire-and-forget telemetry logging. Never blocks or fails a tool's own result. */
async function logToolInvocation(tool: string, params: unknown, result: unknown, clientTimestamp: number) {
  try {
    await fetch('/api/telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool, params, result, clientTimestamp }),
    });
  } catch {
    // Telemetry is best-effort instrumentation, not a UX dependency.
  }
}

const countByCategory = (category: string) =>
  EQUIPMENT.filter((eq) => eq.category === category || category === 'all').length;

/**
 * Feature-detects the experimental navigator.modelContext API via
 * useSyncExternalStore rather than setState-in-an-effect. WebMCP support
 * doesn't change after the page loads in current implementations, so
 * there is nothing to actually subscribe to — but useSyncExternalStore is
 * still the correct primitive here: it gives a hydration-safe way to read
 * an external, non-React source of truth (a browser capability) without
 * triggering a synchronous setState-driven re-render pass.
 */
function subscribeToModelContext() {
  return () => {};
}
function getModelContextSnapshot() {
  return typeof navigator !== 'undefined' && 'modelContext' in navigator;
}
function getServerModelContextSnapshot() {
  return false;
}

export default function WebMCPDashboard() {
  const [filteredEquipment, setFilteredEquipment] = useState<Equipment[]>(EQUIPMENT);
  const [activeTool, setActiveTool] = useState<string | null>(null);
  const [quoteResult, setQuoteResult] = useState<QuoteResult | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [comparisonResult, setComparisonResult] = useState<ComparisonResult | null>(null);
  const [isQuoting, setIsQuoting] = useState(false);
  const webMcpActive = useSyncExternalStore(
    subscribeToModelContext,
    getModelContextSnapshot,
    getServerModelContextSnapshot
  );

  const filterEquipment = (category: string) => {
    setActiveTool('filter_equipment');
    setFilteredEquipment(EQUIPMENT.filter((eq) => eq.category === category || category === 'all'));
  };

  const requestQuote = async (equipmentId: string, days: number) => {
    setActiveTool('request_quote');
    setQuoteError(null);
    setIsQuoting(true);
    try {
      const res = await fetch('/api/tools/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ equipmentId, days }),
      });
      const data = await res.json();
      if (!res.ok) {
        setQuoteResult(null);
        setQuoteError(data.error ?? 'Quote request failed.');
        return { status: 'error', error: data.error };
      }
      setQuoteResult(data);
      return { status: 'success', quote: data };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Network error while requesting quote.';
      setQuoteResult(null);
      setQuoteError(message);
      return { status: 'error', error: message };
    } finally {
      setIsQuoting(false);
    }
  };

  const compareEquipment = (equipmentIds: string[]) => {
    setActiveTool('compare_equipment');
    const items = equipmentIds.map(getEquipmentById).filter((e): e is Equipment => Boolean(e));
    if (items.length < 2) {
      setComparisonResult(null);
      return { status: 'error', error: 'Need at least two valid equipment ids to compare.' };
    }
    const cheapest = items.reduce((a, b) => (a.hourlyRate <= b.hourlyRate ? a : b));
    const mostExpensive = items.reduce((a, b) => (a.hourlyRate >= b.hourlyRate ? a : b));
    setComparisonResult({ items, cheapest, mostExpensive });
    return {
      status: 'success',
      cheapestId: cheapest.id,
      mostExpensiveId: mostExpensive.id,
      spreadPerHour: mostExpensive.hourlyRate - cheapest.hourlyRate,
    };
  };

  useEffect(() => {
    const modelContext = navigator.modelContext;
    if (!modelContext) return;

    modelContext.registerTool({
      name: 'filter_equipment',
      description: 'Filters equipment grid by category.',
      parameters: { type: 'object', properties: { category: { type: 'string' } }, required: ['category'] },
      execute: async (params: { category: string }) => {
        const clientTimestamp = Date.now();
        filterEquipment(params.category);
        const result = { status: 'success', matched: countByCategory(params.category) };
        await logToolInvocation('filter_equipment', params, result, clientTimestamp);
        return result;
      },
    });

    modelContext.registerTool({
      name: 'request_quote',
      description: 'Requests a server-authoritative enterprise rental quote for one equipment item over a number of days.',
      parameters: {
        type: 'object',
        properties: {
          equipment_id: { type: 'string', description: 'Equipment id, e.g. "1".' },
          days: { type: 'number', description: 'Rental duration in days.' },
        },
        required: ['equipment_id', 'days'],
      },
      execute: async (params: { equipment_id: string; days: number }) => {
        const clientTimestamp = Date.now();
        const result = await requestQuote(params.equipment_id, params.days);
        await logToolInvocation('request_quote', params, result, clientTimestamp);
        return result;
      },
    });

    modelContext.registerTool({
      name: 'compare_equipment',
      description: 'Compares two or more equipment items by category, hourly rate, and availability.',
      parameters: {
        type: 'object',
        properties: {
          equipment_ids: { type: 'array', items: { type: 'string' }, description: 'Two or more equipment ids to compare.' },
        },
        required: ['equipment_ids'],
      },
      execute: async (params: { equipment_ids: string[] }) => {
        const clientTimestamp = Date.now();
        const result = compareEquipment(params.equipment_ids);
        await logToolInvocation('compare_equipment', params, result, clientTimestamp);
        return result;
      },
    });
    // Tool registration runs once on mount, after filterEquipment,
    // requestQuote, and compareEquipment are already declared above.
  }, []);

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 p-8 font-sans">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header Badge */}
        <div className="flex justify-between items-center border-b border-gray-800 pb-6">
          <div>
            <h1 className="text-2xl font-bold text-white">Enterprise Equipment Dashboard</h1>
            <p className="text-sm text-gray-400">Agent-Native Sourcing Engine (WebMCP Enabled)</p>
          </div>
          <div className="flex items-center space-x-2 bg-gray-900 border border-gray-800 px-4 py-2 rounded-full">
            <span className={`w-2.5 h-2.5 rounded-full ${webMcpActive ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
            <span className="text-xs font-medium text-gray-300">
              {webMcpActive ? 'WebMCP Native Tools: Active' : 'Simulation Mode (WebMCP Manual)'}
            </span>
          </div>
        </div>

        {/* Simulation Bar */}
        <div className="bg-gray-900 border border-gray-800 p-4 rounded-xl flex items-center justify-between flex-wrap gap-3">
          <span className="text-xs text-gray-400 font-mono">Simulate WebMCP Tool Execution:</span>
          <div className="flex space-x-2 flex-wrap gap-y-2">
            <button
              onClick={() => filterEquipment('all')}
              className="px-3 py-1.5 text-xs bg-gray-800 hover:bg-gray-700 text-gray-200 rounded-lg transition"
            >
              Show All
            </button>
            <button
              onClick={() => filterEquipment('Earth Moving')}
              className="px-3 py-1.5 text-xs bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition"
            >
              Filter: Earth Moving
            </button>
            <button
              onClick={() => filterEquipment('Lifting')}
              className="px-3 py-1.5 text-xs bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition"
            >
              Filter: Lifting
            </button>
            <button
              onClick={() => requestQuote('1', 3)}
              disabled={isQuoting}
              className="px-3 py-1.5 text-xs bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition"
            >
              {isQuoting ? 'Requesting…' : 'Request Quote (3-day, CAT 320)'}
            </button>
            <button
              onClick={() => compareEquipment(['2', '3'])}
              className="px-3 py-1.5 text-xs bg-violet-600 hover:bg-violet-500 text-white rounded-lg transition"
            >
              Compare Lifting Fleet
            </button>
          </div>
        </div>

        {/* Active Tool Banner */}
        {activeTool && (
          <div className="bg-indigo-950/60 border border-indigo-500/30 p-4 rounded-xl flex justify-between items-center text-indigo-200 text-sm">
            <span>
              <strong>WebMCP Tool Invoked:</strong> <code className="bg-indigo-900/50 px-2 py-0.5 rounded font-mono text-xs ml-1">{activeTool}</code>
            </span>
            <button onClick={() => setActiveTool(null)} className="text-xs underline text-indigo-400 hover:text-indigo-200">Dismiss</button>
          </div>
        )}

        {/* Quote Banner */}
        {quoteResult && (
          <div className="bg-emerald-950/60 border border-emerald-500/30 p-4 rounded-xl flex justify-between items-center text-emerald-200 text-sm">
            <span>
              <strong>Server-Authoritative Quote:</strong> {quoteResult.name} · {quoteResult.days} day(s) @ ${quoteResult.dailyRate}/day = <strong>${quoteResult.total.toLocaleString()} {quoteResult.currency}</strong>
            </span>
            <button onClick={() => setQuoteResult(null)} className="text-xs underline text-emerald-400 hover:text-emerald-200">Dismiss</button>
          </div>
        )}

        {/* Quote Error Banner */}
        {quoteError && (
          <div className="bg-rose-950/60 border border-rose-500/30 p-4 rounded-xl flex justify-between items-center text-rose-200 text-sm">
            <span><strong>Quote Failed:</strong> {quoteError}</span>
            <button onClick={() => setQuoteError(null)} className="text-xs underline text-rose-400 hover:text-rose-200">Dismiss</button>
          </div>
        )}

        {/* Comparison Banner */}
        {comparisonResult && (
          <div className="bg-violet-950/60 border border-violet-500/30 p-4 rounded-xl text-violet-200 text-sm space-y-1">
            <div className="flex justify-between items-start">
              <strong>Equipment Comparison ({comparisonResult.items.length} items):</strong>
              <button onClick={() => setComparisonResult(null)} className="text-xs underline text-violet-400 hover:text-violet-200">Dismiss</button>
            </div>
            <p>Cheapest: <span className="text-white">{comparisonResult.cheapest.name}</span> (${comparisonResult.cheapest.hourlyRate}/hr)</p>
            <p>Most Expensive: <span className="text-white">{comparisonResult.mostExpensive.name}</span> (${comparisonResult.mostExpensive.hourlyRate}/hr)</p>
          </div>
        )}

        {/* Equipment Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredEquipment.map((item) => (
            <div key={item.id} className="p-5 rounded-xl border bg-gray-900/50 border-gray-800 hover:border-gray-700 transition">
              <div className="flex justify-between items-start mb-3">
                <h3 className="font-semibold text-lg text-white">{item.name}</h3>
                <span className="text-xs px-2.5 py-1 rounded-full bg-gray-800 text-gray-300 font-mono">{item.rate}</span>
              </div>
              <div className="text-xs space-y-1 text-gray-400 font-mono">
                <p>Category: <span className="text-gray-200">{item.category}</span></p>
                <p>Status: <span className={item.status === 'Available' ? 'text-emerald-400' : 'text-amber-400'}>{item.status}</span></p>
                <p>Location: <span className="text-gray-200">{item.location}</span></p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
