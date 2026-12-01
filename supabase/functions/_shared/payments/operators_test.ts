// Lancer : cd supabase/functions && deno test --allow-env _shared/payments
import { assertEquals, assertInstanceOf, assertRejects } from "@std/assert";
import { DEFAULT_PREFIXES, nationalNumber, operatorFor, prefixTableFrom } from "./operators.ts";
import { MoovNotConfiguredError, MoovProvider } from "./moov.ts";
import { MockProvider } from "./mock.ts";
import { AirtelProvider } from "./airtel.ts";
import { providerForNumber, providerForOperator } from "./index.ts";

Deno.test("nationalNumber normalise indicatif, signes et ancien format", () => {
  assertEquals(nationalNumber("+241 077 12 34 56"), "077123456");
  assertEquals(nationalNumber("241062123456"), "062123456");
  assertEquals(nationalNumber("77123456"), "077123456");
});

Deno.test("operatorFor reconnaît Airtel et Moov, null sinon", () => {
  assertEquals(operatorFor("+241077123456"), "airtel");
  assertEquals(operatorFor("066 12 34 56"), "moov");
  assertEquals(operatorFor("011123456"), null);
});

Deno.test("prefixTableFrom lit la configuration, repli sinon", () => {
  assertEquals(prefixTableFrom(undefined), DEFAULT_PREFIXES);
  assertEquals(prefixTableFrom("pas du json"), DEFAULT_PREFIXES);
  assertEquals(prefixTableFrom('{"moov":["061"]}'), { airtel: DEFAULT_PREFIXES.airtel, moov: ["061"] });
});

Deno.test("le squelette Moov refuse tout paiement et tout avis", async () => {
  const p = new MoovProvider();
  const base = { msisdn: "066123456", amount: 1000, reference: "r", partnerTxnId: "t" };
  await assertRejects(() => p.collect(base), MoovNotConfiguredError);
  await assertRejects(() => p.disburse(base), MoovNotConfiguredError);
  await assertRejects(() => p.enquire("t", "collect"), MoovNotConfiguredError);
  assertEquals((await p.verifyCallback(new Headers(), "{}")).valid, false);
});

Deno.test("le simulateur reste prioritaire ; sinon l'opérateur du numéro", () => {
  Deno.env.set("PAYMENT_PROVIDER", "mock");
  assertInstanceOf(providerForNumber("066123456"), MockProvider);
  Deno.env.set("PAYMENT_PROVIDER", "airtel");
  assertInstanceOf(providerForOperator("moov"), MoovProvider);
  assertInstanceOf(providerForNumber("077123456"), AirtelProvider);
  assertEquals(providerForNumber("011123456"), null);
  Deno.env.delete("PAYMENT_PROVIDER");
});
