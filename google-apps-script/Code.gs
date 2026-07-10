/**
 * Crea (o reutiliza) una carpeta en Google Drive nombrada con la cédula del
 * contribuyente y la comparte como enlace privado editable. La carpeta padre
 * permanece privada: cada contribuyente solo recibe el enlace de SU carpeta,
 * de modo que nadie puede navegar las cédulas de los demás (Ley 1581 / Habeas
 * Data).
 *
 * Despliegue: ver README.md en este directorio.
 */

/** ID de la carpeta padre (privada) donde se crean las carpetas por cédula. */
const ROOT_FOLDER_ID = '1YwrUEbCsCq8EIUFaKQ1zvhrC93zHonvh';

function doGet(e) {
  const params = (e && e.parameter) || {};
  const callback = String(params.callback || 'callback');
  let response;

  try {
    // El nombre del callback JSONP se incrusta en el cuerpo de la respuesta:
    // validarlo evita inyección de código.
    if (!/^[A-Za-z_$][0-9A-Za-z_$]*$/.test(callback)) {
      throw new Error('Callback inválido.');
    }

    const cedula = String(params.cedula || '').replace(/\D/g, '');
    if (!/^\d{6,10}$/.test(cedula)) {
      throw new Error('La cédula debe contener entre 6 y 10 dígitos.');
    }

    // Un bloqueo evita crear carpetas duplicadas si llegan dos solicitudes
    // simultáneas para la misma cédula.
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const root = DriveApp.getFolderById(ROOT_FOLDER_ID);
      const matches = root.getFoldersByName(cedula);
      const created = !matches.hasNext();
      const folder = created ? root.createFolder(cedula) : matches.next();

      // Comparte SOLO esta subcarpeta como enlace editable. La carpeta padre
      // sigue privada; el contribuyente solo recibe el enlace de su carpeta.
      folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.EDIT);

      response = { ok: true, created: created, folderUrl: folder.getUrl() };
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    console.error(error);
    response = { ok: false, error: (error && error.message) || 'Error al acceder a Drive.' };
  }

  return ContentService
    .createTextOutput(callback + '(' + JSON.stringify(response) + ');')
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}
