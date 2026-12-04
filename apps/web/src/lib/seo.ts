const LIMIT = 155;

// Search results truncate around 155–160 characters; end on a word boundary instead of mid-word.
export function describe(...parts: Array<string | number | null | undefined>): string {
  const text = parts.filter((part) => part !== null && part !== undefined && part !== '').join(' ').replace(/\s+/g, ' ').trim();
  if (text.length <= LIMIT) return text;
  const cut = text.slice(0, LIMIT - 1);
  const boundary = cut.lastIndexOf(' ');
  return `${cut.slice(0, boundary > 40 ? boundary : cut.length).trimEnd()}…`;
}
