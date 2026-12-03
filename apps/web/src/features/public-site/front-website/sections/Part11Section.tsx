import React from 'react';
import { Part7Section } from './Part7Section';
import { Part10Section } from './Part10Section';

export const Part11Section: React.FC = () => {
  return (
    <>
<div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#1C140E] border border-luxury-gold-500/35 rounded-2xl sm:rounded-3xl shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden relative"
          >
<Part7Section />
<Part10Section />
</div>
    </>
  );
};
