"use client";

// Photo d'un repère proposé, privée jusqu'à validation : lue par URL signée
// (bucket landmark-proposals). Un clic ouvre l'image en grand.

import { useProposalPhoto } from "./use-proposals";

export function ProposalPhoto({ id, photoPath }: { id: string; photoPath: string }) {
  const photo = useProposalPhoto(photoPath);
  if (photo.isError) {
    return <p className="mt-2 text-[11px] text-neutral-400">Photo illisible pour le moment.</p>;
  }
  if (!photo.data) {
    return <div className="mt-2 h-24 w-32 animate-pulse rounded-xl bg-neutral-100" />;
  }
  return (
    <a
      href={photo.data}
      target="_blank"
      rel="noreferrer"
      className="mt-2 block w-fit"
      data-testid={`carto-photo-${id}`}
    >
      {/* biome-ignore lint/performance/noImgElement: URL signée éphémère, hors optimiseur Next. */}
      <img
        src={photo.data}
        alt="Vue du repère proposé"
        className="h-24 w-32 rounded-xl object-cover"
      />
    </a>
  );
}
