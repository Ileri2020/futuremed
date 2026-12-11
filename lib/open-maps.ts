import { deliveryPricePerKm, pharmacyAddress, supportEmail } from "@/data/env";

const nominatimBaseUrl = "https://nominatim.openstreetmap.org";
const osrmBaseUrl = "https://router.project-osrm.org";
const nominatimIntervalMs = 1000;
const cacheDurationMs = 24 * 60 * 60 * 1000;

export class MapProviderError extends Error {
  constructor(message: string, public readonly status = 502) {
    super(message);
    this.name = "MapProviderError";
  }
}

export type ResolvedMapAddress = {
  placeId: string | null;
  formattedAddress: string;
  latitude: number;
  longitude: number;
  city: string | null;
  state: string | null;
  zip: string | null;
  country: string | null;
};

type NominatimResult = {
  display_name?: string;
  lat?: string;
  lon?: string;
  osm_type?: "node" | "way" | "relation";
  osm_id?: number;
  address?: Record<string, string>;
};

type CachedValue = {
  expiresAt: number;
  value: unknown;
};

const responseCache = new Map<string, CachedValue>();
let nextNominatimRequestAt = 0;
let nextOsrmRequestAt = 0;

function getCached<T>(key: string): T | null {
  const cached = responseCache.get(key);
  if (!cached) return null;
  if (cached.expiresAt <= Date.now()) {
    responseCache.delete(key);
    return null;
  }
  return cached.value as T;
}

function cacheValue<T>(key: string, value: T): T {
  responseCache.set(key, { value, expiresAt: Date.now() + cacheDurationMs });
  return value;
}

async function waitForNominatimSlot() {
  const now = Date.now();
  const waitMs = Math.max(0, nextNominatimRequestAt - now);
  nextNominatimRequestAt = Math.max(now, nextNominatimRequestAt) + nominatimIntervalMs;
  if (waitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
}

async function waitForOsrmSlot() {
  const now = Date.now();
  const waitMs = Math.max(0, nextOsrmRequestAt - now);
  nextOsrmRequestAt = Math.max(now, nextOsrmRequestAt) + 1000;
  if (waitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
}

async function fetchNominatim<T>(url: URL, cacheKey: string): Promise<T> {
  const cached = getCached<T>(cacheKey);
  if (cached !== null) return cached;

  await waitForNominatimSlot();
  const response = await fetch(url, {
    headers: {
      "User-Agent": `FutureMedPharmacy/1.0 (delivery address lookup; ${supportEmail})`,
      "Accept-Language": "en",
    },
    signal: AbortSignal.timeout(10000),
  });
  const data = await response.json();
  if (!response.ok) {
    console.error("Nominatim request failed:", response.status, data?.error);
    throw new MapProviderError(
      response.status === 429
        ? "Address lookup is temporarily busy. Please wait a moment and try again."
        : "OpenStreetMap could not look up this address.",
      response.status === 429 ? 429 : 502
    );
  }
  return cacheValue(cacheKey, data as T);
}

function toResolvedAddress(result: NominatimResult): ResolvedMapAddress {
  const latitude = Number(result.lat);
  const longitude = Number(result.lon);
  if (!result.display_name || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new MapProviderError("OpenStreetMap returned an incomplete address.", 400);
  }
  const address = result.address || {};
  return {
    placeId: result.osm_type && result.osm_id ? `${result.osm_type}:${result.osm_id}` : null,
    formattedAddress: result.display_name,
    latitude,
    longitude,
    city: address.city || address.town || address.village || address.municipality || address.county || null,
    state: address.state || address.region || null,
    zip: address.postcode || null,
    country: address.country || null,
  };
}

export async function searchOpenMapPlaces(input: string) {
  const query = input.trim();
  if (query.length < 3) return [];
  const url = new URL(`${nominatimBaseUrl}/search`);
  url.search = new URLSearchParams({
    q: query,
    format: "jsonv2",
    addressdetails: "1",
    limit: "5",
    countrycodes: "ng",
  }).toString();
  const cacheKey = `search:${query.toLocaleLowerCase()}`;
  const results = await fetchNominatim<NominatimResult[]>(url, cacheKey);
  return results
    .filter((result) => result.osm_type && result.osm_id && result.display_name)
    .map((result) => ({
      placeId: `${result.osm_type}:${result.osm_id}`,
      description: result.display_name as string,
    }));
}

export async function resolveOpenMapPlace(placeId: string): Promise<ResolvedMapAddress> {
  const match = /^(node|way|relation):(\d+)$/.exec(placeId);
  if (!match) {
    throw new MapProviderError("Select an address from the OpenStreetMap search results.", 400);
  }
  const osmPrefix = { node: "N", way: "W", relation: "R" }[match[1] as "node" | "way" | "relation"];
  const url = new URL(`${nominatimBaseUrl}/lookup`);
  url.search = new URLSearchParams({
    osm_ids: `${osmPrefix}${match[2]}`,
    format: "jsonv2",
    addressdetails: "1",
  }).toString();
  const results = await fetchNominatim<NominatimResult[]>(url, `place:${placeId}`);
  if (!results[0]) {
    throw new MapProviderError("OpenStreetMap could not resolve the selected address.", 404);
  }
  return toResolvedAddress(results[0]);
}

export async function reverseGeocodeOpenMapLocation(
  latitude: number,
  longitude: number
): Promise<ResolvedMapAddress> {
  const roundedLatitude = latitude.toFixed(5);
  const roundedLongitude = longitude.toFixed(5);
  const url = new URL(`${nominatimBaseUrl}/reverse`);
  url.search = new URLSearchParams({
    lat: roundedLatitude,
    lon: roundedLongitude,
    format: "jsonv2",
    addressdetails: "1",
    zoom: "18",
  }).toString();
  const result = await fetchNominatim<NominatimResult>(
    url,
    `reverse:${roundedLatitude}:${roundedLongitude}`
  );
  return toResolvedAddress(result);
}

async function geocodePharmacy(): Promise<{ latitude: number; longitude: number }> {
  const url = new URL(`${nominatimBaseUrl}/search`);
  url.search = new URLSearchParams({
    q: pharmacyAddress,
    format: "jsonv2",
    limit: "1",
    countrycodes: "ng",
  }).toString();
  const results = await fetchNominatim<NominatimResult[]>(url, `pharmacy:${pharmacyAddress}`);
  const result = results[0];
  const latitude = Number(result?.lat);
  const longitude = Number(result?.lon);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new MapProviderError("OpenStreetMap could not locate the pharmacy address.", 502);
  }
  return { latitude, longitude };
}

export async function getOpenMapDeliveryQuote(latitude: number, longitude: number) {
  const origin = await geocodePharmacy();
  const cacheKey = `route:${origin.latitude.toFixed(5)}:${origin.longitude.toFixed(5)}:${latitude.toFixed(5)}:${longitude.toFixed(5)}`;
  const cachedQuote = getCached<{
    distanceMeters: number;
    distanceKm: number;
    deliveryFee: number;
  }>(cacheKey);
  if (cachedQuote) return cachedQuote;

  const coordinates = `${origin.longitude},${origin.latitude};${longitude},${latitude}`;
  const url = `${osrmBaseUrl}/route/v1/driving/${coordinates}?overview=false&alternatives=false&steps=false`;
  await waitForOsrmSlot();
  const response = await fetch(url, {
    headers: { "User-Agent": `FutureMedPharmacy/1.0 (${supportEmail})` },
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json();
  if (!response.ok || data.code !== "Ok") {
    console.error("OSRM route request failed:", response.status, data?.code, data?.message);
    throw new MapProviderError("OpenStreetMap could not calculate a road distance.", 502);
  }
  const distanceMeters = Number(data.routes?.[0]?.distance);
  if (!Number.isFinite(distanceMeters) || distanceMeters < 0) {
    throw new MapProviderError("OpenStreetMap returned an invalid road distance.", 502);
  }
  const distanceKm = distanceMeters / 1000;
  return cacheValue(cacheKey, {
    distanceMeters,
    distanceKm,
    deliveryFee: Math.ceil(distanceKm * deliveryPricePerKm),
  });
}
