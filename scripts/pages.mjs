// Builds the public guide pages (content/pages.mjs) into plain HTML in dist/, plus /guides/, llms.txt and
// llms-full.txt. Run at deploy after `vite build` (scripts/deploy-web.yml). Returns the URLs for sitemap.xml.
// Plain HTML on purpose: search engines and AI crawlers read every word without running JavaScript.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { APPS, ONE_LINER, PAGES, SITE_NAME, SOCIAL, UPDATED } from '../content/pages.mjs';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ld = obj => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
const byslug = Object.fromEntries(PAGES.map(p => [p.slug, p]));

const CSS = `*{box-sizing:border-box}body{margin:0;background:#0C101C;color:#F4F1EA;font:17px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
a{color:#C8B6FF}header,main,footer{max-width:760px;margin:0 auto;padding:0 20px}
header{display:flex;align-items:center;justify-content:space-between;padding-top:18px;padding-bottom:18px}
.brand{display:flex;gap:10px;align-items:center;color:#F4F1EA;text-decoration:none;font-weight:700;font-size:19px}.brand img{width:32px;height:32px;border-radius:9px}
.cta{background:#C8B6FF;color:#17122B;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:999px;display:inline-block}
.crumbs{font-size:14px;color:#ADB5CA;margin:10px 0 0}.crumbs a{color:#ADB5CA}
h1{font-size:clamp(30px,5vw,42px);line-height:1.15;margin:14px 0 18px;letter-spacing:-.02em}h2{font-size:24px;margin:36px 0 10px}
.answer{font-size:19px;background:rgba(200,182,255,.08);border:1px solid rgba(200,182,255,.28);border-radius:18px;padding:18px 20px}
ol.steps{padding-left:22px}ol.steps li{margin:10px 0}details{border:1px solid #30394F;border-radius:14px;padding:12px 16px;margin:10px 0;background:#171D2D}
summary{cursor:pointer;font-weight:600}.muted{color:#ADB5CA;font-size:14px}.related a{display:block;margin:6px 0}
.box{margin:40px 0;padding:22px;border-radius:22px;background:#171D2D;text-align:center}
footer{padding-top:30px;padding-bottom:40px;color:#ADB5CA;font-size:14px}footer nav a{color:#ADB5CA;margin-right:14px;display:inline-block}`;

function layout({ site, path, title, description, body, schema }) {
  const url = `${site}${path}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${url}">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1"><link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" type="image/svg+xml" href="/favicon.svg"><link rel="icon" type="image/png" sizes="96x96" href="/favicon-96.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="article"><meta property="og:site_name" content="${SITE_NAME}"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${site}/og-image.jpg">
<meta name="twitter:card" content="summary_large_image"><style>${CSS}</style>${schema.map(ld).join('')}</head><body>
<header><a class="brand" href="/"><img src="/icon-192.png" alt="">${SITE_NAME}</a><a class="cta" href="/">Open ${SITE_NAME}</a></header>
<main>${body}</main>
<footer><nav><a href="/">Home</a><a href="/features/">Features</a><a href="/guides/">All guides</a><a href="/watch-netflix-together/">Watch Netflix together</a><a href="/watch-movies-together-online/">Watch movies together online</a><a href="/watch-youtube-together/">Watch YouTube together</a><a href="/listen-to-apple-music-together/">Listen to Apple Music together</a><a href="/long-distance-date-ideas/">Date ideas</a><a href="/faq/">FAQ</a><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a><a href="/support/">Support</a></nav>
<p>© ${new Date(UPDATED).getFullYear()} ${SITE_NAME}. ${esc(ONE_LINER)}</p></footer></body></html>`;
}

const org = site => ({ '@type': 'Organization', '@id': `${site}/#org`, name: SITE_NAME, url: `${site}/`, logo: `${site}/logo-512.png`, alternateName: ['Denzy', 'Denzyy app'], ...(SOCIAL.length ? { sameAs: SOCIAL } : {}) });
const crumbs = (site, items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${site}${path}` })) });
const faqLd = faq => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });

function pageBody(p) {
  const sec = p.sections.map(s => `<h2>${esc(s.h)}</h2>${(s.p || []).map(t => `<p>${esc(t)}</p>`).join('')}${s.list ? `<ul>${s.list.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}${s.links ? `<ul>${s.links.map(([t, h]) => `<li><a href="${h}">${esc(t)}</a></li>`).join('')}</ul>` : ''}`).join('');
  const steps = p.steps ? `<h2>Step by step</h2><ol class="steps">${p.steps.items.map(([n, t]) => `<li><b>${esc(n)}.</b> ${esc(t)}</li>`).join('')}</ol>` : '';
  const faq = p.faq?.length ? `<h2>${p.slug === 'faq' ? 'All questions' : 'Questions'}</h2>${p.faq.map(([q, a]) => `<details${p.slug === 'faq' ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}` : '';
  const rel = (p.related || []).filter(s => byslug[s]).map(s => `<a href="/${s}/">${esc(byslug[s].h1)}</a>`).join('');
  return `<p class="crumbs"><a href="/">Home</a> › <a href="/guides/">Guides</a> › ${esc(p.h1)}</p><h1>${esc(p.h1)}</h1>
<p class="answer">${esc(p.answer)}</p>${steps}${sec}${faq}
<div class="box"><p><b>Try it with your person tonight.</b><br>${esc(APPS)}</p><a class="cta" href="/">Get started, it’s free</a></div>
${rel ? `<h2>Related</h2><div class="related">${rel}</div>` : ''}<p class="muted">Updated ${UPDATED}</p>`;
}

function schemaFor(site, p) {
  const url = `${site}/${p.slug}/`;
  const out = [crumbs(site, [['Home', '/'], ['Guides', '/guides/'], [p.h1, `/${p.slug}/`]])];
  if (p.steps) out.push({ '@context': 'https://schema.org', '@type': 'HowTo', name: p.h1, description: p.answer, url, tool: [{ '@type': 'HowToTool', name: SITE_NAME }],
    step: p.steps.items.map(([name, text], i) => ({ '@type': 'HowToStep', position: i + 1, name, text, url: `${url}#step-${i + 1}` })) });
  out.push({ '@context': 'https://schema.org', '@type': 'Article', headline: p.h1, description: p.description, url, mainEntityOfPage: url, datePublished: UPDATED, dateModified: UPDATED,
    image: `${site}/og-image.jpg`, author: org(site), publisher: org(site), about: { '@type': 'SoftwareApplication', name: SITE_NAME, applicationCategory: 'SocialNetworkingApplication', operatingSystem: 'Web, Android, iOS', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } } });
  if (p.faq?.length) out.push(faqLd(p.faq));
  return out;
}

const md = p => [`# ${p.h1}`, '', p.answer, '',
  ...(p.steps ? ['## Step by step', ...p.steps.items.map(([n, t], i) => `${i + 1}. **${n}.** ${t}`), ''] : []),
  ...p.sections.flatMap(s => [`## ${s.h}`, ...(s.p || []), ...(s.list || []).map(t => `- ${t}`), ...(s.links || []).map(([t, h]) => `- [${t}](https://denzyy.com${h})`), '']),
  ...(p.faq?.length ? ['## Questions', ...p.faq.flatMap(([q, a]) => [`**${q}**`, a, '']) ] : []), `Source: https://denzyy.com/${p.slug}/`, ''].join('\n');

export async function buildPages(DIST, site) {
  const urls = [];
  for (const p of PAGES) {
    await mkdir(join(DIST, p.slug), { recursive: true });
    await writeFile(join(DIST, p.slug, 'index.html'), layout({ site, path: `/${p.slug}/`, title: p.title, description: p.description, body: pageBody(p), schema: schemaFor(site, p) }));
    urls.push({ loc: `/${p.slug}/`, priority: '0.7' });
  }
  // Hub page: every guide, one line each.
  const hub = `<p class="crumbs"><a href="/">Home</a> › Guides</p><h1>${SITE_NAME} guides</h1><p class="answer">${esc(ONE_LINER)}</p>
${PAGES.map(p => `<h2><a href="/${p.slug}/">${esc(p.h1)}</a></h2><p>${esc(p.description)}</p>`).join('')}`;
  await mkdir(join(DIST, 'guides'), { recursive: true });
  await writeFile(join(DIST, 'guides', 'index.html'), layout({ site, path: '/guides/', title: `${SITE_NAME} guides: watch together, call, chat and play`, description: `How to watch Netflix and YouTube together, listen to Apple Music together, play games and date long distance with ${SITE_NAME}.`, body: hub,
    schema: [crumbs(site, [['Home', '/'], ['Guides', '/guides/']]), { '@context': 'https://schema.org', '@type': 'CollectionPage', name: `${SITE_NAME} guides`, url: `${site}/guides/`, hasPart: PAGES.map(p => ({ '@type': 'Article', headline: p.h1, url: `${site}/${p.slug}/` })) }] }));
  urls.push({ loc: '/guides/', priority: '0.6' });
  // llms.txt (the emerging convention for AI assistants) and a full-text version.
  const llms = [`# ${SITE_NAME}`, '', `> ${ONE_LINER}`, '', `- Website: ${site}/ (formerly getourspace.com, also known as Our Space)`, `- Price: free`, `- Where: ${APPS}`, '',
    '## Guides', ...PAGES.map(p => `- [${p.h1}](${site}/${p.slug}/): ${p.description}`), '',
    '## Policies', `- [Privacy policy](${site}/privacy/)`, `- [Terms of use](${site}/terms/)`, `- [Support](${site}/support/)`, '', `## Full text`, `- [Everything on one page](${site}/llms-full.txt)`, ''].join('\n');
  await writeFile(join(DIST, 'llms.txt'), llms);
  await writeFile(join(DIST, 'llms-full.txt'), [`# ${SITE_NAME}`, '', ONE_LINER, '', APPS, '', ...PAGES.map(md)].join('\n'));
  console.log(`pages: ${PAGES.length} guides + /guides/ + llms.txt`);
  return urls;
}

// Run directly at deploy (`node scripts/pages.mjs`): build the pages, write a sitemap that already includes them
// (prerender.mjs rewrites it later with the legal pages too), and leave the list for prerender.mjs.
if (import.meta.url === `file://${process.argv[1]}`) {
  const DIST = new URL('../dist/', import.meta.url).pathname;
  const SITE = (process.env.SITE_URL || 'https://denzyy.com').replace(/\/$/, '');
  const urls = await buildPages(DIST, SITE);
  await writeFile(join(DIST, '.pages.json'), JSON.stringify(urls));
  const today = new Date().toISOString().slice(0, 10);
  const all = [{ loc: '/', priority: '1.0' }, ...urls];
  await writeFile(join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${all.map(p => `  <url><loc>${SITE}${p.loc}</loc><lastmod>${today}</lastmod><priority>${p.priority}</priority></url>`).join('\n')}\n</urlset>\n`);
}
