import React from 'react';
import RichTextEditor from '../../../../shared/ui/RichTextEditor';
import { X, Image as ImageIcon, BookOpen } from 'lucide-react';
import { DIRECTSTAY_DOMAIN } from '../../../public-site/seoManager';
import { useSuperAdminHub } from '../context';

export const SuperAdminBlogModal: React.FC<any> = () => {
  const {
    showBlogModal,
    setShowBlogModal,
    editingBlogId,
    blogTitle,
    setBlogTitle,
    blogCategory,
    setBlogCategory,
    blogAuthor,
    setBlogAuthor,
    blogPublishedAt,
    setBlogPublishedAt,
    blogReadTime,
    setBlogReadTime,
    blogImageUrl,
    setBlogImageUrl,
    blogSummary,
    setBlogSummary,
    blogContent,
    setBlogContent,
    setBlogPublished,
    blogSlug,
    setBlogSlug,
    blogStatus,
    setBlogStatus,
    blogScheduledAt,
    setBlogScheduledAt,
    blogTagsText,
    setBlogTagsText,
    blogFeaturedImageAlt,
    setBlogFeaturedImageAlt,
    blogSeo,
    setBlogSeo,
    viewingBlog,
    setViewingBlog,
    handleSaveBlog,
    handleBlogImageFileUpload,
  } = useSuperAdminHub();
  return (
    <>
            {/* Add / Edit Blog Post Modal */}
            {showBlogModal && (
              <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
                <div className="bg-white rounded-3xl border border-luxury-brown-200 shadow-2xl w-full max-w-2xl overflow-hidden animate-fade-in my-8">
                  <div className="bg-gradient-to-r from-luxury-brown-950 to-luxury-brown-900 text-white p-5 flex items-center justify-between border-b border-luxury-gold-500/20">
                    <div className="flex items-center gap-2.5">
                      <BookOpen className="w-5 h-5 text-luxury-gold-400" />
                      <h3 className="font-serif font-bold text-lg">
                        {editingBlogId ? 'Edit Blog Post' : 'Create New Homepage Blog Post'}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowBlogModal(false)}
                      className="p-1.5 rounded-lg hover:bg-white/10 text-luxury-brown-300 cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <form onSubmit={handleSaveBlog} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto text-xs">
                    <div>
                      <label className="font-mono uppercase font-bold text-luxury-brown-700 block mb-1">
                        Blog Title *
                      </label>
                      <input
                        type="text"
                        required
                        value={blogTitle}
                        onChange={(e) => setBlogTitle(e.target.value)}
                        placeholder="e.g. How Cloud PMS Increases Direct Hotel Bookings by 35%"
                        className="w-full px-3.5 py-2.5 border border-luxury-brown-200 rounded-xl font-semibold text-luxury-brown-950"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="font-mono uppercase font-bold text-luxury-brown-700 block mb-1">
                          Category
                        </label>
                        <input
                          type="text"
                          value={blogCategory}
                          onChange={(e) => setBlogCategory(e.target.value)}
                          placeholder="e.g. Revenue Growth"
                          className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl font-semibold"
                        />
                      </div>
                      <div>
                        <label className="font-mono uppercase font-bold text-luxury-brown-700 block mb-1">
                          Author Name
                        </label>
                        <input
                          type="text"
                          value={blogAuthor}
                          onChange={(e) => setBlogAuthor(e.target.value)}
                          placeholder="DirectStay Editorial"
                          className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="font-mono uppercase font-bold text-luxury-brown-700 block mb-1">
                          Read Time &amp; Date
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                          <input
                            type="text"
                            value={blogReadTime}
                            onChange={(e) => setBlogReadTime(e.target.value)}
                            placeholder="4 min read"
                            className="px-2.5 py-2 border border-luxury-brown-200 rounded-xl"
                          />
                          <input
                            type="date"
                            value={blogPublishedAt}
                            onChange={(e) => setBlogPublishedAt(e.target.value)}
                            className="px-2 py-2 border border-luxury-brown-200 rounded-xl font-mono text-[11px]"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="font-mono uppercase font-bold text-luxury-brown-700 block">
                        Cover Image (URL or Upload Image)
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={blogImageUrl}
                          onChange={(e) => setBlogImageUrl(e.target.value)}
                          placeholder="https://images.unsplash.com/..."
                          className="flex-1 px-3.5 py-2 border border-luxury-brown-200 rounded-xl font-mono"
                        />
                        <label className="px-4 py-2 bg-luxury-beige-100 hover:bg-luxury-beige-200 text-luxury-brown-900 rounded-xl font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 border border-luxury-brown-200">
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>Upload Cover</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              if (e.target.files?.[0]) {
                                handleBlogImageFileUpload(e.target.files[0]);
                              }
                            }}
                          />
                        </label>
                      </div>
                      {blogImageUrl && (
                        <img
                          src={blogImageUrl}
                          alt="Blog Preview"
                          className="h-32 w-full object-cover rounded-xl border border-luxury-brown-200"
                        />
                      )}
                    </div>

                    <div>
                      <label className="font-mono uppercase font-bold text-luxury-brown-700 block mb-1">
                        Short Summary / Excerpt (Displayed on Homepage Card) *
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={blogSummary}
                        onChange={(e) => setBlogSummary(e.target.value)}
                        placeholder="Brief 2-line summary shown on the homepage blog card..."
                        className="w-full p-3 border border-luxury-brown-200 rounded-xl"
                      />
                    </div>

                    <div>
                      <label className="font-mono uppercase font-bold text-luxury-brown-700 block mb-1">
                        Full Blog Article Content (Rich-Text Editor) *
                      </label>
                      <RichTextEditor
                        value={blogContent}
                        onChange={setBlogContent}
                        placeholder="Write the full blog article with headings, lists, links, and images..."
                        minHeight="200px"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="font-mono uppercase font-bold text-luxury-brown-700 block mb-1">
                          Custom URL Slug
                        </label>
                        <input
                          type="text"
                          value={blogSlug}
                          onChange={(e) => setBlogSlug(e.target.value)}
                          placeholder="e.g. best-hotel-pms-india"
                          className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl font-mono"
                        />
                      </div>
                      <div>
                        <label className="font-mono uppercase font-bold text-luxury-brown-700 block mb-1">
                          Tags (comma separated)
                        </label>
                        <input
                          type="text"
                          value={blogTagsText}
                          onChange={(e) => setBlogTagsText(e.target.value)}
                          placeholder="hotel pms, ota sync, revenue"
                          className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="font-mono uppercase font-bold text-luxury-brown-700 block mb-1">
                          Featured Image Alt Text
                        </label>
                        <input
                          type="text"
                          value={blogFeaturedImageAlt}
                          onChange={(e) => setBlogFeaturedImageAlt(e.target.value)}
                          placeholder="Descriptive SEO alt text"
                          className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-luxury-beige-50 border border-luxury-brown-100">
                      <div>
                        <label className="font-mono uppercase font-bold text-luxury-brown-700 block mb-1">
                          Publication Status
                        </label>
                        <select
                          value={blogStatus}
                          onChange={(e) => {
                            const v = e.target.value as 'draft' | 'scheduled' | 'published';
                            setBlogStatus(v);
                            setBlogPublished(v === 'published');
                          }}
                          className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl bg-white font-semibold"
                        >
                          <option value="published">Published (Live on Website &amp; Sitemap)</option>
                          <option value="draft">Draft (Hidden)</option>
                          <option value="scheduled">Scheduled for Future Date</option>
                        </select>
                      </div>
                      {blogStatus === 'scheduled' && (
                        <div>
                          <label className="font-mono uppercase font-bold text-luxury-brown-700 block mb-1">
                            Schedule Publish Date &amp; Time
                          </label>
                          <input
                            type="datetime-local"
                            value={blogScheduledAt}
                            onChange={(e) => setBlogScheduledAt(e.target.value)}
                            className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl bg-white font-mono"
                          />
                        </div>
                      )}
                    </div>

                    {/* Complete Per-Blog SEO Settings + Live Google SERP Preview */}
                    <div className="p-4 rounded-2xl border border-luxury-gold-500/30 bg-luxury-beige-50/40 space-y-3">
                      <span className="text-[11px] font-mono uppercase font-bold text-luxury-gold-700 block">
                        Complete Blog SEO, Open Graph &amp; Indexing Settings
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-700 block mb-1">SEO Title ({(blogSeo.seoTitle || blogTitle).length}/60)</label>
                          <input
                            type="text"
                            value={blogSeo.seoTitle || ''}
                            onChange={(e) => setBlogSeo({ ...blogSeo, seoTitle: e.target.value })}
                            placeholder={blogTitle || 'Blog SEO Title'}
                            className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl bg-white"
                          />
                        </div>
                        <div>
                          <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-700 block mb-1">Focus Keyword</label>
                          <input
                            type="text"
                            value={blogSeo.focusKeyword || ''}
                            onChange={(e) => setBlogSeo({ ...blogSeo, focusKeyword: e.target.value })}
                            placeholder="e.g. hotel channel manager india"
                            className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl bg-white"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-700 block mb-1">Meta Description ({(blogSeo.metaDescription || blogSummary).length}/160)</label>
                          <textarea
                            rows={2}
                            value={blogSeo.metaDescription || ''}
                            onChange={(e) => setBlogSeo({ ...blogSeo, metaDescription: e.target.value })}
                            placeholder="Search snippet description..."
                            className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl bg-white"
                          />
                        </div>
                        <div>
                          <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-700 block mb-1">Canonical URL</label>
                          <input
                            type="text"
                            value={blogSeo.canonicalUrl || ''}
                            onChange={(e) => setBlogSeo({ ...blogSeo, canonicalUrl: e.target.value })}
                            placeholder={`${DIRECTSTAY_DOMAIN}/blog/${blogSlug || 'article-slug'}/`}
                            className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl bg-white font-mono text-[11px]"
                          />
                        </div>
                        <div>
                          <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-700 block mb-1">OG Sharing Image URL</label>
                          <input
                            type="text"
                            value={blogSeo.ogImage || ''}
                            onChange={(e) => setBlogSeo({ ...blogSeo, ogImage: e.target.value })}
                            placeholder="https://... (defaults to Cover Image)"
                            className="w-full px-3 py-2 border border-luxury-brown-200 rounded-xl bg-white font-mono text-[11px]"
                          />
                        </div>
                        <div>
                          <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-700 block mb-1">Robots Indexing</label>
                          <select
                            value={blogSeo.robotsIndex || 'index'}
                            onChange={(e) => setBlogSeo({ ...blogSeo, robotsIndex: e.target.value as 'index' | 'noindex' })}
                            className="w-full px-2.5 py-2 border border-luxury-brown-200 rounded-xl bg-white"
                          >
                            <option value="index">Index</option>
                            <option value="noindex">Noindex</option>
                          </select>
                        </div>
                        <div>
                          <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-700 block mb-1">Robots Follow</label>
                          <select
                            value={blogSeo.robotsFollow || 'follow'}
                            onChange={(e) => setBlogSeo({ ...blogSeo, robotsFollow: e.target.value as 'follow' | 'nofollow' })}
                            className="w-full px-2.5 py-2 border border-luxury-brown-200 rounded-xl bg-white"
                          >
                            <option value="follow">Follow</option>
                            <option value="nofollow">Nofollow</option>
                          </select>
                        </div>
                      </div>
                      <div className="bg-white rounded-xl border border-luxury-brown-100 p-3 space-y-0.5">
                        <span className="text-[9px] font-mono uppercase text-luxury-brown-400 font-bold block">Google Search SERP Preview</span>
                        <p className="text-[11px] text-emerald-700 font-mono truncate">
                          {blogSeo.canonicalUrl || `${DIRECTSTAY_DOMAIN}/blog/${blogSlug || 'article-slug'}/`}
                        </p>
                        <p className="text-sm font-semibold text-blue-800 truncate">
                          {blogSeo.seoTitle || blogTitle || 'Your Blog Title | DirectStay PMS'}
                        </p>
                        <p className="text-[11px] text-stone-600 line-clamp-2">
                          {blogSeo.metaDescription || blogSummary || 'Enter a meta description to preview your Google search snippet.'}
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 flex justify-end gap-3 border-t border-luxury-brown-100">
                      <button
                        type="button"
                        onClick={() => setShowBlogModal(false)}
                        className="px-4 py-2.5 border border-luxury-brown-200 rounded-xl text-luxury-brown-700 font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-6 py-2.5 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-serif font-bold rounded-xl shadow-md cursor-pointer"
                      >
                        {editingBlogId ? 'Save Blog Changes' : 'Publish Blog Post'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Preview Blog Modal */}
            {viewingBlog && (
              <div
                onClick={() => setViewingBlog(null)}
                className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="bg-white rounded-3xl border border-luxury-brown-200 shadow-2xl w-full max-w-2xl overflow-hidden animate-fade-in my-8"
                >
                  <div className="relative h-56 bg-luxury-brown-950">
                    {viewingBlog.imageUrl ? (
                      <img
                        src={viewingBlog.imageUrl}
                        alt={viewingBlog.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-luxury-gold-400">
                        <BookOpen className="w-12 h-12 opacity-40" />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setViewingBlog(null)}
                      className="absolute top-4 right-4 p-2 rounded-full bg-black/70 text-white hover:bg-black cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                    <div className="flex items-center gap-3 text-xs font-mono text-luxury-brown-500">
                      <span className="px-2.5 py-0.5 rounded-full bg-luxury-beige-100 text-luxury-brown-900 font-bold">
                        {viewingBlog.category}
                      </span>
                      <span>{viewingBlog.publishedAt}</span>
                      <span>•</span>
                      <span>{viewingBlog.readTime}</span>
                      <span>•</span>
                      <span>By {viewingBlog.author || 'DirectStay Editorial Desk'}</span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-serif font-bold text-luxury-brown-950">
                      {viewingBlog.title}
                    </h2>
                    <p className="text-sm font-semibold text-luxury-brown-700 border-l-4 border-luxury-gold-500 pl-3">
                      {viewingBlog.summary}
                    </p>
                    <div className="space-y-3 text-xs sm:text-sm text-luxury-brown-800 leading-relaxed whitespace-pre-line">
                      {viewingBlog.content}
                    </div>
                  </div>
                </div>
              </div>
            )}
    </>
  );
};
