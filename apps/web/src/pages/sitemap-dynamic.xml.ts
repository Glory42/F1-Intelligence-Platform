import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { loadSitemapSources, renderUrlset, sitemapPaths } from '@/lib/sitemap';

export const GET: APIRoute = async ({ site, url }) => {
  const [sources, docs] = await Promise.all([loadSitemapSources(), getCollection('docs')]);
  const entries = [
    ...sitemapPaths(sources),
    ...docs.map((entry) => ({ path: `/docs/${entry.id}` })),
  ];
  const body = renderUrlset(site ?? url, entries);
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
