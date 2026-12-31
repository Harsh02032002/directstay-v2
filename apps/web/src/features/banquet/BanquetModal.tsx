import React from 'react';
import { X } from 'lucide-react';

export const PAY_METHODS = ['Cash', 'UPI', 'Card', 'Bank Transfer'];

export const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; wide?: boolean; xwide?: boolean }> = ({ title, onClose, children, wide, xwide }) => (
  <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" role="dialog" aria-label={title}>
    <div className={`bg-white rounded-2xl shadow-xl w-full ${xwide ? 'max-w-4xl' : wide ? 'max-w-2xl' : 'max-w-lg'} max-h-[90vh] overflow-y-auto p-5`}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-extrabold text-slate-900">{title}</h3>
        <button type="button" onClick={onClose} aria-label="Close">
          <X className="w-4 h-4 text-slate-500" />
        </button>
      </div>
      {children}
    </div>
  </div>
);
