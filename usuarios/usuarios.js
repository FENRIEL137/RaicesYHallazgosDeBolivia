/* =====================================================================
   usuarios/usuarios.js — Gestión de usuarios (exclusiva para administradores)
   Proyecto: Raíces y Hallazgos de Bolivia (UPDS — Diseño Web II)

   Regla híbrida obligatoria:
     - JavaScript nativo (ES6): eventos (input / change / click / keydown),
       validaciones, fetch() a Supabase (helpers de js/supabase-config.js)
       y lectura de localStorage.
     - jQuery ($): manipulación del DOM (.html(), .text(), .addClass(),
       .removeClass()) y transiciones (.fadeIn(), .fadeOut()).
   ===================================================================== */

// Usuarios traídos de Supabase y conteo de comentarios por user_id
let usUsuarios = [];
let usComentarios = {};

// ID del usuario abierto en #modalDetalleUsuario (null = cerrado)
let usDetalleId = null;

const US_MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"
];

/* =====================================================================
   UTILIDADES
   ===================================================================== */

/** usEscapar(texto): evita inyección de HTML al pintar datos de la base. */
function usEscapar(texto) {
  return String(texto === null || texto === undefined ? "" : texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** usFormatearFecha("2026-09-05") -> "5 de septiembre de 2026" (sin new Date() para evitar desfases). */
function usFormatearFecha(valor) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(valor || ""));
  if (!m) {
    return "No disponible";
  }
  return parseInt(m[3], 10) + " de " + US_MESES[parseInt(m[2], 10) - 1] + " de " + m[1];
}

/** usContarLocal(clave): cantidad de elementos de un arreglo JSON en localStorage. */
function usContarLocal(clave) {
  try {
    const lista = JSON.parse(localStorage.getItem(clave) || "[]");
    return Array.isArray(lista) ? lista.length : 0;
  } catch (error) {
    return 0;
  }
}

/** usMostrarAlerta(mensaje): notificación flotante en #alertaSistema. */
function usMostrarAlerta(mensaje) {
  $("#alertaSistema").stop(true, true).text(mensaje).fadeIn(250).delay(2600).fadeOut(400);
}

/** usBuscarPorId(id): devuelve el usuario cargado con ese id. */
function usBuscarPorId(id) {
  return usUsuarios.find(function (u) { return Number(u.id) === Number(id); });
}

/** usEsYoMismo(id): true si el id corresponde a la sesión activa. */
function usEsYoMismo(id) {
  const sesion = typeof leerSesionGuardada === "function" ? leerSesionGuardada() : null;
  return Boolean(sesion && Number(sesion.id) === Number(id));
}

/* =====================================================================
   RENDERIZADO Y FILTROS
   ===================================================================== */

/** usRenderizar(lista): dibuja las filas del listado con acciones rápidas. */
function usRenderizar(lista) {
  const $lista = $("#listaUsuarios");
  const $vacio = $("#usuariosSinResultados");

  $lista.empty();
  $("#contadorUsuarios").text(lista.length + (lista.length === 1 ? " usuario encontrado" : " usuarios encontrados"));

  if (lista.length === 0) {
    $vacio.removeClass("hidden").hide().fadeIn(250);
    return;
  }
  $vacio.addClass("hidden");

  let html = "";
  lista.forEach(function (u) {
    const esAdmin = u.rol === "administrador";
    const activa = u.activo !== false;
    const esYo = usEsYoMismo(u.id);

    html +=
      '<article class="usuario-fila' + (activa ? "" : " usuario-fila--suspendida") + '" role="listitem" data-id="' + u.id + '" tabindex="0" aria-label="Ver detalle de ' + usEscapar(u.nombre) + '">' +
        '<div class="usuario-fila__datos">' +
          '<p class="usuario-fila__nombre">' + usEscapar(u.nombre) + (esYo ? ' <span class="usuario-fila__yo">(tú)</span>' : "") + "</p>" +
          '<p class="usuario-fila__correo"><i class="bi bi-envelope" aria-hidden="true"></i> ' + usEscapar(u.email) + "</p>" +
        "</div>" +
        '<div class="usuario-fila__insignias">' +
          '<span class="' + (esAdmin ? "badge-rol-admin" : "badge-rol-usuario") + '">' + (esAdmin ? "Administrador" : "Usuario") + "</span>" +
          '<span class="insignia-estado ' + (activa ? "insignia-estado--activa" : "insignia-estado--suspendida") + '">' + (activa ? "Activa" : "Suspendida") + "</span>" +
        "</div>" +
        '<div class="usuario-fila__acciones">' +
          '<button type="button" class="btn-usuario-estado usuario-accion' + (activa ? "" : " usuario-accion--activar") + '" data-id="' + u.id + '" title="' + (activa ? "Suspender cuenta" : "Activar cuenta") + '">' +
            '<i class="bi ' + (activa ? "bi-person-slash" : "bi-person-check") + '" aria-hidden="true"></i> ' + (activa ? "Suspender" : "Activar") +
          "</button>" +
          '<button type="button" class="btn-usuario-rol usuario-accion" data-id="' + u.id + '" title="' + (esAdmin ? "Cambiar a usuario" : "Cambiar a administrador") + '">' +
            '<i class="bi bi-shield-check" aria-hidden="true"></i> ' + (esAdmin ? "Hacer usuario" : "Hacer admin") +
          "</button>" +
        "</div>" +
      "</article>";
  });

  $lista.html(html).hide().fadeIn(250);
}

/** usFiltrar(): combina buscador, rol y estado en tiempo real. */
function usFiltrar() {
  const texto = document.getElementById("buscadorUsuarios").value.trim().toLowerCase();
  const rol = document.getElementById("filtroRolUsuario").value;
  const estado = document.getElementById("filtroEstadoUsuario").value;

  const filtrados = usUsuarios.filter(function (u) {
    const coincideTexto =
      texto === "" ||
      String(u.nombre || "").toLowerCase().indexOf(texto) !== -1 ||
      String(u.email || "").toLowerCase().indexOf(texto) !== -1;
    const coincideRol = rol === "" || u.rol === rol;
    const activa = u.activo !== false;
    const coincideEstado = estado === "" || (estado === "activa" ? activa : !activa);
    return coincideTexto && coincideRol && coincideEstado;
  });

  usRenderizar(filtrados);
}

/* =====================================================================
   ACCIONES: CAMBIAR ESTADO Y ROL (UPDATE en `users`)
   ===================================================================== */

/**
 * usCambiarEstado(id)
 * Alterna activo true/false. Si el administrador se suspende a sí mismo pide
 * confirmación y, si acepta, cierra su sesión.
 */
async function usCambiarEstado(id) {
  const usuario = usBuscarPorId(id);
  if (!usuario || !esAdminActivo()) {
    return false;
  }

  const nuevoEstado = usuario.activo === false;   // si estaba suspendida -> activar
  const esYo = usEsYoMismo(id);

  if (esYo && !nuevoEstado) {
    const acepta = window.confirm(
      "Estás a punto de suspender TU PROPIA cuenta. Perderás el acceso de inmediato y se cerrará tu sesión. ¿Continuar?"
    );
    if (!acepta) {
      return false;
    }
  }

  try {
    const filas = await supabaseActualizar("users", "id=eq." + encodeURIComponent(id), { activo: nuevoEstado });
    if (!Array.isArray(filas) || filas.length === 0) {
      throw new Error("Sin filas actualizadas");
    }
  } catch (error) {
    console.error("usuarios.js: error al cambiar el estado", error);
    usMostrarAlerta("No se pudo cambiar el estado de la cuenta.");
    return false;
  }

  usuario.activo = nuevoEstado;

  if (esYo && !nuevoEstado) {
    localStorage.removeItem(CLAVE_SESION_AUTH);
    window.location.href = obtenerRutaBaseAuth() + "index.html";
    return true;
  }

  usMostrarAlerta(
    "Cuenta de «" + usuario.nombre + "» " + (nuevoEstado ? "activada." : "suspendida.")
  );
  usFiltrar();
  usRefrescarDetalle();
  return true;
}

/**
 * usCambiarRol(id, nuevoRol)
 * Cambia el rol entre "usuario" y "administrador". Si nuevoRol es undefined
 * alterna el actual. Quitarse el rol de administrador a uno mismo pide confirmación.
 */
async function usCambiarRol(id, nuevoRol) {
  const usuario = usBuscarPorId(id);
  if (!usuario || !esAdminActivo()) {
    return false;
  }

  const rolDestino = nuevoRol || (usuario.rol === "administrador" ? "usuario" : "administrador");
  if (rolDestino === usuario.rol) {
    return false;
  }
  const esYo = usEsYoMismo(id);

  if (esYo && rolDestino !== "administrador") {
    const acepta = window.confirm(
      "Estás a punto de quitarte el rol de administrador. Perderás el acceso a este panel. ¿Continuar?"
    );
    if (!acepta) {
      return false;
    }
  }

  try {
    const filas = await supabaseActualizar("users", "id=eq." + encodeURIComponent(id), { rol: rolDestino });
    if (!Array.isArray(filas) || filas.length === 0) {
      throw new Error("Sin filas actualizadas");
    }
  } catch (error) {
    console.error("usuarios.js: error al cambiar el rol", error);
    usMostrarAlerta("No se pudo cambiar el rol de la cuenta.");
    return false;
  }

  usuario.rol = rolDestino;

  // Si cambió el rol de la sesión activa, actualizamos localStorage
  if (esYo) {
    const sesion = leerSesionGuardada();
    if (sesion) {
      sesion.rol = rolDestino;
      localStorage.setItem(CLAVE_SESION_AUTH, JSON.stringify(sesion));
    }
    if (rolDestino !== "administrador") {
      window.location.href = obtenerRutaBaseAuth() + "index.html";
      return true;
    }
  }

  usMostrarAlerta("Rol de «" + usuario.nombre + "» actualizado a " + (rolDestino === "administrador" ? "administrador." : "usuario."));
  usFiltrar();
  usRefrescarDetalle();
  return true;
}

/* =====================================================================
   MODAL DE DETALLE (#modalDetalleUsuario)
   ===================================================================== */

/** usRefrescarDetalle(): sincroniza insignias, botón de estado y selector de rol del modal abierto. */
function usRefrescarDetalle() {
  if (usDetalleId === null) {
    return;
  }
  const u = usBuscarPorId(usDetalleId);
  if (!u) {
    return;
  }
  const esAdmin = u.rol === "administrador";
  const activa = u.activo !== false;

  $("#detalleInsigniaRol")
    .attr("class", esAdmin ? "badge-rol-admin" : "badge-rol-usuario")
    .text(esAdmin ? "Administrador" : "Usuario");
  $("#detalleInsigniaEstado")
    .attr("class", "insignia-estado " + (activa ? "insignia-estado--activa" : "insignia-estado--suspendida"))
    .text(activa ? "Activa" : "Suspendida");

  $("#btnEstadoDetalle")
    .toggleClass("form-admin__desactivar--reactivar", !activa)
    .text(activa ? "Suspender cuenta" : "Activar cuenta");

  $("#btnRolAdministrador").toggleClass("activo", esAdmin).attr("aria-pressed", esAdmin ? "true" : "false");
  $("#btnRolUsuario").toggleClass("activo", !esAdmin).attr("aria-pressed", esAdmin ? "false" : "true");
}

/** usAbrirDetalle(id): rellena y muestra el modal con .fadeIn(). */
function usAbrirDetalle(id) {
  const u = usBuscarPorId(id);
  if (!u) {
    return;
  }
  usDetalleId = Number(u.id);

  $("#detalleNombre").text(u.nombre);
  $("#detalleNombreDato").text(u.nombre);
  $("#detalleEmail").text(u.email);
  $("#detalleCreada").text(usFormatearFecha(u.created_at));
  $("#detalleArticulos").text(usContarLocal("mi_recorrido_bolivia_" + u.id));
  $("#detalleEventos").text(usContarLocal("mi_recorrido_eventos_" + u.id));
  $("#detalleComentarios").text(usComentarios[u.id] || 0);
  $("#mensajeDetalleUsuario").text("");
  usRefrescarDetalle();

  $("#modalDetalleUsuario")
    .attr("aria-hidden", "false")
    .addClass("abierto")
    .css("display", "flex")
    .hide()
    .fadeIn(220);
}

/** usCerrarDetalle(): oculta el modal con .fadeOut(). */
function usCerrarDetalle() {
  const $modal = $("#modalDetalleUsuario");
  if (!$modal.is(":visible")) {
    return;
  }
  $modal.stop(true, true).fadeOut(180, function () {
    $(this).removeClass("abierto").attr("aria-hidden", "true");
  });
  usDetalleId = null;
}

/* =====================================================================
   CARGA DE DATOS E INICIALIZACIÓN
   ===================================================================== */

/** usCargarDatos(): consulta `users` y el conteo de comentarios por usuario en Supabase. */
async function usCargarDatos() {
  const [resUsuarios, resComentarios] = await Promise.allSettled([
    supabaseConsultar("users", "select=id,nombre,email,rol,activo,created_at&order=id.asc"),
    supabaseConsultar("comments", "select=user_id&limit=10000")
  ]);

  if (resUsuarios.status !== "fulfilled") {
    throw resUsuarios.reason;
  }
  usUsuarios = resUsuarios.value;

  usComentarios = {};
  if (resComentarios.status === "fulfilled") {
    resComentarios.value.forEach(function (c) {
      usComentarios[c.user_id] = (usComentarios[c.user_id] || 0) + 1;
    });
  }
}

/** usAplicarAcceso(): muestra el panel solo a administradores; el resto ve el aviso restringido. */
function usAplicarAcceso() {
  if (esAdminActivo()) {
    $("#usuariosRestringido").hide();
    $("#usuariosContenido").removeAttr("hidden").hide().fadeIn(250);
    return true;
  }
  $("#usuariosContenido").hide();
  $("#usuariosRestringido").removeAttr("hidden").hide().fadeIn(250);
  return false;
}

async function inicializarUsuarios() {
  if (!usAplicarAcceso()) {
    return;
  }

  // Filtros en tiempo real (JavaScript nativo)
  document.getElementById("buscadorUsuarios").addEventListener("input", usFiltrar);
  document.getElementById("filtroRolUsuario").addEventListener("change", usFiltrar);
  document.getElementById("filtroEstadoUsuario").addEventListener("change", usFiltrar);
  document.getElementById("btnLimpiarFiltrosUsuarios").addEventListener("click", function () {
    document.getElementById("buscadorUsuarios").value = "";
    document.getElementById("filtroRolUsuario").value = "";
    document.getElementById("filtroEstadoUsuario").value = "";
    usFiltrar();
  });

  // Delegación en el listado: botones rápidos (sin abrir el detalle) o abrir detalle
  const lista = document.getElementById("listaUsuarios");
  lista.addEventListener("click", function (event) {
    const btnEstado = event.target.closest(".btn-usuario-estado");
    if (btnEstado) {
      event.stopPropagation();
      usCambiarEstado(btnEstado.dataset.id);
      return;
    }
    const btnRol = event.target.closest(".btn-usuario-rol");
    if (btnRol) {
      event.stopPropagation();
      usCambiarRol(btnRol.dataset.id);
      return;
    }
    const fila = event.target.closest(".usuario-fila");
    if (fila) {
      usAbrirDetalle(fila.dataset.id);
    }
  });
  lista.addEventListener("keydown", function (event) {
    if (event.target.closest(".usuario-accion")) {
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      const fila = event.target.closest(".usuario-fila");
      if (fila) {
        event.preventDefault();
        usAbrirDetalle(fila.dataset.id);
      }
    }
  });

  // Controles del modal de detalle
  const modal = document.getElementById("modalDetalleUsuario");
  document.getElementById("btnCerrarDetalleUsuario").addEventListener("click", usCerrarDetalle);
  document.getElementById("btnCerrarDetalleUsuario2").addEventListener("click", usCerrarDetalle);
  modal.addEventListener("click", function (event) {
    if (event.target === modal) {
      usCerrarDetalle();
    }
  });
  document.getElementById("btnEstadoDetalle").addEventListener("click", function () {
    if (usDetalleId !== null) {
      usCambiarEstado(usDetalleId);
    }
  });
  document.querySelectorAll(".selector-rol__opcion").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (usDetalleId !== null) {
        usCambiarRol(usDetalleId, btn.dataset.rol);
      }
    });
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      usCerrarDetalle();
    }
  });

  // Al cerrar sesión desde el navbar, ocultamos el panel de inmediato
  document.addEventListener("sesion:cerrada", function () {
    usCerrarDetalle();
    usAplicarAcceso();
  });

  // Carga de datos desde Supabase
  try {
    await usCargarDatos();
  } catch (error) {
    console.error("usuarios.js: error al cargar usuarios", error);
    $("#contadorUsuarios").text("No disponible");
    $("#usuariosEstado")
      .html('<i class="bi bi-wifi-off"></i><p>No se pudo cargar la lista de usuarios. Revisa tu conexión e inténtalo de nuevo.</p>');
    return;
  }

  $("#usuariosEstado").addClass("hidden");
  usFiltrar();
}

document.addEventListener("DOMContentLoaded", inicializarUsuarios);
