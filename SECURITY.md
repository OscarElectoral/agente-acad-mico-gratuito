# Seguridad y privacidad

- Nunca guardar claves API, contraseñas, códigos MFA, cookies o tokens en archivos del repositorio.
- La clave Gemini se usa solamente en la variable de entorno del servidor `GEMINI_API_KEY`.
- El archivo `.env.example` contiene nombres de variables, no secretos reales.
- No compartir en el tutor información personal sensible ni documentos privados.
- Las preguntas se envían a Gemini mediante Interactions API con `store: false` en la solicitud.
- El registro de cursos se almacena localmente en el navegador en esta versión inicial. Cualquier persona con acceso al mismo perfil del navegador podría verlo.
- No registrar credenciales ni enlaces privados de certificados en un repositorio público.
- La clave que se compartió accidentalmente en una conversación debe revocarse. Utilizar únicamente una clave nueva.
- La aplicación todavía no tiene autenticación de usuarios ni base de datos; no debe utilizarse como sistema multiusuario hasta completar esa fase.
