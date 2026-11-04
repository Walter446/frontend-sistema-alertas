export interface Incidente {
  id: string;
  titulo: string;
  descripcion: string;
  latitud?: number;
  longitud?: number;
  tipo?: string;
  fecha?: string;
}

export interface CrearIncidente {
  titulo: string;
  descripcion: string;
  latitud?: number;
  longitud?: number;
  tipo?: string;
}
