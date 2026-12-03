import React from 'react';
import { Part14Section } from './Part14Section';
import { useFrontWebsitePrototype } from '../context';

export const Part15Section: React.FC = () => {
  const {
    showWizard,
    setShowWizard,
    currentStep,
  } = useFrontWebsitePrototype();
  return (
    <>
{showWizard && (
<div
          onClick={() => {
            if (currentStep !== 'processing') setShowWizard(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-4"
        >
<Part14Section />
</div>
)}
    </>
  );
};
