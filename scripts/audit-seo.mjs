#!/usr/bin/env node
// Offline structural checks for the generated site. Run after `npm run build`.
import { readFileSync, readdirSync, existsSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, relative, dirname, sep } from 'node:path';
import { parse } from 'parse5';

const args = process.argv.slice(2);
const options = { dist: 'dist', site: 'https://fahrschule-marino.ch' };
for (let i = 0; i < args.length; i++) {
  const name = args[i].slice(2);
  if (args[i] === '--help') {
    console.log('Usage: node scripts/audit-seo.mjs [--dist dist] [--site https://example.com] [--json report.json]');
    process.exit(0);
  }
  if (!['dist', 'site', 'json'].includes(name) || !args[i + 1] || args[i + 1].startsWith('--')) {
    console.error(`Unknown or incomplete argument: ${args[i]}`);
    process.exit(2);
  }
  options[name] = args[++i];
}
const root = resolve(options.dist);
const origin = new URL(options.site).origin;
if (!existsSync(root)) {
  console.error(`Build directory missing: ${root}. Run npm run build first.`);
  process.exit(2);
}
const issues = [];
const counts = { pages: 0, indexablePages: 0, sitemapUrls: 0, links: 0, images: 0, decorativeImages: 0, structuredDataBlocks: 0 };
const issue = (severity, code, page, detail) => issues.push({ severity, code, page, detail });
const error = (code, page, detail) => issue('error', code, page, detail);
const advisory = (code, page, detail) => issue('advisory', code, page, detail);
const files = (directory) => readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
  entry.isDirectory() ? files(resolve(directory, entry.name)) : [resolve(directory, entry.name)]);
const attr = (node, name) => node.attrs?.find((item) => item.name === name)?.value;
const text = (node) => node.nodeName === '#text' ? node.value : (node.childNodes ?? []).map(text).join('');
const elements = (node) => [node, ...(node.childNodes ?? []).flatMap(elements)];
const route = (file) => `/${relative(root, file).split(sep).join('/')}`.replace(/index\.html$/, '');
const key = (pathname) => pathname.replace(/\/index\.html$/, '/').replace(/\/$/, '') || '/';
const pages = new Map(files(root).filter((file) => file.endsWith('.html')).map((file) => {
  const nodes = elements(parse(readFileSync(file, 'utf8')));
  return [file, { file, path: route(file), nodes, ids: new Set(nodes.flatMap((node) =>
    [attr(node, 'id'), node.tagName === 'a' ? attr(node, 'name') : undefined].filter(Boolean))) }];
}));
counts.pages = pages.size;
if (!pages.size) error('no-pages', '/', 'No generated HTML pages found.');

function localUrl(value, page, context) {
  try {
    const url = new URL(value, `${origin}${page}`);
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== origin || /^\/api(?:\/|$)/.test(url.pathname)) return null;
    return url;
  } catch {
    error('invalid-url', page, `${context}: ${value}`);
    return null;
  }
}
function targetFile(url) {
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { return undefined; }
  const exact = resolve(root, `.${pathname}`);
  if (exact !== root && !exact.startsWith(`${root}${sep}`)) return undefined;
  return [exact, resolve(exact, 'index.html'), `${exact}.html`].find((file) => existsSync(file) && statSync(file).isFile());
}
function checkLocal(value, page, context, fragment = false) {
  const url = localUrl(value, page, context);
  if (!url) return;
  const file = targetFile(url);
  if (!file) {
    error('missing-local-target', page, `${context}: ${value}`);
    return;
  }
  if (fragment && url.hash && pages.has(file)) {
    let id;
    try { id = decodeURIComponent(url.hash.slice(1)).split(':~:text=')[0]; } catch {
      error('invalid-fragment', page, `${context}: ${value}`);
      return;
    }
    if (id && !pages.get(file).ids.has(id)) error('missing-fragment', page, `${context}: ${value}`);
  }
}
function srcsetUrls(value) {
  // Data URLs have embedded commas; they are not local assets to verify.
  return value.match(/(?:data:[^\s]+|[^\s,]+)(?:\s+[^,]+)?/g)?.map((candidate) => candidate.trim().split(/\s+/)[0]) ?? [];
}
function checkStructuredUrls(value, page, property = '') {
  if (Array.isArray(value)) return value.forEach((entry) => checkStructuredUrls(entry, page, property));
  if (value && typeof value === 'object') return Object.entries(value).forEach(([name, entry]) => checkStructuredUrls(entry, page, name));
  if (typeof value === 'string' && (value.startsWith('/') || /^https?:\/\//.test(value))) {
    // JSON-LD @id fragments identify graph entities; they are not DOM anchor IDs.
    checkLocal(value, page, `JSON-LD ${property}`);
  }
}

for (const page of pages.values()) {
  const { path, nodes } = page;
  const tags = (tag) => nodes.filter((node) => node.tagName === tag);
  const meta = (name, attribute = 'name') => tags('meta').filter((node) => attr(node, attribute)?.toLowerCase() === name);
  const oneText = (items, code, read = text) => {
    const value = items.length === 1 ? read(items[0])?.trim() : '';
    if (!value) error(code, path, `Expected exactly one nonempty value; found ${items.length}.`);
    return value;
  };
  page.title = oneText(tags('title'), 'title');
  page.description = oneText(meta('description'), 'description', (node) => attr(node, 'content'));
  const headings = tags('h1');
  if (!headings.some((node) => text(node).trim())) error('h1', path, 'Missing a nonempty H1.');
  else if (headings.length > 1) advisory('h1-count', path, `${headings.length} H1 elements; review hierarchy and whether alternate motion/static headings are mutually exclusive.`);
  if (!attr(tags('html')[0], 'lang')?.match(/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i)) error('language', path, 'Missing or invalid html lang.');
  if (page.title && (page.title.length < 25 || page.title.length > 65)) advisory('title-length', path, `${page.title.length} characters; review search snippet fit, not a ranking threshold.`);
  if (page.description && (page.description.length < 80 || page.description.length > 165)) advisory('description-length', path, `${page.description.length} characters; search snippets vary by query and device.`);
  page.noindex = [...meta('robots'), ...meta('googlebot')].some((node) => /(?:^|[,\s])(noindex|none)(?:$|[,\s])/i.test(attr(node, 'content') ?? ''));
  if (!page.noindex) counts.indexablePages++;
  if (/\/404(?:\.html|\/)?$/.test(path) && !page.noindex) error('404-indexable', path, 'The error page must contain noindex.');
  const canonical = oneText(tags('link').filter((node) => attr(node, 'rel')?.toLowerCase().split(/\s+/).includes('canonical')), 'canonical', (node) => attr(node, 'href'));
  if (canonical) {
    try {
      const url = new URL(canonical);
      if (url.origin !== origin || url.protocol !== 'https:' || url.search || url.hash) error('canonical-url', path, `Expected an absolute HTTPS URL on ${origin} without query/fragment: ${canonical}`);
      page.canonical = key(url.pathname);
      if (page.canonical !== key(path)) error('canonical-self', path, `Canonical points to ${url.pathname}.`);
      checkLocal(canonical, path, 'Canonical');
    } catch { error('canonical-url', path, `Invalid absolute canonical: ${canonical}`); }
  }
  for (const anchor of tags('a')) {
    const href = attr(anchor, 'href');
    if (href === undefined) continue;
    counts.links++;
    checkLocal(href, path, 'Link', true);
  }
  for (const img of tags('img')) {
    counts.images++;
    if (attr(img, 'alt') === undefined) error('image-alt', path, `Missing alt: ${attr(img, 'src')}`);
    else if (!attr(img, 'alt').trim()) counts.decorativeImages++;
    if (!['width', 'height'].every((name) => /^[1-9]\d*$/.test(attr(img, name) ?? ''))) error('image-dimensions', path, `Missing positive width/height: ${attr(img, 'src')}`);
    const src = attr(img, 'src');
    if (!src?.trim() && !attr(img, 'srcset')?.trim()) error('image-src', path, 'Image has no nonempty src or srcset.');
    if (src?.trim()) checkLocal(src, path, 'Image');
  }
  for (const node of [...tags('img'), ...tags('source')]) {
    for (const src of srcsetUrls(attr(node, 'srcset') ?? '')) checkLocal(src, path, 'Image srcset');
  }
  const og = meta('og:image', 'property');
  if (!og.length || !og.some((node) => attr(node, 'content')?.trim())) error('og-image', path, 'Missing Open Graph image.');
  for (const node of [...og, ...meta('twitter:image')]) {
    if (attr(node, 'content')) checkLocal(attr(node, 'content'), path, 'Social image');
  }
  for (const script of tags('script').filter((node) => attr(node, 'type')?.toLowerCase() === 'application/ld+json')) {
    counts.structuredDataBlocks++;
    try {
      const data = JSON.parse(text(script));
      if (!data || typeof data !== 'object') error('json-ld-shape', path, 'JSON-LD must be an object or array.');
      else checkStructuredUrls(data, path);
    } catch (err) { error('json-ld-parse', path, err.message); }
  }
}

const sitemapPaths = new Set();
const seenSitemaps = new Set();
const decodeXml = (value) => value.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
function readSitemap(file) {
  if (seenSitemaps.has(file)) return;
  seenSitemaps.add(file);
  const xml = readFileSync(file, 'utf8');
  const isIndex = /<sitemapindex\b/.test(xml);
  if (!isIndex && !/<urlset\b/.test(xml)) error('sitemap-format', route(file), 'Expected sitemapindex or urlset.');
  for (const match of xml.matchAll(/<loc\b[^>]*>([\s\S]*?)<\/loc>/g)) {
    const value = decodeXml(match[1].trim());
    const url = localUrl(value, '/', 'Sitemap');
    if (!url || !/^https:\/\//.test(value)) { error('sitemap-url', route(file), `Expected absolute local HTTPS URL: ${value}`); continue; }
    const target = targetFile(url);
    if (!target) { error('sitemap-target', route(file), `Missing target: ${value}`); continue; }
    if (isIndex) { readSitemap(target); continue; }
    const path = key(url.pathname);
    if (sitemapPaths.has(path)) error('sitemap-duplicate', route(file), value);
    sitemapPaths.add(path);
    const page = pages.get(target);
    if (!page) error('sitemap-not-page', route(file), value);
    else if (page.noindex) error('sitemap-noindex', page.path, 'Noindex page is included in the sitemap.');
    else if (page.canonical !== path) error('sitemap-noncanonical', page.path, value);
  }
}
const sitemap = ['sitemap-index.xml', 'sitemap.xml', 'sitemap-0.xml'].map((name) => resolve(root, name)).find(existsSync);
if (!sitemap) error('sitemap-missing', '/', 'No sitemap found in build output.');
else readSitemap(sitemap);
counts.sitemapUrls = sitemapPaths.size;
for (const page of pages.values()) {
  if (!page.noindex && !sitemapPaths.has(page.canonical ?? key(page.path))) error('sitemap-omission', page.path, 'Indexable page is absent from the sitemap.');
}
for (const field of ['title', 'description']) {
  const values = new Map();
  for (const page of pages.values()) {
    if (!page.noindex && page[field]) values.set(page[field], [...(values.get(page[field]) ?? []), page.path]);
  }
  for (const [value, paths] of values) if (paths.length > 1) advisory(`duplicate-${field}`, paths.join(', '), value);
}

const errors = issues.filter((item) => item.severity === 'error');
const advisories = issues.filter((item) => item.severity === 'advisory');
const report = { generatedAt: new Date().toISOString(), dist: root, site: origin, counts, errors: errors.length, advisories: advisories.length, issues };
console.log(`SEO audit: ${counts.pages} pages, ${counts.indexablePages} indexable, ${counts.sitemapUrls} sitemap URLs, ${counts.links} links, ${counts.images} images, ${counts.structuredDataBlocks} JSON-LD blocks.`);
console.log(`${errors.length} errors; ${advisories.length} advisories. Empty alt on ${counts.decorativeImages} images is allowed for decorative content.`);
const groups = new Map();
for (const item of issues) {
  const group = `${item.severity.toUpperCase()} ${item.code}`;
  groups.set(group, [...(groups.get(group) ?? []), item]);
}
for (const [group, items] of groups) {
  console.log(`\n${group} (${items.length})`);
  for (const item of items.slice(0, 5)) console.log(`  ${item.page}: ${item.detail}`);
  if (items.length > 5) console.log(`  … ${items.length - 5} more; use --json for the full report.`);
}
if (options.json) {
  const output = resolve(options.json);
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`\nJSON report: ${output}`);
}
console.log('\nThis checks built HTML contracts offline; it does not measure rankings, content quality, HTTP headers or live Core Web Vitals.');
process.exitCode = errors.length ? 1 : 0;
