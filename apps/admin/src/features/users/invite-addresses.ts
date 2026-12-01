// Saisie en lot des adresses de testeurs : une par ligne, ou séparées par des
// virgules, points-virgules ou espaces (copier-coller d'un tableur ou d'un
// courriel). Le serveur revalide chaque adresse.

const ADDRESS = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface ParsedAddresses {
  /** Adresses valides, en minuscules, sans doublon, dans l'ordre saisi. */
  valid: string[];
  /** Fragments refusés, tels que saisis. */
  invalid: string[];
}

export function parseAddresses(raw: string): ParsedAddresses {
  const seen = new Set<string>();
  const valid: string[] = [];
  const invalid: string[] = [];
  for (const piece of raw.split(/[\s,;]+/)) {
    const candidate = piece.replace(/^<|>$/g, "").trim();
    if (!candidate) continue;
    const address = candidate.toLowerCase();
    if (!ADDRESS.test(address)) invalid.push(candidate);
    else if (!seen.has(address)) {
      seen.add(address);
      valid.push(address);
    }
  }
  return { valid, invalid };
}
