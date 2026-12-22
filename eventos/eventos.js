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

    // Controles exclusivos del administrador: insignia OCULTO y botón Editar (solo si esAdminActivo())
    const esAdmin = esAdminActivo();
    const estaOculto = ev.publicado === false;
    const htmlInsigniaOculto = esAdmin && estaOculto
      ? '<span class="insignia-oculto" title="Este evento está desactivado y no es visible para el público"><i class="bi bi-eye-slash" aria-hidden="true"></i> Oculto</span>'
      : "";
    const htmlBotonEditar = esAdmin
      ? '<button type="button" class="btn-editar-evento solo-admin btn-contorno" data-id="' + ev.id + '" aria-label="Editar evento ' + evEscaparHTML(ev.titulo) + '" title="Editar evento">' +
          '<i class="bi bi-pencil-square" aria-hidden="true"></i>' +
        "</button>"
      : "";

    html +=
      '<article class="evento-tarjeta' + (esAdmin && estaOculto ? " evento-tarjeta--oculto" : "") + '" data-id="' + ev.id + '" tabindex="0" aria-label="Ver detalles de ' + evEscaparHTML(ev.titulo) + '">' +
        '<div class="evento-tarjeta__marco">' +
          htmlInsigniaOculto +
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
            htmlBotonEditar +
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

  // Conservamos la selección actual y reiniciamos las opciones (se invoca también tras guardar)
  const $selDepto = $("#filtroDepartamentoEvento");
  const $selCat = $("#filtroCategoriaEvento");
  const deptoPrevio = $selDepto.val();
  const catPrevia = $selCat.val();
  $selDepto.html('<option value="">Todos los departamentos</option>');
  $selCat.html('<option value="">Todas las categorías</option>');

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

  // Restauramos la selección previa si todavía existe
  $selDepto.val(departamentos.indexOf(deptoPrevio) !== -1 ? deptoPrevio : "");
  $selCat.val(categorias.indexOf(catPrevia) !== -1 ? catPrevia : "");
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

  // Delegación nativa en la cartelera: botón Editar (admin), Guardar/Quitar o abrir #modalEvento
  const listaEventosEl = document.getElementById("listaEventos");
  if (listaEventosEl) {
    listaEventosEl.addEventListener("click", function (event) {
      const btnEditar = event.target.closest(".btn-editar-evento");
      if (btnEditar) {
        event.stopPropagation();
        abrirModalFormEvento(btnEditar.dataset.id);
        return;
      }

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
      if (event.target.closest(".btn-guardar-evento, .btn-editar-evento")) {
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

  // Controles de #modalEvento: editar (admin), marcador, cierre X, clic fuera y tecla Escape
  const modalEvento = document.getElementById("modalEvento");
  const btnModalEvEditar = document.getElementById("btnModalEventoEditar");
  const btnModalEvRec = document.getElementById("btnModalEventoRecorrido");
  const btnCerrarEv = document.getElementById("btnCerrarModalEvento");

  if (btnModalEvEditar) {
    btnModalEvEditar.addEventListener("click", function () {
      if (evModalActualId !== null) {
        abrirModalFormEvento(evModalActualId);
      }
    });
  }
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
      cerrarModalFormEvento();
      cerrarModalEvento();
    }
  });

  // Eventos del formulario administrativo de eventos (#modalFormEvento)
  inicializarAdminEventos();

  // Al cerrar sesión: ocultamos botones admin, devolvemos botones a "GUARDAR" y recargamos solo publicados
  document.addEventListener("sesion:cerrada", function () {
    cerrarModalFormEvento();
    sincronizarBotonesEventos();
    if (evModalActualId !== null) {
      sincronizarBotonModalEvento(evModalActualId, false);
    }
    evActualizarContadorTotalNavbar();
    recargarEventosDesdeSupabase();
  });

  // Sincronizamos el contador total cuando layout.js termine de inyectar el navbar
  document.addEventListener("layout:listo", evActualizarContadorTotalNavbar);

  // Mostramos esqueleto de carga estilo Louvre mientras consultamos Supabase
  await recargarEventosDesdeSupabase();
}

/* =====================================================================
   GESTIÓN ADMINISTRATIVA DE EVENTOS (crear, editar, desactivar/reactivar)
   Visible y ejecutable únicamente cuando esAdminActivo() es true.
   ===================================================================== */

// ID del evento en edición (null = creando un evento nuevo)
let evEditandoId = null;

/** evRellenarSugerenciasAdmin(): llena los datalist de categorías y departamentos. */
function evRellenarSugerenciasAdmin() {
  const deptos = [];
  const cats = [];
  evEventos.forEach(function (ev) {
    if (ev.departamento && deptos.indexOf(ev.departamento) === -1) deptos.push(ev.departamento);
    if (ev.categoria_evento && cats.indexOf(ev.categoria_evento) === -1) cats.push(ev.categoria_evento);
  });
  deptos.sort();
  cats.sort();
  $("#listaDepartamentosEvento").html(
    deptos.map(function (d) { return '<option value="' + evEscaparHTML(d) + '">'; }).join("")
  );
  $("#listaCategoriasEvento").html(
    cats.map(function (c) { return '<option value="' + evEscaparHTML(c) + '">'; }).join("")
  );
}

/** evActualizarPreviaImagen(): muestra la vista previa si la URL es válida. */
function evActualizarPreviaImagen() {
  const url = (document.getElementById("evImagen").value || "").trim();
  const $previa = $("#evImagenPrevia");
  if (typeof esUrlImagenValidaAdmin === "function" && esUrlImagenValidaAdmin(url)) {
    $previa.attr("src", url).removeClass("hidden");
  } else {
    $previa.addClass("hidden").attr("src", "");
  }
}

/** evMostrarMensajeForm(texto): muestra errores de validación con .fadeIn(). */
function evMostrarMensajeForm(texto) {
  const $msg = $("#mensajeFormEvento");
  if (!texto) {
    $msg.text("");
    return;
  }
  $msg.stop(true, true).hide().text(texto).fadeIn(200);
}

/** recargarEventosDesdeSupabase(): consulta events (incluyendo ocultos solo si es admin). */
async function recargarEventosDesdeSupabase() {
  mostrarEsqueletoEventos();

  try {
    const incluirOcultos = typeof esAdminActivo === "function" && esAdminActivo();
    evEventos = await obtenerEventosSupabase(incluirOcultos);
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
  evRellenarSugerenciasAdmin();
  filtrarEventos();
}

/** abrirModalFormEvento(idEvento): abre #modalFormEvento para crear (null) o editar. */
function abrirModalFormEvento(idEvento) {
  if (typeof esAdminActivo !== "function" || !esAdminActivo()) {
    return;
  }

  // Si estaba abierto el modal de detalle, lo cerramos primero
  cerrarModalEvento();

  const form = document.getElementById("formEvento");
  if (form) {
    form.reset();
  }
  evMostrarMensajeForm("");
  $("#btnGuardarEvento").prop("disabled", false).text("Guardar evento");

  const $btnDesactivar = $("#btnDesactivarEvento");

  if (idEvento !== null && idEvento !== undefined) {
    const evento = evEventos.find(function (e) { return Number(e.id) === Number(idEvento); });
    if (!evento) {
      return;
    }
    evEditandoId = Number(evento.id);
    $("#tituloFormEvento").text("Editar evento");
    $("#evTitulo").val(evento.titulo || "");
    $("#evSlug").val(evento.slug || "");
    $("#evCategoria").val(evento.categoria_evento || "");
    $("#evDepartamento").val(evento.departamento || "");
    $("#evLugar").val(evento.lugar || "");
    $("#evFechaInicio").val(evento.fecha_inicio || "");
    $("#evFechaFin").val(evento.fecha_fin || "");
    $("#evPrecio").val(evento.precio_entrada || "");
    $("#evImagen").val(evento.imagen_url || "");
    $("#evDescripcion").val(evento.descripcion || "");

    // Botón Desactivar / Reactivar según el estado actual de `publicado`
    const estaOculto = evento.publicado === false;
    $btnDesactivar
      .removeClass("hidden")
      .toggleClass("form-admin__desactivar--reactivar", estaOculto)
      .text(estaOculto ? "Reactivar" : "Desactivar");
  } else {
    evEditandoId = null;
    $("#tituloFormEvento").text("Nuevo evento");
    $btnDesactivar.addClass("hidden").removeClass("form-admin__desactivar--reactivar");
  }

  evActualizarPreviaImagen();

  $("#modalFormEvento")
    .attr("aria-hidden", "false")
    .addClass("abierto")
    .css("display", "flex")
    .hide()
    .fadeIn(220);

  document.getElementById("evTitulo").focus();
}

/** cerrarModalFormEvento(): cierra #modalFormEvento con .fadeOut(). */
function cerrarModalFormEvento() {
  const $modal = $("#modalFormEvento");
  if ($modal.length === 0 || !$modal.is(":visible")) {
    return;
  }
  $modal.stop(true, true).fadeOut(180, function () {
    $(this).removeClass("abierto").attr("aria-hidden", "true");
  });
  evEditandoId = null;
}

/** manejarSubmitFormEvento(event): valida y ejecuta INSERT o UPDATE en `events`. */
async function manejarSubmitFormEvento(event) {
  event.preventDefault();
  if (typeof esAdminActivo !== "function" || !esAdminActivo()) {
    cerrarModalFormEvento();
    return;
  }

  const titulo = document.getElementById("evTitulo").value.trim();
  const slugCrudo = document.getElementById("evSlug").value.trim();
  const slug = generarSlugAdmin(slugCrudo || titulo);
  const categoria = document.getElementById("evCategoria").value.trim();
  const departamento = document.getElementById("evDepartamento").value.trim();
  const lugar = document.getElementById("evLugar").value.trim();
  const fechaInicio = document.getElementById("evFechaInicio").value;
  const fechaFin = document.getElementById("evFechaFin").value;
  const precio = document.getElementById("evPrecio").value.trim();
  const imagenUrl = document.getElementById("evImagen").value.trim();
  const descripcion = document.getElementById("evDescripcion").value.trim();

  if (!titulo || !categoria || !departamento || !lugar || !fechaInicio || !fechaFin || !precio || !imagenUrl || !descripcion) {
    evMostrarMensajeForm("Completa todos los campos obligatorios marcados con *.");
    return;
  }
  if (!slug) {
    evMostrarMensajeForm("Ingresa un título o slug válido (letras o números).");
    return;
  }
  if (fechaFin < fechaInicio) {
    evMostrarMensajeForm("La fecha de fin no puede ser anterior a la fecha de inicio.");
    return;
  }
  if (!esUrlImagenValidaAdmin(imagenUrl)) {
    evMostrarMensajeForm("Ingresa una URL de imagen válida que comience con http:// o https://.");
    return;
  }

  const payload = {
    titulo: titulo,
    slug: slug,
    categoria_evento: categoria,
    departamento: departamento,
    lugar: lugar,
    fecha_inicio: fechaInicio,
    fecha_fin: fechaFin,
    precio_entrada: precio,
    imagen_url: imagenUrl,
    descripcion: descripcion
  };
  if (evEditandoId === null) {
    payload.publicado = true;
  }

  const $btn = $("#btnGuardarEvento");
  $btn.prop("disabled", true).text("Guardando...");
  evMostrarMensajeForm("");

  try {
    await guardarEventoSupabase(evEditandoId, payload);
  } catch (error) {
    console.error("eventos.js: error al guardar evento", error);
    evMostrarMensajeForm(
      esErrorDuplicadoSupabase(error)
        ? "Ya existe un evento con ese slug. Escribe un slug diferente."
        : "No se pudo guardar el evento. Revisa tu conexión e inténtalo de nuevo."
    );
    $btn.prop("disabled", false).text("Guardar evento");
    return;
  }

  const fueEdicion = evEditandoId !== null;
  cerrarModalFormEvento();
  evMostrarAlerta(fueEdicion ? "Evento actualizado correctamente." : "Nuevo evento creado correctamente.");
  await recargarEventosDesdeSupabase();
}

/** manejarTogglePublicadoEvento(): desactiva (publicado=false) o reactiva (true) el evento. */
async function manejarTogglePublicadoEvento() {
  if (evEditandoId === null || typeof esAdminActivo !== "function" || !esAdminActivo()) {
    return;
  }
  const evento = evEventos.find(function (e) { return Number(e.id) === evEditandoId; });
  if (!evento) {
    return;
  }

  const nuevoEstado = evento.publicado === false;
  const mensajeConfirm = nuevoEstado
    ? "¿Reactivar «" + evento.titulo + "» para que vuelva a ser visible al público?"
    : "¿Desactivar «" + evento.titulo + "»? Dejará de mostrarse a los visitantes.";
  if (!window.confirm(mensajeConfirm)) {
    return;
  }

  const $btn = $("#btnDesactivarEvento");
  $btn.prop("disabled", true);

  try {
    await cambiarPublicadoEventoSupabase(evEditandoId, nuevoEstado);
  } catch (error) {
    console.error("eventos.js: error al cambiar estado del evento", error);
    evMostrarMensajeForm("No se pudo actualizar el estado del evento.");
    $btn.prop("disabled", false);
    return;
  }

  $btn.prop("disabled", false);
  cerrarModalFormEvento();
  evMostrarAlerta(nuevoEstado ? "Evento reactivado y visible al público." : "Evento desactivado (oculto al público).");
  await recargarEventosDesdeSupabase();
}

/** inicializarAdminEventos(): vincula eventos nativos del modal #modalFormEvento. */
function inicializarAdminEventos() {
  const btnNuevo = document.getElementById("btnNuevoEvento");
  const formEvento = document.getElementById("formEvento");
  const modalForm = document.getElementById("modalFormEvento");
  const btnCerrar = document.getElementById("btnCerrarFormEvento");
  const btnCancelar = document.getElementById("btnCancelarFormEvento");
  const btnDesactivar = document.getElementById("btnDesactivarEvento");
  const inputImagen = document.getElementById("evImagen");

  if (btnNuevo) {
    btnNuevo.addEventListener("click", function () {
      abrirModalFormEvento(null);
    });
  }
  if (formEvento) {
    formEvento.addEventListener("submit", manejarSubmitFormEvento);
  }
  if (btnCerrar) {
    btnCerrar.addEventListener("click", cerrarModalFormEvento);
  }
  if (btnCancelar) {
    btnCancelar.addEventListener("click", cerrarModalFormEvento);
  }
  if (modalForm) {
    modalForm.addEventListener("click", function (event) {
      if (event.target === modalForm) {
        cerrarModalFormEvento();
      }
    });
  }
  if (btnDesactivar) {
    btnDesactivar.addEventListener("click", manejarTogglePublicadoEvento);
  }
  if (inputImagen) {
    inputImagen.addEventListener("input", evActualizarPreviaImagen);
  }
}

document.addEventListener("DOMContentLoaded", inicializarEventos);
