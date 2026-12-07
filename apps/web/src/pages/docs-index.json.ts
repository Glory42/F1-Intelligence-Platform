import type { APIRoute } from 'astro';
import { getCollection, render } from 'astro:content';

// Prerendered: the docs search fetches one static JSON, no Worker request.
export const prerender = true;

let cached: string | null = null;
let pending: Promise<string> | null = null;

const respond = (body: string) => new Response(body, { headers: { 'Content-Type': 'application/json' } });

async function build(): Promise<string> {
  const docs = (await getCollection('docs')).sort((a, b) => (a.data.order ?? 99) - (b.data.order ?? 99));
  const entries = [];
  for (const doc of docs) {
    entries.push({ slug: doc.id, docTitle: doc.data.title, heading: doc.data.title, anchor: '', depth: 1 });
    const { headings } = await render(doc);
    for (const heading of headings) {
      if (heading.depth > 3) continue;
      entries.push({ slug: doc.id, docTitle: doc.data.title, heading: heading.text, anchor: heading.slug, depth: heading.depth });
    }
  }
  cached = JSON.stringify(entries);
  return cached;
}

export const GET: APIRoute = async () => {
  // Dev reruns this endpoint; render once per process and share one build across concurrent searches.
  if (cached) return respond(cached);
  pending ??= build().then((body) => (cached = body));
  return respond(await pending);
};
