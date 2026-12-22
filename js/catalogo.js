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

    const tarjetaHTML =
      '<article class="tarjeta-pieza rounded-none">' +
        '<div class="marco-imagen relative">' +
          '<img src="' + pieza.imagen_url + '" alt="' + pieza.imagen_alt + '" loading="lazy" ' +
               'onerror="this.onerror=null;this.src=IMAGEN_RESPALDO_MUSEO;">' +
          '<span class="absolute top-3 left-3 bg-[#0F0F0F]/85 text-[#C5A059] text-[10px] uppercase tracking-[.2em] px-2.5 py-1">' +
            pieza.departamento +
          "</span>" +
        "</div>" +

        '<div class="p-6 flex flex-col flex-1">' +
          '<p class="text-[#9E7B36] text-[11px] uppercase tracking-[.2em] mb-2">' +
            pieza.categoria_nombre + " &middot; " + pieza.ubicacion_sala +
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

    const resultados = await Promise.all([
      obtenerArticulosSupabase(),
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
  renderizarCatalogo(window.catalogoPiezasCache);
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
