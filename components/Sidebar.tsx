
import React from 'react';

interface SidebarProps {
  activeTab: 'search' | 'admin' | 'sources' | 'profile' | 'insights' | 'statistics' | 'silos' | 'ai-settings' | 'indexing' | 'advanced-search';
  setActiveTab: (tab: 'search' | 'admin' | 'sources' | 'profile' | 'insights' | 'statistics' | 'silos' | 'ai-settings' | 'indexing' | 'advanced-search') => void;
  userRole: string;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab, userRole }) => {
  const navItems = [
    { id: 'search', label: 'Search', icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
    )},
    { id: 'silos', label: 'Silos', icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
    )},
    { id: 'ai-settings', label: 'AI Engine', icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
    )},
    { id: 'insights', label: 'Insights', icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
    )},
    { id: 'statistics', label: 'Stats', icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
    )},
    { id: 'sources', label: 'Sources', icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg>
    )},
    { id: 'indexing', label: 'Indexing', icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 4V2a1 1 0 011-1h8a1 1 0 011 1v2m-9 4V5a1 1 0 011-1h6a1 1 0 011 1v1M5 9h14l1 12H4L5 9z" /></svg>
    )},
    { id: 'advanced-search', label: 'Adv Search', icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>
    )},
  ];

  if (userRole === 'Admin') {
    navItems.push({ id: 'admin', label: 'Admin', icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4v2m0-6V4" /></svg>
    )});
  }

  navItems.push({ id: 'profile', label: 'Profile', icon: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
  )});

  return (
    <aside className="w-24 lg:w-72 bg-white h-full flex flex-col border-r border-slate-100 shrink-0 z-50">
      <div className="p-8 flex items-center gap-4 justify-center lg:justify-start">
        <div className="w-12 h-12 bg-brand rounded-2xl flex items-center justify-center shadow-sm text-white font-black text-xl">
          CIO
        </div>
        <div className="hidden lg:block">
          <h2 className="text-slate-900 text-xl font-black tracking-tight uppercase">CIO</h2>
          <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest leading-none">Intelligence</p>
        </div>
      </div>

      <nav className="flex-1 mt-6 px-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button 
              key={item.id} 
              onClick={() => setActiveTab(item.id as any)} 
              className={`w-full flex items-center gap-4 px-4 lg:px-6 py-4 rounded-2xl transition-all duration-300 group relative ${
                isActive 
                ? 'bg-brand-soft text-brand font-bold' 
                : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'
              }`}
            >
              <div className={`${isActive ? 'text-brand' : 'text-slate-300 group-hover:text-slate-500'} transition-colors`}>
                {item.icon}
              </div>
              <span className={`hidden lg:block text-sm transition-all ${isActive ? 'translate-x-1' : ''}`}>{item.label}</span>
              {isActive && <div className="absolute right-2 w-1.5 h-6 bg-brand rounded-full hidden lg:block"></div>}
            </button>
          );
        })}
      </nav>

      <div className="p-6">
        <div className="bg-slate-900 rounded-[2rem] p-5 border border-slate-800 hidden lg:block overflow-hidden relative group">
          <div className="absolute inset-0 bg-brand/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>
          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-3">
              <span className="w-2 h-2 rounded-full bg-brand"></span>
              <span className="text-white text-[10px] font-black uppercase tracking-widest">Active Core</span>
            </div>
            <p className="text-slate-400 text-[10px] font-medium leading-relaxed text-left">
              CIO indexing active across all connected Knowledge Silos.
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
};
