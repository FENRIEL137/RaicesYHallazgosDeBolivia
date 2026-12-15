/* =====================================================================
   js/catalogo.js — Buscador instantáneo, filtros combinables y catálogo
   Proyecto: Raíces y Hallazgos de Bolivia (UPDS — Diseño Web II)
   Regla híbrida:
     - JavaScript Nativo: eventos (addEventListener), lectura por ID y
       filtrado de arreglos (.filter(), .forEach()).
     - jQuery ($): manipulación del DOM (.empty(), .append(), .text(),
       .fadeIn(), .fadeOut()).
   ===================================================================== */

/**
 * 1. cargarSelectoresFiltros()
 * Llena los tres <select> de la barra de exploración usando DB_RAICES
 * y las piezas visibles devueltas por obtenerPiezasCompletas().
 */
function cargarSelectoresFiltros() {
  // Referencias jQuery a los tres selectores de la barra de exploración
  const $selectCategoria = $("#filtroCategoria");
  const $selectDepartamento = $("#filtroDepartamento");
  const $selectEtiqueta = $("#filtroEtiqueta");

  // --- A) Llenar #filtroCategoria desde DB_RAICES.categories ---
  DB_RAICES.categories.forEach(function (categoria) {
    // Agregamos una <option> con el id como valor y el nombre de la sala como texto
    $selectCategoria.append(
      '<option value="' + categoria.id + '">' + categoria.nombre + "</option>"
    );
  });

  // --- B) Llenar #filtroDepartamento con departamentos únicos ---
  const piezasVisibles = obtenerPiezasCompletas(); // Solo piezas publicadas y no eliminadas
  const departamentosUnicos = []; // Arreglo auxiliar para evitar duplicados

  // Recorremos las piezas visibles con forEach nativo
  piezasVisibles.forEach(function (pieza) {
    // Si el departamento aún no está en el arreglo, lo agregamos
    if (pieza.departamento && departamentosUnicos.indexOf(pieza.departamento) === -1) {
      departamentosUnicos.push(pieza.departamento);
    }
  });

  // Ordenamos los departamentos alfabéticamente para facilitar la lectura
  departamentosUnicos.sort();

  // Inyectamos cada departamento único en el <select> usando jQuery
  departamentosUnicos.forEach(function (depto) {
    $selectDepartamento.append(
      '<option value="' + depto + '">' + depto + "</option>"
    );
  });

  // --- C) Llenar #filtroEtiqueta desde DB_RAICES.tags ---
  DB_RAICES.tags.forEach(function (etiqueta) {
    // Agregamos cada etiqueta temática con su id como valor
    $selectEtiqueta.append(
      '<option value="' + etiqueta.id + '">' + etiqueta.nombre + "</option>"
    );
  });
}

/**
 * 2. renderizarCatalogo(listaPiezas)
 * Limpia la galería y dibuja las tarjetas estilo Museo del Louvre.
 * Si la lista está vacía, muestra el aviso #mensajeSinResultados.
 */
function renderizarCatalogo(listaPiezas) {
  // Seleccionamos los contenedores principales con jQuery
  const $galeria = $("#galeriaHallazgos");
  const $mensajeVacio = $("#mensajeSinResultados");
  const $contador = $("#contadorHallazgos");

  // Vaciamos cualquier tarjeta renderizada previamente
  $galeria.empty();

  // Caso 1: No se encontraron piezas que coincidan con los filtros
  if (listaPiezas.length === 0) {
    // Quitamos la clase 'hidden' de Tailwind (si existe) y mostramos suavemente
    $mensajeVacio.removeClass("hidden").hide().fadeIn(250);
    // Actualizamos el contador exacto solicitado
    $contador.text("0 piezas exhibidas");
    return;
  }

  // Caso 2: Hay piezas para mostrar, ocultamos el aviso de sin resultados
  $mensajeVacio.fadeOut(150);

  // Recorremos cada pieza con .forEach() de JavaScript nativo
  listaPiezas.forEach(function (pieza) {
    // Generamos los pequeños chips de etiquetas temáticas de la pieza
    let htmlEtiquetas = "";
    pieza.etiquetas.forEach(function (tag) {
      htmlEtiquetas += '<span class="chip">' + tag.nombre + "</span>";
    });

    // Construimos la tarjeta HTML con estética curatorial estilo Louvre
    // (bordes rectos, zoom sutil en la imagen, tipografía Playfair Display y botones con data-id)
    const tarjetaHTML =
      '<article class="tarjeta-pieza rounded-none">' +
        '<!-- Marco de imagen con zoom sutil al pasar el cursor -->' +
        '<div class="marco-imagen relative">' +
          '<img src="' + pieza.imagen_url + '" alt="' + pieza.imagen_alt + '" loading="lazy">' +
          '<span class="absolute top-3 left-3 bg-[#0F0F0F]/85 text-[#C5A059] text-[10px] uppercase tracking-[.2em] px-2.5 py-1">' +
            pieza.departamento +
          "</span>" +
        "</div>" +

        '<!-- Cuerpo curatorial de la tarjeta -->' +
        '<div class="p-6 flex flex-col flex-1">' +
          '<!-- Sala del museo y época -->' +
          '<p class="text-[#9E7B36] text-[11px] uppercase tracking-[.2em] mb-2">' +
            pieza.categoria_nombre + " &middot; " + pieza.ubicacion_sala +
          "</p>" +

          '<!-- Título en tipografía serif Playfair Display -->' +
          '<h3 class="fuente-titulo text-2xl text-[#1A1A1A] leading-snug mb-3">' +
            pieza.titulo +
          "</h3>" +

          '<!-- Resumen breve del hallazgo -->' +
          '<p class="text-[#5C5852] text-sm leading-relaxed mb-4 flex-1">' +
            pieza.resumen +
          "</p>" +

          '<!-- Etiquetas temáticas -->' +
          '<div class="flex flex-wrap gap-1.5 mb-5">' +
            htmlEtiquetas +
          "</div>" +

          '<!-- Botones de acción con atributo data-id para recorrido.js -->' +
          '<div class="pt-4 border-t border-[#E5E0D8] flex items-center justify-between gap-2">' +
            '<button type="button" class="btn-ver-ficha btn-dorado flex-1 text-center" data-id="' + pieza.id + '">' +
              '<i class="bi bi-eye"></i> Ver ficha' +
            "</button>" +
            '<button type="button" class="btn-agregar-recorrido btn-contorno !text-[#1A1A1A] !border-[#1A1A1A] hover:!bg-[#0F0F0F] hover:!text-[#C5A059]" data-id="' + pieza.id + '" title="Guardar en Mi Recorrido Cultural">' +
              '<i class="bi bi-bookmark-plus"></i> Guardar' +
            "</button>" +
          "</div>" +
        "</div>" +
      "</article>";

    // Inyectamos la tarjeta en la galería con jQuery .append()
    $galeria.append(tarjetaHTML);
  });

  // Actualizamos el contador respetando singular/plural
  const etiquetaCantidad = listaPiezas.length === 1 ? "pieza exhibida" : "piezas exhibidas";
  $contador.text(listaPiezas.length + " " + etiquetaCantidad);
}

/**
 * 3. filtrarCatalogo()
 * Lee el texto del buscador y los valores de los 3 selectores,
 * filtra obtenerPiezasCompletas() combinando todos los criterios activos
 * y vuelve a renderizar la galería.
 */
function filtrarCatalogo() {
  // Leemos el texto del buscador en minúsculas y sin espacios sobrantes
  const textoBuscado = document.getElementById("buscador").value.trim().toLowerCase();
  // Leemos el valor seleccionado en cada <select>
  const categoriaSeleccionada = document.getElementById("filtroCategoria").value;
  const departamentoSeleccionado = document.getElementById("filtroDepartamento").value;
  const etiquetaSeleccionada = document.getElementById("filtroEtiqueta").value;

  // Obtenemos todas las piezas visibles desde js/datos.js
  const todasLasPiezas = obtenerPiezasCompletas();

  // Filtramos con .filter() nativo aplicando todos los criterios a la vez
  const piezasFiltradas = todasLasPiezas.filter(function (pieza) {
    // 1) Coincidencia de texto en título, resumen, departamento, época, sala o etiquetas
    const nombresEtiquetas = pieza.etiquetas.map(function (t) { return t.nombre; }).join(" ");
    const textoPieza = (
      pieza.titulo + " " +
      pieza.resumen + " " +
      pieza.departamento + " " +
      pieza.epoca + " " +
      pieza.categoria_nombre + " " +
      nombresEtiquetas
    ).toLowerCase();
    const coincideTexto = textoBuscado === "" || textoPieza.indexOf(textoBuscado) !== -1;

    // 2) Coincidencia por sala (category_id)
    const coincideCategoria =
      categoriaSeleccionada === "" || String(pieza.category_id) === categoriaSeleccionada;

    // 3) Coincidencia por departamento
    const coincideDepartamento =
      departamentoSeleccionado === "" || pieza.departamento === departamentoSeleccionado;

    // 4) Coincidencia por etiqueta temática (busca dentro del arreglo pieza.etiquetas)
    const coincideEtiqueta =
      etiquetaSeleccionada === "" ||
      pieza.etiquetas.some(function (tag) {
        return String(tag.id) === etiquetaSeleccionada;
      });

    // La pieza se conserva solo si cumple TODOS los filtros activos
    return coincideTexto && coincideCategoria && coincideDepartamento && coincideEtiqueta;
  });

  // Renderizamos el resultado filtrado
  renderizarCatalogo(piezasFiltradas);
}

/**
 * 4 y 5. Inicialización al cargar el DOM (DOMContentLoaded)
 * Registra los eventos con addEventListener nativo y dibuja la colección inicial.
 */
document.addEventListener("DOMContentLoaded", function () {
  // Verificamos que estamos en index.html (en login.html no existe #galeriaHallazgos)
  const galeriaElemento = document.getElementById("galeriaHallazgos");
  if (!galeriaElemento) {
    return;
  }

  // Referencias nativas a los controles de búsqueda y filtrado
  const inputBuscador = document.getElementById("buscador");
  const selectCategoria = document.getElementById("filtroCategoria");
  const selectDepartamento = document.getElementById("filtroDepartamento");
  const selectEtiqueta = document.getElementById("filtroEtiqueta");
  const btnLimpiar = document.getElementById("btnLimpiarFiltros");

  // Paso A: Llenamos los <select> con salas, departamentos únicos y etiquetas
  cargarSelectoresFiltros();

  // Paso B: Renderizamos toda la colección visible al entrar a la página
  renderizarCatalogo(obtenerPiezasCompletas());

  // Paso C: Registramos los eventos con addEventListener nativo
  // Evento 'input' en el buscador para filtrado instantáneo al escribir
  inputBuscador.addEventListener("input", filtrarCatalogo);

  // Evento 'change' en los tres selectores de filtro
  selectCategoria.addEventListener("change", filtrarCatalogo);
  selectDepartamento.addEventListener("change", filtrarCatalogo);
  selectEtiqueta.addEventListener("change", filtrarCatalogo);

  // Evento 'click' en el botón de limpiar filtros
  btnLimpiar.addEventListener("click", function () {
    // Reiniciamos los valores del buscador y de los tres <select>
    inputBuscador.value = "";
    selectCategoria.value = "";
    selectDepartamento.value = "";
    selectEtiqueta.value = "";

    // Volvemos a mostrar toda la colección visible
    renderizarCatalogo(obtenerPiezasCompletas());
  });
});
