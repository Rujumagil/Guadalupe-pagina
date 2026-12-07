# Webinar de reinvención: checklist de apertura
- La landing /webinar/ permanece cerrada por defecto y sin indexación.
- Las funciones SQL ggp_reinvention_webinar_availability() y ggp_register_reinvention_webinar(...) están instaladas en el proyecto Supabase existente. Solo service_role puede ejecutarlas. Registro transaccional por evento y contacto; no altera contactos existentes.
- Revisar y aprobar aviso de privacidad, condiciones gratuitas, fecha y horario con Guadalupe.
- Configurar un sitio Turnstile para guadalupegomezpezuela.com y guardar GGP_WEBINAR_TURNSTILE_SITE_KEY y GGP_WEBINAR_TURNSTILE_SECRET únicamente en Edge Functions. Desplegar ggp-webinar-registration con verificación JWT desactivada para este endpoint público únicamente (Turnstile validado en POST). Mantener GGP_WEBINAR_ENABLED distinto de true hasta aprobar.
- Configurar límites de solicitudes en el servicio público; verificar hostname y action. Probar registro, repetición del mismo correo, rechazo sin consentimiento o CAPTCHA y aislamiento del proyecto en ambiente de pruebas.
- Abrir exclusivamente el proyecto autorizado y su evento/sesión vinculados tras aprobación: proyecto approved/active, evento scheduled/active, sesión principal open, fecha futura, bandera GGP_WEBINAR_ENABLED=true. No abrir otros eventos.
- Confirmación por correo institucional y recordatorios aún no implementados; no prometer envío. Verificar remitente, consentimiento, idempotencia y entrega antes de activarlos.
- La disponibilidad y los permisos SQL fueron comprobados con el evento cerrado. No se efectuó un alta real.
