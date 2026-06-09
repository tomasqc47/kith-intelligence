import { prisma } from "@/lib/db";
import MapClient from "./MapClient";

export default async function MapPage() {
  const assets = await prisma.dimAsset.findMany({
    where: {
      latitude: { not: null },
      longitude: { not: null },
    },
    select: {
      assetId: true,
      moaiCode: true,
      latitude: true,
      longitude: true,
      state: true,
      streetAddress: true,
    },
  });

  const pins = assets.map((a) => ({
    id: a.assetId.toString(),
    moaiCode: a.moaiCode,
    lat: a.latitude!,
    lng: a.longitude!,
    state: a.state,
    address: a.streetAddress ?? undefined,
  }));

  return <MapClient assets={pins} />;
}