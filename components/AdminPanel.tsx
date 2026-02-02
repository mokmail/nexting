
import React, { useState } from 'react';
import { MOCK_DEPARTMENTS, MOCK_GROUPS } from '../constants';
import { Department, Group } from '../types';
import { dbService } from '../services/localDb';

export const AdminPanel: React.FC = () => {
  const [view, setView] = useState<'departments' | 'users'>('departments');
  const [departments, setDepartments] = useState<Department[]>(MOCK_DEPARTMENTS);
  const [groups, setGroups] = useState<Group[]>(MOCK_GROUPS);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [isResetting, setIsResetting] = useState(false);

  const handleAdd = () => {
    if (!newItemName.trim()) return;
    if (view === 'departments') {
      const newDept: Department = { id: `dep_${Date.now()}`, name: newItemName, headCount: 0 };
      setDepartments([...departments, newDept]);
    } else {
      const newGroup: Group = { 
        id: `g_${Date.now()}`, 
        name: newItemName, 
        members: 0, 
        permissions: ['Basic Access'],
        allowedSources: []
      };
      setGroups([...groups, newGroup]);
    }
    setNewItemName('');
    setShowAddModal(false);
  };

  const handleFactoryReset = async () => {
    if (!confirm("Are you absolutely sure? This will wipe the entire local search index and transaction history permanently.")) return;
    setIsResetting(true);
    try {
      await dbService.clearAllData();
      alert("System purged successfully. The index is now empty.");
    } catch (e) {
      alert("Reset failed. Check console for details.");
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-20 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">CIO System Orchestrator</h2>
          <p className="text-slate-500 font-medium mt-1">Manage organizational structures, user permissions, and knowledge boundaries.</p>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={handleFactoryReset}
            disabled={isResetting}
            className="text-xs font-black uppercase tracking-widest text-rose-500 hover:text-rose-700 transition-colors border-2 border-rose-100 hover:border-rose-300 px-6 py-2.5 rounded-xl bg-rose-50/30"
          >
            {isResetting ? 'Wiping...' : 'Factory Reset Index'}
          </button>
          <div className="flex items-center gap-2 p-1.5 bg-slate-200/50 rounded-2xl border border-slate-200">
            <button 
              onClick={() => setView('departments')}
              className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all ${view === 'departments' ? 'bg-white text-brand shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              Departments
            </button>
            <button 
              onClick={() => setView('users')}
              className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all ${view === 'users' ? 'bg-white text-brand shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              Users & Groups
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { label: 'Total Managed Users', val: '1,240', change: '+12%', color: 'emerald' },
          { label: 'Active Depts', val: departments.length.toString(), change: 'Stable', color: 'brand' },
          { label: 'Security Groups', val: groups.length.toString(), change: 'New: 2', color: 'rose' },
          { label: 'System Health', val: '99.9%', change: 'Optimal', color: 'brand' }
        ].map((stat, idx) => (
          <div key={idx} className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm transition-all hover:shadow-md hover:-translate-y-1 group">
            <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em] mb-3 group-hover:text-brand transition-colors">{stat.label}</p>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black text-slate-800 tracking-tight">{stat.val}</span>
              <span className={`text-xs font-bold ${stat.color === 'emerald' ? 'text-emerald-600' : 'text-slate-400'}`}>
                {stat.change}
              </span>
            </div>
          </div>
        ))}
      </div>

      <section className="bg-white rounded-[3rem] border border-slate-100 shadow-xl overflow-hidden">
        <div className="px-10 py-8 border-b border-slate-100 flex items-center justify-between bg-slate-50/30">
          <div>
            <h3 className="text-xl font-black text-slate-800">
              {view === 'departments' ? 'Department Catalog' : 'Security Group Matrix'}
            </h3>
            <p className="text-sm text-slate-400 font-medium">Currently managing {view === 'departments' ? departments.length : groups.length} entries</p>
          </div>
          <button 
            onClick={() => setShowAddModal(true)}
            className="bg-brand hover:brightness-110 text-white px-8 py-3.5 rounded-2xl font-black flex items-center gap-3 transition-all shadow-md active:scale-95"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            Add {view === 'departments' ? 'Department' : 'Group'}
          </button>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50/80 border-b border-slate-100">
              <tr>
                <th className="px-10 py-5 text-xs font-black text-slate-400 uppercase tracking-[0.2em]">Identification</th>
                <th className="px-10 py-5 text-xs font-black text-slate-400 uppercase tracking-[0.2em]">{view === 'departments' ? 'Headcount' : 'Permissions'}</th>
                <th className="px-10 py-5 text-xs font-black text-slate-400 uppercase tracking-[0.2em]">Status</th>
                <th className="px-10 py-5 text-xs font-black text-slate-400 uppercase tracking-[0.2em] text-right">Settings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {view === 'departments' ? departments.map((dept) => (
                <tr key={dept.id} className="hover:bg-brand-soft transition-colors group">
                  <td className="px-10 py-6">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-brand-soft text-brand flex items-center justify-center font-black text-xl border border-brand-soft">
                        {dept.name.charAt(0)}
                      </div>
                      <span className="font-black text-slate-800 text-lg">{dept.name}</span>
                    </div>
                  </td>
                  <td className="px-10 py-6">
                    <div className="flex items-center gap-2">
                      <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-brand" style={{ width: `${Math.min(100, (dept.headCount / 200) * 100)}%` }}></div>
                      </div>
                      <span className="text-slate-600 font-bold text-sm">{dept.headCount} active</span>
                    </div>
                  </td>
                  <td className="px-10 py-6">
                    <span className="inline-flex items-center px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest bg-emerald-100 text-emerald-800 border border-emerald-200/50">
                      Sync Active
                    </span>
                  </td>
                  <td className="px-10 py-6 text-right">
                    <button className="text-slate-300 hover:text-brand p-3 rounded-2xl hover:bg-white transition-all shadow-sm border border-transparent hover:border-slate-100">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                      </svg>
                    </button>
                  </td>
                </tr>
              )) : groups.map((group) => (
                <tr key={group.id} className="hover:bg-brand-soft transition-colors group">
                  <td className="px-10 py-6">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-brand-soft text-brand flex items-center justify-center font-black text-xl border border-brand-soft">
                        {group.name.charAt(0)}
                      </div>
                      <span className="font-black text-slate-800 text-lg">{group.name}</span>
                    </div>
                  </td>
                  <td className="px-10 py-6">
                    <div className="flex flex-wrap gap-2 max-w-xs">
                      {group.permissions.map((p, i) => (
                        <span key={i} className="px-3 py-1 bg-white text-brand text-[10px] font-black uppercase rounded-lg border border-brand-soft shadow-sm">
                          {p}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-10 py-6">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-brand opacity-50"></span>
                      <span className="text-slate-600 font-bold text-sm">{group.members} Users</span>
                    </div>
                  </td>
                  <td className="px-10 py-6 text-right">
                    <button className="text-slate-300 hover:text-brand p-3 rounded-2xl hover:bg-white transition-all shadow-sm border border-transparent hover:border-slate-100">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[200] p-4 animate-in fade-in duration-300">
          <div className="bg-white rounded-[3.5rem] shadow-2xl p-12 max-w-lg w-full animate-in zoom-in-95 duration-300 border border-white/20 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-2 bg-brand"></div>
            
            <button 
              onClick={() => setShowAddModal(false)}
              className="absolute top-8 right-8 p-2 text-slate-400 hover:text-slate-600 bg-slate-50 rounded-full transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            <div className="mb-10 text-center">
              <div className={`w-20 h-20 rounded-[2rem] flex items-center justify-center mx-auto mb-6 text-white shadow-md ${view === 'departments' ? 'bg-brand' : 'bg-rose-600'}`}>
                {view === 'departments' ? (
                  <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                ) : (
                  <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                )}
              </div>
              <h3 className="text-3xl font-black text-slate-900 tracking-tight">Add New {view === 'departments' ? 'Department' : 'Group'}</h3>
              <p className="text-slate-500 font-medium mt-2 leading-relaxed">Define a new structural entity for your organization's knowledge base.</p>
            </div>

            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Entry Name</label>
                <input 
                  autoFocus
                  type="text"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder={`e.g. ${view === 'departments' ? 'Finance' : 'Executive Tier'}`}
                  className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-5 px-6 focus:border-brand focus:bg-white outline-none text-slate-800 text-lg font-bold transition-all placeholder:text-slate-300"
                  onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
                />
              </div>
              
              <div className="pt-4 flex gap-4">
                <button 
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-4 bg-slate-100 text-slate-500 rounded-2xl font-black hover:bg-slate-200 transition-all active:scale-95"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleAdd}
                  disabled={!newItemName.trim()}
                  className={`flex-1 py-4 text-white rounded-2xl font-black shadow-md transition-all active:scale-95 disabled:opacity-50 ${view === 'departments' ? 'bg-brand' : 'bg-rose-600'}`}
                >
                  Create Now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
