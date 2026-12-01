// Formulaire C-26 : nom, catégorie (10 choix), photo optionnelle (prise à
// l'appareil photo, privée jusqu'à validation), note de vérification et CTA.

import { borderRadius, color, typography } from "@teko/ui";
import { Button, TextField } from "@teko/ui/native";
import { useTranslation } from "react-i18next";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { LANDMARK_CATEGORY_VALUES, type LandmarkCategory } from "./categories";
import { ChoiceChips } from "./choice-chips";

export interface ProposeFormProps {
  name: string;
  onChangeName: (name: string) => void;
  category: LandmarkCategory | null;
  onSelectCategory: (category: LandmarkCategory) => void;
  busy: boolean;
  error: string | null;
  onSubmit: () => void;
  photo: { uri: string | null; denied: boolean; pick: () => void; clear: () => void };
}

function PhotoField({ photo }: { photo: ProposeFormProps["photo"] }) {
  const { t } = useTranslation();
  if (photo.uri) {
    return (
      <View style={styles.photoPicked}>
        <Image source={{ uri: photo.uri }} style={styles.thumb} testID="propose-photo-preview" />
        <View style={styles.photoSide}>
          <Text style={styles.photoNote}>{t("places:proposer.photoNote")}</Text>
          <Pressable onPress={photo.clear} accessibilityRole="button" testID="propose-photo-clear">
            <Text style={styles.photoClear}>{t("places:proposer.photoRetirer")}</Text>
          </Pressable>
        </View>
      </View>
    );
  }
  return (
    <>
      <Pressable
        style={styles.photo}
        onPress={photo.pick}
        accessibilityRole="button"
        testID="propose-photo"
      >
        <Text style={styles.photoText}>
          {t("places:proposer.photo")}{" "}
          <Text style={styles.photoOptional}>{t("places:proposer.photoOptionnel")}</Text>
        </Text>
      </Pressable>
      {photo.denied ? (
        <Text style={styles.photoNote}>{t("places:proposer.photoRefusee")}</Text>
      ) : null}
    </>
  );
}

export function ProposeForm({
  name,
  onChangeName,
  category,
  onSelectCategory,
  busy,
  error,
  onSubmit,
  photo,
}: ProposeFormProps) {
  const { t } = useTranslation();
  const categoryOptions = LANDMARK_CATEGORY_VALUES.map((value) => ({
    value,
    label: t(`places:proposer.categories.${value}`),
  }));

  return (
    <>
      <Text style={styles.title}>{t("places:proposer.titre")}</Text>
      <Text style={styles.sub}>{t("places:proposer.sous")}</Text>
      <TextField
        label={t("places:proposer.nomLabel")}
        placeholder={t("places:proposer.nomPlaceholder")}
        value={name}
        onChangeText={onChangeName}
        testID="propose-name"
      />
      <Text style={styles.fieldLabel}>{t("places:proposer.categorieLabel")}</Text>
      <ChoiceChips
        options={categoryOptions}
        selected={category}
        onSelect={onSelectCategory}
        testIDPrefix="propose-cat"
      />
      <PhotoField photo={photo} />
      <Text style={styles.note}>{t("places:proposer.note")}</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button
        label={t("places:proposer.cta")}
        onPress={onSubmit}
        busy={busy}
        disabled={name.trim().length < 3 || category === null}
        testID="propose-submit"
      />
    </>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: typography.fontSize.lg,
    fontWeight: "700",
    color: color.brand[900],
    marginBottom: 4,
  },
  sub: {
    fontSize: typography.fontSize.sm,
    color: color.neutral[500],
    marginBottom: 16,
    lineHeight: 19,
  },
  fieldLabel: {
    fontSize: typography.fontSize.sm,
    fontWeight: "600",
    color: color.neutral[700],
    marginTop: 14,
    marginBottom: 6,
  },
  photo: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: color.neutral[300],
    borderRadius: borderRadius.md,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 14,
    marginBottom: 12,
  },
  photoText: { fontSize: typography.fontSize.sm, color: color.neutral[500] },
  photoOptional: { color: color.neutral[400] },
  photoPicked: { flexDirection: "row", gap: 12, marginTop: 14, marginBottom: 12 },
  thumb: { width: 72, height: 72, borderRadius: borderRadius.md },
  photoSide: { flex: 1, justifyContent: "space-between" },
  photoNote: { fontSize: typography.fontSize.xs + 1, color: color.neutral[500], marginBottom: 8 },
  photoClear: {
    fontSize: typography.fontSize.sm,
    fontWeight: "600",
    color: color.semantic.error.default,
  },
  note: { fontSize: typography.fontSize.xs + 1, color: color.neutral[500], marginBottom: 14 },
  error: {
    color: color.semantic.error.default,
    fontSize: typography.fontSize.sm,
    marginBottom: 12,
  },
});
