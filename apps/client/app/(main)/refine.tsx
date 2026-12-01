// C-09 Affinage — le repère choisi sert de référence (décision du 1er
// décembre 2026) : carte visible au-dessus du panneau, repère ambre,
// épingle fixe au centre qu'on place en déplaçant la carte, chemin pointillé
// du repère au point exact et « À 250 m au nord-est · 3 min à pied ».
// Destination → C-10 ; départ (`target=origin`) → retour à la recherche.

import { borderRadius, color, spacing } from "@teko/ui";
import { BackIcon, BottomPanel } from "@teko/ui/native";
import { type Href, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TILES_URL } from "../../src/config";
import { type PlacePick, quoteScreenFor, useBookingStore } from "../../src/features/booking/store";
import { useResolvedMapMode } from "../../src/features/data/data-state";
import { TekoMapView } from "../../src/features/map/native-map";
import {
  CenterPin,
  ReferenceLandmark,
  ReferencePath,
} from "../../src/features/places/reference-layers";
import { RefinePanel } from "../../src/features/places/refine-panel";
import { useRefine } from "../../src/features/places/use-refine";

function RefineMap({ place, state }: { place: PlacePick; state: ReturnType<typeof useRefine> }) {
  const mode = useResolvedMapMode();
  return (
    <View style={styles.map}>
      <TekoMapView
        options={{ tilesUrl: TILES_URL, eco: mode.mode === "eco" }}
        center={place.position}
        zoom={17}
        recenter={state.recenter}
        onCenterChange={state.onCenterChange}
        onCenterMoving={state.onCenterMoving}
      >
        <ReferencePath coordinates={state.path} />
        <ReferenceLandmark position={state.landmark} />
      </TekoMapView>
      <CenterPin />
    </View>
  );
}

function RefineBody({ place, origin }: { place: PlacePick; origin: boolean }) {
  const router = useRouter();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const state = useRefine(place);
  const [hint, setHint] = useState(place.hint ?? "");

  const onContinue = () => {
    const store = useBookingStore.getState();
    if (origin) {
      store.setOrigin(state.refined(hint));
      router.back();
      return;
    }
    store.setDestination(state.refined(hint));
    router.push(quoteScreenFor(store.service) as Href);
  };

  return (
    <View style={styles.screen}>
      <RefineMap place={place} state={state} />
      <Pressable
        onPress={() => router.back()}
        style={[styles.back, { top: insets.top + spacing[3] }]}
        accessibilityRole="button"
        accessibilityLabel={t("places:affinage.retour")}
        testID="refine-back"
      >
        <BackIcon size={18} />
      </Pressable>
      <BottomPanel style={{ paddingBottom: insets.bottom + spacing[5] }}>
        <RefinePanel
          eyebrow={t(origin ? "places:affinage.eyebrowDepart" : "places:affinage.eyebrow")}
          label={place.reference?.name ?? place.label}
          hint={hint}
          onChangeHint={setHint}
          onContinue={onContinue}
          reference={
            place.reference
              ? { text: state.text, tooFar: state.tooFar, onBackToLandmark: state.backToLandmark }
              : undefined
          }
        />
      </BottomPanel>
    </View>
  );
}

export default function Refine() {
  const router = useRouter();
  const { target } = useLocalSearchParams<{ target?: string }>();
  const origin = target === "origin";
  const place = useBookingStore((s) => (origin ? s.origin : s.destination));

  useEffect(() => {
    if (!place) router.replace("/(main)/search" as Href);
  }, [place, router]);
  if (!place) return null;
  // Clé : un nouveau repère choisi repart d'un état d'affinage neuf.
  return <RefineBody key={place.reference?.name ?? place.label} place={place} origin={origin} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.neutral[50] },
  map: { flex: 1 },
  back: {
    position: "absolute",
    left: spacing[4],
    width: 44,
    height: 44,
    borderRadius: borderRadius.full,
    backgroundColor: color.neutral[0],
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
});
