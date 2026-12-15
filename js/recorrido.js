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
  const pieza = obtenerPiezasCompletas().find(function (item) {
    return item.id === idNumerico;
  });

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
 * Filtra DB_RAICES.comments donde article_id === idPieza y estado === "aprobado",
 * cruza cada comentario con DB_RAICES.users para obtener el nombre del autor
 * y dibuja la lista dentro de #listaComentariosModal usando jQuery.
 */
function renderizarComentarios(idPieza) {
  const idNumerico = Number(idPieza);
  const $contenedorComentarios = $("#listaComentariosModal");

  // Filtramos con JavaScript nativo solo los comentarios aprobados de esta pieza
  const comentariosAprobados = DB_RAICES.comments.filter(function (comentario) {
    return comentario.article_id === idNumerico && comentario.estado === "aprobado";
  });

  // Limpiamos el contenedor antes de volver a dibujar
  $contenedorComentarios.empty();

  // Si todavía no hay comentarios aprobados, mostramos un mensaje sobrio
  if (comentariosAprobados.length === 0) {
    $contenedorComentarios.html(
      '<p class="text-[#5C5852] italic">Aún no hay comentarios aprobados para esta pieza.</p>'
    );
    return;
  }

  // Recorremos los comentarios aprobados y cruzamos user_id con DB_RAICES.users
  comentariosAprobados.forEach(function (comentario) {
    const autor = DB_RAICES.users.find(function (usuario) {
      return usuario.id === comentario.user_id;
    });
    const nombreAutor = autor ? autor.nombre : "Visitante del Museo";

    const bloqueHTML =
      '<div class="border border-[#E5E0D8] bg-[#FAF8F5] p-3">' +
        '<div class="flex items-center justify-between gap-2 mb-1">' +
          '<strong class="text-[#1A1A1A] font-semibold">' + escaparHTML(nombreAutor) + "</strong>" +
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
 * Inserta el nuevo comentario como "aprobado" en DB_RAICES.comments y
 * vuelve a renderizar la lista al instante.
 */
function manejarEnvioComentario(event) {
  event.preventDefault();

  // Verificamos si el visitante tiene sesión activa en localStorage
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
  const textoComentario = campoTexto ? campoTexto.value.trim() : "";

  if (!textoComentario) {
    mostrarAlertaSistema("Escribe un comentario antes de enviarlo.");
    return;
  }

  // Calculamos el siguiente ID correlativo para DB_RAICES.comments
  let nuevoId = 1;
  DB_RAICES.comments.forEach(function (c) {
    if (c.id >= nuevoId) {
      nuevoId = c.id + 1;
    }
  });

  // Insertamos el nuevo comentario como "aprobado" en la base de datos en memoria
  DB_RAICES.comments.push({
    id: nuevoId,
    article_id: piezaActualModalId,
    user_id: sesion.id,
    parent_id: null,
    contenido: textoComentario,
    estado: "aprobado",
    created_at: obtenerFechaHoyISO()
  });

  // Limpiamos el campo de texto y actualizamos la lista de comentarios al instante
  campoTexto.value = "";
  renderizarComentarios(piezaActualModalId);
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
  const pieza = obtenerPiezasCompletas().find(function (item) {
    return item.id === idNumerico;
  });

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
 * renderizarRecorrido()
 * Dibuja las piezas guardadas dentro de #listaRecorrido con su botón
 * .btn-quitar-recorrido (data-id) y actualiza los contadores
 * #contadorRecorrido y #totalPiezasRecorrido usando jQuery.
 */
function renderizarRecorrido() {
  const idsGuardados = obtenerRecorridoGuardado();
  const piezasVisibles = obtenerPiezasCompletas();
  const $lista = $("#listaRecorrido");

  // Cruzamos los IDs guardados con las piezas completas del catálogo
  const piezasGuardadas = [];
  idsGuardados.forEach(function (idGuardado) {
    const encontrada = piezasVisibles.find(function (p) {
      return p.id === Number(idGuardado);
    });
    if (encontrada) {
      piezasGuardadas.push(encontrada);
    }
  });

  // Actualizamos ambos contadores con jQuery .text()
  $("#contadorRecorrido").text(piezasGuardadas.length);
  $("#totalPiezasRecorrido").text(piezasGuardadas.length);

  // Limpiamos la lista antes de volver a dibujarla
  $lista.empty();

  // Si no hay piezas guardadas, mostramos un estado vacío curatorial
  if (piezasGuardadas.length === 0) {
    $lista.html(
      '<div class="text-center py-12 text-[#5C5852]">' +
        '<i class="bi bi-bookmark text-3xl text-[#C5A059] block mb-3"></i>' +
        '<p class="text-sm">Tu recorrido cultural está vacío.</p>' +
        '<p class="text-xs mt-1">Usa el botón «Guardar» en cualquier pieza de la galería.</p>' +
      "</div>"
    );
    return;
  }

  // Dibujamos cada pieza guardada dentro del panel lateral con jQuery .append()
  piezasGuardadas.forEach(function (pieza) {
    const itemHTML =
      '<div class="bg-white border border-[#E5E0D8] p-3 flex items-center gap-3">' +
        '<img src="' + pieza.imagen_url + '" alt="' + escaparHTML(pieza.imagen_alt) + '" ' +
             'class="w-16 h-16 object-cover flex-shrink-0">' +
        '<div class="flex-1 min-w-0">' +
          '<p class="text-[10px] uppercase tracking-[.2em] text-[#9E7B36] truncate">' +
            escaparHTML(pieza.departamento) + " &middot; " + escaparHTML(pieza.ubicacion_sala) +
          "</p>" +
          '<h4 class="fuente-titulo text-base text-[#1A1A1A] leading-snug truncate">' +
            escaparHTML(pieza.titulo) +
          "</h4>" +
        "</div>" +
        '<button type="button" class="btn-quitar-recorrido text-[#5C5852] hover:text-red-700 p-2 transition" ' +
                'data-id="' + pieza.id + '" title="Quitar de Mi Recorrido" aria-label="Quitar pieza">' +
          '<i class="bi bi-trash"></i>' +
        "</button>" +
      "</div>";

    $lista.append(itemHTML);
  });
}

/**
 * abrirPanelRecorrido() / cerrarPanelRecorrido()
 * Controlan la apertura y cierre del panel lateral #panelRecorrido y su
 * fondo oscuro #fondoPanel alternando clases CSS con jQuery.
 */
function abrirPanelRecorrido() {
  $("#panelRecorrido").addClass("abierto");
  $("#fondoPanel").addClass("visible");
}

function cerrarPanelRecorrido() {
  $("#panelRecorrido").removeClass("abierto");
  $("#fondoPanel").removeClass("visible");
}

/* =====================================================================
   INICIALIZACIÓN GENERAL AL CARGAR EL DOM (DOMContentLoaded)
   ===================================================================== */

document.addEventListener("DOMContentLoaded", function () {
  // Verificamos que estamos en index.html (en login.html no existen estos contenedores)
  const galeria = document.getElementById("galeriaHallazgos");
  const modalFicha = document.getElementById("modalFicha");
  if (!galeria || !modalFicha) {
    return;
  }

  // 1) Activamos el resaltado hover curatorial con jQuery delegado
  inicializarHoverCuratorial();

  // 2) Renderizamos inicialmente "Mi Recorrido Cultural" desde localStorage
  renderizarRecorrido();

  // 3) Delegación de clics en la galería (JavaScript nativo)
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

  // 4) Eventos de cierre del modal de ficha técnica (botón X, clic fuera y tecla Escape)
  const btnCerrarModal = document.getElementById("btnCerrarModal");
  if (btnCerrarModal) {
    btnCerrarModal.addEventListener("click", cerrarModalFicha);
  }

  // Cierre al hacer clic en el fondo oscuro fuera de .caja-modal
  modalFicha.addEventListener("click", function (event) {
    if (event.target === modalFicha) {
      cerrarModalFicha();
    }
  });

  // Cierre con la tecla Escape (cierra el modal o el panel lateral si están abiertos)
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      cerrarModalFicha();
      cerrarPanelRecorrido();
    }
  });

  // 5) Envío de nuevos comentarios dentro del modal
  const formComentario = document.getElementById("formComentarioModal");
  if (formComentario) {
    formComentario.addEventListener("submit", manejarEnvioComentario);
  }

  // 6) Controles del panel lateral "Mi Recorrido Cultural"
  const btnAbrirRecorrido = document.getElementById("btnAbrirRecorrido");
  const btnCerrarRecorrido = document.getElementById("btnCerrarRecorrido");
  const fondoPanel = document.getElementById("fondoPanel");
  const listaRecorrido = document.getElementById("listaRecorrido");
  const btnVaciarRecorrido = document.getElementById("btnVaciarRecorrido");

  if (btnAbrirRecorrido) {
    btnAbrirRecorrido.addEventListener("click", abrirPanelRecorrido);
  }
  if (btnCerrarRecorrido) {
    btnCerrarRecorrido.addEventListener("click", cerrarPanelRecorrido);
  }
  if (fondoPanel) {
    fondoPanel.addEventListener("click", cerrarPanelRecorrido);
  }

  // Delegación de clics para quitar piezas individuales desde #listaRecorrido
  if (listaRecorrido) {
    listaRecorrido.addEventListener("click", function (event) {
      const btnQuitar = event.target.closest(".btn-quitar-recorrido");
      if (btnQuitar) {
        quitarDeRecorrido(btnQuitar.dataset.id);
      }
    });
  }

  // Botón para vaciar todo el recorrido guardado en localStorage
  if (btnVaciarRecorrido) {
    btnVaciarRecorrido.addEventListener("click", function () {
      const recorridoActual = obtenerRecorridoGuardado();
      if (recorridoActual.length === 0) {
        mostrarAlertaSistema("Tu Recorrido Cultural ya está vacío.");
        return;
      }

      guardarRecorridoEnStorage([]);
      renderizarRecorrido();
      mostrarAlertaSistema("Se ha vaciado tu Recorrido Cultural.");
    });
  }
});
