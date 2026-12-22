/* =====================================================================
   login/auth.js — Autenticación de usuarios, visibilidad de contraseña y
   control de sesión activa en la interfaz
   Proyecto: Raíces y Hallazgos de Bolivia (UPDS — Diseño Web II)

   Regla híbrida obligatoria:
     - JavaScript Nativo (ES6): registro de eventos (addEventListener),
       validación de campos, consulta a Supabase (`users`) y
       persistencia de sesión en localStorage.
     - jQuery ($): manipulación del DOM (.attr(), .html(), .text(),
       .addClass(), .removeClass(), .show(), .hide()) y efectos visuales
       (.fadeIn(), .fadeOut()).
   ===================================================================== */

// Clave utilizada en localStorage para almacenar la sesión del usuario
const CLAVE_SESION_AUTH = "sesion_raices";

/**
 * obtenerRutaBaseAuth()
 * Devuelve el prefijo hacia la raíz del proyecto ("" en la raíz o "../" en
 * subcarpetas como login/, recorrido/, eventos/ y articulo/).
 * Prioriza el atributo data-base-path del <body> o RUTA_BASE_LAYOUT.
 */
function obtenerRutaBaseAuth() {
  const prefijoBody = document.body ? document.body.getAttribute("data-base-path") : null;
  if (prefijoBody !== null) {
    return prefijoBody === "" || prefijoBody.endsWith("/") ? prefijoBody : prefijoBody + "/";
  }
  if (typeof RUTA_BASE_LAYOUT !== "undefined") {
    return RUTA_BASE_LAYOUT;
  }
  return "";
}

/* =====================================================================
   FUNCIONES AUXILIARES DE SESIÓN Y MENSAJES VISUALES
   ===================================================================== */

/**
 * leerSesionGuardada()
 * Lee y convierte desde JSON la sesión guardada en localStorage.
 * Devuelve el objeto { id, nombre, email, rol } o null si no existe.
 */
function leerSesionGuardada() {
  try {
    const sesionTexto = localStorage.getItem(CLAVE_SESION_AUTH);
    if (!sesionTexto) {
      return null;
    }
    return JSON.parse(sesionTexto);
  } catch (error) {
    return null;
  }
}

/**
 * esAdminActivo()
 * Devuelve true SOLO si existe una sesión en localStorage ("sesion_raices")
 * y su rol es "administrador". Es el único criterio para mostrar los botones
 * de gestión (nuevo / editar / desactivar) y los registros no publicados.
 */
function esAdminActivo() {
  const sesion = leerSesionGuardada();
  return Boolean(sesion && sesion.rol === "administrador");
}

/**
 * actualizarVisibilidadAdmin()
 * Activa o desactiva la clase .es-admin en <body>. El CSS muestra los
 * elementos .solo-admin únicamente cuando esa clase existe, por lo que los
 * botones de administración aparecen/desaparecen al instante (login o logout).
 */
function actualizarVisibilidadAdmin() {
  if (document.body) {
    $(document.body).toggleClass("es-admin", esAdminActivo());
  }
}

/**
 * mostrarMensajeLogin(texto, esExito)
 * Muestra mensajes de validación, cuenta suspendida o bienvenida dentro
 * de #mensajeLogin con animación jQuery .fadeIn().
 */
function mostrarMensajeLogin(texto, esExito) {
  const $mensaje = $("#mensajeLogin");

  // Ajustamos el color según si es un mensaje de éxito o de error
  if (esExito) {
    $mensaje
      .removeClass("text-red-700")
      .addClass("text-[#9E7B36] font-semibold");
  } else {
    $mensaje
      .removeClass("text-[#9E7B36] font-semibold")
      .addClass("text-red-700");
  }

  // Ocultamos brevemente y mostramos suavemente con .fadeIn()
  $mensaje.stop(true, true).hide().text(texto).fadeIn(250);
}

/* =====================================================================
   1. LÓGICA DE LOGIN (login/index.html)
   ===================================================================== */

/**
 * alternarVisibilidadPassword()
 * Alterna el atributo type de #loginPassword entre "password" y "text"
 * usando jQuery .attr() y cambia el ícono de Bootstrap Icons.
 */
function alternarVisibilidadPassword() {
  const $inputPassword = $("#loginPassword");
  const $icono = $("#btnTogglePassword i");
  const $boton = $("#btnTogglePassword");

  // Verificamos el tipo actual del campo contraseña
  const esOculta = $inputPassword.attr("type") === "password";

  if (esOculta) {
    // Mostrar contraseña en texto claro y cambiar ícono a ojo tachado
    $inputPassword.attr("type", "text");
    $icono.removeClass("bi-eye").addClass("bi-eye-slash");
    $boton.attr("aria-pressed", "true").attr("aria-label", "Ocultar contraseña");
  } else {
    // Ocultar contraseña nuevamente y restaurar ícono de ojo normal
    $inputPassword.attr("type", "password");
    $icono.removeClass("bi-eye-slash").addClass("bi-eye");
    $boton.attr("aria-pressed", "false").attr("aria-label", "Mostrar contraseña");
  }
}

/**
 * buscarUsuarioLogin(email, password)
 * Consulta la tabla `users` de Supabase filtrando por correo y contraseña.
 * Devuelve el usuario (sin password_hash) o null si no hay coincidencia.
 */
async function buscarUsuarioLogin(email, password) {
  if (typeof supabaseConsultar !== "function") {
    throw new Error("supabase-config.js no está disponible");
  }

  const filas = await supabaseConsultar(
    "users",
    "select=id,nombre,email,rol,activo" +
      "&email=eq." + encodeURIComponent(email) +
      "&password_hash=eq." + encodeURIComponent(password) +
      "&limit=1"
  );
  return filas.length > 0 ? filas[0] : null;
}

/**
 * manejarSubmitLogin(event)
 * Valida las credenciales ingresadas en #formLogin contra la tabla `users`
 * de Supabase, controla cuentas suspendidas (activo === false) y guarda la
 * sesión en localStorage antes de redirigir a index.html.
 */
async function manejarSubmitLogin(event) {
  // Evitamos que el formulario recargue la página por defecto
  event.preventDefault();

  // Leemos los valores con JavaScript nativo
  const email = document.getElementById("loginEmail").value.trim().toLowerCase();
  const password = document.getElementById("loginPassword").value.trim();

  // Validación 1: verificar que ningún campo esté vacío
  if (!email || !password) {
    mostrarMensajeLogin("Por favor, completa tu correo electrónico y contraseña.", false);
    return;
  }

  // Validación 2: exigir una contraseña de mínimo 6 caracteres
  if (!esPasswordValidaAuth(password)) {
    mostrarMensajeLogin("La contraseña debe tener al menos 6 caracteres.", false);
    return;
  }

  // Bloqueamos el botón mientras se consulta la base de datos
  const boton = event.target.querySelector('button[type="submit"]');
  const textoOriginal = boton.textContent;
  boton.disabled = true;
  boton.textContent = "Verificando...";

  let usuarioEncontrado = null;
  try {
    // Buscamos coincidencia exacta de correo y contraseña (Supabase -> users)
    usuarioEncontrado = await buscarUsuarioLogin(email, password);
  } catch (error) {
    console.error("auth.js: error al verificar credenciales", error);
    mostrarMensajeLogin("No se pudo verificar tu cuenta. Revisa tu conexión e inténtalo de nuevo.", false);
    boton.disabled = false;
    boton.textContent = textoOriginal;
    return;
  }

  // Caso A: credenciales incorrectas
  if (!usuarioEncontrado) {
    mostrarMensajeLogin("Correo electrónico o contraseña incorrectos.", false);
    boton.disabled = false;
    boton.textContent = textoOriginal;
    return;
  }

  // Caso B: el usuario existe pero su cuenta está suspendida (activo === false)
  // Garantizamos que no quede ninguna sesión activa en localStorage
  if (usuarioEncontrado.activo === false) {
    localStorage.removeItem(CLAVE_SESION_AUTH);
    mostrarMensajeLogin(
      "Tu cuenta se encuentra suspendida y no tiene permiso de acceso. Contacta con la curaduría del museo.",
      false
    );
    boton.disabled = false;
    boton.textContent = textoOriginal;
    return;
  }

  // Caso C: usuario válido y activo -> guardamos datos mínimos en localStorage
  const datosSesion = {
    id: usuarioEncontrado.id,
    nombre: usuarioEncontrado.nombre,
    email: usuarioEncontrado.email,
    rol: usuarioEncontrado.rol
  };

  localStorage.setItem(CLAVE_SESION_AUTH, JSON.stringify(datosSesion));

  // Mostramos saludo de bienvenida y redirigimos a la galería tras 1 segundo
  mostrarMensajeLogin(
    "¡Bienvenido, " + usuarioEncontrado.nombre + "! Redirigiendo a la galería...",
    true
  );

  setTimeout(function () {
    window.location.href = obtenerRutaBaseAuth() + "index.html";
  }, 1000);
}

/**
 * cargarCredencialesPrueba()
 * Dibuja en #credencialesPrueba tres cuentas de ejemplo (administrador,
 * usuario y cuenta suspendida) leídas de la tabla `users` de Supabase.
 * Un clic rellena el formulario.
 */
async function cargarCredencialesPrueba() {
  const $lista = $("#credencialesPrueba");
  let usuarios = [];

  try {
    usuarios = await supabaseConsultar("users", "select=nombre,email,password_hash,rol,activo&order=id.asc");
  } catch (error) {
    console.error("auth.js: no se pudieron cargar las cuentas de prueba desde Supabase", error);
    usuarios = [];
  }

  // Elegimos una cuenta representativa de cada tipo con .find() nativo
  const seleccion = [
    usuarios.find(function (u) { return u.rol === "administrador" && u.activo; }),
    usuarios.find(function (u) { return u.rol === "usuario" && u.activo; }),
    usuarios.find(function (u) { return !u.activo; })
  ].filter(Boolean);

  if (seleccion.length === 0) {
    $lista.html('<li class="opacity-60">No hay cuentas de prueba disponibles.</li>');
    return;
  }

  $lista.empty();
  seleccion.forEach(function (u) {
    const etiqueta = u.activo ? u.rol : "cuenta suspendida";
    $lista.append(
      "<li>" +
        '<button type="button" class="credencial-item" data-email="' + u.email + '" data-pass="' + u.password_hash + '">' +
          '<span class="credencial-item__correo">' + u.email + "</span>" +
          '<span class="credencial-item__meta">' + u.password_hash + ' &middot; <span class="credencial-item__rol">' + etiqueta + "</span></span>" +
        "</button>" +
      "</li>"
    );
  });
}

/**
 * rellenarDesdeCredencial(event)
 * Al pulsar una cuenta de prueba, copia su correo y clave en el formulario.
 */
function rellenarDesdeCredencial(event) {
  const boton = event.target.closest(".credencial-item");
  if (!boton) {
    return;
  }
  document.getElementById("loginEmail").value = boton.dataset.email;
  document.getElementById("loginPassword").value = boton.dataset.pass;
  document.getElementById("loginPassword").focus();
}

/* =====================================================================
   2. LÓGICA DE SESIÓN EN LA GALERÍA (index.html)
   ===================================================================== */

/**
 * cerrarSesionUsuario()
 * Elimina "sesion_raices" de localStorage, refresca la interfaz al instante,
 * reinicia el contador de Mi Recorrido a 0 y actualiza la vista actual
 * (mostrando #recorridoSinSesion si el usuario está en recorrido/index.html
 * o devolviendo los botones del catálogo a "GUARDAR").
 */
function cerrarSesionUsuario() {
  localStorage.removeItem(CLAVE_SESION_AUTH);
  verificarSesionUI();

  // Ocultamos de inmediato los botones de administración y avisamos a las vistas
  // (catalogo.js / eventos.js) para que retiren los registros no publicados
  actualizarVisibilidadAdmin();
  document.dispatchEvent(new Event("sesion:cerrada"));

  // Reiniciamos el contador de Mi Recorrido Cultural a 0 al cerrar sesión
  $("#contadorRecorrido").text(0);

  // Si está cargado recorrido.js, re-renderizamos el recorrido (muestra #recorridoSinSesion en recorrido/)
  if (typeof renderizarRecorrido === "function") {
    renderizarRecorrido();
  }
  // Aseguramos que cualquier botón del catálogo vuelva al estado "GUARDAR"
  if (typeof sincronizarBotonesCatalogo === "function") {
    sincronizarBotonesCatalogo();
  }
  // Ocultamos el resumen discreto de preferencias en el footer si existe
  if (typeof aplicarPreferenciasEnLayout === "function") {
    aplicarPreferenciasEnLayout();
  }

  // Redirigimos a la página principal (la ruta base funciona desde cualquier subcarpeta)
  window.location.href = obtenerRutaBaseAuth() + "index.html";
}

/**
 * verificarSesionUI()
 * Lee "sesion_raices" desde localStorage y actualiza:
 *  - #zonaSesionUsuario en el navbar:
 *      * Sin sesión: enlace "INGRESAR" con ícono bi-person hacia login/index.html.
 *      * Con sesión: botón desplegable "CUENTA" con bi-person + bi-chevron-down
 *        y tarjeta flotante #tarjetaMenuCuenta ("Mi cuenta" y "Cerrar sesión").
 *  - #formComentarioModal dentro del modal (visible con sesión, oculto con enlace a login si no).
 */
function verificarSesionUI() {
  const zonaSesion = document.getElementById("zonaSesionUsuario");
  if (!zonaSesion) {
    return;
  }

  const sesion = leerSesionGuardada();
  const $zonaSesion = $("#zonaSesionUsuario");
  const $formComentario = $("#formComentarioModal");
  const rutaBase = obtenerRutaBaseAuth();

  // Eliminamos cualquier aviso previo de login en comentarios para evitar duplicados
  $("#avisoLoginComentario").remove();

  // Sincronizamos los controles exclusivos del administrador (clase .es-admin en <body>)
  actualizarVisibilidadAdmin();

  if (sesion) {
    // --- USUARIO AUTENTICADO: botón "CUENTA" + menú desplegable ---
    const urlCuenta = rutaBase + "cuenta/index.html";
    const urlUsuarios = rutaBase + "usuarios/index.html";

    // "Gestionar usuarios": se renderiza SOLO si la sesión activa tiene rol "administrador"
    const htmlOpcionUsuarios = esAdminActivo()
      ? '<a href="' + urlUsuarios + '" class="menu-cuenta__opcion menu-cuenta__opcion--cuenta" role="menuitem">' +
          '<i class="bi bi-people" aria-hidden="true"></i>' +
          '<span>Gestionar usuarios</span>' +
        "</a>"
      : "";

    const htmlMenuCuenta =
      '<div class="menu-cuenta">' +
        '<button id="btnMenuCuenta" type="button" class="nav-rapido menu-cuenta__trigger" aria-haspopup="true" aria-expanded="false" aria-controls="tarjetaMenuCuenta" aria-label="Abrir menú de cuenta">' +
          '<i class="bi bi-person" aria-hidden="true"></i>' +
          '<span class="nav-rapido__texto">Cuenta</span>' +
          '<i class="bi bi-chevron-down menu-cuenta__flecha" aria-hidden="true"></i>' +
        "</button>" +
        '<div id="tarjetaMenuCuenta" class="menu-cuenta__tarjeta" role="menu" aria-label="Opciones de cuenta">' +
          '<a href="' + urlCuenta + '" class="menu-cuenta__opcion menu-cuenta__opcion--cuenta" role="menuitem">' +
            '<i class="bi bi-person-gear" aria-hidden="true"></i>' +
            '<span>Mi cuenta</span>' +
          "</a>" +
          htmlOpcionUsuarios +
          '<button id="btnCerrarSesion" type="button" class="menu-cuenta__opcion menu-cuenta__opcion--salir" role="menuitem">' +
            '<i class="bi bi-box-arrow-right" aria-hidden="true"></i>' +
            '<span>Cerrar sesión</span>' +
          "</button>" +
        "</div>" +
      "</div>";

    $zonaSesion.html(htmlMenuCuenta);

    // Mostramos el formulario de comentarios del modal
    if ($formComentario.length > 0) {
      $formComentario.show();
    }
  } else {
    // --- VISITANTE SIN SESIÓN: enlace "INGRESAR" hacia login/index.html ---
    const urlLogin = rutaBase + "login/index.html";

    const htmlAcceso =
      '<a href="' + urlLogin + '" class="nav-rapido" aria-label="Iniciar sesión">' +
        '<i class="bi bi-person" aria-hidden="true"></i>' +
        '<span class="nav-rapido__texto">Ingresar</span>' +
      "</a>";

    $zonaSesion.html(htmlAcceso);

    // Ocultamos #formComentarioModal y mostramos un enlace para iniciar sesión antes de comentar
    if ($formComentario.length > 0) {
      $formComentario.hide();
      $formComentario.after(
        '<div id="avisoLoginComentario" class="border border-[#E5E0D8] bg-[#FAF8F5] p-4 text-sm text-[#5C5852]">' +
          '<p class="mb-2">Inicia sesión para compartir tus comentarios sobre esta pieza.</p>' +
          '<a href="' + urlLogin + '" class="text-[#9E7B36] font-semibold underline hover:text-[#0F0F0F] transition">' +
            '<i class="bi bi-box-arrow-in-right"></i> Iniciar sesión para comentar' +
          "</a>" +
        "</div>"
      );
    }
  }
}

/* =====================================================================
   3. REGLAS DE VALIDACIÓN COMPARTIDAS (login y registro/registro.js)
   ===================================================================== */

// Longitud mínima de contraseña y formato de correo (fuente única)
const PASSWORD_MINIMA_AUTH = 6;
const REGEX_CORREO_AUTH = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * esCorreoValidoAuth(email)
 * Devuelve true si el texto tiene un formato de correo electrónico válido.
 */
function esCorreoValidoAuth(email) {
  return REGEX_CORREO_AUTH.test(String(email || "").trim());
}

/**
 * esPasswordValidaAuth(password)
 * Devuelve true si la contraseña alcanza la longitud mínima exigida.
 */
function esPasswordValidaAuth(password) {
  return String(password || "").length >= PASSWORD_MINIMA_AUTH;
}

/**
 * escaparHtmlAuth(texto)
 * Escapa caracteres especiales antes de insertar texto del usuario con .html().
 */
function escaparHtmlAuth(texto) {
  return String(texto === undefined || texto === null ? "" : texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* =====================================================================
   4. MENÚ DESPLEGABLE DE CUENTA (navbar) Y MODAL DE SUSPENSIÓN
   ===================================================================== */

// Elemento que tenía el foco antes de abrir el modal (para devolverlo al cerrar)
let elementoFocoPrevioSuspension = null;

/**
 * cerrarMenuCuenta()
 * Oculta la tarjeta flotante con .fadeOut() y actualiza aria-expanded.
 */
function cerrarMenuCuenta() {
  const $tarjeta = $("#tarjetaMenuCuenta");
  if ($tarjeta.length === 0 || !$tarjeta.is(":visible")) {
    return;
  }
  $tarjeta.stop(true, true).fadeOut(150);
  $("#btnMenuCuenta").attr("aria-expanded", "false");
}

/**
 * alternarMenuCuenta()
 * Muestra u oculta la tarjeta flotante #tarjetaMenuCuenta con .fadeToggle()
 * y sincroniza aria-expanded para rotar la flecha bi-chevron-down.
 */
function alternarMenuCuenta() {
  const $tarjeta = $("#tarjetaMenuCuenta");
  if ($tarjeta.length === 0) {
    return;
  }
  const seAbrira = !$tarjeta.is(":visible");
  $tarjeta.stop(true, true).fadeToggle(180);
  $("#btnMenuCuenta").attr("aria-expanded", seAbrira ? "true" : "false");
}

/**
 * inyectarModalSuspenderCuenta()
 * Crea (una sola vez) el modal global #modalSuspenderCuenta con segunda
 * confirmación. Fondo oscuro translúcido, bordes rectos y acento dorado.
 */
function inyectarModalSuspenderCuenta() {
  if (document.getElementById("modalSuspenderCuenta")) {
    return;
  }

  const modalHTML =
    '<div id="modalSuspenderCuenta" class="modal-pagina modal-suspender" role="alertdialog" aria-modal="true" aria-labelledby="tituloSuspension" aria-describedby="textoSuspension">' +
      '<div class="caja-modal-pagina modal-suspender__caja">' +
        '<p class="modal-pagina__kicker"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i> Acción irreversible</p>' +
        '<h2 id="tituloSuspension" class="modal-pagina__titulo">¿Suspender tu cuenta?</h2>' +
        '<div class="linea-dorada my-5"></div>' +
        '<div id="textoSuspension" class="modal-pagina__contenido">' +
          "<p>Si suspendes tu cuenta <strong>ya no podrás volver a iniciar sesión</strong> con este correo.</p>" +
          "<p>Además, <strong>perderás los datos asociados a la cuenta</strong>: tu Mi Recorrido Cultural (artículos y eventos guardados) y tus preferencias.</p>" +
          "<p>Esta decisión requiere una segunda confirmación.</p>" +
        "</div>" +
        '<p id="mensajeSuspension" class="modal-suspender__mensaje" role="alert" aria-live="assertive"></p>' +
        '<div class="modal-suspender__acciones">' +
          '<button id="btnCancelarSuspension" type="button" class="btn-contorno modal-suspender__btn-cancelar">Cancelar</button>' +
          '<button id="btnConfirmarSuspension" type="button" class="modal-suspender__btn-confirmar">Confirmar suspensión</button>' +
        "</div>" +
      "</div>" +
    "</div>";

  $("body").append(modalHTML);
}

/**
 * abrirModalSuspender()
 * Cierra el menú de cuenta y abre el modal de confirmación con .fadeIn().
 */
function abrirModalSuspender() {
  if (!leerSesionGuardada()) {
    return;
  }
  inyectarModalSuspenderCuenta();
  cerrarMenuCuenta();

  elementoFocoPrevioSuspension = document.activeElement;
  $("#mensajeSuspension").text("");
  $("#btnConfirmarSuspension").prop("disabled", false).text("Confirmar suspensión");
  $("#btnCancelarSuspension").prop("disabled", false);

  $("#modalSuspenderCuenta").addClass("abierto").css("display", "flex").hide().fadeIn(220);
  // Foco inicial en la opción segura (Cancelar)
  const btnCancelar = document.getElementById("btnCancelarSuspension");
  if (btnCancelar) {
    btnCancelar.focus();
  }
}

/**
 * cerrarModalSuspender()
 * Cierra el modal sin hacer cambios y devuelve el foco al elemento previo.
 */
function cerrarModalSuspender() {
  const $modal = $("#modalSuspenderCuenta");
  if ($modal.length === 0 || !$modal.hasClass("abierto")) {
    return;
  }
  $modal.stop(true, true).fadeOut(180, function () {
    $(this).removeClass("abierto");
  });
  if (elementoFocoPrevioSuspension && typeof elementoFocoPrevioSuspension.focus === "function") {
    elementoFocoPrevioSuspension.focus();
  }
}

/**
 * confirmarSuspensionCuenta()
 * Pone activo = false en `users`, borra los datos locales del usuario y la
 * sesión, informa con un mensaje breve y redirige a index.html.
 */
async function confirmarSuspensionCuenta() {
  const sesion = leerSesionGuardada();
  if (!sesion || !sesion.id) {
    cerrarModalSuspender();
    return;
  }

  const $btnConfirmar = $("#btnConfirmarSuspension");
  $btnConfirmar.prop("disabled", true).text("Suspendiendo...");
  $("#btnCancelarSuspension").prop("disabled", true);

  let actualizado = false;
  try {
    actualizado = await suspenderUsuarioSupabase(sesion.id);
  } catch (error) {
    console.error("auth.js: error al suspender la cuenta", error);
  }

  if (!actualizado) {
    $("#mensajeSuspension")
      .removeClass("modal-suspender__mensaje--exito")
      .stop(true, true).hide()
      .text("No se pudo suspender la cuenta. Revisa tu conexión e inténtalo de nuevo.")
      .fadeIn(200);
    $btnConfirmar.prop("disabled", false).text("Confirmar suspensión");
    $("#btnCancelarSuspension").prop("disabled", false);
    return;
  }

  // Borramos los datos locales asociados a la cuenta y la sesión
  localStorage.removeItem("mi_recorrido_bolivia_" + sesion.id);
  localStorage.removeItem("mi_recorrido_eventos_" + sesion.id);
  localStorage.removeItem("mi_recorrido_notas_" + sesion.id);
  localStorage.removeItem("preferencias_raices_" + sesion.id);
  localStorage.removeItem(CLAVE_SESION_AUTH);
  $("#contadorRecorrido").text(0);

  $("#mensajeSuspension")
    .addClass("modal-suspender__mensaje--exito")
    .stop(true, true).hide()
    .text("Tu cuenta fue suspendida. Te redirigimos a la página principal...")
    .fadeIn(200);
  $btnConfirmar.text("Cuenta suspendida");

  setTimeout(function () {
    window.location.href = obtenerRutaBaseAuth() + "index.html";
  }, 1800);
}

/**
 * registrarEventosCuenta()
 * Eventos nativos delegados en document (sobreviven a la inyección dinámica
 * del navbar por shared/layout.js): abrir/cerrar menú, cerrar sesión, clic
 * fuera, tecla Escape y modal de suspensión.
 */
function registrarEventosCuenta() {
  document.addEventListener("click", function (event) {
    const objetivo = event.target;

    // Botón "CUENTA": alterna el menú desplegable
    if (objetivo.closest("#btnMenuCuenta")) {
      alternarMenuCuenta();
      return;
    }

    // Opción "Cerrar sesión" dentro del menú desplegable
    if (objetivo.closest("#btnCerrarSesion")) {
      cerrarMenuCuenta();
      cerrarSesionUsuario();
      return;
    }

    // Botones "Suspender cuenta" (en cuenta/index.html u otras vistas)
    if (objetivo.closest('[data-accion="suspender-cuenta"]')) {
      abrirModalSuspender();
      return;
    }

    // Botones y fondo del modal de suspensión
    if (objetivo.closest("#btnConfirmarSuspension")) {
      confirmarSuspensionCuenta();
      return;
    }
    if (objetivo.closest("#btnCancelarSuspension") || objetivo.id === "modalSuspenderCuenta") {
      cerrarModalSuspender();
      return;
    }

    // Clic fuera de la tarjeta: se cierra el menú desplegable
    if (!objetivo.closest("#tarjetaMenuCuenta")) {
      cerrarMenuCuenta();
    }
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      cerrarMenuCuenta();
      cerrarModalSuspender();
    }
  });
}

// Registramos los eventos delegados una sola vez al cargar auth.js
registrarEventosCuenta();

/* =====================================================================
   INICIALIZACIÓN AL CARGAR EL DOM (DOMContentLoaded)
   ===================================================================== */

document.addEventListener("DOMContentLoaded", function () {
  // 0) Modal global de suspensión de cuenta (disponible en toda vista con auth.js)
  inyectarModalSuspenderCuenta();

  // 0b) Controles de administración visibles solo para rol "administrador"
  actualizarVisibilidadAdmin();

  // 1) Si estamos en login/index.html (existe #formLogin), activamos eventos de acceso
  const formLogin = document.getElementById("formLogin");
  if (formLogin) {
    // Evento click nativo para mostrar/ocultar contraseña
    const btnToggle = document.getElementById("btnTogglePassword");
    if (btnToggle) {
      btnToggle.addEventListener("click", alternarVisibilidadPassword);
    }

    // Evento submit nativo para validar credenciales
    formLogin.addEventListener("submit", manejarSubmitLogin);

    // Credenciales de prueba (desde Supabase) y relleno con un clic
    const listaCredenciales = document.getElementById("credencialesPrueba");
    if (listaCredenciales) {
      cargarCredencialesPrueba();
      listaCredenciales.addEventListener("click", rellenarDesdeCredencial);
    }
  }

  // 2) Si estamos en index.html (existe #zonaSesionUsuario), actualizamos la UI según sesión
  if (document.getElementById("zonaSesionUsuario")) {
    verificarSesionUI();
  }
});
