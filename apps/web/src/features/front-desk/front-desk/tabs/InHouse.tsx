import React from 'react';
import type { ScreenModel } from '../types';
import InHouseGuestList from '../components/InHouseGuestList';
import RecentCheckouts from '../components/RecentCheckouts';

export default function InHouse({ model }: { model: ScreenModel }) {
  const {
    currentSubTab,
  } = model;

  return (
    <>
      {currentSubTab === 'inhouse' && (
        <div className="space-y-6">
        <InHouseGuestList model={model} />

          {/* Checked-Out Guests & Settlement History (Edit Check-Out anytime + 24-hr Undo Check-Out) */}
        <RecentCheckouts model={model} />
        </div>
      )}
    </>
  );
}
