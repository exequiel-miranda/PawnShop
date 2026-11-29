/**
 * Construye la URL correcta para mostrar una imagen de DUI.
 *
 * Los valores guardados en la BD pueden ser:
 *  - Solo nombre de archivo: "679425863a5c9.jpg"  → "/dui/679425863a5c9.jpg" (o "http://localhost:5000/dui/..." en Electron)
 *  - URL completa Cloudinary: "https://res.cloudinary.com/..." → se usa tal cual
 *  - Data URI base64: "data:image/..." → se usa tal cual
 *  - Path ya formateado: "/dui/algo.jpg" → se usa tal cual (o con origen del backend en Electron)
 *  - Vacío / null → ""
 */
const API_BASE =
  import.meta.env.VITES_API_URL ||
  import.meta.env.VITE_API_URL ||
  'http://localhost:5000/api';
const BACKEND_ORIGIN = API_BASE.replace(/\/api\/?$/, '');

export function getDuiUrl(value) {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }

  const relativePath = trimmed.startsWith('/') ? trimmed : `/dui/${trimmed}`;

  // En Electron la app carga desde file://, por lo que rutas absolutas tipo "/dui/..."
  // apuntarían al disco raíz en vez del servidor Express local.
  const isFileProtocol =
    typeof window !== 'undefined' && window.location?.protocol === 'file:';

  return isFileProtocol ? `${BACKEND_ORIGIN}${relativePath}` : relativePath;
}

