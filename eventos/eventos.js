/* =====================================================================
   eventos/eventos.js — Agenda cultural conectada a la tabla `events`
   Proyecto: Raíces y Hallazgos de Bolivia (UPDS — Diseño Web II)

   Regla híbrida:
     - JavaScript nativo: fetch a Supabase (js/supabase-config.js), eventos
       (addEventListener 'change' / 'click') y filtrado (.filter(), .map()).
     - jQuery: pintar el DOM (.html(), .text(), .append(), .empty()) y
       transiciones (.fadeIn(), .addClass(), .removeClass()).
   ===================================================================== */

// Todos los eventos publicados traídos de Supabase
let evEventos = [];

// Abreviaturas y nombres de meses en español (evitamos new Date() para no
// tener desfases de zona horaria con fechas tipo "2027-02-06")
const EV_MESES_CORTOS = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];
const EV_MESES_LARGOS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/* =====================================================================
   UTILIDADES
   ===================================================================== */

/** evEscaparHTML(texto): evita inyección de HTML al pintar datos de la base. */
function evEscaparHTML(texto) {
  return String(texto === null || texto === undefined ? "" : texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** evPartesFecha(iso): "2027-02-06" -> { dia: 6, mes: 1, anio: 2027 } */
function evPartesFecha(iso) {
  const p = String(iso || "").split("-");
  return { anio: Number(p[0]), mes: Number(p[1]) - 1, dia: Number(p[2]) };
}

/** evTextoFecha(evento): "Del 6 al 9 de febrero de 2027" (o rango entre meses). */
function evTextoFecha(evento) {
  const a = evPartesFecha(evento.fecha_inicio);
  const b = evPartesFecha(evento.fecha_fin);

  if (evento.fecha_inicio === evento.fecha_fin) {
    return a.dia + " de " + EV_MESES_LARGOS[a.mes] + " de " + a.anio;
  }
  if (a.mes === b.mes && a.anio === b.anio) {
    return "Del " + a.dia + " al " + b.dia + " de " + EV_MESES_LARGOS[a.mes] + " de " + a.anio;
  }
  return "Del " + a.dia + " de " + EV_MESES_LARGOS[a.mes] + " al " + b.dia + " de " + EV_MESES_LARGOS[b.mes] + " de " + b.anio;
}

/** evRangoDias(evento): "6–9" o "6" para el sello dorado de la tarjeta. */
function evRangoDias(evento) {
  const a = evPartesFecha(evento.fecha_inicio);
  const b = evPartesFecha(evento.fecha_fin);
  if (evento.fecha_inicio === evento.fecha_fin) {
    return String(a.dia);
  }
  return a.mes === b.mes ? a.dia + "–" + b.dia : a.dia + " " + EV_MESES_CORTOS[a.mes] + " – " + b.dia;
}

/** Fallback de imágenes: si una portada falla, se usa la imagen curatorial de respaldo. */
document.addEventListener(
  "error",
  function (event) {
    const img = event.target;
    if (img && img.tagName === "IMG" && img.classList.contains("evento-tarjeta__img") && img.src !== IMAGEN_RESPALDO_MUSEO) {
      img.src = IMAGEN_RESPALDO_MUSEO;
    }
  },
  true
);

/* =====================================================================
   RENDERIZADO
   ===================================================================== */

/**
 * renderizarEventos(lista)
 * Dibuja la cartelera: cada tarjeta muestra imagen, fecha en dorado, categoría,
 * título, lugar, precio de entrada y descripción.
 */
function renderizarEventos(lista) {
  const $grilla = $("#listaEventos");
  const $sinResultados = $("#eventosSinResultados");

  $grilla.empty();
  $("#contadorEventos").text(lista.length + (lista.length === 1 ? " evento programado" : " eventos programados"));

  if (lista.length === 0) {
    $sinResultados.removeClass("hidden").hide().fadeIn(250);
    return;
  }
  $sinResultados.addClass("hidden");

  let html = "";
  lista.forEach(function (ev) {
    const mes = EV_MESES_CORTOS[evPartesFecha(ev.fecha_inicio).mes];
    html +=
      '<article class="evento-tarjeta">' +
        '<div class="evento-tarjeta__marco">' +
          '<img class="evento-tarjeta__img" src="' + evEscaparHTML(ev.imagen_url) + '" alt="' + evEscaparHTML(ev.titulo) + '" loading="lazy" onerror="this.onerror=null;this.src=IMAGEN_RESPALDO_MUSEO;">' +
          // Sello de fecha destacado en dorado
          '<div class="evento-tarjeta__fecha">' +
            '<span class="evento-tarjeta__dias">' + evEscaparHTML(evRangoDias(ev)) + "</span>" +
            '<span class="evento-tarjeta__mes">' + mes + "</span>" +
          "</div>" +
        "</div>" +
        '<div class="evento-tarjeta__cuerpo">' +
          '<p class="evento-tarjeta__categoria">' + evEscaparHTML(ev.categoria_evento) + "</p>" +
          '<h2 class="evento-tarjeta__titulo">' + evEscaparHTML(ev.titulo) + "</h2>" +
          '<p class="evento-tarjeta__fecha-texto"><i class="bi bi-calendar3"></i> ' + evEscaparHTML(evTextoFecha(ev)) + "</p>" +
          '<p class="evento-tarjeta__descripcion">' + evEscaparHTML(ev.descripcion) + "</p>" +
          '<ul class="evento-tarjeta__datos">' +
            '<li><i class="bi bi-geo-alt"></i><span>' + evEscaparHTML(ev.lugar) + " &middot; " + evEscaparHTML(ev.departamento) + "</span></li>" +
            '<li><i class="bi bi-ticket-perforated"></i><span>' + evEscaparHTML(ev.precio_entrada) + "</span></li>" +
          "</ul>" +
        "</div>" +
      "</article>";
  });

  $grilla.html(html).hide().fadeIn(300);
}

/**
 * cargarSelectoresEventos()
 * Llena los filtros con los departamentos y categorías únicos de los eventos.
 */
function cargarSelectoresEventos() {
  const departamentos = [];
  const categorias = [];

  evEventos.forEach(function (ev) {
    if (departamentos.indexOf(ev.departamento) === -1) {
      departamentos.push(ev.departamento);
    }
    if (categorias.indexOf(ev.categoria_evento) === -1) {
      categorias.push(ev.categoria_evento);
    }
  });

  departamentos.sort();
  categorias.sort();

  departamentos.forEach(function (d) {
    $("#filtroDepartamentoEvento").append('<option value="' + evEscaparHTML(d) + '">' + evEscaparHTML(d) + "</option>");
  });
  categorias.forEach(function (c) {
    $("#filtroCategoriaEvento").append('<option value="' + evEscaparHTML(c) + '">' + evEscaparHTML(c) + "</option>");
  });
}

/**
 * mostrarEsqueletoEventos()
 * Dibuja 3 tarjetas fantasma sobrias (estilo Louvre) mientras llegan los
 * eventos desde Supabase, evitando saltos bruscos de diseño.
 */
function mostrarEsqueletoEventos() {
  const $grilla = $("#listaEventos");
  $("#eventosEstado").addClass("hidden");
  $("#eventosSinResultados").addClass("hidden");
  $("#contadorEventos").text("Cargando agenda...");

  let html = "";
  for (let i = 0; i < 3; i++) {
    html +=
      '<article class="evento-tarjeta animate-pulse" aria-hidden="true">' +
        '<div class="evento-tarjeta__marco bg-[#E5E0D8]"></div>' +
        '<div class="evento-tarjeta__cuerpo space-y-3">' +
          '<div class="h-3 w-1/3 bg-[#E5E0D8]"></div>' +
          '<div class="h-6 w-3/4 bg-[#E5E0D8]"></div>' +
          '<div class="h-3 w-1/2 bg-[#FAF8F5]"></div>' +
          '<div class="h-4 w-full bg-[#FAF8F5]"></div>' +
          '<div class="h-4 w-5/6 bg-[#FAF8F5]"></div>' +
        "</div>" +
      "</article>";
  }
  $grilla.html(html);
}

/**
 * ordenarEventos(lista, criterio)
 * Ordena una copia de la lista filtrada sin alterar evEventos.
 * Criterios: "fecha-asc", "fecha-desc", "titulo-asc", "departamento-asc".
 */
function ordenarEventos(lista, criterio) {
  const copia = lista.slice();

  if (criterio === "fecha-desc") {
    copia.sort(function (a, b) {
      return String(b.fecha_inicio || "").localeCompare(String(a.fecha_inicio || ""));
    });
  } else if (criterio === "titulo-asc") {
    copia.sort(function (a, b) {
      return String(a.titulo || "").localeCompare(String(b.titulo || ""), "es", { sensitivity: "base" });
    });
  } else if (criterio === "departamento-asc") {
    copia.sort(function (a, b) {
      return String(a.departamento || "").localeCompare(String(b.departamento || ""), "es", { sensitivity: "base" });
    });
  } else {
    // Predeterminado: fecha más próxima primero
    copia.sort(function (a, b) {
      return String(a.fecha_inicio || "").localeCompare(String(b.fecha_inicio || ""));
    });
  }

  return copia;
}

/**
 * renderizarResumenFiltrosEventos()
 * Muestra chips interactivos en #resumenFiltrosEventos para departamento,
 * categoría y criterio de orden (cuando es distinto de "fecha-asc").
 */
function renderizarResumenFiltrosEventos() {
  const $contenedor = $("#resumenFiltrosEventos");
  if ($contenedor.length === 0) {
    return;
  }

  const selectDepto = document.getElementById("filtroDepartamentoEvento");
  const selectCat = document.getElementById("filtroCategoriaEvento");
  const selectOrden = document.getElementById("ordenEventos");

  const chips = [];
  if (selectDepto && selectDepto.value !== "") {
    chips.push({ tipo: "departamento", etiqueta: "Departamento", valor: selectDepto.value });
  }
  if (selectCat && selectCat.value !== "") {
    chips.push({ tipo: "categoria", etiqueta: "Categoría", valor: selectCat.value });
  }
  if (selectOrden && selectOrden.value !== "" && selectOrden.value !== "fecha-asc") {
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
        '<span><strong>' + chip.etiqueta + ":</strong> " + evEscaparHTML(chip.valor) + "</span>" +
        '<button type="button" class="chip-filtro-activo__quitar" data-filtro-evento="' + chip.tipo + '" ' +
                'aria-label="Quitar filtro ' + chip.etiqueta + '">' +
          '<i class="bi bi-x" aria-hidden="true"></i>' +
        "</button>" +
      "</span>"
    );
  });
}

/** filtrarEventos(): aplica filtros combinados, ordenamiento y chips activos. */
function filtrarEventos() {
  const departamento = document.getElementById("filtroDepartamentoEvento").value;
  const categoria = document.getElementById("filtroCategoriaEvento").value;
  const selectOrden = document.getElementById("ordenEventos");
  const criterioOrden = selectOrden ? selectOrden.value : "fecha-asc";

  const filtrados = evEventos.filter(function (ev) {
    const okDepartamento = departamento === "" || ev.departamento === departamento;
    const okCategoria = categoria === "" || ev.categoria_evento === categoria;
    return okDepartamento && okCategoria;
  });

  const ordenados = ordenarEventos(filtrados, criterioOrden);
  renderizarEventos(ordenados);
  renderizarResumenFiltrosEventos();
}

/* =====================================================================
   INICIALIZACIÓN
   ===================================================================== */

async function inicializarEventos() {
  const selectDepto = document.getElementById("filtroDepartamentoEvento");
  const selectCat = document.getElementById("filtroCategoriaEvento");
  const selectOrden = document.getElementById("ordenEventos");
  const contenedorChips = document.getElementById("resumenFiltrosEventos");

  // Eventos de filtros y ordenamiento (JavaScript nativo)
  selectDepto.addEventListener("change", filtrarEventos);
  selectCat.addEventListener("change", filtrarEventos);
  if (selectOrden) {
    selectOrden.addEventListener("change", filtrarEventos);
  }

  // Quitar filtro individual desde su chip
  if (contenedorChips) {
    contenedorChips.addEventListener("click", function (event) {
      const btnQuitar = event.target.closest(".chip-filtro-activo__quitar");
      if (!btnQuitar) {
        return;
      }
      const tipo = btnQuitar.getAttribute("data-filtro-evento");
      if (tipo === "departamento") {
        selectDepto.value = "";
      } else if (tipo === "categoria") {
        selectCat.value = "";
      } else if (tipo === "orden" && selectOrden) {
        selectOrden.value = "fecha-asc";
      }
      filtrarEventos();
    });
  }

  document.getElementById("btnLimpiarFiltrosEventos").addEventListener("click", function () {
    selectDepto.value = "";
    selectCat.value = "";
    if (selectOrden) {
      selectOrden.value = "fecha-asc";
    }
    filtrarEventos();
  });

  // Mostramos esqueleto de carga estilo Louvre mientras consultamos Supabase
  mostrarEsqueletoEventos();

  try {
    evEventos = await obtenerEventosSupabase();
  } catch (error) {
    console.error("eventos.js: error al cargar eventos", error);
    $("#listaEventos").empty();
    $("#contadorEventos").text("No disponible");
    $("#eventosEstado")
      .removeClass("hidden")
      .html('<i class="bi bi-wifi-off"></i><p>No se pudo cargar la agenda. Revisa tu conexión e inténtalo de nuevo.</p>');
    return;
  }

  $("#eventosEstado").addClass("hidden");
  cargarSelectoresEventos();
  filtrarEventos();
}

document.addEventListener("DOMContentLoaded", inicializarEventos);
