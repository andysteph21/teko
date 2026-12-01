// Fournisseur Moov Money — SQUELETTE (1er décembre 2026). Rien n'est branché :
// on attend la documentation d'API et le contrat de Moov Africa Gabon. Chaque
// appel lève une erreur explicite, pour qu'aucun paiement ne parte par erreur.
// Pour le brancher : implémenter les quatre méthodes comme AirtelProvider
// (statuts ramenés à success/failed/pending/ambiguous, avis de paiement
// authentifié), puis ajouter les tests, sans toucher à la logique de solde.
import type {
  CallbackResult,
  CollectParams,
  DisburseParams,
  MobileMoneyProvider,
  TxnKind,
  TxnResult,
} from "./provider.ts";

export class MoovNotConfiguredError extends Error {
  constructor(operation: string) {
    super(`Moov Money n'est pas encore branché (${operation})`);
    this.name = "MoovNotConfiguredError";
  }
}

export class MoovProvider implements MobileMoneyProvider {
  collect(_p: CollectParams): Promise<TxnResult> {
    return Promise.reject(new MoovNotConfiguredError("encaissement"));
  }
  disburse(_p: DisburseParams): Promise<TxnResult> {
    return Promise.reject(new MoovNotConfiguredError("versement"));
  }
  enquire(_partnerTxnId: string, _kind: TxnKind): Promise<TxnResult> {
    return Promise.reject(new MoovNotConfiguredError("vérification"));
  }
  /** Un avis non authentifiable est toujours refusé. */
  verifyCallback(_headers: Headers, _body: string): Promise<CallbackResult> {
    return Promise.resolve({ valid: false });
  }
}
