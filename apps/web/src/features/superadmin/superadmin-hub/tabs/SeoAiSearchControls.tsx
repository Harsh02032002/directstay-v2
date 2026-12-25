import React, { useState } from 'react';
import type { SaaSSeoSettings, SeoVideoItem } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';

const label = 'font-mono uppercase text-[10px] font-bold text-luxury-brown-700 block mb-1';
const input = 'w-full px-3 py-2 rounded-xl border border-luxury-brown-200 font-mono';
const smallBtn =
  'px-3 py-1.5 rounded-xl border border-luxury-brown-300 bg-white text-[11px] font-bold text-luxury-brown-900 hover:bg-luxury-beige-50 cursor-pointer disabled:opacity-50';

function sessionHeaders(): Record<string, string> {
  const read = (k: string) => sessionStorage.getItem(k) || localStorage.getItem(k) || '';
  return {
    'Content-Type': 'application/json',
    'x-session-token': read('pms_session_token'),
    'x-user-role': read('pms_role') || 'SuperAdmin',
    'x-hotel-id': 'SUPERADMIN',
  };
}

function newIndexNowKey(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * SuperAdmin → Website → SEO: Bing verification, IndexNow, llms.txt, home FAQs (also the FAQ schema),
 * official profile links (sameAs) and product videos (VideoObject).
 */
export const SeoAiSearchControls: React.FC<{
  seoCfg: SaaSSeoSettings;
  updateSeo: (patch: Partial<SaaSSeoSettings>) => void;
  llmsPlaceholder: string;
  defaultFaqs: Array<{ q: string; a: string }>;
  siteUrl: string;
}> = ({ seoCfg, updateSeo, llmsPlaceholder, defaultFaqs, siteUrl }) => {
  const [submitting, setSubmitting] = useState(false);
  const faqs = Array.isArray(seoCfg.faqSchemaItems) ? seoCfg.faqSchemaItems : [];
  const videos: SeoVideoItem[] = Array.isArray(seoCfg.videos) ? seoCfg.videos : [];
  const sameAs = Array.isArray(seoCfg.sameAs) ? seoCfg.sameAs : [];
  const origin = siteUrl.replace(/\/+$/, '');

  const setFaq = (idx: number, patch: Partial<{ q: string; a: string }>) =>
    updateSeo({ faqSchemaItems: faqs.map((f, i) => (i === idx ? { ...f, ...patch } : f)) });
  const setVideo = (idx: number, patch: Partial<SeoVideoItem>) =>
    updateSeo({ videos: videos.map((v, i) => (i === idx ? { ...v, ...patch } : v)) });

  const submitIndexNow = async () => {
    setSubmitting(true);
    try {
      const res = await fetch('/api/superadmin/seo/indexnow', { method: 'POST', headers: sessionHeaders() });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        showToast(data?.error || 'IndexNow submission failed.', 'error');
      } else if (data.submitted) {
        showToast(`Sent ${data.count} page(s) to IndexNow (Bing, Yandex and partners).`, 'success');
      } else {
        showToast(data.reason || 'Nothing was sent.', 'warning');
      }
    } catch {
      showToast('Could not reach the server.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 pt-4 border-t border-luxury-brown-200">
      <h3 className="text-sm font-serif font-bold text-luxury-brown-950">Search engines &amp; AI search (Bing, IndexNow, ChatGPT, Perplexity)</h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className={label}>Bing Webmaster Verification (msvalidate.01)</label>
          <input
            type="text"
            value={seoCfg.bingSiteVerification || ''}
            onChange={(e) => updateSeo({ bingSiteVerification: e.target.value })}
            placeholder="Paste the content value of the msvalidate.01 meta tag"
            className={input}
          />
        </div>
        <div>
          <label className={label}>IndexNow Key</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={seoCfg.indexNowKey || ''}
              onChange={(e) => updateSeo({ indexNowKey: e.target.value.trim() })}
              placeholder="8-128 letters, digits or dashes"
              className={input}
            />
            <button type="button" onClick={() => updateSeo({ indexNowKey: newIndexNowKey() })} className={smallBtn}>
              Generate
            </button>
          </div>
          <p className="text-[11px] text-luxury-brown-600 mt-1">
            After saving, the key is served at {seoCfg.indexNowKey ? `${origin}/${seoCfg.indexNowKey}.txt` : `${origin}/<key>.txt`}. New or
            changed pages are then sent to IndexNow automatically.
          </p>
          <button type="button" onClick={submitIndexNow} disabled={submitting || !seoCfg.indexNowKey} className={`${smallBtn} mt-2`}>
            {submitting ? 'Sending…' : 'Send all pages to IndexNow now (save first)'}
          </button>
        </div>
      </div>

      <div>
        <label className={label}>llms.txt (served at /llms.txt for AI assistants)</label>
        <p className="text-[11px] text-luxury-brown-600 mb-1.5">
          Leave empty to use the built-in summary, which lists products, solution pages, current plans from the Pricing cards and contact
          details. Text typed here replaces it.
        </p>
        <textarea
          rows={6}
          value={seoCfg.llmsTxt || ''}
          placeholder={llmsPlaceholder}
          onChange={(e) => updateSeo({ llmsTxt: e.target.value })}
          className="w-full p-3 rounded-xl border border-luxury-brown-200 font-mono text-[11px] bg-luxury-beige-50/40"
        />
        <a href="/llms.txt" target="_blank" rel="noreferrer" className="text-[11px] font-bold text-luxury-brown-800 underline">
          Open /llms.txt ↗
        </a>
      </div>

      <div className="space-y-2">
        <label className={label}>Home page FAQs (shown on the website and used for the FAQ schema)</label>
        <p className="text-[11px] text-luxury-brown-600">
          {faqs.length === 0
            ? `Using ${defaultFaqs.length} built-in FAQs; prices in them come from the Pricing cards.`
            : 'These FAQs replace the built-in ones. Write direct answers.'}
        </p>
        {faqs.map((f, idx) => (
          <div key={idx} className="p-3 rounded-xl border border-luxury-brown-200 space-y-2 bg-white">
            <input type="text" value={f.q} onChange={(e) => setFaq(idx, { q: e.target.value })} placeholder="Question" className={input} />
            <textarea
              rows={2}
              value={f.a}
              onChange={(e) => setFaq(idx, { a: e.target.value })}
              placeholder="Answer"
              className="w-full p-2 rounded-xl border border-luxury-brown-200 text-xs"
            />
            <button
              type="button"
              onClick={() => updateSeo({ faqSchemaItems: faqs.filter((_, i) => i !== idx) })}
              className="text-[11px] font-bold text-rose-700 underline cursor-pointer"
            >
              Remove
            </button>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => updateSeo({ faqSchemaItems: [...faqs, { q: '', a: '' }] })} className={smallBtn}>
            + Add FAQ
          </button>
          {faqs.length === 0 && (
            <button type="button" onClick={() => updateSeo({ faqSchemaItems: defaultFaqs.map((f) => ({ ...f })) })} className={smallBtn}>
              Copy built-in FAQs to edit
            </button>
          )}
        </div>
      </div>

      <div>
        <label className={label}>Official profiles (one URL per line: Google Business, LinkedIn, Facebook, YouTube…)</label>
        <textarea
          rows={3}
          value={sameAs.join('\n')}
          onChange={(e) => updateSeo({ sameAs: e.target.value.split('\n').map((x) => x.trim()) })}
          placeholder="https://www.linkedin.com/company/..."
          className="w-full p-3 rounded-xl border border-luxury-brown-200 font-mono text-[11px]"
        />
      </div>

      <div className="space-y-2">
        <label className={label}>Product videos (VideoObject on Home and Gallery)</label>
        {videos.map((v, idx) => (
          <div key={idx} className="p-3 rounded-xl border border-luxury-brown-200 grid grid-cols-1 md:grid-cols-2 gap-2 bg-white">
            <input type="text" value={v.title} onChange={(e) => setVideo(idx, { title: e.target.value })} placeholder="Title" className={input} />
            <input type="text" value={v.url} onChange={(e) => setVideo(idx, { url: e.target.value })} placeholder="Video page URL (https://…)" className={input} />
            <input type="text" value={v.embedUrl || ''} onChange={(e) => setVideo(idx, { embedUrl: e.target.value })} placeholder="Embed URL (optional)" className={input} />
            <input type="text" value={v.thumbnailUrl} onChange={(e) => setVideo(idx, { thumbnailUrl: e.target.value })} placeholder="Thumbnail image URL (https://…)" className={input} />
            <input type="date" value={v.uploadDate} onChange={(e) => setVideo(idx, { uploadDate: e.target.value })} className={input} />
            <input type="text" value={v.description || ''} onChange={(e) => setVideo(idx, { description: e.target.value })} placeholder="Short description" className={input} />
            <button
              type="button"
              onClick={() => updateSeo({ videos: videos.filter((_, i) => i !== idx) })}
              className="text-[11px] font-bold text-rose-700 underline cursor-pointer text-left"
            >
              Remove video
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => updateSeo({ videos: [...videos, { title: '', url: '', thumbnailUrl: '', uploadDate: '' }] })}
          className={smallBtn}
        >
          + Add video
        </button>
      </div>
    </div>
  );
};
