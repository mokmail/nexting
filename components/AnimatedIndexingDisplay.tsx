import React, { useState, useEffect } from 'react';
import { IndexingJob } from '../types';
import { Download, Settings, Scissors, Brain, HardDrive, CheckCircle, XCircle, Loader2 } from 'lucide-react';

interface AnimatedIndexingDisplayProps {
  job: IndexingJob;
  isVisible: boolean;
}

interface ProcessingStep {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  color: string;
  duration: number;
}

export const AnimatedIndexingDisplay: React.FC<AnimatedIndexingDisplayProps> = ({ job, isVisible }) => {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const [currentInsightIndex, setCurrentInsightIndex] = useState(0);

  const steps: ProcessingStep[] = [
    {
      id: 'fetching',
      name: 'Fetching Documents',
      description: 'Retrieving content from source systems',
      icon: <Download className="w-5 h-5" />,
      color: 'blue',
      duration: 2000
    },
    {
      id: 'processing',
      name: 'Processing Content',
      description: 'Parsing and cleaning document content',
      icon: <Settings className="w-5 h-5" />,
      color: 'yellow',
      duration: 3000
    },
    {
      id: 'chunking',
      name: 'Creating Chunks',
      description: 'Breaking documents into optimal chunks',
      icon: <Scissors className="w-5 h-5" />,
      color: 'purple',
      duration: 2000
    },
    {
      id: 'embedding',
      name: 'Generating Embeddings',
      description: 'Creating vector representations',
      icon: <Brain className="w-5 h-5" />,
      color: 'green',
      duration: 4000
    },
    {
      id: 'storing',
      name: 'Storing to Vector Database',
      description: 'Saving embeddings to selected vector store',
      icon: <HardDrive className="w-5 h-5" />,
      color: 'indigo',
      duration: 2000
    }
  ];

  // Rotate insights every 2 seconds for active step
  useEffect(() => {
    if (!isVisible || !job) {
      setCurrentInsightIndex(0);
      return;
    }

    const interval = setInterval(() => {
      setCurrentInsightIndex(prev => prev + 1);
    }, 2000);

    return () => clearInterval(interval);
  }, [isVisible, job, currentStepIndex]);

  useEffect(() => {
    if (!isVisible || !job) {
      setCurrentStepIndex(0);
      setIsComplete(false);
      return;
    }

    // Map IndexingStep to our step indices
    const stepMapping: Record<string, number> = {
      'Fetching': 0,
      'Processing': 1,
      'Vectorizing': 3,
      'Storing': 4,
      'Idle': -1,
      'Completed': 4,
      'Error': -1
    };

    const targetStepIndex = stepMapping[job.step] ?? 0;
    
    if (job.step === 'Completed') {
      setIsComplete(true);
      setCurrentStepIndex(steps.length - 1);
    } else if (job.step === 'Error') {
      setCurrentStepIndex(Math.min(targetStepIndex, steps.length - 1));
    } else {
      setCurrentStepIndex(targetStepIndex);
    }
  }, [job, isVisible]);

  // Rotate insights every 2 seconds for active step
  useEffect(() => {
    if (!isVisible || !job) {
      setCurrentInsightIndex(0);
      return;
    }

    const interval = setInterval(() => {
      setCurrentInsightIndex(prev => prev + 1);
    }, 2000);

    return () => clearInterval(interval);
  }, [isVisible, job, currentStepIndex]);

  // Computed values - must come after all hooks
  const currentStep = steps[currentStepIndex];

  const getStepStatus = (index: number) => {
    if (index < currentStepIndex) return 'completed';
    if (index === currentStepIndex) return 'active';
    return 'pending';
  };

  const getStepIcon = (step: ProcessingStep, status: string) => {
    if (status === 'completed') return <CheckCircle className="w-5 h-5" />;
    if (status === 'active') return <Loader2 className="w-5 h-5 animate-spin" />;
    return <div className="w-5 h-5 rounded-full border-2 border-gray-300" />;
  };

  const getStepColor = (step: ProcessingStep, status: string) => {
    if (status === 'completed') return 'bg-green-50 border-green-200';
    if (status === 'active') return 'bg-slate-50 border-slate-300 shadow-sm';
    return 'bg-gray-50 border-gray-200';
  };

  const getInsightForStep = (stepId: string, index: number) => {
    const insights = {
      fetching: [
        "🔗 Connecting to data source...",
        "📊 Retrieving document metadata...",
        "📥 Downloading content files...",
        "🔍 Scanning for available documents...",
        "📋 Building file inventory..."
      ],
      processing: [
        "🔧 Parsing document structure...",
        "🧹 Cleaning and formatting content...",
        "🔑 Extracting key information...",
        "📝 Normalizing text content...",
        "🎨 Optimizing document format..."
      ],
      chunking: [
        "📏 Analyzing document length...",
        "✂️ Creating optimal chunk sizes...",
        "🔗 Preserving context overlap...",
        "📐 Calculating chunk boundaries...",
        "🔄 Balancing chunk distribution..."
      ],
      embedding: [
        "🤖 Loading embedding model...",
        "🔄 Converting text to vectors...",
        "📈 Calculating semantic similarities...",
        "🧠 Processing semantic relationships...",
        "⚡ Optimizing vector computations..."
      ],
      storing: [
        "💾 Connecting to vector database...",
        "📝 Writing embeddings to storage...",
        "🔍 Updating vector indices...",
        "🗂️ Organizing data structures...",
        "✅ Finalizing storage process..."
      ]
    };

    const stepInsights = insights[stepId] || [];
    return stepInsights[index % stepInsights.length] || "Processing...";
  };

  // Now we can safely use the functions for computed values
  const currentInsight = getInsightForStep(currentStep?.id || '', currentInsightIndex);

  if (!isVisible || !job) return null;

  // Debug logging
  console.log('🎬 AnimatedIndexingDisplay rendering:', { isVisible, job: job?.step, progress: job?.progress });

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[9999] p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-6">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-slate-100 rounded-full mb-4">
            <div className="text-slate-600">
              {currentStep?.icon || <Loader2 className="w-8 h-8 animate-spin" />}
            </div>
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">
            {currentStep?.name || 'Processing...'}
          </h3>
          <p className="text-gray-600 text-sm">
            {currentStep?.description || 'Processing your documents...'}
          </p>
        </div>

        {/* Progress Bar */}
        <div className="mb-6">
          <div className="flex justify-between text-sm text-gray-600 mb-2">
            <span className="font-medium">{job.step}</span>
            <span className="font-mono font-bold">{job.progress}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
            <div 
              className="bg-slate-800 h-3 rounded-full transition-all duration-500 ease-out relative"
              style={{ width: `${job.progress}%` }}
            >
              <div className="absolute inset-0 bg-white bg-opacity-30 rounded-full animate-pulse"></div>
            </div>
          </div>
        </div>

        {/* Current Insight */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-6">
          <div className="flex items-center">
            <div className="w-2 h-2 bg-slate-600 rounded-full mr-3 animate-pulse"></div>
            <p className="text-slate-800 text-sm font-medium">
              {currentInsight}
            </p>
          </div>
        </div>

        {/* Steps Visualization */}
        <div className="space-y-3 mb-6">
          <h4 className="text-sm font-semibold text-gray-700 mb-3">Processing Steps</h4>
          {steps.map((step, index) => {
            const status = getStepStatus(index);
            const isActive = status === 'active';
            const isCompleted = status === 'completed';
            
            return (
              <div 
                key={step.id} 
                className={`flex items-center p-3 rounded-xl border-2 transition-all duration-300 ${
                  isCompleted 
                    ? 'bg-green-50 border-green-200' 
                    : isActive 
                    ? 'bg-slate-50 border-slate-300 shadow-sm' 
                    : 'bg-gray-50 border-gray-200'
                }`}
              >
                <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold mr-3">
                  {step.icon}
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <div className="font-medium text-sm">
                      {step.name}
                    </div>
                    <div className="flex items-center gap-2">
                      {isActive && (
                        <>
                          <div className="w-4 h-4 border-2 border-slate-400 border-t-transparent rounded-full animate-spin"></div>
                          <span className="text-xs text-slate-600 font-medium">Processing...</span>
                        </>
                      )}
                      {isCompleted && (
                        <>
                          <CheckCircle className="w-4 h-4 text-green-600" />
                          <span className="text-xs text-green-600 font-medium">Complete</span>
                        </>
                      )}
                      {!isActive && !isCompleted && (
                        <span className="text-xs text-gray-500 font-medium">Pending</span>
                      )}
                    </div>
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    {step.description}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Stats Preview */}
        {job.stats && (
          <div className="bg-gray-50 rounded-xl p-4">
            <h4 className="text-sm font-semibold text-gray-700 mb-3">Current Progress</h4>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <div className="text-2xl font-bold text-gray-900">
                  {job.stats.docsAdded || 0}
                </div>
                <div className="text-xs text-gray-600">Documents</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-900">
                  {job.stats.vectorsGenerated || 0}
                </div>
                <div className="text-xs text-gray-600">Vectors</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-900">
                  {Math.round(job.stats.timeTakenMs / 1000)}s
                </div>
                <div className="text-xs text-gray-600">Duration</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
