import type { ClassifiedQuery } from './types.ts';

const DOI_PREFIX_RE = /^(?:https?:\/\/(?:dx\.)?doi\.org\/|(?:dx\.)?doi\.org\/|doi:\s*)/i;
const DOI_VALID_RE = /^10\.\d{4,9}\/\S+$/i;

export function normalizeDoi(raw: string): string | null {
  if (!raw) return null;
  let cleaned = raw.trim().replace(DOI_PREFIX_RE, '').trim();
  if (!cleaned) return null;

  try {
    cleaned = decodeURIComponent(cleaned);
  } catch {
    // Keep original string if percent-encoding is malformed
  }

  cleaned = cleaned.replace(/[.,;)\]]+$/, '').trim();
  if (!DOI_VALID_RE.test(cleaned)) return null;
  return cleaned.toLowerCase();
}

export function classifyQuery(input: string): ClassifiedQuery {
  const trimmed = input.trim();
  if (!trimmed) {
    return { type: 'text', value: '' };
  }

  const doi = normalizeDoi(trimmed);
  if (doi) {
    return { type: 'doi', value: doi };
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return { type: 'url', value: parsed.toString() };
      }
    } catch {
      // Fallback to text if URL parsing fails
    }
  }

  return {
    type: 'text',
    value: trimmed.replace(/\s+/g, ' '),
  };
}
