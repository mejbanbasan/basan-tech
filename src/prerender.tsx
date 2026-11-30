import { prerenderToNodeStream } from 'react-dom/static';
import App, { getPageMetadata, getRouteFromLocation } from './App';

export async function renderPage(pathname: string) {
  const route = getRouteFromLocation(pathname);
  const metadata = getPageMetadata(route.page, route.serviceId, route.articleSlug);
  const { prelude } = await prerenderToNodeStream(<App initialPath={pathname} />);
  const chunks: Buffer[] = [];
  for await (const chunk of prelude) chunks.push(Buffer.from(chunk));
  return { ...metadata, markup: Buffer.concat(chunks).toString('utf-8') };
}
