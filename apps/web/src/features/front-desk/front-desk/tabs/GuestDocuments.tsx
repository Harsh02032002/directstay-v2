import React from 'react';
import { FileCheck, Search, Eye } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function GuestDocuments({ model }: { model: ScreenModel }) {
  const {
    currentSubTab, docCategoryFilter, setDocCategoryFilter, docSearch, setDocSearch, documentRecords,
    setViewingDocument,
  } = model;

  return (
    <>
      {currentSubTab === 'documents' && (
        <div className="space-y-6">
          <div className="bg-white border border-luxury-brown-100 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-luxury-brown-100 pb-4">
              <div>
                <h3 className="text-lg font-serif font-bold text-luxury-brown-950 flex items-center gap-2">
                  <FileCheck className="w-5 h-5 text-luxury-gold-600" /> Guest Document & Identity Archival Center
                </h3>
                <p className="text-xs text-luxury-brown-500">
                  Search & inspect Aadhaar scans, Passport proofs, GRC digital signatures, & PDF Tax Invoices.
                </p>
              </div>

              <div className="flex items-center gap-3 w-full md:w-auto">
                <select
                  value={docCategoryFilter}
                  onChange={e => setDocCategoryFilter(e.target.value)}
                  className="bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl px-3 py-2 text-xs text-luxury-brown-900"
                >
                  <option value="All">All Documents</option>
                  <option value="GRC">Guest Registration Cards (GRC)</option>
                  <option value="Tax Invoice">Tax Invoices</option>
                </select>

                <div className="relative flex-1 md:w-64">
                  <Search className="w-4 h-4 text-luxury-brown-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={docSearch}
                    onChange={e => setDocSearch(e.target.value)}
                    placeholder="Search Documents..."
                    className="w-full bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl pl-9 pr-3 py-2 text-xs text-luxury-brown-900"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {documentRecords.map(doc => (
                <div key={doc.id} className="bg-luxury-beige-50/60 border border-luxury-brown-200 rounded-xl p-4 space-y-3 hover:border-luxury-gold-500 transition-all">
                  <div className="flex justify-between items-start">
                    <span className="px-2.5 py-0.5 bg-luxury-gold-500/20 text-luxury-brown-900 font-mono text-[10px] font-bold rounded">
                      {doc.type}
                    </span>
                    <span className="text-[10px] text-luxury-brown-400 font-mono">{doc.date}</span>
                  </div>

                  <div>
                    <h4 className="font-serif font-bold text-luxury-brown-950 text-sm">{doc.guestName}</h4>
                    <p className="text-xs text-luxury-brown-500 font-mono">Room {doc.roomNumber} • {doc.mobile}</p>
                  </div>

                  <div className="pt-2 border-t border-luxury-brown-200 flex justify-between items-center text-xs">
                    <span className="text-[10px] font-mono text-luxury-brown-600">{doc.idProofNumber}</span>
                    <button
                      onClick={() => setViewingDocument(doc)}
                      className="px-3 py-1 bg-luxury-brown-900 text-luxury-gold-300 font-bold rounded-lg text-[11px] hover:bg-black transition-colors flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" /> Inspect Document
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
