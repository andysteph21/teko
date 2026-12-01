// Photos des repères proposés (20261201140000_photos_reperes) : privées
// jusqu'à validation, copiées dans le bucket public par l'admin carto avant
// la validation, jamais publiées en cas de rejet.

import { beforeAll, describe, expect, it } from "vitest";
import { createUser, point, serviceSql, type TestUser } from "./helpers";

let nadia: TestUser;
let other: TestUser;
let carto: TestUser;
let ops: TestUser;

const jpeg = () => new Blob(["jpeg"], { type: "image/jpeg" });
const publicPath = (proposal: string, photo: string) =>
  `proposals/${proposal}/${photo.slice(photo.lastIndexOf("/") + 1)}`;

beforeAll(async () => {
  nadia = await createUser();
  other = await createUser();
  carto = await createUser({ role: "admin", adminRole: "carto" });
  ops = await createUser({ role: "admin", adminRole: "ops" });
});

async function proposeWithPhoto(user: TestUser, name: string) {
  const photo = `${user.id}/${Date.now()}-${Math.round(Math.random() * 1e6)}.jpg`;
  const up = await user.client.storage
    .from("landmark-proposals")
    .upload(photo, jpeg(), { contentType: "image/jpeg" });
  expect(up.error).toBeNull();
  const { data, error } = await user.client.rpc("propose_landmark", {
    p_name: name,
    p_category: "other",
    p_point: point(9.462, 0.411),
    p_photo: photo,
  });
  expect(error).toBeNull();
  return { proposal: data.id as string, photo };
}

describe("photos de repères", () => {
  it("le proposant dépose dans son dossier seulement, jamais dans le bucket public", async () => {
    const foreign = await nadia.client.storage
      .from("landmark-proposals")
      .upload(`${other.id}/x.jpg`, jpeg(), { contentType: "image/jpeg" });
    expect(foreign.error).not.toBeNull();
    const direct = await nadia.client.storage
      .from("landmarks")
      .upload(`${nadia.id}/x.jpg`, jpeg(), { contentType: "image/jpeg" });
    expect(direct.error).not.toBeNull();
  });

  it("la photo doit exister et appartenir au proposant", async () => {
    const { photo } = await proposeWithPhoto(other, "Kiosque d'Okala");
    const stolen = await nadia.client.rpc("propose_landmark", {
      p_name: "Kiosque volé",
      p_category: "other",
      p_point: point(9.462, 0.411),
      p_photo: photo,
    });
    expect(stolen.error?.message).toMatch(/Photo de repère introuvable/);
    const missing = await nadia.client.rpc("propose_landmark", {
      p_name: "Kiosque fantôme",
      p_category: "other",
      p_point: point(9.462, 0.411),
      p_photo: `${nadia.id}/absente.jpg`,
    });
    expect(missing.error?.message).toMatch(/Photo de repère introuvable/);
  });

  it("photo privée : visible du proposant et des admins, pas des autres", async () => {
    const { photo } = await proposeWithPhoto(nadia, "Boutique Mama Rose");
    const bucket = (u: TestUser) => u.client.storage.from("landmark-proposals");
    expect((await bucket(nadia).download(photo)).error).toBeNull();
    expect((await bucket(ops).createSignedUrl(photo, 60)).error).toBeNull();
    expect((await bucket(other).download(photo)).error).not.toBeNull();
  });

  it("validation : refusée sans copie publique, puis photo publiée sur le repère", async () => {
    const { proposal, photo } = await proposeWithPhoto(nadia, "Pharmacie des Charbonnages");
    const early = await carto.client.rpc("validate_landmark_proposal", {
      p_proposal: proposal,
      p_accept: true,
    });
    expect(early.error?.message).toMatch(/Photo du repère non publiée/);

    const target = publicPath(proposal, photo);
    const copy = await carto.client.storage
      .from("landmark-proposals")
      .copy(photo, target, { destinationBucket: "landmarks" });
    expect(copy.error).toBeNull();

    const { data: landmarkId, error } = await carto.client.rpc("validate_landmark_proposal", {
      p_proposal: proposal,
      p_accept: true,
    });
    expect(error).toBeNull();
    const row = await serviceSql("select photo_url from public.teko_landmarks where id = $1", [
      landmarkId,
    ]);
    expect(row.rows[0].photo_url).toBe(target);
    expect((await other.client.storage.from("landmarks").download(target)).error).toBeNull();
  });

  it("un admin non carto ne publie pas de photo", async () => {
    const { proposal, photo } = await proposeWithPhoto(nadia, "Garage Nzeng");
    const copy = await ops.client.storage
      .from("landmark-proposals")
      .copy(photo, publicPath(proposal, photo), { destinationBucket: "landmarks" });
    expect(copy.error).not.toBeNull();
  });

  it("rejet : la photo reste privée", async () => {
    const { proposal, photo } = await proposeWithPhoto(nadia, "Bar sans nom");
    const { error } = await carto.client.rpc("validate_landmark_proposal", {
      p_proposal: proposal,
      p_accept: false,
    });
    expect(error).toBeNull();
    const published = await serviceSql(
      "select count(*)::int as n from storage.objects where bucket_id = 'landmarks' and name = $1",
      [publicPath(proposal, photo)],
    );
    expect(published.rows[0].n).toBe(0);
  });
});
