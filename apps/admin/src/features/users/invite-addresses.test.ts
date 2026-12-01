import { describe, expect, it } from "vitest";
import { parseAddresses } from "./invite-addresses";

describe("saisie en lot des adresses", () => {
  it("accepte lignes, virgules et points-virgules, en minuscules et sans doublon", () => {
    expect(
      parseAddresses("Awa@Exemple.ga\nmoussa@exemple.ga, awa@exemple.ga ; <lea@exemple.ga>"),
    ).toEqual({ valid: ["awa@exemple.ga", "moussa@exemple.ga", "lea@exemple.ga"], invalid: [] });
  });

  it("met de côté ce qui n'est pas une adresse", () => {
    expect(parseAddresses("awa@exemple.ga pas-une-adresse x@y")).toEqual({
      valid: ["awa@exemple.ga"],
      invalid: ["pas-une-adresse", "x@y"],
    });
  });

  it("saisie vide", () => {
    expect(parseAddresses("  \n ,")).toEqual({ valid: [], invalid: [] });
  });
});
