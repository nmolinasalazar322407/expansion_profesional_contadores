/**
 * Portal privado para recibir documentos de declaración de renta.
 *
 * Seguridad:
 * - Una carpeta por cédula.
 * - Las carpetas nunca se comparten mediante enlace.
 * - El despliegue debe ejecutarse como nmolinasalazar@gmail.com.
 * - El usuario carga archivos mediante este Web App, sin acceso a Drive.
 */

const ROOT_FOLDER_ID = '1YwrUEbCsCq8EIUFaKQ1zvhrC93zHonvh';
const ADMIN_EMAIL = 'nmolinasalazar@gmail.com';
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const ALLOWED_FILE_TYPES = {
  pdf: ['application/pdf'],
  jpg: ['image/jpeg'],
  jpeg: ['image/jpeg'],
  png: ['image/png'],
  doc: ['application/msword'],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  xls: ['application/vnd.ms-excel'],
  xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
};

function doGet(e) {
  const template = HtmlService.createTemplateFromFile('Upload');
  template.cedulaInicial = String((e && e.parameter && e.parameter.cedula) || '').replace(/\D/g, '');
  return template.evaluate()
    .setTitle('Carga segura de documentos')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

/** Crea una sesión temporal y devuelve un token; no entrega la URL de Drive. */
function prepararCarga(datos) {
  validarPropietario_();
  datos = datos || {};
  const cedula = String(datos.cedula || '').replace(/\D/g, '');
  const nombre = String(datos.nombre || '').trim();
  const correo = String(datos.correo || '').trim().toLowerCase();

  if (!/^\d{6,10}$/.test(cedula)) throw new Error('La cédula debe contener entre 6 y 10 dígitos.');
  if (nombre.length < 3 || nombre.length > 120) throw new Error('Ingresa un nombre válido.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) throw new Error('Ingresa un correo válido.');
  if (datos.consentimiento !== true) throw new Error('Debes autorizar el tratamiento de datos.');

  const folder = obtenerCarpetaPrivada_(cedula);
  const token = Utilities.getUuid();
  CacheService.getScriptCache().put('carga:' + token, JSON.stringify({
    cedula: cedula,
    nombre: nombre,
    correo: correo,
    folderId: folder.getId(),
    fechaConsentimiento: new Date().toISOString(),
    archivos: []
  }), 21600);
  return { token: token };
}

/** Recibe un archivo por llamada para evitar exceder los límites de Apps Script. */
function cargarArchivo(token, archivo) {
  validarPropietario_();
  const sesion = obtenerSesion_(token);
  archivo = archivo || {};
  const nombre = limpiarNombreArchivo_(archivo.nombre);
  const mimeType = String(archivo.mimeType || '').toLowerCase();
  const extension = nombre.split('.').pop().toLowerCase();
  const tiposPermitidos = ALLOWED_FILE_TYPES[extension];
  const base64 = String(archivo.base64 || '');

  if (!nombre) throw new Error('El archivo no tiene un nombre válido.');
  if (!tiposPermitidos || tiposPermitidos.indexOf(mimeType) === -1) {
    throw new Error('Tipo de archivo no permitido o extensión incorrecta: ' + nombre);
  }
  if (base64.length > Math.ceil(MAX_FILE_BYTES / 3) * 4 + 8) {
    throw new Error('Cada archivo debe pesar máximo 8 MB.');
  }
  const bytes = Utilities.base64Decode(base64);
  if (!bytes.length || bytes.length > MAX_FILE_BYTES) throw new Error('Cada archivo debe pesar máximo 8 MB.');

  const folder = DriveApp.getFolderById(sesion.folderId);
  asegurarCarpetaPrivada_(folder);
  const blob = Utilities.newBlob(bytes, mimeType, nombre);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  sesion.archivos.push(nombre);
  guardarSesion_(token, sesion);
  return { nombre: nombre };
}

function finalizarCarga(token) {
  validarPropietario_();
  const sesion = obtenerSesion_(token);
  if (!sesion.archivos.length) throw new Error('Debes adjuntar al menos un archivo.');

  registrarCarga_(sesion);
  MailApp.sendEmail({
    to: sesion.correo,
    subject: 'Confirmación de recepción de documentos',
    name: 'Expansión',
    htmlBody: '<p>Estimado(a) <strong>' + escaparHtml_(sesion.nombre) + '</strong>:</p>' +
      '<p>Confirmamos que recibimos correctamente <strong>' + sesion.archivos.length +
      '</strong> archivo(s) para la elaboración de tu declaración de renta.</p>' +
      '<p>Los documentos están almacenados en un espacio restringido y serán utilizados exclusivamente para el trámite informado.</p>' +
      '<p>Si necesitas corregir, actualizar o eliminar información, comunícate con <a href="mailto:info@expansion.com.co">info@expansion.com.co</a>.</p>' +
      '<p>Atentamente,<br><strong>Expansión</strong></p>'
  });
  CacheService.getScriptCache().remove('carga:' + token);
  return { ok: true, cantidad: sesion.archivos.length };
}

function obtenerCarpetaPrivada_(cedula) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const root = DriveApp.getFolderById(ROOT_FOLDER_ID);
    asegurarCarpetaPrivada_(root);
    const matches = root.getFoldersByName(cedula);
    const folder = matches.hasNext() ? matches.next() : root.createFolder(cedula);
    asegurarCarpetaPrivada_(folder);
    return folder;
  } finally {
    lock.releaseLock();
  }
}

function asegurarCarpetaPrivada_(folder) {
  folder.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  folder.getEditors().forEach(function (user) {
    if (user.getEmail().toLowerCase() !== ADMIN_EMAIL) folder.removeEditor(user);
  });
  folder.getViewers().forEach(function (user) {
    if (user.getEmail().toLowerCase() !== ADMIN_EMAIL) folder.removeViewer(user);
  });
}

function validarPropietario_() {
  const effective = Session.getEffectiveUser().getEmail().toLowerCase();
  if (effective !== ADMIN_EMAIL) {
    throw new Error('Configuración insegura: la aplicación debe ejecutarse como ' + ADMIN_EMAIL + '.');
  }
  const root = DriveApp.getFolderById(ROOT_FOLDER_ID);
  const owner = root.getOwner();
  if (!owner || owner.getEmail().toLowerCase() !== ADMIN_EMAIL) {
    throw new Error('La carpeta principal debe pertenecer a ' + ADMIN_EMAIL + '.');
  }
}

function obtenerSesion_(token) {
  const raw = CacheService.getScriptCache().get('carga:' + String(token || ''));
  if (!raw) throw new Error('La sesión de carga expiró. Recarga la página e inténtalo nuevamente.');
  return JSON.parse(raw);
}

function guardarSesion_(token, sesion) {
  CacheService.getScriptCache().put('carga:' + token, JSON.stringify(sesion), 21600);
}

function registrarCarga_(sesion) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const props = PropertiesService.getScriptProperties();
    let id = props.getProperty('REGISTRO_CARGAS_ID');
    let sheet;
    if (!id) {
      const ss = SpreadsheetApp.create('Registro privado de cargas documentales');
      id = ss.getId();
      DriveApp.getFileById(id).moveTo(DriveApp.getFolderById(ROOT_FOLDER_ID));
      props.setProperty('REGISTRO_CARGAS_ID', id);
      sheet = ss.getSheets()[0];
      sheet.appendRow(['Fecha', 'Cédula', 'Nombre', 'Correo', 'Consentimiento', 'Archivos', 'Carpeta']);
    } else {
      sheet = SpreadsheetApp.openById(id).getSheets()[0];
    }
    sheet.appendRow([
      new Date(), textoSeguroHoja_(sesion.cedula), textoSeguroHoja_(sesion.nombre),
      textoSeguroHoja_(sesion.correo), sesion.fechaConsentimiento,
      textoSeguroHoja_(sesion.archivos.join(' | ')), textoSeguroHoja_(sesion.folderId)
    ]);
  } finally {
    lock.releaseLock();
  }
}

function limpiarNombreArchivo_(nombre) {
  return String(nombre || '').replace(/[\\/:*?"<>|\x00-\x1F]/g, '_').trim().slice(0, 180);
}

/** Fuerza texto literal en Sheets y evita fórmulas iniciadas por =, +, - o @. */
function textoSeguroHoja_(valor) {
  return "'" + String(valor == null ? '' : valor);
}

function escaparHtml_(texto) {
  return String(texto).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
