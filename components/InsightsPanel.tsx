
import React, { useState, useEffect } from 'react';
import { dbService } from '../services/localDb';
import { SearchAnalytic, SourceType } from '../types';

export const InsightsPanel: React.FC = () => {
  const [history, setHistory] = useState<SearchAnalytic[]>([]);
  const [stats, setStats] = useState({
    totalSearches: 0,
    successRate: 0,
    topSources: [] as { source: SourceType, count: number }[]
  });

  useEffect(() => {
    const load = async () => {
      const data = await dbService.getAnalytics();
      setHistory(data.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
      
      const successful = data.filter(d => d.isSuccessful);
      const sourceCounts: Record<string, number> = {};
      data.forEach(d => d.sourcesUsed.forEach(s => sourceCounts[s] = (sourceCounts[s] || 0) + 1));
      
      setStats({
        totalSearches: data.length,
        successRate: data.length > 0 ? Math.round((successful.length / data.length) * 100) : 0,
        topSources: Object.entries(sourceCounts)
          .map(([source, count]) => ({ source: source as SourceType, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 4)
      });
    };
    load();
  }, []);

  return (
    <div className="max-w-6xl mx-auto space-y-10 pb-20 animate-in fade-in duration-500">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">CIO Intelligence Analytics</h2>
          <p className="text-slate-500 font-medium">Quantifying your knowledge discovery interactions.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="bg-white p-10 rounded-[3rem] border border-slate-100 shadow-xl flex flex-col items-center justify-center text-center">
          <div className="text-5xl font-black text-red-600 mb-2">{stats.totalSearches}</div>
          <p className="text-slate-400 text-xs font-black uppercase tracking-widest">Queries Executed</p>
        </div>
        <div className="bg-white p-10 rounded-[3rem] border border-slate-100 shadow-xl flex flex-col items-center justify-center text-center">
          <div className="text-5xl font-black text-emerald-500 mb-2">{stats.successRate}%</div>
          <p className="text-slate-400 text-xs font-black uppercase tracking-widest">Grounding Success</p>
        </div>
        <div className="bg-slate-900 p-10 rounded-[3rem] text-white shadow-2xl relative overflow-hidden">
          <div className="relative z-10">
            <h4 className="text-xs font-black uppercase tracking-widest text-slate-500 mb-6">Preferred Sources</h4>
            <div className="space-y-4">
              {stats.topSources.map(({ source, count }) => (
                <div key={source} className="flex items-center gap-4">
                  <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-red-500" style={{ width: `${(count / stats.totalSearches) * 100}%` }}></div>
                  </div>
                  <span className="text-[10px] font-black text-slate-400 uppercase w-20">{source}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <section className="bg-white rounded-[4rem] border border-slate-100 shadow-2xl overflow-hidden">
        <div className="px-12 py-8 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
          <h3 className="text-xl font-black text-slate-800">Search History Audit</h3>
          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Past 50 interactions</span>
        </div>
        <div className="divide-y divide-slate-50">
          {history.map(item => (
            <div key={item.id} className="px-12 py-6 flex items-center justify-between hover:bg-slate-50 transition-colors">
              <div className="flex items-center gap-6">
                <div className={`w-3 h-3 rounded-full ${item.isSuccessful ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.4)]' : 'bg-red-400'}`}></div>
                <div>
                  <p className="font-bold text-slate-800">"{item.query}"</p>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter mt-1">
                    {new Date(item.timestamp).toLocaleString()} • {item.resultCount} citations found
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                {item.sourcesUsed.map(s => (
                  <span key={s} className="px-2 py-1 bg-slate-100 text-slate-500 text-[8px] font-black rounded border border-slate-200 uppercase">{s}</span>
                ))}
              </div>
            </div>
          ))}
          {history.length === 0 && (
            <div className="p-20 text-center text-slate-400 font-bold">No interactions recorded in the current session.</div>
          )}
        </div>
      </section>
    </div>
  );
};
