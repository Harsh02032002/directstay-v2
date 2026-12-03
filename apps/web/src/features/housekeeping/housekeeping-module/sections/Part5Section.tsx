import React from 'react';
import { Part3Section } from './Part3Section';
import { Part4Section } from './Part4Section';

export const Part5Section: React.FC = () => {
  return (
    <>
<div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 space-y-4">
<Part3Section />
<Part4Section />
</div>
    </>
  );
};
