import type { MobileMoneyProvider } from "./provider.ts";
import { MockProvider } from "./mock.ts";
import { AirtelProvider } from "./airtel.ts";
import { MoovProvider } from "./moov.ts";
import { type Operator, operatorFor, prefixTableFrom } from "./operators.ts";

// Sélection du fournisseur via PAYMENT_PROVIDER (mock par défaut).
export function getProvider(): MobileMoneyProvider {
  const p = (Deno.env.get("PAYMENT_PROVIDER") ?? "mock").toLowerCase();
  switch (p) {
    case "airtel": return new AirtelProvider();
    case "mock":
    default: return new MockProvider();
  }
}

/** Fournisseur d'un opérateur donné (le simulateur reste prioritaire). */
export function providerForOperator(op: Operator): MobileMoneyProvider {
  const mode = (Deno.env.get("PAYMENT_PROVIDER") ?? "mock").toLowerCase();
  if (mode === "mock") return new MockProvider();
  return op === "moov" ? new MoovProvider() : new AirtelProvider();
}

/** Fournisseur choisi d'après le numéro ; null si aucun opérateur connu. */
export function providerForNumber(msisdn: string): MobileMoneyProvider | null {
  const op = operatorFor(msisdn, prefixTableFrom(Deno.env.get("PAYMENT_OPERATOR_PREFIXES")));
  return op ? providerForOperator(op) : null;
}

export * from "./provider.ts";
export { type Operator, operatorFor } from "./operators.ts";
