export interface Refugio {
  id: string;
  nombre: string;
  latitud: number;
  longitud: number;
}

export interface ViaBloqueada {
  id: string;
  latitud: number;
  longitud: number;
}

export interface ZonaInundacion {
  id: string;
  latitud: number;
  longitud: number;
  radio: number;
}

export interface CapasMapa {
  refugios: Refugio[];
  viasBloqueadas: ViaBloqueada[];
  zonasInundacion: ZonaInundacion[];
}
