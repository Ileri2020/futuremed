import { deliveryPricePerKm, pharmacyAddress } from "@/data/env";

export class GoogleMapsError extends Error {
  constructor(message: string, public readonly status = 502) {
    super(message);
    this.name = "GoogleMapsError";
  }
}

function getApiKey(): string {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    throw new GoogleMapsError("Google Maps is not configured. Please contact the pharmacy.", 503);
  }
  return apiKey;
}

async function mapsFetch(url: string, init?: RequestInit): Promise<any> {
  const response = await fetch(url, init);
  const data = await response.json();
  if (!response.ok) {
    console.error("Google Maps request failed:", response.status, data?.error?.message);
    throw new GoogleMapsError("Could not verify this address with Google Maps.");
  }
  return data;
}

export async function searchGooglePlaces(input: string) {
  const apiKey = getApiKey();
  const data = await mapsFetch("https://places.googleapis.com/v1/places:autocomplete", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "suggestions.placePrediction.placeId,suggestions.placePrediction.text.text",
    },
    body: JSON.stringify({ input, includedRegionCodes: ["ng"] }),
  });

  return (data.suggestions || [])
    .map((suggestion: any) => suggestion.placePrediction)
    .filter((prediction: any) => prediction?.placeId && prediction?.text?.text)
    .map((prediction: any) => ({
      placeId: prediction.placeId as string,
      description: prediction.text.text as string,
    }));
}

export type ResolvedGoogleAddress = {
  placeId: string | null;
  formattedAddress: string;
  latitude: number;
  longitude: number;
  city: string | null;
  state: string | null;
  zip: string | null;
  country: string | null;
};

function addressComponents(components: any[]) {
  const findComponent = (type: string) =>
    components.find((component: any) => component.types?.includes(type))?.longText || null;
  return {
    city: findComponent("locality") || findComponent("administrative_area_level_2"),
    state: findComponent("administrative_area_level_1"),
    zip: findComponent("postal_code"),
    country: findComponent("country"),
  };
}

export async function resolveGooglePlace(placeId: string): Promise<ResolvedGoogleAddress> {
  const apiKey = getApiKey();
  const data = await mapsFetch(
    `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`,
    {
      headers: {
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": "id,formattedAddress,location,addressComponents",
      },
    }
  );
  const latitude = Number(data.location?.latitude);
  const longitude = Number(data.location?.longitude);
  if (!data.formattedAddress || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new GoogleMapsError("Google Maps could not verify the selected address.", 400);
  }
  return {
    placeId: data.id || placeId,
    formattedAddress: data.formattedAddress,
    latitude,
    longitude,
    ...addressComponents(data.addressComponents || []),
  };
}

export async function reverseGeocodeGoogleLocation(
  latitude: number,
  longitude: number
): Promise<ResolvedGoogleAddress> {
  const apiKey = getApiKey();
  const params = new URLSearchParams({
    latlng: `${latitude},${longitude}`,
    key: apiKey,
  });
  const data = await mapsFetch(`https://maps.googleapis.com/maps/api/geocode/json?${params}`);
  const result = data.results?.[0];
  if (data.status !== "OK" || !result?.formatted_address) {
    if (data.status !== "ZERO_RESULTS") {
      console.error("Google Geocoding request failed:", data.status, data.error_message);
      throw new GoogleMapsError("Google Maps could not verify your current location.");
    }
    throw new GoogleMapsError("Google Maps could not find an address for this location.", 400);
  }
  return {
    placeId: result.place_id || null,
    formattedAddress: result.formatted_address,
    latitude,
    longitude,
    ...addressComponents(
      (result.address_components || []).map((component: any) => ({
        longText: component.long_name,
        types: component.types,
      }))
    ),
  };
}

export async function getDeliveryQuote(latitude: number, longitude: number) {
  const apiKey = getApiKey();
  const data = await mapsFetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "routes.distanceMeters",
    },
    body: JSON.stringify({
      origin: { address: pharmacyAddress },
      destination: { location: { latLng: { latitude, longitude } } },
      travelMode: "DRIVE",
      routingPreference: "TRAFFIC_UNAWARE",
    }),
  });
  const distanceMeters = Number(data.routes?.[0]?.distanceMeters);
  if (!Number.isFinite(distanceMeters) || distanceMeters < 0) {
    throw new GoogleMapsError("Google Maps could not calculate a delivery route.", 400);
  }
  const distanceKm = distanceMeters / 1000;
  return {
    distanceMeters,
    distanceKm,
    deliveryFee: Math.ceil(distanceKm * deliveryPricePerKm),
  };
}
