export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000; // Earth mean radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

const STOPWORDS = new Set([
  'the',
  'a',
  'an',
  'and',
  'or',
  'in',
  'on',
  'at',
  'to',
  'for',
  'of',
  'with',
  'from',
  'by',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'this',
  'that',
  'these',
  'those',
  'near',
  'around',
  'please',
  'since',
  'days',
  'day',
  'issue',
  'problem',
  'complaint',
  'prototype',
  'sample',
  'और',
  'या',
  'में',
  'पर',
  'से',
  'को',
  'का',
  'की',
  'के',
  'है',
  'हैं',
  'था',
  'थे',
  'यह',
  'वह',
  'पास',
  'कृपया',
  'समस्या',
  'शिकायत',
]);

function stemToken(token: string): string {
  if (/^[a-z]+$/.test(token) && token.length > 4) {
    if (token.endsWith('ing')) return token.slice(0, -3);
    if (token.endsWith('ed')) return token.slice(0, -2);
    if (token.endsWith('es')) return token.slice(0, -2);
    if (token.endsWith('s')) return token.slice(0, -1);
  }
  return token;
}

export function tokenizeComplaintText(text: string): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .map((t) => stemToken(t.trim()))
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
  return Array.from(new Set(cleaned));
}

function charTrigrams(text: string): Set<string> {
  const norm = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  const grams = new Set<string>();
  if (norm.length < 3) {
    if (norm) grams.add(norm);
    return grams;
  }
  for (let i = 0; i <= norm.length - 3; i += 1) {
    grams.add(norm.slice(i, i + 3));
  }
  return grams;
}

export interface TextSimilarityResult {
  score: number; // 0..1
  matchedTerms: string[];
}

export function computeComplaintTextSimilarity(textA: string, textB: string): TextSimilarityResult {
  const tokensA = tokenizeComplaintText(textA);
  const tokensB = tokenizeComplaintText(textB);

  if (tokensA.length === 0 || tokensB.length === 0) {
    return { score: 0, matchedTerms: [] };
  }

  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  const matchedTerms = tokensA.filter((t) => setB.has(t));

  const unionSize = new Set([...tokensA, ...tokensB]).size;
  const jaccard = unionSize > 0 ? matchedTerms.length / unionSize : 0;
  const overlapCoeff = Math.min(setA.size, setB.size) > 0 ? matchedTerms.length / Math.min(setA.size, setB.size) : 0;

  const gramsA = charTrigrams(textA);
  const gramsB = charTrigrams(textB);
  let gramInter = 0;
  for (const g of gramsA) {
    if (gramsB.has(g)) gramInter += 1;
  }
  const dice = gramsA.size + gramsB.size > 0 ? (2 * gramInter) / (gramsA.size + gramsB.size) : 0;

  const combined = Number((0.45 * overlapCoeff + 0.35 * jaccard + 0.2 * dice).toFixed(3));
  return { score: combined, matchedTerms };
}

export function isDuplicateComplaintCandidate(params: {
  categoryA: string;
  categoryB: string;
  latA: number | null;
  lngA: number | null;
  latB: number | null;
  lngB: number | null;
  textA: string;
  textB: string;
  maxDistanceMeters?: number;
}): {
  isCandidate: boolean;
  distanceMeters: number;
  similarityScore: number;
  matchedTerms: string[];
} {
  const maxDist = params.maxDistanceMeters ?? 200;
  if (
    params.categoryA !== params.categoryB ||
    typeof params.latA !== 'number' ||
    typeof params.lngA !== 'number' ||
    typeof params.latB !== 'number' ||
    typeof params.lngB !== 'number'
  ) {
    return { isCandidate: false, distanceMeters: Infinity, similarityScore: 0, matchedTerms: [] };
  }

  const distanceMeters = haversineDistanceMeters(params.latA, params.lngA, params.latB, params.lngB);
  if (distanceMeters > maxDist) {
    return { isCandidate: false, distanceMeters, similarityScore: 0, matchedTerms: [] };
  }

  const sim = computeComplaintTextSimilarity(params.textA, params.textB);
  const isCandidate = sim.score >= 0.22 || sim.matchedTerms.length >= 2;
  return {
    isCandidate,
    distanceMeters,
    similarityScore: sim.score,
    matchedTerms: sim.matchedTerms,
  };
}
