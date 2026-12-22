/* =====================================================================
   registro/registro.js — Registro de nuevos usuarios
   Proyecto: Raíces y Hallazgos de Bolivia (UPDS — Diseño Web II)

   Regla híbrida obligatoria:
     - JavaScript Nativo (ES6): eventos (addEventListener), validaciones,
       consultas/inserciones a Supabase con fetch() (helpers de
       js/supabase-config.js) y manejo de la redirección.
     - jQuery ($): manipulación del DOM (.attr(), .text(), .addClass(),
       .removeClass()) y efectos (.fadeIn()).

   Reutiliza las reglas de validación de login/auth.js:
   esCorreoValidoAuth() y esPasswordValidaAuth() (mínimo 6 caracteres).
   ===================================================================== */

/**
 * obtenerRutaBaseRegistro()
 * Prefijo hacia la raíz del proyecto ("../" desde registro/).
 */
function obtenerRutaBaseRegistro() {
  return typeof obtenerRutaBaseAuth === "function" ? obtenerRutaBaseAuth() : "../";
}

/**
 * mostrarMensajeRegistro(texto, esExito)
 * Muestra un error o el éxito en #mensajeRegistro con .fadeIn().
 */
function mostrarMensajeRegistro(texto, esExito) {
  const $mensaje = $("#mensajeRegistro");

  if (esExito) {
    $mensaje.removeClass("text-red-700").addClass("text-[#7A5C1F] font-semibold");
  } else {
    $mensaje.removeClass("text-[#7A5C1F] font-semibold").addClass("text-red-700");
  }

  $mensaje.stop(true, true).hide().text(texto).fadeIn(250);
}

/**
 * alternarPasswordRegistro(boton)
 * Muestra/oculta la contraseña del campo indicado en data-toggle-password y
 * cambia el ícono bi-eye / bi-eye-slash junto con aria-pressed y aria-label.
 */
function alternarPasswordRegistro(boton) {
  const $boton = $(boton);
  const $campo = $("#" + $boton.attr("data-toggle-password"));
  const $icono = $boton.find("i");
  const estaOculta = $campo.attr("type") === "password";

  if (estaOculta) {
    $campo.attr("type", "text");
    $icono.removeClass("bi-eye").addClass("bi-eye-slash");
    $boton.attr("aria-pressed", "true").attr("aria-label", "Ocultar contraseña");
  } else {
    $campo.attr("type", "password");
    $icono.removeClass("bi-eye-slash").addClass("bi-eye");
    $boton.attr("aria-pressed", "false").attr("aria-label", "Mostrar contraseña");
  }
}

/**
 * validarDatosRegistro(datos)
 * Validaciones locales (sin red). Devuelve un texto de error o "" si todo es válido.
 */
function validarDatosRegistro(datos) {
  // 1) Ningún campo vacío
  if (!datos.nombre || !datos.email || !datos.password || !datos.confirmacion) {
    return "Por favor, completa todos los campos del formulario.";
  }
  // 2) Formato de correo (regla de login/auth.js)
  if (!esCorreoValidoAuth(datos.email)) {
    return "Ingresa un correo electrónico válido (ej. nombre@correo.com).";
  }
  // 3) Contraseña mínima (regla de login/auth.js)
  if (!esPasswordValidaAuth(datos.password)) {
    return "La contraseña debe tener al menos " + PASSWORD_MINIMA_AUTH + " caracteres.";
  }
  // 4) Las dos contraseñas deben ser exactamente iguales
  if (datos.password !== datos.confirmacion) {
    return "Las contraseñas no coinciden. Verifícalas e inténtalo de nuevo.";
  }
  return "";
}

/**
 * verificarDisponibilidadRegistro(nombre, email)
 * Consulta `users` en Supabase. Devuelve un texto de error si el nombre ya lo
 * usa otro usuario con activo = true o si el correo ya está registrado;
 * devuelve "" si ambos están libres.
 */
async function verificarDisponibilidadRegistro(nombre, email) {
  // Nombre en uso por una cuenta ACTIVA (ilike = sin distinguir mayúsculas; sin comodines)
  const nombreSeguro = nombre.replace(/[%_*]/g, "");
  const porNombre = await supabaseConsultar(
    "users",
    "select=id&activo=eq.true&nombre=ilike." + encodeURIComponent(nombreSeguro) + "&limit=1"
  );
  if (porNombre.length > 0) {
    return "Ese nombre ya está siendo usado por otro usuario. Elige uno diferente.";
  }

  // Correo ya registrado (la columna email es única por cuenta)
  const porCorreo = await supabaseConsultar(
    "users",
    "select=id&email=eq." + encodeURIComponent(email) + "&limit=1"
  );
  if (porCorreo.length > 0) {
    return "Este correo electrónico ya está registrado. Intenta iniciar sesión.";
  }

  return "";
}

/**
 * manejarSubmitRegistro(event)
 * Valida, comprueba disponibilidad, inserta el usuario y redirige al login.
 */
async function manejarSubmitRegistro(event) {
  event.preventDefault();

  // Leemos los valores con JavaScript nativo
  const datos = {
    nombre: document.getElementById("regNombre").value.trim().replace(/\s+/g, " "),
    email: document.getElementById("regEmail").value.trim().toLowerCase(),
    password: document.getElementById("regPassword").value.trim(),
    confirmacion: document.getElementById("regPasswordConfirm").value.trim()
  };

  const errorLocal = validarDatosRegistro(datos);
  if (errorLocal) {
    mostrarMensajeRegistro(errorLocal, false);
    return;
  }

  // Bloqueamos el botón mientras se consulta/inserta en Supabase
  const boton = event.target.querySelector('button[type="submit"]');
  const textoOriginal = boton.textContent;
  boton.disabled = true;
  boton.textContent = "Creando cuenta...";

  try {
    const errorDisponibilidad = await verificarDisponibilidadRegistro(datos.nombre, datos.email);
    if (errorDisponibilidad) {
      mostrarMensajeRegistro(errorDisponibilidad, false);
      boton.disabled = false;
      boton.textContent = textoOriginal;
      return;
    }

    // Inserta en `users` (rol "usuario", activo true) y en `user_preferences`
    await registrarUsuarioSupabase({
      nombre: datos.nombre,
      email: datos.email,
      password: datos.password
    });
  } catch (error) {
    console.error("registro.js: error al registrar el usuario", error);
    mostrarMensajeRegistro("No se pudo crear la cuenta. Revisa tu conexión e inténtalo de nuevo.", false);
    boton.disabled = false;
    boton.textContent = textoOriginal;
    return;
  }

  mostrarMensajeRegistro("¡Tu cuenta se creó correctamente! Te llevamos al login para que inicies sesión...", true);
  boton.textContent = "Cuenta creada";

  setTimeout(function () {
    window.location.href = obtenerRutaBaseRegistro() + "login/index.html";
  }, 1500);
}

/* =====================================================================
   INICIALIZACIÓN
   ===================================================================== */
document.addEventListener("DOMContentLoaded", function () {
  const formRegistro = document.getElementById("formRegistro");
  if (!formRegistro) {
    return;
  }

  formRegistro.addEventListener("submit", manejarSubmitRegistro);

  // Botones mostrar/ocultar de ambos campos de contraseña
  document.querySelectorAll("[data-toggle-password]").forEach(function (boton) {
    boton.addEventListener("click", function () {
      alternarPasswordRegistro(boton);
    });
  });
});
