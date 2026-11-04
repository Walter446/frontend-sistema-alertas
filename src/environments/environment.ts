// Claves públicas de cliente: se exponen en el bundle y no deben
// usarse para almacenar secretos. Para información sensible, usar
// variables de entorno del backend/servidor.
export const environment = {
  maptilerApiKey: '5SDHCuQINShPjv8AhcP8',
  apiBaseUrl: 'http://localhost:3000',
  keycloak: {
    url: 'http://localhost:8080',
    realm: 'Integrador2Realm',
    clientId: 'frontend'
  }
};
