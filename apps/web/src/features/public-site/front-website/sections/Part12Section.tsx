import React from 'react';
import { Part11Section } from './Part11Section';
import { useFrontWebsite } from '../context';

export const Part12Section: React.FC = () => {
  const {
    showWizard,
    setShowWizard,
    currentStep,
  } = useFrontWebsite();
  return (
    <>
{showWizard && (
<div
          onClick={() => {
            if (currentStep !== 'processing') setShowWizard(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-4"
        >
<Part11Section />
</div>
)}
    </>
  );
};
