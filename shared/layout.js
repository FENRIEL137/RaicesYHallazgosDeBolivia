/* =====================================================================
   shared/layout.js — Inyección del navbar y footer compartidos
   Proyecto: Raíces y Hallazgos de Bolivia (UPDS — Diseño Web II)

   Qué hace:
     1) Calcula el prefijo de ruta hacia la RAÍZ del proyecto.
     2) Descarga shared/navbar.html y shared/footer.html con fetch() nativo.
     3) Los inyecta en #navbar-container y #footer-container (jQuery .html()).
     4) Convierte cada data-href en un href real usando el prefijo.
     5) Marca el enlace activo del navbar (clase .activo + aria-current).
     6) Vuelve a ejecutar verificarSesionUI() y renderizarRecorrido() para
        rellenar #zonaSesionUsuario y #contadorRecorrido (que no existían
        cuando auth.js y recorrido.js corrieron su DOMContentLoaded).

   Soporta páginas en la raíz (index.html) y en subcarpetas
   (articulo/, eventos/, recorrido/, login/, registro/, cuenta/) de dos maneras:
     - Manual:      <body data-base-path="../">
     - Automática:  se deduce de la URL de este mismo script (shared/layout.js)
   ===================================================================== */

/**
 * obtenerRutaBase()
 * Devuelve el prefijo (relativo o absoluto) que lleva a la raíz del proyecto.
 * Prioridad: atributo data-base-path del <body>; si no existe, se calcula
 * desde la URL de este script (que siempre vive en <raiz>/shared/layout.js).
 */
function obtenerRutaBase() {
  // Opción 1: el desarrollador indicó el prefijo en el <body>
  const prefijoManual = document.body.getAttribute("data-base-path");
  if (prefijoManual !== null) {
    // Aseguramos que termine en "/" (salvo que esté vacío = raíz)
    return prefijoManual === "" || prefijoManual.endsWith("/") ? prefijoManual : prefijoManual + "/";
  }

  // Opción 2: detección automática a partir de la URL de este script
  const scriptActual = document.currentScript || document.querySelector('script[src*="layout.js"]');
  if (scriptActual) {
    // new URL("../", ".../shared/layout.js") => ".../" (raíz del proyecto)
    return new URL("../", scriptActual.src).href;
  }

  return "";
}

// Se calcula UNA sola vez al cargar el script (document.currentScript solo existe ahora)
const RUTA_BASE_LAYOUT = obtenerRutaBase();

/**
 * resolverEnlaces($contenedor)
 * Convierte los atributos data-href (ruta desde la raíz) en href reales.
 */
function resolverEnlaces($contenedor) {
  $contenedor.find("[data-href]").each(function () {
    $(this).attr("href", RUTA_BASE_LAYOUT + $(this).attr("data-href"));
  });
}

/**
 * marcarEnlaceActivo()
 * Detecta la sección actual por la URL y marca los enlaces del navbar
 * con la clase .activo (barra dorada fija) y aria-current="page".
 */
function marcarEnlaceActivo() {
  const ruta = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  let seccion = "";

  if (ruta.indexOf("/eventos/") !== -1) {
    seccion = "eventos";
  } else if (ruta.indexOf("/recorrido/") !== -1) {
    seccion = "recorrido";
  } else if (ruta.indexOf("/cuenta/") !== -1 || ruta.indexOf("/registro/") !== -1 || ruta.indexOf("/usuarios/") !== -1) {
    seccion = ""; // cuenta, registro y gestión de usuarios no pertenecen a ninguna sección del menú
  } else if (ruta.indexOf("/login/") !== -1) {
    seccion = ""; // el login no pertenece a ninguna sección del menú
  } else if (ruta.indexOf("/articulo/") !== -1) {
    seccion = "coleccion"; // el artículo pertenece a la colección
  } else if (ruta.endsWith("/") || ruta.endsWith("index.html")) {
    // En la portada, "Colección" se activa al navegar a #exploracion
    seccion = hash === "#exploracion" ? "coleccion" : "inicio";
  }

  // Limpiamos marcas previas y activamos los enlaces de la sección actual
  const $navbar = $("#navbar-container");
  $navbar.find("[data-nav]").removeClass("activo").removeAttr("aria-current");
  if (seccion) {
    $navbar
      .find('[data-nav="' + seccion + '"]')
      .addClass("activo")
      .attr("aria-current", "page");
  }
}

/**
 * cargarComponente(idContenedor, archivo)
 * Descarga un fragmento HTML con fetch() y lo inyecta con jQuery .html().
 * Devuelve true si se inyectó, false si el contenedor no existe o falló.
 */
async function cargarComponente(idContenedor, archivo) {
  const contenedor = document.getElementById(idContenedor);
  if (!contenedor) {
    return false; // la página no usa este componente
  }

  try {
    const respuesta = await fetch(RUTA_BASE_LAYOUT + "shared/" + archivo);
    if (!respuesta.ok) {
      throw new Error("HTTP " + respuesta.status);
    }
    const html = await respuesta.text();
    $("#" + idContenedor).html(html);
    resolverEnlaces($("#" + idContenedor));
    return true;
  } catch (error) {
    console.error("layout.js: no se pudo cargar " + archivo + " (" + error.message + ")");
    return false;
  }
}

/**
 * inyectarModalPaginaInformativa()
 * Garantiza que el modal editorial reutilizable (#modalPaginaInformativa) exista
 * en el DOM de cualquier vista que use shared/layout.js (estilo Louvre: fondo
 * marfil #FAF8F5, bordes rectos y tipografía serif).
 */
function inyectarModalPaginaInformativa() {
  if (document.getElementById("modalPaginaInformativa")) {
    return;
  }

  const modalHTML =
    '<div id="modalPaginaInformativa" class="modal-pagina" role="dialog" aria-modal="true" aria-labelledby="modalPaginaTitulo">' +
      '<div class="caja-modal-pagina">' +
        '<button id="btnCerrarModalPagina" type="button" aria-label="Cerrar ventana informativa" class="modal-pagina__cerrar">' +
          '<i class="bi bi-x-lg" aria-hidden="true"></i>' +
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
 * vincularRespaldoModalPaginas()
 * Si la página no carga js/paginas-preferencias.js, shared/layout.js atiende
 * directamente los clics sobre [data-pagina-slug] consultando `pages` en Supabase.
 */
function vincularRespaldoModalPaginas() {
  if (typeof abrirModalPagina === "function") {
    return; // js/paginas-preferencias.js ya gestiona el modal
  }

  document.addEventListener("click", async function (event) {
    const enlace = event.target.closest("[data-pagina-slug]");
    if (enlace) {
      event.preventDefault();
      const slug = enlace.getAttribute("data-pagina-slug");
      const $modal = $("#modalPaginaInformativa");
      $("#modalPaginaTitulo").text("Cargando...");
      $("#modalPaginaContenido").html('<p class="italic text-[#5C5852]">Consultando información institucional...</p>');
      $modal.addClass("abierto").css("display", "flex").hide().fadeIn(220);

      try {
        const paginas = typeof obtenerPaginasSupabase === "function"
          ? await obtenerPaginasSupabase()
          : [];
        const encontrada = paginas.find(function (p) { return p.slug === slug; });
        if (encontrada) {
          $("#modalPaginaTitulo").text(encontrada.titulo);
          $("#modalPaginaContenido").text(encontrada.contenido);
        } else {
          $("#modalPaginaTitulo").text("Página no disponible");
          $("#modalPaginaContenido").text("Esta sección institucional no se encuentra publicada.");
        }
      } catch (error) {
        $("#modalPaginaTitulo").text("Error de conexión");
        $("#modalPaginaContenido").text("No se pudo cargar la información en este momento.");
      }
      return;
    }

    if (event.target.closest("#btnCerrarModalPagina") || event.target.id === "modalPaginaInformativa") {
      $("#modalPaginaInformativa").fadeOut(180, function () {
        $(this).removeClass("abierto");
      });
    }
  });
}

/**
 * aplicarPreferenciasEnLayout()
 * Si existe una sesión activa ("sesion_raices"), consulta `user_preferences`
 * mediante obtenerPreferenciasUsuarioSupabase(), aplica el idioma al documento
 * y muestra discretamente el idioma y estado de boletín en #resumenPreferenciasFooter.
 */
async function aplicarPreferenciasEnLayout() {
  const $resumen = $("#resumenPreferenciasFooter");
  if ($resumen.length === 0) {
    return;
  }

  let sesion = null;
  try {
    sesion = JSON.parse(localStorage.getItem("sesion_raices") || "null");
  } catch (error) {
    sesion = null;
  }

  if (!sesion || !sesion.id) {
    $resumen.addClass("hidden").empty();
    return;
  }

  let prefs = null;
  if (typeof obtenerPreferenciasUsuarioSupabase === "function") {
    try {
      prefs = await obtenerPreferenciasUsuarioSupabase(sesion.id);
    } catch (error) {
      prefs = null;
    }
  }

  const idioma = prefs && prefs.idioma === "en" ? "en" : "es";
  const boletin = Boolean(prefs && prefs.recibir_newsletter);

  // Aplicamos el idioma preferido en el atributo lang del documento
  document.documentElement.lang = idioma;

  const etiquetaIdioma = idioma === "en" ? "English (EN)" : "Español (ES)";
  const etiquetaBoletin = boletin ? "Boletín activo" : "Boletín inactivo";

  $resumen
    .html(
      '<span><i class="bi bi-translate" aria-hidden="true"></i> Idioma: <strong>' + etiquetaIdioma + "</strong></span>" +
      '<span class="footer-louvre__separador" aria-hidden="true">&middot;</span>' +
      '<span><i class="bi bi-envelope-paper" aria-hidden="true"></i> ' + etiquetaBoletin + "</span>"
    )
    .removeClass("hidden")
    .hide()
    .fadeIn(250);
}

/**
 * inicializarLayout()
 * Orquesta la inyección y la reactivación de los módulos que dependen del navbar.
 */
async function inicializarLayout() {
  // Cargamos navbar y footer en paralelo
  const resultados = await Promise.all([
    cargarComponente("navbar-container", "navbar.html"),
    cargarComponente("footer-container", "footer.html")
  ]);

  // Aseguramos el modal editorial reutilizable para las páginas informativas del footer
  inyectarModalPaginaInformativa();
  vincularRespaldoModalPaginas();

  // Modal global de suspensión de cuenta (lo gestiona login/auth.js)
  if (typeof inyectarModalSuspenderCuenta === "function") {
    inyectarModalSuspenderCuenta();
  }

  if (resultados[0]) {
    // Resaltamos el enlace activo y lo actualizamos si cambia el hash (#exploracion)
    marcarEnlaceActivo();
    window.addEventListener("hashchange", marcarEnlaceActivo);

    // Reactivamos la sesión visible (auth.js) y el contador (recorrido.js)
    if (typeof verificarSesionUI === "function") {
      verificarSesionUI();
    }
    if (typeof renderizarRecorrido === "function") {
      renderizarRecorrido();
    } else {
      // Páginas sin recorrido.js (articulo/, eventos/): sumamos artículos + eventos si hay sesión activa
      try {
        const sesion = JSON.parse(localStorage.getItem("sesion_raices") || "null");
        if (sesion && sesion.id) {
          const claveUsuario = "mi_recorrido_bolivia_" + sesion.id;
          const crudoArt = localStorage.getItem(claveUsuario) ?? localStorage.getItem("mi_recorrido_bolivia") ?? "[]";
          const guardadosArt = JSON.parse(crudoArt);
          const guardadosEv = JSON.parse(localStorage.getItem("mi_recorrido_eventos_" + sesion.id) || "[]");
          const totalArt = Array.isArray(guardadosArt) ? guardadosArt.length : 0;
          const totalEv = Array.isArray(guardadosEv) ? guardadosEv.length : 0;
          $("#contadorRecorrido").text(totalArt + totalEv);
        } else {
          $("#contadorRecorrido").text(0);
        }
      } catch (error) {
        $("#contadorRecorrido").text(0);
      }
    }
  }

  // Si el footer se inyectó, mostramos discretamente las preferencias del usuario activo
  if (resultados[1]) {
    aplicarPreferenciasEnLayout();
  }

  // Avisamos a los scripts propios de cada página (ej. articulo.js) que el layout ya está listo
  window.layoutListo = true;
  document.dispatchEvent(new Event("layout:listo"));
}

// Ejecutamos cuando el DOM está listo (este script se carga al final del <body>)
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", inicializarLayout);
} else {
  inicializarLayout();
}
