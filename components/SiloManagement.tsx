
import React, { useState, useEffect } from 'react';
import { Silo, SourceType, Document, DataPackage } from '../types';
import { dbService } from '../services/localDb';
import { siloManager } from '../services/siloManager';

const COLORS = ['#000000', '#ef4444', '#f43f5e', '#ec4899', '#f97316', '#10b981', '#3b82f6'];
const SOURCES: SourceType[] = ['SharePoint', 'Confluence', 'GitHub', 'Slack', 'InternalWiki', 'PDF'];
const CATEGORIES = ['Technical Documentation', 'Corporate Policy', 'Sales & Marketing', 'Legal & Compliance', 'Human Resources', 'Project Archives'];
const DEPARTMENTS = ['Engineering', 'Product', 'Design', 'Marketing', 'Sales', 'Legal', 'HR', 'Finance', 'Operations', 'Customer Support', 'all'];

export const SiloManagement: React.FC = () => {
  const [silos, setSilos] = useState<Silo[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingSilo, setEditingSilo] = useState<Partial<Silo> | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const loadData = async () => {
    // Initialize global silo if it doesn't exist
    await siloManager.initializeGlobalSilo();
    
    const [siloData, docData] = await Promise.all([
      dbService.getAllSilos(),
      dbService.getAllDocuments()
    ]);
    setSilos(siloData);
    setDocuments(docData);
  };

  useEffect(() => { 
    loadData(); 
  }, [documents]);

  const handleSave = async () => {
    if (!editingSilo?.name || !editingSilo?.category) return;
    
    setIsCreating(true);
    setValidationErrors([]);
    
    try {
      const siloData = {
        ...editingSilo,
        sources: editingSilo.sources || SOURCES,
        departments: editingSilo.departments || ['all'],
        keywords: editingSilo.keywords || [],
        description: editingSilo.description || '',
        color: editingSilo.color || COLORS[Math.floor(Math.random() * COLORS.length)]
      };
      
      const validation = siloManager.validateSiloConfig(siloData);
      if (!validation.isValid) {
        setValidationErrors(validation.errors);
        return;
      }
      
      if (editingSilo.id) {
        // Update existing silo (only non-global silos)
        await siloManager.updateSilo(editingSilo.id, siloData);
      } else {
        // Create new silo
        await siloManager.createSilo(siloData);
      }
      
      await loadData();
      setShowModal(false);
      setEditingSilo(null);
      resetForm();
    } catch (error: any) {
      setValidationErrors([error.message]);
    } finally {
      setIsCreating(false);
    }
  };

  const resetForm = () => {
    setEditingSilo(null);
    setValidationErrors([]);
    setIsCreating(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this silo? This will delete all documents in the silo and cannot be undone.')) {
      return;
    }
    
    try {
      await siloManager.deleteSilo(id);
      await loadData();
    } catch (error: any) {
      alert(`Failed to delete silo: ${error.message}`);
    }
  };

  const toggleSource = (source: SourceType) => {
    const current = editingSilo?.sources || [];
    const next = current.includes(source) 
      ? current.filter(s => s !== source) 
      : [...current, source];
    setEditingSilo(prev => ({ ...prev, sources: next }));
  };

  const addKeyword = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && e.currentTarget.value.trim()) {
      const val = e.currentTarget.value.trim();
      const current = editingSilo?.keywords || [];
      if (!current.includes(val)) {
        setEditingSilo(prev => ({ ...prev, keywords: [...current, val] }));
      }
      e.currentTarget.value = '';
    }
  };

  const removeKeyword = (kw: string) => {
    setEditingSilo(prev => ({ ...prev, keywords: (prev?.keywords || []).filter(k => k !== kw) }));
  };

  const getSiloStats = (siloId: string) => {
    const siloDocs = documents.filter(d => d.siloId === siloId);
    const size = siloDocs.reduce((acc, d) => acc + d.content.length, 0);
    const sourceTypes = [...new Set(siloDocs.map(d => d.sourceType))];
    const departments = [...new Set(siloDocs.map(d => d.department))];
    const lastUpdated = siloDocs.length > 0 ? Math.max(...siloDocs.map(d => new Date(d.lastUpdated).getTime())) : null;

    return {
      count: siloDocs.length,
      dataPackageCount: siloDocs.length,
      size: size > 1024 ? `${(size / 1024).toFixed(1)} KB` : `${size} B`,
      sourceTypes,
      departments,
      lastUpdated: lastUpdated ? new Date(lastUpdated).toLocaleDateString() : null,
      contentStatus: siloDocs.length > 0 ? `${siloDocs.length} Data Packages` : 'No Data Packages'
    };
  };

  return (
    <div className="space-y-12 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h2 className="text-4xl font-black text-slate-900 tracking-tight uppercase">Data Containers</h2>
          <p className="text-slate-500 font-medium text-lg mt-2">Manage data containers that house packages from multiple sources.</p>
        </div>
        <button 
          onClick={() => { setEditingSilo({ color: COLORS[0], sources: [], departments: [], keywords: [], category: CATEGORIES[0] }); setShowModal(true); }}
          className="bg-red-600 text-white px-8 py-5 rounded-[2rem] font-black shadow-2xl hover:bg-red-700 transition-all active:scale-95 flex items-center gap-3"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
          Create Data Container
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {silos.map(silo => {
          const stats = getSiloStats(silo.id);
          return (
            <div key={silo.id} className="bg-white rounded-[3rem] p-8 border border-slate-100 shadow-sm hover:shadow-2xl transition-all duration-500 group relative overflow-hidden flex flex-col h-full">
              <div className="absolute top-0 right-0 w-32 h-32 opacity-10 rounded-bl-full transition-transform group-hover:scale-125" style={{ backgroundColor: silo.color }}></div>
              
              <div className="flex justify-between items-start mb-6 relative">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-white text-2xl font-black shadow-xl" style={{ backgroundColor: silo.color }}>
                  {silo.name.charAt(0)}
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                   <button onClick={() => { 
                     setEditingSilo(silo); 
                     setShowModal(true); 
                   }} className="p-3 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                   </button>
                   <button onClick={() => handleDelete(silo.id)} className="p-3 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7" /></svg>
                   </button>
                </div>
              </div>

              <div className="mb-4">
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-red-500 bg-red-50 px-3 py-1 rounded-full border border-red-100 mb-3 inline-block">
                  {silo.category}
                </span>
                {silo.isGlobal && (
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-500 bg-blue-50 px-3 py-1 rounded-full border border-blue-100 mb-3 inline-block ml-2">
                    Global
                  </span>
                )}
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-purple-500 bg-purple-50 px-3 py-1 rounded-full border border-purple-100 mb-3 inline-block ml-2">
                  � Data Container
                </span>
              </div>
              
              <div className="space-y-4 flex-1">
                <div>
                  <h3 className="text-xl font-black text-slate-900 mb-2">{silo.name}</h3>
                  <p className="text-sm text-slate-600 line-clamp-3">{silo.description || 'No description provided'}</p>
                </div>
                
                {/* Content Statistics */}
                <div className="bg-slate-50 rounded-2xl p-4 space-y-3">
                  <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider">Content Statistics</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white rounded-xl p-3 border border-slate-100">
                      <div className="text-lg font-black text-slate-900">{stats.count}</div>
                      <div className="text-[9px] text-slate-500 font-medium">Documents</div>
                    </div>
                    <div className="bg-white rounded-xl p-3 border border-slate-100">
                      <div className="text-lg font-black text-slate-900">{stats.size}</div>
                      <div className="text-[9px] text-slate-500 font-medium">Total Size</div>
                    </div>
                  </div>
                  
                  {/* Content Status */}
                  <div className={`rounded-xl p-3 border ${
                    stats.contentStatus === 'No Data Packages' ? 'bg-slate-100 border-slate-200' :
                    'bg-green-50 border-green-200'
                  }`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700">Container Status</span>
                      <span className={`text-[9px] font-black px-2 py-1 rounded-full ${
                        stats.contentStatus === 'No Data Packages' ? 'bg-slate-200 text-slate-600' :
                        'bg-green-100 text-green-700'
                      }`}>
                        {stats.contentStatus}
                      </span>
                    </div>
                  </div>

                  {stats.lastUpdated && (
                    <div className="text-[10px] text-slate-500">
                      Last updated: {stats.lastUpdated}
                    </div>
                  )}
                </div>

                {/* Configuration Details */}
                <div className="space-y-3">
                  <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider">Configuration</h4>
                  
                  {/* Sources */}
                  {silo.sources && silo.sources.length > 0 && (
                    <div>
                      <div className="text-[9px] font-medium text-slate-500 mb-2">Data Sources</div>
                      <div className="flex flex-wrap gap-1">
                        {silo.sources.map(src => (
                          <span key={src} className="px-2 py-1 bg-slate-100 text-slate-600 rounded-lg text-[8px] font-black uppercase">
                            {src}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Departments */}
                  {silo.departments && silo.departments.length > 0 && !silo.departments.includes('all') && (
                    <div>
                      <div className="text-[9px] font-medium text-slate-500 mb-2">Departments</div>
                      <div className="flex flex-wrap gap-1">
                        {silo.departments.map(dept => (
                          <span key={dept} className="px-2 py-1 bg-blue-50 text-blue-600 rounded-lg text-[8px] font-medium">
                            {dept}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Keywords */}
                  {silo.keywords && silo.keywords.length > 0 && (
                    <div>
                      <div className="text-[9px] font-medium text-slate-500 mb-2">Keywords</div>
                      <div className="flex flex-wrap gap-1">
                        {silo.keywords.map(kw => (
                          <span key={kw} className="px-2 py-1 bg-red-50 text-red-600 rounded-lg text-[8px] font-bold">
                            #{kw}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Actual Content Sources */}
                  {stats.sourceTypes.length > 0 && (
                    <div>
                      <div className="text-[9px] font-medium text-slate-500 mb-2">Active Content From</div>
                      <div className="flex flex-wrap gap-1">
                        {stats.sourceTypes.map(src => (
                          <span key={src} className="px-2 py-1 bg-green-50 text-green-600 rounded-lg text-[8px] font-medium">
                            {src}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Actual Departments in Content */}
                  {stats.departments.length > 0 && (
                    <div>
                      <div className="text-[9px] font-medium text-slate-500 mb-2">Content Departments</div>
                      <div className="flex flex-wrap gap-1">
                        {stats.departments.map(dept => (
                          <span key={dept} className="px-2 py-1 bg-purple-50 text-purple-600 rounded-lg text-[8px] font-medium">
                            {dept}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
              
              {!silo.isGlobal && (
                <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 mt-4">
                  <button
                    onClick={() => {
                      setEditingSilo(silo);
                      setShowModal(true);
                    }}
                    className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200 transition-colors"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(silo.id)}
                    className="px-4 py-2 bg-red-100 text-red-700 rounded-lg text-sm font-medium hover:bg-red-200 transition-colors"
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>
          );
        })}
        
        {silos.length === 0 && (
          <div className="lg:col-span-3 py-32 bg-slate-50 border-2 border-dashed border-slate-200 rounded-[4rem] text-center flex flex-col items-center justify-center">
            <div className="w-20 h-20 bg-slate-100 rounded-[2.5rem] flex items-center justify-center text-slate-300 mb-6">
              <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" /></svg>
            </div>
            <p className="text-slate-400 font-black text-lg">No data containers defined.</p>
            <p className="text-slate-400 font-medium">Create a container to organize data packages from multiple sources.</p>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center z-[200] p-4">
          <div className="bg-white rounded-[4rem] shadow-2xl p-10 lg:p-14 max-w-2xl w-full max-h-[95vh] overflow-y-auto animate-in zoom-in-95 scrollbar-hide">
             <div className="flex justify-between items-center mb-10">
               <h3 className="text-3xl font-black text-slate-900 tracking-tight">Data Container Configuration</h3>
               <button onClick={() => setShowModal(false)} className="p-3 text-slate-400 hover:bg-slate-50 rounded-full transition-colors">
                 <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
               </button>
             </div>
             
             <div className="space-y-8 pb-4">
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-2">Knowledge Area Name</label>
                  <input 
                    type="text" 
                    value={editingSilo?.name || ''} 
                    onChange={e => setEditingSilo({...editingSilo, name: e.target.value})}
                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-[1.5rem] py-5 px-8 focus:border-red-500 outline-none text-slate-900 font-bold text-xl transition-all"
                    placeholder="e.g. Project Apollo Engineering"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-2">Primary Category</label>
                    <select 
                      value={editingSilo?.category || CATEGORIES[0]} 
                      onChange={e => setEditingSilo({...editingSilo, category: e.target.value})}
                      className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 px-6 focus:border-red-500 outline-none text-slate-700 font-bold appearance-none cursor-pointer"
                    >
                      {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                    </select>
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-2">Accent Color</label>
                    <div className="flex gap-2.5 items-center h-full">
                      {COLORS.map(c => (
                        <button 
                          key={c} 
                          onClick={() => setEditingSilo({...editingSilo, color: c})}
                          className={`w-9 h-9 rounded-xl transition-all ${editingSilo?.color === c ? 'ring-4 ring-slate-100 scale-110 shadow-lg' : 'opacity-40 hover:opacity-100'}`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-2">Strategic Description</label>
                  <textarea 
                    value={editingSilo?.description || ''} 
                    onChange={e => setEditingSilo({...editingSilo, description: e.target.value})}
                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-[1.5rem] py-5 px-8 focus:border-red-500 outline-none text-slate-700 font-medium h-32 resize-none"
                    placeholder="Describe the scope of knowledge contained within this silo..."
                  />
                </div>

                <div className="space-y-4">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-2">Source Affinity</label>
                  <div className="flex flex-wrap gap-3">
                    {SOURCES.map(src => {
                      const isActive = editingSilo?.sources?.includes(src);
                      return (
                        <button 
                          key={src} 
                          onClick={() => toggleSource(src)}
                          className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all border-2 ${
                            isActive 
                            ? 'bg-red-600 border-red-600 text-white shadow-lg' 
                            : 'bg-white border-slate-100 text-slate-400 hover:border-red-200'
                          }`}
                        >
                          {src}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-2">Context Keywords</label>
                  <div className="relative group">
                    <input 
                      type="text" 
                      onKeyDown={addKeyword}
                      className="w-full bg-slate-50 border-2 border-slate-100 rounded-[1.5rem] py-5 px-8 focus:border-red-500 outline-none text-slate-700 font-medium"
                      placeholder="Type a keyword and press Enter..."
                    />
                  </div>
                  <div className="flex flex-wrap gap-2 pt-2">
                    {editingSilo?.keywords?.map(kw => (
                      <span key={kw} className="bg-red-50 text-red-700 px-4 py-1.5 rounded-full text-xs font-black border border-red-100 flex items-center gap-2 group">
                        #{kw}
                        <button onClick={() => removeKeyword(kw)} className="text-red-300 hover:text-red-600">
                          <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" /></svg>
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Validation Errors */}
                {validationErrors.length > 0 && (
                  <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                    <h4 className="text-sm font-semibold text-red-800 mb-2">Please fix the following errors:</h4>
                    <ul className="list-disc list-inside text-sm text-red-700 space-y-1">
                      {validationErrors.map((error, index) => (
                        <li key={index}>{error}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex gap-5 pt-8">
                   <button onClick={() => {resetForm(); setShowModal(false);}} className="flex-1 py-5 bg-slate-100 text-slate-500 rounded-[1.5rem] font-black hover:bg-slate-200 transition-colors">Discard</button>
                   <button 
                     onClick={handleSave} 
                     disabled={isCreating}
                     className="flex-1 py-5 bg-red-600 text-white rounded-[1.5rem] font-black shadow-2xl hover:bg-red-700 transition-all disabled:opacity-50"
                   >
                     {isCreating ? 'Creating...' : (editingSilo.id ? 'Update Silo' : 'Create Silo')}
                   </button>
                </div>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};
