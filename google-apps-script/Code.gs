/**
 * Portal privado y configurable para recibir documentos de declaración de renta.
 *
 * Cada contador despliega su propia copia de este proyecto. Antes de recibir
 * documentos, el contador debe:
 * 1. Abrir la URL del panel de administración (page=admin) e iniciar sesión
 *    con su cuenta de Google.
 * 2. Reclamar el portal como administrador (solo puede hacerlo una vez).
 * 3. Completar su configuración (nombre, dirección, contacto, logo, colores).
 *
 * Seguridad:
 * - Una carpeta por cédula, creada en el Drive del contador (OWNER_EMAIL).
 * - Las carpetas nunca se comparten mediante enlace.
 * - El portal público de carga (page=upload) debe desplegarse como
 *   "Ejecutar como: Yo" para que los clientes no necesiten Drive.
 * - El panel de administración (page=admin) debe desplegarse como
 *   "Ejecutar como: Usuario que accede" para poder identificar al contador
 *   mediante su cuenta de Google.
 */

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

const CONFIG_DEFAULTS = {
  nombreContador: '',
  tituloProfesional: 'Contador Público',
  nombreEmpresa: '',
  ciudad: '',
  direccion: '',
  telefono: '',
  whatsapp: '',
  correo: '',
  logoUrl: '',
  colorPrimario: '#0757a5',
  colorSecundario: '#13733f'
};

function doGet(e) {
  const page = String((e && e.parameter && e.parameter.page) || 'upload').toLowerCase();
  if (page === 'admin') return renderAdmin_();
  if (page === 'config') return renderConfigJson_(e);
  return renderUpload_(e);
}

function renderUpload_(e) {
  const template = HtmlService.createTemplateFromFile('Upload');
  template.cedulaInicial = String((e && e.parameter && e.parameter.cedula) || '').replace(/\D/g, '');
  template.config = obtenerConfiguracion_();
  return template.evaluate()
    .setTitle('Carga segura de documentos')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

function renderAdmin_() {
  const props = PropertiesService.getScriptProperties();
  const viewerEmail = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  const ownerEmail = String(props.getProperty('OWNER_EMAIL') || '').toLowerCase();
  const template = HtmlService.createTemplateFromFile('Admin');
  template.viewerEmail = viewerEmail;
  template.ownerEmail = ownerEmail;
  template.esPropietario = Boolean(viewerEmail) && viewerEmail === ownerEmail;
  template.deploymentUrl = safeServiceUrl_();
  return template.evaluate()
    .setTitle('Panel del contador')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

function renderConfigJson_(e) {
  const config = obtenerConfiguracion_();
  const publico = {
    nombreContador: config.nombreContador,
    tituloProfesional: config.tituloProfesional,
    nombreEmpresa: config.nombreEmpresa,
    ciudad: config.ciudad,
    direccion: config.direccion,
    telefono: config.telefono,
    whatsapp: config.whatsapp,
    correo: config.correo,
    logoUrl: config.logoUrl,
    colorPrimario: config.colorPrimario,
    colorSecundario: config.colorSecundario,
    configurado: Boolean(PropertiesService.getScriptProperties().getProperty('OWNER_EMAIL'))
  };
  const json = JSON.stringify(publico);
  const callback = e && e.parameter && e.parameter.callback;
  if (callback && /^[\w.$]{1,80}$/.test(callback)) {
    return ContentService.createTextOutput(callback + '(' + json + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

/** Solo puede llamarse una vez: fija qué cuenta de Google administra este portal. */
function reclamarPropiedad() {
  const viewerEmail = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  if (!viewerEmail) {
    throw new Error('No se detectó tu cuenta de Google. Abre este panel desde la URL de administración e inicia sesión.');
  }
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('OWNER_EMAIL')) {
    throw new Error('Este portal ya tiene una cuenta administradora configurada.');
  }
  props.setProperty('OWNER_EMAIL', viewerEmail);
  return { ok: true, ownerEmail: viewerEmail };
}

/** Devuelve la configuración actual; solo para la cuenta administradora. */
function obtenerConfiguracionAdmin() {
  const viewerEmail = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  const ownerEmail = String(PropertiesService.getScriptProperties().getProperty('OWNER_EMAIL') || '').toLowerCase();
  if (!viewerEmail || viewerEmail !== ownerEmail) {
    throw new Error('No tienes permisos para ver esta configuración.');
  }
  return obtenerConfiguracion_();
}

/** Guarda la configuración del contador; solo para la cuenta administradora. */
function guardarConfiguracion(datos) {
  const viewerEmail = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  if (!viewerEmail) {
    throw new Error('No se detectó tu cuenta de Google. Abre este panel desde la URL de administración e inicia sesión.');
  }
  const props = PropertiesService.getScriptProperties();
  const ownerEmail = String(props.getProperty('OWNER_EMAIL') || '').toLowerCase();
  if (!ownerEmail) throw new Error('Primero debes reclamar este portal como administrador.');
  if (viewerEmail !== ownerEmail) throw new Error('No tienes permisos para modificar esta configuración.');

  datos = datos || {};
  const nombreContador = String(datos.nombreContador || '').trim().slice(0, 120);
  const correo = String(datos.correo || '').trim().slice(0, 150);
  const logoUrl = String(datos.logoUrl || '').trim().slice(0, 300);
  const colorPrimario = /^#[0-9a-fA-F]{6}$/.test(datos.colorPrimario || '') ? datos.colorPrimario : CONFIG_DEFAULTS.colorPrimario;
  const colorSecundario = /^#[0-9a-fA-F]{6}$/.test(datos.colorSecundario || '') ? datos.colorSecundario : CONFIG_DEFAULTS.colorSecundario;

  if (nombreContador.length < 3) throw new Error('Ingresa el nombre del contador o de la firma.');
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) throw new Error('Ingresa un correo de contacto válido.');
  if (logoUrl && !/^https:\/\//.test(logoUrl)) throw new Error('El logo debe ser una URL https válida.');

  const config = {
    nombreContador: nombreContador,
    tituloProfesional: String(datos.tituloProfesional || '').trim().slice(0, 80) || CONFIG_DEFAULTS.tituloProfesional,
    nombreEmpresa: String(datos.nombreEmpresa || '').trim().slice(0, 120),
    ciudad: String(datos.ciudad || '').trim().slice(0, 80),
    direccion: String(datos.direccion || '').trim().slice(0, 160),
    telefono: String(datos.telefono || '').trim().slice(0, 30),
    whatsapp: String(datos.whatsapp || '').replace(/[^\d+]/g, '').slice(0, 20),
    correo: correo,
    logoUrl: logoUrl,
    colorPrimario: colorPrimario,
    colorSecundario: colorSecundario
  };
  props.setProperty('CONFIG_JSON', JSON.stringify(config));
  asegurarCarpetaRaiz_();
  return { ok: true, config: config };
}

function obtenerConfiguracion_() {
  const raw = PropertiesService.getScriptProperties().getProperty('CONFIG_JSON');
  if (!raw) return Object.assign({}, CONFIG_DEFAULTS);
  try {
    return Object.assign({}, CONFIG_DEFAULTS, JSON.parse(raw));
  } catch (_error) {
    return Object.assign({}, CONFIG_DEFAULTS);
  }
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
  const config = obtenerConfiguracion_();
  const nombreRemitente = config.nombreEmpresa || config.nombreContador || 'Portal de documentos';
  const correoContacto = config.correo || '';
  MailApp.sendEmail({
    to: sesion.correo,
    subject: 'Confirmación de recepción de documentos',
    name: nombreRemitente,
    replyTo: correoContacto || undefined,
    htmlBody: '<p>Estimado(a) <strong>' + escaparHtml_(sesion.nombre) + '</strong>:</p>' +
      '<p>Confirmamos que recibimos correctamente <strong>' + sesion.archivos.length +
      '</strong> archivo(s) para la elaboración de tu declaración de renta.</p>' +
      '<p>Los documentos están almacenados en un espacio restringido y serán utilizados exclusivamente para el trámite informado.</p>' +
      '<p>Si necesitas corregir, actualizar o eliminar información, comunícate con <a href="mailto:' +
      escaparHtml_(correoContacto || nombreRemitente) + '">' + escaparHtml_(correoContacto || nombreRemitente) + '</a>.</p>' +
      '<p>Atentamente,<br><strong>' + escaparHtml_(nombreRemitente) + '</strong></p>'
  });
  CacheService.getScriptCache().remove('carga:' + token);
  return { ok: true, cantidad: sesion.archivos.length };
}

function obtenerCarpetaPrivada_(cedula) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const root = asegurarCarpetaRaiz_();
    const matches = root.getFoldersByName(cedula);
    const folder = matches.hasNext() ? matches.next() : root.createFolder(cedula);
    asegurarCarpetaPrivada_(folder);
    return folder;
  } finally {
    lock.releaseLock();
  }
}

/** Crea (si no existe) la carpeta raíz privada en el Drive del contador. */
function asegurarCarpetaRaiz_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('ROOT_FOLDER_ID');
  if (id) {
    try {
      const folder = DriveApp.getFolderById(id);
      asegurarCarpetaPrivada_(folder);
      return folder;
    } catch (_error) {
      // La carpeta ya no existe o no es accesible: se crea una nueva.
    }
  }
  const config = obtenerConfiguracion_();
  const nombre = 'Documentos privados - ' + (config.nombreEmpresa || config.nombreContador || 'Declaración de renta');
  const folder = DriveApp.getRootFolder().createFolder(nombre);
  asegurarCarpetaPrivada_(folder);
  props.setProperty('ROOT_FOLDER_ID', folder.getId());
  return folder;
}

function asegurarCarpetaPrivada_(folder) {
  folder.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  const ownerEmail = String(PropertiesService.getScriptProperties().getProperty('OWNER_EMAIL') || '').toLowerCase();
  if (!ownerEmail) return;
  folder.getEditors().forEach(function (user) {
    if (user.getEmail().toLowerCase() !== ownerEmail) folder.removeEditor(user);
  });
  folder.getViewers().forEach(function (user) {
    if (user.getEmail().toLowerCase() !== ownerEmail) folder.removeViewer(user);
  });
}

function validarPropietario_() {
  const ownerEmail = String(PropertiesService.getScriptProperties().getProperty('OWNER_EMAIL') || '').toLowerCase();
  if (!ownerEmail) {
    throw new Error('Este portal aún no está configurado. Pide al contador que complete la configuración desde el panel de administración (?page=admin).');
  }
  const effective = Session.getEffectiveUser().getEmail().toLowerCase();
  if (effective !== ownerEmail) {
    throw new Error('Configuración insegura: esta implementación del portal público debe ejecutarse como ' + ownerEmail + '.');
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
      DriveApp.getFileById(id).moveTo(asegurarCarpetaRaiz_());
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

function safeServiceUrl_() {
  try {
    return ScriptApp.getService().getUrl();
  } catch (_error) {
    return '';
  }
}
