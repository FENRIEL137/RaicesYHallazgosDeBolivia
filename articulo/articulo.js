/* =====================================================================
   articulo/articulo.js — Página de lectura completa de un artículo
   Proyecto: Raíces y Hallazgos de Bolivia (UPDS — Diseño Web II)

   Regla híbrida:
     - JavaScript nativo: leer el id de la URL (URLSearchParams), fetch a
       Supabase (js/supabase-config.js), eventos (addEventListener),
       localStorage y paginación de comentarios con .slice().
     - jQuery: pintar el DOM (.html(), .text(), .attr(), .addClass()...) y
       animaciones (.slideToggle(), .fadeIn(), .fadeOut(), .delay()).
   ===================================================================== */

// ---------- Estado de la página ----------
const ART_POR_PAGINA = 3;        // Comentarios que se muestran por tanda
let artArticulo = null;          // Artículo actual (objeto normalizado)
let artComentarios = [];         // Todos los comentarios aprobados del artículo
let artVisibles = ART_POR_PAGINA; // Cuántos comentarios se ven ahora mismo

/* =====================================================================
   UTILIDADES
   ===================================================================== */

/** artEscaparHTML(texto): evita inyección de HTML en textos de usuarios. */
function artEscaparHTML(texto) {
  return String(texto === null || texto === undefined ? "" : texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** artMostrarAlerta(mensaje): aviso flotante con fadeIn / delay / fadeOut. */
function artMostrarAlerta(mensaje) {
  $("#alertaSistema").stop(true, true).text(mensaje).fadeIn(250).delay(2400).fadeOut(400);
}

/** artLeerSesion(): devuelve el usuario guardado en "sesion_raices" o null. */
function artLeerSesion() {
  try {
    const cruda = localStorage.getItem("sesion_raices");
    return cruda ? JSON.parse(cruda) : null;
  } catch (error) {
    return null;
  }
}

/** artImagenPrincipal(articulo): URL de la imagen principal de un artículo con joins. */
function artImagenPrincipal(articulo) {
  const imagenes = Array.isArray(articulo.article_images) ? articulo.article_images : [];
  const principal =
    imagenes.find(function (img) { return img.es_principal === true; }) || imagenes[0];
  return principal ? principal.url : IMAGEN_RESPALDO_MUSEO;
}

/**
 * Fallback de imágenes: el evento "error" no burbujea, por eso se escucha en
 * fase de captura sobre todo el documento. Si una <img data-fallback> falla,
 * se reemplaza por la imagen curatorial de respaldo (sin bucles).
 */
document.addEventListener(
  "error",
  function (event) {
    const img = event.target;
    if (img && img.tagName === "IMG" && img.hasAttribute("data-fallback") && img.src !== IMAGEN_RESPALDO_MUSEO) {
      img.src = IMAGEN_RESPALDO_MUSEO;
    }
  },
  true
);

/** artMostrarEstado(html): muestra un mensaje (cargando / error) en lugar del artículo. */
function artMostrarEstado(iconoClase, mensaje, htmlExtra) {
  $("#articuloContenedor").addClass("hidden");
  $("#articuloEstado")
    .removeClass("hidden")
    .html('<i class="bi ' + iconoClase + '"></i><p>' + mensaje + "</p>" + (htmlExtra || ""));
}

/* =====================================================================
   1. CARGA Y PINTADO DEL ARTÍCULO (bloques 1 a 4)
   ===================================================================== */

/**
 * pintarArticulo(articulo)
 * Rellena imagen, etiqueta curatorial, título, resumen, contenido y etiquetas.
 */
function pintarArticulo(articulo) {
  document.title = articulo.titulo + " — Raíces y Hallazgos de Bolivia";

  // Bloque 1: imagen principal (object-fit: cover por CSS; fallback por captura de error)
  $("#articuloImagen").attr("src", articulo.imagen_url).attr("alt", articulo.imagen_alt || articulo.titulo);

  // Bloque 2: ubicacion_sala + categoría + departamento
  $("#articuloSala").text(articulo.ubicacion_sala);
  $("#articuloCategoria").text(articulo.categoria_nombre);
  $("#articuloDepartamento").text(articulo.departamento);

  // Bloque 3: título editorial y resumen
  $("#articuloTitulo").text(articulo.titulo);
  $("#articuloResumen").text(articulo.resumen);
  $("#articuloAutor").text(articulo.autor_nombre);
  $("#articuloEpoca").text(articulo.epoca);

  // Bloque 4: contenido dividido en párrafos (por saltos de línea; si no hay, uno solo)
  const parrafos = String(articulo.contenido || "")
    .split(/\n+/)
    .map(function (p) { return p.trim(); })
    .filter(Boolean);
  let htmlContenido = "";
  parrafos.forEach(function (p) {
    htmlContenido += "<p>" + artEscaparHTML(p) + "</p>";
  });
  $("#articuloContenido").html(htmlContenido);

  // Etiquetas temáticas
  let htmlEtiquetas = "";
  articulo.etiquetas.forEach(function (tag) {
    htmlEtiquetas += '<span class="chip chip--oscuro">' + artEscaparHTML(tag.nombre) + "</span>";
  });
  $("#articuloEtiquetas").html(htmlEtiquetas || '<span class="text-sm opacity-60">Sin etiquetas</span>');

  // Mostramos el contenedor y ocultamos el aviso de carga
  $("#articuloEstado").addClass("hidden");
  $("#articuloContenedor").removeClass("hidden").hide().fadeIn(350);
}

/* =====================================================================
   2. CARRUSEL DE RECOMENDADOS (bloque 5)
   ===================================================================== */

/**
 * cargarRecomendados(articulo)
 * Consulta a Supabase los artículos con la misma categoría O el mismo autor
 * (excluyendo el actual) y dibuja las tarjetas del carrusel.
 */
async function cargarRecomendados(articulo) {
  const $pista = $("#carruselRecomendados");
  try {
    const recomendados = await obtenerRecomendadosSupabase(articulo);

    if (recomendados.length === 0) {
      $pista.empty();
      $("#recomendadosVacio").removeClass("hidden");
      $("#btnCarruselPrev, #btnCarruselNext").addClass("hidden");
      return;
    }

    let html = "";
    recomendados.forEach(function (item) {
      const categoria = item.categories ? item.categories.nombre : "";
      html +=
        // Cada tarjeta es un enlace: clic => articulo/index.html?id=<nuevo_id>
        '<a href="index.html?id=' + encodeURIComponent(item.id) + '" class="carrusel-tarjeta">' +
          '<div class="carrusel-tarjeta__img">' +
            '<img src="' + artEscaparHTML(artImagenPrincipal(item)) + '" alt="' + artEscaparHTML(item.titulo) + '" loading="lazy" data-fallback="1" onerror="this.onerror=null;this.src=IMAGEN_RESPALDO_MUSEO;">' +
          "</div>" +
          '<div class="carrusel-tarjeta__cuerpo">' +
            '<p class="carrusel-tarjeta__categoria">' + artEscaparHTML(categoria) + " &middot; " + artEscaparHTML(item.departamento) + "</p>" +
            '<h3 class="carrusel-tarjeta__titulo">' + artEscaparHTML(item.titulo) + "</h3>" +
          "</div>" +
        "</a>";
    });
    $pista.html(html);
  } catch (error) {
    console.error("articulo.js: error en recomendados", error);
    $pista.empty();
    $("#recomendadosVacio").text("No se pudieron cargar los recomendados.").removeClass("hidden");
    $("#btnCarruselPrev, #btnCarruselNext").addClass("hidden");
  }
}

/**
 * inicializarCarrusel()
 * Las flechas desplazan la pista horizontal casi un "ancho visible".
 */
function inicializarCarrusel() {
  const pista = document.getElementById("carruselRecomendados");

  function desplazar(direccion) {
    pista.scrollBy({ left: direccion * pista.clientWidth * 0.8, behavior: "smooth" });
  }

  document.getElementById("btnCarruselPrev").addEventListener("click", function () { desplazar(-1); });
  document.getElementById("btnCarruselNext").addEventListener("click", function () { desplazar(1); });
}

/* =====================================================================
   3. COMENTARIOS DESPLEGABLES (bloque 6)
   ===================================================================== */

/** formatearFecha(iso): "2026-11-03" -> "03/11/2026". */
function artFormatearFecha(iso) {
  const partes = String(iso || "").split("-");
  return partes.length === 3 ? partes[2] + "/" + partes[1] + "/" + partes[0] : String(iso || "");
}

// Claves compartidas en localStorage para respaldo de comentarios y moderación
const ART_CLAVE_COMENTARIOS_LOCALES = "comentarios_locales_raices";
const ART_CLAVE_MODERACION_LOCAL = "moderacion_comentarios_raices";

/** Helpers locales para respaldo de comentarios y estados de moderación. */
function artLeerComentariosLocales() {
  try {
    const lista = JSON.parse(localStorage.getItem(ART_CLAVE_COMENTARIOS_LOCALES) || "[]");
    return Array.isArray(lista) ? lista : [];
  } catch (error) {
    return [];
  }
}

function artGuardarComentarioLocal(comentario) {
  const lista = artLeerComentariosLocales();
  lista.push(comentario);
  localStorage.setItem(ART_CLAVE_COMENTARIOS_LOCALES, JSON.stringify(lista));
}

function artLeerMapaModeracion() {
  try {
    const mapa = JSON.parse(localStorage.getItem(ART_CLAVE_MODERACION_LOCAL) || "{}");
    return mapa && typeof mapa === "object" ? mapa : {};
  } catch (error) {
    return {};
  }
}

function artFechaHoyISO() {
  const h = new Date();
  return h.getFullYear() + "-" + String(h.getMonth() + 1).padStart(2, "0") + "-" + String(h.getDate()).padStart(2, "0");
}

/** artModerarComentario(id, estado): permite al administrador aprobar o rechazar comentarios. */
async function artModerarComentario(idComentario, nuevoEstado) {
  const sesion = artLeerSesion();
  if (!sesion || sesion.rol !== "administrador") {
    artMostrarAlerta("Solo un administrador puede moderar comentarios.");
    return;
  }

  const mapa = artLeerMapaModeracion();
  mapa[String(idComentario)] = nuevoEstado;
  localStorage.setItem(ART_CLAVE_MODERACION_LOCAL, JSON.stringify(mapa));

  const locales = artLeerComentariosLocales();
  let cambio = false;
  locales.forEach(function (c) {
    if (String(c.id) === String(idComentario)) {
      c.estado = nuevoEstado;
      cambio = true;
    }
  });
  if (cambio) {
    localStorage.setItem(ART_CLAVE_COMENTARIOS_LOCALES, JSON.stringify(locales));
  }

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
      /* si RLS bloquea PATCH, se conserva el estado en localStorage */
    }
  }

  await cargarComentarios();
  artMostrarAlerta(nuevoEstado === "aprobado" ? "Comentario aprobado." : "Comentario rechazado.");
}

/** artConstruirHTMLComentario(): pinta un comentario o respuesta indentada con rol/moderación. */
function artConstruirHTMLComentario(c, esAdmin, haySesion, esRespuesta) {
  const nombre = c.users ? c.users.nombre : (c.nombre_autor || "Visitante del Museo");
  const rol = c.users ? c.users.rol : (c.rol_autor || "");
  const estado = c.estado || "aprobado";

  const claseEstado =
    estado === "aprobado"
      ? "s2-estado-badge s2-estado-badge--aprobado"
      : estado === "rechazado"
        ? "s2-estado-badge s2-estado-badge--rechazado"
        : "s2-estado-badge s2-estado-badge--pendiente";

  const htmlEstado = esAdmin
    ? ' <span class="' + claseEstado + '">' + artEscaparHTML(estado) + "</span>"
    : "";

  const htmlModerar = esAdmin
    ? '<button type="button" class="art-btn-moderar s2-btn-mod s2-btn-mod--aprobar" data-id="' + c.id + '" data-estado="aprobado">Aprobar</button>' +
      '<button type="button" class="art-btn-moderar s2-btn-mod s2-btn-mod--rechazar" data-id="' + c.id + '" data-estado="rechazado">Rechazar</button>'
    : "";

  const htmlResponder = haySesion && !esRespuesta
    ? '<button type="button" class="art-btn-responder text-xs text-[#C5A059] hover:underline" data-parent-id="' + c.id + '">' +
        '<i class="bi bi-reply" aria-hidden="true"></i> Responder' +
      "</button>"
    : "";

  const htmlFormRespuesta = haySesion && !esRespuesta
    ? '<form class="art-form-respuesta hidden mt-3 flex flex-col gap-2" data-parent-id="' + c.id + '">' +
        '<textarea name="respuesta" rows="2" required placeholder="Escribe tu respuesta..." class="control-explora text-sm text-[#1A1A1A]"></textarea>' +
        '<div class="flex items-center gap-3">' +
          '<button type="submit" class="btn-dorado !py-1.5 !px-3 !text-xs">Publicar respuesta</button>' +
          '<button type="button" class="art-btn-cancelar-resp text-xs text-[#E5D3A8] hover:underline">Cancelar</button>' +
        "</div>" +
      "</form>"
    : "";

  const claseBase = esRespuesta
    ? "comentario-item s2-comentario-oscuro border-l-2 border-[#C5A059] pl-4"
    : "comentario-item s2-comentario-oscuro";

  return (
    '<article class="' + claseBase + '">' +
      '<div class="flex items-center justify-between gap-3 flex-wrap mb-2">' +
        '<strong class="comentario-item__autor">' + artEscaparHTML(nombre) +
          (rol === "administrador" ? ' <span class="comentario-item__rol">curador</span>' : "") +
          htmlEstado +
        "</strong>" +
        '<time class="text-xs opacity-70">' + artEscaparHTML(artFormatearFecha(c.created_at)) + "</time>" +
      "</div>" +
      '<p class="leading-relaxed">' + artEscaparHTML(c.contenido) + "</p>" +
      ((htmlResponder || htmlModerar)
        ? '<div class="mt-3 flex items-center gap-3 flex-wrap">' + htmlResponder + htmlModerar + "</div>"
        : "") +
      htmlFormRespuesta +
    "</article>"
  );
}

/**
 * renderizarComentariosArticulo()
 * Pinta los comentarios padre (paginados de 3 en 3) junto a sus respuestas
 * indentadas (parent_id) y controles de moderación si el usuario es administrador.
 */
function renderizarComentariosArticulo() {
  const sesion = artLeerSesion();
  const esAdmin = Boolean(sesion && sesion.rol === "administrador");
  const haySesion = Boolean(sesion);

  const padres = artComentarios.filter(function (c) { return !c.parent_id; });
  const respuestasPorPadre = {};
  artComentarios.forEach(function (c) {
    if (c.parent_id) {
      const clave = String(c.parent_id);
      if (!respuestasPorPadre[clave]) {
        respuestasPorPadre[clave] = [];
      }
      respuestasPorPadre[clave].push(c);
    }
  });

  const totalPadres = padres.length;
  $("#totalComentarios").text(artComentarios.length);

  const $lista = $("#listaComentarios");

  if (totalPadres === 0) {
    $lista.html('<p class="italic text-[#E5D3A8]">Aún no hay comentarios aprobados. ¡Sé el primero en comentar!</p>');
    $("#btnMostrarMasComentarios, #btnMostrarMenosComentarios").addClass("hidden");
    return;
  }

  // Paginación nativa: .slice(0, visibles) sobre hilos padre
  const visibles = padres.slice(0, artVisibles);
  let html = "";
  visibles.forEach(function (padre) {
    html += '<div class="space-y-2">' + artConstruirHTMLComentario(padre, esAdmin, haySesion, false);
    const respuestas = respuestasPorPadre[String(padre.id)] || [];
    if (respuestas.length > 0) {
      html += '<div class="ml-6 space-y-2">';
      respuestas.forEach(function (resp) {
        html += artConstruirHTMLComentario(resp, esAdmin, haySesion, true);
      });
      html += "</div>";
    }
    html += "</div>";
  });
  $lista.html(html);

  // "Mostrar más": solo si aún quedan hilos por ver
  $("#btnMostrarMasComentarios").toggleClass("hidden", artVisibles >= totalPadres);
  // "Mostrar menos": solo si hay más de 3 visibles
  $("#btnMostrarMenosComentarios").toggleClass("hidden", artVisibles <= ART_POR_PAGINA);
}

/** cargarComentarios(): consulta Supabase (con parent_id y estado) + respaldo local. */
async function cargarComentarios() {
  const sesion = artLeerSesion();
  const esAdmin = Boolean(sesion && sesion.rol === "administrador");
  const mapaModeracion = artLeerMapaModeracion();
  let lista = [];

  try {
    const filtroEstado = esAdmin ? "" : "&estado=eq.aprobado";
    const filas = await supabaseConsultar(
      "comments",
      "select=id,parent_id,estado,contenido,created_at,user_id,users(nombre,rol)" +
        "&article_id=eq." + encodeURIComponent(artArticulo.id) +
        filtroEstado + "&order=created_at.desc,id.desc"
    );
    lista = filas.map(function (c) {
      return {
        ...c,
        estado: mapaModeracion[String(c.id)] || c.estado || "aprobado"
      };
    });
  } catch (error) {
    console.warn("articulo.js: usando respaldo local de comentarios", error);
  }

  // Combinamos comentarios locales ("comentarios_locales_raices") de este artículo
  artLeerComentariosLocales()
    .filter(function (c) { return Number(c.article_id) === Number(artArticulo.id); })
    .forEach(function (c) {
      lista.unshift({
        ...c,
        estado: mapaModeracion[String(c.id)] || c.estado || "aprobado"
      });
    });

  artComentarios = esAdmin
    ? lista
    : lista.filter(function (c) { return c.estado === "aprobado"; });

  renderizarComentariosArticulo();
}

/** actualizarFormularioComentario(): muestra el formulario con sesión o el aviso de login. */
function actualizarFormularioComentario() {
  const haySesion = artLeerSesion() !== null;
  $("#formComentarioArticulo").toggleClass("hidden", !haySesion);
  $("#avisoLoginArticulo").toggleClass("hidden", haySesion);
}

/** artPublicarComentario(texto, parentId): inserta en Supabase con fallback en localStorage. */
async function artPublicarComentario(texto, parentId) {
  const sesion = artLeerSesion();
  if (!sesion) {
    actualizarFormularioComentario();
    artMostrarAlerta("Debes iniciar sesión para comentar.");
    return false;
  }

  const payload = {
    article_id: artArticulo.id,
    user_id: sesion.id,
    parent_id: parentId ? Number(parentId) || parentId : null,
    contenido: texto,
    estado: "aprobado"
  };

  try {
    if (typeof payload.parent_id === "string") {
      throw new Error("Respuesta a comentario local");
    }
    await crearComentarioSupabase(payload);
  } catch (error) {
    artGuardarComentarioLocal({
      id: "loc-" + Date.now(),
      article_id: payload.article_id,
      user_id: sesion.id,
      parent_id: payload.parent_id,
      contenido: payload.contenido,
      estado: payload.estado,
      created_at: artFechaHoyISO(),
      nombre_autor: sesion.nombre,
      rol_autor: sesion.rol
    });
  }

  return true;
}

/** manejarEnvioComentarioArticulo(event): inserta el comentario raíz en Supabase o respaldo local. */
async function manejarEnvioComentarioArticulo(event) {
  event.preventDefault();

  const campo = document.getElementById("textoComentarioArticulo");
  const texto = campo.value.trim();
  if (!texto) {
    artMostrarAlerta("Escribe un comentario antes de publicarlo.");
    return;
  }

  const boton = event.target.querySelector('button[type="submit"]');
  boton.disabled = true;

  try {
    const ok = await artPublicarComentario(texto, null);
    if (ok) {
      campo.value = "";
      artVisibles = ART_POR_PAGINA;
      await cargarComentarios();
      artMostrarAlerta("Tu comentario ha sido publicado.");
    }
  } finally {
    boton.disabled = false;
  }
}

/** inicializarComentarios(): eventos del bloque desplegable, hilos y moderación. */
function inicializarComentarios() {
  const btnToggle = document.getElementById("btnToggleComentarios");

  // Pestaña: muestra/oculta el panel con animación suave de jQuery
  btnToggle.addEventListener("click", function () {
    const abriendo = btnToggle.getAttribute("aria-expanded") !== "true";
    btnToggle.setAttribute("aria-expanded", abriendo ? "true" : "false");
    $("#iconoToggleComentarios").toggleClass("bi-chevron-down", !abriendo).toggleClass("bi-chevron-up", abriendo);
    $("#panelComentarios").slideToggle(350);
  });

  // "Mostrar más": suma 3 y vuelve a pintar
  document.getElementById("btnMostrarMasComentarios").addEventListener("click", function () {
    artVisibles += ART_POR_PAGINA;
    renderizarComentariosArticulo();
  });

  // "Mostrar menos": regresa a los primeros 3
  document.getElementById("btnMostrarMenosComentarios").addEventListener("click", function () {
    artVisibles = ART_POR_PAGINA;
    renderizarComentariosArticulo();
  });

  document.getElementById("formComentarioArticulo").addEventListener("submit", manejarEnvioComentarioArticulo);

  // Delegación nativa sobre #listaComentarios para responder (parent_id) y moderar (admin)
  const listaComentarios = document.getElementById("listaComentarios");
  if (listaComentarios) {
    listaComentarios.addEventListener("click", function (event) {
      const btnResp = event.target.closest(".art-btn-responder");
      if (btnResp) {
        const $form = $(btnResp).closest(".comentario-item").find(".art-form-respuesta").first();
        $form.toggleClass("hidden");
        if (!$form.hasClass("hidden")) {
          $form.find("textarea").focus();
        }
        return;
      }

      const btnCancel = event.target.closest(".art-btn-cancelar-resp");
      if (btnCancel) {
        $(btnCancel).closest(".art-form-respuesta").addClass("hidden");
        return;
      }

      const btnMod = event.target.closest(".art-btn-moderar");
      if (btnMod) {
        artModerarComentario(btnMod.dataset.id, btnMod.dataset.estado);
      }
    });

    listaComentarios.addEventListener("submit", async function (event) {
      const formResp = event.target.closest(".art-form-respuesta");
      if (!formResp) {
        return;
      }
      event.preventDefault();
      const campo = formResp.querySelector('textarea[name="respuesta"]');
      const texto = campo ? campo.value.trim() : "";
      if (!texto) {
        artMostrarAlerta("Escribe una respuesta antes de publicarla.");
        return;
      }
      await artPublicarComentario(texto, formResp.dataset.parentId);
      await cargarComentarios();
      artMostrarAlerta("Tu respuesta ha sido publicada.");
    });
  }

  actualizarFormularioComentario();

  // Si el usuario cierra sesión desde el navbar (botón inyectado por auth.js), refrescamos formulario y comentarios
  document.addEventListener("click", function (event) {
    if (event.target.closest("#btnCerrarSesion")) {
      setTimeout(function () {
        actualizarFormularioComentario();
        cargarComentarios();
      }, 0);
    }
  });
}

/* =====================================================================
   4. CONTADOR DEL NAVBAR (esta página no carga recorrido.js)
   ===================================================================== */

/** actualizarContadorRecorrido(): suma artículos + eventos guardados del usuario con sesión activa (0 si no hay sesión). */
function actualizarContadorRecorrido() {
  try {
    const sesion = JSON.parse(localStorage.getItem("sesion_raices") || "null");
    if (sesion && sesion.id) {
      const claveUsuario = "mi_recorrido_bolivia_" + sesion.id;
      const crudoArt = localStorage.getItem(claveUsuario) ?? localStorage.getItem("mi_recorrido_bolivia") ?? "[]";
      const listaArt = JSON.parse(crudoArt);
      const listaEv = JSON.parse(localStorage.getItem("mi_recorrido_eventos_" + sesion.id) || "[]");
      const totalArt = Array.isArray(listaArt) ? listaArt.length : 0;
      const totalEv = Array.isArray(listaEv) ? listaEv.length : 0;
      $("#contadorRecorrido").text(totalArt + totalEv);
    } else {
      $("#contadorRecorrido").text(0);
    }
  } catch (error) {
    $("#contadorRecorrido").text(0);
  }
}

/* =====================================================================
   INICIALIZACIÓN
   ===================================================================== */

async function inicializarArticulo() {
  // Leemos ?id= de la URL (JavaScript nativo)
  const id = new URLSearchParams(window.location.search).get("id");

  if (!id || !/^\d+$/.test(id)) {
    artMostrarEstado(
      "bi-exclamation-circle",
      "No se indicó un artículo válido.",
      '<a href="../index.html#exploracion" class="btn-dorado inline-block mt-6">Volver a la colección</a>'
    );
    return;
  }

  try {
    artArticulo = await obtenerArticuloPorIdSupabase(id);
  } catch (error) {
    console.error("articulo.js: error al cargar el artículo", error);
    artMostrarEstado("bi-wifi-off", "No se pudo conectar con el museo. Revisa tu conexión e inténtalo de nuevo.");
    return;
  }

  if (!artArticulo) {
    artMostrarEstado(
      "bi-search",
      "Este artículo no existe o no está disponible.",
      '<a href="../index.html#exploracion" class="btn-dorado inline-block mt-6">Volver a la colección</a>'
    );
    return;
  }

  pintarArticulo(artArticulo);
  inicializarCarrusel();
  inicializarComentarios();

  // Recomendados y comentarios se piden en paralelo
  await Promise.all([cargarRecomendados(artArticulo), cargarComentarios()]);
}

document.addEventListener("DOMContentLoaded", function () {
  inicializarArticulo();

  // El navbar se inyecta de forma asíncrona: cuando esté listo, actualizamos el contador
  if (window.layoutListo) {
    actualizarContadorRecorrido();
  } else {
    document.addEventListener("layout:listo", actualizarContadorRecorrido);
  }
});
