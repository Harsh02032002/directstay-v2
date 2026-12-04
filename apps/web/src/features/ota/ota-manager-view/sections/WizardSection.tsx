import React from 'react';
import { Part2Section } from './Part2Section';
import { Part3Section } from './Part3Section';
import { useOtaManagerView } from '../context';

export const WizardSection: React.FC = () => {
  const {
    activeTab,
  } = useOtaManagerView();
  return (
    <>
{activeTab === 'wizard' && (
<div className="bg-white rounded-xl border border-luxury-brown-200/50 p-6 space-y-6 animate-fade-in">
<Part2Section />
<Part3Section />
</div>
)}
    </>
  );
};
