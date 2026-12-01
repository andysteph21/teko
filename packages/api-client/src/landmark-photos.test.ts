import { describe, expect, it, vi } from "vitest";
import type { TekoClient } from "./client";
import {
  landmarkProposalPhotoUrl,
  landmarkPublicPhotoPath,
  publishLandmarkPhoto,
  uploadLandmarkPhoto,
} from "./landmark-photos";

function storageClient(bucketApi: Record<string, unknown>) {
  const from = vi.fn().mockReturnValue(bucketApi);
  return { from, client: { storage: { from } } as unknown as TekoClient };
}

describe("photos de repères", () => {
  it("chemin public dérivé de la proposition", () => {
    expect(landmarkPublicPhotoPath("p-1", "u-1/1700.jpg")).toBe("proposals/p-1/1700.jpg");
  });

  it("dépose la photo dans le dossier privé du proposant", async () => {
    const upload = vi.fn().mockResolvedValue({ error: null });
    const { from, client } = storageClient({ upload });
    const path = await uploadLandmarkPhoto(client, "u-1", new ArrayBuffer(4), 1700);
    expect(path).toBe("u-1/1700.jpg");
    expect(from).toHaveBeenCalledWith("landmark-proposals");
    expect(upload).toHaveBeenCalledWith("u-1/1700.jpg", expect.any(ArrayBuffer), {
      contentType: "image/jpeg",
    });
  });

  it("un dépôt refusé remonte en erreur", async () => {
    const upload = vi.fn().mockResolvedValue({ error: { message: "row-level security" } });
    const { client } = storageClient({ upload });
    await expect(uploadLandmarkPhoto(client, "u-1", new ArrayBuffer(1))).rejects.toThrow(
      "row-level security",
    );
  });

  it("URL signée pour la console", async () => {
    const createSignedUrl = vi
      .fn()
      .mockResolvedValue({ data: { signedUrl: "https://x/signed" }, error: null });
    const { client } = storageClient({ createSignedUrl });
    await expect(landmarkProposalPhotoUrl(client, "u-1/1.jpg")).resolves.toBe("https://x/signed");
    expect(createSignedUrl).toHaveBeenCalledWith("u-1/1.jpg", 600);
  });

  it("copie vers le bucket public, copie déjà faite acceptée", async () => {
    const copy = vi
      .fn()
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { message: "The resource already exists" } })
      .mockResolvedValueOnce({ error: { message: "Object not found" } });
    const { client } = storageClient({ copy });
    await expect(publishLandmarkPhoto(client, "p-1", "u-1/1.jpg")).resolves.toBe(
      "proposals/p-1/1.jpg",
    );
    expect(copy).toHaveBeenCalledWith("u-1/1.jpg", "proposals/p-1/1.jpg", {
      destinationBucket: "landmarks",
    });
    await expect(publishLandmarkPhoto(client, "p-1", "u-1/1.jpg")).resolves.toBeDefined();
    await expect(publishLandmarkPhoto(client, "p-1", "u-1/1.jpg")).rejects.toThrow("not found");
  });
});
