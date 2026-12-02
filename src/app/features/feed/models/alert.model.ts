export type AlertKind = 'roja' | 'precaucion' | 'informacion';

export interface AlertItem {
  id: string;
  kind: AlertKind;
  icon: string;
  label: string;
  createdAt: string;
  publishedAt?: string;
  title: string;
  description?: string;
  image?: string;
  actionLabel?: string;
  actionIcon?: string;
  latitude?: number | null;
  longitude?: number | null;
  source?: string;
  sourceLabel?: string;
  sourceUrl?: string | null;
  locationLabel?: string | null;
  zoneName?: string | null;
}
