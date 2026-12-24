# CHEESO en Vercel y Neon

La web conserva sus archivos en `Fronted_chesso`. Las funciones de `api` reutilizan el backend existente y se publican en el mismo dominio.

## Desarrollo y pruebas

Desde la raíz del repositorio:

```powershell
npm install
npm test
npm run build
npm start
```

Abre `http://localhost:3000`. El checkout de la web necesita `DATABASE_URL` para registrar pedidos y cotizaciones. Las API de autenticación y carrito conservan su modo de desarrollo con `Backend_chesso/data/db.json`. Las pruebas usan datos temporales independientes.

## Base de datos

1. Identifica la base PostgreSQL existente en Neon y el rol del backend. Usa una base aislada para pruebas y Preview.
2. Configura la conexión con pooling como `DATABASE_URL` en **Production** de Vercel. La URL debe incluir SSL. Nunca agregues esta variable al JavaScript público.
3. Para una importación autorizada de datos locales, configura la conexión del destino en `.env.local` siguiendo `.env.example`. Para desarrollo, pruebas y Preview utiliza una base separada de Production.
4. Ejecuta `npm run db:migrate`. Se crean `cheeso_users`, `cheeso_sessions`, `cheeso_carts` y `cheeso_orders`, con registros JSONB compatibles con los datos actuales. Los pedidos y usuarios conservan sus identificadores; las sesiones anteriores requieren iniciar sesión nuevamente. La migración no reemplaza registros en conflicto ni elimina el archivo original y puede repetirse.

En Vercel la API rechaza operaciones si falta `DATABASE_URL`. El checkout guarda nombre, celular, distrito y solicitud en una transacción. Tras confirmarse la escritura muestra un código y el enlace de WhatsApp. Las solicitudes quedan pendientes de coordinación. Los reintentos con el mismo identificador recuperan la solicitud anterior.

## Publicación

El proyecto Vercel **cheeso** usa el repositorio GitHub **Chesso**, con raíz `.`. La configuración en `vercel.json` define el framework **Other**, el build `npm run build` y la salida pública `Fronted_chesso`. El proyecto declara Node.js 22.x en `package.json`.

Antes de fusionar a `main`, confirma que el plan del equipo permite el uso comercial, que `DATABASE_URL` está asignada al entorno Production y que el Preview del PR pasó con su propia base. Tras la fusión, comprueba que Vercel asigne el despliegue del commit resultante al dominio de producción. [Términos de Vercel](https://vercel.com/legal/terms)

Comprueba `/api/health`. Debe devolver `ok: true` y `database: "postgresql"`. Revisa la navegación y los recursos públicos en producción. Los pedidos ficticios y las pruebas de reintentos se limitan a la base de pruebas.

## Archivos privados

`.gitignore` excluye `.env`, `.env.*` (excepto `.env.example`), `.vercel`, `node_modules`, la base local y capturas de la raíz. `.vercelignore` excluye la base local del despliegue. El código, fotos públicas, `package-lock.json`, `.env.example` y `vercel.json` sí se publican.

Comprueba la cuenta vinculada con `vercel whoami`. Las credenciales se administran mediante Vercel/Neon y nunca se incluyen en commits.
