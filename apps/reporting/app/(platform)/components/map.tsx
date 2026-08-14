"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!;

export type AssetPin = {
  id: string;
  moaiCode: string;
  lat: number;
  lng: number;
  state: string;
  propertyType: string;
  address?: string;
  grossSqm?: number;
  constructionYear?: number;
  developmentName?: string;
};

const STATE_LABELS: Record<string, string> = {
  LEASED:      "Arrendado",
  VACANT:      "Vago",
  OCCUPIED:    "Ocupado",
  BAILMENT:    "Comodato",
  CEDED:       "Cedido",
  LITIGATION:  "Litigioso",
  CONDITIONED: "Condicionado",
  CPCV:        "CPCV",
  NEW_PROJECT: "Novo Projeto",
  OPEN_SPACE:  "Espaço Aberto",
};

const PROPERTY_TYPE_LABELS: Record<string, string> = {
  SERVICES:             "Serviços",
  COMMERCIAL:           "Comercial",
  RESIDENTIAL:          "Residencial",
  INDUSTRIAL_LOGISTICS: "Industrial / Log.",
  HOSPITALITY:          "Hotelaria",
  LAND:                 "Terreno",
};

const STATE_COLORS: Record<string, string> = {
  LEASED:      "#4ade80",
  VACANT:      "#f43f5e",
  OCCUPIED:    "#a855f7",
  BAILMENT:    "#fb923c",
  CEDED:       "#c084fc",
  LITIGATION:  "#fb7185",
  CONDITIONED: "#34d399",
  CPCV:        "#f472b6",
  NEW_PROJECT: "#818cf8",
  OPEN_SPACE:  "#2dd4bf",
};

type Props = {
  assets: AssetPin[];
  className?: string;
  zoom?: number;
  center?: [number, number];
  onSelect?: (asset: AssetPin | null) => void;
};

const popupHTML = ({
  moaiCode,
  developmentName,
  address,
  grossSqm,
  constructionYear,
  state,
  color,
  propertyType,
}: {
  moaiCode: string;
  developmentName?: string;
  address?: string;
  grossSqm?: number | string;
  constructionYear?: number | string;
  state: string;
  color: string;
  propertyType?: string;
}) => `
  <div style="font-family:sans-serif;font-size:12px;background:#0f0f0f;border:1px solid #262626;border-radius:10px;padding:10px 14px;min-width:160px;">
    ${developmentName ? `<div style="font-size:10px;color:#525252;font-weight:500;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:2px">${developmentName}</div>` : ""}
    <div style="font-weight:600;color:#f5f5f5;margin-bottom:4px">${moaiCode}</div>
    ${address ? `<div style="color:#737373;font-size:11px">${address}</div>` : ""}
    <div style="color:#737373;font-size:11px;margin-top:4px;display:flex;gap:10px;">
      ${grossSqm ? `<span>${grossSqm} m²</span>` : ""}
      ${constructionYear ? `<span>Construído em ${constructionYear}</span>` : ""}
    </div>
    <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;">
      <span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:600;background:${color}18;color:${color};border:1px solid ${color}33;">${STATE_LABELS[state] ?? state}</span>
      ${propertyType ? `<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:600;background:#ffffff10;color:#a3a3a3;border:1px solid #ffffff18;">${PROPERTY_TYPE_LABELS[propertyType] ?? propertyType}</span>` : ""}
    </div>
  </div>
`;

export default function Map({
  assets,
  className = "",
  zoom = 10,
  center = [-8.6, 41.15],
  onSelect,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const popupRef = useRef<mapboxgl.Popup | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const toFeatures = (pins: AssetPin[]) =>
    pins.map((a) => ({
      type: "Feature" as const,
      geometry: { type: "Point" as const, coordinates: [a.lng, a.lat] },
      properties: {
        id: a.id,
        moaiCode: a.moaiCode,
        state: a.state,
        propertyType: a.propertyType ?? "",
        address: a.address ?? "",
        grossSqm: a.grossSqm ?? "",
        constructionYear: a.constructionYear ?? "",
        developmentName: a.developmentName ?? "",
        color: STATE_COLORS[a.state] ?? "#94a3b8",
      },
    }));

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim() || !mapRef.current) return;

    const term = searchQuery.trim().toUpperCase();

    const assetMatch = assets.find((a) => a.moaiCode.toUpperCase() === term);

    if (assetMatch) {
      onSelect?.(assetMatch);
      mapRef.current.flyTo({
        center: [assetMatch.lng, assetMatch.lat],
        zoom: 18,
        pitch: 65,
        essential: true,
        duration: 2500,
      });

      const color = STATE_COLORS[assetMatch.state] ?? "#94a3b8";
      if (popupRef.current) popupRef.current.remove();
      setTimeout(() => {
        if (!mapRef.current) return;
        popupRef.current = new mapboxgl.Popup({
          offset: 16,
          closeButton: false,
          className: "meridian-popup",
        })
          .setLngLat([assetMatch.lng, assetMatch.lat])
          .setHTML(popupHTML({
            moaiCode: assetMatch.moaiCode,
            developmentName: assetMatch.developmentName,
            address: assetMatch.address,
            grossSqm: assetMatch.grossSqm,
            constructionYear: assetMatch.constructionYear,
            state: assetMatch.state,
            color,
            propertyType: assetMatch.propertyType,
          }))
          .addTo(mapRef.current);
      }, 2300);

      return;
    }

    try {
      const resp = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(
          searchQuery
        )}.json?access_token=${mapboxgl.accessToken}&limit=1`
      );
      const data = await resp.json();

      if (data.features && data.features.length > 0) {
        const [lng, lat] = data.features[0].center;
        mapRef.current.flyTo({
          center: [lng, lat],
          zoom: 12,
          pitch: 45,
          essential: true,
          duration: 2000,
        });
      }
    } catch (err) {
      console.error("Geocoding failed", err);
    }
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: "mapbox://styles/mapbox/standard",
      center,
      zoom,
      pitch: 45,
      bearing: -17,
      antialias: true,
    });

    map.addControl(new mapboxgl.NavigationControl(), "top-right");
    mapRef.current = map;

    let frame: number;

    const beat = (t: number) => {
      const cycle = (t * 0.8) % 1.0;
      const attack = 0.22;
      const decay = 0.55;
      if (cycle < attack) {
        const x = cycle / attack;
        return Math.sin(x * Math.PI) * 0.85;
      }
      if (cycle < attack + decay) {
        const x = (cycle - attack) / decay;
        return Math.sin((1 - x) * Math.PI * 0.5) * 0.55;
      }
      return 0.03;
    };

    map.once("idle", () => {
      const layers = map.getStyle().layers;
      const labelLayerId = layers?.find(
        (l) => l.type === "symbol" && (l.layout as any)?.["text-field"]
      )?.id;

      if (map.getSource("composite")) {
        map.addLayer(
          {
            id: "3d-buildings",
            source: "composite",
            "source-layer": "building",
            filter: ["==", "extrude", "true"],
            type: "fill-extrusion",
            minzoom: 13,
            paint: {
              "fill-extrusion-color": "#1a1a2e",
              "fill-extrusion-height": [
                "interpolate", ["linear"], ["zoom"], 13, 0, 13.5, ["get", "height"],
              ],
              "fill-extrusion-base": [
                "interpolate", ["linear"], ["zoom"], 13, 0, 13.5, ["get", "min_height"],
              ],
              "fill-extrusion-opacity": 0.8,
            },
          },
          labelLayerId
        );
      }

      map.addSource("country-borders", {
        type: "vector",
        url: "mapbox://mapbox.country-boundaries-v1",
      });

      map.addSource("mapbox-dem", {
        type: "raster-dem",
        url: "mapbox://mapbox.mapbox-terrain-dem-v1",
        tileSize: 512,
        maxzoom: 14,
      });

      map.setTerrain({ source: "mapbox-dem", exaggeration: 1.4 });

      map.addLayer({
        id: "country-borders-pulse-1",
        type: "line",
        source: "country-borders",
        "source-layer": "country_boundaries",
        paint: { "line-color": "#4ade80", "line-width": 1.2, "line-opacity": 0.15 },
      });

      map.addLayer({
        id: "country-borders-pulse-2",
        type: "line",
        source: "country-borders",
        "source-layer": "country_boundaries",
        paint: { "line-color": "#4ade80", "line-width": 1.2, "line-opacity": 0.08 },
      });

      map.addSource("assets", {
        type: "geojson",
        data: { type: "FeatureCollection", features: toFeatures(assets) },
        cluster: true,
        clusterMaxZoom: 16,
        clusterRadius: 40,
      });

      map.addLayer({
        id: "clusters-glow",
        type: "circle",
        source: "assets",
        filter: ["has", "point_count"],
        paint: {
          "circle-color": "#4ade80",
          "circle-radius": ["step", ["get", "point_count"], 30, 10, 42, 50, 54],
          "circle-opacity": 0.12,
          "circle-blur": 0.75,
        },
      });

      map.addLayer({
        id: "clusters",
        type: "circle",
        source: "assets",
        filter: ["has", "point_count"],
        paint: {
          "circle-color": "#e6e6e6",
          "circle-radius": ["step", ["get", "point_count"], 18, 10, 26, 50, 34],
          "circle-opacity": 1,
          "circle-stroke-width": 2,
          "circle-stroke-color": "#4ade80",
        },
      });

      map.addLayer({
        id: "cluster-count",
        type: "symbol",
        source: "assets",
        filter: ["has", "point_count"],
        layout: {
          "text-field": "{point_count_abbreviated}",
          "text-font": ["DIN Offc Pro Medium", "Arial Unicode MS Bold"],
          "text-size": 13,
        },
        paint: { "text-color": "#0a0a0a" },
      });

      map.addLayer({
        id: "unclustered-point-halo",
        type: "circle",
        source: "assets",
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": ["get", "color"],
          "circle-radius": 18,
          "circle-opacity": 0.18,
          "circle-blur": 0.55,
        },
      });

      map.addLayer({
        id: "unclustered-point",
        type: "circle",
        source: "assets",
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": ["get", "color"],
          "circle-radius": 9,
          "circle-opacity": 0.9,
          "circle-stroke-width": 2,
          "circle-stroke-color": "#f5f5f5",
        },
      });

      map.on("click", "clusters", (e) => {
        const features = map.queryRenderedFeatures(e.point, { layers: ["clusters"] });
        const clusterId = features[0].properties?.cluster_id;
        (map.getSource("assets") as mapboxgl.GeoJSONSource).getClusterExpansionZoom(
          clusterId,
          (err, zoom) => {
            if (err) return;
            map.easeTo({
              center: (features[0].geometry as any).coordinates,
              zoom: zoom! + 0.5,
            });
          }
        );
      });

      map.on("click", "unclustered-point", (e) => {
        const feature = e.features?.[0];
        if (!feature) return;
        const coords = (feature.geometry as any).coordinates as [number, number];
        const { moaiCode, state, address, color, id, grossSqm, constructionYear, developmentName, propertyType } =
          feature.properties as any;

        const matchedAsset = assets.find((a) => a.id === id) ?? null;
        onSelect?.(matchedAsset);

        if (popupRef.current) popupRef.current.remove();

        map.flyTo({
          center: coords,
          zoom: 17.5,
          pitch: 65,
          bearing: Math.random() * 60 - 30,
          duration: 1800,
          essential: true,
        });

        setTimeout(() => {
          popupRef.current = new mapboxgl.Popup({
            offset: 16,
            closeButton: false,
            className: "meridian-popup",
          })
            .setLngLat(coords)
            .setHTML(popupHTML({
              moaiCode,
              developmentName: developmentName || undefined,
              address: address || undefined,
              grossSqm: grossSqm || undefined,
              constructionYear: constructionYear || undefined,
              state,
              color,
              propertyType: propertyType || undefined,
            }))
            .addTo(map);
        }, 1600);
      });

      map.on("click", (e) => {
        const features = map.queryRenderedFeatures(e.point, {
          layers: ["unclustered-point", "clusters"],
        });
        if (features.length === 0) {
          onSelect?.(null);
          if (popupRef.current) {
            popupRef.current.remove();
            popupRef.current = null;
          }
        }
      });

      const handleEnter = () => (map.getCanvas().style.cursor = "pointer");
      const handleLeave = () => (map.getCanvas().style.cursor = "");
      map.on("mouseenter", "clusters", handleEnter);
      map.on("mouseleave", "clusters", handleLeave);
      map.on("mouseenter", "unclustered-point", handleEnter);
      map.on("mouseleave", "unclustered-point", handleLeave);

      const start = performance.now();
      const animate = (now: number) => {
        const t = (now - start) / 1000;
        const pulse1 = beat(t);
        const pulse2 = beat(t - 0.08);
        const m = mapRef.current;
        if (m && m.getLayer("country-borders-pulse-1") && m.getLayer("country-borders-pulse-2")) {
          m.setPaintProperty("country-borders-pulse-1", "line-opacity", 0.15 + pulse1 * 0.75);
          m.setPaintProperty("country-borders-pulse-2", "line-width", Math.max(0, Math.min(1 + pulse2 * 2.5)));
          m.setPaintProperty("country-borders-pulse-2", "line-opacity", Math.max(0, Math.min(1, 0.08 + pulse2 * 0.32)));
        }
        frame = requestAnimationFrame(animate);
      };
      frame = requestAnimationFrame(animate);
    });

    return () => {
      cancelAnimationFrame(frame);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const source = map.getSource("assets") as mapboxgl.GeoJSONSource;
    if (source) {
      source.setData({ type: "FeatureCollection", features: toFeatures(assets) });
    }
  }, [assets]);

  return (
    <div className="relative w-full h-full group">
      <div className="absolute top-5 left-5 z-[2] w-72">
        <form onSubmit={handleSearch} className="relative">
          <input
            type="text"
            placeholder="Pesquisar código Moai ou área..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#0a0a0a]/70 backdrop-blur-md border border-white/10 text-white text-[12px] px-10 py-2.5 rounded-full shadow-2xl focus:outline-none focus:border-green-500/50 transition-all placeholder:text-neutral-500"
          />
          <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none">
            <svg className="w-3.5 h-3.5 text-neutral-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </form>
      </div>

      <div
        ref={containerRef}
        className={className}
        style={{ width: "100%", height: "100%" }}
      />

      <style>{`
        .mapboxgl-popup-content {
          background: transparent !important;
          box-shadow: none !important;
          padding: 0 !important;
        }
        .mapboxgl-popup-tip {
          display: none !important;
        }
        .mapboxgl-ctrl-top-right {
          top: 10px !important;
        }
      `}</style>
    </div>
  );
}