
import React, { useState, useEffect } from 'react';
import { dbService } from '../services/localDb';
import { Document, SearchAnalytic, SourceType, Silo } from '../types';
import { SOURCE_ICONS } from '../constants';

export const StatisticsPanel: React.FC = () => {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [analytics, setAnalytics] = useState<SearchAnalytic[]>([]);
  const [silos, setSilos] = useState<Silo[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [docs, logs, siloData] = await Promise.all([
          dbService.getAllDocuments(),
          dbService.getAnalytics(),
          dbService.getAllSilos()
        ]);
        setDocuments(docs);
        setAnalytics(logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
        setSilos(siloData);
      } catch (error) {
        console.error("Failed to load statistics:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const totalChars = documents.reduce((acc, doc) => acc + doc.content.length, 0);
  
  const siloStats = silos.map(silo => {
    const docsInSilo = documents.filter(d => d.siloId === silo.id);
    const size = docsInSilo.reduce((acc, d) => acc + d.content.length, 0);
    return {
      ...silo,
      docCount: docsInSilo.length,
      sizeKb: (size / 1024).toFixed(1)
    };
  });

  const globalDocs = documents.filter(d => !d.siloId).length;

  const filteredDocs = documents.filter(doc => {
    const siloObj = silos.find(s => s.id === doc.siloId);
    const siloName = siloObj?.name || 'General';
    const siloCategory = siloObj?.category || 'Unassigned';
    return (
      doc.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
      doc.department.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.sourceType.toLowerCase().includes(searchTerm.toLowerCase()) ||
      siloName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      siloCategory.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-12 h-12 border-4 border-brand border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-12 pb-24 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Overview Cards */}
      <section>
        <div className="flex items-end justify-between mb-8">
          <div>
            <h2 className="text-4xl font-black text-slate-900 tracking-tight uppercase">CIO Dashboard</h2>
            <p className="text-slate-500 font-medium text-lg mt-2">Quantifying organizational knowledge silos and search performance.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { 
              label: 'Total Knowledge', 
              value: documents.length, 
              icon: (
                <svg className="w-8 h-8 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
              )
            },
            { 
              label: 'Active Silos', 
              value: silos.length, 
              icon: (
                <svg className="w-8 h-8 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
              )
            },
            { 
              label: 'System Reach', 
              value: `${(totalChars / 1024).toFixed(1)} KB`, 
              icon: (
                <svg className="w-8 h-8 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                </svg>
              )
            },
            { 
              label: 'Syntheses', 
              value: analytics.length, 
              icon: (
                <svg className="w-8 h-8 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              )
            }
          ].map((stat, i) => (
            <div key={i} className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm hover:shadow-xl transition-all group">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 bg-brand-soft rounded-2xl group-hover:scale-110 transition-transform">
                  {stat.icon}
                </div>
                <div className="h-2 w-12 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-brand w-2/3"></div>
                </div>
              </div>
              <p className="text-3xl font-black text-slate-900 mb-1">{stat.value}</p>
              <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Silo breakdown section */}
      <section className="space-y-6">
        <div className="flex items-center gap-4 px-2">
           <div className="w-2 h-8 bg-brand rounded-full"></div>
           <h3 className="text-2xl font-black text-slate-800 tracking-tight">Knowledge Cluster Distribution</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {siloStats.map(s => (
            <div key={s.id} className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-md relative overflow-hidden group hover:border-brand-soft transition-all flex flex-col">
              <div className="absolute top-0 right-0 w-24 h-24 bg-slate-50 rounded-bl-[4rem] flex items-center justify-center -mr-4 -mt-4 transition-colors group-hover:bg-brand-soft">
                <div className="w-8 h-8 rounded-lg" style={{ backgroundColor: s.color }}></div>
              </div>
              <div className="pr-16 mb-4">
                <span className="text-[9px] font-black uppercase text-brand bg-brand-soft px-2 py-0.5 rounded border border-brand-soft mb-2 inline-block">{s.category}</span>
                <h4 className="text-xl font-black text-slate-800 leading-tight">{s.name}</h4>
              </div>
              
              <div className="grid grid-cols-2 gap-4 mt-auto">
                <div className="bg-slate-50 p-4 rounded-3xl">
                  <p className="text-[9px] font-black text-slate-400 uppercase">Documents</p>
                  <p className="text-xl font-black text-slate-800">{s.docCount}</p>
                </div>
                <div className="bg-slate-50 p-4 rounded-3xl">
                  <p className="text-[9px] font-black text-slate-400 uppercase">Size</p>
                  <p className="text-xl font-black text-slate-800">{s.sizeKb}<span className="text-xs ml-0.5">KB</span></p>
                </div>
              </div>
            </div>
          ))}
          <div className="bg-slate-50 p-8 rounded-[2.5rem] border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-center">
             <p className="text-slate-400 font-bold mb-2">Uncategorized Data</p>
             <p className="text-4xl font-black text-slate-400">{globalDocs}</p>
             <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mt-1">Global Context Docs</p>
          </div>
        </div>
      </section>

      {/* Main Inventory Table */}
      <section className="bg-white rounded-[3rem] border border-slate-100 shadow-2xl shadow-slate-200/50 overflow-hidden">
        <div className="px-10 py-8 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h3 className="text-2xl font-black text-slate-800 tracking-tight">CIO Knowledge Inventory</h3>
            <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-1">Audit of across all identified silos</p>
          </div>
          <div className="relative group w-full md:w-96">
            <input 
              type="text" 
              placeholder="Search docs, silos, or categories..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white border-2 border-slate-100 rounded-2xl py-3 px-12 focus:border-brand outline-none transition-all font-bold text-slate-700 shadow-sm"
            />
            <svg className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50/80 border-b border-slate-100">
              <tr>
                <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest">Knowledge Context</th>
                <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest">Title & Mapping</th>
                <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest">Source</th>
                <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest">Last Index</th>
                <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest text-right">Payload</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredDocs.map((doc) => {
                const docSilo = silos.find(s => s.id === doc.siloId);
                return (
                  <tr key={doc.id} className="hover:bg-brand-soft transition-colors group">
                    <td className="px-10 py-6">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                           <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: docSilo?.color || '#cbd5e1' }}></div>
                           <span className="font-black text-slate-700 text-xs truncate max-w-[150px]">{docSilo?.name || 'Global'}</span>
                        </div>
                        <span className="text-[9px] font-bold text-slate-400 uppercase ml-4.5">{docSilo?.category || 'Unclassified'}</span>
                      </div>
                    </td>
                    <td className="px-10 py-6">
                      <div className="max-w-xs xl:max-w-md">
                        <p className="font-bold text-slate-900 truncate" title={doc.title}>{doc.title}</p>
                        <div className="flex items-center gap-2 mt-1">
                           <span className="text-[8px] text-slate-400 font-black uppercase tracking-widest bg-slate-100 px-2 py-0.5 rounded">{doc.department}</span>
                           <a href={doc.sourceUrl} target="_blank" rel="noreferrer" className="text-[10px] text-brand font-bold hover:underline">Reference Link</a>
                        </div>
                      </div>
                    </td>
                    <td className="px-10 py-6">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-slate-100 text-slate-400 rounded-lg flex items-center justify-center group-hover:bg-brand group-hover:text-white transition-all shadow-sm">
                          {SOURCE_ICONS[doc.sourceType]}
                        </div>
                        <span className="text-xs font-bold text-slate-600">{doc.sourceType}</span>
                      </div>
                    </td>
                    <td className="px-10 py-6">
                      <p className="text-xs font-bold text-slate-500">{new Date(doc.lastUpdated).toLocaleDateString()}</p>
                    </td>
                    <td className="px-10 py-6 text-right font-black text-slate-700 text-sm">
                      {doc.content.length.toLocaleString()} <span className="text-slate-300 font-normal ml-0.5">ch</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
