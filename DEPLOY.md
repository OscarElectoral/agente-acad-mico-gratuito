# Publicar la aplicación en Vercel

## Estado
El repositorio ya contiene una aplicación Next.js y una ruta de servidor para el tutor Gemini. La aplicación todavía no está publicada hasta completar la importación en Vercel.

## 1. Importar el repositorio
1. Abre https://vercel.com/new/import
2. Inicia sesión con GitHub.
3. Autoriza a Vercel únicamente el repositorio `OscarElectoral/agente-acad-mico-gratuito`.
4. Selecciona ese repositorio.
5. Nombre sugerido: `agente-academico-gratuito`.
6. Framework: Next.js (detección automática).
7. Root Directory: `./`.
8. Antes de desplegar, comprueba que el plan seleccionado no exige tarjeta, facturación ni upgrade. Si aparece un cobro o requisito de pago, detente.
9. Pulsa Deploy.

## 2. Configurar Gemini en Vercel
El secreto guardado en GitHub Actions NO se copia automáticamente a Vercel. La función del tutor que se ejecuta en Vercel necesita su propia variable de entorno.

1. Abre el proyecto en Vercel.
2. Ve a Settings > Environment Variables.
3. Crea `GEMINI_API_KEY` y pega directamente la clave nueva y rotada de Google AI Studio. No la pegues en GitHub como archivo, en el navegador ni en el chat.
4. Crea `GEMINI_MODEL` con valor `gemini-4-hydrogen`.
5. Crea `TUTOR_ACCESS_CODE` con una frase de acceso larga y única (mínimo 24 caracteres). No la compartas ni la guardes en el repositorio. El tutor exigirá este código temporal mientras todavía no esté implementado el inicio de sesión individual.
6. Selecciona Production, Preview y Development según dónde quieras habilitar el tutor.
7. Guarda y vuelve a desplegar el proyecto para que las variables se apliquen.

Si el plan gratuito no permite continuar sin pago, no introduzcas una tarjeta: detén la publicación y consulta antes de cambiar de servicio.

## 3. Verificar el tutor
Después del despliegue:
1. Abre la URL de Vercel.
2. Envía al tutor: "Explica qué es una API en tres frases".
3. Si aparece un error de configuración, revisa que `GEMINI_API_KEY` esté configurada en Vercel y que la clave sea una clave nueva, no la que se compartió anteriormente.
4. Si aparece límite de uso, espera y revisa los límites gratuitos vigentes de Google AI Studio. No actives facturación para resolverlo sin autorización.

## 4. Límites conocidos de esta primera versión
- El catálogo y su progreso se guardan en el almacenamiento local del navegador.
- Los datos no se sincronizan entre computador y celular.
- El inicio de sesión individual con Google/correo y la base de datos todavía no están implementados. El código temporal compartido es solo una protección provisional, no sustituye cuentas de usuario.
- El tutor usa la API de Gemini desde el servidor; la clave no se envía al navegador.
- El tutor no navega ni completa plataformas de cursos automáticamente.
- No se ha validado todavía la expedición ni verificación de certificados del curso de Google Skills.

## 5. Próxima fase
Configurar autenticación Google y correo, almacenamiento privado en base de datos, biblioteca de materiales y un módulo de credenciales con enlaces de verificación.
