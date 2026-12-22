/* =====================================================================
   recorrido/recorrido.js — Interactividad curatorial, modal de ficha técnica,
   comentarios por pieza y lista dinámica "Mi Recorrido Cultural"
   Proyecto: Raíces y Hallazgos de Bolivia (UPDS — Diseño Web II)

   Regla híbrida obligatoria:
     - JavaScript Nativo (ES6): registro de eventos (addEventListener),
       acceso por ID (document.getElementById), manejo de localStorage
       y filtrado/búsqueda sobre los datos de Supabase (.find(), .filter(), .forEach()).
     - jQuery ($): manipulación expresiva del DOM (.addClass(), .removeClass(),
       .html(), .append(), .text(), .attr(), .empty()) y transiciones
       visuales (.fadeIn(), .fadeOut(), .delay()).
   ===================================================================== */

// Claves estandarizadas en localStorage para recorrido (artículos y eventos), sesión, comentarios y moderación
const CLAVE_RECORRIDO = "mi_recorrido_bolivia";
const CLAVE_RECORRIDO_EVENTOS = "mi_recorrido_eventos";
const CLAVE_SESION = "sesion_raices";
const CLAVE_COMENTARIOS_LOCALES = "comentarios_locales_raices";
const CLAVE_MODERACION_LOCAL = "moderacion_comentarios_raices";

// Almacena el ID y objeto de la pieza abierta actualmente en el modal de ficha técnica
let piezaActualModalId = null;
let piezaActualModalObj = null;

// Accesibilidad del modal: elemento que tenía el foco ANTES de abrir #modalFicha.
// Al cerrar el modal el foco se devuelve exactamente a él (WAI-ARIA dialog pattern).
let elementoFocoPrevio = null;

/* =====================================================================
   FUNCIONES AUXILIARES (localStorage, sesión y alertas del sistema)
   ===================================================================== */

/**
 * mostrarAlertaSistema(mensaje, esHTML)
 * Muestra una notificación flotante estilo Louvre en #alertaSistema
 * encadenando jQuery: .text()/.html() -> .fadeIn() -> .delay() -> .fadeOut().
 */
function mostrarAlertaSistema(mensaje, esHTML) {
  const $alerta = $("#alertaSistema").stop(true, true);
  if (esHTML) {
    $alerta.html(mensaje);
  } else {
    $alerta.text(mensaje);
  }
  $alerta.fadeIn(250).delay(esHTML ? 3200 : 2400).fadeOut(400);
}

/**
 * mostrarAlertaRequiereSesion()
 * Informa al visitante que debe iniciar sesión para guardar hallazgos,
 * incluyendo un enlace rápido a login/index.html resuelto según data-base-path.
 */
function mostrarAlertaRequiereSesion() {
  const prefijo =
    typeof RUTA_BASE_LAYOUT !== "undefined"
      ? RUTA_BASE_LAYOUT
      : (document.body ? document.body.getAttribute("data-base-path") || "" : "");
  const prefijoNormalizado =
    prefijo === "" || prefijo.endsWith("/") ? prefijo : prefijo + "/";

  const mensajeHTML =
    '<span>Inicia sesión para guardar hallazgos en tu recorrido cultural.</span>' +
    '<a href="' + prefijoNormalizado + 'login/index.html" class="underline text-[#C5A059] font-semibold ml-2 hover:text-white transition">Iniciar sesión</a>';

  mostrarAlertaSistema(mensajeHTML, true);
}

/**
 * obtenerClaveRecorridoUsuario()
 * Devuelve la clave de localStorage exclusiva del usuario autenticado
 * ("mi_recorrido_bolivia_<user_id>"), o null si no hay sesión activa.
 */
function obtenerClaveRecorridoUsuario() {
  const sesion = obtenerSesionActiva();
  if (!sesion || !sesion.id) {
    return null;
  }
  return CLAVE_RECORRIDO + "_" + sesion.id;
}

/**
 * obtenerRecorridoGuardado()
 * Lee desde localStorage el arreglo de IDs guardados por el usuario con sesión
 * activa ("mi_recorrido_bolivia_<user_id>").
 * - Si NO hay sesión iniciada, devuelve siempre [].
 * - Si el usuario aún no tiene clave propia pero existe la clave general anterior
 *   ("mi_recorrido_bolivia"), la migra limpiamente a su clave personal.
 */
function obtenerRecorridoGuardado() {
  const claveUsuario = obtenerClaveRecorridoUsuario();
  if (!claveUsuario) {
    return [];
  }

  try {
    let datosCrudos = localStorage.getItem(claveUsuario);

    // Compatibilidad limpia: migramos la antigua clave general una sola vez
    if (datosCrudos === null) {
      const datosAntiguos = localStorage.getItem(CLAVE_RECORRIDO);
      if (datosAntiguos) {
        const listaAntigua = JSON.parse(datosAntiguos);
        if (Array.isArray(listaAntigua)) {
          localStorage.setItem(claveUsuario, JSON.stringify(listaAntigua));
          localStorage.removeItem(CLAVE_RECORRIDO);
          return listaAntigua;
        }
      }
      return [];
    }

    const lista = JSON.parse(datosCrudos);
    return Array.isArray(lista) ? lista : [];
  } catch (error) {
    return [];
  }
}

/**
 * estaEnRecorrido(idPieza)
 * Devuelve true si el ID de la pieza está guardado en "mi_recorrido_bolivia".
 */
function estaEnRecorrido(idPieza) {
  const idNumerico = Number(idPieza);
  return obtenerRecorridoGuardado().some(function (idGuardado) {
    return Number(idGuardado) === idNumerico;
  });
}

/**
 * sincronizarBotonesCatalogo()
 * Recorre los botones .btn-agregar-recorrido visibles en el catálogo y
 * sincroniza su clase .guardado, ícono y texto ("Guardar" / "Quitar") con localStorage.
 */
function sincronizarBotonesCatalogo() {
  const idsGuardados = obtenerRecorridoGuardado();

  $(".btn-agregar-recorrido").each(function () {
    const $btn = $(this);
    const idBtn = Number($btn.attr("data-id"));
    const guardado = idsGuardados.some(function (id) {
      return Number(id) === idBtn;
    });

    if (guardado) {
      $btn
        .addClass("guardado")
        .attr("aria-pressed", "true")
        .attr("title", "Quitar de Mi Recorrido Cultural")
        .html('<i class="bi bi-bookmark-check-fill"></i> Quitar');
    } else {
      $btn
        .removeClass("guardado")
        .attr("aria-pressed", "false")
        .attr("title", "Guardar en Mi Recorrido Cultural")
        .html('<i class="bi bi-bookmark-plus"></i> Guardar');
    }
  });
}

/**
 * sincronizarBotonModal(idPieza, animar)
 * Actualiza el botón marcador #btnModalRecorrido dentro de #modalFicha.
 * Si animar es true (al guardar), dispara la animación CSS de pulso.
 */
function sincronizarBotonModal(idPieza, animar) {
  const $btnModal = $("#btnModalRecorrido");
  if ($btnModal.length === 0) {
    return;
  }

  const guardado = estaEnRecorrido(idPieza);

  if (guardado) {
    $btnModal
      .addClass("guardado")
      .attr("aria-pressed", "true")
      .attr("title", "Quitar de Mi Recorrido Cultural")
      .attr("aria-label", "Quitar de Mi Recorrido Cultural")
      .html('<i class="bi bi-bookmark-check-fill"></i>');

    if (animar) {
      $btnModal.removeClass("animar-pulso");
      // Forzamos reflow para reiniciar la animación si se pulsa de nuevo
      void $btnModal[0].offsetWidth;
      $btnModal.addClass("animar-pulso");
      setTimeout(function () {
        $btnModal.removeClass("animar-pulso");
      }, 460);
    }
  } else {
    $btnModal
      .removeClass("guardado animar-pulso")
      .attr("aria-pressed", "false")
      .attr("title", "Guardar en Mi Recorrido Cultural")
      .attr("aria-label", "Guardar en Mi Recorrido Cultural")
      .html('<i class="bi bi-bookmark-plus"></i>');
  }
}

/**
 * guardarRecorridoEnStorage(listaIds)
 * Persiste en localStorage el arreglo de IDs bajo la clave del usuario activo.
 * Si no hay sesión iniciada, no escribe nada en localStorage.
 */
function guardarRecorridoEnStorage(listaIds) {
  const claveUsuario = obtenerClaveRecorridoUsuario();
  if (!claveUsuario) {
    return false;
  }
  localStorage.setItem(claveUsuario, JSON.stringify(listaIds));
  return true;
}

/**
 * obtenerSesionActiva()
 * Verifica si existe un usuario autenticado en localStorage ("sesion_raices").
 * Devuelve el objeto usuario o null si no hay sesión iniciada.
 */
function obtenerSesionActiva() {
  try {
    const sesionCruda = localStorage.getItem(CLAVE_SESION);
    if (!sesionCruda) {
      return null;
    }
    return JSON.parse(sesionCruda);
  } catch (error) {
    return null;
  }
}

/**
 * escaparHTML(texto)
 * Escapa caracteres especiales para evitar inyección de HTML al mostrar
 * comentarios escritos por los visitantes.
 */
function escaparHTML(texto) {
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * obtenerFechaHoyISO()
 * Devuelve la fecha actual en formato YYYY-MM-DD para nuevos comentarios.
 */
function obtenerFechaHoyISO() {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");
  return anio + "-" + mes + "-" + dia;
}

/* =====================================================================
   1. RESALTADO HOVER CURATORIAL (jQuery delegado)
   ===================================================================== */

/**
 * inicializarHoverCuratorial()
 * Usa eventos delegados de jQuery (mouseenter y mouseleave) en
 * #galeriaHallazgos sobre las tarjetas (.tarjeta-hallazgo / .tarjeta-pieza)
 * para añadir y quitar la clase .tarjeta-activa (borde dorado #C5A059).
 * Al ser delegado, sigue funcionando incluso cuando catalogo.js vuelve a
 * renderizar las tarjetas tras aplicar filtros o búsquedas.
 */
function inicializarHoverCuratorial() {
  const $galeria = $("#galeriaHallazgos");

  $galeria.on("mouseenter", ".tarjeta-hallazgo, .tarjeta-pieza", function () {
    $(this).addClass("tarjeta-activa");
  });

  $galeria.on("mouseleave", ".tarjeta-hallazgo, .tarjeta-pieza", function () {
    $(this).removeClass("tarjeta-activa");
  });
}

/* =====================================================================
   2. MODAL DE FICHA TÉCNICA (abrirModalFicha y cierre múltiple)
   ===================================================================== */

/**
 * abrirModalFicha(idPieza)
 * Busca la pieza por ID en las cachés de Supabase, rellena todos los
 * campos de la ficha técnica con jQuery, carga sus comentarios aprobados
 * y despliega #modalFicha con .fadeIn(250).
 */
function abrirModalFicha(idPieza) {
  const idNumerico = Number(idPieza);

  // Buscamos la pieza completa en la caché cargada desde Supabase
  const pieza = buscarPiezaPorId(idNumerico);

  if (!pieza) {
    return;
  }

  // ACCESIBILIDAD: recordamos qué elemento (tarjeta o botón) abrió el modal.
  // Si el modal ya estaba abierto no pisamos el valor original.
  if (!document.getElementById("modalFicha").classList.contains("abierto")) {
    elementoFocoPrevio = document.activeElement;
  }

  // Guardamos el ID y referencia de la pieza activa para comentarios y botón marcador
  piezaActualModalId = pieza.id;
  piezaActualModalObj = pieza;

  // Rellenamos los campos de la ficha técnica usando jQuery
  $("#modalImagen")
    .attr("src", pieza.imagen_url)
    .attr("alt", pieza.imagen_alt);
  $("#modalSala").text(pieza.ubicacion_sala);
  $("#modalCategoria").text(pieza.categoria_nombre);
  $("#modalDepartamento").text(pieza.departamento);
  $("#modalEpoca").text(pieza.epoca);
  $("#modalTitulo").text(pieza.titulo);
  $("#modalContenido").text(pieza.contenido);

  // Botón "Ver más": enlaza a la página completa del artículo respetando data-base-path
  const prefijoBaseRecorrido =
    typeof RUTA_BASE_LAYOUT !== "undefined"
      ? RUTA_BASE_LAYOUT
      : (document.body.getAttribute("data-base-path") || "");
  $("#modalVerMas").attr("href", prefijoBaseRecorrido + "articulo/index.html?id=" + pieza.id);

  // Construimos los chips de etiquetas temáticas y los inyectamos con .html()
  let htmlEtiquetas = "";
  pieza.etiquetas.forEach(function (etiqueta) {
    htmlEtiquetas += '<span class="chip">' + escaparHTML(etiqueta.nombre) + "</span>";
  });
  $("#modalEtiquetas").html(htmlEtiquetas);

  // Sincronizamos el botón marcador del modal según si la pieza ya está guardada
  sincronizarBotonModal(pieza.id, false);

  // Sincronizamos el ID en el botón de edición de administrador (si existe en el modal)
  $("#btnModalEditarArticulo").attr("data-id", pieza.id);

  // Renderizamos los comentarios aprobados de esta pieza
  renderizarComentarios(pieza.id);

  // ACCESIBILIDAD: declaramos el rol de diálogo modal y lo marcamos como visible
  // para tecnologías de apoyo (aria-hidden="false") ANTES de mostrarlo.
  $("#modalFicha").attr({
    role: "dialog",
    "aria-modal": "true",
    "aria-hidden": "false"
  });

  // Mostramos el modal manteniendo display:flex para centrarlo y animándolo con .fadeIn(250)
  $("#modalFicha")
    .addClass("abierto")
    .css("display", "flex")
    .hide()
    .fadeIn(250);

  // ACCESIBILIDAD: movemos el foco al botón de cierre (o al título como alternativa)
  moverFocoAlModal();
}

/**
 * moverFocoAlModal()
 * Lleva el foco del teclado al interior del modal recién abierto:
 * primero al botón #btnCerrarModal y, si no existiera, al título #modalTitulo
 * (al que se le da tabindex="-1" para que pueda recibir foco programático).
 */
function moverFocoAlModal() {
  const titulo = document.getElementById("modalTitulo");
  if (titulo) {
    titulo.setAttribute("tabindex", "-1");
  }

  const destino = document.getElementById("btnCerrarModal") || titulo;
  if (!destino) {
    return;
  }

  destino.focus({ preventScroll: true });

  // Si el navegador aún no pintó el modal (fadeIn en curso), reintentamos en el siguiente ciclo
  if (document.activeElement !== destino) {
    setTimeout(function () {
      destino.focus({ preventScroll: true });
    }, 0);
  }
}

/**
 * restaurarFocoPrevio(idPiezaPrevia)
 * Devuelve el foco al elemento que abrió el modal. Si ese elemento ya no existe
 * (por ejemplo, la galería se volvió a dibujar tras un filtro) busca el control
 * equivalente de la misma pieza mediante su data-id.
 */
function restaurarFocoPrevio(idPiezaPrevia) {
  let destino = elementoFocoPrevio;

  if (!destino || !document.body.contains(destino) || typeof destino.focus !== "function") {
    destino = null;
    if (idPiezaPrevia !== null && idPiezaPrevia !== undefined) {
      destino = document.querySelector(
        '.btn-ver-ficha[data-id="' + idPiezaPrevia + '"], .tarjeta-agenda[data-id="' + idPiezaPrevia + '"]'
      );
    }
  }

  if (destino) {
    destino.focus({ preventScroll: true });
  }
  elementoFocoPrevio = null;
}

/**
 * manejarTabEnModal(event)
 * Mantiene la navegación con Tab / Shift+Tab dentro del modal mientras está abierto
 * (el foco "da la vuelta" del último al primer control y viceversa).
 */
function manejarTabEnModal(event) {
  if (event.key !== "Tab") {
    return;
  }

  const modal = document.getElementById("modalFicha");
  const focables = Array.prototype.filter.call(
    modal.querySelectorAll('a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'),
    function (el) {
      return el.offsetParent !== null; // solo controles visibles
    }
  );
  if (focables.length === 0) {
    return;
  }

  const primero = focables[0];
  const ultimo = focables[focables.length - 1];

  if (event.shiftKey && (document.activeElement === primero || document.activeElement === modal || !modal.contains(document.activeElement) || document.activeElement.id === "modalTitulo")) {
    event.preventDefault();
    ultimo.focus();
  } else if (!event.shiftKey && document.activeElement === ultimo) {
    event.preventDefault();
    primero.focus();
  }
}

/**
 * cerrarModalFicha()
 * Oculta el modal de ficha técnica suavemente con .fadeOut() y limpia el estado.
 */
function cerrarModalFicha() {
  const $modal = $("#modalFicha");
  if (!$modal.is(":visible")) {
    return;
  }

  // ACCESIBILIDAD: primero devolvemos el foco a quien abrió el modal y DESPUÉS
  // marcamos aria-hidden="true" (así nunca queda el foco dentro de un área oculta).
  restaurarFocoPrevio(piezaActualModalId);
  $modal.attr("aria-hidden", "true");

  $modal.fadeOut(200, function () {
    $(this).removeClass("abierto");
  });
  piezaActualModalId = null;
}

/* =====================================================================
   3. COMENTARIOS POR PIEZA — HILOS (parent_id) Y MODERACIÓN POR ROL
   ===================================================================== */

/**
 * leerComentariosLocales() / guardarComentarioLocal(nuevo)
 * Respaldo limpio en localStorage ("comentarios_locales_raices") cuando
 * Supabase/RLS impide escribir o para pruebas locales de hilos.
 */
function leerComentariosLocales() {
  try {
    const lista = JSON.parse(localStorage.getItem(CLAVE_COMENTARIOS_LOCALES) || "[]");
    return Array.isArray(lista) ? lista : [];
  } catch (error) {
    return [];
  }
}

function guardarComentarioLocal(comentario) {
  const lista = leerComentariosLocales();
  lista.push(comentario);
  localStorage.setItem(CLAVE_COMENTARIOS_LOCALES, JSON.stringify(lista));
}

/**
 * leerMapaModeracion() / guardarEstadoModeracion(idComentario, nuevoEstado)
 * Guarda overrides visuales de moderación ("aprobado" | "rechazado") y también
 * actualiza el comentario local si proviene de "comentarios_locales_raices".
 */
function leerMapaModeracion() {
  try {
    const mapa = JSON.parse(localStorage.getItem(CLAVE_MODERACION_LOCAL) || "{}");
    return mapa && typeof mapa === "object" ? mapa : {};
  } catch (error) {
    return {};
  }
}

async function moderarComentarioModal(idComentario, nuevoEstado) {
  const sesion = obtenerSesionActiva();
  if (!sesion || sesion.rol !== "administrador") {
    mostrarAlertaSistema("Solo un administrador puede moderar comentarios.");
    return;
  }

  // 1) Guardamos el nuevo estado en localStorage (respaldo inmediato)
  const mapa = leerMapaModeracion();
  mapa[String(idComentario)] = nuevoEstado;
  localStorage.setItem(CLAVE_MODERACION_LOCAL, JSON.stringify(mapa));

  // Si el comentario vive en comentarios_locales_raices, actualizamos su campo estado
  const locales = leerComentariosLocales();
  let modificadoLocal = false;
  locales.forEach(function (c) {
    if (String(c.id) === String(idComentario)) {
      c.estado = nuevoEstado;
      modificadoLocal = true;
    }
  });
  if (modificadoLocal) {
    localStorage.setItem(CLAVE_COMENTARIOS_LOCALES, JSON.stringify(locales));
  }

  // 2) Intentamos reflejar el cambio en Supabase si es un ID numérico (sin fallar si RLS bloquea)
  if (!isNaN(Number(idComentario)) && typeof SUPABASE_URL !== "undefined") {
    try {
      await fetch(
        SUPABASE_URL + "/rest/v1/comments?id=eq." + encodeURIComponent(idComentario),
        {
          method: "PATCH",
          headers: construirHeadersSupabase(true),
          body: JSON.stringify({ estado: nuevoEstado })
        }
      );
    } catch (error) {
      /* si RLS bloquea PATCH, prevalece el respaldo local */
    }
  }

  if (piezaActualModalId !== null) {
    await renderizarComentarios(piezaActualModalId);
  }
  mostrarAlertaSistema(
    nuevoEstado === "aprobado" ? "Comentario aprobado." : "Comentario rechazado."
  );
}

/**
 * publicarComentarioO_Respuesta({ articleId, parentId, texto })
 * Envía el comentario o respuesta (con parent_id) a Supabase; si falla por
 * RLS o red, lo guarda en localStorage ("comentarios_locales_raices").
 */
async function publicarComentarioO_Respuesta(datos) {
  const sesion = obtenerSesionActiva();
  if (!sesion) {
    mostrarAlertaSistema("Debes iniciar sesión para comentar esta pieza.");
    return false;
  }

  const payload = {
    article_id: Number(datos.articleId),
    user_id: sesion.id,
    parent_id: datos.parentId ? Number(datos.parentId) || datos.parentId : null,
    contenido: String(datos.texto || "").trim(),
    estado: "aprobado"
  };

  try {
    if (typeof crearComentarioSupabase !== "function" || typeof payload.parent_id === "string") {
      throw new Error("Usando respaldo local de comentarios");
    }
    await crearComentarioSupabase(payload);
    return true;
  } catch (error) {
    // Respaldo limpio en localStorage (comentarios_locales_raices)
    guardarComentarioLocal({
      id: "loc-" + Date.now(),
      article_id: payload.article_id,
      user_id: sesion.id,
      parent_id: payload.parent_id,
      contenido: payload.contenido,
      estado: payload.estado,
      created_at: obtenerFechaHoyISO(),
      nombre_autor: sesion.nombre,
      rol_autor: sesion.rol
    });
    return true;
  }
}

/**
 * construirHTMLComentarioModal(c, opciones)
 * Dibuja un comentario o una respuesta indentada con:
 * - Botón "Responder" (si hay sesión) + formulario inline.
 * - Insignia de estado y botones "Aprobar" / "Rechazar" solo si es administrador.
 */
function construirHTMLComentarioModal(c, esAdmin, haySesion, esRespuesta) {
  const estado = c.estado || "aprobado";
  const claseEstado =
    estado === "aprobado"
      ? "s2-estado-badge s2-estado-badge--aprobado"
      : estado === "rechazado"
        ? "s2-estado-badge s2-estado-badge--rechazado"
        : "s2-estado-badge s2-estado-badge--pendiente";

  const htmlInsigniaEstado = esAdmin
    ? '<span class="' + claseEstado + '">' + escaparHTML(estado) + "</span>"
    : "";

  const htmlModerar = esAdmin
    ? '<button type="button" class="btn-moderar-comentario s2-btn-mod s2-btn-mod--aprobar" data-id="' + c.id + '" data-estado="aprobado">Aprobar</button>' +
      '<button type="button" class="btn-moderar-comentario s2-btn-mod s2-btn-mod--rechazar" data-id="' + c.id + '" data-estado="rechazado">Rechazar</button>'
    : "";

  // Solo los comentarios padre muestran botón "Responder" para mantener hilos limpios de 1 nivel
  const htmlResponder = haySesion && !esRespuesta
    ? '<button type="button" class="btn-responder-modal text-xs text-[#9E7B36] hover:underline font-medium" data-parent-id="' + c.id + '">' +
        '<i class="bi bi-reply" aria-hidden="true"></i> Responder' +
      "</button>"
    : "";

  const htmlFormRespuesta = haySesion && !esRespuesta
    ? '<form class="form-respuesta-modal hidden mt-2 flex flex-col gap-2" data-parent-id="' + c.id + '">' +
        '<textarea name="respuesta" rows="2" required placeholder="Escribe tu respuesta..." class="control-explora text-xs"></textarea>' +
        '<div class="flex items-center gap-2">' +
          '<button type="submit" class="btn-dorado !py-1.5 !px-3 !text-[11px]">Enviar respuesta</button>' +
          '<button type="button" class="btn-cancelar-respuesta text-xs text-[#5C5852] hover:underline">Cancelar</button>' +
        "</div>" +
      "</form>"
    : "";

  const claseContenedor = esRespuesta
    ? "border-l-2 border-[#C5A059] bg-white pl-3 pr-2 py-2"
    : "border border-[#E5E0D8] bg-[#FAF8F5] p-3";

  return (
    '<div class="' + claseContenedor + '">' +
      '<div class="flex items-center justify-between gap-2 flex-wrap mb-1">' +
        '<div class="flex items-center gap-2 flex-wrap">' +
          '<strong class="text-[#1A1A1A] font-semibold">' + escaparHTML(c.nombre_autor) + "</strong>" +
          htmlInsigniaEstado +
        "</div>" +
        '<span class="text-xs text-[#5C5852]">' + escaparHTML(c.created_at) + "</span>" +
      "</div>" +
      '<p class="text-[#1A1A1A] leading-relaxed">' + escaparHTML(c.contenido) + "</p>" +
      ((htmlResponder || htmlModerar)
        ? '<div class="mt-2 flex items-center gap-2 flex-wrap">' + htmlResponder + htmlModerar + "</div>"
        : "") +
      htmlFormRespuesta +
    "</div>"
  );
}

/**
 * renderizarComentarios(idPieza)
 * Consulta los comentarios de la pieza en Supabase, los combina con el respaldo
 * local ("comentarios_locales_raices"), aplica permisos por rol (admin ve todos
 * con moderación; usuario ve solo aprobados) y dibuja hilos indentados por parent_id.
 */
async function renderizarComentarios(idPieza) {
  const idNumerico = Number(idPieza);
  const $contenedorComentarios = $("#listaComentariosModal");
  const sesion = obtenerSesionActiva();
  const esAdmin = Boolean(sesion && sesion.rol === "administrador");
  const haySesion = Boolean(sesion);

  // Estado de carga limpio mientras llegan los comentarios
  $contenedorComentarios.html(
    '<p class="text-[#5C5852] italic">Cargando comentarios...</p>'
  );

  let comentarios = [];
  const mapaModeracion = leerMapaModeracion();

  try {
    if (typeof supabaseConsultar === "function") {
      // Si es administrador consultamos todos los estados; si no, solo aprobados
      const filtroEstado = esAdmin ? "" : "&estado=eq.aprobado";
      const filas = await supabaseConsultar(
        "comments",
        "select=*,users(id,nombre,rol)&article_id=eq." + encodeURIComponent(idNumerico) +
          filtroEstado + "&order=created_at.asc,id.asc"
      );
      comentarios = filas.map(function (c) {
        const estadoFinal = mapaModeracion[String(c.id)] || c.estado || "aprobado";
        return {
          id: c.id,
          parent_id: c.parent_id || null,
          contenido: c.contenido,
          estado: estadoFinal,
          created_at: c.created_at,
          nombre_autor: c.users ? c.users.nombre : "Visitante del Museo"
        };
      });
    }
  } catch (error) {
    console.warn("recorrido.js: usando comentarios locales por error de red", error);
  }

  // Mezclamos comentarios guardados en localStorage ("comentarios_locales_raices")
  leerComentariosLocales()
    .filter(function (c) { return Number(c.article_id) === idNumerico; })
    .forEach(function (c) {
      const estadoFinal = mapaModeracion[String(c.id)] || c.estado || "aprobado";
      comentarios.push({
        id: c.id,
        parent_id: c.parent_id || null,
        contenido: c.contenido,
        estado: estadoFinal,
        created_at: c.created_at,
        nombre_autor: c.nombre_autor || "Visitante del Museo"
      });
    });

  // Visitantes y usuarios normales solo ven comentarios aprobados
  const visibles = esAdmin
    ? comentarios
    : comentarios.filter(function (c) { return c.estado === "aprobado"; });

  $contenedorComentarios.empty();

  if (visibles.length === 0) {
    $contenedorComentarios.html(
      '<p class="text-[#5C5852] italic">Aún no hay comentarios aprobados para esta pieza.</p>'
    );
    return;
  }

  // Separamos comentarios padre y respuestas agrupadas por parent_id
  const padres = visibles.filter(function (c) { return !c.parent_id; });
  const respuestasPorPadre = {};
  visibles.forEach(function (c) {
    if (c.parent_id) {
      const clave = String(c.parent_id);
      if (!respuestasPorPadre[clave]) {
        respuestasPorPadre[clave] = [];
      }
      respuestasPorPadre[clave].push(c);
    }
  });

  padres.forEach(function (padre) {
    let bloqueHilo = '<div class="space-y-2">' +
      construirHTMLComentarioModal(padre, esAdmin, haySesion, false);

    const respuestas = respuestasPorPadre[String(padre.id)] || [];
    if (respuestas.length > 0) {
      bloqueHilo += '<div class="ml-5 space-y-2">';
      respuestas.forEach(function (resp) {
        bloqueHilo += construirHTMLComentarioModal(resp, esAdmin, haySesion, true);
      });
      bloqueHilo += "</div>";
    }

    bloqueHilo += "</div>";
    $contenedorComentarios.append(bloqueHilo);
  });
}

/**
 * manejarEnvioComentario(event)
 * Gestiona el envío del formulario #formComentarioModal (comentario raíz).
 */
async function manejarEnvioComentario(event) {
  event.preventDefault();

  const sesion = obtenerSesionActiva();
  if (!sesion) {
    mostrarAlertaSistema("Debes iniciar sesión para comentar esta pieza.");
    return;
  }

  if (piezaActualModalId === null) {
    return;
  }

  const formulario = event.target;
  const campoTexto = formulario.querySelector('textarea[name="comentario"]');
  const botonEnviar = formulario.querySelector('button[type="submit"]');
  const textoComentario = campoTexto ? campoTexto.value.trim() : "";

  if (!textoComentario) {
    mostrarAlertaSistema("Escribe un comentario antes de enviarlo.");
    return;
  }

  if (botonEnviar) {
    botonEnviar.disabled = true;
  }

  try {
    await publicarComentarioO_Respuesta({
      articleId: piezaActualModalId,
      parentId: null,
      texto: textoComentario
    });
  } finally {
    if (botonEnviar) {
      botonEnviar.disabled = false;
    }
  }

  campoTexto.value = "";
  await renderizarComentarios(piezaActualModalId);
  mostrarAlertaSistema("Tu comentario ha sido publicado en la ficha.");
}

/* =====================================================================
   4. LISTA DINÁMICA "MI RECORRIDO CULTURAL" (localStorage + panel lateral)
   ===================================================================== */

/**
 * agregarARecorrido(idPieza)
 * Agrega una pieza a "mi_recorrido_bolivia" en localStorage.
 * Si ya estaba guardada, muestra una alerta con jQuery en #alertaSistema
 * sin duplicar el registro. Si es nueva, la guarda y actualiza la vista.
 */
function agregarARecorrido(idPieza) {
  // Bloqueo obligatorio: solo se puede guardar si hay sesión iniciada
  if (!obtenerSesionActiva()) {
    mostrarAlertaRequiereSesion();
    return false;
  }

  const idNumerico = Number(idPieza);
  const recorrido = obtenerRecorridoGuardado();

  // Verificamos con JavaScript nativo si la pieza ya existe en el recorrido
  const yaExiste = recorrido.some(function (idGuardado) {
    return Number(idGuardado) === idNumerico;
  });

  if (yaExiste) {
    mostrarAlertaSistema("Esta pieza ya está guardada en tu Recorrido Cultural.");
    return true;
  }

  // Verificamos que la pieza exista en la colección cargada desde Supabase
  const pieza = buscarPiezaPorId(idNumerico);

  if (!pieza) {
    return false;
  }

  // Guardamos el nuevo ID en localStorage y refrescamos contadores y botones
  recorrido.push(idNumerico);
  guardarRecorridoEnStorage(recorrido);
  if (!piezasSupabaseCache.some(function (p) { return p.id === idNumerico; })) {
    piezasSupabaseCache.push(pieza);
  }
  claveUltimaConsulta = recorrido.join(",");
  sincronizarBotonesCatalogo();
  if (piezaActualModalId === idNumerico) {
    sincronizarBotonModal(idNumerico, false);
  }
  if (document.getElementById("filasRecorrido")) {
    actualizarContadorTotalRecorrido();
    renderizarFilasRecorrido(piezasSupabaseCache);
    actualizarVisibilidadAccionesRecorrido();
  } else {
    renderizarRecorrido();
  }
  mostrarAlertaSistema('«' + pieza.titulo + "» añadida a Mi Recorrido Cultural.");
  return true;
}

/**
 * quitarDeRecorrido(idPieza, opciones)
 * Elimina una pieza específica del recorrido del usuario activo en localStorage,
 * sincroniza el contador, los botones del catálogo y el modal.
 * Si opciones.omitirRenderAgenda es true, deja que la vista de recorrido
 * termine su animación de salida antes de reorganizar las filas.
 */
function quitarDeRecorrido(idPieza, opciones) {
  if (!obtenerSesionActiva()) {
    mostrarAlertaRequiereSesion();
    return false;
  }

  const idNumerico = Number(idPieza);
  const recorridoActual = obtenerRecorridoGuardado();

  // Filtramos con JavaScript nativo todos los IDs excepto el que se desea quitar
  const recorridoActualizado = recorridoActual.filter(function (idGuardado) {
    return Number(idGuardado) !== idNumerico;
  });

  guardarRecorridoEnStorage(recorridoActualizado);

  // Actualizamos también la caché local de recorrido para evitar recargar desde red
  piezasSupabaseCache = piezasSupabaseCache.filter(function (p) {
    return p.id !== idNumerico;
  });
  claveUltimaConsulta = recorridoActualizado.join(",");

  // Sincronizamos contador total (artículos + eventos), botones del catálogo y botón del modal
  actualizarContadorTotalRecorrido();
  sincronizarBotonesCatalogo();
  if (piezaActualModalId === idNumerico) {
    sincronizarBotonModal(idNumerico, false);
  }

  mostrarAlertaSistema("Pieza retirada de tu Recorrido Cultural.");

  // Si estamos en recorrido/index.html y no se pidió omitir el render, actualizamos las filas
  if (!(opciones && opciones.omitirRenderAgenda)) {
    if (document.getElementById("filasRecorrido")) {
      renderizarFilasRecorrido(piezasSupabaseCache);
      actualizarVisibilidadAccionesRecorrido();
    } else {
      renderizarRecorrido();
    }
  }
  return true;
}

/**
 * alternarRecorrido(idPieza)
 * Función unificada para guardar o quitar una pieza desde cualquier vista
 * (tarjetas del catálogo o modal). Requiere sesión activa.
 * Devuelve true si quedó guardada, false si se quitó o no hay sesión.
 */
function alternarRecorrido(idPieza) {
  if (!obtenerSesionActiva()) {
    mostrarAlertaRequiereSesion();
    return false;
  }
  if (estaEnRecorrido(idPieza)) {
    quitarDeRecorrido(idPieza);
    return false;
  }
  return agregarARecorrido(idPieza);
}

/**
 * quitarConAnimacionAgenda(idPieza, elementoTarjeta)
 * Aplica la animación de salida suave en .tarjeta-agenda antes de removerla
 * del DOM y reorganizar las filas de máximo 5 tarjetas.
 */
function quitarConAnimacionAgenda(idPieza, elementoTarjeta) {
  if (!elementoTarjeta || elementoTarjeta.classList.contains("tarjeta-agenda--saliendo")) {
    return;
  }

  // Quitamos de localStorage y actualizamos contador/alerta sin repintar aún la agenda
  quitarDeRecorrido(idPieza, { omitirRenderAgenda: true });

  // Disparamos la animación de salida (fade + escala + colapso de flex)
  $(elementoTarjeta).addClass("tarjeta-agenda--saliendo");

  // Al terminar la transición, removemos y reorganizamos filas (máximo 5 por fila)
  setTimeout(function () {
    renderizarFilasRecorrido(piezasSupabaseCache);
  }, 430);
}

/**
 * ---------------------------------------------------------------------
 * CONEXIÓN CON SUPABASE EN recorrido/index.html
 * Los ids guardados en localStorage ("mi_recorrido_bolivia") se cruzan con
 * la tabla articles de Supabase para traer imágenes y datos VIGENTES
 * (publicados y sin borrado lógico).
 * ---------------------------------------------------------------------
 */

// Piezas traídas desde Supabase (también las usa el modal de ficha)
let piezasSupabaseCache = [];
// Clave "1,4,7" de la última consulta, para no repetir peticiones idénticas
let claveUltimaConsulta = "";
// Contador para descartar respuestas viejas si se renderiza varias veces seguidas
let tokenRenderRecorrido = 0;

// Caché y estado del modal para los EVENTOS guardados en Mi Recorrido
let eventosSupabaseCache = [];
let eventoActualModalId = null;
let eventoActualModalObj = null;

// Nombres de meses en español para formatear fechas de eventos sin desfases de zona horaria
const REC_MESES_LARGOS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"
];

/**
 * obtenerClaveEventosUsuario() / obtenerEventosGuardados() / guardarEventosEnStorage()
 * Gestionan los IDs de eventos guardados por usuario ("mi_recorrido_eventos_<user_id>").
 */
function obtenerClaveEventosUsuario() {
  const sesion = obtenerSesionActiva();
  if (!sesion || !sesion.id) {
    return null;
  }
  return CLAVE_RECORRIDO_EVENTOS + "_" + sesion.id;
}

function obtenerEventosGuardados() {
  const clave = obtenerClaveEventosUsuario();
  if (!clave) {
    return [];
  }
  try {
    const lista = JSON.parse(localStorage.getItem(clave) || "[]");
    return Array.isArray(lista) ? lista : [];
  } catch (error) {
    return [];
  }
}

function guardarEventosEnStorage(listaIds) {
  const clave = obtenerClaveEventosUsuario();
  if (!clave) {
    return false;
  }
  localStorage.setItem(clave, JSON.stringify(listaIds));
  return true;
}

function estaEventoEnRecorrido(idEvento) {
  const idNum = Number(idEvento);
  return obtenerEventosGuardados().some(function (id) {
    return Number(id) === idNum;
  });
}

/**
 * actualizarContadorTotalRecorrido()
 * Suma los artículos guardados + los eventos guardados del usuario con sesión
 * activa y actualiza #contadorRecorrido en el navbar (0 si no hay sesión).
 */
function actualizarContadorTotalRecorrido(articulosPersonalizados, eventosPersonalizados) {
  if (!obtenerSesionActiva()) {
    $("#contadorRecorrido").text(0);
    return;
  }
  const cantArt = typeof articulosPersonalizados === "number"
    ? articulosPersonalizados
    : obtenerRecorridoGuardado().length;
  const cantEv = typeof eventosPersonalizados === "number"
    ? eventosPersonalizados
    : obtenerEventosGuardados().length;
  $("#contadorRecorrido").text(cantArt + cantEv);
}

/**
 * actualizarVisibilidadAccionesRecorrido()
 * En recorrido/index.html muestra el bloque #accionesRecorrido ("Vaciar recorrido")
 * cuando el usuario tiene al menos un artículo O un evento guardado.
 */
function actualizarVisibilidadAccionesRecorrido() {
  const $acciones = $("#accionesRecorrido");
  if ($acciones.length === 0) {
    return;
  }
  const hayContenido =
    obtenerSesionActiva() &&
    (obtenerRecorridoGuardado().length > 0 || obtenerEventosGuardados().length > 0);
  $acciones.toggleClass("hidden", !hayContenido);
}

/** formatearFechaEventoRecorrido(ev): "Del 6 al 9 de febrero de 2027". */
function formatearFechaEventoRecorrido(ev) {
  const pA = String(ev.fecha_inicio || "").split("-");
  const pB = String(ev.fecha_fin || "").split("-");
  if (pA.length !== 3) {
    return String(ev.fecha_inicio || "");
  }
  const dA = Number(pA[2]);
  const mA = Number(pA[1]) - 1;
  const yA = Number(pA[0]);
  if (ev.fecha_inicio === ev.fecha_fin || pB.length !== 3) {
    return dA + " de " + REC_MESES_LARGOS[mA] + " de " + yA;
  }
  const dB = Number(pB[2]);
  const mB = Number(pB[1]) - 1;
  const yB = Number(pB[0]);
  if (mA === mB && yA === yB) {
    return "Del " + dA + " al " + dB + " de " + REC_MESES_LARGOS[mA] + " de " + yA;
  }
  return "Del " + dA + " de " + REC_MESES_LARGOS[mA] + " al " + dB + " de " + REC_MESES_LARGOS[mB] + " de " + yB;
}

/** buscarEventoGuardadoPorId(idEvento): busca en la caché o en el modal actual. */
function buscarEventoGuardadoPorId(idEvento) {
  const idNum = Number(idEvento);
  const enCache = eventosSupabaseCache.find(function (e) {
    return Number(e.id) === idNum;
  });
  if (enCache) {
    return enCache;
  }
  if (eventoActualModalObj && Number(eventoActualModalObj.id) === idNum) {
    return eventoActualModalObj;
  }
  return null;
}

/** sincronizarBotonModalEventoRecorrido(idEvento, animar): estado visual + pulso en #btnModalEventoRecorrido. */
function sincronizarBotonModalEventoRecorrido(idEvento, animar) {
  const $btn = $("#btnModalEventoRecorrido");
  if ($btn.length === 0) {
    return;
  }
  const guardado = estaEventoEnRecorrido(idEvento);
  if (guardado) {
    $btn
      .addClass("guardado")
      .attr("aria-pressed", "true")
      .attr("title", "Quitar evento de Mi Recorrido Cultural")
      .attr("aria-label", "Quitar evento de Mi Recorrido Cultural")
      .html('<i class="bi bi-bookmark-check-fill" aria-hidden="true"></i>');

    if (animar) {
      $btn.removeClass("animar-pulso");
      void $btn[0].offsetWidth;
      $btn.addClass("animar-pulso");
      setTimeout(function () {
        $btn.removeClass("animar-pulso");
      }, 460);
    }
  } else {
    $btn
      .removeClass("guardado animar-pulso")
      .attr("aria-pressed", "false")
      .attr("title", "Guardar evento en Mi Recorrido Cultural")
      .attr("aria-label", "Guardar evento en Mi Recorrido Cultural")
      .html('<i class="bi bi-bookmark-plus" aria-hidden="true"></i>');
  }
}

/** abrirModalEventoRecorrido(idEvento): rellena y abre #modalEvento desde recorrido/index.html. */
function abrirModalEventoRecorrido(idEvento) {
  const evento = buscarEventoGuardadoPorId(idEvento);
  if (!evento) {
    return;
  }

  eventoActualModalId = Number(evento.id);
  eventoActualModalObj = evento;

  $("#modalEventoImagen")
    .attr("src", evento.imagen_url || IMAGEN_RESPALDO_MUSEO)
    .attr("alt", evento.titulo);
  $("#modalEventoCategoria").text(evento.categoria_evento);
  $("#modalEventoTitulo").text(evento.titulo);
  $("#modalEventoFecha").text(formatearFechaEventoRecorrido(evento));
  $("#modalEventoLugar").text(evento.lugar + " · " + evento.departamento);
  $("#modalEventoPrecio").text(evento.precio_entrada);
  $("#modalEventoDescripcion").text(evento.descripcion);

  sincronizarBotonModalEventoRecorrido(evento.id, false);

  $("#modalEvento")
    .attr("aria-hidden", "false")
    .addClass("abierto")
    .css("display", "flex")
    .hide()
    .fadeIn(250);
}

/** cerrarModalEventoRecorrido(): cierra #modalEvento suavemente con jQuery. */
function cerrarModalEventoRecorrido() {
  const $modal = $("#modalEvento");
  if (!$modal.is(":visible")) {
    return;
  }
  $modal.fadeOut(200, function () {
    $(this).removeClass("abierto").attr("aria-hidden", "true");
  });
  eventoActualModalId = null;
}

/** alternarEventoDesdeModalRecorrido(idEvento): quita o vuelve a agregar un evento desde #modalEvento. */
function alternarEventoDesdeModalRecorrido(idEvento) {
  if (!obtenerSesionActiva()) {
    mostrarAlertaRequiereSesion();
    return false;
  }

  const idNum = Number(idEvento);
  const lista = obtenerEventosGuardados();
  const yaExiste = lista.some(function (id) { return Number(id) === idNum; });

  if (yaExiste) {
    const nueva = lista.filter(function (id) { return Number(id) !== idNum; });
    guardarEventosEnStorage(nueva);
    eventosSupabaseCache = eventosSupabaseCache.filter(function (e) { return Number(e.id) !== idNum; });
    actualizarContadorTotalRecorrido();
    renderizarFilasEventosRecorrido(eventosSupabaseCache);
    actualizarVisibilidadAccionesRecorrido();
    mostrarAlertaSistema("Evento retirado de tu Recorrido Cultural.");
    return false;
  }

  const evento = buscarEventoGuardadoPorId(idNum);
  if (!evento) {
    return false;
  }
  lista.push(idNum);
  guardarEventosEnStorage(lista);
  if (!eventosSupabaseCache.some(function (e) { return Number(e.id) === idNum; })) {
    eventosSupabaseCache.push(evento);
  }
  actualizarContadorTotalRecorrido();
  renderizarFilasEventosRecorrido(eventosSupabaseCache);
  actualizarVisibilidadAccionesRecorrido();
  mostrarAlertaSistema("«" + evento.titulo + "» añadido a Mi Recorrido Cultural.");
  return true;
}

/** quitarEventoConAnimacionAgenda(idEvento, elementoTarjeta): salida fluida en #filasEventosRecorrido. */
function quitarEventoConAnimacionAgenda(idEvento, elementoTarjeta) {
  if (!obtenerSesionActiva()) {
    mostrarAlertaRequiereSesion();
    return;
  }
  if (!elementoTarjeta || elementoTarjeta.classList.contains("tarjeta-agenda--saliendo")) {
    return;
  }

  const idNum = Number(idEvento);
  const nueva = obtenerEventosGuardados().filter(function (id) { return Number(id) !== idNum; });
  guardarEventosEnStorage(nueva);
  eventosSupabaseCache = eventosSupabaseCache.filter(function (e) { return Number(e.id) !== idNum; });

  actualizarContadorTotalRecorrido();
  if (eventoActualModalId === idNum) {
    sincronizarBotonModalEventoRecorrido(idNum, false);
  }
  mostrarAlertaSistema("Evento retirado de tu Recorrido Cultural.");

  $(elementoTarjeta).addClass("tarjeta-agenda--saliendo");
  setTimeout(function () {
    renderizarFilasEventosRecorrido(eventosSupabaseCache);
    actualizarVisibilidadAccionesRecorrido();
  }, 430);
}

/**
 * renderizarFilasEventosRecorrido(eventos)
 * Dibuja las filas de "EVENTOS GUARDADOS" con el mismo acordeón horizontal
 * (.fila-agenda / .tarjeta-agenda, máximo 5 tarjetas por fila).
 * Cada tarjeta muestra únicamente: categoría, título y fecha · departamento.
 */
function renderizarFilasEventosRecorrido(eventos) {
  const $contenedor = $("#filasEventosRecorrido");
  const $vacio = $("#eventosRecorridoVacio");
  if ($contenedor.length === 0) {
    return;
  }

  $contenedor.empty();

  if (eventos.length === 0) {
    $vacio.removeClass("hidden").hide().fadeIn(250);
    return;
  }

  $vacio.addClass("hidden");

  for (let inicio = 0; inicio < eventos.length; inicio += MAX_TARJETAS_POR_FILA) {
    const grupo = eventos.slice(inicio, inicio + MAX_TARJETAS_POR_FILA);
    let htmlTarjetas = "";

    grupo.forEach(function (ev) {
      const tieneImagen = Boolean(ev.imagen_url);
      const htmlImagen = tieneImagen
        ? '<img class="tarjeta-agenda__img" src="' + escaparHTML(ev.imagen_url) + '" alt="' + escaparHTML(ev.titulo) + '" loading="lazy" onerror="this.onerror=null;this.closest(\'.tarjeta-agenda\').classList.add(\'sin-imagen\');this.remove();">'
        : "";

      htmlTarjetas +=
        '<article class="tarjeta-agenda" tabindex="0" role="button" data-evento-id="' + ev.id + '" ' +
                 'aria-label="Ver detalles del evento ' + escaparHTML(ev.titulo) + '">' +
          htmlImagen +
          '<div class="tarjeta-agenda__velo"></div>' +
          // Botón marcador en la esquina superior derecha (visible solo al expandir la tarjeta)
          '<button type="button" class="tarjeta-agenda__quitar tarjeta-agenda__quitar-evento" data-evento-id="' + ev.id + '" ' +
                  'title="Quitar evento de Mi Recorrido Cultural" ' +
                  'aria-label="Quitar ' + escaparHTML(ev.titulo) + ' de Mi Recorrido Cultural">' +
            '<i class="bi bi-bookmark-check-fill" aria-hidden="true"></i>' +
          "</button>" +
          '<div class="tarjeta-agenda__contenido">' +
            // 1) Categoría del evento (badge superior izquierdo)
            '<span class="tarjeta-agenda__categoria">' + escaparHTML(ev.categoria_evento) + "</span>" +
            "<div>" +
              // 2) Título serif grande en blanco
              '<h3 class="tarjeta-agenda__titulo">' + escaparHTML(ev.titulo) + "</h3>" +
              // 3) Fecha y departamento en la parte inferior
              '<p class="tarjeta-agenda__sala">' + escaparHTML(formatearFechaEventoRecorrido(ev)) + " &middot; " + escaparHTML(ev.departamento) + "</p>" +
            "</div>" +
          "</div>" +
        "</article>";
    });

    $contenedor.append('<div class="fila-agenda"' + estiloAnchoFila(grupo.length) + ">" + htmlTarjetas + "</div>");
  }
}

/**
 * renderizarEventosRecorrido()
 * Consulta los eventos publicados en Supabase y filtra los guardados por el
 * usuario activo (en el orden en que los guardó).
 */
async function renderizarEventosRecorrido() {
  const $seccion = $("#seccionEventosRecorrido");
  if ($seccion.length === 0) {
    return;
  }

  if (!obtenerSesionActiva()) {
    eventosSupabaseCache = [];
    $seccion.addClass("hidden");
    $("#filasEventosRecorrido").empty();
    return;
  }

  $seccion.removeClass("hidden");
  const idsEventos = obtenerEventosGuardados();

  if (idsEventos.length === 0) {
    eventosSupabaseCache = [];
    renderizarFilasEventosRecorrido([]);
    actualizarVisibilidadAccionesRecorrido();
    return;
  }

  try {
    const todos = typeof obtenerEventosSupabase === "function" ? await obtenerEventosSupabase() : [];
    eventosSupabaseCache = idsEventos
      .map(function (id) {
        return todos.find(function (ev) { return Number(ev.id) === Number(id); });
      })
      .filter(Boolean);
  } catch (error) {
    console.error("recorrido.js: error al consultar eventos guardados en Supabase", error);
    eventosSupabaseCache = [];
  }

  if (!obtenerSesionActiva()) {
    return;
  }

  renderizarFilasEventosRecorrido(eventosSupabaseCache);
  actualizarContadorTotalRecorrido(
    piezasSupabaseCache.length || obtenerRecorridoGuardado().length,
    eventosSupabaseCache.length
  );
  actualizarVisibilidadAccionesRecorrido();
}

/**
 * buscarPiezaPorId(idPieza)
 * Busca la pieza por ID en las cachés cargadas desde Supabase (recorrido o catálogo).
 */
function buscarPiezaPorId(idPieza) {
  const id = Number(idPieza);
  const enCacheRecorrido = piezasSupabaseCache.find(function (p) {
    return p.id === id;
  });
  if (enCacheRecorrido) {
    return enCacheRecorrido;
  }
  if (Array.isArray(window.catalogoPiezasCache) && window.catalogoPiezasCache.length > 0) {
    const enCatalogo = window.catalogoPiezasCache.find(function (p) {
      return p.id === id;
    });
    if (enCatalogo) {
      return enCatalogo;
    }
  }
  if (piezaActualModalObj && piezaActualModalObj.id === id) {
    return piezaActualModalObj;
  }
  return null;
}

/**
 * obtenerPiezasGuardadas(ids)
 * Devuelve (en el orden guardado) las piezas vigentes del recorrido desde Supabase.
 */
async function obtenerPiezasGuardadas(ids) {
  const clave = ids.join(",");

  // Misma consulta que la anterior: reutilizamos la caché
  if (clave === claveUltimaConsulta) {
    return ids
      .map(function (id) { return piezasSupabaseCache.find(function (p) { return p.id === Number(id); }); })
      .filter(Boolean);
  }

  if (typeof obtenerArticulosPorIdsSupabase === "function") {
    try {
      const traidas = await obtenerArticulosPorIdsSupabase(ids);
      piezasSupabaseCache = traidas;
      claveUltimaConsulta = clave;
      return traidas;
    } catch (error) {
      console.error("recorrido.js: error al consultar piezas guardadas en Supabase", error);
    }
  }

  return [];
}

/**
 * renderizarRecorrido()
 * Verifica primero si existe una sesión iniciada ("sesion_raices"):
 * - Sin sesión: pone 0 en #contadorRecorrido, deja botones en "GUARDAR" y,
 *   en recorrido/index.html, oculta filas/acciones/vacío y muestra #recorridoSinSesion.
 * - Con sesión:
 *   * index.html: actualiza #contadorRecorrido y botones del catálogo.
 *   * recorrido/index.html: consulta Supabase y dibuja las filas del usuario activo.
 */
async function renderizarRecorrido() {
  const sesion = obtenerSesionActiva();
  const hayFilasRecorrido = Boolean(document.getElementById("filasRecorrido"));

  // ----- CASO SIN SESIÓN INICIADA -----
  if (!sesion) {
    tokenRenderRecorrido++;
    piezasSupabaseCache = [];
    eventosSupabaseCache = [];
    claveUltimaConsulta = "";
    $("#contadorRecorrido").text(0);
    sincronizarBotonesCatalogo();
    if (piezaActualModalId !== null) {
      sincronizarBotonModal(piezaActualModalId, false);
    }

    if (hayFilasRecorrido) {
      $("#filasRecorrido").empty().addClass("hidden");
      $("#seccionEventosRecorrido").addClass("hidden");
      $("#filasEventosRecorrido").empty();
      $("#accionesRecorrido").addClass("hidden");
      $("#recorridoVacio").addClass("hidden");
      $("#recorridoSinSesion").removeClass("hidden").hide().fadeIn(300);
    }
    return;
  }

  // ----- CASO CON SESIÓN INICIADA -----
  const idsGuardados = obtenerRecorridoGuardado();

  // ----- index.html: actualizamos contador combinado (artículos + eventos) y botones del catálogo -----
  if (!hayFilasRecorrido) {
    const cantEventos = obtenerEventosGuardados().length;
    if (Array.isArray(window.catalogoPiezasCache) && window.catalogoPiezasCache.length > 0) {
      const encontradas = idsGuardados.filter(function (id) {
        return window.catalogoPiezasCache.some(function (p) { return p.id === Number(id); });
      });
      $("#contadorRecorrido").text(encontradas.length + cantEventos);
    } else {
      $("#contadorRecorrido").text(idsGuardados.length + cantEventos);
    }
    sincronizarBotonesCatalogo();
    return;
  }

  // ----- recorrido/index.html -----
  $("#recorridoSinSesion").addClass("hidden");
  $("#filasRecorrido").removeClass("hidden");

  // Lanzamos en paralelo el renderizado de la sección separada de Eventos Guardados
  renderizarEventosRecorrido();

  const token = ++tokenRenderRecorrido;
  actualizarContadorTotalRecorrido(); // valor provisional combinado

  if (idsGuardados.length === 0) {
    renderizarFilasRecorrido([]);
    actualizarVisibilidadAccionesRecorrido();
    return;
  }

  mostrarEsqueletoRecorrido(idsGuardados.length);
  const piezas = await obtenerPiezasGuardadas(idsGuardados);

  // Si mientras esperábamos se pidió otro render (o se cerró sesión), ignoramos este resultado
  if (token !== tokenRenderRecorrido || !obtenerSesionActiva()) {
    return;
  }

  actualizarContadorTotalRecorrido(piezas.length, obtenerEventosGuardados().length);
  renderizarFilasRecorrido(piezas);
  actualizarVisibilidadAccionesRecorrido();
}

/* =====================================================================
   VISTA DEDICADA recorrido/index.html — filas tipo "agenda" del Louvre
   ===================================================================== */

// Máximo de tarjetas por fila (al superarlo se crea una nueva fila debajo)
const MAX_TARJETAS_POR_FILA = 5;

/**
 * estiloAnchoFila(n)
 * Una fila incompleta ocupa solo la proporción de ranuras usadas (n de 5),
 * así las tarjetas conservan el mismo tamaño que en las filas completas.
 */
function estiloAnchoFila(n) {
  if (n >= MAX_TARJETAS_POR_FILA) {
    return "";
  }
  return ' style="width: calc((100% - 4 * var(--espacio-agenda)) / 5 * ' + n + " + " + (n - 1) + ' * var(--espacio-agenda));"';
}

/**
 * mostrarEsqueletoRecorrido(total)
 * Tarjetas "fantasma" con brillo suave mientras llegan los datos de Supabase.
 */
function mostrarEsqueletoRecorrido(total) {
  const n = Math.min(total, MAX_TARJETAS_POR_FILA);
  let html = "";
  for (let i = 0; i < n; i++) {
    html += '<div class="tarjeta-agenda tarjeta-agenda--esqueleto" aria-hidden="true"></div>';
  }
  $("#recorridoVacio").addClass("hidden");
  $("#filasRecorrido").html('<div class="fila-agenda"' + estiloAnchoFila(n) + ">" + html + "</div>");
}

/**
 * renderizarFilasRecorrido(piezas)
 * Divide las piezas guardadas en grupos de 5 y crea una fila (.fila-agenda)
 * por cada grupo. Cada tarjeta muestra solo: categoría, título y ubicacion_sala.
 * Si la imagen falta o falla, la tarjeta conserva un fondo de respaldo elegante.
 */
function renderizarFilasRecorrido(piezas) {
  const $contenedor = $("#filasRecorrido");
  const $vacio = $("#recorridoVacio");
  const $acciones = $("#accionesRecorrido");

  // Limpiamos las filas previas (o el esqueleto)
  $contenedor.empty();

  // Caso 1: recorrido vacío -> mensaje elegante y botón de regreso a la colección
  if (piezas.length === 0) {
    $acciones.addClass("hidden");
    $vacio.removeClass("hidden").hide().fadeIn(300);
    return;
  }

  // Caso 2: hay piezas -> ocultamos el aviso vacío y mostramos las acciones
  $vacio.addClass("hidden");
  $acciones.removeClass("hidden");

  // Recorremos las piezas saltando de 5 en 5 para formar cada fila
  for (let inicio = 0; inicio < piezas.length; inicio += MAX_TARJETAS_POR_FILA) {
    const grupo = piezas.slice(inicio, inicio + MAX_TARJETAS_POR_FILA);

    let htmlTarjetas = "";
    grupo.forEach(function (pieza) {
      // Sin URL de imagen: la tarjeta ya nace en modo "sin-imagen" (fondo de respaldo)
      const tieneImagen = Boolean(pieza.imagen_url);
      const htmlImagen = tieneImagen
        ? '<img class="tarjeta-agenda__img" src="' + escaparHTML(pieza.imagen_url) + '" alt="' + escaparHTML(pieza.imagen_alt) + '" loading="lazy" onerror="this.onerror=null;this.closest(\'.tarjeta-agenda\').classList.add(\'sin-imagen\');this.remove();">'
        : "";

      htmlTarjetas +=
        '<article class="tarjeta-agenda' + (tieneImagen ? "" : " sin-imagen") + '" tabindex="0" role="button" data-id="' + pieza.id + '" ' +
                 'aria-label="Ver ficha de ' + escaparHTML(pieza.titulo) + '">' +
          // Imagen de fondo que cubre toda la tarjeta
          htmlImagen +
          // Degradado suave para legibilidad del texto
          '<div class="tarjeta-agenda__velo"></div>' +
          // Botón marcador en la esquina superior derecha (visible solo al expandir la tarjeta)
          '<button type="button" class="tarjeta-agenda__quitar" data-id="' + pieza.id + '" ' +
                  'title="Quitar de Mi Recorrido Cultural" ' +
                  'aria-label="Quitar ' + escaparHTML(pieza.titulo) + ' de Mi Recorrido Cultural">' +
            '<i class="bi bi-bookmark-check-fill"></i>' +
          "</button>" +
          '<div class="tarjeta-agenda__contenido">' +
            // 1) Categoría arriba a la izquierda
            '<span class="tarjeta-agenda__categoria">' + escaparHTML(pieza.categoria_nombre) + "</span>" +
            "<div>" +
              // 2) Título serif grande en blanco
              '<h3 class="tarjeta-agenda__titulo">' + escaparHTML(pieza.titulo) + "</h3>" +
              // 3) Ubicación en sala, abajo y sutil
              '<p class="tarjeta-agenda__sala">' + escaparHTML(pieza.ubicacion_sala) + "</p>" +
            "</div>" +
          "</div>" +
        "</article>";
    });

    $contenedor.append('<div class="fila-agenda"' + estiloAnchoFila(grupo.length) + ">" + htmlTarjetas + "</div>");
  }
}

/**
 * Fallback de imágenes de las tarjetas: "error" no burbujea, por eso se
 * escucha en fase de captura. Si una imagen falla se retira y la tarjeta
 * queda con su fondo de respaldo (.sin-imagen) en lugar de un cuadro negro.
 */
document.addEventListener(
  "error",
  function (event) {
    const img = event.target;
    if (img && img.tagName === "IMG" && img.classList.contains("tarjeta-agenda__img")) {
      $(img).closest(".tarjeta-agenda").addClass("sin-imagen");
      img.remove();
    }
  },
  true
);

/* =====================================================================
   INICIALIZACIÓN GENERAL AL CARGAR EL DOM (DOMContentLoaded)
   Funciona en index.html (galería) y en recorrido/index.html (agenda).
   ===================================================================== */

document.addEventListener("DOMContentLoaded", function () {
  // El modal de ficha existe tanto en index.html como en recorrido/index.html
  const galeria = document.getElementById("galeriaHallazgos");
  const filasRecorrido = document.getElementById("filasRecorrido");
  const modalFicha = document.getElementById("modalFicha");
  if (!modalFicha) {
    return;
  }

  // 1) Contador del navbar y, en recorrido/index.html, las filas guardadas
  renderizarRecorrido();

  // 2) Solo en index.html: hover curatorial y clics de la galería
  if (galeria) {
    inicializarHoverCuratorial();

    galeria.addEventListener("click", function (event) {
      // A0) Si el clic ocurrió en .btn-editar-articulo (solo admin), no abrimos #modalFicha
      if (event.target.closest(".btn-editar-articulo")) {
        return;
      }

      // A) Si el clic ocurrió dentro de .btn-agregar-recorrido, alternamos Guardar/Quitar sin abrir el modal
      const btnAgregar = event.target.closest(".btn-agregar-recorrido");
      if (btnAgregar) {
        alternarRecorrido(btnAgregar.dataset.id);
        return;
      }

      // B) Si el clic fue en .btn-ver-ficha, abrimos la ficha técnica de esa pieza
      const btnVerFicha = event.target.closest(".btn-ver-ficha");
      if (btnVerFicha) {
        abrirModalFicha(btnVerFicha.dataset.id);
        return;
      }

      // C) Si el clic ocurrió en cualquier otra parte de la tarjeta, buscamos su data-id
      const tarjeta = event.target.closest(".tarjeta-hallazgo, .tarjeta-pieza");
      if (tarjeta) {
        const idTarjeta =
          tarjeta.dataset.id ||
          (tarjeta.querySelector(".btn-ver-ficha")
            ? tarjeta.querySelector(".btn-ver-ficha").dataset.id
            : null);
        if (idTarjeta) {
          abrirModalFicha(idTarjeta);
        }
      }
    });
  }

  // 3) Solo en recorrido/index.html: quitar con animación o abrir ficha al clic/teclado
  if (filasRecorrido) {
    filasRecorrido.addEventListener("click", function (event) {
      // A) Clic en el ícono marcador de la esquina superior derecha: quitar sin abrir modal
      const btnQuitarAgenda = event.target.closest(".tarjeta-agenda__quitar");
      if (btnQuitarAgenda) {
        event.stopPropagation();
        event.preventDefault();
        quitarConAnimacionAgenda(
          btnQuitarAgenda.dataset.id,
          btnQuitarAgenda.closest(".tarjeta-agenda")
        );
        return;
      }

      // B) Clic en el resto de la tarjeta: abrir ficha técnica
      const tarjeta = event.target.closest(".tarjeta-agenda");
      if (tarjeta) {
        abrirModalFicha(tarjeta.dataset.id);
      }
    });
    filasRecorrido.addEventListener("keydown", function (event) {
      // Si el foco está en el botón de quitar, dejamos que su click nativo actúe
      if (event.target.closest(".tarjeta-agenda__quitar")) {
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        const tarjeta = event.target.closest(".tarjeta-agenda");
        if (tarjeta) {
          event.preventDefault();
          abrirModalFicha(tarjeta.dataset.id);
        }
      }
    });
  }

  // 4) Botón marcador dentro del modal de ficha técnica (#btnModalRecorrido)
  const btnModalRecorrido = document.getElementById("btnModalRecorrido");
  if (btnModalRecorrido) {
    btnModalRecorrido.addEventListener("click", function () {
      if (piezaActualModalId === null) {
        return;
      }
      const quedoGuardado = alternarRecorrido(piezaActualModalId);
      sincronizarBotonModal(piezaActualModalId, quedoGuardado);
    });
  }

  // 5) Eventos de cierre del modal de ficha técnica (botón X, clic fuera y tecla Escape)
  const btnCerrarModal = document.getElementById("btnCerrarModal");
  if (btnCerrarModal) {
    btnCerrarModal.addEventListener("click", cerrarModalFicha);
  }
  modalFicha.addEventListener("click", function (event) {
    if (event.target === modalFicha) {
      cerrarModalFicha();
    }
  });
  // Navegación con Tab dentro del modal (el foco no escapa hacia la página de fondo)
  modalFicha.addEventListener("keydown", manejarTabEnModal);
  // Estado inicial accesible: cerrado y oculto para lectores de pantalla
  modalFicha.setAttribute("role", "dialog");
  modalFicha.setAttribute("aria-modal", "true");
  if (!modalFicha.classList.contains("abierto")) {
    modalFicha.setAttribute("aria-hidden", "true");
  }
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      cerrarModalFicha();
      cerrarModalEventoRecorrido();
    }
  });

  // 5b) Eventos del apartado "Eventos Guardados" y su modal #modalEvento (recorrido/index.html)
  const filasEventos = document.getElementById("filasEventosRecorrido");
  if (filasEventos) {
    filasEventos.addEventListener("click", function (event) {
      const btnQuitarEv = event.target.closest(".tarjeta-agenda__quitar-evento");
      if (btnQuitarEv) {
        event.stopPropagation();
        event.preventDefault();
        quitarEventoConAnimacionAgenda(
          btnQuitarEv.getAttribute("data-evento-id"),
          btnQuitarEv.closest(".tarjeta-agenda")
        );
        return;
      }

      const tarjetaEv = event.target.closest(".tarjeta-agenda[data-evento-id]");
      if (tarjetaEv) {
        abrirModalEventoRecorrido(tarjetaEv.getAttribute("data-evento-id"));
      }
    });

    filasEventos.addEventListener("keydown", function (event) {
      if (event.target.closest(".tarjeta-agenda__quitar-evento")) {
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        const tarjetaEv = event.target.closest(".tarjeta-agenda[data-evento-id]");
        if (tarjetaEv) {
          event.preventDefault();
          abrirModalEventoRecorrido(tarjetaEv.getAttribute("data-evento-id"));
        }
      }
    });
  }

  const modalEventoRec = document.getElementById("modalEvento");
  const btnModalEvRec = document.getElementById("btnModalEventoRecorrido");
  const btnCerrarEvRec = document.getElementById("btnCerrarModalEvento");

  if (btnModalEvRec) {
    btnModalEvRec.addEventListener("click", function () {
      if (eventoActualModalId === null) {
        return;
      }
      const quedoGuardado = alternarEventoDesdeModalRecorrido(eventoActualModalId);
      sincronizarBotonModalEventoRecorrido(eventoActualModalId, quedoGuardado);
    });
  }
  if (btnCerrarEvRec) {
    btnCerrarEvRec.addEventListener("click", cerrarModalEventoRecorrido);
  }
  if (modalEventoRec) {
    modalEventoRec.addEventListener("click", function (event) {
      if (event.target === modalEventoRec) {
        cerrarModalEventoRecorrido();
      }
    });
  }

  // 6) Envío de nuevos comentarios, respuestas (parent_id) y moderación dentro del modal
  const formComentario = document.getElementById("formComentarioModal");
  if (formComentario) {
    formComentario.addEventListener("submit", manejarEnvioComentario);
  }

  const listaComentariosModal = document.getElementById("listaComentariosModal");
  if (listaComentariosModal) {
    // Delegación nativa para botones "Responder", "Cancelar" y "Aprobar/Rechazar"
    listaComentariosModal.addEventListener("click", function (event) {
      const btnResponder = event.target.closest(".btn-responder-modal");
      if (btnResponder) {
        const $form = $(btnResponder).closest("div").parent().find(".form-respuesta-modal").first();
        $form.toggleClass("hidden");
        if (!$form.hasClass("hidden")) {
          $form.find("textarea").focus();
        }
        return;
      }

      const btnCancelar = event.target.closest(".btn-cancelar-respuesta");
      if (btnCancelar) {
        $(btnCancelar).closest(".form-respuesta-modal").addClass("hidden");
        return;
      }

      const btnModerar = event.target.closest(".btn-moderar-comentario");
      if (btnModerar) {
        moderarComentarioModal(btnModerar.dataset.id, btnModerar.dataset.estado);
      }
    });

    // Envío de respuesta inline (con parent_id)
    listaComentariosModal.addEventListener("submit", async function (event) {
      const formResp = event.target.closest(".form-respuesta-modal");
      if (!formResp || piezaActualModalId === null) {
        return;
      }
      event.preventDefault();
      const campo = formResp.querySelector('textarea[name="respuesta"]');
      const texto = campo ? campo.value.trim() : "";
      if (!texto) {
        mostrarAlertaSistema("Escribe una respuesta antes de enviarla.");
        return;
      }
      await publicarComentarioO_Respuesta({
        articleId: piezaActualModalId,
        parentId: formResp.dataset.parentId,
        texto: texto
      });
      await renderizarComentarios(piezaActualModalId);
      mostrarAlertaSistema("Tu respuesta ha sido publicada.");
    });
  }

  // 7) Botón para vaciar todo el recorrido guardado (artículos + eventos en recorrido/index.html)
  const btnVaciarRecorrido = document.getElementById("btnVaciarRecorrido");
  if (btnVaciarRecorrido) {
    btnVaciarRecorrido.addEventListener("click", function () {
      if (obtenerRecorridoGuardado().length === 0 && obtenerEventosGuardados().length === 0) {
        mostrarAlertaSistema("Tu Recorrido Cultural ya está vacío.");
        return;
      }
      guardarRecorridoEnStorage([]);
      guardarEventosEnStorage([]);
      piezasSupabaseCache = [];
      eventosSupabaseCache = [];
      claveUltimaConsulta = "";
      sincronizarBotonesCatalogo();
      renderizarRecorrido();
      mostrarAlertaSistema("Se ha vaciado tu Recorrido Cultural.");
    });
  }
});
