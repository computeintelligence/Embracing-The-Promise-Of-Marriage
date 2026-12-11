import { POSTS, BOOK_TITLE, AUTHOR } from './blog-posts.js';

const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// strip the few inline tags used in post copy for plain-text contexts (JSON-LD, meta)
const plain = (html) => String(html).replace(/<[^>]+>/g, '');
const longDate = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-ZA', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
const json = (data) => JSON.stringify(data).replace(/</g, '\\u003c');

export const origin = (req) => `${req.protocol}://${req.get('host')}`;

const HEAD_ASSETS = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..700;1,9..144,300..600&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css">`;

const HEADER = `<header class="bar"><div class="w"><div class="top">
<a class="logo" href="/#home"><i></i>${BOOK_TITLE}</a>
<nav id="nav" aria-label="Main"><a data-p="home" href="/#home">Home</a><a data-p="about" href="/#about">About</a><a data-p="blog" class="on" href="/blog" aria-current="page">Blog</a><a data-p="contact" href="/#contact">Contact</a>
<a class="btn navbtn" href="/#order">Order Today</a></nav>
<a class="cart" href="/#order" aria-label="Order the book"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 4h3l2.5 11h10L21 7H7"/><circle cx="10" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/></svg></a>
<button class="mnav" id="mnav" type="button" aria-expanded="false" aria-controls="nav" aria-label="Open menu"><span></span><span></span><span></span></button>
</div></div></header>`;

const FOOTER = `<footer class="dark"><div class="w">
<div><a class="logo" href="/#home"><i></i>${BOOK_TITLE}</a><p style="margin-top:14px;max-width:320px">${BOOK_TITLE} — a biblical guide to building a God-centred union, by ${AUTHOR}.</p></div>
<div><h3>Explore</h3><a href="/#home">Home</a><a href="/#about">About</a><a href="/blog">Blog</a><a href="/#order">Order the book</a><a href="/#contact">Contact</a></div>
<div><h3>Latest articles</h3>${POSTS.slice(0, 4).map((p) => `<a href="/blog/${p.slug}">${esc(p.h1)}</a>`).join('')}</div>
<div class="cp">© 2026 ${AUTHOR} · Published by Horizon Press</div>
</div></footer>`;

const MENU_SCRIPT = `<script>
(function(){var b=document.getElementById('mnav'),n=document.getElementById('nav');if(!b)return;
b.addEventListener('click',function(){var o=n.classList.toggle('open');b.setAttribute('aria-expanded',String(o));b.setAttribute('aria-label',o?'Close menu':'Open menu');document.body.classList.toggle('menu-open',o);});
})();
</script>`;

function layout({ title, description, canonical, ogImage, type, jsonLd, body }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="author" content="${AUTHOR}">
<meta name="theme-color" content="#fffaf3">
<meta property="og:site_name" content="${BOOK_TITLE}">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(ogImage)}">
${HEAD_ASSETS}
${jsonLd.map((item) => `<script type="application/ld+json">${json(item)}</script>`).join('\n')}
</head>
<body>
${HEADER}
${body}
${FOOTER}
${MENU_SCRIPT}
</body>
</html>`;
}

const card = (post) => `<a class="post" href="/blog/${post.slug}"><div class="th" style="--c1:${post.colors[0]};--c2:${post.colors[1]}">${post.chapter}</div><div><small>From Chapter ${post.chapter} · ${post.readMinutes} min read</small><h2>${esc(post.h1)}</h2><p>${esc(post.excerpt)}</p></div></a>`;

export function renderBlogIndex(req) {
  const base = origin(req);
  const canonical = `${base}/blog`;
  const description = `Practical, biblical articles on communication, trust, conflict, money and healing in marriage, drawn from ${BOOK_TITLE} by ${AUTHOR}.`;
  return layout({
    title: 'Marriage Advice Blog: Real Problems, Biblical Solutions',
    description,
    canonical,
    ogImage: `${base}/images/mockup.png`,
    type: 'website',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Blog',
        name: `${BOOK_TITLE} Blog`,
        url: canonical,
        description,
        publisher: { '@type': 'Organization', name: 'Horizon Press' },
        blogPost: POSTS.map((p) => ({ '@type': 'BlogPosting', headline: p.h1, url: `${base}/blog/${p.slug}`, datePublished: p.date })),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${base}/` },
          { '@type': 'ListItem', position: 2, name: 'Blog', item: canonical },
        ],
      },
    ],
    body: `<main class="blog-index">
<div class="ph"><div class="eyebrow">The Journal</div><h1>Marriage Advice Blog</h1><p>Real marriage problems and biblical solutions from ${BOOK_TITLE}</p></div>
<section><div class="w"><div class="posts">${POSTS.map(card).join('')}</div></div></section>
</main>`,
  });
}

export function renderPost(req, post) {
  const base = origin(req);
  const url = `${base}/blog/${post.slug}`;
  const related = POSTS.filter((p) => p.slug !== post.slug).slice(0, 3);
  const toc = post.sections.map((s, i) => `<li><a href="#s${i + 1}">${esc(s.h2)}</a></li>`).join('');

  const sections = post.sections
    .map(
      (s, i) =>
        `<h2 id="s${i + 1}">${esc(s.h2)}</h2>${s.paras.map((p) => `<p>${p}</p>`).join('')}${s.list ? `<ul>${s.list.map((li) => `<li>${li}</li>`).join('')}</ul>` : ''}`,
    )
    .join('');

  const faq = `<h2 id="faq">Frequently asked questions</h2><div class="faq">${post.faq
    .map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`)
    .join('')}</div>`;

  const wordCount = plain(post.sections.map((s) => [...s.paras, ...(s.list || [])].join(' ')).join(' ')).split(/\s+/).length;

  return layout({
    title: post.metaTitle,
    description: post.description,
    canonical: url,
    ogImage: `${base}/images/mockup.png`,
    type: 'article',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        mainEntityOfPage: { '@type': 'WebPage', '@id': url },
        headline: post.title,
        description: post.description,
        image: [`${base}/images/mockup.png`],
        datePublished: post.date,
        dateModified: post.date,
        wordCount,
        keywords: [post.keyword, ...post.keywords].join(', '),
        inLanguage: 'en-ZA',
        author: { '@type': 'Person', name: AUTHOR },
        publisher: { '@type': 'Organization', name: 'Horizon Press' },
        isPartOf: { '@type': 'Blog', name: `${BOOK_TITLE} Blog`, url: `${base}/blog` },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: post.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${base}/` },
          { '@type': 'ListItem', position: 2, name: 'Blog', item: `${base}/blog` },
          { '@type': 'ListItem', position: 3, name: post.h1, item: url },
        ],
      },
    ],
    body: `<main>
<article class="article" itemscope itemtype="https://schema.org/BlogPosting">
<header class="ph article-head"><div class="w">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/#home">Home</a><span aria-hidden="true">/</span><a href="/blog">Blog</a><span aria-hidden="true">/</span><span>${esc(post.h1)}</span></nav>
<div class="eyebrow">From Chapter ${post.chapter}</div>
<h1 itemprop="headline">${esc(post.title)}</h1>
<p class="meta">By <span itemprop="author">${AUTHOR}</span> · <time datetime="${post.date}" itemprop="datePublished">${longDate(post.date)}</time> · ${post.readMinutes} min read</p>
</div></header>
<section class="article-body"><div class="w narrow">
<p class="lead">${esc(post.description)}</p>
<nav class="toc-box" aria-label="In this article"><b>In this article</b><ol>${toc}<li><a href="#faq">Frequently asked questions</a></li></ol></nav>
<div itemprop="articleBody">${sections}${faq}</div>
<aside class="cta-box"><img src="/images/mockup.png" alt="${BOOK_TITLE} hardcover book" width="1024" height="768" loading="lazy">
<div><h2>Go deeper with the book</h2><p>This article draws on Chapter ${post.chapter} of <strong>${BOOK_TITLE}</strong> by ${AUTHOR}, a biblical guide to building a God-centred, Christ-centred marriage that lasts a lifetime.</p><a class="btn" href="/#order">Order the book</a></div></aside>
<section class="related"><h2>Keep reading</h2><div class="posts">${related.map(card).join('')}</div></section>
</div></section>
</article>
</main>`,
  });
}

export function renderSitemap(req) {
  const base = origin(req);
  const urls = [
    { loc: `${base}/`, lastmod: '2026-12-11', priority: '1.0' },
    { loc: `${base}/blog`, lastmod: POSTS[0].date, priority: '0.8' },
    ...POSTS.map((p) => ({ loc: `${base}/blog/${p.slug}`, lastmod: p.date, priority: '0.7' })),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `<url><loc>${u.loc}</loc><lastmod>${u.lastmod}</lastmod><priority>${u.priority}</priority></url>`).join('\n')}
</urlset>`;
}

export const renderRobots = (req) => `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${origin(req)}/sitemap.xml\n`;
