# Tráfico web de Guadalupe — Cloudflare → CRM privado

## Qué ya está implementado

- La web pública envía mediciones con `CloudflareWebAnalytics` y su beacon.
- `/panel/` consulta las métricas por `workspace_id` desde las tablas ya existentes en Compás One.
- El panel presenta visitas, páginas vistas, promedio de páginas por visita, visitas diarias, páginas populares, referidos, dispositivos y países.
- El propietario o administrador puede vincular y sincronizar Cloudflare desde **Tráfico web**.
- La API segura está en el repositorio `Rujumagil/compas-one`, ruta `/api/public/guadalupe/cloudflare`, y exige sesión de Supabase, membresía activa, rol propietario/administrador y acceso comercial a Integraciones.
- No aparece el panel genérico ni las herramientas internas de Compás One al cliente.

## Para activar con datos reales

1. Publicar primero la ruta nueva en Compás One. Confirmar que el dominio configurado en `ANALYTICS_API_URL` coincide con el backend efectivamente publicado.
2. Validar que el workspace de Guadalupe tenga un plan activo con permiso de escritura e integración Cloudflare. **No se omiten los permisos del plan**.
3. En la cuenta Cloudflare que tiene el sitio medido, crear un API Token de acceso restringido, con los permisos de lectura de Web Analytics/Account Analytics necesarios. No copiarlo a GitHub, al chat, ni a archivos.
4. Ingresar en `https://guadalupegomezpezuela.com/panel/`, acceder a **Tráfico web** y completar Account ID y API Token una sola vez.
5. El backend buscará el sitio que corresponda al beacon o al dominio permitido, cifrará el token y descargará los últimos 30 días. Si no coincide, la conexión se rechaza.
6. Comprobar que la fecha de sincronización se actualice, que aparezcan visitas/páginas reales y que `Inicio` muestre el mismo agregado de 30 días. El botón «Actualizar estadísticas» permite sincronizar a solicitud.

## Validaciones y seguridad

- Ejecutar `node --test tests/portal-web-traffic.test.mjs tests/portal-crm.test.mjs`.
- Ejecutar `npm run typecheck && npm run lint && npm run build` en la web.
- En Compás One ejecutar `node --test tests/guadalupe-cloudflare-api.test.mjs` y la compilación del paquete `apps/web`.
- Probar usuario sin sesión, usuario de otro workspace, rol de agente, plan sin Integraciones, token incorrecto y sitio de otra cuenta: todas estas acciones deben ser rechazadas.
- Verificar los permisos CORS para el dominio real y para la vista previa de GitHub Pages.
- Nunca solicitar ni guardar service-role ni credenciales de Cloudflare en el navegador.

## Límites y criterios de interpretación

- Las visitas y páginas vistas provienen de Cloudflare Web Analytics, no de Meta Ads; no representan necesariamente personas únicas.
- Las dimensiones mostradas representan una ventana de 30 días (independiente del selector de 7 días del gráfico).
- Los datos son la **última sincronización registrada**, no una consulta instantánea.
- El refresco es manual, no hay cron programado en esta fase. Para un reporte diario automático habrá que activar un scheduler autenticado y verificar límites de la API.
- No se registran nombres, datos médicos ni conversaciones de visitantes en estas tablas.

## Pendiente de operación

La programación queda lista para revisión y despliegue, pero **la conexión real no se considera activa** hasta que el titular configure el token y se compruebe un primer lote de métricas provenientes de Cloudflare.
