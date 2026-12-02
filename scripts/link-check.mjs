// Link check: crawls the site from / and from every sitemap URL, reads the
// server-rendered HTML, and reports broken internal links, links that redirect,
// missing #fragment targets, broken images, icons and share images, broken
// external links, and sitemap problems (an indexable page missing, or a listed
// page that is not 200, is noindex or has another canonical).
// Read-only: plain GET/HEAD requests, no JavaScript, so it writes no analytics
// events. Links that only the browser renders (payment window, shared poem
// pages) are not seen; check those in the source.
// Usage: node scripts/link-check.mjs [base URL, default https://sintgpt.com] [--json]
// Exit code 1 when there is a problem.
const BASE = (process.argv.slice(2).find(a => !a.startsWith('--')) ?? 'https://sintgpt.com').replace(/\/$/, '');
const UA = 'Mozilla/5.0 (compatible; link-check)';
const host = new URL(BASE).host;

const pages = new Map(); // path -> { status, ids:Set, location }
const refs = []; // { from, url, kind, text }
const queue = ['/'];
const seen = new Set(queue);

const decode = s => s.replace(/&amp;/g, '&').replace(/&#x2F;/g, '/').replace(/&quot;/g, '"');

async function fetchPage(path) {
  const res = await fetch(BASE + path, { redirect: 'manual', headers: { 'user-agent': UA, accept: 'text/html' } });
  const type = res.headers.get('content-type') ?? '';
  const body = type.includes('html') ? await res.text() : '';
  return { status: res.status, location: res.headers.get('location'), body, type };
}

const sitemap = await (await fetch(BASE + '/sitemap.xml', { headers: { 'user-agent': UA } })).text();
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
for (const u of sitemapUrls) {
  const p = new URL(u).pathname;
  if (!seen.has(p)) { seen.add(p); queue.push(p); }
}

while (queue.length) {
  const batch = queue.splice(0, 4);
  await Promise.all(batch.map(async path => {
    const r = await fetchPage(path);
    const ids = new Set([...r.body.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
    const noindex = /<meta[^>]+name="robots"[^>]+noindex/i.test(r.body);
    const canonical = r.body.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/)?.[1];
    pages.set(path, { status: r.status, location: r.location, ids, noindex, canonical });
    if (!r.body) return;
    const add = (url, kind, text = '') => refs.push({ from: path, url: decode(url), kind, text: text.trim().slice(0, 60) });
    for (const m of r.body.matchAll(/<a\b[^>]*?\shref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)) add(m[1], 'a', m[2].replace(/<[^>]+>/g, ''));
    for (const m of r.body.matchAll(/<img\b[^>]*?\ssrc="([^"]+)"/g)) add(m[1], 'img');
    for (const m of r.body.matchAll(/\ssrcset="([^"]+)"/g)) for (const part of m[1].split(',')) add(part.trim().split(/\s+/)[0], 'srcset');
    for (const m of r.body.matchAll(/<meta[^>]+(?:property|name)="(?:og:image|twitter:image)"[^>]+content="([^"]+)"/g)) add(m[1], 'og');
    for (const m of r.body.matchAll(/<link[^>]+rel="(?:icon|apple-touch-icon|manifest|canonical)"[^>]+href="([^"]+)"/g)) add(m[1], 'link');
    for (const m of r.body.matchAll(/<(?:source|video)\b[^>]*?\ssrc="([^"]+)"/g)) add(m[1], 'media');
    for (const ref of refs.filter(x => x.from === path && x.kind === 'a')) {
      let u;
      try { u = new URL(ref.url, BASE + path); } catch { continue; }
      if (u.host !== host) continue;
      if (/\.(png|jpe?g|webp|svg|pdf|txt|xml|json|ico|mp4|webm)$/.test(u.pathname)) continue;
      if (u.pathname.startsWith('/api/') || u.pathname === '/mcp') continue;
      if (!seen.has(u.pathname)) { seen.add(u.pathname); queue.push(u.pathname); }
    }
  }));
}

// Check every non-page internal URL (assets) and every external URL once.
const status = new Map();
async function check(url) {
  if (status.has(url)) return status.get(url);
  const p = (async () => {
    try {
      let res = await fetch(url, { method: 'HEAD', redirect: 'manual', headers: { 'user-agent': UA } });
      if ([403, 405, 501].includes(res.status)) res = await fetch(url, { redirect: 'manual', headers: { 'user-agent': UA } });
      return { status: res.status, location: res.headers.get('location') };
    } catch (e) { return { status: 0, error: String(e.cause?.code ?? e.message) }; }
  })();
  status.set(url, p);
  return p;
}

const problems = [];
const external = new Map();
for (const ref of refs) {
  if (/^(mailto:|tel:|javascript:|data:)/.test(ref.url) || ref.url === '' ) continue;
  let u;
  try { u = new URL(ref.url, BASE + ref.from); } catch { problems.push({ ...ref, problem: 'bad url' }); continue; }
  if (u.host !== host) {
    if (u.host === 'www.' + host) problems.push({ ...ref, problem: 'www link' });
    if (!external.has(u.href)) external.set(u.href, []);
    external.get(u.href).push(ref.from);
    continue;
  }
  const page = pages.get(u.pathname);
  if (page) {
    if (page.status >= 300 && page.status < 400) problems.push({ ...ref, problem: `redirect ${page.status} -> ${page.location}` });
    else if (page.status >= 400) problems.push({ ...ref, problem: `status ${page.status}` });
    const frag = u.hash.slice(1).split('?')[0];
    if (frag && page.status === 200 && !page.ids.has(decodeURIComponent(frag))) problems.push({ ...ref, problem: `missing #${frag}` });
  } else {
    const r = await check(u.href);
    if (r.status !== 200 && r.status !== 204) problems.push({ ...ref, problem: `status ${r.status}${r.location ? ' -> ' + r.location : ''}` });
  }
}

const extProblems = [];
await Promise.all([...external.keys()].map(async url => {
  const r = await check(url);
  if (r.status < 200 || r.status >= 300) extProblems.push({ url, ...r, from: [...new Set(external.get(url))] });
}));

const sitemapPaths = new Set(sitemapUrls.map(u => new URL(u).pathname));
const crawledOk = [...pages].filter(([, p]) => p.status === 200).map(([path, p]) => ({ path, noindex: p.noindex, canonical: p.canonical }));
const result = {
  crawled: pages.size,
  refs: refs.length,
  problems,
  externalChecked: external.size,
  extProblems,
  notOk: [...pages].filter(([, p]) => p.status !== 200).map(([path, p]) => ({ path, status: p.status, location: p.location })),
  indexableNotInSitemap: crawledOk.filter(p => !p.noindex && !sitemapPaths.has(p.path)).map(p => p.path),
  sitemapNoindexOrOther: [...sitemapPaths].filter(p => { const x = pages.get(p); return !x || x.status !== 200 || x.noindex || (x.canonical && new URL(x.canonical).pathname !== p); }),
};

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(result, null, 2));
} else {
  console.log(`${BASE}: ${result.crawled} pages, ${result.refs} links and files, ${result.externalChecked} external links`);
  const grouped = new Map();
  for (const p of problems) {
    const key = `${p.problem}  ${p.url}`;
    grouped.set(key, [...(grouped.get(key) ?? []), p.from]);
  }
  for (const [key, from] of grouped) console.log(`  BROKEN  ${key}\n          on ${[...new Set(from)].join(', ')}`);
  for (const p of extProblems) console.log(`  EXTERNAL ${p.status}${p.error ? ' ' + p.error : ''}  ${p.url}\n          on ${p.from.join(', ')}`);
  for (const p of result.notOk) console.log(`  PAGE    ${p.status}  ${p.path}${p.location ? ' -> ' + p.location : ''}`);
  for (const p of result.indexableNotInSitemap) console.log(`  SITEMAP missing: ${p}`);
  for (const p of result.sitemapNoindexOrOther) console.log(`  SITEMAP should not list: ${p} (not 200, noindex or another canonical)`);
}
const failed = problems.length + extProblems.length + result.notOk.length
  + result.indexableNotInSitemap.length + result.sitemapNoindexOrOther.length;
if (!process.argv.includes('--json')) console.log(failed ? `${failed} problem(s)` : 'No problems');
process.exitCode = failed ? 1 : 0;
