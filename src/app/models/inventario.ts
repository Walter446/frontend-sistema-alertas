export type EstadoStock = 'adecuado' | 'critico' | 'agotado';

export interface ItemInventario {
  id: string;
  nombre: string;
  cantidad: number;
  unidad: string;
  estado: EstadoStock;
}
