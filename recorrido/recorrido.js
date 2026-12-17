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

// Claves estandarizadas en localStorage para el recorrido y la sesión
const CLAVE_RECORRIDO = "mi_recorrido_bolivia";
const CLAVE_SESION = "sesion_raices";

// Almacena el ID y objeto de la pieza abierta actualmente en el modal de ficha técnica
let piezaActualModalId = null;
let piezaActualModalObj = null;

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
      if (piezaActualModalObj && piezaActualModalObj.id === id) {
    return piezaActualModalObj;
  }
  return null;
    }
    return JSON.parse(sesionCruda);
  } catch (error) {
    if (piezaActualModalObj && piezaActualModalObj.id === id) {
    return piezaActualModalObj;
  }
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

  // Renderizamos los comentarios aprobados de esta pieza
  renderizarComentarios(pieza.id);

  // Mostramos el modal manteniendo display:flex para centrarlo y animándolo con .fadeIn(250)
  $("#modalFicha")
    .addClass("abierto")
    .css("display", "flex")
    .hide()
    .fadeIn(250);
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

  $modal.fadeOut(200, function () {
    $(this).removeClass("abierto");
  });
  piezaActualModalId = null;
}

/* =====================================================================
   3. COMENTARIOS POR PIEZA (renderizarComentarios y envío con sesión)
   ===================================================================== */

/**
 * renderizarComentarios(idPieza)
 * Consulta los comentarios aprobados de la pieza directamente en Supabase
 * (obtenerComentariosSupabase) con estado de carga y try/catch.
 */
async function renderizarComentarios(idPieza) {
  const idNumerico = Number(idPieza);
  const $contenedorComentarios = $("#listaComentariosModal");

  // Estado de carga limpio mientras llegan los comentarios
  $contenedorComentarios.html(
    '<p class="text-[#5C5852] italic">Cargando comentarios...</p>'
  );

  let comentariosAprobados = [];

  try {
    if (typeof obtenerComentariosSupabase !== "function") {
      throw new Error("supabase-config.js no disponible");
    }
    const filas = await obtenerComentariosSupabase(idNumerico);
    comentariosAprobados = filas.map(function (c) {
      return {
        contenido: c.contenido,
        created_at: c.created_at,
        nombre_autor: c.users ? c.users.nombre : "Visitante del Museo"
      };
    });
  } catch (error) {
    console.error("recorrido.js: error al cargar comentarios desde Supabase", error);
    $contenedorComentarios.html(
      '<p class="text-red-700 text-xs">No se pudieron cargar los comentarios en este momento.</p>'
    );
    return;
  }

  $contenedorComentarios.empty();

  if (comentariosAprobados.length === 0) {
    $contenedorComentarios.html(
      '<p class="text-[#5C5852] italic">Aún no hay comentarios aprobados para esta pieza.</p>'
    );
    return;
  }

  comentariosAprobados.forEach(function (comentario) {
    const bloqueHTML =
      '<div class="border border-[#E5E0D8] bg-[#FAF8F5] p-3">' +
        '<div class="flex items-center justify-between gap-2 mb-1">' +
          '<strong class="text-[#1A1A1A] font-semibold">' + escaparHTML(comentario.nombre_autor) + "</strong>" +
          '<span class="text-xs text-[#5C5852]">' + escaparHTML(comentario.created_at) + "</span>" +
        "</div>" +
        '<p class="text-[#1A1A1A] leading-relaxed">' + escaparHTML(comentario.contenido) + "</p>" +
      "</div>";

    $contenedorComentarios.append(bloqueHTML);
  });
}

/**
 * manejarEnvioComentario(event)
 * Gestiona el envío del formulario #formComentarioModal.
 * Solo permite comentar si existe "sesion_raices" en localStorage.
 * Inserta el nuevo comentario en la tabla `comments` de Supabase con try/catch
 * y recarga la lista al instante.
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
    if (typeof crearComentarioSupabase !== "function") {
      throw new Error("supabase-config.js no disponible");
    }
    await crearComentarioSupabase({
      article_id: piezaActualModalId,
      user_id: sesion.id,
      contenido: textoComentario,
      estado: "aprobado"
    });
  } catch (error) {
    console.error("recorrido.js: error al publicar comentario en Supabase", error);
    mostrarAlertaSistema("No se pudo publicar tu comentario. Inténtalo de nuevo.");
    return;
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
    $("#contadorRecorrido").text(recorrido.length);
    renderizarFilasRecorrido(piezasSupabaseCache);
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

  // Sincronizamos contador, botones del catálogo y botón del modal
  $("#contadorRecorrido").text(recorridoActualizado.length);
  sincronizarBotonesCatalogo();
  if (piezaActualModalId === idNumerico) {
    sincronizarBotonModal(idNumerico, false);
  }

  mostrarAlertaSistema("Pieza retirada de tu Recorrido Cultural.");

  // Si estamos en recorrido/index.html y no se pidió omitir el render, actualizamos las filas
  if (!(opciones && opciones.omitirRenderAgenda)) {
    if (document.getElementById("filasRecorrido")) {
      renderizarFilasRecorrido(piezasSupabaseCache);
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
    claveUltimaConsulta = "";
    $("#contadorRecorrido").text(0);
    sincronizarBotonesCatalogo();
    if (piezaActualModalId !== null) {
      sincronizarBotonModal(piezaActualModalId, false);
    }

    if (hayFilasRecorrido) {
      $("#filasRecorrido").empty().addClass("hidden");
      $("#accionesRecorrido").addClass("hidden");
      $("#recorridoVacio").addClass("hidden");
      $("#recorridoSinSesion").removeClass("hidden").hide().fadeIn(300);
    }
    return;
  }

  // ----- CASO CON SESIÓN INICIADA -----
  const idsGuardados = obtenerRecorridoGuardado();

  // ----- index.html: actualizamos contador y botones del catálogo -----
  if (!hayFilasRecorrido) {
    if (Array.isArray(window.catalogoPiezasCache) && window.catalogoPiezasCache.length > 0) {
      const encontradas = idsGuardados.filter(function (id) {
        return window.catalogoPiezasCache.some(function (p) { return p.id === Number(id); });
      });
      $("#contadorRecorrido").text(encontradas.length);
    } else {
      $("#contadorRecorrido").text(idsGuardados.length);
    }
    sincronizarBotonesCatalogo();
    return;
  }

  // ----- recorrido/index.html -----
  $("#recorridoSinSesion").addClass("hidden");
  $("#filasRecorrido").removeClass("hidden");

  const token = ++tokenRenderRecorrido;
  $("#contadorRecorrido").text(idsGuardados.length); // valor provisional

  if (idsGuardados.length === 0) {
    renderizarFilasRecorrido([]);
    return;
  }

  mostrarEsqueletoRecorrido(idsGuardados.length);
  const piezas = await obtenerPiezasGuardadas(idsGuardados);

  // Si mientras esperábamos se pidió otro render (o se cerró sesión), ignoramos este resultado
  if (token !== tokenRenderRecorrido || !obtenerSesionActiva()) {
    return;
  }

  $("#contadorRecorrido").text(piezas.length);
  renderizarFilasRecorrido(piezas);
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
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      cerrarModalFicha();
    }
  });

  // 5) Envío de nuevos comentarios dentro del modal
  const formComentario = document.getElementById("formComentarioModal");
  if (formComentario) {
    formComentario.addEventListener("submit", manejarEnvioComentario);
  }

  // 6) Botón para vaciar todo el recorrido guardado (solo existe en recorrido/index.html)
  const btnVaciarRecorrido = document.getElementById("btnVaciarRecorrido");
  if (btnVaciarRecorrido) {
    btnVaciarRecorrido.addEventListener("click", function () {
      if (obtenerRecorridoGuardado().length === 0) {
        mostrarAlertaSistema("Tu Recorrido Cultural ya está vacío.");
        return;
      }
      guardarRecorridoEnStorage([]);
      piezasSupabaseCache = [];
      claveUltimaConsulta = "";
      sincronizarBotonesCatalogo();
      renderizarRecorrido();
      mostrarAlertaSistema("Se ha vaciado tu Recorrido Cultural.");
    });
  }
});
