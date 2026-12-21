/* =====================================================================
   js/ui-responsivo.js — Sprint 2 (Nils): accesibilidad y UI responsiva
   Proyecto: Raíces y Hallazgos de Bolivia (UPDS — Diseño Web II)

   Qué hace este módulo:
     1) Detecta el ancho de pantalla con matchMedia/resize y pone UNA clase
        en <body>: vista-movil | vista-tablet | vista-escritorio.
     2) Index: plegado de filtros en móvil (aria-expanded) y alternancia de la
        galería entre "cuadrícula editorial" y "lista compacta" (con animación).
     3) Accesibilidad: roles/etiquetas ARIA para las tarjetas generadas por
        catalogo.js y manejo del foco del modal #modalFicha.
     4) Login: refuerzo del botón mostrar/ocultar contraseña (#btnTogglePassword).

   Regla híbrida (CONTEXT.md):
     - JavaScript nativo: eventos (addEventListener, resize, matchMedia),
       localStorage, lectura/escritura de atributos ARIA y observadores.
     - jQuery ($): clases (.addClass/.removeClass), animaciones (.fadeIn/
       .fadeOut/.slideToggle) y textos de los botones.
   ===================================================================== */

/* ---------------------------------------------------------------------
   0. CONSTANTES
   --------------------------------------------------------------------- */

// Puntos de corte (coinciden con los media queries de css/estilos.css)
const MQ_MOVIL = window.matchMedia("(max-width: 639px)");
const MQ_TABLET = window.matchMedia("(min-width: 640px) and (max-width: 1024px)");

// Clave de localStorage donde se recuerda la vista elegida de la galería
const CLAVE_VISTA_GALERIA = "vista_galeria_raices";

/* =====================================================================
   1. CLASE RESPONSIVA EN <body>
   ===================================================================== */

/**
 * obtenerNombreVista()
 * Devuelve el nombre de la vista según el ancho actual de la pantalla.
 */
function obtenerNombreVista() {
  if (MQ_MOVIL.matches) {
    return "vista-movil";
  }
  if (MQ_TABLET.matches) {
    return "vista-tablet";
  }
  return "vista-escritorio";
}

/**
 * aplicarClaseResponsiva()
 * Quita las tres clases responsivas del <body> y deja solo la vigente.
 * Después adapta los estados visuales que dependen del tamaño (filtros).
 */
function aplicarClaseResponsiva() {
  const vista = obtenerNombreVista();

  $("body")
    .removeClass("vista-movil vista-tablet vista-escritorio")
    .addClass(vista);

  ajustarPanelFiltrosSegunVista(vista);
}

/* =====================================================================
   2. INDEX — FILTROS PLEGABLES EN MÓVIL (aria-expanded)
   ===================================================================== */

/**
 * ajustarPanelFiltrosSegunVista(vista)
 * En móvil los filtros se pliegan tras el botón #btnAlternarFiltros;
 * en tablet/escritorio siempre están visibles.
 */
function ajustarPanelFiltrosSegunVista(vista) {
  const btn = document.getElementById("btnAlternarFiltros");
  const panel = document.getElementById("panelFiltros");
  if (!btn || !panel) {
    return; // esta página no tiene barra de filtros
  }

  if (vista === "vista-movil") {
    // En móvil se respeta el estado actual del botón (por defecto: plegado)
    const abierto = btn.getAttribute("aria-expanded") === "true";
    $(panel).toggle(abierto);
  } else {
    // En pantallas grandes los filtros siempre se ven
    $(panel).show();
    btn.setAttribute("aria-expanded", "true");
    $(btn).removeClass("abierto");
  }
}

/**
 * inicializarFiltrosPlegables()
 * Registra el clic del botón de filtros y lo deja plegado al entrar en móvil.
 */
function inicializarFiltrosPlegables() {
  const btn = document.getElementById("btnAlternarFiltros");
  const panel = document.getElementById("panelFiltros");
  if (!btn || !panel) {
    return;
  }

  // Estado inicial: en móvil arranca plegado para dar protagonismo a la galería
  if (MQ_MOVIL.matches) {
    btn.setAttribute("aria-expanded", "false");
    $(panel).hide();
  }

  btn.addEventListener("click", function () {
    const estabaAbierto = btn.getAttribute("aria-expanded") === "true";
    btn.setAttribute("aria-expanded", estabaAbierto ? "false" : "true");
    $(btn).toggleClass("abierto", !estabaAbierto);
    // Animación suave de jQuery
    $(panel).stop(true, true).slideToggle(250);
  });
}

/* =====================================================================
   3. INDEX — ALTERNAR VISTA DE LA GALERÍA (cuadrícula / lista compacta)
   ===================================================================== */

/**
 * pintarBotonVista(esLista)
 * Sincroniza ícono, texto y atributos accesibles del botón #btnAlternarVista.
 * - Cuadrícula activa: el botón ofrece cambiar a "Lista".
 * - Lista activa: el botón ofrece volver a "Cuadrícula".
 */
function pintarBotonVista(esLista) {
  const $btn = $("#btnAlternarVista");
  if ($btn.length === 0) {
    return;
  }

  const etiqueta = esLista
    ? "Cambiar a vista de cuadrícula editorial"
    : "Cambiar a vista de lista compacta";

  $btn
    .attr("aria-pressed", esLista ? "true" : "false")
    .attr("aria-label", etiqueta)
    .attr("title", etiqueta)
    .toggleClass("activo", esLista);
  $btn.find("i").attr("class", esLista ? "bi bi-grid-3x3-gap" : "bi bi-list-ul");
  $btn.find(".btn-vista__texto").text(esLista ? "Cuadrícula" : "Lista");
}

/**
 * aplicarVistaGaleria(esLista, conAnimacion)
 * Cambia la clase .vista-lista del contenedor #galeriaHallazgos.
 * Con animación: la galería se desvanece, cambia y reaparece.
 */
function aplicarVistaGaleria(esLista, conAnimacion) {
  const $galeria = $("#galeriaHallazgos");
  if ($galeria.length === 0) {
    return;
  }

  function cambiar() {
    $galeria.toggleClass("vista-lista", esLista);
  }

  if (conAnimacion) {
    $galeria.stop(true, true).fadeTo(160, 0, function () {
      cambiar();
      $galeria.fadeTo(260, 1);
    });
  } else {
    cambiar();
  }
  pintarBotonVista(esLista);
}

/**
 * inicializarAlternanciaVista()
 * Recupera la vista guardada y registra el clic del botón.
 */
function inicializarAlternanciaVista() {
  const btn = document.getElementById("btnAlternarVista");
  if (!btn) {
    return;
  }

  // Recuperamos la preferencia del visitante (si existe)
  let guardada = "cuadricula";
  try {
    guardada = localStorage.getItem(CLAVE_VISTA_GALERIA) || "cuadricula";
  } catch (error) {
    guardada = "cuadricula";
  }
  aplicarVistaGaleria(guardada === "lista", false);

  btn.addEventListener("click", function () {
    const pasaALista = btn.getAttribute("aria-pressed") !== "true";
    aplicarVistaGaleria(pasaALista, true);
    try {
      localStorage.setItem(CLAVE_VISTA_GALERIA, pasaALista ? "lista" : "cuadricula");
    } catch (error) {
      /* si localStorage no está disponible, simplemente no se recuerda */
    }
  });
}

/* =====================================================================
   4. ACCESIBILIDAD DE LAS TARJETAS (generadas dinámicamente por catalogo.js)
   ===================================================================== */

/**
 * enriquecerTarjetasAccesibles()
 * Recorre las tarjetas .tarjeta-pieza y les agrega role="listitem" y un
 * aria-label con el título; también etiqueta con nombre propio los botones
 * "Ver ficha" y "Guardar/Quitar". Es idempotente (puede ejecutarse varias veces).
 */
function enriquecerTarjetasAccesibles() {
  $("#galeriaHallazgos .tarjeta-pieza").each(function () {
    const $tarjeta = $(this);
    const titulo = $.trim($tarjeta.find("h3").first().text());
    if (!titulo) {
      return; // tarjeta esqueleto de carga
    }

    $tarjeta.attr("role", "listitem").attr("aria-label", titulo);
    $tarjeta.find(".btn-ver-ficha").attr("aria-label", "Ver ficha técnica de " + titulo);

    const $btnGuardar = $tarjeta.find(".btn-agregar-recorrido");
    const guardado = $btnGuardar.hasClass("guardado");
    $btnGuardar.attr(
      "aria-label",
      (guardado ? "Quitar " : "Guardar ") + titulo + (guardado ? " de" : " en") + " Mi Recorrido Cultural"
    );

    // Las imágenes decorativas de las etiquetas no necesitan lectura extra
    $tarjeta.find(".chip").attr("role", "listitem");
  });
}

/**
 * observarGaleria()
 * catalogo.js repinta las tarjetas cada vez que se filtra o se busca.
 * Un MutationObserver nos avisa para volver a etiquetarlas.
 */
function observarGaleria() {
  const galeria = document.getElementById("galeriaHallazgos");
  if (!galeria || typeof MutationObserver === "undefined") {
    return;
  }
  const observador = new MutationObserver(function () {
    enriquecerTarjetasAccesibles();
  });
  observador.observe(galeria, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  enriquecerTarjetasAccesibles();
}

/* =====================================================================
   5. ACCESIBILIDAD DEL MODAL #modalFicha (foco, aria-hidden y tabulador)
   ===================================================================== */

// Elemento que tenía el foco antes de abrir el modal (para devolverlo al cerrar)
let elementoPrevioAlModal = null;

/**
 * obtenerFocables(contenedor)
 * Devuelve los elementos con los que se puede interactuar con el teclado.
 */
function obtenerFocables(contenedor) {
  return Array.prototype.filter.call(
    contenedor.querySelectorAll('a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'),
    function (el) {
      return el.offsetParent !== null; // solo los visibles
    }
  );
}

/**
 * inicializarAccesibilidadModal()
 * - Mantiene aria-hidden sincronizado con la visibilidad del modal.
 * - Al abrir: mueve el foco al botón de cierre; al cerrar: lo devuelve.
 * - Atrapa el tabulador dentro del modal mientras está abierto.
 */
function inicializarAccesibilidadModal() {
  const modal = document.getElementById("modalFicha");
  if (!modal || typeof MutationObserver === "undefined") {
    return;
  }

  let estabaVisible = false;

  const observador = new MutationObserver(function () {
    const visible = modal.classList.contains("abierto") && window.getComputedStyle(modal).display !== "none";

    if (visible && !estabaVisible) {
      // Se acaba de abrir
      elementoPrevioAlModal = document.activeElement;
      modal.setAttribute("aria-hidden", "false");
      const cerrar = document.getElementById("btnCerrarModal");
      if (cerrar) {
        cerrar.focus();
      }
    } else if (!visible && estabaVisible) {
      // Se acaba de cerrar
      modal.setAttribute("aria-hidden", "true");
      if (elementoPrevioAlModal && typeof elementoPrevioAlModal.focus === "function") {
        elementoPrevioAlModal.focus();
      }
      elementoPrevioAlModal = null;
    }
    estabaVisible = visible;
  });
  observador.observe(modal, { attributes: true, attributeFilter: ["class", "style"] });

  // Trampa de foco: Tab / Shift+Tab no salen del modal
  modal.addEventListener("keydown", function (event) {
    if (event.key !== "Tab") {
      return;
    }
    const focables = obtenerFocables(modal);
    if (focables.length === 0) {
      return;
    }
    const primero = focables[0];
    const ultimo = focables[focables.length - 1];

    if (event.shiftKey && document.activeElement === primero) {
      event.preventDefault();
      ultimo.focus();
    } else if (!event.shiftKey && document.activeElement === ultimo) {
      event.preventDefault();
      primero.focus();
    }
  });
}

/* =====================================================================
   6. LOGIN — BOTÓN MOSTRAR / OCULTAR CONTRASEÑA (#btnTogglePassword)
   ===================================================================== */

/**
 * sincronizarBotonPassword()
 * Deja ícono, aria-pressed, aria-label y estado visual del campo acordes
 * al tipo actual de #loginPassword (password = oculta, text = visible).
 */
function sincronizarBotonPassword() {
  const campo = document.getElementById("loginPassword");
  const $btn = $("#btnTogglePassword");
  if (!campo || $btn.length === 0) {
    return;
  }

  const visible = campo.type === "text";

  $btn
    .attr("aria-pressed", visible ? "true" : "false")
    .attr("aria-label", visible ? "Ocultar contraseña" : "Mostrar contraseña")
    .attr("title", visible ? "Ocultar contraseña" : "Mostrar contraseña")
    .toggleClass("activo", visible);
  $btn.find("i").attr("class", visible ? "bi bi-eye-slash" : "bi bi-eye");

  // Estado visual del campo (línea inferior dorada mientras la clave es visible)
  $(campo).toggleClass("password-visible", visible);

  // Aviso para lectores de pantalla sin mover el foco
  const $ayuda = $("#ayudaPassword");
  if ($ayuda.length > 0) {
    $ayuda.text(
      visible
        ? "La contraseña ahora se muestra en pantalla. Usa el botón para ocultarla."
        : "La contraseña está oculta. Usa el botón de ojo para mostrarla u ocultarla."
    );
  }
}

/**
 * inicializarBotonPassword()
 * login/auth.js ya alterna el tipo del campo al hacer clic en el botón.
 * Para no duplicar la acción, aquí NO volvemos a alternar: escuchamos el clic
 * en la fase de burbujeo del contenedor (se ejecuta después) y solo
 * sincronizamos el aspecto. Además, devolvemos el foco al campo con Enter/Espacio
 * sobre el botón para que escribir siga siendo cómodo.
 */
function inicializarBotonPassword() {
  const btn = document.getElementById("btnTogglePassword");
  const campo = document.getElementById("loginPassword");
  if (!btn || !campo) {
    return;
  }

  // Estado inicial coherente con el HTML
  sincronizarBotonPassword();

  // Escuchamos en el contenedor (burbujeo): se ejecuta DESPUÉS del handler de auth.js
  btn.parentElement.addEventListener("click", function (event) {
    if (event.target.closest("#btnTogglePassword")) {
      sincronizarBotonPassword();
    }
  });

  // Seguridad extra: si el tipo del campo cambia por cualquier otra vía, nos sincronizamos
  if (typeof MutationObserver !== "undefined") {
    new MutationObserver(sincronizarBotonPassword).observe(campo, {
      attributes: true,
      attributeFilter: ["type"]
    });
  }

  // Al cambiar de pestaña/volver, si quedó visible la clave la ocultamos (privacidad)
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && campo.type === "text") {
      campo.type = "password";
      sincronizarBotonPassword();
    }
  });
}

/* =====================================================================
   7. INICIALIZACIÓN AL CARGAR EL DOM
   ===================================================================== */

document.addEventListener("DOMContentLoaded", function () {
  // 1) Clase responsiva inicial y reacción a cambios de ancho (matchMedia + resize)
  aplicarClaseResponsiva();

  [MQ_MOVIL, MQ_TABLET].forEach(function (mq) {
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", aplicarClaseResponsiva);
    } else if (typeof mq.addListener === "function") {
      mq.addListener(aplicarClaseResponsiva); // navegadores antiguos
    }
  });

  // Respaldo con resize (con pequeño retardo para no ejecutar de más)
  let temporizadorResize = null;
  window.addEventListener("resize", function () {
    clearTimeout(temporizadorResize);
    temporizadorResize = setTimeout(aplicarClaseResponsiva, 120);
  });

  // 2) Funciones propias de cada página (cada una se ignora si no hay sus elementos)
  inicializarFiltrosPlegables();
  inicializarAlternanciaVista();
  observarGaleria();
  inicializarAccesibilidadModal();
  inicializarBotonPassword();
});
