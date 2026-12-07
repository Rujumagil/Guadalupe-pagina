# Recorrido del participante
Cuatro correos transaccionales: confirmación + bienvenida (un solo mensaje), recordatorio 24 h, recordatorio 1 h, agradecimiento solo a asistentes confirmados. Hora de Ciudad de México, logo oficial y texto alternativo.
## Apertura
- El proyecto, evento y sesión deben estar autorizados; el evento y sesión deben concluirse para el agradecimiento. No se envía a cancelados ni a registros sin consentimiento.
- La tabla ggp_webinar_mail_outbox y RPC ggp_claim_reinvention_webinar_mail ya fueron creadas y verificadas en modo cerrado. La función reclama un mensaje vencido por llamada con clave única registro/tipo. No hay cron activo. Los mensajes no se reintentan automáticamente si el resultado es incierto.
- Desplegar ggp-webinar-mail tras revisión; guardar GGP_WEBINAR_MAIL_RUN_TOKEN (secreto aleatorio exclusivo), GGP_COMPAS_MAIL_API_KEY y mantener GGP_WEBINAR_MAIL_ENABLED desactivado. El endpoint solo acepta POST autenticado con ese token privado. No exponerlo en navegador. Configurar programador de servidor con secreto; ejecutar pruebas con destinatario controlado antes de activar.
- Confirmar enlace de reunión válido y aprobado. El remitente reutiliza el dominio institucional configurado; verificar envío y recepción. Revisar manualmente registros processing/review_required con Resend antes de decidir reenvío. Accepted significa aceptación por proveedor, no entrega confirmada.
## Comercial: borrador, no programado
Asunto: ¿Quieres llevar tu aprendizaje al siguiente nivel?
Hola, [nombre]. Si el encuentro te abrió nuevas posibilidades y deseas conocer nuestra formación en coaching, puedo compartirte el programa, los requisitos y las condiciones vigentes. Responde a este mensaje o solicita información desde el sitio oficial. Guadalupe Gómez Pezuela.
Enviar únicamente cuando la persona haya solicitado información comercial o dado consentimiento separado y vigente. NORA podrá proponer seguimiento tras validar esa autorización; no enviar mensajes automáticamente ni interpretar la participación como intención de compra.
