import React from 'react';
import { Plus, Trash2, Edit, Eye, Search, BookOpen } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import { SuperAdminBlogModal } from './SuperAdminBlogModal';
import { useSuperAdminHub } from '../context';

export const SuperAdminBlogsTab: React.FC<any> = () => {
  const {
    activeSubTab,
    cmsConfig,
    updateCmsField,
    blogsList,
    blogSearch,
    setBlogSearch,
    setViewingBlog,
    persistUpdatedBlogs,
    handleOpenAddBlog,
    handleOpenEditBlog,
    handleDeleteBlog,
    handleTogglePublishBlog,
  } = useSuperAdminHub();
  return (
    <>
      {activeSubTab === 'blogs' && (() => {
        const filteredBlogs = blogsList.filter((b) => {
          if (!blogSearch.trim()) return true;
          const q = blogSearch.toLowerCase();
          return (
            (b.title || '').toLowerCase().includes(q) ||
            (b.category || '').toLowerCase().includes(q) ||
            (b.summary || '').toLowerCase().includes(q) ||
            (b.author || '').toLowerCase().includes(q)
          );
        });
        const publishedCount = blogsList.filter((b) => b.published !== false).length;

        return (
          <div className="space-y-6 animate-fade-in">
            {/* Blog Management Header Banner */}
            <div className="bg-gradient-to-r from-luxury-brown-950 via-luxury-brown-900 to-[#140D09] text-white p-6 rounded-2xl border border-luxury-gold-500/30 shadow-xl flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
              <div className="space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-widest text-luxury-gold-400 font-bold block">
                  Public Website Blog &amp; Hospitality Insights CMS
                </span>
                <h2 className="text-xl sm:text-2xl font-serif font-bold text-white flex items-center gap-2">
                  <BookOpen className="w-6 h-6 text-luxury-gold-400" />
                  <span>Homepage Blog Section Management</span>
                </h2>
                <p className="text-xs text-luxury-brown-200 max-w-2xl">
                  Create, edit, publish, or remove blog articles displayed on the DirectStay Public Website Homepage (/ #blog). All changes sync immediately.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-mono">
                  Published: <strong className="text-white">{publishedCount}</strong> / {blogsList.length}
                </div>
                <button
                  type="button"
                  onClick={handleOpenAddBlog}
                  className="px-4 py-2.5 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-serif font-bold text-xs rounded-xl shadow-md flex items-center gap-2 transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Add New Blog Post</span>
                </button>
              </div>
            </div>

            {/* Homepage Blog Section Heading & Subtitle Customizer */}
            <div className="bg-white border border-luxury-brown-100 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-luxury-brown-100 pb-3">
                <div>
                  <h3 className="text-sm font-serif font-bold text-luxury-brown-950">
                    Homepage Blog Section Heading &amp; Subtitle
                  </h3>
                  <p className="text-xs text-luxury-brown-500">
                    Customize the title and subtitle shown above the blog cards on the public homepage.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    persistUpdatedBlogs(blogsList, {
                      blogHeading: cmsConfig.blogHeading,
                      blogSubtitle: cmsConfig.blogSubtitle,
                    });
                    showToast('Homepage Blog heading & subtitle saved!', 'success');
                  }}
                  className="px-4 py-2 bg-luxury-brown-950 hover:bg-luxury-brown-900 text-luxury-gold-300 font-serif font-bold text-xs rounded-xl cursor-pointer"
                >
                  Save Section Heading
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-mono uppercase font-bold text-luxury-brown-700 block mb-1">
                    Blog Section Heading
                  </label>
                  <input
                    type="text"
                    value={cmsConfig.blogHeading || 'Hospitality Insights & Hotel Management Blogs'}
                    onChange={(e) => updateCmsField('blogHeading', e.target.value)}
                    className="w-full px-3.5 py-2 border border-luxury-brown-200 rounded-xl text-xs font-semibold text-luxury-brown-950"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-mono uppercase font-bold text-luxury-brown-700 block mb-1">
                    Blog Section Subtitle
                  </label>
                  <input
                    type="text"
                    value={
                      cmsConfig.blogSubtitle ||
                      'Expert guides, hotel revenue strategies, GST billing tips, and operational best practices published by the DirectStay editorial desk.'
                    }
                    onChange={(e) => updateCmsField('blogSubtitle', e.target.value)}
                    className="w-full px-3.5 py-2 border border-luxury-brown-200 rounded-xl text-xs text-luxury-brown-800"
                  />
                </div>
              </div>
            </div>

            {/* Search & Filter Bar */}
            <div className="bg-white border border-luxury-brown-100 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-luxury-brown-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search blog title, category, author..."
                  value={blogSearch}
                  onChange={(e) => setBlogSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-luxury-brown-200 rounded-xl text-xs"
                />
              </div>
              <div className="text-xs font-mono text-luxury-brown-600">
                Showing <strong>{filteredBlogs.length}</strong> blog posts
              </div>
            </div>

            {/* Blog Cards Grid */}
            {filteredBlogs.length === 0 ? (
              <div className="bg-white border border-luxury-brown-100 rounded-2xl p-12 text-center space-y-3">
                <BookOpen className="w-10 h-10 text-luxury-brown-300 mx-auto" />
                <p className="text-sm font-serif font-bold text-luxury-brown-800">
                  No blog posts found
                </p>
                <p className="text-xs text-luxury-brown-500">
                  Click &ldquo;+ Add New Blog Post&rdquo; above to publish your first article on the homepage.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredBlogs.map((blog) => (
                  <div
                    key={blog.id}
                    className="bg-white border border-luxury-brown-100 rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative h-44 bg-luxury-brown-950 overflow-hidden">
                        {blog.imageUrl ? (
                          <img
                            src={blog.imageUrl}
                            alt={blog.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-luxury-gold-400">
                            <BookOpen className="w-10 h-10 opacity-40" />
                          </div>
                        )}
                        <div className="absolute top-3 left-3 flex items-center gap-1.5">
                          <span className="px-2.5 py-1 rounded-full bg-luxury-brown-950/90 text-luxury-gold-400 border border-luxury-gold-500/40 text-[10px] font-mono font-bold uppercase">
                            {blog.category}
                          </span>
                        </div>
                        <div className="absolute top-3 right-3">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase ${
                              blog.published !== false
                                ? 'bg-emerald-600 text-white'
                                : 'bg-gray-800 text-gray-300'
                            }`}
                          >
                            {blog.published !== false ? '● Published' : '○ Draft'}
                          </span>
                        </div>
                      </div>

                      <div className="p-5 space-y-2.5">
                        <div className="flex items-center justify-between text-[11px] font-mono text-luxury-brown-500">
                          <span>{blog.publishedAt}</span>
                          <span>{blog.readTime || '4 min read'}</span>
                        </div>
                        <h3 className="font-serif font-bold text-base text-luxury-brown-950 line-clamp-2 leading-snug">
                          {blog.title}
                        </h3>
                        <p className="text-xs text-luxury-brown-600 line-clamp-3 leading-relaxed">
                          {blog.summary}
                        </p>
                        <div className="text-[11px] font-mono text-luxury-brown-500 pt-1">
                          By <strong className="text-luxury-brown-800">{blog.author || 'DirectStay Editorial Desk'}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="px-5 py-3.5 bg-luxury-beige-50/60 border-t border-luxury-brown-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewingBlog(blog)}
                          className="px-2.5 py-1.5 rounded-lg border border-luxury-brown-200 bg-white hover:bg-luxury-beige-50 text-luxury-brown-800 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Preview</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditBlog(blog)}
                          className="px-2.5 py-1.5 rounded-lg bg-luxury-brown-950 hover:bg-luxury-brown-800 text-luxury-gold-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Edit className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleTogglePublishBlog(blog.id)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                            blog.published !== false
                              ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                              : 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                          }`}
                        >
                          {blog.published !== false ? 'Unpublish' : 'Publish'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBlog(blog.id, blog.title)}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 transition-colors cursor-pointer"
                          title="Delete Blog Post"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <SuperAdminBlogModal />
          </div>
        );
      })()}
    </>
  );
};
