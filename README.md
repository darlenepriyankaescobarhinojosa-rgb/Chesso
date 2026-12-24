# CHEESO

CHEESO es un catálogo de queso fresco pasteurizado elaborado en Cañete, Perú. El sitio permite revisar los productos, añadir moldes de 1 kg al carrito y registrar pedidos o cotizaciones como invitado.

## Funcionalidades

- Catálogo responsive con galería de fotos reales y ruleta 3D.
- Carrito persistente en el navegador. El servidor aplica S/21 por kg para compra unitaria y S/18 por kg para compra mayorista, sin mínimo.
- Cotización del molde grande con peso e importe final por confirmar.
- Registro de solicitudes en PostgreSQL. Un reintento con el mismo identificador recupera la solicitud existente.
- Enlace de coordinación manual por WhatsApp disponible después del registro. El cliente decide cuándo enviar el mensaje.

## Arquitectura y estructura

| Ruta | Función |
| --- | --- |
| `Fronted_chesso/` | HTML, CSS, JavaScript, imágenes y fuentes del sitio. |
| `Fronted_chesso/data/` | Catálogo de distritos de Perú y sus fuentes. Se comparte entre el formulario y la validación del servidor. |
| `api/` | Entradas HTTP de las funciones de Vercel. |
| `Backend_chesso/` | Servidor Node.js, validación de pedidos, acceso a PostgreSQL mediante `pg` y pruebas automatizadas. |
| `scripts/` | Validación del build e importación autorizada de datos locales. |
| `vercel.json` | Build, directorio público y cabeceras de seguridad. |

GitHub aloja el repositorio, Vercel sirve el frontend y las API en el mismo dominio, y Neon proporciona PostgreSQL.

## Instalación y ejecución

Usa Node.js 22.x y npm. Desde la raíz del repositorio, en PowerShell:

```powershell
npm ci
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm start
```

Abre [http://localhost:3000](http://localhost:3000). Para probar el checkout, configura `DATABASE_URL` en `.env.local` con una base de desarrollo aislada. El catálogo puede revisarse sin esa conexión.

| Variable | Uso |
| --- | --- |
| `DATABASE_URL` | Conexión PostgreSQL del servidor. Obligatoria para el checkout y para las API en Vercel. En Neon, utiliza el endpoint con pooling y TLS correspondiente al entorno. |
| `PORT` | Puerto opcional del servidor local. El valor predeterminado es `3000`. |
| `CHEESO_DB_PATH` | Ruta local opcional del archivo de desarrollo o del origen de una importación autorizada. |

El [archivo de ejemplo](.env.example) deja vacía la conexión. Configura las variables de cada entorno desde su gestor de secretos.

## Pruebas y despliegue

```powershell
npm test
npm run build
npm audit --omit=dev
```

Usa datos ficticios y una base independiente para las pruebas de pedidos y reintentos. En producción, verifica la portada, los recursos y `GET /api/health` por medio de solicitudes de lectura. La [guía de despliegue](DEPLOYMENT.md) describe la configuración de Vercel y Neon y las comprobaciones previas a la publicación.
