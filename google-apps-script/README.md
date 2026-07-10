# Activar creación de carpetas en Google Drive

Este Web App crea una carpeta por cédula dentro de una carpeta padre **privada**
y comparte solo esa subcarpeta como enlace editable. Así cada contribuyente
recibe únicamente el enlace de su carpeta y nadie puede ver las cédulas de los
demás.

## Requisitos previos

- La cuenta que despliega debe tener permiso de **edición** sobre la carpeta
  padre `1YwrUEbCsCq8EIUFaKQ1zvhrC93zHonvh`.
- La carpeta padre debe quedar **privada** (no la compartas con "cualquiera con
  el enlace"). El script comparte cada subcarpeta por separado.
- El dominio de Google Workspace debe permitir compartir con "cualquier persona
  con el enlace". Si el administrador lo bloquea, `setSharing` fallará y el
  usuario no podrá subir archivos.

## Pasos

1. Abre <https://script.google.com> y crea un **Proyecto nuevo** con la cuenta
   propietaria (o con edición) de la carpeta padre.
2. Reemplaza el contenido de `Code.gs` por el de este directorio y guarda.
3. Selecciona **Implementar → Nueva implementación → Aplicación web**.
4. Configura:
   - **Ejecutar como:** Yo (la cuenta dueña de la carpeta).
   - **Quién tiene acceso:** Cualquier usuario.
   Esto no da acceso general a tu Drive: el script solo crea o encuentra una
   carpeta cuyo nombre sea una cédula válida (6–10 dígitos).
5. Autoriza los permisos que solicite y copia la **URL que termina en `/exec`**.
6. En `index.html`, reemplaza `PEGAR_AQUI_URL_APPS_SCRIPT` por esa URL.
7. Publica el sitio de nuevo y prueba con una cédula:
   - La primera solicitud **crea** la carpeta.
   - Las siguientes **reutilizan** la misma carpeta.

## Actualizar el script más adelante

Si editas `Code.gs`, usa **Implementar → Administrar implementaciones →
(editar) → Nueva versión**. La URL `/exec` se mantiene; no hace falta cambiar
`index.html`.
