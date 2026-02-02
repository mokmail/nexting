import { useEffect } from 'react';

export const useAITheme = (isAIEnabled: boolean) => {
  useEffect(() => {
    const root = document.documentElement;
    
    if (isAIEnabled) {
      // Apply AI-themed colors
      root.style.setProperty('--ai-primary', '#6366F1');      // Indigo
      root.style.setProperty('--ai-secondary', '#8B5CF6');    // Purple
      root.style.setProperty('--ai-accent', '#EC4899');      // Pink
      root.style.setProperty('--ai-background', '#0F172A');  // Dark slate
      root.style.setProperty('--ai-surface', '#1E293B');     // Darker slate
      root.style.setProperty('--ai-text', '#F1F5F9');        // Light slate
      root.style.setProperty('--ai-text-secondary', '#94A3B8'); // Muted slate
      root.style.setProperty('--ai-border', '#334155');      // Border slate
      root.style.setProperty('--ai-gradient', 'linear-gradient(135deg, #6366F1 0%, #8B5CF6 50%, #EC4899 100%)');
      
      // Add AI theme class to body
      document.body.classList.add('ai-theme-active');
    } else {
      // Remove AI theme
      document.body.classList.remove('ai-theme-active');
    }
    
    // Add transition styles
    const style = document.createElement('style');
    style.textContent = `
      body.ai-theme-active {
        background: linear-gradient(135deg, #0F172A 0%, #1E293B 100%) !important;
        color: var(--ai-text) !important;
        transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
      }
      
      .ai-theme-active .ai-button {
        background: var(--ai-gradient) !important;
        border: none !important;
        color: white !important;
        box-shadow: 0 4px 20px rgba(99, 102, 241, 0.3) !important;
        transition: all 0.3s ease !important;
      }
      
      .ai-theme-active .ai-button:hover {
        transform: translateY(-2px) !important;
        box-shadow: 0 8px 30px rgba(99, 102, 241, 0.4) !important;
      }
      
      .ai-theme-active .ai-search-container {
        background: white !important;
        border: 2px solid var(--ai-primary) !important;
        box-shadow: 0 0 0 1px rgba(99, 102, 241, 0.1), 0 2px 8px rgba(0, 0, 0, 0.1) !important;
        position: relative !important;
        animation: ai-border-pulse 3s ease-in-out infinite !important;
      }
      
      .ai-theme-active .ai-search-container::before {
        content: '' !important;
        position: absolute !important;
        inset: -3px !important;
        background: var(--ai-gradient) !important;
        border-radius: inherit !important;
        z-index: -1 !important;
        opacity: 0.15 !important;
        animation: ai-glow-pulse 3s ease-in-out infinite !important;
      }
      
      .ai-theme-active .ai-input {
        color: #1e293b !important;
        background: transparent !important;
      }
      
      .ai-theme-active .ai-input::placeholder {
        color: #64748b !important;
      }
      
      .ai-theme-active .ai-icon {
        color: var(--ai-primary) !important;
        animation: ai-sparkle 2s ease-in-out infinite !important;
      }
      
      /* Remove borders from source cards in AI mode */
      body.ai-theme-active .source-card,
      body.ai-theme-active [class*="card"],
      body.ai-theme-active .bg-white.border,
      body.ai-theme-active .bg-slate-50.border,
      body.ai-theme-active .rounded-2xl.border,
      body.ai-theme-active .rounded-xl.border {
        border: none !important;
        box-shadow: 0 4px 20px rgba(99, 102, 241, 0.1) !important;
      }
      
      /* Remove borders from resource cards in SourcesPanel */
      body.ai-theme-active .bg-white.rounded-2xl.border-2,
      body.ai-theme-active .bg-slate-50.rounded-2xl.border-2,
      body.ai-theme-active .rounded-2xl.border-2,
      body.ai-theme-active .rounded-xl.border-2,
      body.ai-theme-active .border-2,
      body.ai-theme-active button[class*="border-2"] {
        border: none !important;
        box-shadow: 0 4px 20px rgba(99, 102, 241, 0.1) !important;
      }
      
      /* Remove borders from panels and cards */
      body.ai-theme-active .panel,
      body.ai-theme-active .bg-surface,
      body.ai-theme-active [class*="border-"] {
        border: none !important;
      }
      
      /* AI Animations */
      @keyframes ai-border-pulse {
        0%, 100% {
          border-color: var(--ai-primary);
          box-shadow: 0 0 0 1px rgba(99, 102, 241, 0.1), 0 2px 8px rgba(0, 0, 0, 0.1);
        }
        20% {
          border-color: var(--ai-secondary);
          box-shadow: 0 0 0 1px rgba(139, 92, 246, 0.2), 0 2px 12px rgba(139, 92, 246, 0.2);
        }
        40% {
          border-color: var(--ai-accent);
          box-shadow: 0 0 0 1px rgba(236, 72, 153, 0.2), 0 2px 16px rgba(236, 72, 153, 0.2);
        }
        60% {
          border-color: var(--ai-secondary);
          box-shadow: 0 0 0 1px rgba(139, 92, 246, 0.2), 0 2px 12px rgba(139, 92, 246, 0.2);
        }
        80% {
          border-color: var(--ai-primary);
          box-shadow: 0 0 0 1px rgba(99, 102, 241, 0.15), 0 2px 10px rgba(99, 102, 241, 0.15);
        }
      }
      
      @keyframes ai-glow-pulse {
        0%, 100% {
          opacity: 0.15;
          transform: scale(1);
        }
        50% {
          opacity: 0.25;
          transform: scale(1.02);
        }
      }
      
      @keyframes ai-sparkle {
        0%, 100% {
          transform: scale(1) rotate(0deg);
          filter: brightness(1);
        }
        25% {
          transform: scale(1.1) rotate(5deg);
          filter: brightness(1.2) drop-shadow(0 0 3px var(--ai-primary));
        }
        50% {
          transform: scale(1.2) rotate(-5deg);
          filter: brightness(1.3) drop-shadow(0 0 6px var(--ai-secondary));
        }
        75% {
          transform: scale(1.1) rotate(3deg);
          filter: brightness(1.2) drop-shadow(0 0 3px var(--ai-accent));
        }
      }
      
      /* Smooth transitions for AI theme */
      body.ai-theme-active *,
      body.ai-theme-active *::before,
      body.ai-theme-active *::after {
        transition: background-color 0.4s cubic-bezier(0.4, 0, 0.2, 1),
                    border-color 0.4s cubic-bezier(0.4, 0, 0.2, 1),
                    color 0.4s cubic-bezier(0.4, 0, 0.2, 1),
                    box-shadow 0.4s cubic-bezier(0.4, 0, 0.2, 1) !important;
      }
    `;
    
    document.head.appendChild(style);
    
    return () => {
      if (style.parentNode) {
        style.parentNode.removeChild(style);
      }
    };
  }, [isAIEnabled]);
};
