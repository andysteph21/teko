"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type RecordedRoadInput, recordAdminRoad } from "@teko/api-client";
import { supabase } from "../../../lib/supabase";

/** Envoie la route tracée ; elle est validée d'office côté base. */
export function useRecordRoad() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: RecordedRoadInput) => recordAdminRoad(supabase, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["carto"] }),
  });
}
