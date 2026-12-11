# futuremed

## Map-based delivery pricing

The active implementation uses OpenStreetMap Nominatim for address lookup and OSRM for road distance. It requires no API key. Customers submit a full address to search (rather than sending a request on every keystroke), or can use their device location. Checkout recalculates the distance on the server from the pharmacy address in `data/env.ts`; pickup has no delivery charge. The rate is configured by `deliveryPricePerKm` in `data/env.ts`.

The public Nominatim and OSRM demo services are community resources with usage policies, rate limits, and no uptime guarantee. This integration is suitable for development and low-volume use, not high-volume production. It caches results and throttles requests within each app process; for higher volume, use a hosted provider or self-host the services. The Google implementation in `lib/google-maps.ts` is retained for possible future use but is not connected to the active routes.
