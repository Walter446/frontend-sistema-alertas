export type TipoAlerta = 'ROJA' | 'PRECAUCION' | 'INFORMACION';

export interface Alerta {
  id: string;
  tipo: TipoAlerta;
  titulo: string;
  descripcion?: string;
  imagenUrl?: string;
  fecha: string;
  latitud?: number;
  longitud?: number;
}
