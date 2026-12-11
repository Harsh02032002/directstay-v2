import React from 'react';
import { Search, Eye, ShieldCheck, Upload } from 'lucide-react';
import { SAMPLE_AADHAAR_SVG_URL } from '../../../../data/initialData';
import type { ScreenModel } from '../types';
import { readFileAsCompressedDataUrl } from '../../../../shared/lib/imageCompression';

export default function GuestDocuments({ model }: { model: ScreenModel }) {
  const {
    normalizedSubTab, setDocCategory, docCategory, docSearch, setDocSearch, filteredGuestsWithDocs,
    onOpenPreviewDocument, onUpdateGuestDoc,
  } = model;

  return (
    <>
      {normalizedSubTab === 'documents' && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                Guest Document & Identity Archival Center
              </h3>
              <p className="text-xs text-slate-500">
                Search & inspect verified Aadhaar scans, Passport proofs, GRC identity records, and Tax Invoices.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                {(['All', 'Aadhaar', 'Passport', 'PAN', 'Voter'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setDocCategory(cat)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition ${
                      docCategory === cat
                        ? 'bg-[color:var(--ds-primary,#17120F)] text-[color:var(--ds-accent-light,#E0BD6B)]'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="relative min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search Guest, Room, ID..."
                  value={docSearch}
                  onChange={(e) => setDocSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
          </div>

          {filteredGuestsWithDocs.length === 0 ? (
            <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
              <ShieldCheck className="w-10 h-10 text-slate-300 mx-auto" />
              <div className="text-xs font-bold text-slate-700">No guest identity documents found</div>
              <p className="text-[11px] text-slate-400">
                {docSearch ? `No records matching "${docSearch}" in category "${docCategory}".` : 'No verified guest identity cards registered yet.'}
              </p>
              {docSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setDocSearch('');
                    setDocCategory('All');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs cursor-pointer inline-block"
                >
                  Clear Search Filters
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredGuestsWithDocs.map(({ guest, booking, roomDisplay }) => {
                const hasRealScan = Boolean(
                  guest.documentImageUrl && guest.documentImageUrl !== SAMPLE_AADHAAR_SVG_URL
                );
                const previewImg = guest.documentImageUrl || SAMPLE_AADHAAR_SVG_URL;
                return (
                  <div
                    key={`${booking.id}-${guest.id}`}
                    className="p-4 rounded-2xl border border-slate-200 hover:border-amber-400 transition flex flex-col justify-between gap-3 bg-slate-50/60 shadow-2xs hover:shadow-md"
                  >
                    <div className="space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-slate-900 text-sm truncate">
                              {guest.name}
                            </span>
                            <span className="inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px] uppercase">
                              {guest.documentType}
                            </span>
                          </div>
                          <div className="text-slate-500 text-[11px] truncate mt-0.5">
                            Booking #{booking.bookingNo} • Room {roomDisplay}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            hasRealScan
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {hasRealScan ? '✓ Uploaded Scan' : 'Digital ID'}
                        </span>
                      </div>

                      {/* Live Visual Document Image Preview on Card */}
                      <div
                        onClick={() => onOpenPreviewDocument(guest, booking.bookingNo)}
                        className="w-full h-36 rounded-xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center p-2 cursor-pointer group relative"
                        title="Click to inspect & zoom guest ID document"
                      >
                        <img
                          src={previewImg}
                          alt={`${guest.name} ${guest.documentType}`}
                          className="max-w-full max-h-full object-contain rounded group-hover:scale-105 transition-transform duration-200"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <div className="font-mono font-bold text-slate-700 text-[11px] bg-white px-2.5 py-1 rounded-lg border border-slate-200 truncate">
                          ID: {guest.documentNumber || 'Not Entered'}
                        </div>
                        <div className="text-[11px] text-slate-500 shrink-0">
                          +91 {guest.phone || booking.mobile}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/80">
                      {onUpdateGuestDoc && (
                        <label className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-xs">
                          <Upload className="w-3.5 h-3.5 shrink-0" />
                          <span>{hasRealScan ? 'Replace Scan' : 'Upload Scan'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              void readFileAsCompressedDataUrl(file)
                                .then((dataUrl) => {
                                  onUpdateGuestDoc(booking.bookingNo, guest.id, {
                                    documentImageUrl: dataUrl,
                                  });
                                })
                                .catch(() => {});
                            }}
                          />
                        </label>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenPreviewDocument(guest, booking.bookingNo)}
                        className="flex-1 py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-[color:var(--ds-accent-light,#E0BD6B)] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                        title="Open Document Preview & Zoom Inspector"
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" />
                        <span>Inspect / Zoom</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </>
  );
}
