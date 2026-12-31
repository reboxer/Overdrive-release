// Shared: /api calls for the MQTT connections.
import { apiChange, apiGet } from '@api/client';

export interface MqttSettings {
  name: string;
  brokerUrl: string;
  port: number;
  topic: string;
  username: string;
  /** Never read back; left out, the stored one stays. */
  password?: string;
  /** Cloudflare Access service token, for a wss:// broker behind it. */
  accessClientId: string;
  /** As the password. */
  accessClientSecret?: string;
  clientId: string;
  qos: number;
  minIntervalSeconds: number;
  maxIntervalSeconds: number;
  /** 0: as the max interval. */
  parkedIntervalSeconds: number;
  chargingIntervalSeconds: number;
  changeOnly: boolean;
  homeAssistantDiscovery: boolean;
  discoveryPrefix: string;
  heartbeatSendAll: boolean;
  flushOnStateChange: boolean;
  /** The car's alerts, as Home Assistant events. */
  homeAssistantEvents: boolean;
  allowControl: boolean;
  retainMessages: boolean;
  enabled: boolean;
}

export interface MqttConnection extends Partial<MqttSettings> {
  id: string;
  /** What older versions had in place of the min and max. */
  publishIntervalSeconds?: number;
  status?: {
    connected?: boolean;
    running?: boolean;
    totalPublishes?: number;
    failedPublishes?: number;
    lastPublishTime?: number;
    lastError?: string;
    proxyActive?: boolean;
  };
}

interface ConnectionsReply {
  success?: boolean;
  connections?: MqttConnection[];
  maxConnections?: number;
}

export async function getMqttConnections(): Promise<ConnectionsReply> {
  const r = await apiGet<ConnectionsReply>('/api/mqtt/connections');
  if (!r?.success) throw new Error();
  return r;
}

/** The same connections with how they are doing. */
export async function getMqttStatus(): Promise<MqttConnection[]> {
  const r = await apiGet<ConnectionsReply>('/api/mqtt/status');
  if (!r?.success || !r.connections) throw new Error();
  return r.connections;
}

export async function getMqttTelemetry(): Promise<Record<string, unknown>> {
  const r = await apiGet<{
    success?: boolean;
    telemetry?: Record<string, unknown>;
  }>('/api/mqtt/telemetry');
  return (r?.success && r.telemetry) || {};
}

export const addMqtt = (settings: MqttSettings) =>
  apiChange('POST', '/api/mqtt/connections', settings);
/** Only the fields sent change. */
export const updateMqtt = (id: string, change: Partial<MqttSettings>) =>
  apiChange('PUT', `/api/mqtt/connections/${id}`, change);
export const deleteMqtt = (id: string) =>
  apiChange('DELETE', `/api/mqtt/connections/${id}`);
