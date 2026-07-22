# Activar el portal privado de carga documental

Este Web App recibe archivos sin compartir carpetas con los usuarios. Crea una
carpeta por cédula y mantiene todo el contenido privado para
`nmolinasalazar@gmail.com`. También registra la autorización y envía un correo
de confirmación al usuario.

## Requisitos de seguridad

- Inicia sesión en Google únicamente con `nmolinasalazar@gmail.com`.
- La carpeta padre `1YwrUEbCsCq8EIUFaKQ1zvhrC93zHonvh` debe pertenecer a esa
  misma cuenta y tener el acceso general **Restringido**.
- No compartas la carpeta padre ni las carpetas individuales.
- Activa la verificación en dos pasos de la cuenta.

El código comprueba la cuenta efectiva y el propietario de la carpeta. Si no
son `nmolinasalazar@gmail.com`, detiene la carga.

## Instalación

1. Abre <https://script.google.com> usando `nmolinasalazar@gmail.com` y crea un
   proyecto nuevo.
2. Copia `Code.gs` en el archivo del mismo nombre.
3. Crea un archivo HTML llamado exactamente `Upload` y copia `Upload.html`.
4. Selecciona **Implementar → Nueva implementación → Aplicación web**.
5. Configura **Ejecutar como: Yo** y **Quién tiene acceso: Cualquier usuario**.
   Los visitantes acceden al portal, no a Drive.
6. Autoriza Drive, Hojas de cálculo y envío de correo.
7. Copia la URL terminada en `/exec` y reemplaza
   `PEGAR_AQUI_URL_APPS_SCRIPT` en `index.html`.
8. Publica `index.html` y realiza las pruebas de la siguiente sección.

## Pruebas obligatorias

1. Envía un PDF pequeño con un correo de prueba.
2. Comprueba que se creó una sola carpeta con la cédula.
3. En **Compartir**, confirma que el acceso general sea **Restringido** y que no
   aparezcan personas distintas de `nmolinasalazar@gmail.com`.
4. Repite la carga con la misma cédula: debe reutilizar la carpeta.
5. Comprueba el correo de confirmación.
6. Revisa `Registro privado de cargas documentales` dentro de la carpeta padre.
7. Prueba un archivo mayor de 8 MB y uno no permitido: ambos deben rechazarse.

## Actualizaciones

Después de modificar `Code.gs` o `Upload.html`, abre **Implementar → Administrar
implementaciones → Editar → Nueva versión**. La URL `/exec` se conserva.
