import React from 'react';
import { Part11Section } from './Part11Section';
import { Part12Section } from './Part12Section';

export const Part13Section: React.FC = () => {
  return (
    <>
<div className="overflow-y-auto flex-1">
<Part11Section />
<Part12Section />
</div>
    </>
  );
};
