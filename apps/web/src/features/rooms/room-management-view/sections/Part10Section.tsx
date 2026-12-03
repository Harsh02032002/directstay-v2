import React from 'react';
import { Part7Section } from './Part7Section';
import { Part8Section } from './Part8Section';
import { Part9Section } from './Part9Section';
import { useRoomManagementView } from '../context';

export const Part10Section: React.FC = () => {
  const {
    handleSaveRoom,
  } = useRoomManagementView();
  return (
    <>
<form onSubmit={handleSaveRoom} className="p-6 space-y-4 overflow-y-auto">
<Part7Section />
<Part8Section />
<Part9Section />
</form>
    </>
  );
};
