import React from 'react';
import { ArrowRight, Search, ArrowLeft, Share2, CheckCircle2, MessageSquare, ExternalLink } from 'lucide-react';
import { DIRECTSTAY_DOMAIN } from '../../seoManager';
import { useFrontWebsitePrototype } from '../context';

export const Part2Section: React.FC = () => {
  const {
    activeSeoPage,
    activeBlogSlug,
    navigateSeo,
    publishedBlogs,
    activeBlogArticle,
    blogSearchQuery,
    setBlogSearchQuery,
    blogCategoryFilter,
    setBlogCategoryFilter,
    copiedBlogLink,
    setCopiedBlogLink,
    handleStartOnboard,
  } = useFrontWebsitePrototype();
  return (
    <>
{activeSeoPage === 'blog' && (
        <section className="py-10 sm:py-14 px-4 sm:px-6 lg:px-10 bg-gradient-to-b from-[#0E0906] via-[#130C08] to-[#0B0705] border-b border-[color:var(--ds-accent-2,#C9A65B)]/20">
          <div className="max-w-7xl mx-auto space-y-10">
            {/* Search and Category Filter Toolbar */}
            <div className="rounded-2xl bg-[#160F0A] border border-[color:var(--ds-accent-2,#C9A65B)]/35 p-4 sm:p-6 space-y-4">
              <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                {/* Search Bar */}
                <div className="relative w-full md:w-96">
                  <Search className="w-4 h-4 text-[#A89882] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={blogSearchQuery}
                    onChange={(e) => setBlogSearchQuery(e.target.value)}
                    placeholder="Search hospitality guides, GST billing..."
                    className="w-full pl-10 pr-12 py-2.5 rounded-xl bg-[#0E0906] border border-[color:var(--ds-accent-2,#C9A65B)]/30 text-sm text-[#FAF6F0] placeholder-[#8A7968] focus:outline-none focus:border-[color:var(--ds-accent-light,#E5C687)]"
                  />
                  {blogSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setBlogSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#A89882] hover:text-white cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Category Pills */}
                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                  {['All', 'Front Desk & Operations', 'GST Billing & Finance', 'Direct Bookings & Growth'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setBlogCategoryFilter(cat)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border transition-all cursor-pointer ${
                        blogCategoryFilter === cat
                          ? 'bg-gradient-to-r from-[color:var(--ds-accent-light,#E5C687)] to-[#C89D52] text-[color:var(--ds-primary-2,#120C08)] border-[#FAF6F0]/50 shadow-md'
                          : 'bg-[#221710] text-[#D8CBB8] border-[color:var(--ds-accent-2,#C9A65B)]/25 hover:border-[color:var(--ds-accent-light,#E5C687)]/60'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Blog Articles Grid */}
            {(() => {
              const filtered = publishedBlogs.filter((b) => {
                const matchesCat = blogCategoryFilter === 'All' || b.category === blogCategoryFilter;
                const matchesQ =
                  !blogSearchQuery.trim() ||
                  b.title.toLowerCase().includes(blogSearchQuery.toLowerCase()) ||
                  (b.summary && b.summary.toLowerCase().includes(blogSearchQuery.toLowerCase())) ||
                  (b.content && b.content.toLowerCase().includes(blogSearchQuery.toLowerCase()));
                return matchesCat && matchesQ;
              });

              if (filtered.length === 0) {
                return (
                  <div className="rounded-2xl bg-[#140D08] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-12 text-center space-y-4">
                    <p className="text-[#C7B9A5] text-base font-serif">No hospitality guides found matching "{blogSearchQuery}".</p>
                    <button
                      type="button"
                      onClick={() => {
                        setBlogSearchQuery('');
                        setBlogCategoryFilter('All');
                      }}
                      className="px-4 py-2 rounded-xl bg-[#241911] text-[color:var(--ds-accent-light,#E5C687)] border border-[color:var(--ds-accent-2,#C9A65B)]/40 text-xs font-mono font-bold cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  </div>
                );
              }

              return (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
                  {filtered.map((blog) => (
                    <article
                      key={blog.id}
                      className="group h-full rounded-2xl bg-gradient-to-b from-[#1B130C]/95 to-[#110B07]/95 border border-[color:var(--ds-accent-2,#C9A65B)]/25 hover:border-[#DFBD78]/65 overflow-hidden flex flex-col justify-between shadow-[0_14px_35px_rgba(0,0,0,0.45)] hover:-translate-y-1 transition-all duration-300"
                    >
                      <div>
                        <div className="relative h-48 overflow-hidden bg-[#140D08]">
                          <img
                            src={blog.imageUrl}
                            alt={blog.title}
                            width={800}
                            height={533}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute top-3 left-3">
                            <span className="px-3 py-1 rounded-full bg-[color:var(--ds-primary-2,#120C08)]/90 border border-[color:var(--ds-accent-2,#C9A65B)]/45 text-[color:var(--ds-accent-light,#E5C687)] text-[10px] font-mono uppercase tracking-wider font-bold">
                              {blog.category}
                            </span>
                          </div>
                        </div>

                        <div className="p-6 space-y-3">
                          <div className="flex items-center justify-between text-[11px] font-mono text-[#A89882]">
                            <span>{blog.publishedAt}</span>
                            <span>{blog.readTime || '4 min read'}</span>
                          </div>
                          <h3 className="text-lg font-serif font-bold text-[#FAF6F0] group-hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors leading-snug line-clamp-2">
                            <a
                              href={`/blog/${blog.slug}/`}
                              onClick={(e) => {
                                e.preventDefault();
                                navigateSeo('blog-article', undefined, blog.slug);
                              }}
                            >
                              {blog.title}
                            </a>
                          </h3>
                          <p className="text-xs sm:text-sm text-[#C7B9A5] leading-relaxed line-clamp-3">
                            {blog.summary || (blog as any).excerpt}
                          </p>
                        </div>
                      </div>

                      <div className="px-6 pb-5 pt-3 border-t border-[color:var(--ds-accent-2,#C9A65B)]/15 flex items-center justify-between text-xs">
                        <span className="font-mono text-[11px] text-[#9E8D78]">
                          By <strong className="text-[#E6DBD0]">{blog.author}</strong>
                        </span>
                        <a
                          href={`/blog/${blog.slug}/`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigateSeo('blog-article', undefined, blog.slug);
                          }}
                          className="font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)] group-hover:translate-x-1 transition-transform inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>Read Full Guide</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </article>
                  ))}
                </div>
              );
            })()}

            {/* Trial CTA Box */}
            <div className="rounded-3xl bg-gradient-to-r from-[#1E130B] via-[#2A1B10] to-[#1E130B] border border-[color:var(--ds-accent-2,#C9A65B)]/35 p-6 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="space-y-2 text-center md:text-left">
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] font-bold">
                  Zero Commission • 7-Day Free Trial
                </span>
                <h3 className="text-xl sm:text-2xl font-serif font-bold text-[#FAF6F0]">
                  Ready to Automate Your Hotel Operations?
                </h3>
                <p className="text-xs sm:text-sm text-[#C7B9A5] max-w-xl">
                  Configure your hotel rooms, test fast check-ins with digital Aadhaar GRC cards, and generate 5% GST invoices with zero risk.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleStartOnboard('Trial')}
                className="shrink-0 px-6 py-3.5 rounded-xl bg-gradient-to-r from-[color:var(--ds-accent-light,#E5C687)] via-[#D4AF6A] to-[#B88E42] text-[color:var(--ds-primary-2,#120C08)] font-serif font-bold text-sm cursor-pointer shadow-lg hover:brightness-110 transition-all inline-flex items-center gap-2"
              >
                <span>Start 7-Day Free Trial</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      )}
{/* DEDICATED /BLOG/:SLUG/ ARTICLE READER PAGE */}
{activeSeoPage === 'blog-article' && (() => {
        const article =
          (activeBlogArticle && activeBlogArticle.slug === activeBlogSlug ? activeBlogArticle : null) ||
          publishedBlogs.find((b) => b.slug === activeBlogSlug) ||
          activeBlogArticle ||
          publishedBlogs[0];

        if (!article) return null;

        const currentArticleUrl = typeof window !== 'undefined' ? `${DIRECTSTAY_DOMAIN}/blog/${article.slug}/` : `https://directstay.online/blog/${article.slug}/`;
        const relatedArticles = publishedBlogs.filter((b) => b.slug !== article.slug).slice(0, 2);

        const handleCopyArticleLink = () => {
          if (typeof navigator !== 'undefined' && navigator.clipboard) {
            navigator.clipboard.writeText(currentArticleUrl);
            setCopiedBlogLink(true);
            setTimeout(() => setCopiedBlogLink(false), 2500);
          }
        };

        const handleShareWhatsApp = () => {
          if (typeof window !== 'undefined') {
            const shareText = encodeURIComponent(`${article.title}\n\nRead more at: ${currentArticleUrl}`);
            window.open(`https://api.whatsapp.com/send?text=${shareText}`, '_blank');
          }
        };

        const handleShareTwitter = () => {
          if (typeof window !== 'undefined') {
            const shareText = encodeURIComponent(`${article.title} via @DirectStay`);
            window.open(`https://twitter.com/intent/tweet?text=${shareText}&url=${encodeURIComponent(currentArticleUrl)}`, '_blank');
          }
        };

        return (
          <article className="pt-24 pb-16 px-4 sm:px-6 lg:px-10 bg-gradient-to-b from-[#140D08] via-[#0E0906] to-[#080503] border-b border-[color:var(--ds-accent-2,#C9A65B)]/20">
            <div className="max-w-4xl mx-auto space-y-8">
              {/* Breadcrumb Navigation */}
              <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-mono text-[#C8B9A6] flex-wrap">
                <a
                  href="/"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateSeo('home');
                  }}
                  className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors"
                >
                  Home
                </a>
                <span>/</span>
                <a
                  href="/blog/"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateSeo('blog');
                  }}
                  className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors"
                >
                  Blog
                </a>
                <span>/</span>
                <span className="text-[color:var(--ds-accent-light,#E5C687)] font-semibold truncate max-w-xs sm:max-w-md" aria-current="page">
                  {article.title}
                </span>
              </nav>

              {/* Article Header */}
              <header className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="px-3.5 py-1 rounded-full bg-[#241911] border border-[color:var(--ds-accent-2,#C9A65B)]/45 text-[color:var(--ds-accent-light,#E5C687)] text-[11px] font-mono uppercase tracking-wider font-bold">
                    {article.category}
                  </span>
                  <span className="text-xs font-mono text-[#A89882]">
                    Published {article.publishedAt}
                  </span>
                  <span className="text-xs font-mono text-[#A89882]">•</span>
                  <span className="text-xs font-mono text-[#A89882]">
                    {article.readTime || '4 min read'}
                  </span>
                </div>

                <h1 className="text-2xl sm:text-4xl lg:text-5xl font-serif font-bold text-[#FAF6F0] tracking-tight leading-[1.2]">
                  {article.title}
                </h1>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[color:var(--ds-accent-2,#C9A65B)]/20">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[color:var(--ds-accent-light,#E5C687)] to-[#B88E42] text-[color:var(--ds-primary-2,#120C08)] font-bold font-serif flex items-center justify-center text-sm shadow-md">
                      {article.author.charAt(0)}
                    </div>
                    <div>
                      <span className="text-xs font-mono text-[#9E8D78] block">Written by</span>
                      <strong className="text-sm font-serif text-[#FAF6F0]">{article.author}</strong>
                    </div>
                  </div>

                  {/* Social Share Buttons Bar */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-[#A89882] hidden sm:inline">Share:</span>
                    <button
                      type="button"
                      onClick={handleCopyArticleLink}
                      className="px-3 py-1.5 rounded-lg bg-[#1D140E] hover:bg-[#281C14] border border-[color:var(--ds-accent-2,#C9A65B)]/30 text-xs font-mono text-[color:var(--ds-accent-light,#E5C687)] transition-all cursor-pointer inline-flex items-center gap-1.5"
                    >
                      {copiedBlogLink ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
                      <span>{copiedBlogLink ? 'Copied!' : 'Copy Link'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleShareWhatsApp}
                      className="p-2 rounded-lg bg-[#1D140E] hover:bg-[#25D366]/20 border border-[color:var(--ds-accent-2,#C9A65B)]/30 text-[#25D366] transition-all cursor-pointer"
                      title="Share on WhatsApp"
                    >
                      <MessageSquare className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleShareTwitter}
                      className="p-2 rounded-lg bg-[#1D140E] hover:bg-sky-500/20 border border-[color:var(--ds-accent-2,#C9A65B)]/30 text-[#FAF6F0] transition-all cursor-pointer"
                      title="Share on Twitter / X"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </header>

              {/* Featured Hero Image */}
              <div className="relative rounded-3xl overflow-hidden border-2 border-[color:var(--ds-accent-2,#C9A65B)]/35 shadow-2xl bg-[#140D08] max-h-[460px]">
                <img
                  src={article.imageUrl}
                  alt={article.title}
                  width={800}
                  height={533}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Lead Summary Callout */}
              <div className="rounded-2xl bg-[#1A120B] border-l-4 border-[color:var(--ds-accent-light,#E5C687)] p-5 sm:p-6 shadow-md">
                <p className="text-sm sm:text-base font-serif italic text-[color:var(--ds-accent-light,#E5C687)] leading-relaxed">
                  "{article.summary || (article as any).excerpt}"
                </p>
              </div>

              {/* Full Article Body */}
              <div className="prose prose-invert max-w-none text-[#E8DCCF] text-base sm:text-lg leading-relaxed space-y-6 whitespace-pre-line font-sans border-b border-[color:var(--ds-accent-2,#C9A65B)]/20 pb-10">
                {article.content}
              </div>

              {/* Bottom Share Bar and Back Navigation */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => navigateSeo('blog')}
                  className="px-4 py-2.5 rounded-xl bg-[#1D140E] hover:bg-[#281C14] border border-[color:var(--ds-accent-2,#C9A65B)]/40 text-[color:var(--ds-accent-light,#E5C687)] font-mono text-xs font-bold cursor-pointer inline-flex items-center gap-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to All Articles</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleShareWhatsApp}
                    className="px-4 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-mono font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyArticleLink}
                    className="px-4 py-2 rounded-xl bg-[#241911] hover:bg-[#2F2016] border border-[color:var(--ds-accent-2,#C9A65B)]/40 text-[color:var(--ds-accent-light,#E5C687)] text-xs font-mono font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedBlogLink ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
                    <span>{copiedBlogLink ? 'Link Copied' : 'Share Link'}</span>
                  </button>
                </div>
              </div>

              {/* Related Articles Section */}
              {relatedArticles.length > 0 && (
                <div className="pt-8 border-t border-[color:var(--ds-accent-2,#C9A65B)]/20 space-y-6">
                  <h3 className="text-xl sm:text-2xl font-serif font-bold text-[#FAF6F0]">
                    Related Hospitality &amp; Hotel Guides
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {relatedArticles.map((rel) => (
                      <div
                        key={rel.id}
                        className="rounded-2xl bg-[#150E0A] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-5 space-y-3 hover:border-[color:var(--ds-accent-light,#E5C687)]/60 transition-all flex flex-col justify-between"
                      >
                        <div className="space-y-2">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[color:var(--ds-accent-light,#E5C687)] font-bold">
                            {rel.category}
                          </span>
                          <h4 className="text-base font-serif font-bold text-[#FAF6F0] line-clamp-2">
                            <a
                              href={`/blog/${rel.slug}/`}
                              onClick={(e) => {
                                e.preventDefault();
                                navigateSeo('blog-article', undefined, rel.slug);
                              }}
                              className="hover:text-[color:var(--ds-accent-light,#E5C687)] transition-colors"
                            >
                              {rel.title}
                            </a>
                          </h4>
                          <p className="text-xs text-[#B7A691] line-clamp-2">
                            {rel.summary}
                          </p>
                        </div>
                        <a
                          href={`/blog/${rel.slug}/`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigateSeo('blog-article', undefined, rel.slug);
                          }}
                          className="text-xs font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)] inline-flex items-center gap-1 cursor-pointer pt-2 hover:underline"
                        >
                          <span>Read Guide</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Free Trial Banner */}
              <div className="rounded-3xl bg-gradient-to-r from-[#20140B] via-[#2F1E11] to-[#20140B] border border-[color:var(--ds-accent-2,#C9A65B)]/40 p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-5 text-center sm:text-left">
                <div className="space-y-1.5">
                  <h4 className="text-lg sm:text-xl font-serif font-bold text-[#FAF6F0]">
                    Experience DirectStay PMS Risk-Free
                  </h4>
                  <p className="text-xs text-[#D8CBB8]">
                    Start your 7-day full feature trial today. No credit card required.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleStartOnboard('Trial')}
                  className="shrink-0 px-6 py-3 rounded-xl bg-gradient-to-r from-[color:var(--ds-accent-light,#E5C687)] via-[#D4AF6A] to-[#B88E42] text-[color:var(--ds-primary-2,#120C08)] font-serif font-bold text-xs cursor-pointer shadow-md hover:brightness-110"
                >
                  Start 7-Day Free Trial →
                </button>
              </div>
            </div>
          </article>
        );
      })()}
{/* DEDICATED /GALLERY PAGE: ADMIN PANEL SCREENSHOTS & INTERACTIVE PRODUCT DEMO TOUR */}
    </>
  );
};
