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

1. Crea PostgreSQL en Neon o usa la integración Neon del proyecto de Vercel. Se seleccionó el plan gratuito y la autenticación propia de CHEESO.
2. Configura la conexión con pooling como `DATABASE_URL` en **Production** de Vercel. La URL debe incluir SSL. Nunca agregues esta variable al JavaScript público.
3. Para una importación autorizada de datos locales, configura la conexión del destino en `.env.local` siguiendo `.env.example`. Para desarrollo, pruebas y Preview utiliza una base separada de Production.
4. Ejecuta `npm run db:migrate`. Se crean `cheeso_users`, `cheeso_sessions`, `cheeso_carts` y `cheeso_orders`, con registros JSONB compatibles con los datos actuales. Los pedidos y usuarios conservan sus identificadores; las sesiones anteriores requieren iniciar sesión nuevamente. La migración no reemplaza registros en conflicto ni elimina el archivo original y puede repetirse.

En Vercel la API rechaza operaciones si falta `DATABASE_URL`. El checkout guarda nombre, celular, distrito y solicitud en una transacción. Tras confirmarse la escritura muestra un código y el enlace de WhatsApp. Las solicitudes quedan pendientes de coordinación. Los reintentos con el mismo identificador recuperan la solicitud anterior.

## Publicación

Importa el repositorio GitHub **Chesso** en Vercel con raíz `.`. La configuración está en `vercel.json`: framework **Other**, build `npm run build`, salida `Fronted_chesso`. Si Vercel no puede acceder al repositorio, habilita **Chesso** en su integración GitHub.

Verifica que la rama de producción de Vercel coincida con la rama de destino del pull request y que `DATABASE_URL` esté asignada al entorno Production. Tras aprobar las comprobaciones y fusionar el pull request, comprueba que Vercel despliegue el commit resultante y lo asigne al dominio de producción.

Comprueba `/api/health`. Debe devolver `ok: true` y `database: "postgresql"`. Revisa la navegación y los recursos públicos en producción. Los pedidos ficticios y las pruebas de reintentos se limitan a la base de pruebas.

## Archivos privados

`.gitignore` excluye `.env`, `.env.*` (excepto `.env.example`), `.vercel`, `node_modules`, la base local y capturas de la raíz. `.vercelignore` excluye la base local del despliegue. El código, fotos públicas, `package-lock.json`, `.env.example` y `vercel.json` sí se publican.

Comprueba la cuenta vinculada con `vercel whoami`. Las credenciales se administran mediante Vercel/Neon y nunca se incluyen en commits.
