import React from 'react';
import { Part2Section } from './Part2Section';
import { Part5Section } from './Part5Section';
import { useHousekeepingModule } from '../context';

export const Part6Section: React.FC = () => {
  const {
    normalizedSub,
  } = useHousekeepingModule();
  return (
    <>
{normalizedSub === 'dashboard' && (
<div className="space-y-4">
<Part2Section />
<Part5Section />
</div>
)}
    </>
  );
};
