/* =====================================================================
   js/filtros-validacion.js — Sprint 2 (Jorge): ordenamiento del catálogo,
   resumen interactivo de filtros activos y validación estructurada
   Proyecto: Raíces y Hallazgos de Bolivia (UPDS — Diseño Web II)

   Regla híbrida (CONTEXT.md):
     - JavaScript Nativo (ES6): registro de eventos (addEventListener),
       filtrado/ordenamiento de arreglos (.filter(), .sort()), validación
       con expresiones regulares (RegExp) y lectura por ID.
     - jQuery ($): renderizado de chips en #resumenFiltrosActivos (.empty(),
       .append()), mensajes y estados visuales (.addClass(), .removeClass(),
       .text(), .fadeIn(), .fadeOut()).
   ===================================================================== */

/* =====================================================================
   1. UTILIDADES DE SEGURIDAD Y VALIDACIÓN
   ===================================================================== */

// Expresión regular para detectar caracteres no permitidos en el buscador
const REGEX_CARACTERES_INVALIDOS = /[^a-zA-Z0-9áéíóúÁÉÍÓÚüÜñÑ\s'’\-.,]/g;

// Expresión regular estándar para validar formato de correo electrónico
const REGEX_EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * escaparTextoFiltro(texto)
 * Escapa caracteres HTML al pintar chips de búsqueda del usuario.
 */
function escaparTextoFiltro(texto) {
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* =====================================================================
   2. CATÁLOGO (index.html): VALIDACIÓN DE BÚSQUEDA, ORDEN Y CHIPS
   ===================================================================== */

/**
 * validarEntradaBuscador()
 * Limpia espacios excesivos en #buscador y muestra un aviso claro con jQuery
 * en #avisoBuscador si el usuario ingresa símbolos no permitidos.
 */
function validarEntradaBuscador() {
  const inputBuscador = document.getElementById("buscador");
  if (!inputBuscador) {
    return;
  }

  const valorOriginal = inputBuscador.value;
  const $aviso = $("#avisoBuscador");

  // Detectamos caracteres no permitidos (como <, >, $, %, ;, etc.)
  const tieneInvalidos = REGEX_CARACTERES_INVALIDOS.test(valorOriginal);
  REGEX_CARACTERES_INVALIDOS.lastIndex = 0;

  // Detectamos múltiples espacios consecutivos (2 o más)
  const tieneEspaciosExcesivos = /\s{2,}/.test(valorOriginal);

  // Limpiamos caracteres inválidos y colapsamos espacios repetidos
  let valorLimpio = valorOriginal
    .replace(REGEX_CARACTERES_INVALIDOS, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^\s+/, "");

  if (valorLimpio !== valorOriginal) {
    inputBuscador.value = valorLimpio;
  }

  // Informamos al usuario con jQuery si hubo caracteres retirados o espacios corregidos
  if (tieneInvalidos) {
    $aviso
      .removeClass("hidden")
      .stop(true, true)
      .hide()
      .text("Se omitieron caracteres no válidos en la búsqueda. Usa solo letras, números o guiones.")
      .fadeIn(200);
  } else if (tieneEspaciosExcesivos) {
    $aviso
      .removeClass("hidden")
      .stop(true, true)
      .hide()
      .text("Se redujeron los espacios excesivos en el término de búsqueda.")
      .fadeIn(200);
  } else {
    $aviso.fadeOut(150, function () {
      $(this).addClass("hidden").text("");
    });
  }
}

/**
 * obtenerPiezasFiltradasActuales()
 * Filtra window.catalogoPiezasCache con JavaScript nativo aplicando a la vez
 * el buscador normalizado y los tres selectores de filtro.
 */
function obtenerPiezasFiltradasActuales() {
  const basePiezas = Array.isArray(window.catalogoPiezasCache)
    ? window.catalogoPiezasCache
    : [];

  const textoBuscado = document
    .getElementById("buscador")
    .value.trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
  const categoriaSeleccionada = document.getElementById("filtroCategoria").value;
  const departamentoSeleccionado = document.getElementById("filtroDepartamento").value;
  const etiquetaSeleccionada = document.getElementById("filtroEtiqueta").value;

  return basePiezas.filter(function (pieza) {
    const nombresEtiquetas = (pieza.etiquetas || [])
      .map(function (t) { return t.nombre; })
      .join(" ");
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
}

/**
 * ordenarCatalogoActual()
 * Toma las piezas filtradas de window.catalogoPiezasCache, las ordena según
 * el criterio seleccionado en #ordenCatalogo, llama a renderizarCatalogo()
 * y actualiza los chips de filtros activos.
 */
function ordenarCatalogoActual() {
  const selectOrden = document.getElementById("ordenCatalogo");
  if (!selectOrden || typeof renderizarCatalogo !== "function") {
    return;
  }

  // Copiamos el arreglo filtrado para no alterar el orden editorial original en caché
  const piezas = obtenerPiezasFiltradasActuales().slice();
  const criterio = selectOrden.value;

  // Ordenamiento nativo en español ignorando mayúsculas y tildes
  if (criterio === "titulo-asc") {
    piezas.sort(function (a, b) {
      return a.titulo.localeCompare(b.titulo, "es", { sensitivity: "base" });
    });
  } else if (criterio === "titulo-desc") {
    piezas.sort(function (a, b) {
      return b.titulo.localeCompare(a.titulo, "es", { sensitivity: "base" });
    });
  } else if (criterio === "departamento-asc") {
    piezas.sort(function (a, b) {
      return a.departamento.localeCompare(b.departamento, "es", { sensitivity: "base" }) ||
        a.titulo.localeCompare(b.titulo, "es", { sensitivity: "base" });
    });
  } else if (criterio === "sala-asc") {
    piezas.sort(function (a, b) {
      return (a.ubicacion_sala || a.categoria_nombre).localeCompare(
        b.ubicacion_sala || b.categoria_nombre,
        "es",
        { sensitivity: "base" }
      );
    });
  }

  renderizarCatalogo(piezas);
  actualizarResumenFiltros();
}

/**
 * actualizarResumenFiltros()
 * Dibuja con jQuery los chips de cada filtro activo en #resumenFiltrosActivos
 * (búsqueda, categoría, departamento, etiqueta y orden) con botón individual
 * para quitar cada criterio.
 */
function actualizarResumenFiltros() {
  const $contenedor = $("#resumenFiltrosActivos");
  if ($contenedor.length === 0) {
    return;
  }

  const inputBuscador = document.getElementById("buscador");
  const selectCategoria = document.getElementById("filtroCategoria");
  const selectDepartamento = document.getElementById("filtroDepartamento");
  const selectEtiqueta = document.getElementById("filtroEtiqueta");
  const selectOrden = document.getElementById("ordenCatalogo");

  const filtrosActivos = [];

  // 1) Búsqueda de texto
  const texto = inputBuscador ? inputBuscador.value.trim() : "";
  if (texto !== "") {
    filtrosActivos.push({ tipo: "buscador", etiqueta: "Búsqueda", valor: "«" + texto + "»" });
  }

  // 2) Categoría / Sala
  if (selectCategoria && selectCategoria.value !== "") {
    const textoOpcion = selectCategoria.options[selectCategoria.selectedIndex].text;
    filtrosActivos.push({ tipo: "categoria", etiqueta: "Sala", valor: textoOpcion });
  }

  // 3) Departamento
  if (selectDepartamento && selectDepartamento.value !== "") {
    filtrosActivos.push({
      tipo: "departamento",
      etiqueta: "Departamento",
      valor: selectDepartamento.value
    });
  }

  // 4) Etiqueta temática
  if (selectEtiqueta && selectEtiqueta.value !== "") {
    const textoTag = selectEtiqueta.options[selectEtiqueta.selectedIndex].text;
    filtrosActivos.push({ tipo: "etiqueta", etiqueta: "Etiqueta", valor: textoTag });
  }

  // 5) Ordenamiento distinto al editorial predeterminado
  if (selectOrden && selectOrden.value !== "") {
    const textoOrden = selectOrden.options[selectOrden.selectedIndex].text;
    filtrosActivos.push({ tipo: "orden", etiqueta: "Orden", valor: textoOrden });
  }

  // Si no hay filtros activos, ocultamos suavemente la barra de chips
  if (filtrosActivos.length === 0) {
    $contenedor.fadeOut(160, function () {
      $(this).addClass("hidden").empty();
    });
    return;
  }

  // Reconstruimos los chips con jQuery
  $contenedor.empty().append('<span class="resumen-filtros__etiqueta">Filtros activos:</span>');

  filtrosActivos.forEach(function (item) {
    const chipHTML =
      '<span class="chip-filtro-activo">' +
        '<span><strong>' + escaparTextoFiltro(item.etiqueta) + ":</strong> " + escaparTextoFiltro(item.valor) + "</span>" +
        '<button type="button" class="chip-filtro-activo__quitar" data-filtro="' + item.tipo + '" ' +
                'aria-label="Quitar filtro ' + escaparTextoFiltro(item.etiqueta) + '" title="Quitar filtro">' +
          '<i class="bi bi-x" aria-hidden="true"></i>' +
        "</button>" +
      "</span>";
    $contenedor.append(chipHTML);
  });

  if ($contenedor.hasClass("hidden") || !$contenedor.is(":visible")) {
    $contenedor.removeClass("hidden").hide().fadeIn(200);
  }
}

/**
 * quitarFiltroIndividual(tipoFiltro)
 * Limpia únicamente el filtro cuyo chip pulsó el visitante y vuelve a
 * ordenar/renderizar la colección.
 */
function quitarFiltroIndividual(tipoFiltro) {
  if (tipoFiltro === "buscador") {
    document.getElementById("buscador").value = "";
    $("#avisoBuscador").addClass("hidden").text("");
  } else if (tipoFiltro === "categoria") {
    document.getElementById("filtroCategoria").value = "";
  } else if (tipoFiltro === "departamento") {
    document.getElementById("filtroDepartamento").value = "";
  } else if (tipoFiltro === "etiqueta") {
    document.getElementById("filtroEtiqueta").value = "";
  } else if (tipoFiltro === "orden") {
    document.getElementById("ordenCatalogo").value = "";
  }

  ordenarCatalogoActual();
}

/* =====================================================================
   3. LOGIN (login/index.html): VALIDACIÓN ESTRUCTURADA POR CAMPO Y ESTADO
   ===================================================================== */

/**
 * mostrarEstadoMensajeLogin(tipo, texto)
 * Aplica los tres estados visuales diferenciados en #mensajeLogin:
 * "error", "advertencia" o "exito", con animación jQuery .fadeIn().
 */
function mostrarEstadoMensajeLogin(tipo, texto) {
  const $mensaje = $("#mensajeLogin");
  if ($mensaje.length === 0) {
    return;
  }

  // Limpiamos clases de estado anteriores (incluyendo clases de auth.js)
  $mensaje
    .removeClass("estado-error estado-advertencia estado-exito text-red-700 text-[#9E7B36] font-semibold");

  if (tipo === "error") {
    $mensaje.addClass("estado-error");
  } else if (tipo === "advertencia") {
    $mensaje.addClass("estado-advertencia");
  } else if (tipo === "exito") {
    $mensaje.addClass("estado-exito");
  }

  $mensaje.stop(true, true).hide().text(texto).fadeIn(220);
}

/**
 * mostrarErrorCampoLogin(idError, idInput, mensaje)
 * Muestra o limpia el mensaje de error puntual debajo de cada campo y
 * actualiza el estado visual .campo-invalido + aria-invalid.
 */
function mostrarErrorCampoLogin(idError, idInput, mensaje) {
  const $error = $("#" + idError);
  const $input = $("#" + idInput);

  if (mensaje) {
    $error.stop(true, true).hide().text(mensaje).fadeIn(180);
    $input.addClass("campo-invalido").attr("aria-invalid", "true");
  } else {
    $error.text("");
    $input.removeClass("campo-invalido").removeAttr("aria-invalid");
  }
}

/**
 * validarFormularioLogin(event)
 * Se registra en fase de CAPTURA en #formLogin para ejecutarse ANTES de
 * login/auth.js. Valida campos vacíos, formato de correo (RegExp) y
 * longitud mínima de contraseña antes de permitir la consulta a Supabase.
 */
function validarFormularioLogin(event) {
  const inputEmail = document.getElementById("loginEmail");
  const inputPassword = document.getElementById("loginPassword");
  if (!inputEmail || !inputPassword) {
    return;
  }

  const emailCrudo = inputEmail.value;
  const email = emailCrudo.trim().toLowerCase();
  const password = inputPassword.value.trim();

  // Normalizamos espacios accidentales en el campo de correo
  if (emailCrudo !== email && email !== "") {
    inputEmail.value = email;
  }

  // Limpiamos errores previos por campo
  mostrarErrorCampoLogin("errorLoginEmail", "loginEmail", "");
  mostrarErrorCampoLogin("errorLoginPassword", "loginPassword", "");

  let hayErrorEmail = false;
  let hayErrorPassword = false;

  // 1) Validación del correo electrónico
  if (!email) {
    mostrarErrorCampoLogin("errorLoginEmail", "loginEmail", "Ingresa tu correo electrónico.");
    hayErrorEmail = true;
  } else if (!REGEX_EMAIL_VALIDO.test(email)) {
    mostrarErrorCampoLogin(
      "errorLoginEmail",
      "loginEmail",
      "Formato de correo inválido (ejemplo: nombre@correo.bo)."
    );
    hayErrorEmail = true;
  }

  // 2) Validación de la contraseña
  if (!password) {
    mostrarErrorCampoLogin("errorLoginPassword", "loginPassword", "Ingresa tu contraseña.");
    hayErrorPassword = true;
  } else if (password.length < 6) {
    mostrarErrorCampoLogin(
      "errorLoginPassword",
      "loginPassword",
      "La contraseña debe tener al menos 6 caracteres (llevas " + password.length + ")."
    );
    hayErrorPassword = true;
  }

  // 3) Si falla alguna regla, detenemos el envío ANTES de consultar a Supabase
  if (hayErrorEmail || hayErrorPassword) {
    event.preventDefault();
    event.stopImmediatePropagation();

    if (hayErrorEmail && hayErrorPassword) {
      mostrarEstadoMensajeLogin(
        "error",
        "Completa correctamente el correo electrónico y la contraseña para continuar."
      );
      inputEmail.focus();
    } else if (hayErrorEmail) {
      mostrarEstadoMensajeLogin(
        "error",
        "Revisa el formato de tu correo electrónico antes de ingresar."
      );
      inputEmail.focus();
    } else {
      // Correo válido pero contraseña corta o vacía -> estado advertencia
      mostrarEstadoMensajeLogin(
        "advertencia",
        "Tu correo es válido, pero la contraseña debe tener mínimo 6 caracteres."
      );
      inputPassword.focus();
    }
    return;
  }

  // 4) Formato válido: mostramos estado de éxito previo y dejamos pasar a auth.js
  mostrarEstadoMensajeLogin("exito", "Formato validado. Verificando credenciales en Supabase...");
}

/* =====================================================================
   4. INICIALIZACIÓN AL CARGAR EL DOM (DOMContentLoaded)
   ===================================================================== */

document.addEventListener("DOMContentLoaded", function () {
  // --- A) Inicialización en index.html (catálogo) ---
  const selectOrden = document.getElementById("ordenCatalogo");
  const inputBuscador = document.getElementById("buscador");
  const selectCategoria = document.getElementById("filtroCategoria");
  const selectDepartamento = document.getElementById("filtroDepartamento");
  const selectEtiqueta = document.getElementById("filtroEtiqueta");
  const btnLimpiar = document.getElementById("btnLimpiarFiltros");
  const contenedorChips = document.getElementById("resumenFiltrosActivos");

  if (selectOrden && inputBuscador) {
    // Al cambiar el ordenamiento, ordenamos y repintamos con los filtros activos
    selectOrden.addEventListener("change", ordenarCatalogoActual);

    // Al escribir en el buscador: validamos caracteres/espacios y mantenemos el orden activo
    inputBuscador.addEventListener("input", function () {
      validarEntradaBuscador();
      ordenarCatalogoActual();
    });

    // Al cambiar cualquiera de los 3 filtros, conservamos el ordenamiento y refrescamos chips
    selectCategoria.addEventListener("change", ordenarCatalogoActual);
    selectDepartamento.addEventListener("change", ordenarCatalogoActual);
    selectEtiqueta.addEventListener("change", ordenarCatalogoActual);

    // Al limpiar todos los filtros, reiniciamos también el orden, el aviso y los chips
    if (btnLimpiar) {
      btnLimpiar.addEventListener("click", function () {
        selectOrden.value = "";
        $("#avisoBuscador").addClass("hidden").text("");
        actualizarResumenFiltros();
      });
    }

    // Delegación nativa para quitar un filtro puntual desde su chip
    if (contenedorChips) {
      contenedorChips.addEventListener("click", function (event) {
        const btnQuitar = event.target.closest(".chip-filtro-activo__quitar");
        if (btnQuitar) {
          quitarFiltroIndividual(btnQuitar.dataset.filtro);
        }
      });
    }
  }

  // --- B) Inicialización en login/index.html (validación estructurada) ---
  const formLogin = document.getElementById("formLogin");
  if (formLogin) {
    // Fase de captura (true): valida antes de que auth.js consulte a Supabase
    formLogin.addEventListener("submit", validarFormularioLogin, true);

    // Limpieza en tiempo real al corregir cada campo
    const inputEmail = document.getElementById("loginEmail");
    const inputPassword = document.getElementById("loginPassword");

    if (inputEmail) {
      inputEmail.addEventListener("input", function () {
        mostrarErrorCampoLogin("errorLoginEmail", "loginEmail", "");
      });
    }
    if (inputPassword) {
      inputPassword.addEventListener("input", function () {
        mostrarErrorCampoLogin("errorLoginPassword", "loginPassword", "");
      });
    }
  }
});
