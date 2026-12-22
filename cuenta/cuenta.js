/* =====================================================================
   cuenta/cuenta.js — Ficha curatorial de la cuenta del usuario
   Proyecto: Raíces y Hallazgos de Bolivia (UPDS — Diseño Web II)

   Regla híbrida obligatoria:
     - JavaScript Nativo (ES6): lectura de localStorage, consultas a
       Supabase con fetch() (helpers de js/supabase-config.js), redirección
       y formateo de fechas.
     - jQuery ($): manipulación del DOM (.text(), .show(), .hide()) y
       efectos (.fadeIn()).

   El botón "Suspender cuenta" (data-accion="suspender-cuenta") y su modal
   los gestiona login/auth.js, igual que el del menú del navbar.
   ===================================================================== */

const MESES_CUENTA = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"
];

/**
 * formatearFechaCuenta(valor)
 * Convierte "AAAA-MM-DD" (o ISO con hora) en "5 de septiembre de 2026".
 * Se parsea el texto a mano para evitar desfases de zona horaria de new Date().
 */
function formatearFechaCuenta(valor) {
  const coincidencia = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(valor || ""));
  if (!coincidencia) {
    return "No disponible";
  }
  const mes = MESES_CUENTA[parseInt(coincidencia[2], 10) - 1];
  return parseInt(coincidencia[3], 10) + " de " + mes + " de " + coincidencia[1];
}

/**
 * contarElementosLocalStorage(clave)
 * Devuelve la cantidad de elementos de un arreglo JSON guardado en localStorage.
 */
function contarElementosLocalStorage(clave) {
  try {
    const lista = JSON.parse(localStorage.getItem(clave) || "[]");
    return Array.isArray(lista) ? lista.length : 0;
  } catch (error) {
    return 0;
  }
}

/**
 * cargarFichaCuenta()
 * Sin sesión muestra el aviso editorial con enlace al login;
 * con sesión consulta Supabase y localStorage para rellenar la ficha.
 */
async function cargarFichaCuenta() {
  const sesion = typeof leerSesionGuardada === "function" ? leerSesionGuardada() : null;

  // --- Sin sesión: aviso invitando a iniciar sesión ---
  if (!sesion || !sesion.id) {
    $("#cuentaFicha").hide();
    $("#cuentaSinSesion").hide().removeAttr("hidden").fadeIn(300);
    return;
  }

  $("#cuentaSinSesion").hide();
  $("#cuentaFicha").hide().removeAttr("hidden").fadeIn(300);

  // Datos disponibles al instante (sesión local)
  $("#cuentaNombre").text(sesion.nombre || "—");
  $("#cuentaEmail").text(sesion.email || "—");

  // Artículos y eventos guardados (localStorage por usuario)
  $("#cuentaArticulos").text(contarElementosLocalStorage("mi_recorrido_bolivia_" + sesion.id));
  $("#cuentaEventos").text(contarElementosLocalStorage("mi_recorrido_eventos_" + sesion.id));

  // Datos de la cuenta y total de comentarios desde Supabase (en paralelo)
  const [resUsuario, resComentarios] = await Promise.allSettled([
    obtenerUsuarioPorIdSupabase(sesion.id),
    contarComentariosUsuarioSupabase(sesion.id)
  ]);

  if (resUsuario.status === "fulfilled" && resUsuario.value) {
    const usuario = resUsuario.value;
    $("#cuentaNombre").text(usuario.nombre);
    $("#cuentaEmail").text(usuario.email);
    $("#cuentaCreada").text(formatearFechaCuenta(usuario.created_at));
  } else {
    $("#cuentaCreada").text("No disponible");
    $("#mensajeCuenta").text("No se pudieron actualizar algunos datos desde el servidor.").hide().fadeIn(250);
  }

  $("#cuentaComentarios").text(resComentarios.status === "fulfilled" ? resComentarios.value : "No disponible");
}

document.addEventListener("DOMContentLoaded", function () {
  cargarFichaCuenta();
});
