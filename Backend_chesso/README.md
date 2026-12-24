# CHEESO: servidor y checkout

Desde la raíz ejecuta `npm install`, `npm start` y abre **http://localhost:3000**. Configura una conexión PostgreSQL de desarrollo en `.env.local` con `DATABASE_URL`.

El sitio utiliza `POST /api/checkout-orders` para registrar pedidos y cotizaciones como invitado. Solicita nombre, celular peruano y distrito. El correo es opcional en la API. El servidor calcula S/ 21 por kg para compra unitaria y S/ 18 por kg para compra mayorista sin mínimo. El molde grande se guarda como cotización con peso e importe final pendientes.

El registro guarda los datos del cliente junto con la solicitud en PostgreSQL. La respuesta pública entrega el código y el estado pendiente de coordinación. Tras recibir esa respuesta el navegador habilita WhatsApp con el código. Repetir un envío con el mismo identificador recupera la solicitud guardada.

Los endpoints de autenticación, carrito y pedidos de cuenta siguen disponibles. El archivo local `data/db.json` continúa disponible para las API de desarrollo que no requieren PostgreSQL. El checkout de invitado necesita PostgreSQL también en local.

Consulta [DEPLOYMENT.md](../DEPLOYMENT.md) para la configuración de Vercel y la importación de datos. Ejecuta `npm test` desde la raíz para probar la API con datos temporales. `PORT` permite cambiar el puerto de desarrollo.
