import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';

// Prerendered: the search palette fetches a static JSON from Pages, no Worker request.
export const prerender = true;

export const GET: APIRoute = async () => {
  const docs = (await getCollection('docs'))
    .sort((a, b) => (a.data.order ?? 99) - (b.data.order ?? 99))
    .map((entry) => ({ slug: entry.id, title: entry.data.title, description: entry.data.description }));
  return new Response(JSON.stringify(docs), { headers: { 'Content-Type': 'application/json' } });
};
