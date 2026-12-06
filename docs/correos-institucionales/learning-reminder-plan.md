# Recordatorios de aprendizaje — diseño pendiente de activación

Estado: NO habilitado. No enviar por inicio de sesión ni por ausencia de una lección completada. No inferir consentimiento de registro, compra ni aceptación de términos.

## Reglas propuestas
- Consentimiento explícito separado para recordatorios, desactivado por defecto; registrar fecha de aceptación/revocación y versión del aviso; preferencia editable por el propio alumno y mecanismo de baja en cada correo.
- Procesador programado independiente del acceso al portal, aislado al workspace Guadalupe. Ejecutar una vez al día, horario CDMX; usar autenticación exclusiva de servidor y flag independiente desactivado por defecto.
- Matrícula vigente, curso publicado, correo confirmado, progreso real inferior a 100 y última actividad académica confiable. Si faltan datos, omitir. No asumir que completed_at representa toda la actividad; incorporar reproducción/actividad del taller Faro y guardado de ejercicios sin leer respuestas privadas.
- Propuesta de cadencia: días 7, 14 y 30 desde última actividad; no recuperar etapas vencidas en lote, máximo un correo por alumno cada siete días en todos sus cursos, máximo tres por ciclo de inactividad. Reiniciar ciclo solo tras actividad nueva comprobada. No enviar si hay curso completado, matrícula revocada o vencida, consentimiento revocado o entrega suprimida.
- Registrar identificador determinista por alumno, curso, ciclo y etapa en ggp_mail_outbox; adquisición atómica; comprobar consentimiento y vigencia justo antes del envío; idempotencia del proveedor y revisión de resultados inciertos. No habilitar reintentos ciegos.
- Usar learning_reminder del catálogo existente con communicationConsent=true solo después de verificar la preferencia en servidor; progreso calculado con las reglas reales de cada curso, nombre del curso verificado y CTA específica cuando exista. No copiar texto de ejercicios al correo.

## Condiciones de activación
1. Implementar preferencias con RLS, interfaz de perfil y baja; probar aislamiento y revocación.
2. Integrar actividad verificable y progreso por curso (incluido Faro de 12 capítulos), no solo ggp_academy_progress.completed_at.
3. Implementar planificador servidor y límites globales por alumno con control de concurrencia.
4. Pruebas: sin consentimiento, baja, progreso 100, matrícula vencida, curso borrador, sin telemetría, cambio de actividad, duplicados, varias matrículas, errores del proveedor, ejecución tardía y separación de workspaces.
5. Ejecutar vista previa sin envío y aprobar resultados antes de activar. Mantener envíos de bienvenida existentes independientes.
