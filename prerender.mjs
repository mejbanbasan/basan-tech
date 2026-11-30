import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';

const dist = resolve('dist');
const serverBuild = await mkdtemp(resolve('.prerender-'));
const escapeHtml = (value) => value.replace(/[&<>"']/g, (ch) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[ch]);

try {
  await build({
    build: {
      ssr: 'src/prerender.tsx',
      outDir: serverBuild,
      rollupOptions: { output: { entryFileNames: 'prerender.js' } }
    }
  });
  const { renderPage } = await import(pathToFileURL(resolve(serverBuild, 'prerender.js')));
  const template = await readFile(resolve(dist, 'index.html'), 'utf-8');
  const sitemap = await readFile(resolve(dist, 'sitemap.xml'), 'utf-8');
  const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]).pathname);
  if (!paths.includes('/')) throw new Error('Sitemap is missing the homepage');

  for (const pathname of paths) {
    const { pageTitle, metaDescription, canonicalUrl, breadcrumbs, markup } = await renderPage(pathname);
    if (new URL(canonicalUrl).pathname !== pathname || !markup.includes('<h1')) {
      throw new Error(`Invalid pre-rendered route: ${pathname}`);
    }
    const breadcrumbJson = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbs.map(({ name, url }, index) => ({
        '@type': 'ListItem', position: index + 1, name, item: url
      }))
    }).replaceAll('<', '\\u003c');

    const pageTemplate = pathname === '/' || pathname === '/services' ? template : template.replace(
      /(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/,
      (_, open, content, close) => {
        const schema = JSON.parse(content);
        schema['@graph'] = schema['@graph'].filter((item) => item['@type'] !== 'FAQPage');
        return open + JSON.stringify(schema).replaceAll('<', '\\u003c') + close;
      }
    );
    const html = pageTemplate
      .replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtml(pageTitle)}</title>`)
      .replace(/(<meta (?:name|property)="(?:description|og:title|og:description|og:url|twitter:title|twitter:description)" content=")[^"]*/g, (match, prefix) => {
        const value = prefix.includes('title') ? pageTitle : prefix.includes('og:url') ? canonicalUrl : metaDescription;
        return prefix + escapeHtml(value);
      })
      .replace(/(<link rel="canonical" href=")[^"]*/, (_, prefix) => prefix + escapeHtml(canonicalUrl))
      .replace('</head>', () => `<script id="schema-breadcrumb" type="application/ld+json">${breadcrumbJson}</script></head>`)
      .replace('<div id="root"></div>', () => `<div id="root">${markup}</div>`);

    const file = resolve(dist, pathname === '/' ? 'index.html' : `.${pathname}.html`);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, html);
  }
  console.log(`Pre-rendered ${paths.length} pages from the sitemap.`);
} finally {
  await rm(serverBuild, { recursive: true, force: true });
}
