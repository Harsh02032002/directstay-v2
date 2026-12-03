import React from 'react';
import { Part6Section } from './Part6Section';
import { Part10Section } from './Part10Section';
import { useRoomManagementView } from '../context';

export const Part11Section: React.FC = () => {
  const {
    formMode,
    addCreationMode,
  } = useRoomManagementView();
  return (
    <>
<div
            className={`relative bg-white rounded-3xl border border-[#E5D2A6] shadow-2xl w-full overflow-hidden animate-fade-in max-h-[92vh] flex flex-col transition-all ${
              formMode === 'add' && (addCreationMode === 'range' || addCreationMode === 'bulk')
                ? 'max-w-3xl'
                : 'max-w-lg'
            }`}
          >
<Part6Section />
<Part10Section />
</div>
    </>
  );
};
