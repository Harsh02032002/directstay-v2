import React from 'react';
import { Part8Section } from './Part8Section';
import { Part9Section } from './Part9Section';

export const Part10Section: React.FC = () => {
  return (
    <>
<div className="overflow-y-auto flex-1">
<Part8Section />
<Part9Section />
</div>
    </>
  );
};
