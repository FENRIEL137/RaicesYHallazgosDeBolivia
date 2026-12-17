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

/**
 * renderizarComentariosArticulo()
 * Pinta los primeros "artVisibles" comentarios y ajusta los botones
 * "Mostrar más comentarios" / "Mostrar menos".
 */
function renderizarComentariosArticulo() {
  const total = artComentarios.length;
  $("#totalComentarios").text(total);

  const $lista = $("#listaComentarios");

  if (total === 0) {
    $lista.html('<p class="italic text-[#E5D3A8]">Aún no hay comentarios aprobados. ¡Sé el primero en comentar!</p>');
    $("#btnMostrarMasComentarios, #btnMostrarMenosComentarios").addClass("hidden");
    return;
  }

  // Paginación nativa: .slice(0, visibles)
  const visibles = artComentarios.slice(0, artVisibles);
  let html = "";
  visibles.forEach(function (c) {
    const nombre = c.users ? c.users.nombre : "Visitante del Museo";
    const rol = c.users ? c.users.rol : "";
    html +=
      '<article class="comentario-item">' +
        '<div class="flex items-center justify-between gap-3 mb-2">' +
          '<strong class="comentario-item__autor">' + artEscaparHTML(nombre) +
            (rol === "administrador" ? ' <span class="comentario-item__rol">curador</span>' : "") +
          "</strong>" +
          '<time class="text-xs opacity-70">' + artEscaparHTML(artFormatearFecha(c.created_at)) + "</time>" +
        "</div>" +
        '<p class="leading-relaxed">' + artEscaparHTML(c.contenido) + "</p>" +
      "</article>";
  });
  $lista.html(html);

  // "Mostrar más": solo si aún quedan comentarios por ver
  $("#btnMostrarMasComentarios").toggleClass("hidden", artVisibles >= total);
  // "Mostrar menos": solo si hay más de 3 visibles
  $("#btnMostrarMenosComentarios").toggleClass("hidden", artVisibles <= ART_POR_PAGINA);
}

/** cargarComentarios(): consulta los comentarios aprobados del artículo (más recientes primero). */
async function cargarComentarios() {
  try {
    artComentarios = await supabaseConsultar(
      "comments",
      "select=id,contenido,created_at,user_id,users(nombre,rol)" +
        "&article_id=eq." + encodeURIComponent(artArticulo.id) +
        "&estado=eq.aprobado&order=created_at.desc,id.desc"
    );
  } catch (error) {
    console.error("articulo.js: error en comentarios", error);
    artComentarios = [];
    artMostrarAlerta("No se pudieron cargar los comentarios.");
  }
  renderizarComentariosArticulo();
}

/** actualizarFormularioComentario(): muestra el formulario con sesión o el aviso de login. */
function actualizarFormularioComentario() {
  const haySesion = artLeerSesion() !== null;
  $("#formComentarioArticulo").toggleClass("hidden", !haySesion);
  $("#avisoLoginArticulo").toggleClass("hidden", haySesion);
}

/** manejarEnvioComentarioArticulo(event): inserta el comentario en la tabla comments de Supabase. */
async function manejarEnvioComentarioArticulo(event) {
  event.preventDefault();

  const sesion = artLeerSesion();
  if (!sesion) {
    actualizarFormularioComentario();
    artMostrarAlerta("Debes iniciar sesión para comentar.");
    return;
  }

  const campo = document.getElementById("textoComentarioArticulo");
  const texto = campo.value.trim();
  if (!texto) {
    artMostrarAlerta("Escribe un comentario antes de publicarlo.");
    return;
  }

  const boton = event.target.querySelector('button[type="submit"]');
  boton.disabled = true;

  try {
    await crearComentarioSupabase({
      article_id: artArticulo.id,
      user_id: sesion.id,
      contenido: texto,
      estado: "aprobado"
    });

    campo.value = "";
    artVisibles = ART_POR_PAGINA;       // el nuevo comentario aparece primero
    await cargarComentarios();
    artMostrarAlerta("Tu comentario ha sido publicado.");
  } catch (error) {
    console.error("articulo.js: error al comentar", error);
    artMostrarAlerta("No se pudo publicar el comentario. Intenta nuevamente.");
  } finally {
    boton.disabled = false;
  }
}

/** inicializarComentarios(): eventos del bloque desplegable. */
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
  actualizarFormularioComentario();

  // Si el usuario cierra sesión desde el navbar (botón inyectado por auth.js), actualizamos el formulario
  document.addEventListener("click", function (event) {
    if (event.target.closest("#btnCerrarSesion")) {
      setTimeout(actualizarFormularioComentario, 0);
    }
  });
}

/* =====================================================================
   4. CONTADOR DEL NAVBAR (esta página no carga recorrido.js)
   ===================================================================== */

/** actualizarContadorRecorrido(): cuenta los ids guardados del usuario con sesión activa (0 si no hay sesión). */
function actualizarContadorRecorrido() {
  try {
    const sesion = JSON.parse(localStorage.getItem("sesion_raices") || "null");
    if (sesion && sesion.id) {
      const claveUsuario = "mi_recorrido_bolivia_" + sesion.id;
      const crudo = localStorage.getItem(claveUsuario) ?? localStorage.getItem("mi_recorrido_bolivia") ?? "[]";
      const lista = JSON.parse(crudo);
      $("#contadorRecorrido").text(Array.isArray(lista) ? lista.length : 0);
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
