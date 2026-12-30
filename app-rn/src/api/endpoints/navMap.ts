// Shared: the map's settings: routing key, Google Maps key and the driver-cluster projection.
import { apiChange, apiGet } from '@api/client';

interface RoutingStatus {
  success?: boolean;
  hasKey?: boolean;
  endpoint?: string;
}

export type GoogleApi = 'tiles' | 'routes' | 'places' | 'geocode';
export type GoogleSku =
  | 'tiles'
  | 'routes'
  | 'routesTraffic'
  | 'autocomplete'
  | 'placeDetails'
  | 'textSearch'
  | 'geocode';
export type GoogleFeature =
  | 'basemap'
  | 'traffic'
  | 'routing'
  | 'routeTraffic'
  | 'search';
export type Pricing = 'global' | 'india';
type PerSku = Partial<Record<GoogleSku, number>>;

export interface GoogleProbe {
  apiState?: Partial<Record<GoogleApi, string>>;
  apiReason?: Partial<Record<GoogleApi, string>> | null;
}

export interface GoogleStatus extends GoogleProbe {
  success?: boolean;
  hasKey?: boolean;
  enabled?: boolean;
  termsAccepted?: boolean;
  features?: Partial<Record<GoogleFeature, boolean>>;
  pricing?: Pricing;
  suggestedPricing?: Pricing;
  recommended?: PerSku;
  recommendedPaid?: PerSku;
  caps?: PerSku;
  validatedMs?: number;
  resetAtMs?: number;
  spendMode?: 'free' | 'paid';
  monthlyBudgetCents?: number;
  estimatedSpendCents?: number;
  usage?: {
    day?: PerSku;
    month?: PerSku;
    allowance?: PerSku;
    latches?: Partial<
      Record<GoogleApi, { reason?: string; untilMs?: number } | null>
    >;
    resetAtMs?: number;
  } | null;
}

export type GoogleSettings = Partial<Record<GoogleFeature, boolean>> & {
  pricing?: Pricing;
  spendMode?: 'free' | 'paid';
  monthlyBudgetCents?: number;
};

/** `clusterSize`: the one it uses, saved or the car's own (29, 30 or 31). */
type Projecting = { projecting: boolean; clusterSize?: number };

export const navMapApi = {
  routing: () => apiGet<RoutingStatus>('/api/navmap/routing/status'),
  saveRouting: (endpoint: string, apiKey: string) =>
    apiChange('POST', '/api/navmap/routing/setup', { endpoint, apiKey }),
  clearRouting: () => apiChange('POST', '/api/navmap/routing/clear', {}),
  google: () => apiGet<GoogleStatus>('/api/navmap/google/status'),
  setupGoogle: (body: {
    apiKey: string;
    acceptTerms: boolean;
    pricing: Pricing;
  }) => apiChange<GoogleProbe>('POST', '/api/navmap/google/setup', body),
  testGoogle: () =>
    apiChange<GoogleProbe>('POST', '/api/navmap/google/test', {}),
  setGoogle: (body: GoogleSettings) =>
    apiChange('POST', '/api/navmap/google/settings', body),
  clearGoogle: () => apiChange('POST', '/api/navmap/google/clear', {}),
  cluster: () => apiGet<Partial<Projecting>>('/api/navmap/cluster/status'),
  startCluster: () =>
    apiChange<Projecting>('POST', '/api/navmap/cluster/start', {}),
  stopCluster: () =>
    apiChange<Projecting>('POST', '/api/navmap/cluster/stop', {}),
};
