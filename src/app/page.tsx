'use client';

import React, { useState, useEffect } from 'react';

interface Equipment {
  id: string;
  name: string;
  category: string;
  status: string;
  location: string;
  rate: string;
}

const INITIAL_EQUIPMENT: Equipment[] = [
  { id: '1', name: 'CAT 320 Excavator', category: 'Earth Moving', status: 'Available', location: 'Site A', rate: '$150/hr' },
  { id: '2', name: 'Liebherr LTM 1100 Crane', category: 'Lifting', status: 'In Use', location: 'Site B', rate: '$280/hr' },
  { id: '3', name: 'JLG 800AJ Boom Lift', category: 'Lifting', status: 'Available', location: 'Site A', rate: '$110/hr' },
  { id: '4', name: 'CAT DG125 Generator', category: 'Power', status: 'Available', location: 'Site C', rate: '$95/hr' },
];

export default function WebMCPDashboard() {
  const [allEquipment] = useState<Equipment[]>(INITIAL_EQUIPMENT);
  const [filteredEquipment, setFilteredEquipment] = useState<Equipment[]>(INITIAL_EQUIPMENT);
  const [activeTool, setActiveTool] = useState<string | null>(null);
  const [quoteResult, setQuoteResult] = useState<string | null>(null);
  const [webMcpActive, setWebMcpActive] = useState<boolean>(false);

  useEffect(() => {
    const nav = navigator as any;
    if (nav?.modelContext) {
      setWebMcpActive(true);
      nav.modelContext.registerTool({
        name: 'filter_equipment',
        description: 'Filters equipment grid by category.',
        parameters: { type: 'object', properties: { category: { type: 'string' } } },
        execute: async (params: { category: string }) => {
          filterEquipment(params.category);
          return { status: 'success' };
        },
      });
    }
  }, [allEquipment]);

  const filterEquipment = (category: string) => {
    setActiveTool('filter_equipment');
    const filtered = allEquipment.filter((eq) => eq.category === category || category === 'all');
    setFilteredEquipment(filtered);
  };

  const requestQuote = (equipmentName: string) => {
    setActiveTool('request_instant_quote');
    setQuoteResult(`Instant Enterprise Quote for ${equipmentName}: $1,250 / day`);
  };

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
        <div className="bg-gray-900 border border-gray-800 p-4 rounded-xl flex items-center justify-between">
          <span className="text-xs text-gray-400 font-mono">Simulate WebMCP Tool Execution:</span>
          <div className="flex space-x-2">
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
              onClick={() => requestQuote('CAT 320 Excavator')}
              className="px-3 py-1.5 text-xs bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition"
            >
              Request Quote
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
            <span><strong>System Action:</strong> {quoteResult}</span>
            <button onClick={() => setQuoteResult(null)} className="text-xs underline text-emerald-400 hover:text-emerald-200">Dismiss</button>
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
                <p>Status: <span className="text-emerald-400">{item.status}</span></p>
                <p>Location: <span className="text-gray-200">{item.location}</span></p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}