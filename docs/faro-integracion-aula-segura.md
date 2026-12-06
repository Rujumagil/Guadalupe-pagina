# Integración audiovisual — La Mujer del Faro

Estado: propuesta técnica, no desplegada.

## Reglas de compatibilidad

- Mantener los 15 identificadores de actividades oficiales, sus respuestas, progreso y criterios de constancia. No eliminar los módulos históricos.
- No reutilizar respuestas estructuradas por índice para nuevas preguntas: conservar el contenido anterior íntegro y versionar los formularios.
- No activar el nuevo recorrido hasta cotejar contenido hablado y obtener una correspondencia explícita entre capítulos, actividades y activos Mux.
- Separar el catálogo curricular del estado de matrícula y del registro de progreso.

## Reproducción privada

El endpoint nicteha-video-api actual autoriza exclusivamente al administrador del proyecto Eterni. Mantener esa autorización para upload/list/preview/status. Crear una ruta de reproducción de estudiante independiente, que valide el token con el proyecto de autenticación de la academia, consulte la matrícula activa o completada no vencida para el usuario autenticado, curso y workspace exactos, y resuelva el activo desde un mapa administrado por el servidor. Nunca aceptar un assetId arbitrario del estudiante. No utilizar claves privilegiadas en el cliente. Emitir únicamente tokens Mux de política signed después de comprobar estado ready. Fallar cerrado si faltan configuraciones o asociación. No registrar URLs firmadas ni tokens.

## Pruebas requeridas

- Sin token, token inválido, matrícula ausente/vencida, curso incorrecto, capítulo desconocido: denegar.
- Matrícula válida y activo privado ready: reproducir únicamente el activo asociado.
- Activo no listo o asociación ausente: mensaje de disponibilidad, sin revelar tokens.
- Registros previos: conservar respuestas completas, estados y elegibilidad de constancia.
- Regresión de Legado, libros, sesión y carga administrativa Mux.
- Verificar producción después del despliegue y con una cuenta de alumna autorizada.
