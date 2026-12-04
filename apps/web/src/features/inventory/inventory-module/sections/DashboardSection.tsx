import React from 'react';
import { MovementsSection } from './MovementsSection';
import { useInventoryModule } from '../context';

export const DashboardSection: React.FC = () => {
  const {
    activeSubTab,
  } = useInventoryModule();
  return (
    <>
{(activeSubTab === 'dashboard' || activeSubTab === 'products' || activeSubTab === 'movements' || activeSubTab === 'reports') && (
<div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
<MovementsSection />
</div>
)}
    </>
  );
};
