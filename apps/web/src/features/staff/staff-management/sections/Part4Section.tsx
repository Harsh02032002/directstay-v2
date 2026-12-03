import React from 'react';
import { Part2Section } from './Part2Section';
import { Part3Section } from './Part3Section';
import { useStaffManagement } from '../context';

export const Part4Section: React.FC = () => {
  const {
    internalSubTab,
  } = useStaffManagement();
  return (
    <>
{(internalSubTab === 'directory' || internalSubTab === 'staff') && (
<div className="space-y-6">
<Part2Section />
<Part3Section />
</div>
)}
    </>
  );
};
