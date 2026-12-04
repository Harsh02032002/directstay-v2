import React from 'react';
import type { InvoiceModuleProps } from './types';
import { useInvoiceCenter } from './hooks/useInvoiceCenter';
import InvoiceFilters from './components/InvoiceFilters';
import CreateInvoice from './forms/CreateInvoice';
import InvoiceQuickPreview from './components/InvoiceQuickPreview';
import InvoiceTable from './components/InvoiceTable';

export const InvoiceModule: React.FC<InvoiceModuleProps> = (props) => {
  const model = useInvoiceCenter(props);
  const {
    effectiveSubTab,
  } = model;

  return (
    <div className="space-y-5">
      <InvoiceFilters model={model} />

      <CreateInvoice model={model} />

      {/* ===================================================================== */}
      {/* SUB-TABS: ALL, ONLY BOOKING, BOOKING + POS / EXTRA, UNPAID, CORPORATE */}
      {/* ===================================================================== */}
      {['all', 'booking_only', 'combined', 'unpaid', 'corporate'].includes(effectiveSubTab) && (
        <>
      <InvoiceQuickPreview model={model} />

      <InvoiceTable model={model} />
        </>
      )}
    </div>
  );
};
