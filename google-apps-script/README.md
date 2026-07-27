# Portal privado y configurable de carga documental

Este proyecto de Google Apps Script es una **plantilla**: cualquier contador
público puede desplegar su propia copia, configurarla con sus propios datos
(nombre, dirección, contacto, logo y colores) e iniciar sesión con su cuenta
de Google para administrarla, sin tocar código.

Recibe archivos sin compartir carpetas con los usuarios: crea una carpeta por
cédula en el Drive del contador, mantiene todo el contenido privado, registra
la autorización y envía un correo de confirmación al usuario.

## Cómo funciona la personalización

Toda la configuración (nombre del contador, título profesional, empresa,
ciudad, dirección, teléfono, WhatsApp, correo, logo y colores) se guarda con
`PropertiesService` dentro del propio proyecto de Apps Script — no hay que
editar `Code.gs` para cada contador. Se administra desde un panel web
(`Admin.html`) protegido con inicio de sesión de Google.

Un mismo proyecto de Apps Script necesita **dos despliegues** (Web Apps)
porque cada uno necesita un modo de ejecución distinto:

| Despliegue | Uso | Ejecutar como | Quién tiene acceso |
|---|---|---|---|
| **A · Portal público** | Los clientes suben documentos (`page=upload`) y el sitio público lee la configuración (`page=config`) | Yo (el propietario del script) | Cualquier usuario |
| **B · Panel de administración** | El contador inicia sesión con Google y configura sus datos (`page=admin`) | Usuario que accede a la app web | Cualquier usuario con cuenta de Google |

El despliegue A permite que los clientes suban archivos sin tener cuenta de
Google ni acceso a Drive. El despliegue B es el único que puede identificar
con certeza la cuenta de Google que abre el panel, por eso ahí vive el login.
Ambos despliegues comparten el mismo código y la misma configuración guardada.

## Requisitos de seguridad

- El proyecto de Apps Script debe crearse con la cuenta de Google del propio
  contador (esa cuenta será la que reclame el panel de administración).
- Nunca compartas manualmente la carpeta raíz ni las carpetas individuales:
  el script las mantiene privadas automáticamente.
- Activa la verificación en dos pasos de la cuenta.
- Solo la primera cuenta que reclama el panel (`?page=admin`) queda como
  administradora; nadie más puede modificar la configuración después.

## Instalación

1. Abre <https://script.google.com> con la cuenta de Google del contador y
   crea un proyecto nuevo.
2. Copia `Code.gs` en el archivo del mismo nombre.
3. Crea un archivo HTML llamado exactamente `Upload` y copia `Upload.html`.
4. Crea un archivo HTML llamado exactamente `Admin` y copia `Admin.html`.
5. **Despliegue A (portal público):** **Implementar → Nueva implementación →
   Aplicación web**. Configura **Ejecutar como: Yo** y **Quién tiene acceso:
   Cualquier usuario**. Copia la URL terminada en `/exec`.
6. **Despliegue B (panel admin):** **Implementar → Nueva implementación →
   Aplicación web** (una implementación adicional, mismo proyecto). Configura
   **Ejecutar como: Usuario que accede a la aplicación web** y **Quién tiene
   acceso: Cualquier usuario con cuenta de Google**. Copia esa URL `/exec`
   por separado; es tu panel privado, no la compartas.
7. Autoriza Drive, Hojas de cálculo y envío de correo cuando el sistema lo
   solicite.
8. Abre la URL del **despliegue B** (`.../exec?page=admin`), inicia sesión
   con tu cuenta de Google y pulsa **"Usar esta cuenta como administradora"**.
9. Completa el formulario de configuración (nombre, título profesional,
   empresa, ciudad, dirección, teléfono, WhatsApp, correo, logo y colores) y
   guarda.
10. En `index.html`, reemplaza el valor de `PORTAL_URL` (dentro del
    `<script>` final) por la URL del **despliegue A**.
11. Publica `index.html` y realiza las pruebas de la siguiente sección.

La página pública (`index.html`) consulta automáticamente `page=config` en
el despliegue A al cargar y actualiza logo, nombre, dirección, contacto,
colores y el enlace del portal de carga. Si `PORTAL_URL` no se reemplaza o
la configuración aún no existe, se muestran los datos de ejemplo incluidos
en el código como respaldo.

## Pruebas obligatorias

1. Abre el panel de administración con otra cuenta de Google (o en una
   ventana de incógnito) y confirma que **no** puede reclamar el portal ni
   ver la configuración una vez que ya existe una cuenta administradora.
2. Envía un PDF pequeño con un correo de prueba desde el portal público.
3. Comprueba que se creó una sola carpeta con la cédula dentro de la carpeta
   raíz privada (creada automáticamente con el nombre de tu empresa/nombre).
4. En **Compartir**, confirma que el acceso general de esas carpetas sea
   **Restringido** y que no aparezcan personas distintas de tu cuenta.
5. Repite la carga con la misma cédula: debe reutilizar la carpeta.
6. Comprueba el correo de confirmación (remitente y datos de contacto deben
   coincidir con lo configurado en el panel de administración).
7. Revisa "Registro privado de cargas documentales" dentro de la carpeta
   raíz.
8. Prueba un archivo mayor de 8 MB y uno no permitido: ambos deben
   rechazarse.
9. Cambia un color o el logo desde el panel admin y confirma que `index.html`
   los refleja al recargar.

## Actualizaciones

Después de modificar `Code.gs`, `Upload.html` o `Admin.html`, abre
**Implementar → Administrar implementaciones → Editar → Nueva versión** en
**cada uno** de los dos despliegues. Las URLs `/exec` se conservan.
