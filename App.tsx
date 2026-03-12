import React, { useState, useEffect, useMemo } from 'react';
import { Sidebar } from './components/Sidebar';
import { SearchInterface } from './components/SearchInterface';
import { AdminPanel } from './components/AdminPanel';
import { SourcesPanel } from './components/SourcesPanel';
import { ProfilePanel } from './components/ProfilePanel';
import { InsightsPanel } from './components/InsightsPanel';
import { StatisticsPanel } from './components/StatisticsPanel';
import { SiloManagement } from './components/SiloManagement';
import { AIEnginePanel } from './components/AIEnginePanel';
import { IndexingControl } from './components/IndexingControl';
import { AdvancedSearch } from './components/AdvancedSearch';
import { UserProfile, SourceType } from './types';
import { globalConfigService } from './services/globalConfigService';

const INITIAL_USER: UserProfile = {
  id: 'user_01',
  name: 'Mohammed Kmail',
  email: 'kmail@kmail.at',
  role: 'Admin',
  department: 'Engineering',
  preferences: {
    summaryDetail: 'detailed',
    language: 'English',
    favoriteSources: ['SharePoint', 'GitHub', 'InternalWiki'],
    aiProvider: 'openwebui',
    aiModel: 'bev-ai',
    aiEndpoint: 'http://localhost:3005',
    masterColor: '#475569', // Slate-600
    embeddingModel: 'nomic-embed-text:latest'
  }
};

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'search' | 'admin' | 'sources' | 'profile' | 'insights' | 'statistics' | 'silos' | 'ai-settings' | 'indexing' | 'advanced-search'>(() => {
    try {
      const saved = localStorage.getItem('activeTab');
      const allowed = ['search','admin','sources','profile','insights','statistics','silos','ai-settings','indexing','advanced-search'];
      if (saved && allowed.includes(saved)) return saved as any;
    } catch (e) {
      // ignore storage errors
    }
    return 'search';
  });
  const [user, setUser] = useState<UserProfile>(() => {
    try {
      const saved = localStorage.getItem('userPreferences');
      if (saved) {
        let parsed: any;
        try {
          parsed = JSON.parse(saved);
        } catch (e) {
          parsed = null;
        }

        // Some older versions stored the full user object; normalize to preferences object
        if (parsed && parsed.preferences) {
          parsed = parsed.preferences;
        }

        if (parsed) {
          // Migration: map legacy 'ollama' provider to 'openwebui'
          if (parsed.aiProvider === 'ollama') {
            parsed.aiProvider = 'openwebui';
            if (parsed.aiEndpoint && parsed.aiEndpoint.includes('11434')) {
              parsed.aiEndpoint = 'http://localhost:3005';
            }
            // Save migrated prefs (store only the preferences object for consistency)
            try { localStorage.setItem('userPreferences', JSON.stringify(parsed)); } catch (e) {}
          }

          return { ...INITIAL_USER, preferences: { ...INITIAL_USER.preferences, ...parsed } } as UserProfile;
        }
      }
    } catch (e) {
      // ignore parse errors
    }
    return INITIAL_USER;
  });

  // Load shared AI engine config (if present) and merge into user preferences
  useEffect(() => {
    const loadSharedConfig = async () => {
      try {
        const res = await fetch('./ai-engine-config.json', { cache: 'no-store' });
        if (!res.ok) return;
        const cfg = await res.json();
        if (cfg && cfg.globalSettings) {
          setUser(prev => ({ 
            ...prev, 
            preferences: { 
              ...prev.preferences, 
              aiProvider: cfg.globalSettings.defaultAIProvider,
              aiModel: cfg.globalSettings.defaultAIModel,
              embeddingModel: cfg.globalSettings.defaultEmbeddingModel
            } 
          }));
        }
      } catch (e) {
        console.log('Could not load AI engine config from file');
      }
    };
    loadSharedConfig();
  }, []);
  const [enabledSources, setEnabledSources] = useState<SourceType[]>(['SharePoint', 'Confluence', 'GitHub', 'GitLab', 'Slack', 'InternalWiki', 'DokuServer', 'PDF', 'LocalFiles']);
  const [useAISearch, setUseAISearch] = useState(true);

  useEffect(() => {
    const handleTabChange = (e: any) => setActiveTab(e.detail);
    window.addEventListener('tabChange', handleTabChange);
    
    // Initialize global configuration
    globalConfigService.initializeGlobalConfig();
    
    return () => window.removeEventListener('tabChange', handleTabChange);
  }, []);

  // Persist active tab so page refresh restores where the user was
  useEffect(() => {
    try {
      localStorage.setItem('activeTab', activeTab);
    } catch (e) {
      // ignore storage errors
    }
  }, [activeTab]);

  // Persist user preferences whenever they change
  useEffect(() => {
    try {
      localStorage.setItem('userPreferences', JSON.stringify(user.preferences));
    } catch (e) {
      // ignore storage errors
    }
  }, [user.preferences]);

  // Dynamic style injection to support Master Color across all components
  const dynamicStyles = useMemo(() => {
    const color = user.preferences.masterColor;
    return `
      :root {
        --brand-main: ${color};
        --brand-soft: ${color}15;
        --brand-border: ${color}30;
        --brand-glow: ${color}10;
      }
      .bg-brand { background-color: var(--brand-main) !important; }
      .text-brand { color: var(--brand-main) !important; }
      .border-brand { border-color: var(--brand-main) !important; }
      .bg-brand-soft { background-color: var(--brand-soft) !important; }
      .text-brand-soft { color: var(--brand-main) !important; opacity: 0.8; }
      .border-brand-soft { border-color: var(--brand-border) !important; }
      .shadow-brand { box-shadow: 0 10px 15px -3px var(--brand-glow), 0 4px 6px -2px var(--brand-glow) !important; }
    `;
  }, [user.preferences.masterColor]);

  return (
    <div className="flex h-screen bg-[#fcfdfe] overflow-hidden">
      <style>{dynamicStyles}</style>
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} userRole={user.role} />
      
      <main className="flex-1 flex flex-col h-full overflow-hidden relative">
        <header className="sticky top-0 z-40 px-8 py-4 glass border-b border-slate-200/50 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="lg:hidden w-8 h-8 bg-brand rounded-lg flex items-center justify-center text-white font-black">C</div>
            <h1 className="text-lg font-extrabold text-slate-800 tracking-tight">
              {activeTab === 'search' ? 'CIO Knowledge Search' : 
               activeTab === 'ai-settings' ? 'AI Engine Configuration' :
               `${activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}`}
            </h1>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="hidden md:flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
              <label className="text-[10px] font-medium text-slate-600">AI Search</label>
              <button
                onClick={() => setUseAISearch(!useAISearch)}
                className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                  useAISearch ? 'bg-brand' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                    useAISearch ? 'translate-x-4' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
            <button 
              onClick={() => setActiveTab('ai-settings')}
              className="flex items-center gap-2 px-3 py-1.5 bg-brand-soft text-brand rounded-xl text-[10px] font-black uppercase tracking-widest border border-brand-soft hover:brightness-95 transition-all"
            >
              <span className="w-1.5 h-1.5 bg-brand rounded-full"></span>
              {user.preferences.aiProvider}
            </button>
            <button 
              onClick={() => setActiveTab('profile')}
              className="bg-slate-100 rounded-2xl p-1.5 flex items-center gap-2 border border-slate-200/50 hover:bg-slate-200 transition-colors"
            >
              <div className="w-8 h-8 rounded-xl overflow-hidden bg-slate-200">
                <img src={`https://picsum.photos/seed/${user.id}/48/48`} alt="Avatar" className="w-full h-full object-cover" />
              </div>
              <div className="hidden sm:block pr-3">
                <p className="text-[11px] font-black text-slate-900 leading-none">{user.name}</p>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-1 text-left">{user.role}</p>
              </div>
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 md:p-8 lg:p-12 scroll-smooth">
          <div className="max-w-7xl mx-auto h-full">
            {activeTab === 'search' && <SearchInterface enabledSources={enabledSources} user={user} onUserUpdate={setUser} useAISearch={useAISearch} setUseAISearch={setUseAISearch} />}
            {activeTab === 'admin' && user.role === 'Admin' && <AdminPanel />}
            {activeTab === 'sources' && <SourcesPanel enabledSources={enabledSources} setEnabledSources={setEnabledSources} userPrefs={user.preferences} />}
            {activeTab === 'profile' && <ProfilePanel user={user} setUser={setUser} />}
            {activeTab === 'insights' && <InsightsPanel />}
            {activeTab === 'statistics' && <StatisticsPanel />}
            {activeTab === 'silos' && <SiloManagement />}
            {activeTab === 'ai-settings' && <AIEnginePanel user={user} setUser={setUser} />}
            {activeTab === 'indexing' && <IndexingControl />}
            {activeTab === 'advanced-search' && <AdvancedSearch onResultSelect={(result) => console.log('Selected result:', result)} />}
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;
