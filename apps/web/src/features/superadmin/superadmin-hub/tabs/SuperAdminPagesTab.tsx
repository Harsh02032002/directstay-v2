import React from 'react';
import RichTextEditor from '../../../../shared/ui/RichTextEditor';
import { Plus, Trash2, ExternalLink, X, Save, Edit, Eye, Search, Link, FileText, Image as ImageIcon } from 'lucide-react';
import { DIRECTSTAY_DOMAIN } from '../../../public-site/seoManager';
import { useSuperAdminHub } from '../context';

export const SuperAdminPagesTab: React.FC<any> = () => {
  const {
    activeSubTab,
    customPagesList,
    pageSearch,
    setPageSearch,
    showPageModal,
    setShowPageModal,
    editingPageId,
    pageTitle,
    setPageTitle,
    pageSlug,
    setPageSlug,
    pageContent,
    setPageContent,
    pageImageUrl,
    setPageImageUrl,
    pageFeaturedImageAlt,
    setPageFeaturedImageAlt,
    pageLinkUrl,
    setPageLinkUrl,
    pageLinkText,
    setPageLinkText,
    pagePublished,
    setPagePublished,
    pageStatus,
    setPageStatus,
    pageScheduledAt,
    setPageScheduledAt,
    pageCategory,
    setPageCategory,
    pageTagsText,
    setPageTagsText,
    pageShowInHeader,
    setPageShowInHeader,
    pageShowInFooter,
    setPageShowInFooter,
    pageSeo,
    setPageSeo,
    viewingPage,
    setViewingPage,
    pageToast,
    setPageToast,
    handleOpenAddPage,
    handleOpenEditPage,
    handleSavePage,
    handleDeletePage,
    handleTogglePublishPage,
    handlePageImageFileUpload,
  } = useSuperAdminHub();
  return (
    <>
      {activeSubTab === 'pages' && (() => {
        const filteredPages = customPagesList.filter(p => {
          const query = pageSearch.toLowerCase();
          return p.title.toLowerCase().includes(query) ||
            p.slug.toLowerCase().includes(query) ||
            p.content.toLowerCase().includes(query);
        });

        return (
          <div className="space-y-6 animate-fade-in pt-2">
            {/* Page Toast Notification */}
            {pageToast && (
              <div className="bg-emerald-900 text-emerald-100 px-4 py-3 rounded-xl shadow-lg border border-emerald-500/30 flex items-center justify-between text-xs font-semibold animate-fade-in my-2">
                <span>{pageToast}</span>
                <button onClick={() => setPageToast(null)} className="text-emerald-300 hover:text-white cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Header Card */}
            <div className="bg-gradient-to-br from-luxury-brown-900 via-luxury-brown-950 to-black text-white p-6 rounded-2xl border border-luxury-gold-500/20 shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-luxury-gold-500/20 text-luxury-gold-300 border border-luxury-gold-500/20 text-[10px] font-mono uppercase font-bold tracking-wider">
                  <FileText className="w-3.5 h-3.5 text-luxury-gold-400" /> Super Admin Page Builder & Link Manager
                </div>
                <h2 className="text-2xl font-serif font-bold text-white">Custom Web Pages & Banners</h2>
                <p className="text-xs text-luxury-brown-200 max-w-2xl">
                  Easily create custom pages with custom titles, links, text content, and banner images. Added pages can be viewed directly or shared with your hotel partners and website visitors.
                </p>
              </div>

              <button
                onClick={handleOpenAddPage}
                className="inline-flex items-center gap-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold px-4 py-2.5 rounded-xl shadow-md transition-all text-xs cursor-pointer whitespace-nowrap hover:scale-102 shrink-0"
              >
                <Plus className="w-4 h-4" /> Add New Page
              </button>
            </div>

            {/* Search Bar */}
            <div className="bg-white p-4 rounded-2xl border border-luxury-brown-100 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-luxury-brown-400" />
                <input
                  type="text"
                  placeholder="Search pages by title, link or keyword..."
                  value={pageSearch}
                  onChange={(e) => setPageSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl text-xs font-sans focus:outline-none focus:border-luxury-gold-500"
                />
              </div>

              <div className="flex items-center gap-2 text-xs font-mono text-luxury-brown-600">
                <span className="px-2.5 py-1 bg-luxury-beige-100 rounded-lg border border-luxury-brown-200 font-bold">
                  Total Pages: {customPagesList.length}
                </span>
                <span className="px-2.5 py-1 bg-emerald-50 text-emerald-800 rounded-lg border border-emerald-200 font-bold">
                  Published: {customPagesList.filter(p => p.published).length}
                </span>
              </div>
            </div>

            {/* Pages Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredPages.length === 0 ? (
                <div className="col-span-full bg-white p-12 text-center rounded-2xl border border-luxury-brown-100 space-y-3">
                  <FileText className="w-10 h-10 text-luxury-brown-300 mx-auto" />
                  <p className="text-sm font-serif text-luxury-brown-700 font-bold">No custom pages found.</p>
                  <p className="text-xs text-luxury-brown-400">Click "Add New Page" to publish custom text, image, and link pages.</p>
                  <button
                    onClick={handleOpenAddPage}
                    className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-luxury-brown-900 text-luxury-gold-300 rounded-xl text-xs font-bold hover:bg-black cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Add First Custom Page
                  </button>
                </div>
              ) : (
                filteredPages.map(page => (
                  <div key={page.id} className="bg-white rounded-2xl border border-luxury-brown-100 shadow-sm overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow group">
                    <div>
                      {/* Image Preview / Header */}
                      <div className="relative h-40 bg-luxury-brown-900 overflow-hidden">
                        {page.imageUrl ? (
                          <img
                            src={page.imageUrl}
                            alt={page.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-luxury-brown-900 to-luxury-brown-950 text-luxury-gold-400 p-4 text-center">
                            <FileText className="w-10 h-10 opacity-40 mb-1" />
                            <span className="text-[10px] font-mono uppercase tracking-wider text-luxury-gold-300/80">Page Document</span>
                          </div>
                        )}
                        <div className="absolute top-3 right-3">
                          <button
                            onClick={() => handleTogglePublishPage(page.id)}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold tracking-wider uppercase border shadow-sm cursor-pointer transition-all ${
                              page.published 
                                ? 'bg-emerald-500 text-white border-emerald-400' 
                                : 'bg-amber-500 text-white border-amber-400'
                            }`}
                            title="Click to toggle Draft / Published status"
                          >
                            {page.published ? 'Published' : 'Draft'}
                          </button>
                        </div>
                      </div>

                      {/* Content Info */}
                      <div className="p-5 space-y-3">
                        <div className="space-y-1">
                          <h3 className="font-serif font-bold text-base text-luxury-brown-950 line-clamp-1">{page.title}</h3>
                          <div className="flex items-center gap-1.5 text-[11px] font-mono text-luxury-gold-700 bg-luxury-beige-100/70 px-2.5 py-1 rounded-lg border border-luxury-gold-300/40 w-fit">
                            <Link className="w-3 h-3 text-luxury-gold-600" />
                            <span className="truncate max-w-[200px]">/page/{page.slug}</span>
                          </div>
                          {page.published ? (
                            <a
                              href={`/page/${page.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-testid="open-live-page"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline"
                            >
                              Open live page ↗
                            </a>
                          ) : (
                            <span className="text-[11px] text-slate-400">Draft: publish it to open on the website</span>
                          )}
                        </div>

                        <p className="text-xs text-luxury-brown-600 line-clamp-3 leading-relaxed">
                          {page.content || 'No text content provided.'}
                        </p>

                        {page.linkUrl && (
                          <a
                            href={page.linkUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-luxury-gold-800 hover:text-luxury-brown-950 underline decoration-luxury-gold-400 underline-offset-2"
                          >
                            <span>{page.linkText || 'External Link'}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Bottom Action Footer */}
                    <div className="p-4 bg-luxury-beige-50/60 border-t border-luxury-brown-100 flex items-center justify-between gap-2">
                      <button
                        onClick={() => setViewingPage(page)}
                        className="px-3 py-1.5 bg-white border border-luxury-brown-200 hover:bg-luxury-beige-100 text-luxury-brown-900 font-bold rounded-xl text-xs flex items-center gap-1 cursor-pointer transition-all"
                      >
                        <Eye className="w-3.5 h-3.5 text-luxury-gold-600" /> Preview
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleOpenEditPage(page)}
                          className="p-1.5 bg-white border border-luxury-brown-200 hover:bg-luxury-beige-100 text-luxury-brown-800 rounded-lg text-xs cursor-pointer transition-all"
                          title="Edit Page"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeletePage(page.id, page.title)}
                          className="p-1.5 bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 rounded-lg text-xs cursor-pointer transition-all"
                          title="Delete Page"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* ADD / EDIT CUSTOM PAGE MODAL */}
            {showPageModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
                <div className="bg-white rounded-3xl border border-luxury-brown-100 shadow-2xl w-full max-w-2xl overflow-hidden animate-fade-in my-8 max-h-[90vh] flex flex-col">
                  {/* Modal Header */}
                  <div className="bg-gradient-to-r from-luxury-brown-900 to-luxury-brown-950 text-white p-6 flex justify-between items-center border-b border-luxury-gold-500/10 shrink-0">
                    <div className="flex items-center gap-2.5">
                      <FileText className="w-5 h-5 text-luxury-gold-400" />
                      <h3 className="font-serif font-bold text-lg">
                        {editingPageId ? 'Edit Custom Page' : 'Add New Custom Page'}
                      </h3>
                    </div>
                    <button
                      onClick={() => setShowPageModal(false)}
                      className="p-1.5 hover:bg-luxury-brown-800 rounded-lg text-luxury-brown-300 cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Form Body */}
                  <form onSubmit={handleSavePage} className="p-6 space-y-4 overflow-y-auto">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="font-mono text-xs uppercase font-bold text-luxury-brown-800 block">Page Title *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Special Offer or Terms of Service"
                          value={pageTitle}
                          onChange={(e) => setPageTitle(e.target.value)}
                          className="w-full px-3.5 py-2.5 border border-luxury-brown-200 rounded-xl text-xs font-sans bg-white focus:outline-none focus:border-luxury-gold-500"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="font-mono text-xs uppercase font-bold text-luxury-brown-800 block">Link Slug / URL Name</label>
                        <input
                          type="text"
                          placeholder="e.g. special-offer or pricing"
                          value={pageSlug}
                          onChange={(e) => setPageSlug(e.target.value)}
                          className="w-full px-3.5 py-2.5 border border-luxury-brown-200 rounded-xl text-xs font-mono bg-white focus:outline-none focus:border-luxury-gold-500"
                        />
                        <p className="text-[10px] text-luxury-brown-400">Unique URL link e.g. /page/{pageSlug || 'your-title'}</p>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="font-mono text-xs uppercase font-bold text-luxury-brown-800 block">Rich-Text Page Content *</label>
                      <RichTextEditor
                        value={pageContent}
                        onChange={setPageContent}
                        placeholder="Write formatted page content with headings, lists, links, and inline images..."
                        minHeight="180px"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="font-mono text-[11px] uppercase font-bold text-luxury-brown-800 block mb-1">Category</label>
                        <input
                          type="text"
                          value={pageCategory}
                          onChange={(e) => setPageCategory(e.target.value)}
                          placeholder="e.g. Solutions, Legal, Offers"
                          className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl text-xs"
                        />
                      </div>
                      <div>
                        <label className="font-mono text-[11px] uppercase font-bold text-luxury-brown-800 block mb-1">Tags (comma separated)</label>
                        <input
                          type="text"
                          value={pageTagsText}
                          onChange={(e) => setPageTagsText(e.target.value)}
                          placeholder="hotel pms, channel manager, gst"
                          className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl text-xs"
                        />
                      </div>
                      <div>
                        <label className="font-mono text-[11px] uppercase font-bold text-luxury-brown-800 block mb-1">Featured Image Alt Text</label>
                        <input
                          type="text"
                          value={pageFeaturedImageAlt}
                          onChange={(e) => setPageFeaturedImageAlt(e.target.value)}
                          placeholder="SEO descriptive alt text"
                          className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl text-xs"
                        />
                      </div>
                    </div>

                    {/* Publish Status (Draft / Scheduled / Published) & Nav Placement */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-luxury-beige-50/70 rounded-2xl border border-luxury-brown-100 text-xs">
                      <div>
                        <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-700 block mb-1">Status</label>
                        <select
                          value={pageStatus}
                          onChange={(e) => {
                            const v = e.target.value as 'draft' | 'scheduled' | 'published';
                            setPageStatus(v);
                            setPagePublished(v === 'published');
                          }}
                          className="w-full px-2.5 py-2 border border-luxury-brown-200 rounded-xl bg-white font-semibold"
                        >
                          <option value="published">Published (Live)</option>
                          <option value="draft">Draft (Hidden)</option>
                          <option value="scheduled">Scheduled</option>
                        </select>
                      </div>
                      {pageStatus === 'scheduled' && (
                        <div>
                          <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-700 block mb-1">Schedule Publish Date</label>
                          <input
                            type="datetime-local"
                            value={pageScheduledAt}
                            onChange={(e) => setPageScheduledAt(e.target.value)}
                            className="w-full px-2.5 py-2 border border-luxury-brown-200 rounded-xl bg-white font-mono text-[11px]"
                          />
                        </div>
                      )}
                      <div className="flex flex-col justify-center gap-1.5">
                        <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                          <input type="checkbox" checked={pageShowInHeader} onChange={(e) => setPageShowInHeader(e.target.checked)} />
                          Show in Website Header Nav
                        </label>
                        <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                          <input type="checkbox" checked={pageShowInFooter} onChange={(e) => setPageShowInFooter(e.target.checked)} />
                          Show in Website Footer
                        </label>
                      </div>
                    </div>

                    {/* Complete Per-Page SEO Settings + Google SERP Preview */}
                    <div className="p-4 rounded-2xl border border-luxury-gold-500/30 bg-luxury-beige-50/40 space-y-3">
                      <span className="text-[11px] font-mono uppercase font-bold text-luxury-gold-700 block">
                        Complete SEO &amp; Open Graph Settings (Per Page)
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-700 block mb-1">SEO Title ({(pageSeo.seoTitle || pageTitle).length}/60)</label>
                          <input
                            type="text"
                            value={pageSeo.seoTitle || ''}
                            onChange={(e) => setPageSeo({ ...pageSeo, seoTitle: e.target.value })}
                            placeholder={pageTitle || 'Custom SEO Title'}
                            className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl bg-white"
                          />
                        </div>
                        <div>
                          <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-700 block mb-1">Focus Keyword</label>
                          <input
                            type="text"
                            value={pageSeo.focusKeyword || ''}
                            onChange={(e) => setPageSeo({ ...pageSeo, focusKeyword: e.target.value })}
                            placeholder="e.g. hotel management software india"
                            className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl bg-white"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-700 block mb-1">Meta Description ({(pageSeo.metaDescription || '').length}/160)</label>
                          <textarea
                            rows={2}
                            value={pageSeo.metaDescription || ''}
                            onChange={(e) => setPageSeo({ ...pageSeo, metaDescription: e.target.value })}
                            placeholder="Compelling 130–160 character search snippet..."
                            className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl bg-white"
                          />
                        </div>
                        <div>
                          <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-700 block mb-1">Canonical URL</label>
                          <input
                            type="text"
                            value={pageSeo.canonicalUrl || ''}
                            onChange={(e) => setPageSeo({ ...pageSeo, canonicalUrl: e.target.value })}
                            placeholder={`${DIRECTSTAY_DOMAIN}/page/${pageSlug || 'custom-slug'}`}
                            className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl bg-white font-mono text-[11px]"
                          />
                        </div>
                        <div>
                          <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-700 block mb-1">OG Social Image URL</label>
                          <input
                            type="text"
                            value={pageSeo.ogImage || ''}
                            onChange={(e) => setPageSeo({ ...pageSeo, ogImage: e.target.value })}
                            placeholder="https://... (defaults to Featured Image)"
                            className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl bg-white font-mono text-[11px]"
                          />
                        </div>
                        <div>
                          <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-700 block mb-1">Robots Indexing</label>
                          <select
                            value={pageSeo.robotsIndex || 'index'}
                            onChange={(e) => setPageSeo({ ...pageSeo, robotsIndex: e.target.value as 'index' | 'noindex' })}
                            className="w-full px-2.5 py-2 border border-luxury-brown-200 rounded-xl bg-white"
                          >
                            <option value="index">Index (Include in Search &amp; Sitemap)</option>
                            <option value="noindex">Noindex (Hide from Search Engines)</option>
                          </select>
                        </div>
                        <div>
                          <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-700 block mb-1">Robots Link Follow</label>
                          <select
                            value={pageSeo.robotsFollow || 'follow'}
                            onChange={(e) => setPageSeo({ ...pageSeo, robotsFollow: e.target.value as 'follow' | 'nofollow' })}
                            className="w-full px-2.5 py-2 border border-luxury-brown-200 rounded-xl bg-white"
                          >
                            <option value="follow">Follow Links</option>
                            <option value="nofollow">Nofollow Links</option>
                          </select>
                        </div>
                      </div>
                      {/* Live Google SERP Preview */}
                      <div className="bg-white rounded-xl border border-luxury-brown-100 p-3 space-y-0.5">
                        <span className="text-[9px] font-mono uppercase text-luxury-brown-400 font-bold block">Google Search SERP Preview</span>
                        <p className="text-[11px] text-emerald-700 font-mono truncate">
                          {pageSeo.canonicalUrl || `${DIRECTSTAY_DOMAIN}/page/${pageSlug || 'page-slug'}`}
                        </p>
                        <p className="text-sm font-semibold text-blue-800 truncate">
                          {pageSeo.seoTitle || pageTitle || 'Your Page Title | DirectStay PMS'}
                        </p>
                        <p className="text-[11px] text-stone-600 line-clamp-2">
                          {pageSeo.metaDescription || pageContent.replace(/<[^>]+>/g, ' ').slice(0, 155) || 'Enter a meta description to preview how this page appears in Google search results.'}
                        </p>
                      </div>
                    </div>

                    {/* Image URL & Upload */}
                    <div className="space-y-2 border-t border-luxury-brown-100 pt-3">
                      <label className="font-mono text-xs uppercase font-bold text-luxury-brown-800 flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-luxury-gold-600" /> Featured Image (Banner)
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                        <div className="sm:col-span-2">
                          <input
                            type="text"
                            placeholder="https://images.unsplash.com/... or paste image URL"
                            value={pageImageUrl}
                            onChange={(e) => setPageImageUrl(e.target.value)}
                            className="w-full px-3.5 py-2.5 border border-luxury-brown-200 rounded-xl text-xs font-sans bg-white focus:outline-none focus:border-luxury-gold-500"
                          />
                        </div>
                        <div>
                          <label className="w-full px-3 py-2.5 bg-luxury-beige-100 hover:bg-luxury-beige-200 text-luxury-brown-950 font-bold rounded-xl text-xs cursor-pointer flex items-center justify-center gap-1 border border-luxury-brown-300">
                            <span>Upload Image File</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                if (e.target.files && e.target.files[0]) {
                                  handlePageImageFileUpload(e.target.files[0]);
                                }
                              }}
                            />
                          </label>
                        </div>
                      </div>

                      {pageImageUrl && (
                        <div className="relative w-full h-32 rounded-xl overflow-hidden border border-luxury-brown-200 bg-black">
                          <img src={pageImageUrl} alt="Preview" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setPageImageUrl('')}
                            className="absolute top-2 right-2 bg-black/70 text-white p-1 rounded-full hover:bg-rose-600 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Button Link */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-luxury-brown-100 pt-3">
                      <div className="space-y-1">
                        <label className="font-mono text-xs uppercase font-bold text-luxury-brown-800 block">Button Link Target URL (Optional)</label>
                        <input
                          type="text"
                          placeholder="e.g. https://directstay.in/book"
                          value={pageLinkUrl}
                          onChange={(e) => setPageLinkUrl(e.target.value)}
                          className="w-full px-3.5 py-2.5 border border-luxury-brown-200 rounded-xl text-xs font-mono bg-white focus:outline-none focus:border-luxury-gold-500"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="font-mono text-xs uppercase font-bold text-luxury-brown-800 block">Link Button Text</label>
                        <input
                          type="text"
                          placeholder="e.g. Claim Offer or Visit Page"
                          value={pageLinkText}
                          onChange={(e) => setPageLinkText(e.target.value)}
                          className="w-full px-3.5 py-2.5 border border-luxury-brown-200 rounded-xl text-xs font-sans bg-white focus:outline-none focus:border-luxury-gold-500"
                        />
                      </div>
                    </div>

                    {/* Publish Toggle */}
                    <div className="flex items-center justify-between p-3.5 bg-luxury-beige-50 rounded-2xl border border-luxury-brown-100">
                      <div>
                        <span className="font-serif font-bold text-xs text-luxury-brown-950 block">Publish Page Status</span>
                        <span className="text-[10px] text-luxury-brown-500 font-mono">
                          {pagePublished ? 'Visible publicly on custom page routes and web link' : 'Saved as draft (hidden from public view)'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPagePublished(!pagePublished)}
                        className={`w-12 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                          pagePublished ? 'bg-emerald-500 justify-end' : 'bg-luxury-brown-300 justify-start'
                        }`}
                      >
                        <div className="w-4 h-4 rounded-full bg-white shadow-md" />
                      </button>
                    </div>

                    {/* Modal Action Buttons */}
                    <div className="pt-4 flex justify-end gap-3 border-t border-luxury-brown-100 shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowPageModal(false)}
                        className="px-4 py-2.5 border border-luxury-brown-200 text-luxury-brown-700 rounded-xl text-xs hover:bg-luxury-beige-50 cursor-pointer font-medium"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-6 py-2.5 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-serif font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-1.5"
                      >
                        <Save className="w-4 h-4" /> Save & Publish Page
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* VIEW PREVIEW PAGE MODAL */}
            {viewingPage && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
                <div className="bg-white rounded-3xl border border-luxury-brown-100 shadow-2xl w-full max-w-3xl overflow-hidden animate-fade-in max-h-[90vh] flex flex-col">
                  <div className="relative h-56 bg-luxury-brown-950 shrink-0">
                    {viewingPage.imageUrl ? (
                      <img src={viewingPage.imageUrl} alt={viewingPage.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-luxury-gold-400 p-6">
                        <FileText className="w-12 h-12 opacity-30 mb-2" />
                        <span className="font-serif font-bold text-xl">{viewingPage.title}</span>
                      </div>
                    )}
                    <button
                      onClick={() => setViewingPage(null)}
                      className="absolute top-4 right-4 bg-black/60 hover:bg-black text-white p-2 rounded-full cursor-pointer transition-colors"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="p-8 space-y-6 overflow-y-auto">
                    <div className="space-y-2 border-b border-luxury-brown-100 pb-4">
                      <div className="flex items-center justify-between gap-4">
                        <h2 className="text-2xl font-serif font-bold text-luxury-brown-950">{viewingPage.title}</h2>
                        <span className="px-2.5 py-1 bg-luxury-gold-50 text-luxury-gold-800 border border-luxury-gold-300 rounded-lg text-xs font-mono font-bold">
                          /page/{viewingPage.slug}
                        </span>
                      </div>
                      {viewingPage.createdAt && (
                        <p className="text-xs text-luxury-brown-400 font-mono">Published Date: {viewingPage.createdAt}</p>
                      )}
                    </div>

                    <div className="prose text-sm text-luxury-brown-800 leading-relaxed space-y-4 whitespace-pre-wrap">
                      {viewingPage.content}
                    </div>

                    {viewingPage.linkUrl && (
                      <div className="pt-4 border-t border-luxury-brown-100 flex justify-start">
                        <a
                          href={viewingPage.linkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-6 py-3 bg-luxury-brown-900 hover:bg-black text-luxury-gold-300 font-bold rounded-xl text-xs inline-flex items-center gap-2 shadow-md"
                        >
                          <span>{viewingPage.linkText || 'Open External Link'}</span>
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      </div>
                    )}
                  </div>

                  <div className="p-4 bg-luxury-beige-50 border-t border-luxury-brown-100 flex justify-end shrink-0">
                    <button
                      onClick={() => setViewingPage(null)}
                      className="px-5 py-2 bg-luxury-brown-900 text-white rounded-xl text-xs font-bold cursor-pointer"
                    >
                      Close Preview
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })()}
    </>
  );
};
