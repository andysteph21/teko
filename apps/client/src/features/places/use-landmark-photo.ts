// Photo jointe à une proposition de repère (C-26). Prise à l'instant avec
// l'appareil photo, déposée seulement à l'envoi dans le dossier privé du
// proposant : l'équipe Teko seule la voit jusqu'à la validation du repère.

import { uploadLandmarkPhoto } from "@teko/api-client";
import * as ImagePicker from "expo-image-picker";
import { useCallback, useState } from "react";
import { supabase } from "../../lib/supabase";

export interface LandmarkPhoto {
  uri: string | null;
  denied: boolean;
  pick: () => Promise<void>;
  clear: () => void;
}

export function useLandmarkPhoto(): LandmarkPhoto {
  const [uri, setUri] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);

  const pick = useCallback(async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    setDenied(!permission.granted);
    if (!permission.granted) return;
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.5 });
    const asset = result.canceled ? null : (result.assets[0] ?? null);
    if (asset) setUri(asset.uri);
  }, []);

  const clear = useCallback(() => setUri(null), []);
  return { uri, denied, pick, clear };
}

/** Dépose la photo et renvoie son chemin pour propose_landmark. */
export async function uploadProposalPhoto(uri: string): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) throw new Error("Session absente");
  const response = await fetch(uri);
  return uploadLandmarkPhoto(supabase, userId, await response.arrayBuffer());
}
