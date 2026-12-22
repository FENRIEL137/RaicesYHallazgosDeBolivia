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
  if (password.length < 6) {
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

  // Si existe la alerta flotante del museo, informamos el cierre de sesión
  if ($("#alertaSistema").length > 0) {
    $("#alertaSistema")
      .stop(true, true)
      .text("Has cerrado sesión correctamente.")
      .fadeIn(250)
      .delay(2200)
      .fadeOut(400);
  }
}

/**
 * verificarSesionUI()
 * Lee "sesion_raices" desde localStorage y actualiza:
 *  - #zonaSesionUsuario en el header (perfil + insignia de rol + salir, o botón de ingreso).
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

  // Eliminamos cualquier aviso previo de login en comentarios para evitar duplicados
  $("#avisoLoginComentario").remove();

  if (sesion) {
    // --- USUARIO AUTENTICADO ---
    // Insignia visual diferenciada por rol:
    // - administrador: dorado Louvre (#C5A059) con texto negro museo
    // - usuario: marfil discreto (#FAF8F5) con borde sutil
    const esAdmin = sesion.rol === "administrador";
    const textoRol = esAdmin ? "ADMINISTRADOR" : "USUARIO";
    const clasesInsigniaRol = esAdmin
      ? "bg-[#C5A059] text-[#0F0F0F] border border-[#C5A059]"
      : "bg-[#FAF8F5] text-[#1A1A1A] border border-[#E5E0D8]";

    const htmlPerfil =
      '<div class="flex items-center gap-3 flex-wrap justify-end">' +
        '<div class="flex items-center gap-2 text-right">' +
          '<i class="bi bi-person-circle text-[#C5A059] text-base" aria-hidden="true"></i>' +
          '<span class="text-white font-medium text-xs md:text-sm">' + sesion.nombre + "</span>" +
          '<span class="' + clasesInsigniaRol + ' text-[10px] uppercase tracking-widest font-semibold px-2 py-0.5">' +
            textoRol +
          "</span>" +
        "</div>" +
        '<button id="btnCerrarSesion" type="button" class="btn-contorno !py-1 !px-3 text-xs">' +
          '<i class="bi bi-box-arrow-right" aria-hidden="true"></i> Salir' +
        "</button>" +
      "</div>";

    $zonaSesion.html(htmlPerfil);

    // Mostramos el formulario de comentarios del modal
    if ($formComentario.length > 0) {
      $formComentario.show();
    }

    // Registramos el evento click nativo en #btnCerrarSesion
    const btnCerrarSesion = document.getElementById("btnCerrarSesion");
    if (btnCerrarSesion) {
      btnCerrarSesion.addEventListener("click", cerrarSesionUsuario);
    }
  } else {
    // --- VISITANTE SIN SESIÓN ---
    // Calculamos la ruta base para enlazar correctamente a login/index.html desde raíz o subcarpetas
    const rutaBase = obtenerRutaBaseAuth();
    const urlLogin = rutaBase + "login/index.html";

    // Mostramos el botón de acceso hacia login/index.html
    const htmlAcceso =
      '<a href="' + urlLogin + '" class="btn-contorno inline-flex items-center gap-2">' +
        '<i class="bi bi-person"></i>' +
        '<span>Acceso Curatorial / Iniciar Sesión</span>' +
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
   INICIALIZACIÓN AL CARGAR EL DOM (DOMContentLoaded)
   ===================================================================== */

document.addEventListener("DOMContentLoaded", function () {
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
