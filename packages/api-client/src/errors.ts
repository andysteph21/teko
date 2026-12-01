// Mapper d'erreurs backend → codes stables (doc 10 §3). Le backend renvoie
// des messages français humains (« PIN incorrect ») et le code 42501 pour les
// privilèges ; l'UI ne fait JAMAIS de string-match : elle teste `error.code`.

export type TekoApiErrorCode =
  | "not_authorized"
  | "superadmin_only"
  | "participants_only"
  | "no_active_offer"
  | "offer_already_handled"
  | "offer_expired"
  | "pin_incorrect"
  | "pin_blocked"
  | "ride_in_progress"
  | "fees_due"
  | "role_change_forbidden"
  | "network"
  | "quote_expired"
  | "quote_points_too_close"
  | "quote_route_not_found"
  | "quote_outside_service_area"
  | "service_closed"
  | "route_too_many_stops"
  | "route_too_many_changes"
  | "route_not_editable"
  | "route_change_handled"
  | "seats_full"
  | "delivery_proof_required"
  | "stop_open"
  | "already_admin"
  | "driver_cannot_be_admin"
  | "invite_required"
  | "road_trace_invalid"
  | "landmark_photo_invalid"
  | "landmark_photo_unpublished"
  | "unknown";

export class TekoApiError extends Error {
  constructor(
    readonly code: TekoApiErrorCode,
    message: string,
    override readonly cause?: unknown,
  ) {
    super(message);
    this.name = "TekoApiError";
  }
}

/** [détecteur sur message normalisé, code stable] — ordre = priorité. */
const MESSAGE_RULES: [string, TekoApiErrorCode][] = [
  ["devis expiré", "quote_expired"],
  ["réservé au superadmin", "superadmin_only"],
  ["réservé aux participants", "participants_only"],
  ["aucune offre active", "no_active_offer"],
  ["offre déjà traitée", "offer_already_handled"],
  ["offre expirée", "offer_expired"],
  ["pin incorrect", "pin_incorrect"],
  ["course est en cours", "ride_in_progress"],
  ["frais d'annulation à régler", "fees_due"],
  ["service non ouvert", "service_closed"],
  ["un arrêt est en cours", "stop_open"],
  ["modification déjà traitée", "route_change_handled"],
  ["trajet non modifiable", "route_not_editable"],
  ["plus assez de places", "seats_full"],
  ["photo de remise requise", "delivery_proof_required"],
  ["preuve de remise requise", "delivery_proof_required"],
  ["rôle non autorisée", "role_change_forbidden"],
  ["déjà membre de l’équipe", "already_admin"],
  ["chauffeur ne peut pas devenir administrateur", "driver_cannot_be_admin"],
  ["invitation alpha requise", "invite_required"],
  ["photo de repère introuvable", "landmark_photo_invalid"],
  ["photo du repère non publiée", "landmark_photo_unpublished"],
  ["tracé", "road_trace_invalid"],
  ["failed to fetch", "network"],
  ["network request failed", "network"],
  ["fetch failed", "network"],
];

interface ErrorLike {
  code?: string;
  message?: string;
}

/** Toute erreur Supabase/PostgREST/réseau → TekoApiError à code stable. */
export function mapApiError(raw: unknown): TekoApiError {
  if (raw instanceof TekoApiError) return raw;
  const source = (typeof raw === "object" && raw !== null ? raw : {}) as ErrorLike;
  const message = source.message ?? String(raw);
  const normalized = message.toLowerCase();

  for (const [needle, code] of MESSAGE_RULES) {
    if (normalized.includes(needle)) return new TekoApiError(code, message, raw);
  }
  if (source.code === "42501") return new TekoApiError("not_authorized", message, raw);
  return new TekoApiError("unknown", message, raw);
}

/** Déballe une réponse supabase-js `{ data, error }` en levant TekoApiError. */
export function unwrap<T>(response: { data: T | null; error: ErrorLike | null }): T {
  if (response.error) throw mapApiError(response.error);
  return response.data as T;
}
