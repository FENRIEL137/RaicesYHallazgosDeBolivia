/* =====================================================================
   js/sesion-recorrido-s2.js — Módulo Sprint 2 (Gabriel)
   Persistencia de comentarios en localStorage, hilos de respuestas
   (parent_id), moderación por rol (administrador vs usuario), notas
   personales de «Mi Recorrido Cultural» e insignias visuales de rol.
   Proyecto: Raíces y Hallazgos de Bolivia (UPDS — Diseño Web II)

   Regla híbrida obligatoria:
     - JavaScript Nativo (ES6): eventos (addEventListener), localStorage,
       consultas/escritura en Supabase (fetch vía js/supabase-config.js)
       y filtrado/ordenación de comentarios (.filter(), .find(), .map()).
     - jQuery ($): manipulación expresiva del DOM (.html(), .text(),
       .append(), .addClass(), .removeClass()) y animaciones
       (.fadeIn(), .fadeOut(), .slideToggle()).
   ===================================================================== */

// Claves estandarizadas en localStorage para el módulo de Gabriel (Sprint 2)
const S2_CLAVE_COMENTARIOS_LOCALES = "comentarios_locales_raices";
const CLAVE_PREFIJO_NOTAS_RECORRIDO = "mi_recorrido_notas_";

/* =====================================================================
   UTILIDADES INTERNAS
   ===================================================================== */

/** s2EscaparHTML(texto): protege el DOM frente a caracteres especiales. */
function s2EscaparHTML(texto) {
  return String(texto === null || texto === undefined ? "" : texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** s2LeerSesion(): lee la sesión activa desde localStorage ("sesion_raices"). */
function s2LeerSesion() {
  try {
    const cruda = localStorage.getItem("sesion_raices");
    return cruda ? JSON.parse(cruda) : null;
  } catch (error) {
    return null;
  }
}

/** s2EsAdmin(sesion): devuelve true solo si la sesión tiene rol administrador. */
function s2EsAdmin(sesion) {
  return Boolean(sesion && sesion.rol === "administrador");
}

/** s2FechaHoyISO(): fecha actual en formato YYYY-MM-DD. */
function s2FechaHoyISO() {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");
  return anio + "-" + mes + "-" + dia;
}

/** s2MostrarAlerta(mensaje): notifica en #alertaSistema usando jQuery. */
function s2MostrarAlerta(mensaje) {
  if ($("#alertaSistema").length > 0) {
    $("#alertaSistema")
      .stop(true, true)
      .text(mensaje)
      .fadeIn(250)
      .delay(2400)
      .fadeOut(400);
  }
}

/* =====================================================================
   1. PERSISTENCIA LOCAL DE COMENTARIOS, HILOS Y MODERACIÓN POR ROL
   ===================================================================== */

/** s2LeerComentariosLocales(): lee el arreglo guardado en "comentarios_locales_raices". */
function s2LeerComentariosLocales() {
  try {
    const crudo = localStorage.getItem(S2_CLAVE_COMENTARIOS_LOCALES);
    const lista = crudo ? JSON.parse(crudo) : [];
    return Array.isArray(lista) ? lista : [];
  } catch (error) {
    return [];
  }
}

/** s2GuardarComentariosLocales(lista): persiste comentarios/estados en localStorage. */
function s2GuardarComentariosLocales(lista) {
  localStorage.setItem(S2_CLAVE_COMENTARIOS_LOCALES, JSON.stringify(lista));
}

/**
 * s2GuardarRespaldoComentario(comentario)
 * Inserta o actualiza un comentario en `comentarios_locales_raices` para que
 * nunca se pierda al recargar la página (aunque esté pendiente de moderación).
 */
function s2GuardarRespaldoComentario(comentario) {
  const lista = s2LeerComentariosLocales();
  const idx = lista.findIndex(function (item) {
    return String(item.id) === String(comentario.id);
  });

  if (idx !== -1) {
    lista[idx] = { ...lista[idx], ...comentario };
  } else {
    lista.push(comentario);
  }
  s2GuardarComentariosLocales(lista);
}

/**
 * s2ObtenerComentariosCombinados(articleId)
 * Combina los comentarios provenientes de Supabase con los respaldados en
 * localStorage (`comentarios_locales_raices`), aplicando cualquier estado de
 * moderación actualizado y filtrando según el rol de la sesión activa.
 */
async function s2ObtenerComentariosCombinados(articleId) {
  const idArt = Number(articleId);
  const sesion = s2LeerSesion();
  const esAdmin = s2EsAdmin(sesion);

  // 1) Consultamos Supabase (si hay conexión)
  let remotos = [];
  try {
    if (typeof obtenerComentariosSupabase === "function") {
      const filas = await obtenerComentariosSupabase(idArt);
      remotos = filas.map(function (c) {
        return {
          id: String(c.id),
          article_id: Number(c.article_id),
          user_id: Number(c.user_id),
          parent_id: c.parent_id !== null && c.parent_id !== undefined ? String(c.parent_id) : null,
          contenido: c.contenido,
          estado: c.estado || "aprobado",
          created_at: c.created_at || "",
          nombre_autor: c.users ? c.users.nombre : "Visitante del Museo",
          rol_autor: c.users ? c.users.rol : "usuario"
        };
      });
    }
  } catch (error) {
    console.warn("sesion-recorrido-s2.js: usando respaldo local de comentarios", error);
  }

  // 2) Combinamos con localStorage (comentarios nuevos, respuestas y moderaciones)
  const locales = s2LeerComentariosLocales().filter(function (c) {
    return Number(c.article_id) === idArt;
  });

  const mapaPorId = new Map();
  remotos.forEach(function (c) {
    mapaPorId.set(String(c.id), c);
  });

  locales.forEach(function (loc) {
    const clave = String(loc.id);
    if (mapaPorId.has(clave)) {
      // Si el administrador moderó este comentario localmente, prevalece el estado actualizado
      mapaPorId.set(clave, { ...mapaPorId.get(clave), estado: loc.estado });
    } else {
      mapaPorId.set(clave, {
        id: clave,
        article_id: Number(loc.article_id),
        user_id: Number(loc.user_id),
        parent_id: loc.parent_id ? String(loc.parent_id) : null,
        contenido: loc.contenido,
        estado: loc.estado || "aprobado",
        created_at: loc.created_at || s2FechaHoyISO(),
        nombre_autor: loc.nombre_autor || "Visitante del Museo",
        rol_autor: loc.rol_autor || "usuario"
      });
    }
  });

  let combinados = Array.from(mapaPorId.values());

  // 3) Filtrado por permisos de rol:
  //    - administrador: ve todos los estados (aprobado, pendiente, rechazado).
  //    - usuario / visitante: ve los aprobados + sus propios comentarios pendientes.
  if (!esAdmin) {
    combinados = combinados.filter(function (c) {
      if (c.estado === "aprobado") {
        return true;
      }
      return Boolean(sesion && Number(c.user_id) === Number(sesion.id) && c.estado === "pendiente");
    });
  }

  return combinados;
}

/**
 * s2PublicarComentarioORespuesta({ articleId, parentId, contenido })
 * Publica un comentario raíz o una respuesta (parent_id) en Supabase y guarda
 * respaldo inmediato en localStorage (`comentarios_locales_raices`).
 */
async function s2PublicarComentarioORespuesta(opciones) {
  const sesion = s2LeerSesion();
  if (!sesion) {
    s2MostrarAlerta("Debes iniciar sesión para comentar o responder.");
    return null;
  }

  const texto = String(opciones.contenido || "").trim();
  if (!texto) {
    s2MostrarAlerta("Escribe un mensaje antes de enviarlo.");
    return null;
  }

  const articleId = Number(opciones.articleId);
  const parentIdNumerico =
    opciones.parentId && /^\d+$/.test(String(opciones.parentId))
      ? Number(opciones.parentId)
      : null;

  let idFinal = "local-" + Date.now();
  let fechaFinal = s2FechaHoyISO();

  try {
    if (typeof crearComentarioSupabase === "function") {
      const respuesta = await crearComentarioSupabase({
        article_id: articleId,
        user_id: sesion.id,
        parent_id: parentIdNumerico,
        contenido: texto,
        estado: "aprobado"
      });
      const fila = Array.isArray(respuesta) && respuesta.length > 0 ? respuesta[0] : null;
      if (fila && fila.id) {
        idFinal = String(fila.id);
        if (fila.created_at) {
          fechaFinal = fila.created_at;
        }
      }
    }
  } catch (error) {
    console.warn("sesion-recorrido-s2.js: comentario guardado en respaldo local por error de red", error);
  }

  // Respaldo obligatorio en localStorage para no perder ningún comentario al recargar
  const registroLocal = {
    id: idFinal,
    article_id: articleId,
    user_id: Number(sesion.id),
    parent_id: opciones.parentId ? String(opciones.parentId) : null,
    contenido: texto,
    estado: "aprobado",
    created_at: fechaFinal,
    nombre_autor: sesion.nombre,
    rol_autor: sesion.rol
  };
  s2GuardarRespaldoComentario(registroLocal);
  return registroLocal;
}

/**
 * s2ModerarComentario(comentarioObj, nuevoEstado)
 * Exclusivo para rol administrador: cambia el estado a "aprobado" o "rechazado"
 * intentando PATCH en Supabase y guardando siempre el cambio en localStorage.
 */
async function s2ModerarComentario(comentarioObj, nuevoEstado) {
  const sesion = s2LeerSesion();
  if (!s2EsAdmin(sesion)) {
    return;
  }

  // Intentamos actualizar en Supabase si el id es numérico
  if (/^\d+$/.test(String(comentarioObj.id)) && typeof SUPABASE_URL !== "undefined") {
    try {
      await fetch(
        SUPABASE_URL + "/rest/v1/comments?id=eq." + encodeURIComponent(comentarioObj.id),
        {
          method: "PATCH",
          headers: construirHeadersSupabase(true),
          body: JSON.stringify({ estado: nuevoEstado })
        }
      );
    } catch (error) {
      console.warn("sesion-recorrido-s2.js: moderación persistida solo localmente", error);
    }
  }

  // Guardamos el estado actualizado en localStorage
  s2GuardarRespaldoComentario({ ...comentarioObj, estado: nuevoEstado });
  s2MostrarAlerta("Comentario marcado como «" + nuevoEstado + "».");
}

/**
 * s2ConstruirTarjetaComentarioHTML(comentario, respuestas, opciones)
 * Genera el HTML editorial de un comentario raíz con sus respuestas indentadas,
 * botón "Responder" (si hay sesión) y controles de moderación (solo admin).
 */
function s2ConstruirTarjetaComentarioHTML(comentario, respuestas, opciones) {
  const sesion = s2LeerSesion();
  const esAdmin = s2EsAdmin(sesion);
  const temaOscuro = Boolean(opciones && opciones.temaOscuro);

  const claseTarjeta = temaOscuro ? "comentario-item s2-comentario-oscuro" : "s2-comentario-claro";
  const claseEstado = "s2-estado s2-estado--" + s2EscaparHTML(comentario.estado);

  // Insignia de estado (visible para admin o si el comentario está pendiente)
  const htmlEstado =
    esAdmin || comentario.estado !== "aprobado"
      ? '<span class="' + claseEstado + '">' + s2EscaparHTML(comentario.estado) + "</span>"
      : "";

  // Controles de moderación (exclusivos de administrador)
  const htmlModeracion = esAdmin
    ? '<div class="s2-acciones-mod">' +
        '<button type="button" class="s2-btn-mod s2-btn-mod--aprobar" data-mod-id="' + s2EscaparHTML(comentario.id) + '" data-mod-estado="aprobado" data-mod-art="' + comentario.article_id + '"><i class="bi bi-check2"></i> Aprobar</button>' +
        '<button type="button" class="s2-btn-mod s2-btn-mod--rechazar" data-mod-id="' + s2EscaparHTML(comentario.id) + '" data-mod-estado="rechazado" data-mod-art="' + comentario.article_id + '"><i class="bi bi-x"></i> Rechazar</button>' +
      "</div>"
    : "";

  // Botón y formulario inline para responder (para cualquier usuario con sesión)
  const htmlResponder = sesion
    ? '<button type="button" class="s2-btn-responder" data-responder-id="' + s2EscaparHTML(comentario.id) + '">' +
        '<i class="bi bi-reply"></i> Responder' +
      "</button>" +
      '<form class="s2-form-respuesta" data-parent-id="' + s2EscaparHTML(comentario.id) + '" data-article-id="' + comentario.article_id + '" style="display:none;">' +
        '<textarea name="respuesta" rows="2" required maxlength="400" placeholder="Escribe tu respuesta..." class="control-explora text-xs"></textarea>' +
        '<div class="flex items-center gap-2 mt-2">' +
          '<button type="submit" class="btn-dorado !py-1.5 !px-3 text-[11px]">Enviar respuesta</button>' +
          '<button type="button" class="s2-btn-cancelar-resp text-xs opacity-70 hover:opacity-100">Cancelar</button>' +
        "</div>" +
      "</form>"
    : "";

  // Respuestas indentadas del hilo
  let htmlRespuestas = "";
  if (respuestas.length > 0) {
    htmlRespuestas = '<div class="s2-hilo-respuestas">';
    respuestas.forEach(function (resp) {
      const estadoResp =
        esAdmin || resp.estado !== "aprobado"
          ? ' <span class="s2-estado s2-estado--' + s2EscaparHTML(resp.estado) + '">' + s2EscaparHTML(resp.estado) + "</span>"
          : "";
      const modResp = esAdmin
        ? '<div class="s2-acciones-mod mt-1">' +
            '<button type="button" class="s2-btn-mod s2-btn-mod--aprobar" data-mod-id="' + s2EscaparHTML(resp.id) + '" data-mod-estado="aprobado" data-mod-art="' + resp.article_id + '"><i class="bi bi-check2"></i> Aprobar</button>' +
            '<button type="button" class="s2-btn-mod s2-btn-mod--rechazar" data-mod-id="' + s2EscaparHTML(resp.id) + '" data-mod-estado="rechazado" data-mod-art="' + resp.article_id + '"><i class="bi bi-x"></i> Rechazar</button>' +
          "</div>"
        : "";

      htmlRespuestas +=
        '<div class="s2-respuesta-item">' +
          '<div class="flex items-center justify-between gap-2 mb-1">' +
            '<strong class="text-xs font-semibold">' + s2EscaparHTML(resp.nombre_autor) + estadoResp + "</strong>" +
            '<span class="text-[11px] opacity-70">' + s2EscaparHTML(resp.created_at) + "</span>" +
          "</div>" +
          '<p class="text-xs leading-relaxed">' + s2EscaparHTML(resp.contenido) + "</p>" +
          modResp +
        "</div>";
    });
    htmlRespuestas += "</div>";
  }

  return (
    '<article class="' + claseTarjeta + '" data-comentario-id="' + s2EscaparHTML(comentario.id) + '">' +
      '<div class="flex items-center justify-between gap-2 mb-1 flex-wrap">' +
        '<div class="flex items-center gap-2 flex-wrap">' +
          '<strong class="font-semibold">' + s2EscaparHTML(comentario.nombre_autor) + "</strong>" +
          htmlEstado +
        "</div>" +
        '<span class="text-xs opacity-70">' + s2EscaparHTML(comentario.created_at) + "</span>" +
      "</div>" +
      '<p class="leading-relaxed">' + s2EscaparHTML(comentario.contenido) + "</p>" +
      '<div class="s2-comentario-pie">' +
        htmlResponder +
        htmlModeracion +
      "</div>" +
      htmlRespuestas +
    "</article>"
  );
}

/**
 * s2RenderizarComentariosEnContenedor(articleId, selectorContenedor, opciones)
 * Agrupa comentarios raíz y respuestas por parent_id y los pinta con jQuery.
 */
async function s2RenderizarComentariosEnContenedor(articleId, selectorContenedor, opciones) {
  const $contenedor = $(selectorContenedor);
  if ($contenedor.length === 0) {
    return;
  }

  $contenedor.html('<p class="italic opacity-70 text-xs">Cargando comentarios...</p>');
  const todos = await s2ObtenerComentariosCombinados(articleId);

  // Guardamos referencia temporal en el DOM para que los botones de moderación encuentren el objeto
  $contenedor.data("s2Comentarios", todos);

  if (opciones && opciones.selectorContador) {
    $(opciones.selectorContador).text(todos.length);
  }

  if (todos.length === 0) {
    $contenedor.html(
      '<p class="italic opacity-75">Aún no hay comentarios para esta pieza.</p>'
    );
    return;
  }

  // Separamos comentarios raíz y respuestas (parent_id)
  const raices = todos.filter(function (c) { return !c.parent_id; });
  const respuestasPorPadre = {};
  todos.forEach(function (c) {
    if (c.parent_id) {
      if (!respuestasPorPadre[c.parent_id]) {
        respuestasPorPadre[c.parent_id] = [];
      }
      respuestasPorPadre[c.parent_id].push(c);
    }
  });

  // Si algún comentario tiene parent_id que no está en raices, lo mostramos también como raíz
  todos.forEach(function (c) {
    if (c.parent_id && !raices.some(function (r) { return String(r.id) === String(c.parent_id); })) {
      raices.push(c);
    }
  });

  let html = "";
  raices.forEach(function (raiz) {
    const hijos = respuestasPorPadre[String(raiz.id)] || [];
    html += s2ConstruirTarjetaComentarioHTML(raiz, hijos, opciones);
  });

  $contenedor.html(html);
}

/* =====================================================================
   2. NOTAS PERSONALES Y PRIORIDAD EN «MI RECORRIDO CULTURAL»
   ===================================================================== */

/** s2ClaveNotasUsuario(): clave en localStorage `mi_recorrido_notas_<user_id>`. */
function s2ClaveNotasUsuario() {
  const sesion = s2LeerSesion();
  return sesion && sesion.id ? CLAVE_PREFIJO_NOTAS_RECORRIDO + sesion.id : null;
}

/** s2LeerNotasRecorrido(): devuelve el diccionario de notas por id de pieza. */
function s2LeerNotasRecorrido() {
  const clave = s2ClaveNotasUsuario();
  if (!clave) {
    return {};
  }
  try {
    const crudo = localStorage.getItem(clave);
    const obj = crudo ? JSON.parse(crudo) : {};
    return obj && typeof obj === "object" ? obj : {};
  } catch (error) {
    return {};
  }
}

/** s2GuardarNotaPieza(idPieza, datosNota): guarda nota, estado y prioridad. */
function s2GuardarNotaPieza(idPieza, datosNota) {
  const clave = s2ClaveNotasUsuario();
  if (!clave) {
    return;
  }
  const todas = s2LeerNotasRecorrido();
  todas[String(idPieza)] = {
    estado_visita: datosNota.estado_visita || "Por visitar",
    prioridad: Number(datosNota.prioridad) || 1,
    nota: String(datosNota.nota || "").trim(),
    actualizado_en: s2FechaHoyISO()
  };
  localStorage.setItem(clave, JSON.stringify(todas));
}

/**
 * s2ActualizarBloqueNotaModal(idPieza)
 * Inyecta y actualiza el bloque editorial de nota personal/prioridad dentro de
 * #modalFicha cuando el usuario tiene sesión y la pieza está en su recorrido.
 */
function s2ActualizarBloqueNotaModal(idPieza) {
  const modal = document.getElementById("modalFicha");
  if (!modal) {
    return;
  }

  const sesion = s2LeerSesion();
  const guardada =
    typeof estaEnRecorrido === "function" ? estaEnRecorrido(idPieza) : false;

  // Eliminamos cualquier bloque previo para regenerarlo limpio
  $("#bloqueNotaRecorrido").remove();

  if (!sesion || !guardada) {
    return;
  }

  const notas = s2LeerNotasRecorrido();
  const actual = notas[String(idPieza)] || {
    estado_visita: "Por visitar",
    prioridad: 2,
    nota: ""
  };

  const bloqueHTML =
    '<section id="bloqueNotaRecorrido" class="s2-nota-recorrido" aria-label="Nota personal de Mi Recorrido">' +
      '<div class="flex items-center justify-between gap-2 mb-2">' +
        '<h4 class="s2-nota-recorrido__titulo"><i class="bi bi-journal-bookmark"></i> Nota de Mi Recorrido</h4>' +
        '<span class="s2-nota-recorrido__estado">' + s2EscaparHTML(actual.estado_visita) + "</span>" +
      "</div>" +
      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">' +
        '<div>' +
          '<label for="s2EstadoVisita" class="text-[11px] uppercase tracking-wider text-[#5C5852]">Estado</label>' +
          '<select id="s2EstadoVisita" class="control-explora !py-1.5 text-xs">' +
            '<option value="Por visitar"' + (actual.estado_visita === "Por visitar" ? " selected" : "") + ">Por visitar</option>" +
            '<option value="Imprescindible"' + (actual.estado_visita === "Imprescindible" ? " selected" : "") + ">Imprescindible</option>" +
            '<option value="Visitada"' + (actual.estado_visita === "Visitada" ? " selected" : "") + ">Visitada</option>" +
          "</select>" +
        "</div>" +
        '<div>' +
          '<label for="s2PrioridadVisita" class="text-[11px] uppercase tracking-wider text-[#5C5852]">Cantidad / Prioridad (1-3)</label>' +
          '<input id="s2PrioridadVisita" type="number" min="1" max="3" value="' + Number(actual.prioridad || 2) + '" class="control-explora !py-1.5 text-xs">' +
        "</div>" +
      "</div>" +
      '<textarea id="s2TextoNota" rows="2" maxlength="240" placeholder="Apunte personal sobre esta pieza..." class="control-explora text-xs mb-2">' +
        s2EscaparHTML(actual.nota) +
      "</textarea>" +
      '<button id="btnGuardarNotaRecorrido" type="button" data-pieza-id="' + Number(idPieza) + '" class="btn-contorno !text-[#9E7B36] !border-[#9E7B36] hover:!text-[#0F0F0F] !py-1 !px-3 text-xs">' +
        '<i class="bi bi-check2-circle"></i> Guardar nota' +
      "</button>" +
    "</section>";

  // Insertamos el bloque justo antes del subtítulo de comentarios del modal
  const $etiquetas = $("#modalEtiquetas");
  if ($etiquetas.length > 0) {
    $etiquetas.after(bloqueHTML);
  }
}

/* =====================================================================
   3. INDICADOR VISUAL DE ROL (ADMINISTRADOR en dorado / USUARIO en marfil)
   ===================================================================== */

/**
 * s2AplicarInsigniaRol()
 * - En el navbar (#zonaSesionUsuario): diferencia visualmente el rol
 *   ADMINISTRADOR (dorado #C5A059) y USUARIO (marfil #FAF8F5).
 * - En login/index.html: si hay sesión activa, muestra una tarjeta discreta
 *   indicando el usuario conectado y su insignia de rol.
 */
function s2AplicarInsigniaRol() {
  const sesion = s2LeerSesion();
  const esAdmin = s2EsAdmin(sesion);

  // 1) Navbar compartido (#zonaSesionUsuario)
  const $zonaSesion = $("#zonaSesionUsuario");
  if ($zonaSesion.length > 0 && sesion) {
    const $badge = $zonaSesion.find("span").filter(function () {
      const txt = $(this).text().trim().toLowerCase();
      return txt === "administrador" || txt === "usuario";
    });

    if ($badge.length > 0) {
      $badge
        .removeClass("bg-[#C5A059] text-[#0F0F0F] badge-rol-admin badge-rol-usuario")
        .addClass(esAdmin ? "badge-rol-admin" : "badge-rol-usuario")
        .text(esAdmin ? "ADMINISTRADOR" : "USUARIO");
    }
  }

  // 2) Página login/index.html: tarjeta discreta cuando ya existe sesión activa
  const panelLogin = document.querySelector(".login-panel__interior");
  if (panelLogin) {
    $("#bannerSesionActivaLogin").remove();
    if (sesion) {
      const claseBadge = esAdmin ? "badge-rol-admin" : "badge-rol-usuario";
      const textoRol = esAdmin ? "ADMINISTRADOR" : "USUARIO";
      const bannerHTML =
        '<div id="bannerSesionActivaLogin" class="s2-banner-sesion-login">' +
          '<div class="flex items-center justify-between gap-2 flex-wrap">' +
            '<span class="text-xs text-[#1A1A1A]">Sesión activa: <strong>' + s2EscaparHTML(sesion.nombre) + "</strong></span>" +
            '<span class="' + claseBadge + '">' + textoRol + "</span>" +
          "</div>" +
        "</div>";
      $(".login-encabezado").after(bannerHTML);
    }
  }
}

/* =====================================================================
   4. INTEGRACIÓN CON EL MODAL (#modalFicha) Y ARTÍCULO (articulo/index.html)
   ===================================================================== */

/**
 * integrarConModalYArticulo()
 * Extiende limpiamente renderizarComentarios/abrirModalFicha de recorrido.js
 * y los comentarios de articulo/index.html para sumar hilos, respaldo local,
 * moderación por rol y notas personales.
 */
function integrarConModalYArticulo() {
  // --- A) Extensión de recorrido/recorrido.js (#modalFicha) ---
  if (typeof window.renderizarComentarios === "function") {
    window.renderizarComentarios = async function (idPieza) {
      await s2RenderizarComentariosEnContenedor(idPieza, "#listaComentariosModal", {
        temaOscuro: false
      });
      s2ActualizarBloqueNotaModal(idPieza);
    };
  }

  // Interceptamos el envío del formulario de comentarios del modal para guardar también respaldo local
  const formModal = document.getElementById("formComentarioModal");
  if (formModal) {
    formModal.addEventListener(
      "submit",
      async function (event) {
        event.preventDefault();
        event.stopImmediatePropagation();

        const idPieza = typeof piezaActualModalId !== "undefined" ? piezaActualModalId : null;
        if (!idPieza) {
          return;
        }

        const campo = formModal.querySelector('textarea[name="comentario"]');
        const boton = formModal.querySelector('button[type="submit"]');
        if (boton) {
          boton.disabled = true;
        }

        const publicado = await s2PublicarComentarioORespuesta({
          articleId: idPieza,
          parentId: null,
          contenido: campo ? campo.value : ""
        });

        if (boton) {
          boton.disabled = false;
        }

        if (publicado) {
          if (campo) {
            campo.value = "";
          }
          await s2RenderizarComentariosEnContenedor(idPieza, "#listaComentariosModal", {
            temaOscuro: false
          });
          s2MostrarAlerta("Tu comentario fue publicado y respaldado.");
        }
      },
      true
    );
  }

  // --- B) Extensión de articulo/index.html (#listaComentarios) ---
  const listaArticulo = document.getElementById("listaComentarios");
  if (listaArticulo) {
    const idUrl = new URLSearchParams(window.location.search).get("id");
    if (idUrl && /^\d+$/.test(idUrl)) {
      const idArt = Number(idUrl);

      // Al abrir la pestaña de comentarios, renderizamos con hilos + moderación + respaldo local
      const btnToggle = document.getElementById("btnToggleComentarios");
      if (btnToggle) {
        btnToggle.addEventListener("click", function () {
          setTimeout(function () {
            s2RenderizarComentariosEnContenedor(idArt, "#listaComentarios", {
              temaOscuro: true,
              selectorContador: "#totalComentarios"
            });
          }, 50);
        });
      }

      // Interceptamos el envío en articulo/index.html para incluir respaldo local
      const formArt = document.getElementById("formComentarioArticulo");
      if (formArt) {
        formArt.addEventListener(
          "submit",
          async function (event) {
            event.preventDefault();
            event.stopImmediatePropagation();

            const campo = document.getElementById("textoComentarioArticulo");
            const boton = formArt.querySelector('button[type="submit"]');
            if (boton) {
              boton.disabled = true;
            }

            const publicado = await s2PublicarComentarioORespuesta({
              articleId: idArt,
              parentId: null,
              contenido: campo ? campo.value : ""
            });

            if (boton) {
              boton.disabled = false;
            }

            if (publicado) {
              if (campo) {
                campo.value = "";
              }
              await s2RenderizarComentariosEnContenedor(idArt, "#listaComentarios", {
                temaOscuro: true,
                selectorContador: "#totalComentarios"
              });
              s2MostrarAlerta("Tu comentario fue publicado y respaldado.");
            }
          },
          true
        );
      }
    }
  }
}

/* =====================================================================
   INICIALIZACIÓN GLOBAL (DOMContentLoaded)
   ===================================================================== */

document.addEventListener("DOMContentLoaded", function () {
  integrarConModalYArticulo();
  s2AplicarInsigniaRol();

  // Reaplicamos la insignia de rol cuando shared/layout.js termine de inyectar el navbar
  if (window.layoutListo) {
    s2AplicarInsigniaRol();
  } else {
    document.addEventListener("layout:listo", s2AplicarInsigniaRol);
  }

  // Delegación global de clics para respuestas, moderación y notas de recorrido
  document.addEventListener("click", async function (event) {
    // 1) Abrir/cerrar formulario de respuesta con .slideToggle()
    const btnResponder = event.target.closest(".s2-btn-responder");
    if (btnResponder) {
      const $tarjeta = $(btnResponder).closest("article");
      $tarjeta.find(".s2-form-respuesta").first().slideToggle(200);
      return;
    }

    // Cancelar respuesta
    const btnCancelar = event.target.closest(".s2-btn-cancelar-resp");
    if (btnCancelar) {
      $(btnCancelar).closest(".s2-form-respuesta").slideUp(180);
      return;
    }

    // 2) Botones de moderación (solo rol administrador)
    const btnMod = event.target.closest(".s2-btn-mod");
    if (btnMod) {
      const idCom = btnMod.getAttribute("data-mod-id");
      const nuevoEstado = btnMod.getAttribute("data-mod-estado");
      const idArt = Number(btnMod.getAttribute("data-mod-art"));
      const $contenedor = $(btnMod).closest("#listaComentariosModal, #listaComentarios");
      const lista = $contenedor.data("s2Comentarios") || [];
      const encontrado = lista.find(function (c) {
        return String(c.id) === String(idCom);
      });

      if (encontrado) {
        await s2ModerarComentario(encontrado, nuevoEstado);
        const esArticulo = $contenedor.attr("id") === "listaComentarios";
        await s2RenderizarComentariosEnContenedor(
          idArt,
          esArticulo ? "#listaComentarios" : "#listaComentariosModal",
          esArticulo ? { temaOscuro: true, selectorContador: "#totalComentarios" } : { temaOscuro: false }
        );
      }
      return;
    }

    // 3) Guardar nota personal / prioridad de la pieza en el modal
    const btnNota = event.target.closest("#btnGuardarNotaRecorrido");
    if (btnNota) {
      const idPieza = Number(btnNota.getAttribute("data-pieza-id"));
      const estado = document.getElementById("s2EstadoVisita").value;
      const prioridad = document.getElementById("s2PrioridadVisita").value;
      const nota = document.getElementById("s2TextoNota").value;

      s2GuardarNotaPieza(idPieza, {
        estado_visita: estado,
        prioridad: prioridad,
        nota: nota
      });
      $("#bloqueNotaRecorrido .s2-nota-recorrido__estado").text(estado);
      s2MostrarAlerta("Nota personal guardada en Mi Recorrido Cultural.");
      return;
    }

    // 4) Si el usuario guarda o quita la pieza desde #btnModalRecorrido, actualizamos el bloque de nota
    if (event.target.closest("#btnModalRecorrido")) {
      setTimeout(function () {
        if (typeof piezaActualModalId !== "undefined" && piezaActualModalId !== null) {
          s2ActualizarBloqueNotaModal(piezaActualModalId);
        }
      }, 60);
    }
  });

  // Delegación global de envío para los formularios de respuesta (.s2-form-respuesta)
  document.addEventListener("submit", async function (event) {
    const formResp = event.target.closest(".s2-form-respuesta");
    if (!formResp) {
      return;
    }
    event.preventDefault();

    const parentId = formResp.getAttribute("data-parent-id");
    const articleId = Number(formResp.getAttribute("data-article-id"));
    const campo = formResp.querySelector('textarea[name="respuesta"]');
    const boton = formResp.querySelector('button[type="submit"]');
    const $contenedor = $(formResp).closest("#listaComentariosModal, #listaComentarios");

    if (boton) {
      boton.disabled = true;
    }

    const creada = await s2PublicarComentarioORespuesta({
      articleId: articleId,
      parentId: parentId,
      contenido: campo ? campo.value : ""
    });

    if (boton) {
      boton.disabled = false;
    }

    if (creada) {
      const esArticulo = $contenedor.attr("id") === "listaComentarios";
      await s2RenderizarComentariosEnContenedor(
        articleId,
        esArticulo ? "#listaComentarios" : "#listaComentariosModal",
        esArticulo ? { temaOscuro: true, selectorContador: "#totalComentarios" } : { temaOscuro: false }
      );
      s2MostrarAlerta("Respuesta publicada en el hilo.");
    }
  });
});
