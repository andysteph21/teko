// Photos des repères proposés (migration 20261201140000_photos_reperes).
// Privées jusqu'à validation : déposées par le proposant dans son dossier du
// bucket `landmark-proposals`, vues des admins par URL signée, copiées dans
// le bucket public `landmarks` par la console juste avant la validation.
// Scénarios de référence : supabase/tests/e2e/landmark-photos.test.ts.

import type { TekoClient } from "./client";
import { TekoApiError } from "./errors";

export const LANDMARK_PROPOSAL_PHOTO_BUCKET = "landmark-proposals";
export const LANDMARK_PHOTO_BUCKET = "landmarks";

/** Chemin public d'une photo validée (même règle que le SQL
 *  `landmark_public_photo_path`). */
export function landmarkPublicPhotoPath(proposalId: string, photoPath: string): string {
  const file = photoPath.slice(photoPath.lastIndexOf("/") + 1);
  return `proposals/${proposalId}/${file}`;
}

function storageError(error: { message: string }): TekoApiError {
  return new TekoApiError("unknown", error.message, error);
}

/** Dépose la photo du proposant ; renvoie le chemin à passer à propose_landmark. */
export async function uploadLandmarkPhoto(
  client: TekoClient,
  userId: string,
  file: ArrayBuffer | Blob,
  now = Date.now(),
): Promise<string> {
  const path = `${userId}/${now}.jpg`;
  const { error } = await client.storage
    .from(LANDMARK_PROPOSAL_PHOTO_BUCKET)
    .upload(path, file, { contentType: "image/jpeg" });
  if (error) throw storageError(error);
  return path;
}

/** URL signée d'une photo encore privée (console admin). */
export async function landmarkProposalPhotoUrl(
  client: TekoClient,
  photoPath: string,
  expiresInS = 600,
): Promise<string> {
  const { data, error } = await client.storage
    .from(LANDMARK_PROPOSAL_PHOTO_BUCKET)
    .createSignedUrl(photoPath, expiresInS);
  if (error) throw storageError(error);
  return data.signedUrl;
}

/** Copie la photo dans le bucket public (admin carto). Une copie déjà
 *  présente (nouvel essai après une validation échouée) est acceptée. */
export async function publishLandmarkPhoto(
  client: TekoClient,
  proposalId: string,
  photoPath: string,
): Promise<string> {
  const target = landmarkPublicPhotoPath(proposalId, photoPath);
  const { error } = await client.storage
    .from(LANDMARK_PROPOSAL_PHOTO_BUCKET)
    .copy(photoPath, target, { destinationBucket: LANDMARK_PHOTO_BUCKET });
  if (error && !/exist/i.test(error.message)) throw storageError(error);
  return target;
}

/** URL publique d'une photo de repère validé (`teko_landmarks.photo_url`). */
export function landmarkPhotoUrl(client: TekoClient, path: string): string {
  return client.storage.from(LANDMARK_PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
}
