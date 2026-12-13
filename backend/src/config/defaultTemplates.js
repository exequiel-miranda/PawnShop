/**
 * Plantillas oficiales de Word alojadas en Cloudinary.
 * Se utilizan como datos iniciales para la base de datos (MongoDB)
 * y como respaldo seguro en caso de que MongoDB esté operando en modo memoria/fallback.
 */
export const DEFAULT_TEMPLATES = [
  {
    clave: 'declaracion_jurada_base',
    nombre: 'Declaración Jurada',
    descripcion: 'Documento de declaración jurada para contratos de empeño',
    cloudinaryUrl: 'https://res.cloudinary.com/dih3ryab0/raw/upload/v1794334025/plantillas/declaracion_jurada_base',
    cloudinaryPublicId: 'plantillas/declaracion_jurada_base',
    tamanioBytes: 14161,
    activa: true
  },
  {
    clave: 'mutuo_base',
    nombre: 'Contrato de Mutuo',
    descripcion: 'Contrato de mutuo para préstamos con garantía prendaria',
    cloudinaryUrl: 'https://res.cloudinary.com/dih3ryab0/raw/upload/v1794337344/plantillas/mutuo_base',
    cloudinaryPublicId: 'plantillas/mutuo_base',
    tamanioBytes: 23292,
    activa: true
  },
  {
    clave: 'dacion_base',
    nombre: 'Contrato de Dación en Pago',
    descripcion: 'Contrato de dación en pago',
    cloudinaryUrl: 'https://res.cloudinary.com/dih3ryab0/raw/upload/v1794334026/plantillas/dacion_base',
    cloudinaryPublicId: 'plantillas/dacion_base',
    tamanioBytes: 19853,
    activa: true
  },
  {
    clave: 'ticket_base',
    nombre: 'Ticket de Contrato',
    descripcion: 'Ticket de recibo para contratos de empeño',
    cloudinaryUrl: 'https://res.cloudinary.com/dih3ryab0/raw/upload/v1794334027/plantillas/ticket_base',
    cloudinaryPublicId: 'plantillas/ticket_base',
    tamanioBytes: 14843,
    activa: true
  },
  {
    clave: 'recibo_apartado',
    nombre: 'Recibo de Apartado',
    descripcion: 'Recibo para prendas en apartado/reserva',
    cloudinaryUrl: 'https://res.cloudinary.com/dih3ryab0/raw/upload/v1794334028/plantillas/recibo_apartado',
    cloudinaryPublicId: 'plantillas/recibo_apartado',
    tamanioBytes: 13661,
    activa: true
  },
  {
    clave: 'recibo_compra',
    nombre: 'Recibo de Compra',
    descripcion: 'Recibo para compra directa de artículos',
    cloudinaryUrl: 'https://res.cloudinary.com/dih3ryab0/raw/upload/v1794334028/plantillas/recibo_compra',
    cloudinaryPublicId: 'plantillas/recibo_compra',
    tamanioBytes: 28063,
    activa: true
  },
  {
    clave: 'conoce_tu_cliente',
    nombre: 'Conoce a tu cliente',
    descripcion: 'Formulario de perfil general y declaración del cliente (KYC)',
    cloudinaryUrl: 'https://res.cloudinary.com/dih3ryab0/raw/upload/v1797191633/plantillas/conoce_tu_cliente',
    cloudinaryPublicId: 'plantillas/conoce_tu_cliente',
    tamanioBytes: 11220,
    activa: true
  },
  {
    clave: 'autorizacion_datos',
    nombre: 'Autorización de Datos Personales',
    descripcion: 'Consentimiento informado para el manejo de datos personales del cliente',
    cloudinaryUrl: 'https://res.cloudinary.com/dih3ryab0/raw/upload/v1797194629/plantillas/autorizacion_datos',
    cloudinaryPublicId: 'plantillas/autorizacion_datos',
    tamanioBytes: 11199,
    activa: true
  }
];

