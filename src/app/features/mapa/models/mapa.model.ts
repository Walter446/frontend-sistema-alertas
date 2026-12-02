export interface Shelter {
  id: string;
  lat: number;
  lng: number;
  name: string;
  capacity?: number;
  availableCapacity?: number;
}

export interface BlockedRoad {
  id: string;
  lat: number;
  lng: number;
  name?: string;
}

export type FloodZoneShape = 'CIRCLE' | 'POLYGON';

export interface FloodZonePoint {
  lat: number;
  lng: number;
}

export interface FloodZone {
  id: string;
  lat: number;
  lng: number;
  radius: number;
  shape?: FloodZoneShape;
  polygon?: FloodZonePoint[] | null;
  name?: string;
}

export interface IncidentRequest {
  type: string;
  description: string;
  latitude: number;
  longitude: number;
  imageUrl?: string;
}

export interface IncidentMarker {
  id: string;
  description: string;
  type: string;
  status: 'ACTIVE' | 'RESOLVED';
  source: string;
  latitude: number;
  longitude: number;
  createdAt: string;
}

export interface AlertMarker {
  id: string;
  title: string;
  description?: string;
  kind: 'roja' | 'precaucion' | 'informacion';
  label: string;
  sourceLabel?: string;
  sourceUrl?: string | null;
  locationLabel?: string | null;
  createdAt: string;
  latitude: number;
  longitude: number;
}

export interface MapData {
  shelters: Shelter[];
  blockedRoads: BlockedRoad[];
  floodZones: FloodZone[];
  alerts?: AlertMarker[];
}
