# Comunidad IXCHEL — invitación institucional

Estado: pendiente de activación. No enviar invitaciones hasta verificar consentimiento, membresías históricas y disponibilidad de la comunidad.

## Política propuesta
- Una invitación por alumno, a partir de 15 días desde su registro, para altas posteriores al corte configurado. No realizar campañas retroactivas.
- Verificar en servidor correo confirmado, pertenencia al workspace Guadalupe, consentimiento explícito para promociones de comunidad, no revocado y separado de recordatorios académicos. Ausencia de consentimiento significa no enviar.
- Excluir miembros activos y revocados de ggp_academy_community_members. Verificar también membresías históricas de Eterni antes de considerar a alguien no miembro; ausencia de registro en Nicté Ha no prueba ausencia de membresía histórica.
- No enviar hasta confirmar destino público de información y disponibilidad de la oferta. No prometer precio, renovación, acceso ni beneficios no verificados. No activar pagos ni membresías.
- Procesador de servidor programado independiente del login, con flag propio deshabilitado por defecto, autenticación de servidor y límites de frecuencia compartidos con otros correos opcionales.
- Usar renderMail('ixchel_invite', {firstName, communicationConsent:true, isMember:false}) solo tras verificaciones reales; incluir mecanismo funcional de baja y preferencias.
- Clave idempotente ixchel_invite:<user_id>, registro en ggp_mail_outbox, claim atómico, supresión de duplicados y revisión de resultados inciertos. No reintentar ciegamente.

## Bloqueos y pruebas
1. Preferencias de comunicaciones explícitas, interfaz de alumno, RLS, revocación y enlace funcional de baja.
2. Conciliar membresías históricas, disponibilidad comercial y ruta de información. Renovación/vencimiento Stripe siguen fuera de alcance.
3. Probar consentimiento ausente/revocado, miembro activo/revocado/histórico, registro anterior al corte, cuenta sin confirmar, duplicados, concurrencia y aislamiento entre workspaces.
4. Ejecutar selección en modo simulación, revisar resultados y solo después habilitar el envío real.

No modifica datos, precios, membresías, Stripe ni automatizaciones de bienvenida existentes.
