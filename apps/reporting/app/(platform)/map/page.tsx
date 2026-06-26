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
        propertyType: true,  // ← novo

      streetAddress: true,
      grossFloorAreaSqm: true,
      constructionYear: true,
      developmentName : true,
    },
  });

  const pins = assets.map((a) => ({
    id: a.assetId.toString(),
    moaiCode: a.moaiCode,
    lat: Number(a.latitude!),
    lng: Number(a.longitude!),
    state: a.state,
    propertyType: a.propertyType,  // ← novo

    address: a.streetAddress ?? undefined,
    grossSqm: a.grossFloorAreaSqm ? Number(a.grossFloorAreaSqm) : undefined,
    constructionYear: a.constructionYear ? Number(a.constructionYear) : undefined,
    developmentName: a.developmentName ?? undefined,   // ← new field
  }));

  return <MapClient assets={pins} />;
}