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

// ID del evento actualmente abierto en #modalEvento
let evModalActualId = null;

// Claves de localStorage (recorrido de eventos aislado por usuario)
const EV_CLAVE_SESION = "sesion_raices";
const EV_CLAVE_ARTICULOS = "mi_recorrido_bolivia";
const EV_CLAVE_EVENTOS = "mi_recorrido_eventos";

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
   MI RECORRIDO DE EVENTOS (localStorage por usuario + modal #modalEvento)
   ===================================================================== */

/** evLeerSesion(): devuelve el objeto usuario de "sesion_raices" o null. */
function evLeerSesion() {
  try {
    const cruda = localStorage.getItem(EV_CLAVE_SESION);
    return cruda ? JSON.parse(cruda) : null;
  } catch (error) {
    return null;
  }
}

/** evObtenerClaveEventos(): clave exclusiva del usuario ("mi_recorrido_eventos_<id>"). */
function evObtenerClaveEventos() {
  const sesion = evLeerSesion();
  return sesion && sesion.id ? EV_CLAVE_EVENTOS + "_" + sesion.id : null;
}

/** evObtenerEventosGuardados(): devuelve los IDs de eventos guardados del usuario activo (o [] sin sesión). */
function evObtenerEventosGuardados() {
  const clave = evObtenerClaveEventos();
  if (!clave) {
    return [];
  }
  try {
    const lista = JSON.parse(localStorage.getItem(clave) || "[]");
    return Array.isArray(lista) ? lista : [];
  } catch (error) {
    return [];
  }
}

/** evGuardarEventosEnStorage(listaIds): persiste la lista en localStorage solo si hay sesión. */
function evGuardarEventosEnStorage(listaIds) {
  const clave = evObtenerClaveEventos();
  if (!clave) {
    return false;
  }
  localStorage.setItem(clave, JSON.stringify(listaIds));
  return true;
}

/** evEstaEnRecorrido(idEvento): true si el evento está guardado para el usuario activo. */
function evEstaEnRecorrido(idEvento) {
  const idNum = Number(idEvento);
  return evObtenerEventosGuardados().some(function (id) {
    return Number(id) === idNum;
  });
}

/** evMostrarAlerta(mensaje, esHTML): muestra notificación flotante estilo Louvre en #alertaSistema. */
function evMostrarAlerta(mensaje, esHTML) {
  const $alerta = $("#alertaSistema").stop(true, true);
  if (esHTML) {
    $alerta.html(mensaje);
  } else {
    $alerta.text(mensaje);
  }
  $alerta.fadeIn(250).delay(esHTML ? 3200 : 2400).fadeOut(400);
}

/** evMostrarAlertaRequiereSesion(): pide iniciar sesión con enlace rápido a ../login/index.html. */
function evMostrarAlertaRequiereSesion() {
  const html =
    '<span>Inicia sesión para guardar eventos en tu recorrido cultural.</span>' +
    '<a href="../login/index.html" class="underline text-[#C5A059] font-semibold ml-2 hover:text-white transition">Iniciar sesión</a>';
  evMostrarAlerta(html, true);
}

/** evActualizarContadorTotalNavbar(): actualiza #contadorRecorrido sumando artículos + eventos del usuario. */
function evActualizarContadorTotalNavbar() {
  const sesion = evLeerSesion();
  if (!sesion || !sesion.id) {
    $("#contadorRecorrido").text(0);
    return;
  }

  let totalArticulos = 0;
  try {
    const crudoArt =
      localStorage.getItem(EV_CLAVE_ARTICULOS + "_" + sesion.id) ??
      localStorage.getItem(EV_CLAVE_ARTICULOS) ??
      "[]";
    const listaArt = JSON.parse(crudoArt);
    totalArticulos = Array.isArray(listaArt) ? listaArt.length : 0;
  } catch (error) {
    totalArticulos = 0;
  }

  const totalEventos = evObtenerEventosGuardados().length;
  $("#contadorRecorrido").text(totalArticulos + totalEventos);
}

/** sincronizarBotonesEventos(): actualiza todas las tarjetas .btn-guardar-evento según localStorage. */
function sincronizarBotonesEventos() {
  $(".btn-guardar-evento").each(function () {
    const $btn = $(this);
    const idEv = Number($btn.attr("data-id"));
    const guardado = evEstaEnRecorrido(idEv);

    if (guardado) {
      $btn
        .addClass("guardado")
        .attr("aria-pressed", "true")
        .attr("title", "Quitar evento de Mi Recorrido Cultural")
        .html('<i class="bi bi-bookmark-check-fill" aria-hidden="true"></i> Quitar');
    } else {
      $btn
        .removeClass("guardado")
        .attr("aria-pressed", "false")
        .attr("title", "Guardar evento en Mi Recorrido Cultural")
        .html('<i class="bi bi-bookmark-plus" aria-hidden="true"></i> Guardar');
    }
  });
}

/** sincronizarBotonModalEvento(idEvento, animar): actualiza #btnModalEventoRecorrido y anima pulso al guardar. */
function sincronizarBotonModalEvento(idEvento, animar) {
  const $btn = $("#btnModalEventoRecorrido");
  if ($btn.length === 0) {
    return;
  }

  const guardado = evEstaEnRecorrido(idEvento);
  if (guardado) {
    $btn
      .addClass("guardado")
      .attr("aria-pressed", "true")
      .attr("title", "Quitar evento de Mi Recorrido Cultural")
      .attr("aria-label", "Quitar evento de Mi Recorrido Cultural")
      .html('<i class="bi bi-bookmark-check-fill" aria-hidden="true"></i>');

    if (animar) {
      $btn.removeClass("animar-pulso");
      void $btn[0].offsetWidth;
      $btn.addClass("animar-pulso");
      setTimeout(function () {
        $btn.removeClass("animar-pulso");
      }, 460);
    }
  } else {
    $btn
      .removeClass("guardado animar-pulso")
      .attr("aria-pressed", "false")
      .attr("title", "Guardar evento en Mi Recorrido Cultural")
      .attr("aria-label", "Guardar evento en Mi Recorrido Cultural")
      .html('<i class="bi bi-bookmark-plus" aria-hidden="true"></i>');
  }
}

/** alternarEventoRecorrido(idEvento): guarda o quita el evento (solo con sesión activa). */
function alternarEventoRecorrido(idEvento) {
  if (!evLeerSesion()) {
    evMostrarAlertaRequiereSesion();
    return false;
  }

  const idNum = Number(idEvento);
  const lista = evObtenerEventosGuardados();
  const evento = evEventos.find(function (e) { return Number(e.id) === idNum; });
  const yaExiste = lista.some(function (id) { return Number(id) === idNum; });

  if (yaExiste) {
    const nueva = lista.filter(function (id) { return Number(id) !== idNum; });
    evGuardarEventosEnStorage(nueva);
    evActualizarContadorTotalNavbar();
    sincronizarBotonesEventos();
    if (evModalActualId === idNum) {
      sincronizarBotonModalEvento(idNum, false);
    }
    evMostrarAlerta("Evento retirado de tu Recorrido Cultural.");
    return false;
  }

  lista.push(idNum);
  evGuardarEventosEnStorage(lista);
  evActualizarContadorTotalNavbar();
  sincronizarBotonesEventos();
  if (evModalActualId === idNum) {
    sincronizarBotonModalEvento(idNum, false);
  }
  evMostrarAlerta(
    evento ? "«" + evento.titulo + "» añadido a Mi Recorrido Cultural." : "Evento añadido a Mi Recorrido Cultural."
  );
  return true;
}

/** abrirModalEvento(idEvento): rellena #modalEvento y lo muestra con jQuery .fadeIn(250). */
function abrirModalEvento(idEvento) {
  const idNum = Number(idEvento);
  const evento = evEventos.find(function (e) { return Number(e.id) === idNum; });
  if (!evento) {
    return;
  }

  evModalActualId = idNum;

  $("#modalEventoImagen")
    .attr("src", evento.imagen_url || IMAGEN_RESPALDO_MUSEO)
    .attr("alt", evento.titulo);
  $("#modalEventoCategoria").text(evento.categoria_evento);
  $("#modalEventoTitulo").text(evento.titulo);
  $("#modalEventoFecha").text(evTextoFecha(evento));
  $("#modalEventoLugar").text(evento.lugar + " · " + evento.departamento);
  $("#modalEventoPrecio").text(evento.precio_entrada);
  $("#modalEventoDescripcion").text(evento.descripcion);

  sincronizarBotonModalEvento(idNum, false);

  $("#modalEvento")
    .attr("aria-hidden", "false")
    .addClass("abierto")
    .css("display", "flex")
    .hide()
    .fadeIn(250);
}

/** cerrarModalEvento(): oculta #modalEvento suavemente con jQuery .fadeOut(). */
function cerrarModalEvento() {
  const $modal = $("#modalEvento");
  if (!$modal.is(":visible")) {
    return;
  }
  $modal.fadeOut(200, function () {
    $(this).removeClass("abierto").attr("aria-hidden", "true");
  });
  evModalActualId = null;
}

/* =====================================================================
   RENDERIZADO
   ===================================================================== */

/**
 * renderizarEventos(lista)
 * Dibuja la cartelera: cada tarjeta muestra imagen, fecha en dorado, categoría,
 * título, lugar, precio de entrada, descripción y botón Guardar / Quitar.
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
    const guardado = evEstaEnRecorrido(ev.id);
    const claseGuardado = guardado ? " guardado" : "";
    const iconoGuardado = guardado ? "bi-bookmark-check-fill" : "bi-bookmark-plus";
    const textoGuardado = guardado ? "Quitar" : "Guardar";
    const tituloGuardado = guardado ? "Quitar evento de Mi Recorrido Cultural" : "Guardar evento en Mi Recorrido Cultural";

    html +=
      '<article class="evento-tarjeta" data-id="' + ev.id + '" tabindex="0" aria-label="Ver detalles de ' + evEscaparHTML(ev.titulo) + '">' +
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
          '<div class="evento-tarjeta__acciones">' +
            '<button type="button" class="btn-guardar-evento' + claseGuardado + ' btn-contorno !text-[#1A1A1A] !border-[#1A1A1A] hover:!bg-[#0F0F0F] hover:!text-[#C5A059]" data-id="' + ev.id + '" title="' + tituloGuardado + '" aria-pressed="' + (guardado ? "true" : "false") + '">' +
              '<i class="bi ' + iconoGuardado + '" aria-hidden="true"></i> ' + textoGuardado +
            "</button>" +
          "</div>" +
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

  // Delegación nativa en la cartelera: botón Guardar/Quitar o abrir #modalEvento
  const listaEventosEl = document.getElementById("listaEventos");
  if (listaEventosEl) {
    listaEventosEl.addEventListener("click", function (event) {
      const btnGuardar = event.target.closest(".btn-guardar-evento");
      if (btnGuardar) {
        event.stopPropagation();
        alternarEventoRecorrido(btnGuardar.dataset.id);
        return;
      }

      const tarjeta = event.target.closest(".evento-tarjeta");
      if (tarjeta && tarjeta.dataset.id) {
        abrirModalEvento(tarjeta.dataset.id);
      }
    });

    listaEventosEl.addEventListener("keydown", function (event) {
      if (event.target.closest(".btn-guardar-evento")) {
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        const tarjeta = event.target.closest(".evento-tarjeta");
        if (tarjeta && tarjeta.dataset.id) {
          event.preventDefault();
          abrirModalEvento(tarjeta.dataset.id);
        }
      }
    });
  }

  // Controles de #modalEvento: marcador, cierre X, clic fuera y tecla Escape
  const modalEvento = document.getElementById("modalEvento");
  const btnModalEvRec = document.getElementById("btnModalEventoRecorrido");
  const btnCerrarEv = document.getElementById("btnCerrarModalEvento");

  if (btnModalEvRec) {
    btnModalEvRec.addEventListener("click", function () {
      if (evModalActualId === null) {
        return;
      }
      const quedoGuardado = alternarEventoRecorrido(evModalActualId);
      sincronizarBotonModalEvento(evModalActualId, quedoGuardado);
    });
  }
  if (btnCerrarEv) {
    btnCerrarEv.addEventListener("click", cerrarModalEvento);
  }
  if (modalEvento) {
    modalEvento.addEventListener("click", function (event) {
      if (event.target === modalEvento) {
        cerrarModalEvento();
      }
    });
  }
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      cerrarModalEvento();
    }
  });

  // Al cerrar sesión desde el navbar, devolvemos botones a "GUARDAR" y contador a 0
  document.addEventListener("click", function (event) {
    if (event.target.closest("#btnCerrarSesion")) {
      setTimeout(function () {
        sincronizarBotonesEventos();
        if (evModalActualId !== null) {
          sincronizarBotonModalEvento(evModalActualId, false);
        }
        evActualizarContadorTotalNavbar();
      }, 0);
    }
  });

  // Sincronizamos el contador total cuando layout.js termine de inyectar el navbar
  document.addEventListener("layout:listo", evActualizarContadorTotalNavbar);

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
