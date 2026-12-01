// Contenu du panneau bas C-09 : eyebrow (Destination ou Départ), libellé du
// repère, position du point exact par rapport au repère (« À 250 m au
// nord-est · 3 min à pied », décision du 1er décembre 2026), puces-préfixes
// (Derrière / En face de / À côté de), indication libre et CTA.

import { color, spacing, typography } from "@teko/ui";
import { Button, TextField } from "@teko/ui/native";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChoiceChips } from "./choice-chips";
import { activeHintPrefix, applyHintPrefix } from "./format";

export interface RefineReference {
  /** Texte calculé, null tant que le point est sur le repère. */
  text: string | null;
  tooFar: boolean;
  onBackToLandmark: () => void;
}

export interface RefinePanelProps {
  eyebrow: string;
  label: string;
  hint: string;
  onChangeHint: (hint: string) => void;
  onContinue: () => void;
  /** Absent : lieu sans repère (favori, position GPS). */
  reference?: RefineReference;
}

function ReferenceLine({ reference }: { reference: RefineReference }) {
  const { t } = useTranslation();
  if (reference.tooFar) {
    return (
      <Text style={[styles.offset, styles.warning]} testID="refine-too-far">
        {t("places:affinage.tropLoin")}
      </Text>
    );
  }
  if (!reference.text) {
    return <Text style={styles.help}>{t("places:affinage.deplacer")}</Text>;
  }
  return (
    <View style={styles.offsetRow}>
      <Text style={[styles.offset, styles.offsetText]} testID="refine-offset">
        {reference.text}
      </Text>
      <Pressable
        onPress={reference.onBackToLandmark}
        accessibilityRole="button"
        testID="refine-at-landmark"
        hitSlop={8}
      >
        <Text style={styles.link}>{t("places:affinage.auRepere")}</Text>
      </Pressable>
    </View>
  );
}

export function RefinePanel(props: RefinePanelProps) {
  const { eyebrow, label, hint, onChangeHint, onContinue, reference } = props;
  const { t } = useTranslation();
  const prefixes = [
    t("places:affinage.chipDerriere"),
    t("places:affinage.chipEnFace"),
    t("places:affinage.chipACote"),
  ];

  return (
    <>
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <Text style={styles.title} numberOfLines={2}>
        {label}
      </Text>
      {reference ? <ReferenceLine reference={reference} /> : null}
      <View style={styles.chips}>
        <ChoiceChips
          options={prefixes.map((p) => ({ value: p, label: p }))}
          selected={activeHintPrefix(hint, prefixes)}
          onSelect={(prefix) => onChangeHint(applyHintPrefix(hint, prefix, prefixes))}
          testIDPrefix="refine-chip"
        />
      </View>
      <TextField
        label={t("places:affinage.indicationLabel")}
        placeholder={t("places:affinage.indicationPlaceholder")}
        value={hint}
        onChangeText={onChangeHint}
        testID="refine-hint"
      />
      <View style={styles.ctaSpace} />
      <Button
        label={t(reference ? "places:affinage.valider" : "commun.continuer")}
        onPress={onContinue}
        disabled={reference?.tooFar}
        testID="refine-continue"
      />
    </>
  );
}

const styles = StyleSheet.create({
  eyebrow: {
    fontSize: typography.fontSize.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1,
    color: color.neutral[500],
    marginBottom: spacing[1],
  },
  title: {
    fontSize: typography.fontSize.lg,
    fontWeight: "700",
    color: color.brand[900],
    marginBottom: spacing[2],
  },
  offsetRow: { flexDirection: "row", alignItems: "center", gap: spacing[3], marginBottom: 12 },
  offset: {
    fontSize: typography.fontSize.sm,
    fontWeight: "600",
    color: color.brand[800],
  },
  offsetText: { flex: 1 },
  warning: { color: color.semantic.error.dark, marginBottom: 12 },
  help: { fontSize: typography.fontSize.sm, color: color.neutral[500], marginBottom: 12 },
  link: { fontSize: typography.fontSize.sm, fontWeight: "700", color: color.brand[500] },
  chips: { marginBottom: spacing[3] },
  ctaSpace: { height: spacing[4] },
});
