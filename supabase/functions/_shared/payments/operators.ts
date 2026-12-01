// Choix de l'opérateur Mobile Money d'après le numéro du payeur ou du
// bénéficiaire (1er décembre 2026, préparation Airtel Money + Moov Money).
// La table des préfixes vit dans la configuration (PAYMENT_OPERATOR_PREFIXES,
// JSON), pas dans le code ; les valeurs par défaut sont À CONFIRMER auprès
// de chaque opérateur avant tout paiement réel.

export type Operator = "airtel" | "moov";

export type PrefixTable = Record<Operator, string[]>;

/** Numérotation gabonaise à 9 chiffres (07… Airtel, 06… Moov) — à confirmer. */
export const DEFAULT_PREFIXES: PrefixTable = {
  airtel: ["074", "076", "077"],
  moov: ["060", "062", "065", "066"],
};

/** Numéro national à 9 chiffres : retire « + », espaces et indicatif 241. */
export function nationalNumber(msisdn: string): string {
  const digits = msisdn.replace(/[^0-9]/g, "");
  if (digits.startsWith("241") && digits.length === 12) return digits.slice(3);
  if (digits.length === 8) return `0${digits}`; // ancien format sans 0 initial
  return digits;
}

/** Opérateur du numéro, ou null s'il n'est couvert par aucun préfixe. */
export function operatorFor(msisdn: string, table: PrefixTable = DEFAULT_PREFIXES): Operator | null {
  const national = nationalNumber(msisdn);
  for (const op of Object.keys(table) as Operator[]) {
    if (table[op].some((prefix) => national.startsWith(prefix))) return op;
  }
  return null;
}

/** Lit la table depuis la configuration ; repli sur les valeurs par défaut. */
export function prefixTableFrom(raw: string | undefined): PrefixTable {
  if (!raw) return DEFAULT_PREFIXES;
  try {
    const parsed = JSON.parse(raw) as Partial<PrefixTable>;
    return {
      airtel: Array.isArray(parsed.airtel) ? parsed.airtel.map(String) : DEFAULT_PREFIXES.airtel,
      moov: Array.isArray(parsed.moov) ? parsed.moov.map(String) : DEFAULT_PREFIXES.moov,
    };
  } catch {
    return DEFAULT_PREFIXES;
  }
}
