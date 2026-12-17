/* =====================================================================
   js/recorrido.js — Interactividad curatorial, modal de ficha técnica,
   comentarios por pieza y lista dinámica "Mi Recorrido Cultural"
   Proyecto: Raíces y Hallazgos de Bolivia (UPDS — Diseño Web II)

   Regla híbrida obligatoria:
     - JavaScript Nativo (ES6): registro de eventos (addEventListener),
       acceso por ID (document.getElementById), manejo de localStorage
       y filtrado/búsqueda sobre DB_RAICES (.find(), .filter(), .forEach()).
     - jQuery ($): manipulación expresiva del DOM (.addClass(), .removeClass(),
       .html(), .append(), .text(), .attr(), .empty()) y transiciones
       visuales (.fadeIn(), .fadeOut(), .delay()).
   ===================================================================== */

// Claves estandarizadas en localStorage para el recorrido y la sesión
const CLAVE_RECORRIDO = "mi_recorrido_bolivia";
const CLAVE_SESION = "sesion_raices";

// Almacena el ID de la pieza abierta actualmente en el modal de ficha técnica
let piezaActualModalId = null;

/* =====================================================================
   FUNCIONES AUXILIARES (localStorage, sesión y alertas del sistema)
   ===================================================================== */

/**
 * mostrarAlertaSistema(mensaje)
 * Muestra una notificación flotante estilo Louvre en #alertaSistema
 * encadenando jQuery: .text() -> .fadeIn() -> .delay() -> .fadeOut().
 */
function mostrarAlertaSistema(mensaje) {
  $("#alertaSistema")
    .stop(true, true) // Detiene animaciones previas si el usuario hace varios clics
    .text(mensaje)
    .fadeIn(250)
    .delay(2400)
    .fadeOut(400);
}

/**
 * obtenerRecorridoGuardado()
 * Lee desde localStorage el arreglo de IDs de piezas guardadas en
 * "mi_recorrido_bolivia". Si no existe o falla el JSON, devuelve [].
 */
function obtenerRecorridoGuardado() {
  try {
    const datosCrudos = localStorage.getItem(CLAVE_RECORRIDO);
    if (!datosCrudos) {
      return [];
    }
    const lista = JSON.parse(datosCrudos);
    return Array.isArray(lista) ? lista : [];
  } catch (error) {
    return [];
  }
}

/**
 * guardarRecorridoEnStorage(listaIds)
 * Persiste en localStorage el arreglo de IDs bajo la clave "mi_recorrido_bolivia".
 */
function guardarRecorridoEnStorage(listaIds) {
  localStorage.setItem(CLAVE_RECORRIDO, JSON.stringify(listaIds));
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
 * Busca la pieza por ID en obtenerPiezasCompletas(), rellena todos los
 * campos de la ficha técnica con jQuery, carga sus comentarios aprobados
 * y despliega #modalFicha con .fadeIn(250).
 */
function abrirModalFicha(idPieza) {
  const idNumerico = Number(idPieza);

  // Buscamos la pieza completa en el catálogo visible con .find() nativo
  // (primero en la caché de Supabase de recorrido.html; si no, en js/datos.js)
  const pieza = buscarPiezaPorId(idNumerico);

  if (!pieza) {
    return;
  }

  // Guardamos el ID de la pieza activa para asociar nuevos comentarios
  piezaActualModalId = pieza.id;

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

  // Botón "Ver más": enlaza a la página completa del artículo con su id en la URL
  $("#modalVerMas").attr("href", "articulo/index.html?id=" + pieza.id);

  // Construimos los chips de etiquetas temáticas y los inyectamos con .html()
  let htmlEtiquetas = "";
  pieza.etiquetas.forEach(function (etiqueta) {
    htmlEtiquetas += '<span class="chip">' + escaparHTML(etiqueta.nombre) + "</span>";
  });
  $("#modalEtiquetas").html(htmlEtiquetas);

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
 * Si Supabase no responde, utiliza DB_RAICES.comments como respaldo local.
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
    if (typeof obtenerComentariosSupabase === "function") {
      const filas = await obtenerComentariosSupabase(idNumerico);
      comentariosAprobados = filas.map(function (c) {
        return {
          contenido: c.contenido,
          created_at: c.created_at,
          nombre_autor: c.users ? c.users.nombre : "Visitante del Museo"
        };
      });
    } else {
      throw new Error("supabase-config.js no disponible");
    }
  } catch (error) {
    console.warn("recorrido.js: comentarios desde respaldo local (datos.js)", error);
    comentariosAprobados = DB_RAICES.comments
      .filter(function (c) {
        return c.article_id === idNumerico && c.estado === "aprobado";
      })
      .map(function (c) {
        const autor = DB_RAICES.users.find(function (u) {
          return u.id === c.user_id;
        });
        return {
          contenido: c.contenido,
          created_at: c.created_at,
          nombre_autor: autor ? autor.nombre : "Visitante del Museo"
        };
      });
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
 * (y respaldo en DB_RAICES si no hubiera conexión) y recarga la lista.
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
    if (typeof crearComentarioSupabase === "function") {
      await crearComentarioSupabase({
        article_id: piezaActualModalId,
        user_id: sesion.id,
        contenido: textoComentario,
        estado: "aprobado"
      });
    } else {
      throw new Error("supabase-config.js no disponible");
    }
  } catch (error) {
    console.warn("recorrido.js: guardando comentario en memoria local por error de red", error);
    let nuevoId = 1;
    DB_RAICES.comments.forEach(function (c) {
      if (c.id >= nuevoId) {
        nuevoId = c.id + 1;
      }
    });
    DB_RAICES.comments.push({
      id: nuevoId,
      article_id: piezaActualModalId,
      user_id: sesion.id,
      parent_id: null,
      contenido: textoComentario,
      estado: "aprobado",
      created_at: obtenerFechaHoyISO()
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
  const idNumerico = Number(idPieza);
  const recorrido = obtenerRecorridoGuardado();

  // Verificamos con JavaScript nativo si la pieza ya existe en el recorrido
  const yaExiste = recorrido.some(function (idGuardado) {
    return Number(idGuardado) === idNumerico;
  });

  if (yaExiste) {
    mostrarAlertaSistema("Esta pieza ya está guardada en tu Recorrido Cultural.");
    return;
  }

  // Verificamos que la pieza exista en la colección visible
  // (primero en la caché de Supabase de recorrido.html; si no, en js/datos.js)
  const pieza = buscarPiezaPorId(idNumerico);

  if (!pieza) {
    return;
  }

  // Guardamos el nuevo ID en localStorage y refrescamos el panel y contadores
  recorrido.push(idNumerico);
  guardarRecorridoEnStorage(recorrido);
  renderizarRecorrido();
  mostrarAlertaSistema('«' + pieza.titulo + "» añadida a Mi Recorrido Cultural.");
}

/**
 * quitarDeRecorrido(idPieza)
 * Elimina una pieza específica de "mi_recorrido_bolivia" en localStorage
 * y vuelve a renderizar la lista lateral y los contadores.
 */
function quitarDeRecorrido(idPieza) {
  const idNumerico = Number(idPieza);
  const recorridoActual = obtenerRecorridoGuardado();

  // Filtramos con JavaScript nativo todos los IDs excepto el que se desea quitar
  const recorridoActualizado = recorridoActual.filter(function (idGuardado) {
    return Number(idGuardado) !== idNumerico;
  });

  guardarRecorridoEnStorage(recorridoActualizado);
  renderizarRecorrido();
  mostrarAlertaSistema("Pieza retirada de tu Recorrido Cultural.");
}

/**
 * ---------------------------------------------------------------------
 * CONEXIÓN CON SUPABASE EN recorrido.html
 * Los ids guardados en localStorage ("mi_recorrido_bolivia") se cruzan con
 * la tabla articles de Supabase para traer imágenes y datos VIGENTES
 * (publicados y sin borrado lógico). Si Supabase no responde, se usa
 * js/datos.js como respaldo local para que la vista nunca quede vacía.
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
 * Busca primero en la caché de Supabase y, si no está, en js/datos.js.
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
  return obtenerPiezasCompletas().find(function (p) {
    return p.id === id;
  });
}

/**
 * obtenerPiezasGuardadas(ids)
 * Devuelve (en el orden guardado) las piezas vigentes del recorrido.
 * Intenta Supabase; ante error de red usa datos.js.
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
      console.warn("recorrido.js: Supabase no respondió, se usa datos.js", error);
    }
  }

  // Respaldo local con js/datos.js
  const locales = obtenerPiezasCompletas();
  return ids
    .map(function (id) { return locales.find(function (p) { return p.id === Number(id); }); })
    .filter(Boolean);
}

/**
 * renderizarRecorrido()
 * - index.html: solo actualiza el contador del navbar (#contadorRecorrido).
 * - recorrido.html (existe #filasRecorrido): consulta Supabase, muestra un
 *   esqueleto mientras carga y dibuja las filas tipo acordeón horizontal.
 */
async function renderizarRecorrido() {
  const idsGuardados = obtenerRecorridoGuardado();

  // ----- index.html: contador con datos.js (comportamiento original) -----
  if (!document.getElementById("filasRecorrido")) {
    const visibles = obtenerPiezasCompletas();
    const encontradas = idsGuardados.filter(function (id) {
      return visibles.some(function (p) { return p.id === Number(id); });
    });
    $("#contadorRecorrido").text(encontradas.length);
    return;
  }

  // ----- recorrido.html -----
  const token = ++tokenRenderRecorrido;
  $("#contadorRecorrido").text(idsGuardados.length); // valor provisional

  if (idsGuardados.length === 0) {
    renderizarFilasRecorrido([]);
    return;
  }

  mostrarEsqueletoRecorrido(idsGuardados.length);
  const piezas = await obtenerPiezasGuardadas(idsGuardados);

  // Si mientras esperábamos se pidió otro render, ignoramos este resultado
  if (token !== tokenRenderRecorrido) {
    return;
  }

  $("#contadorRecorrido").text(piezas.length);
  renderizarFilasRecorrido(piezas);
}

/* =====================================================================
   VISTA DEDICADA recorrido.html — filas tipo "agenda" del Louvre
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
   Funciona en index.html (galería) y en recorrido.html (agenda).
   ===================================================================== */

document.addEventListener("DOMContentLoaded", function () {
  // El modal de ficha existe tanto en index.html como en recorrido.html
  const galeria = document.getElementById("galeriaHallazgos");
  const filasRecorrido = document.getElementById("filasRecorrido");
  const modalFicha = document.getElementById("modalFicha");
  if (!modalFicha) {
    return;
  }

  // 1) Contador del navbar y, en recorrido.html, las filas guardadas
  renderizarRecorrido();

  // 2) Solo en index.html: hover curatorial y clics de la galería
  if (galeria) {
    inicializarHoverCuratorial();

    galeria.addEventListener("click", function (event) {
      // A) Si el clic ocurrió dentro de .btn-agregar-recorrido, NO abrimos el modal
      const btnAgregar = event.target.closest(".btn-agregar-recorrido");
      if (btnAgregar) {
        agregarARecorrido(btnAgregar.dataset.id);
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

  // 3) Solo en recorrido.html: clic (o Enter/Espacio) en una tarjeta abre la ficha
  if (filasRecorrido) {
    filasRecorrido.addEventListener("click", function (event) {
      const tarjeta = event.target.closest(".tarjeta-agenda");
      if (tarjeta) {
        abrirModalFicha(tarjeta.dataset.id);
      }
    });
    filasRecorrido.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        const tarjeta = event.target.closest(".tarjeta-agenda");
        if (tarjeta) {
          event.preventDefault();
          abrirModalFicha(tarjeta.dataset.id);
        }
      }
    });
  }

  // 4) Eventos de cierre del modal de ficha técnica (botón X, clic fuera y tecla Escape)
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

  // 6) Botón para vaciar todo el recorrido guardado (solo existe en recorrido.html)
  const btnVaciarRecorrido = document.getElementById("btnVaciarRecorrido");
  if (btnVaciarRecorrido) {
    btnVaciarRecorrido.addEventListener("click", function () {
      if (obtenerRecorridoGuardado().length === 0) {
        mostrarAlertaSistema("Tu Recorrido Cultural ya está vacío.");
        return;
      }
      guardarRecorridoEnStorage([]);
      renderizarRecorrido();
      mostrarAlertaSistema("Se ha vaciado tu Recorrido Cultural.");
    });
  }
});
