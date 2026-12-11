import React from 'react';
import { ChevronRight, X } from 'lucide-react';
import { useFrontWebsitePrototype } from '../context';

export const Part10Section: React.FC = () => {
  const {
    setShowWizard,
    currentStep,
    setCurrentStep,
  } = useFrontWebsitePrototype();
  return (
    <>
<div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-luxury-gold-500 to-transparent z-20" />
{/* Sticky Top Header with Prominent Cross (X) Button */}
<div className="bg-[color:var(--ds-primary-2,#120C08)] px-5 py-3.5 border-b border-luxury-gold-500/15 flex justify-between items-center shrink-0">
              <div>
                <h3 className="font-serif font-bold text-base sm:text-lg text-white">Setup Your New Tenant PMS</h3>
              </div>
              {currentStep !== 'processing' && (
                <button 
                  type="button"
                  onClick={() => setShowWizard(false)}
                  aria-label="Close onboarding modal"
                  title="Close"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-rose-500/20 text-[#FAF6F0] hover:text-rose-300 border border-[color:var(--ds-accent-2,#C5A059)]/30 hover:border-rose-400/50 transition-all cursor-pointer"
                >
                  <X className="w-4 h-4 stroke-[2.5]" />
                </button>
              )}
            </div>
{/* Stepper Wizard Indicator */}
{currentStep !== 'processing' && (
              <div className="bg-black/40 px-3 sm:px-5 py-2.5 border-b border-luxury-gold-500/10 flex items-center justify-between gap-1 text-[10px] sm:text-xs font-mono text-luxury-brown-300 shrink-0">
                <button
                  type="button"
                  onClick={() => setCurrentStep('branding')}
                  className={`cursor-pointer hover:text-white truncate ${currentStep === 'branding' ? 'text-luxury-gold-400 font-bold' : ''}`}
                >
                  1. Hotel Identity
                </button>
                <ChevronRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <button
                  type="button"
                  onClick={() => setCurrentStep('inventory')}
                  className={`cursor-pointer hover:text-white truncate ${currentStep === 'inventory' ? 'text-luxury-gold-400 font-bold' : ''}`}
                >
                  2. Room Tier Setup
                </button>
                <ChevronRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <button
                  type="button"
                  onClick={() => setCurrentStep('payment')}
                  className={`cursor-pointer hover:text-white truncate ${currentStep === 'payment' ? 'text-luxury-gold-400 font-bold' : ''}`}
                >
                  3. Billing Checkout
                </button>
              </div>
            )}
{/* Scrollable Body */}
    </>
  );
};
