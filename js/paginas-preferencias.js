/* =====================================================================
   js/paginas-preferencias.js — Módulo Sprint 2 (Santiago)
   Páginas informativas (tabla `pages`) en modal editorial estilo Louvre
   y gestión de preferencias de usuario (tabla `user_preferences`).
   Proyecto: Raíces y Hallazgos de Bolivia (UPDS — Diseño Web II)

   Regla híbrida obligatoria:
     - JavaScript Nativo (ES6): eventos delegados (addEventListener),
       consultas asíncronas a Supabase (vía js/supabase-config.js),
       localStorage y búsqueda en arreglos (.find()).
     - jQuery ($): manipulación expresiva del DOM (.html(), .text(),
       .addClass(), .removeClass()) y animaciones (.fadeIn(), .fadeOut()).
   ===================================================================== */

// Caché en memoria de las páginas informativas cargadas desde Supabase
let cachePaginasInformativas = null;

// Clave temporal para preselección de preferencias antes de iniciar sesión
const CLAVE_PREF_PENDIENTES = "preferencias_pendientes_raices";

/* =====================================================================
   UTILIDADES INTERNAS
   ===================================================================== */

/**
 * ppEscaparHTML(texto)
 * Escapa caracteres especiales para evitar inyección HTML al pintar contenido.
 */
function ppEscaparHTML(texto) {
  return String(texto === null || texto === undefined ? "" : texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * ppLeerSesionActiva()
 * Lee el usuario autenticado desde localStorage ("sesion_raices").
 */
function ppLeerSesionActiva() {
  try {
    const cruda = localStorage.getItem("sesion_raices");
    return cruda ? JSON.parse(cruda) : null;
  } catch (error) {
    return null;
  }
}

/**
 * ppMostrarAlerta(mensaje)
 * Muestra una notificación flotante si existe #alertaSistema en la página.
 */
function ppMostrarAlerta(mensaje) {
  if ($("#alertaSistema").length > 0) {
    $("#alertaSistema")
      .stop(true, true)
      .text(mensaje)
      .fadeIn(250)
      .delay(2400)
      .fadeOut(400);
  }
}

/**
 * ppAplicarIdiomaDocumento(idioma)
 * Aplica el idioma elegido en el atributo lang del documento y en el <body>.
 */
function ppAplicarIdiomaDocumento(idioma) {
  const codigo = idioma === "en" ? "en" : "es";
  document.documentElement.lang = codigo;
  document.body.setAttribute("data-idioma", codigo);
}

/* =====================================================================
   1. PÁGINAS INFORMATIVAS (tabla `pages` -> #modalPaginaInformativa)
   ===================================================================== */

/**
 * asegurarModalPaginaInformativa()
 * Verifica si #modalPaginaInformativa existe en el DOM (en index.html ya viene
 * declarado en el HTML). En otras vistas (recorrido, eventos, artículo, login)
 * lo inyecta una sola vez para que los enlaces del footer funcionen en todo el sitio.
 */
function asegurarModalPaginaInformativa() {
  if (document.getElementById("modalPaginaInformativa")) {
    return;
  }

  const modalHTML =
    '<div id="modalPaginaInformativa" class="modal-pagina" role="dialog" aria-modal="true" aria-labelledby="modalPaginaTitulo">' +
      '<div class="caja-modal-pagina">' +
        '<button id="btnCerrarModalPagina" type="button" aria-label="Cerrar ventana informativa" class="modal-pagina__cerrar">' +
          '<i class="bi bi-x-lg"></i>' +
        "</button>" +
        '<p class="modal-pagina__kicker">Información Institucional</p>' +
        '<h2 id="modalPaginaTitulo" class="modal-pagina__titulo">Cargando...</h2>' +
        '<div class="linea-dorada my-5"></div>' +
        '<div id="modalPaginaContenido" class="modal-pagina__contenido"></div>' +
        '<p class="modal-pagina__pie">Raíces y Hallazgos de Bolivia &middot; Museo Virtual UPDS</p>' +
      "</div>" +
    "</div>";

  $("body").append(modalHTML);
}

/**
 * abrirModalPagina(slug)
 * Consulta la tabla `pages` de Supabase (usando caché si ya se cargó),
 * busca la página por `slug`, rellena #modalPaginaInformativa y lo abre
 * suavemente con jQuery .fadeIn(250).
 */
async function abrirModalPagina(slug) {
  asegurarModalPaginaInformativa();

  const $modal = $("#modalPaginaInformativa");
  const $titulo = $("#modalPaginaTitulo");
  const $contenido = $("#modalPaginaContenido");

  // Mostramos estado de carga inmediato y desplegamos el modal con .fadeIn()
  $titulo.text("Cargando...");
  $contenido.html('<p class="italic text-[#5C5852]">Consultando información institucional...</p>');
  $modal.addClass("abierto").css("display", "flex").hide().fadeIn(250);

  try {
    if (!Array.isArray(cachePaginasInformativas)) {
      cachePaginasInformativas = await obtenerPaginasSupabase();
    }

    // Buscamos la página por slug (con compatibilidad entre "acerca-del-museo" y "acerca-de")
    let pagina = cachePaginasInformativas.find(function (p) {
      return p.slug === slug;
    });
    if (!pagina && slug === "acerca-del-museo") {
      pagina = cachePaginasInformativas.find(function (p) {
        return p.slug === "acerca-de";
      });
    }

    if (!pagina) {
      $titulo.text("Información no disponible");
      $contenido.html("<p>La sección solicitada aún no ha sido publicada.</p>");
      return;
    }

    $titulo.text(pagina.titulo);

    // Dividimos el contenido en párrafos para una lectura editorial limpia
    const parrafos = String(pagina.contenido || "")
      .split(/\n+/)
      .map(function (linea) { return linea.trim(); })
      .filter(Boolean);

    let htmlParrafos = "";
    parrafos.forEach(function (parrafo) {
      htmlParrafos += "<p>" + ppEscaparHTML(parrafo) + "</p>";
    });

    $contenido.html(htmlParrafos || "<p>Sin contenido disponible.</p>");
  } catch (error) {
    console.error("paginas-preferencias.js: error al consultar tabla pages", error);
    $titulo.text("Error de conexión");
    $contenido.html(
      "<p>No se pudo cargar la información desde Supabase. Verifica tu conexión e inténtalo de nuevo.</p>"
    );
  }
}

/**
 * cerrarModalPagina()
 * Cierra #modalPaginaInformativa con transición suave jQuery .fadeOut().
 */
function cerrarModalPagina() {
  const $modal = $("#modalPaginaInformativa");
  if ($modal.length === 0 || !$modal.is(":visible")) {
    return;
  }

  $modal.fadeOut(200, function () {
    $(this).removeClass("abierto");
  });
}

/* =====================================================================
   2. PREFERENCIAS DE USUARIO (tabla `user_preferences`)
   ===================================================================== */

/**
 * leerPreferenciasPendientes()
 * Devuelve las preferencias preseleccionadas antes de iniciar sesión (si existen).
 */
function leerPreferenciasPendientes() {
  try {
    const crudo = localStorage.getItem(CLAVE_PREF_PENDIENTES);
    return crudo ? JSON.parse(crudo) : null;
  } catch (error) {
    return null;
  }
}

/**
 * inicializarPreferenciasLogin()
 * Configura el bloque #bloquePreferenciasLogin en login/index.html:
 *  - Con sesión activa: carga desde Supabase y guarda directamente con PATCH/POST.
 *  - Sin sesión: permite preseleccionar idioma y boletín (se aplican al iniciar sesión).
 */
async function inicializarPreferenciasLogin() {
  const bloque = document.getElementById("bloquePreferenciasLogin");
  if (!bloque) {
    return;
  }

  const selectIdioma = document.getElementById("prefIdioma");
  const checkNewsletter = document.getElementById("prefNewsletter");
  const btnGuardar = document.getElementById("btnGuardarPreferencias");
  const $estado = $("#estadoPreferenciasLogin");
  const $mensaje = $("#mensajePreferencias");

  const sesion = ppLeerSesionActiva();

  if (sesion) {
    // Usuario ya autenticado: consultamos sus preferencias en Supabase
    $estado.text("Cuenta activa");
    const prefs = await obtenerPreferenciasUsuarioSupabase(sesion.id);
    if (prefs) {
      selectIdioma.value = prefs.idioma === "en" ? "en" : "es";
      checkNewsletter.checked = Boolean(prefs.recibir_newsletter);
      ppAplicarIdiomaDocumento(selectIdioma.value);
    }
  } else {
    // Visitante sin sesión: cargamos preselección previa si existe
    $estado.text("Preselección");
    const pendientes = leerPreferenciasPendientes();
    if (pendientes) {
      selectIdioma.value = pendientes.idioma === "en" ? "en" : "es";
      checkNewsletter.checked = Boolean(pendientes.recibir_newsletter);
      ppAplicarIdiomaDocumento(selectIdioma.value);
    }
  }

  // Evento click nativo para guardar preferencias
  btnGuardar.addEventListener("click", async function () {
    const datos = {
      idioma: selectIdioma.value === "en" ? "en" : "es",
      recibir_newsletter: Boolean(checkNewsletter.checked)
    };
    ppAplicarIdiomaDocumento(datos.idioma);

    const sesionActual = ppLeerSesionActiva();
    if (!sesionActual) {
      // Sin sesión: guardamos preselección para sincronizarla automáticamente al iniciar sesión
      localStorage.setItem(CLAVE_PREF_PENDIENTES, JSON.stringify(datos));
      $mensaje
        .stop(true, true)
        .hide()
        .text("Preselección guardada. Se aplicará al iniciar sesión.")
        .fadeIn(200);
      return;
    }

    btnGuardar.disabled = true;
    const resultado = await guardarPreferenciasUsuarioSupabase(sesionActual.id, datos);
    btnGuardar.disabled = false;

    const textoExito =
      resultado.origen === "supabase"
        ? "Preferencias guardadas en Supabase."
        : "Preferencias guardadas localmente.";
    $mensaje.stop(true, true).hide().text(textoExito).fadeIn(200);
  });

  // Si el usuario inicia sesión en el formulario, guardamos la preselección actual para sincronizarla
  const formLogin = document.getElementById("formLogin");
  if (formLogin) {
    formLogin.addEventListener("submit", function () {
      const datosPre = {
        idioma: selectIdioma.value === "en" ? "en" : "es",
        recibir_newsletter: Boolean(checkNewsletter.checked)
      };
      localStorage.setItem(CLAVE_PREF_PENDIENTES, JSON.stringify(datosPre));
    });
  }
}

/**
 * inicializarPreferenciasIndex()
 * En index.html (y cualquier vista con sesión activa), consulta `user_preferences`,
 * sincroniza cualquier preselección pendiente del login, aplica el idioma del
 * documento y habilita #barraPreferenciasUsuario si existe.
 */
async function inicializarPreferenciasIndex() {
  const sesion = ppLeerSesionActiva();
  const $barra = $("#barraPreferenciasUsuario");

  if (!sesion) {
    if ($barra.length > 0) {
      $barra.addClass("hidden");
    }
    return;
  }

  // 1) Si el usuario preseleccionó idioma/boletín en login/index.html, lo sincronizamos primero
  let preferencias = null;
  const pendientes = leerPreferenciasPendientes();
  if (pendientes) {
    const guardado = await guardarPreferenciasUsuarioSupabase(sesion.id, pendientes);
    preferencias = guardado.datos;
    localStorage.removeItem(CLAVE_PREF_PENDIENTES);
  } else {
    preferencias = await obtenerPreferenciasUsuarioSupabase(sesion.id);
  }

  const idiomaActivo = preferencias && preferencias.idioma === "en" ? "en" : "es";
  const newsletterActivo = Boolean(preferencias && preferencias.recibir_newsletter);
  ppAplicarIdiomaDocumento(idiomaActivo);

  // 2) Si estamos en index.html (existe #barraPreferenciasUsuario), mostramos y conectamos los controles
  if ($barra.length === 0) {
    return;
  }

  const selectIdioma = document.getElementById("indexPrefIdioma");
  const checkNewsletter = document.getElementById("indexPrefNewsletter");
  const btnGuardar = document.getElementById("btnGuardarPrefIndex");

  selectIdioma.value = idiomaActivo;
  checkNewsletter.checked = newsletterActivo;
  $barra.removeClass("hidden").hide().fadeIn(250);

  btnGuardar.addEventListener("click", async function () {
    const nuevas = {
      idioma: selectIdioma.value === "en" ? "en" : "es",
      recibir_newsletter: Boolean(checkNewsletter.checked)
    };

    btnGuardar.disabled = true;
    const resultado = await guardarPreferenciasUsuarioSupabase(sesion.id, nuevas);
    btnGuardar.disabled = false;

    ppAplicarIdiomaDocumento(nuevas.idioma);
    ppMostrarAlerta(
      resultado.origen === "supabase"
        ? "Preferencias actualizadas en tu cuenta."
        : "Preferencias guardadas en almacenamiento local."
    );
  });
}

/* =====================================================================
   INICIALIZACIÓN GLOBAL (DOMContentLoaded)
   ===================================================================== */

document.addEventListener("DOMContentLoaded", function () {
  // 1) Delegación global de clics para enlaces [data-pagina-slug] (funciona con footer inyectado)
  document.addEventListener("click", function (event) {
    const enlacePagina = event.target.closest("[data-pagina-slug]");
    if (enlacePagina) {
      event.preventDefault();
      abrirModalPagina(enlacePagina.getAttribute("data-pagina-slug"));
      return;
    }

    // Botón de cierre del modal informativo
    if (event.target.closest("#btnCerrarModalPagina")) {
      cerrarModalPagina();
      return;
    }

    // Clic en el fondo oscuro del modal informativo
    const modal = document.getElementById("modalPaginaInformativa");
    if (modal && event.target === modal) {
      cerrarModalPagina();
      return;
    }

    // Si el usuario cierra sesión desde el navbar, ocultamos la barra de preferencias
    if (event.target.closest("#btnCerrarSesion")) {
      setTimeout(function () {
        $("#barraPreferenciasUsuario").addClass("hidden");
      }, 0);
    }
  });

  // 2) Cierre del modal informativo con tecla Escape
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      cerrarModalPagina();
    }
  });

  // 3) Inicializar preferencias según la vista actual
  inicializarPreferenciasLogin();
  inicializarPreferenciasIndex();
});
