/* =====================================================================
   js/catalogo.js — Buscador instantáneo, filtros combinables y catálogo
   conectado directamente a Supabase (js/supabase-config.js)
   Proyecto: Raíces y Hallazgos de Bolivia (UPDS — Diseño Web II)
   Regla híbrida:
     - JavaScript Nativo: eventos (addEventListener), lectura por ID,
       consultas asíncronas a Supabase (fetch vía supabase-config.js) y
       filtrado de arreglos (.filter(), .forEach()).
     - jQuery ($): manipulación del DOM (.empty(), .append(), .html(),
       .text(), .fadeIn(), .fadeOut()).
   ===================================================================== */

// Caché en memoria de la colección cargada desde Supabase (para filtrado instantáneo)
window.catalogoPiezasCache = [];
let catalogoCategoriasCache = [];
let catalogoEtiquetasCache = [];

/**
 * cargarSelectoresFiltros(categorias, etiquetas, piezas)
 * Llena los tres <select> de la barra de exploración usando los datos
 * obtenidos desde Supabase (o el respaldo local si no hubo conexión).
 */
function cargarSelectoresFiltros(categorias, etiquetas, piezas) {
  const $selectCategoria = $("#filtroCategoria");
  const $selectDepartamento = $("#filtroDepartamento");
  const $selectEtiqueta = $("#filtroEtiqueta");

  // Reiniciamos las opciones dejando siempre la opción inicial "Todas..."
  $selectCategoria.html('<option value="">Todas las salas</option>');
  $selectDepartamento.html('<option value="">Todos los departamentos</option>');
  $selectEtiqueta.html('<option value="">Todas las etiquetas</option>');

  // --- A) Llenar #filtroCategoria ---
  categorias.forEach(function (categoria) {
    $selectCategoria.append(
      '<option value="' + categoria.id + '">' + categoria.nombre + "</option>"
    );
  });

  // --- B) Llenar #filtroDepartamento con departamentos únicos ---
  const departamentosUnicos = [];
  piezas.forEach(function (pieza) {
    if (pieza.departamento && departamentosUnicos.indexOf(pieza.departamento) === -1) {
      departamentosUnicos.push(pieza.departamento);
    }
  });
  departamentosUnicos.sort();

  departamentosUnicos.forEach(function (depto) {
    $selectDepartamento.append(
      '<option value="' + depto + '">' + depto + "</option>"
    );
  });

  // --- C) Llenar #filtroEtiqueta ---
  etiquetas.forEach(function (etiqueta) {
    $selectEtiqueta.append(
      '<option value="' + etiqueta.id + '">' + etiqueta.nombre + "</option>"
    );
  });
}

/**
 * mostrarEstadoCargaCatalogo()
 * Muestra tarjetas fantasma limpias mientras llegan los datos desde Supabase.
 */
function mostrarEstadoCargaCatalogo() {
  const $galeria = $("#galeriaHallazgos");
  $("#mensajeSinResultados").addClass("hidden");
  $("#contadorHallazgos").text("Cargando colección...");

  let htmlEsqueletos = "";
  for (let i = 0; i < 6; i++) {
    htmlEsqueletos +=
      '<article class="tarjeta-pieza rounded-none animate-pulse" aria-hidden="true">' +
        '<div class="marco-imagen bg-[#E5E0D8]"></div>' +
        '<div class="p-6 space-y-3">' +
          '<div class="h-3 w-1/2 bg-[#E5E0D8]"></div>' +
          '<div class="h-6 w-3/4 bg-[#E5E0D8]"></div>' +
          '<div class="h-4 w-full bg-[#FAF8F5]"></div>' +
          '<div class="h-4 w-5/6 bg-[#FAF8F5]"></div>' +
        "</div>" +
      "</article>";
  }
  $galeria.html(htmlEsqueletos);
}

/**
 * renderizarCatalogo(listaPiezas)
 * Limpia la galería y dibuja las tarjetas estilo Museo del Louvre.
 * Si la lista está vacía, muestra el aviso #mensajeSinResultados.
 */
function renderizarCatalogo(listaPiezas) {
  const $galeria = $("#galeriaHallazgos");
  const $mensajeVacio = $("#mensajeSinResultados");
  const $contador = $("#contadorHallazgos");

  $galeria.empty();

  // Caso 1: No se encontraron piezas que coincidan con los filtros
  if (listaPiezas.length === 0) {
    $mensajeVacio.removeClass("hidden").hide().fadeIn(250);
    $contador.text("0 piezas exhibidas");
    return;
  }

  // Caso 2: Hay piezas para mostrar, ocultamos el aviso de sin resultados
  $mensajeVacio.fadeOut(150);

  // Leemos los IDs guardados del usuario autenticado (sin sesión siempre queda vacío = "GUARDAR")
  let idsEnRecorrido = [];
  if (typeof obtenerRecorridoGuardado === "function") {
    idsEnRecorrido = obtenerRecorridoGuardado();
  } else {
    try {
      const sesionActiva = JSON.parse(localStorage.getItem("sesion_raices") || "null");
      if (sesionActiva && sesionActiva.id) {
        const crudo = JSON.parse(
          localStorage.getItem("mi_recorrido_bolivia_" + sesionActiva.id) || "[]"
        );
        idsEnRecorrido = Array.isArray(crudo) ? crudo : [];
      }
    } catch (error) {
      idsEnRecorrido = [];
    }
  }

  listaPiezas.forEach(function (pieza) {
    let htmlEtiquetas = "";
    (pieza.etiquetas || []).forEach(function (tag) {
      htmlEtiquetas += '<span class="chip">' + tag.nombre + "</span>";
    });

    // Verificamos si esta pieza ya está guardada en "Mi Recorrido Cultural"
    const estaGuardada = idsEnRecorrido.some(function (idGuardado) {
      return Number(idGuardado) === Number(pieza.id);
    });
    const claseBotonGuardado = estaGuardada ? " guardado" : "";
    const iconoBoton = estaGuardada ? "bi-bookmark-check-fill" : "bi-bookmark-plus";
    const textoBoton = estaGuardada ? "Quitar" : "Guardar";
    const tituloBoton = estaGuardada
      ? "Quitar de Mi Recorrido Cultural"
      : "Guardar en Mi Recorrido Cultural";

    // Controles exclusivos de administrador: insignia OCULTO y botón Editar
    const esAdmin = typeof esAdminActivo === "function" && esAdminActivo();
    const estaOculto = pieza.publicado === false;
    const htmlInsigniaOculto = esAdmin && estaOculto
      ? '<span class="insignia-oculto" title="Este artículo está desactivado y no es visible para el público"><i class="bi bi-eye-slash" aria-hidden="true"></i> Oculto</span>'
      : "";
    const htmlBotonEditar = esAdmin
      ? '<button type="button" class="btn-editar-articulo solo-admin btn-contorno" data-id="' + pieza.id + '" aria-label="Editar artículo ' + escaparTextoCatalogo(pieza.titulo) + '" title="Editar artículo">' +
          '<i class="bi bi-pencil-square" aria-hidden="true"></i>' +
        "</button>"
      : "";

    const tarjetaHTML =
      '<article class="tarjeta-pieza rounded-none' + (esAdmin && estaOculto ? " tarjeta-pieza--oculto" : "") + '">' +
        '<div class="marco-imagen relative">' +
          '<img src="' + pieza.imagen_url + '" alt="' + pieza.imagen_alt + '" loading="lazy" ' +
               'onerror="this.onerror=null;this.src=IMAGEN_RESPALDO_MUSEO;">' +
          '<span class="absolute top-3 left-3 bg-[#0F0F0F]/85 text-[#C5A059] text-[10px] uppercase tracking-[.2em] px-2.5 py-1">' +
            pieza.departamento +
          "</span>" +
          htmlInsigniaOculto +
        "</div>" +

        '<div class="p-6 flex flex-col flex-1">' +
          '<p class="text-[#9E7B36] text-[11px] uppercase tracking-[.2em] mb-2">' +
            pieza.categoria_nombre + (pieza.ubicacion_sala ? " &middot; " + pieza.ubicacion_sala : "") +
          "</p>" +

          '<h3 class="fuente-titulo text-2xl text-[#1A1A1A] leading-snug mb-3">' +
            pieza.titulo +
          "</h3>" +

          '<p class="text-[#5C5852] text-sm leading-relaxed mb-4 flex-1">' +
            pieza.resumen +
          "</p>" +

          '<div class="flex flex-wrap gap-1.5 mb-5">' +
            htmlEtiquetas +
          "</div>" +

          '<div class="pt-4 border-t border-[#E5E0D8] flex items-center justify-between gap-2">' +
            '<button type="button" class="btn-ver-ficha btn-dorado flex-1 text-center" data-id="' + pieza.id + '">' +
              '<i class="bi bi-eye"></i> Ver ficha' +
            "</button>" +
            '<button type="button" class="btn-agregar-recorrido' + claseBotonGuardado + ' btn-contorno !text-[#1A1A1A] !border-[#1A1A1A] hover:!bg-[#0F0F0F] hover:!text-[#C5A059]" data-id="' + pieza.id + '" title="' + tituloBoton + '" aria-pressed="' + (estaGuardada ? "true" : "false") + '">' +
              '<i class="bi ' + iconoBoton + '"></i> ' + textoBoton +
            "</button>" +
            htmlBotonEditar +
          "</div>" +
        "</div>" +
      "</article>";

    $galeria.append(tarjetaHTML);
  });

  const etiquetaCantidad = listaPiezas.length === 1 ? "pieza exhibida" : "piezas exhibidas";
  $contador.text(listaPiezas.length + " " + etiquetaCantidad);
}

/**
 * ordenarPiezasCatalogo(listaPiezas, criterio)
 * Devuelve una copia ordenada sin mutar la caché ni perder los filtros activos.
 * Criterios soportados: "" (orden editorial), "titulo-asc", "titulo-desc",
 * "departamento-asc" y "sala-asc".
 */
function ordenarPiezasCatalogo(listaPiezas, criterio) {
  const copia = listaPiezas.slice();

  if (criterio === "titulo-asc") {
    copia.sort(function (a, b) {
      return String(a.titulo || "").localeCompare(String(b.titulo || ""), "es", { sensitivity: "base" });
    });
  } else if (criterio === "titulo-desc") {
    copia.sort(function (a, b) {
      return String(b.titulo || "").localeCompare(String(a.titulo || ""), "es", { sensitivity: "base" });
    });
  } else if (criterio === "departamento-asc") {
    copia.sort(function (a, b) {
      return String(a.departamento || "").localeCompare(String(b.departamento || ""), "es", { sensitivity: "base" });
    });
  } else if (criterio === "sala-asc") {
    copia.sort(function (a, b) {
      return String(a.ubicacion_sala || a.categoria_nombre || "").localeCompare(
        String(b.ubicacion_sala || b.categoria_nombre || ""),
        "es",
        { sensitivity: "base" }
      );
    });
  } else {
    // Orden editorial predeterminado (por id ascendente)
    copia.sort(function (a, b) {
      return Number(a.id) - Number(b.id);
    });
  }

  return copia;
}

/**
 * escaparTextoCatalogo(texto)
 * Escapa caracteres HTML al pintar chips de búsqueda en #resumenFiltrosActivos.
 */
function escaparTextoCatalogo(texto) {
  return String(texto === null || texto === undefined ? "" : texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * renderizarResumenFiltrosActivos()
 * Dibuja en #resumenFiltrosActivos chips interactivos para cada filtro u orden
 * activo (búsqueda, categoría, departamento, etiqueta, orden), permitiendo
 * quitar cualquiera con un solo clic.
 */
function renderizarResumenFiltrosActivos() {
  const $contenedor = $("#resumenFiltrosActivos");
  if ($contenedor.length === 0) {
    return;
  }

  const inputBuscador = document.getElementById("buscador");
  const selectCategoria = document.getElementById("filtroCategoria");
  const selectDepartamento = document.getElementById("filtroDepartamento");
  const selectEtiqueta = document.getElementById("filtroEtiqueta");
  const selectOrden = document.getElementById("ordenCatalogo");

  const chips = [];

  if (inputBuscador && inputBuscador.value.trim() !== "") {
    chips.push({
      tipo: "buscador",
      etiqueta: "Búsqueda",
      valor: inputBuscador.value.trim()
    });
  }
  if (selectCategoria && selectCategoria.value !== "") {
    chips.push({
      tipo: "categoria",
      etiqueta: "Sala",
      valor: selectCategoria.options[selectCategoria.selectedIndex].text
    });
  }
  if (selectDepartamento && selectDepartamento.value !== "") {
    chips.push({
      tipo: "departamento",
      etiqueta: "Departamento",
      valor: selectDepartamento.value
    });
  }
  if (selectEtiqueta && selectEtiqueta.value !== "") {
    chips.push({
      tipo: "etiqueta",
      etiqueta: "Etiqueta",
      valor: selectEtiqueta.options[selectEtiqueta.selectedIndex].text
    });
  }
  if (selectOrden && selectOrden.value !== "") {
    chips.push({
      tipo: "orden",
      etiqueta: "Orden",
      valor: selectOrden.options[selectOrden.selectedIndex].text
    });
  }

  $contenedor.empty();

  if (chips.length === 0) {
    $contenedor.addClass("hidden");
    return;
  }

  $contenedor.removeClass("hidden");
  $contenedor.append('<span class="resumen-filtros__etiqueta">Filtros activos:</span>');

  chips.forEach(function (chip) {
    $contenedor.append(
      '<span class="chip-filtro-activo">' +
        '<span><strong>' + chip.etiqueta + ":</strong> " + escaparTextoCatalogo(chip.valor) + "</span>" +
        '<button type="button" class="chip-filtro-activo__quitar" data-filtro="' + chip.tipo + '" ' +
                'aria-label="Quitar filtro ' + chip.etiqueta + '">' +
          '<i class="bi bi-x" aria-hidden="true"></i>' +
        "</button>" +
      "</span>"
    );
  });
}

/**
 * quitarFiltroCatalogo(tipo)
 * Limpia un único filtro u ordenamiento y vuelve a ejecutar filtrarCatalogo().
 */
function quitarFiltroCatalogo(tipo) {
  if (tipo === "buscador") {
    document.getElementById("buscador").value = "";
    $("#avisoBuscador").addClass("hidden").text("");
  } else if (tipo === "categoria") {
    document.getElementById("filtroCategoria").value = "";
  } else if (tipo === "departamento") {
    document.getElementById("filtroDepartamento").value = "";
  } else if (tipo === "etiqueta") {
    document.getElementById("filtroEtiqueta").value = "";
  } else if (tipo === "orden") {
    const selectOrden = document.getElementById("ordenCatalogo");
    if (selectOrden) {
      selectOrden.value = "";
    }
  }
  filtrarCatalogo();
}

/**
 * filtrarCatalogo()
 * Lee el texto del buscador, los 3 selectores y #ordenCatalogo,
 * filtra y ordena catalogoPiezasCache sin perder filtros activos,
 * actualiza los chips y vuelve a renderizar la galería.
 */
function filtrarCatalogo() {
  const textoBuscado = document.getElementById("buscador").value.trim().toLowerCase();
  const categoriaSeleccionada = document.getElementById("filtroCategoria").value;
  const departamentoSeleccionado = document.getElementById("filtroDepartamento").value;
  const etiquetaSeleccionada = document.getElementById("filtroEtiqueta").value;
  const selectOrden = document.getElementById("ordenCatalogo");
  const criterioOrden = selectOrden ? selectOrden.value : "";

  const piezasFiltradas = window.catalogoPiezasCache.filter(function (pieza) {
    const nombresEtiquetas = (pieza.etiquetas || []).map(function (t) { return t.nombre; }).join(" ");
    const textoPieza = (
      pieza.titulo + " " +
      pieza.resumen + " " +
      pieza.departamento + " " +
      pieza.epoca + " " +
      pieza.categoria_nombre + " " +
      nombresEtiquetas
    ).toLowerCase();
    const coincideTexto = textoBuscado === "" || textoPieza.indexOf(textoBuscado) !== -1;

    const coincideCategoria =
      categoriaSeleccionada === "" || String(pieza.category_id) === categoriaSeleccionada;

    const coincideDepartamento =
      departamentoSeleccionado === "" || pieza.departamento === departamentoSeleccionado;

    const coincideEtiqueta =
      etiquetaSeleccionada === "" ||
      (pieza.etiquetas || []).some(function (tag) {
        return String(tag.id) === etiquetaSeleccionada;
      });

    return coincideTexto && coincideCategoria && coincideDepartamento && coincideEtiqueta;
  });

  const piezasOrdenadas = ordenarPiezasCatalogo(piezasFiltradas, criterioOrden);
  renderizarCatalogo(piezasOrdenadas);
  renderizarResumenFiltrosActivos();
}

/**
 * cargarCatalogoDesdeSupabase()
 * Consulta en paralelo articles, categories y tags desde Supabase con try/catch.
 */
async function cargarCatalogoDesdeSupabase() {
  mostrarEstadoCargaCatalogo();

  try {
    if (
      typeof obtenerArticulosSupabase !== "function" ||
      typeof obtenerCategoriasSupabase !== "function" ||
      typeof obtenerEtiquetasSupabase !== "function"
    ) {
      throw new Error("supabase-config.js no está disponible");
    }

    const incluirOcultos = typeof esAdminActivo === "function" && esAdminActivo();
    const resultados = await Promise.all([
      obtenerArticulosSupabase(incluirOcultos),
      obtenerCategoriasSupabase(),
      obtenerEtiquetasSupabase()
    ]);

    window.catalogoPiezasCache = resultados[0];
    catalogoCategoriasCache = resultados[1];
    catalogoEtiquetasCache = resultados[2];
  } catch (error) {
    console.error("catalogo.js: error al consultar Supabase", error);
    window.catalogoPiezasCache = [];
    catalogoCategoriasCache = [];
    catalogoEtiquetasCache = [];
  }

  cargarSelectoresFiltros(
    catalogoCategoriasCache,
    catalogoEtiquetasCache,
    window.catalogoPiezasCache
  );
  filtrarCatalogo();
}

/* =====================================================================
   GESTIÓN ADMINISTRATIVA DE ARTÍCULOS (crear, editar, desactivar/reactivar)
   Visible y ejecutable únicamente cuando esAdminActivo() es true.
   ===================================================================== */

// ID del artículo en edición (null = creando un artículo nuevo)
let catalogoEditandoId = null;
let catalogoUsuariosCache = [];

/** arMostrarAlerta(mensaje): usa #alertaSistema si existe en la página. */
function arMostrarAlerta(mensaje) {
  if (typeof mostrarAlertaSistema === "function") {
    mostrarAlertaSistema(mensaje);
    return;
  }
  $("#alertaSistema").stop(true, true).text(mensaje).fadeIn(250).delay(2400).fadeOut(400);
}

/** arMostrarMensajeForm(texto): muestra errores de validación en #mensajeFormArticulo. */
function arMostrarMensajeForm(texto) {
  const $msg = $("#mensajeFormArticulo");
  if (!texto) {
    $msg.text("");
    return;
  }
  $msg.stop(true, true).hide().text(texto).fadeIn(200);
}

/** arActualizarPreviaImagen(): muestra vista previa en #arImagenPrevia si la URL es válida. */
function arActualizarPreviaImagen() {
  const url = (document.getElementById("arImagen").value || "").trim();
  const $previa = $("#arImagenPrevia");
  if (typeof esUrlImagenValidaAdmin === "function" && esUrlImagenValidaAdmin(url)) {
    $previa.attr("src", url).removeClass("hidden");
  } else {
    $previa.addClass("hidden").attr("src", "");
  }
}

/** arRellenarSelectoresModal(): carga categorías, autores (tabla users) y departamentos. */
async function arRellenarSelectoresModal() {
  // Categorías desde la caché o Supabase
  if (catalogoCategoriasCache.length === 0 && typeof obtenerCategoriasSupabase === "function") {
    try {
      catalogoCategoriasCache = await obtenerCategoriasSupabase();
    } catch (error) {
      catalogoCategoriasCache = [];
    }
  }
  const $selCat = $("#arCategoria");
  $selCat.html('<option value="">Selecciona una sala...</option>');
  catalogoCategoriasCache.forEach(function (cat) {
    $selCat.append('<option value="' + cat.id + '">' + escaparTextoCatalogo(cat.nombre) + "</option>");
  });

  // Autores dinámicos desde la tabla `users` de Supabase
  if (catalogoUsuariosCache.length === 0 && typeof obtenerUsuariosSupabase === "function") {
    try {
      catalogoUsuariosCache = await obtenerUsuariosSupabase();
    } catch (error) {
      catalogoUsuariosCache = [];
    }
  }
  const $selAutor = $("#arAutor");
  $selAutor.html('<option value="">Selecciona un autor...</option>');
  catalogoUsuariosCache.forEach(function (u) {
    $selAutor.append(
      '<option value="' + u.id + '">' +
        escaparTextoCatalogo(u.nombre) + " (" + escaparTextoCatalogo(u.rol) + ")" +
      "</option>"
    );
  });

  // Sugerencias de departamentos existentes
  const deptos = [];
  window.catalogoPiezasCache.forEach(function (p) {
    if (p.departamento && deptos.indexOf(p.departamento) === -1) {
      deptos.push(p.departamento);
    }
  });
  deptos.sort();
  $("#listaDepartamentosArticulo").html(
    deptos.map(function (d) { return '<option value="' + escaparTextoCatalogo(d) + '">'; }).join("")
  );
}

/** abrirModalFormArticulo(idArticulo): abre #modalFormArticulo para crear (null) o editar. */
async function abrirModalFormArticulo(idArticulo) {
  if (typeof esAdminActivo !== "function" || !esAdminActivo()) {
    return;
  }

  // Si estaba abierta la ficha técnica, la cerramos antes de abrir el formulario
  if (typeof cerrarModalFicha === "function") {
    cerrarModalFicha();
  }

  const form = document.getElementById("formArticulo");
  if (form) {
    form.reset();
  }
  arMostrarMensajeForm("");
  $("#btnGuardarArticulo").prop("disabled", false).text("Guardar artículo");

  await arRellenarSelectoresModal();

  const $btnDesactivar = $("#btnDesactivarArticulo");

  if (idArticulo !== null && idArticulo !== undefined) {
    const pieza = window.catalogoPiezasCache.find(function (p) {
      return Number(p.id) === Number(idArticulo);
    });
    if (!pieza) {
      return;
    }
    catalogoEditandoId = Number(pieza.id);
    $("#tituloFormArticulo").text("Editar artículo");
    $("#arTitulo").val(pieza.titulo || "");
    $("#arSlug").val(pieza.slug || "");
    $("#arCategoria").val(pieza.category_id ? String(pieza.category_id) : "");
    $("#arAutor").val(pieza.author_id ? String(pieza.author_id) : "");
    $("#arDepartamento").val(pieza.departamento || "");
    $("#arEpoca").val(pieza.epoca || "");
    $("#arSala").val(pieza.ubicacion_sala || "");
    $("#arImagen").val(pieza.imagen_url && pieza.imagen_url !== IMAGEN_RESPALDO_MUSEO ? pieza.imagen_url : "");
    $("#arResumen").val(pieza.resumen || "");
    $("#arContenido").val(pieza.contenido || "");

    const estaOculto = pieza.publicado === false;
    $btnDesactivar
      .removeClass("hidden")
      .toggleClass("form-admin__desactivar--reactivar", estaOculto)
      .text(estaOculto ? "Reactivar" : "Desactivar");
  } else {
    catalogoEditandoId = null;
    $("#tituloFormArticulo").text("Nuevo artículo");
    // Preseleccionamos al administrador actual como autor por comodidad
    const sesion = typeof leerSesionGuardada === "function" ? leerSesionGuardada() : null;
    if (sesion && sesion.id) {
      $("#arAutor").val(String(sesion.id));
    }
    $btnDesactivar.addClass("hidden").removeClass("form-admin__desactivar--reactivar");
  }

  arActualizarPreviaImagen();

  $("#modalFormArticulo")
    .attr("aria-hidden", "false")
    .addClass("abierto")
    .css("display", "flex")
    .hide()
    .fadeIn(220);

  document.getElementById("arTitulo").focus();
}

/** cerrarModalFormArticulo(): oculta #modalFormArticulo con .fadeOut(). */
function cerrarModalFormArticulo() {
  const $modal = $("#modalFormArticulo");
  if ($modal.length === 0 || !$modal.is(":visible")) {
    return;
  }
  $modal.stop(true, true).fadeOut(180, function () {
    $(this).removeClass("abierto").attr("aria-hidden", "true");
  });
  catalogoEditandoId = null;
}

/** manejarSubmitFormArticulo(event): valida y ejecuta INSERT/UPDATE en `articles` y `article_images`. */
async function manejarSubmitFormArticulo(event) {
  event.preventDefault();
  if (typeof esAdminActivo !== "function" || !esAdminActivo()) {
    cerrarModalFormArticulo();
    return;
  }

  const titulo = document.getElementById("arTitulo").value.trim();
  const slugCrudo = document.getElementById("arSlug").value.trim();
  const slug = generarSlugAdmin(slugCrudo || titulo);
  const categoryId = Number(document.getElementById("arCategoria").value);
  const authorId = Number(document.getElementById("arAutor").value);
  const departamento = document.getElementById("arDepartamento").value.trim();
  const epoca = document.getElementById("arEpoca").value.trim();
  const ubicacionSala = document.getElementById("arSala").value.trim();
  const imagenUrl = document.getElementById("arImagen").value.trim();
  const resumen = document.getElementById("arResumen").value.trim();
  const contenido = document.getElementById("arContenido").value.trim();

  if (!titulo || !categoryId || !authorId || !departamento || !imagenUrl || !resumen || !contenido) {
    arMostrarMensajeForm("Completa todos los campos obligatorios marcados con *.");
    return;
  }
  if (!slug) {
    arMostrarMensajeForm("Ingresa un título o slug válido (letras o números).");
    return;
  }
  if (!esUrlImagenValidaAdmin(imagenUrl)) {
    arMostrarMensajeForm("Ingresa una URL de imagen válida que comience con http:// o https://.");
    return;
  }

  const payload = {
    titulo: titulo,
    slug: slug,
    resumen: resumen,
    contenido: contenido,
    departamento: departamento,
    epoca: epoca,
    ubicacion_sala: ubicacionSala,
    category_id: categoryId,
    author_id: authorId
  };
  if (catalogoEditandoId === null) {
    payload.publicado = true;
  }

  const $btn = $("#btnGuardarArticulo");
  $btn.prop("disabled", true).text("Guardando...");
  arMostrarMensajeForm("");

  try {
    await guardarArticuloSupabase(catalogoEditandoId, payload, imagenUrl, titulo);
  } catch (error) {
    console.error("catalogo.js: error al guardar artículo", error);
    arMostrarMensajeForm(
      esErrorDuplicadoSupabase(error)
        ? "Ya existe un artículo con ese slug. Escribe un slug diferente."
        : "No se pudo guardar el artículo. Revisa tu conexión e inténtalo de nuevo."
    );
    $btn.prop("disabled", false).text("Guardar artículo");
    return;
  }

  const fueEdicion = catalogoEditandoId !== null;
  cerrarModalFormArticulo();
  arMostrarAlerta(fueEdicion ? "Artículo actualizado correctamente." : "Nuevo artículo añadido a la colección.");
  await cargarCatalogoDesdeSupabase();
}

/** manejarTogglePublicadoArticulo(): desactiva (publicado=false) o reactiva (true) el artículo. */
async function manejarTogglePublicadoArticulo() {
  if (catalogoEditandoId === null || typeof esAdminActivo !== "function" || !esAdminActivo()) {
    return;
  }
  const pieza = window.catalogoPiezasCache.find(function (p) {
    return Number(p.id) === catalogoEditandoId;
  });
  if (!pieza) {
    return;
  }

  const nuevoEstado = pieza.publicado === false;
  const mensajeConfirm = nuevoEstado
    ? "¿Reactivar «" + pieza.titulo + "» para que vuelva a exhibirse en la colección?"
    : "¿Desactivar «" + pieza.titulo + "»? Dejará de mostrarse a los visitantes.";
  if (!window.confirm(mensajeConfirm)) {
    return;
  }

  const $btn = $("#btnDesactivarArticulo");
  $btn.prop("disabled", true);

  try {
    await cambiarPublicadoArticuloSupabase(catalogoEditandoId, nuevoEstado);
  } catch (error) {
    console.error("catalogo.js: error al cambiar estado del artículo", error);
    arMostrarMensajeForm("No se pudo actualizar el estado del artículo.");
    $btn.prop("disabled", false);
    return;
  }

  $btn.prop("disabled", false);
  cerrarModalFormArticulo();
  arMostrarAlerta(nuevoEstado ? "Artículo reactivado en la colección." : "Artículo desactivado (oculto al público).");
  await cargarCatalogoDesdeSupabase();
}

/** inicializarAdminCatalogo(): vincula eventos del modal #modalFormArticulo y botones de edición. */
function inicializarAdminCatalogo() {
  const btnNuevo = document.getElementById("btnNuevoArticulo");
  const btnModalEditar = document.getElementById("btnModalEditarArticulo");
  const galeria = document.getElementById("galeriaHallazgos");
  const formArticulo = document.getElementById("formArticulo");
  const modalForm = document.getElementById("modalFormArticulo");
  const btnCerrar = document.getElementById("btnCerrarFormArticulo");
  const btnCancelar = document.getElementById("btnCancelarFormArticulo");
  const btnDesactivar = document.getElementById("btnDesactivarArticulo");
  const inputImagen = document.getElementById("arImagen");

  if (btnNuevo) {
    btnNuevo.addEventListener("click", function () {
      abrirModalFormArticulo(null);
    });
  }
  if (btnModalEditar) {
    btnModalEditar.addEventListener("click", function () {
      const id = btnModalEditar.dataset.id;
      if (id) {
        abrirModalFormArticulo(id);
      }
    });
  }
  if (galeria) {
    galeria.addEventListener("click", function (event) {
      const btnEditar = event.target.closest(".btn-editar-articulo");
      if (btnEditar) {
        event.stopPropagation();
        abrirModalFormArticulo(btnEditar.dataset.id);
      }
    });
  }
  if (formArticulo) {
    formArticulo.addEventListener("submit", manejarSubmitFormArticulo);
  }
  if (btnCerrar) {
    btnCerrar.addEventListener("click", cerrarModalFormArticulo);
  }
  if (btnCancelar) {
    btnCancelar.addEventListener("click", cerrarModalFormArticulo);
  }
  if (modalForm) {
    modalForm.addEventListener("click", function (event) {
      if (event.target === modalForm) {
        cerrarModalFormArticulo();
      }
    });
  }
  if (btnDesactivar) {
    btnDesactivar.addEventListener("click", manejarTogglePublicadoArticulo);
  }
  if (inputImagen) {
    inputImagen.addEventListener("input", arActualizarPreviaImagen);
  }

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      cerrarModalFormArticulo();
    }
  });

  // Al cerrar sesión: ocultamos el modal si estaba abierto y recargamos solo artículos publicados
  document.addEventListener("sesion:cerrada", function () {
    cerrarModalFormArticulo();
    cargarCatalogoDesdeSupabase();
  });
}

/**
 * Inicialización al cargar el DOM (DOMContentLoaded)
 */
document.addEventListener("DOMContentLoaded", function () {
  const galeriaElemento = document.getElementById("galeriaHallazgos");
  if (!galeriaElemento) {
    return;
  }

  const inputBuscador = document.getElementById("buscador");
  const selectCategoria = document.getElementById("filtroCategoria");
  const selectDepartamento = document.getElementById("filtroDepartamento");
  const selectEtiqueta = document.getElementById("filtroEtiqueta");
  const selectOrden = document.getElementById("ordenCatalogo");
  const contenedorChips = document.getElementById("resumenFiltrosActivos");
  const btnLimpiar = document.getElementById("btnLimpiarFiltros");

  // Cargamos colección y filtros desde Supabase (con estado de carga y try/catch)
  cargarCatalogoDesdeSupabase();

  // Controles de administración de artículos (visibles solo si esAdminActivo())
  inicializarAdminCatalogo();

  // Eventos nativos de búsqueda instantánea, filtrado combinado y ordenamiento
  inputBuscador.addEventListener("input", filtrarCatalogo);
  selectCategoria.addEventListener("change", filtrarCatalogo);
  selectDepartamento.addEventListener("change", filtrarCatalogo);
  selectEtiqueta.addEventListener("change", filtrarCatalogo);
  if (selectOrden) {
    selectOrden.addEventListener("change", filtrarCatalogo);
  }

  // Delegación nativa para quitar cualquier chip de filtro activo con un clic
  if (contenedorChips) {
    contenedorChips.addEventListener("click", function (event) {
      const btnQuitar = event.target.closest(".chip-filtro-activo__quitar");
      if (btnQuitar) {
        quitarFiltroCatalogo(btnQuitar.dataset.filtro);
      }
    });
  }

  btnLimpiar.addEventListener("click", function () {
    inputBuscador.value = "";
    selectCategoria.value = "";
    selectDepartamento.value = "";
    selectEtiqueta.value = "";
    if (selectOrden) {
      selectOrden.value = "";
    }
    $("#avisoBuscador").addClass("hidden").text("");
    filtrarCatalogo();
  });
});
