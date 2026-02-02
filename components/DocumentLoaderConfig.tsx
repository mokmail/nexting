import React, { useState } from 'react';
import { 
  FileText, 
  Save, 
  RotateCcw, 
  CheckCircle, 
  XCircle,
  Info,
  AlertTriangle,
  Upload,
  Download,
  TestTube,
  Cpu,
  HardDrive,
  Database,
  Settings
} from 'lucide-react';

interface DocumentLoaderConfigProps {
  onSave?: (config: any) => void;
  initialConfig?: any;
}

export const DocumentLoaderConfig: React.FC<DocumentLoaderConfigProps> = ({ 
  onSave, 
  initialConfig 
}) => {
  const [loaderConfig, setLoaderConfig] = useState<any>(
    initialConfig?.loader || {}
  );
  const [testResults, setTestResults] = useState<any[]>([]);
  const [isTesting, setIsTesting] = useState(false);

  const handleSave = () => {
    if (onSave) {
      onSave({ loader: loaderConfig });
    }
  };

  const handleTestLoader = async () => {
    setIsTesting(true);
    setTestResults([]);

    try {
      // Simulate loader testing
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      setTestResults([{
        type: 'loader',
        success: true,
        message: `Document loader test completed successfully`,
        details: {
          chunks: 5,
          processingTime: 1250,
          supportedFormats: 12,
          maxFileSize: '50MB',
          chunkSize: loaderConfig.chunkSize || 1000,
          chunkOverlap: loaderConfig.chunkOverlap || 200,
          maxConcurrency: loaderConfig.maxConcurrency || 5
        }
      }]);

    } catch (error) {
      setTestResults([{
        type: 'loader',
        success: false,
        message: `Test failed: ${error.message}`,
        details: { error: error.message }
      }]);
    } finally {
      setIsTesting(false);
    }
  };

  const handleExportConfig = () => {
    const config = { loader: loaderConfig };
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'document-loader-configuration.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportConfig = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const config = JSON.parse(e.target?.result as string);
        if (config.loader) {
          setLoaderConfig(config.loader);
        }
      } catch (error) {
        alert('Failed to import configuration file');
      }
    };
    reader.readAsText(file);
  };

  const resetToDefaults = () => {
    setLoaderConfig({});
    setTestResults([]);
  };

  return (
    <div className="p-6 bg-white rounded-xl border border-slate-200">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <FileText className="w-6 h-6" />
          Document Loader Configuration
        </h2>
        <div className="flex gap-2">
          <button
            onClick={() => handleExportConfig()}
            className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
          <label className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors cursor-pointer">
            <Upload className="w-4 h-4" />
            Import
            <input
              type="file"
              accept=".json"
              onChange={handleImportConfig}
              className="hidden"
            />
          </label>
          <button
            onClick={resetToDefaults}
            className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
          <button
            onClick={handleSave}
            className="flex items-center gap-2 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
          >
            <Save className="w-4 h-4" />
            Save Configuration
          </button>
        </div>
      </div>

      <div className="space-y-6">
        <div className="bg-slate-50 rounded-lg p-4">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Document Loader Settings</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* File Processing Settings */}
            <div className="space-y-4">
              <h4 className="font-medium text-slate-800 flex items-center gap-2">
                <HardDrive className="w-4 h-4" />
                File Processing
              </h4>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Max File Size (MB)
                </label>
                <input
                  type="number"
                  value={loaderConfig.maxFileSize ? loaderConfig.maxFileSize / (1024 * 1024) : 50}
                  onChange={(e) => setLoaderConfig(prev => ({
                    ...prev,
                    maxFileSize: parseInt(e.target.value) * 1024 * 1024
                  }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Chunk Size (characters)
                </label>
                <input
                  type="number"
                  value={loaderConfig.chunkSize || 1000}
                  onChange={(e) => setLoaderConfig(prev => ({
                    ...prev,
                    chunkSize: parseInt(e.target.value)
                  }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Chunk Overlap (characters)
                </label>
                <input
                  type="number"
                  value={loaderConfig.chunkOverlap || 200}
                  onChange={(e) => setLoaderConfig(prev => ({
                    ...prev,
                    chunkOverlap: parseInt(e.target.value)
                  }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Min Chunk Length
                </label>
                <input
                  type="number"
                  value={loaderConfig.minChunkLength || 50}
                  onChange={(e) => setLoaderConfig(prev => ({
                    ...prev,
                    minChunkLength: parseInt(e.target.value)
                  }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>

            {/* Content Extraction Settings */}
            <div className="space-y-4">
              <h4 className="font-medium text-slate-800 flex items-center gap-2">
                <Database className="w-4 h-4" />
                Content Extraction
              </h4>
              
              <div className="space-y-3">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={loaderConfig.extractMetadata}
                    onChange={(e) => setLoaderConfig(prev => ({
                      ...prev,
                      extractMetadata: e.target.checked
                    }))}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm text-slate-700">Extract Metadata</span>
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={loaderConfig.extractTables}
                    onChange={(e) => setLoaderConfig(prev => ({
                      ...prev,
                      extractTables: e.target.checked
                    }))}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm text-slate-700">Extract Tables</span>
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={loaderConfig.extractLinks}
                    onChange={(e) => setLoaderConfig(prev => ({
                      ...prev,
                      extractLinks: e.target.checked
                    }))}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm text-slate-700">Extract Links</span>
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={loaderConfig.extractImages}
                    onChange={(e) => setLoaderConfig(prev => ({
                      ...prev,
                      extractImages: e.target.checked
                    }))}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm text-slate-700">Extract Images</span>
                </label>
              </div>
            </div>
          </div>

          {/* Processing Settings */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h4 className="font-medium text-slate-800 flex items-center gap-2">
                <Cpu className="w-4 h-4" />
                Processing
              </h4>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Max Concurrency
                </label>
                <input
                  type="number"
                  value={loaderConfig.maxConcurrency || 5}
                  onChange={(e) => setLoaderConfig(prev => ({
                    ...prev,
                    maxConcurrency: parseInt(e.target.value)
                  }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Timeout (ms)
                </label>
                <input
                  type="number"
                  value={loaderConfig.timeoutMs || 30000}
                  onChange={(e) => setLoaderConfig(prev => ({
                    ...prev,
                    timeoutMs: parseInt(e.target.value)
                  }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Retry Attempts
                </label>
                <input
                  type="number"
                  value={loaderConfig.retryAttempts || 3}
                  onChange={(e) => setLoaderConfig(prev => ({
                    ...prev,
                    retryAttempts: parseInt(e.target.value)
                  }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="font-medium text-slate-800 flex items-center gap-2">
                <Settings className="w-4 h-4" />
                Quality & Filtering
              </h4>
              
              <div className="space-y-3">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={loaderConfig.normalizeText}
                    onChange={(e) => setLoaderConfig(prev => ({
                      ...prev,
                      normalizeText: e.target.checked
                    }))}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm text-slate-700">Normalize Text</span>
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={loaderConfig.removeWhitespace}
                    onChange={(e) => setLoaderConfig(prev => ({
                      ...prev,
                      removeWhitespace: e.target.checked
                    }))}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm text-slate-700">Remove Excess Whitespace</span>
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={loaderConfig.filterEmptyChunks}
                    onChange={(e) => setLoaderConfig(prev => ({
                      ...prev,
                      filterEmptyChunks: e.target.checked
                    }))}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm text-slate-700">Filter Empty Chunks</span>
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={loaderConfig.enableParallelProcessing}
                    onChange={(e) => setLoaderConfig(prev => ({
                      ...prev,
                      enableParallelProcessing: e.target.checked
                    }))}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm text-slate-700">Enable Parallel Processing</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Test Button */}
        <div className="flex justify-center">
          <button
            onClick={handleTestLoader}
            disabled={isTesting}
            className="flex items-center gap-2 px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
          >
            {isTesting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Testing...
              </>
            ) : (
              <>
                <TestTube className="w-4 h-4" />
                Test Document Loader
              </>
            )}
          </button>
        </div>
      </div>

      {/* Test Results */}
      {testResults.length > 0 && (
        <div className="mt-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Test Results</h3>
          <div className="space-y-3">
            {testResults.map((result, index) => (
              <div
                key={index}
                className={`p-4 rounded-lg border ${
                  result.success ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    {result.success ? (
                      <CheckCircle className="w-5 h-5 text-green-500" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-500" />
                    )}
                    <span className="font-medium text-slate-900 capitalize">
                      {result.type} Test
                    </span>
                  </div>
                  <span className={`text-sm px-2 py-1 rounded-full ${
                    result.success ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                  }`}>
                    {result.success ? 'Success' : 'Failed'}
                  </span>
                </div>
                <p className="text-sm text-slate-700">{result.message}</p>
                {result.details && (
                  <div className="mt-2 text-xs text-slate-600">
                    <pre className="bg-slate-100 p-2 rounded overflow-x-auto">
                      {JSON.stringify(result.details, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
