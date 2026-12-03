import React from 'react';
import { Part10Section } from './Part10Section';
import { Part13Section } from './Part13Section';

export const Part14Section: React.FC = () => {
  return (
    <>
<div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#1C140E] border border-luxury-gold-500/35 rounded-2xl sm:rounded-3xl shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden relative"
          >
<Part10Section />
<Part13Section />
</div>
    </>
  );
};
