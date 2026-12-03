import React from 'react';
import { Part11Section } from './Part11Section';
import { useRoomManagementView } from '../context';

export const Part12Section: React.FC = () => {
  const {
    isFormOpen,
  } = useRoomManagementView();
  return (
    <>
{isFormOpen && (
<div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
<Part11Section />
</div>
)}
    </>
  );
};
