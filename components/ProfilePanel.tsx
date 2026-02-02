
import React from 'react';
import { UserProfile } from '../types';

interface ProfilePanelProps {
  user: UserProfile;
  setUser: (user: UserProfile) => void;
}

const THEME_COLORS = [
  { name: 'Default Red', hex: '#ef4444' },
  { name: 'Indigo', hex: '#6366f1' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Rose', hex: '#f43f5e' },
  { name: 'Slate', hex: '#475569' },
  { name: 'Cyan', hex: '#06b6d4' },
  { name: 'Violet', hex: '#8b5cf6' }
];

export const ProfilePanel: React.FC<ProfilePanelProps> = ({ user, setUser }) => {
  const updatePreference = (key: keyof UserProfile['preferences'], value: any) => {
    setUser({
      ...user,
      preferences: {
        ...user.preferences,
        [key]: value
      }
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-12 pb-20 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row items-center gap-8 p-10 bg-white rounded-[3rem] shadow-sm border border-slate-100">
        <div className="relative group">
          <img 
            src={`https://picsum.photos/seed/${user.id}/160/160`} 
            alt="Avatar" 
            className="w-40 h-40 rounded-[2.5rem] border-4 border-slate-50 shadow-md"
          />
          <button className="absolute -bottom-2 -right-2 bg-brand text-white p-3 rounded-2xl shadow-lg hover:scale-110 transition-transform">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
        </div>
        <div className="text-center md:text-left space-y-2">
          <h2 className="text-4xl font-black text-slate-800 tracking-tight">{user.name}</h2>
          <p className="text-slate-500 font-bold text-lg">{user.email}</p>
          <div className="flex flex-wrap justify-center md:justify-start gap-2 pt-4">
             <span className="px-4 py-1.5 bg-brand-soft text-brand rounded-xl text-[10px] font-black uppercase tracking-widest border border-brand-soft">{user.department}</span>
             <span className="px-4 py-1.5 bg-slate-100 text-slate-600 rounded-xl text-[10px] font-black uppercase tracking-widest border border-slate-200">{user.role}</span>
          </div>
        </div>
      </div>

      <section className="bg-white rounded-[3rem] shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-8 lg:p-10 border-b border-slate-100">
          <h3 className="text-xl font-black text-slate-800 tracking-tight">System Appearance</h3>
          <p className="text-sm text-slate-400 font-medium">Select your preferred master color for the CIO interface.</p>
        </div>
        <div className="p-8 lg:p-10 space-y-8">
           <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
             {THEME_COLORS.map(color => (
               <button
                 key={color.hex}
                 onClick={() => updatePreference('masterColor', color.hex)}
                 className={`flex items-center gap-3 p-4 rounded-2xl border-2 transition-all ${
                   user.preferences.masterColor === color.hex 
                   ? 'border-slate-900 bg-slate-50' 
                   : 'border-slate-100 hover:border-slate-200'
                 }`}
               >
                 <div className="w-6 h-6 rounded-full shadow-inner" style={{ backgroundColor: color.hex }}></div>
                 <span className="text-xs font-bold text-slate-700">{color.name}</span>
               </button>
             ))}
           </div>
        </div>
      </section>

      <section className="bg-white rounded-[3rem] shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-8 lg:p-10 border-b border-slate-100">
          <h3 className="text-xl font-black text-slate-800 tracking-tight">Presentation & Synthesis</h3>
          <p className="text-sm text-slate-400 font-medium">Customize how CIO synthesizes results for you.</p>
        </div>
        <div className="p-8 lg:p-10 space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <p className="font-black text-slate-800">Synthesis Detail Level</p>
              <p className="text-sm text-slate-400 font-medium">Control the verbosity of generated intelligence.</p>
            </div>
            <select 
              value={user.preferences.summaryDetail}
              onChange={(e) => updatePreference('summaryDetail', e.target.value)}
              className="bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-6 focus:border-brand outline-none font-bold text-slate-700 transition-all"
            >
              <option value="brief">Brief & Direct</option>
              <option value="detailed">Standard Detailed</option>
              <option value="technical">Technical Breakdown</option>
            </select>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-8 border-t border-slate-50">
            <div>
              <p className="font-black text-slate-800">Regional Language</p>
              <p className="text-sm text-slate-400 font-medium">Synthesize answers into your primary work language.</p>
            </div>
            <select 
              value={user.preferences.language}
              onChange={(e) => updatePreference('language', e.target.value)}
              className="bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-6 focus:border-brand outline-none font-bold text-slate-700 transition-all"
            >
              <option value="English">English (US)</option>
              <option value="German">Deutsch</option>
              <option value="Spanish">Español</option>
              <option value="French">Français</option>
            </select>
          </div>
        </div>
      </section>

      <div className="flex justify-end gap-4">
        <button 
            onClick={() => window.dispatchEvent(new CustomEvent('tabChange', { detail: 'ai-settings' }))}
            className="px-8 py-4 bg-brand text-white rounded-2xl font-black hover:brightness-110 transition-all shadow-md active:scale-95 flex items-center gap-3"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
          Configure AI Engine
        </button>
      </div>
    </div>
  );
};
