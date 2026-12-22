/* =====================================================================
   js/supabase-config.js — Configuración pública de Supabase y helpers
   de consulta REST con JavaScript nativo (fetch)
   Proyecto: Raíces y Hallazgos de Bolivia (UPDS — Diseño Web II)

   SEGURIDAD:
     - Aquí SOLO se utiliza la URL pública del proyecto y la clave
       pública "anon", protegida por políticas RLS en PostgreSQL.
     - JAMÁS se expone el Personal Access Token ni la clave service_role.
   ===================================================================== */

// Configuración pública del proyecto Supabase
const SUPABASE_URL = "https://fflkvvofslgxkeiwmgwv.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmbGt2dm9mc2xneGtlaXdtZ3d2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0OTczOTAsImV4cCI6MjExMzA3MzM5MH0.yeZtqjR6t2zCg5Nh-91-vDXRm96RddjxHPtwIM3EIlw";

// Imagen curatorial de respaldo (SVG embebido) si alguna imagen externa falla
const IMAGEN_RESPALDO_MUSEO =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600" viewBox="0 0 900 600">' +
      '<rect width="900" height="600" fill="#0F0F0F"/>' +
      '<rect x="24" y="24" width="852" height="552" fill="none" stroke="#C5A059" stroke-width="2"/>' +
      '<text x="50%" y="48%" fill="#C5A059" font-family="Georgia, serif" font-size="28" text-anchor="middle">RAÍCES Y HALLAZGOS DE BOLIVIA</text>' +
      '<text x="50%" y="56%" fill="#FAF8F5" font-family="sans-serif" font-size="14" text-anchor="middle">Imagen patrimonial no disponible temporalmente</text>' +
    "</svg>"
  );

/* =====================================================================
   HELPERS GENÉRICOS REST (fetch nativo contra /rest/v1/)
   ===================================================================== */

/**
 * construirHeadersSupabase(incluirRepresentacion)
 * Arma las cabeceras estándar requeridas por la API REST de Supabase.
 */
function construirHeadersSupabase(incluirRepresentacion) {
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: "Bearer " + SUPABASE_ANON_KEY,
    "Content-Type": "application/json"
  };

  if (incluirRepresentacion) {
    headers.Prefer = "return=representation";
  }

  return headers;
}

/**
 * supabaseConsultar(tabla, queryString)
 * Ejecuta una consulta GET sobre cualquier tabla pública de Supabase.
 * Ejemplo: supabaseConsultar("events", "select=*&publicado=eq.true&order=fecha_inicio.asc")
 */
async function supabaseConsultar(tabla, queryString) {
  const parametros = queryString || "select=*";
  const url = SUPABASE_URL + "/rest/v1/" + tabla + "?" + parametros;

  const respuesta = await fetch(url, {
    method: "GET",
    headers: construirHeadersSupabase(false)
  });

  if (!respuesta.ok) {
    throw new Error("Error al consultar " + tabla + " (HTTP " + respuesta.status + ")");
  }

  return await respuesta.json();
}

/**
 * supabaseInsertar(tabla, datos)
 * Ejecuta una petición POST para insertar un registro y devuelve la fila creada.
 */
async function supabaseInsertar(tabla, datos) {
  const url = SUPABASE_URL + "/rest/v1/" + tabla;

  const respuesta = await fetch(url, {
    method: "POST",
    headers: construirHeadersSupabase(true),
    body: JSON.stringify(datos)
  });

  if (!respuesta.ok) {
    throw new Error("Error al insertar en " + tabla + " (HTTP " + respuesta.status + ")");
  }

  return await respuesta.json();
}

/* =====================================================================
   HELPERS ESPECÍFICOS POR TABLA (articles, categories, tags, comments,
   users y events)
   ===================================================================== */

/**
 * obtenerArticulosSupabase()
 * Consulta los artículos publicados junto con su categoría, autor,
 * imágenes y etiquetas, devolviendo un formato listo para la galería.
 */
async function obtenerArticulosSupabase(incluirOcultos) {
  // Visitantes y usuarios: solo publicados. Administradores: también los desactivados (publicado = false)
  const query =
    "select=*,categories(nombre,slug),users(nombre),article_images(id,url,alt_text,es_principal,orden),article_tags(tags(id,nombre,slug))" +
    (incluirOcultos === true ? "" : "&publicado=eq.true") +
    "&deleted_at=is.null&order=id.asc";

  const filas = await supabaseConsultar("articles", query);

  // Normalizamos cada artículo al formato plano que consumen las vistas del catálogo y recorrido
  return filas.map(function (articulo) {
    const imagenes = Array.isArray(articulo.article_images) ? articulo.article_images : [];
    const imagenPrincipal =
      imagenes.find(function (img) {
        return img.es_principal === true;
      }) || imagenes[0];

    const etiquetas = (Array.isArray(articulo.article_tags) ? articulo.article_tags : [])
      .map(function (rel) {
        return rel.tags;
      })
      .filter(Boolean);

    return {
      ...articulo,
      categoria_nombre: articulo.categories ? articulo.categories.nombre : "Sin categoría",
      autor_nombre: articulo.users ? articulo.users.nombre : "Anónimo",
      imagen_url: imagenPrincipal ? imagenPrincipal.url : IMAGEN_RESPALDO_MUSEO,
      imagen_alt: imagenPrincipal ? imagenPrincipal.alt_text : articulo.titulo,
      etiquetas: etiquetas
    };
  });
}

/**
 * obtenerArticulosPorIdsSupabase(ids)
 * Devuelve, en el MISMO orden de "ids", los artículos vigentes (publicados y
 * sin borrado lógico). Los ids que ya no existan se omiten. Se usa en
 * recorrido/index.html para traer las piezas guardadas en localStorage.
 */
async function obtenerArticulosPorIdsSupabase(ids) {
  const limpios = (ids || []).map(Number).filter(Number.isFinite);
  if (limpios.length === 0) {
    return [];
  }

  // Una sola petición con todos los artículos visibles (la colección es pequeña)
  const todos = await obtenerArticulosSupabase();
  return limpios
    .map(function (id) {
      return todos.find(function (a) { return a.id === id; });
    })
    .filter(Boolean);
}

/**
 * obtenerArticuloPorIdSupabase(id)
 * Devuelve UN artículo publicado con categoría, autor, imágenes y etiquetas
 * ya normalizados, o null si no existe / no es visible (RLS lo oculta).
 */
async function obtenerArticuloPorIdSupabase(id) {
  const query =
    "select=*,categories(nombre,slug),users(nombre),article_images(id,url,alt_text,es_principal,orden),article_tags(tags(id,nombre,slug))" +
    "&id=eq." + encodeURIComponent(id) +
    // Un administrador activo puede abrir también artículos desactivados
    (typeof esAdminActivo === "function" && esAdminActivo() ? "" : "&publicado=eq.true") +
    "&deleted_at=is.null";

  const filas = await supabaseConsultar("articles", query);
  if (filas.length === 0) {
    return null;
  }

  const articulo = filas[0];
  const imagenes = (Array.isArray(articulo.article_images) ? articulo.article_images : [])
    .sort(function (a, b) { return a.orden - b.orden; });
  const principal =
    imagenes.find(function (img) { return img.es_principal === true; }) || imagenes[0];

  return {
    ...articulo,
    categoria_nombre: articulo.categories ? articulo.categories.nombre : "Sin categoría",
    autor_nombre: articulo.users ? articulo.users.nombre : "Anónimo",
    imagen_url: principal ? principal.url : IMAGEN_RESPALDO_MUSEO,
    imagen_alt: principal ? principal.alt_text : articulo.titulo,
    etiquetas: (Array.isArray(articulo.article_tags) ? articulo.article_tags : [])
      .map(function (rel) { return rel.tags; })
      .filter(Boolean)
  };
}

/**
 * obtenerRecomendadosSupabase(articulo)
 * Artículos publicados cuyo category_id O author_id coincida con el del
 * artículo actual (filtro "or" de PostgREST), excluyendo el propio artículo.
 */
async function obtenerRecomendadosSupabase(articulo) {
  const query =
    "select=id,titulo,resumen,departamento,category_id,author_id,categories(nombre),article_images(url,es_principal,orden)" +
    "&publicado=eq.true&deleted_at=is.null" +
    "&id=neq." + encodeURIComponent(articulo.id) +
    "&or=(category_id.eq." + encodeURIComponent(articulo.category_id) +
    ",author_id.eq." + encodeURIComponent(articulo.author_id) + ")" +
    "&order=id.asc";

  return await supabaseConsultar("articles", query);
}

/**
 * obtenerCategoriasSupabase()
 * Devuelve todas las salas/categorías del museo ordenadas por id.
 */
async function obtenerCategoriasSupabase() {
  return await supabaseConsultar("categories", "select=*&order=id.asc");
}

/**
 * obtenerEtiquetasSupabase()
 * Devuelve todas las etiquetas temáticas ordenadas por id.
 */
async function obtenerEtiquetasSupabase() {
  return await supabaseConsultar("tags", "select=*&order=id.asc");
}

/**
 * obtenerComentariosSupabase(articleId)
 * Devuelve los comentarios aprobados (opcionalmente filtrados por artículo)
 * incluyendo el nombre del usuario autor.
 */
async function obtenerComentariosSupabase(articleId) {
  let query = "select=*,users(id,nombre,rol)&estado=eq.aprobado&order=created_at.asc";
  if (articleId !== undefined && articleId !== null) {
    query += "&article_id=eq." + encodeURIComponent(articleId);
  }
  return await supabaseConsultar("comments", query);
}

/**
 * crearComentarioSupabase(datosComentario)
 * Inserta un nuevo comentario en Supabase (requiere article_id, user_id y contenido).
 */
async function crearComentarioSupabase(datosComentario) {
  const payload = {
    article_id: Number(datosComentario.article_id),
    user_id: Number(datosComentario.user_id),
    parent_id: datosComentario.parent_id || null,
    contenido: String(datosComentario.contenido || "").trim(),
    estado: datosComentario.estado || "aprobado"
  };

  return await supabaseInsertar("comments", payload);
}

/**
 * obtenerUsuariosSupabase()
 * Devuelve los usuarios registrados (para validación de acceso y autorías).
 */
async function obtenerUsuariosSupabase() {
  return await supabaseConsultar("users", "select=*&order=id.asc");
}

/**
 * obtenerEventosSupabase()
 * Devuelve los eventos culturales publicados de Bolivia ordenados por fecha_inicio.
 */
async function obtenerEventosSupabase(incluirOcultos) {
  // Visitantes y usuarios: solo publicados. Administradores: también los desactivados
  return await supabaseConsultar(
    "events",
    "select=*" + (incluirOcultos === true ? "" : "&publicado=eq.true") + "&order=fecha_inicio.asc"
  );
}


/* =====================================================================
   HELPERS SPRINT 2 — Páginas informativas (pages) y Preferencias de
   usuario (user_preferences) con respaldo limpio en localStorage
   ===================================================================== */

/**
 * obtenerPaginasSupabase()
 * Consulta todas las páginas informativas publicadas en la tabla `pages`
 * filtrando explícitamente `publicado=eq.true` (oculta borradores no publicados).
 */
async function obtenerPaginasSupabase() {
  try {
    return await supabaseConsultar(
      "pages",
      "select=id,slug,titulo,contenido,publicado&publicado=eq.true&order=id.asc"
    );
  } catch (error) {
    console.warn("supabase-config.js: error al consultar páginas publicadas en Supabase.", error);
    return [];
  }
}

/**
 * obtenerPreferenciasUsuarioSupabase(userId)
 * Consulta las preferencias del usuario en `user_preferences` por `user_id`.
 * Si Supabase no devuelve registro o falla la red, revisa el respaldo local
 * en localStorage (`preferencias_raices_<user_id>`).
 */
async function obtenerPreferenciasUsuarioSupabase(userId) {
  const idNumerico = Number(userId);
  const claveLocal = "preferencias_raices_" + idNumerico;

  try {
    const filas = await supabaseConsultar(
      "user_preferences",
      "select=user_id,idioma,recibir_newsletter&user_id=eq." + encodeURIComponent(idNumerico) + "&limit=1"
    );

    if (filas.length > 0) {
      return filas[0];
    }
  } catch (error) {
    console.warn(
      "supabase-config.js: no se pudo leer user_preferences desde Supabase, revisando localStorage.",
      error
    );
  }

  // Respaldo en localStorage si existe
  try {
    const localCrudo = localStorage.getItem(claveLocal);
    if (localCrudo) {
      return JSON.parse(localCrudo);
    }
  } catch (errorLocal) {
    console.warn("supabase-config.js: error al leer respaldo local de preferencias.", errorLocal);
  }

  return null;
}

/**
 * guardarPreferenciasUsuarioSupabase(userId, { idioma, recibir_newsletter })
 * Intenta actualizar (PATCH) las preferencias del usuario en `user_preferences`.
 * Si aún no existe fila para ese `user_id`, la crea mediante POST.
 * Si RLS o la red bloquean la escritura, guarda un respaldo limpio en
 * localStorage (`preferencias_raices_<user_id>`) e informa en consola sin
 * romper la interfaz.
 */
async function guardarPreferenciasUsuarioSupabase(userId, preferencias) {
  const idNumerico = Number(userId);
  const claveLocal = "preferencias_raices_" + idNumerico;
  const payload = {
    idioma: preferencias && preferencias.idioma === "en" ? "en" : "es",
    recibir_newsletter: Boolean(preferencias && preferencias.recibir_newsletter)
  };
  const registroCompleto = {
    user_id: idNumerico,
    idioma: payload.idioma,
    recibir_newsletter: payload.recibir_newsletter
  };

  try {
    // 1) Intentamos actualizar (PATCH) el registro existente por user_id
    const urlPatch =
      SUPABASE_URL +
      "/rest/v1/user_preferences?user_id=eq." +
      encodeURIComponent(idNumerico);

    const respPatch = await fetch(urlPatch, {
      method: "PATCH",
      headers: construirHeadersSupabase(true),
      body: JSON.stringify(payload)
    });

    if (!respPatch.ok) {
      throw new Error("PATCH user_preferences rechazado (HTTP " + respPatch.status + ")");
    }

    const actualizadas = await respPatch.json();
    if (Array.isArray(actualizadas) && actualizadas.length > 0) {
      // Sincronizamos copia local por consistencia
      localStorage.setItem(claveLocal, JSON.stringify(actualizadas[0]));
      return { origen: "supabase", datos: actualizadas[0] };
    }

    // 2) Si PATCH devolvió [] (no existía fila previa), insertamos con POST
    const creadas = await supabaseInsertar("user_preferences", registroCompleto);
    const filaCreada = Array.isArray(creadas) && creadas.length > 0 ? creadas[0] : registroCompleto;
    localStorage.setItem(claveLocal, JSON.stringify(filaCreada));
    return { origen: "supabase", datos: filaCreada };
  } catch (error) {
    // Fallback limpio en localStorage cuando RLS o la red impiden escribir en Supabase
    console.warn(
      "supabase-config.js: escritura en user_preferences bloqueada o sin conexión; guardando respaldo en localStorage (" +
        claveLocal +
        ").",
      error
    );
    localStorage.setItem(claveLocal, JSON.stringify(registroCompleto));
    return { origen: "localStorage", datos: registroCompleto };
  }
}


/* =====================================================================
   HELPERS — REGISTRO, CUENTA Y SUSPENSIÓN DE USUARIOS
   (registro/registro.js, cuenta/cuenta.js y login/auth.js)
   ===================================================================== */

/**
 * supabaseActualizar(tabla, filtro, datos)
 * Ejecuta un PATCH sobre las filas que cumplan `filtro` (ej. "id=eq.5") y
 * devuelve las filas actualizadas. Con RLS, si la política no permite la
 * operación, devuelve [] o lanza error HTTP.
 */
async function supabaseActualizar(tabla, filtro, datos) {
  const url = SUPABASE_URL + "/rest/v1/" + tabla + "?" + filtro;

  const respuesta = await fetch(url, {
    method: "PATCH",
    headers: construirHeadersSupabase(true),
    body: JSON.stringify(datos)
  });

  if (!respuesta.ok) {
    throw new Error("Error al actualizar " + tabla + " (HTTP " + respuesta.status + ")");
  }

  return await respuesta.json();
}

/**
 * obtenerUsuarioPorIdSupabase(id)
 * Devuelve los datos públicos de la cuenta (sin password_hash) o null.
 */
async function obtenerUsuarioPorIdSupabase(id) {
  const filas = await supabaseConsultar(
    "users",
    "select=id,nombre,email,rol,activo,created_at&id=eq." + encodeURIComponent(id) + "&limit=1"
  );
  return filas.length > 0 ? filas[0] : null;
}

/**
 * contarComentariosUsuarioSupabase(userId)
 * Cuenta los comentarios visibles del usuario en `comments` usando el
 * encabezado Content-Range (Prefer: count=exact) sin descargar las filas.
 * Nota: RLS solo expone los comentarios con estado "aprobado".
 */
async function contarComentariosUsuarioSupabase(userId) {
  const url = SUPABASE_URL + "/rest/v1/comments?select=id&user_id=eq." + encodeURIComponent(userId);
  const headers = construirHeadersSupabase(false);
  headers.Prefer = "count=exact";
  headers.Range = "0-0";

  const respuesta = await fetch(url, { method: "GET", headers: headers });
  if (!respuesta.ok) {
    throw new Error("Error al contar comentarios (HTTP " + respuesta.status + ")");
  }

  // Content-Range tiene la forma "0-0/12" (o "*/0" si no hay filas)
  const rango = respuesta.headers.get("Content-Range") || "";
  const total = parseInt(rango.split("/")[1], 10);
  return Number.isFinite(total) ? total : 0;
}

/**
 * registrarUsuarioSupabase(datos)
 * Inserta el nuevo usuario (rol "usuario", activo true) en `users` y crea su
 * fila inicial en `user_preferences`. Devuelve la fila creada de `users`.
 */
async function registrarUsuarioSupabase(datos) {
  const creadas = await supabaseInsertar("users", {
    nombre: datos.nombre,
    email: datos.email,
    password_hash: datos.password,
    rol: "usuario",
    activo: true
  });
  const usuario = Array.isArray(creadas) ? creadas[0] : creadas;

  // Preferencias iniciales: si fallan no se cancela el registro (la cuenta ya existe)
  try {
    await supabaseInsertar("user_preferences", {
      user_id: usuario.id,
      idioma: "es",
      recibir_newsletter: false
    });
  } catch (error) {
    console.warn("supabase-config.js: no se pudo crear user_preferences inicial.", error);
  }

  return usuario;
}

/**
 * suspenderUsuarioSupabase(userId)
 * Marca la cuenta como suspendida (activo = false). Devuelve true si la fila
 * fue actualizada.
 */
async function suspenderUsuarioSupabase(userId) {
  const filas = await supabaseActualizar("users", "id=eq." + encodeURIComponent(userId), { activo: false });
  return Array.isArray(filas) && filas.length > 0;
}


/* =====================================================================
   HELPERS — GESTIÓN ADMINISTRATIVA DE EVENTOS Y ARTÍCULOS
   (eventos/eventos.js y js/catalogo.js; solo se invocan con rol administrador)
   ===================================================================== */

/**
 * generarSlugAdmin(texto)
 * Convierte un título en un slug: minúsculas, sin tildes, sin símbolos y con guiones.
 * Ej.: "Feria de la Alasita 2027" -> "feria-de-la-alasita-2027"
 */
function generarSlugAdmin(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/**
 * esUrlImagenValidaAdmin(url)
 * Devuelve true si el texto es una URL http(s) bien formada.
 */
function esUrlImagenValidaAdmin(url) {
  try {
    const u = new URL(String(url || "").trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch (error) {
    return false;
  }
}

/**
 * esErrorDuplicadoSupabase(error)
 * Los helpers lanzan "(HTTP 409)" cuando se viola una restricción UNIQUE (slug repetido).
 */
function esErrorDuplicadoSupabase(error) {
  return Boolean(error && /HTTP 409/.test(String(error.message || "")));
}

/**
 * guardarEventoSupabase(id, datos)
 * INSERT en `events` si id es null; UPDATE si se edita. Devuelve la fila resultante.
 */
async function guardarEventoSupabase(id, datos) {
  if (id === null || id === undefined) {
    const creadas = await supabaseInsertar("events", datos);
    return Array.isArray(creadas) ? creadas[0] : creadas;
  }
  const filas = await supabaseActualizar("events", "id=eq." + encodeURIComponent(id), datos);
  if (!Array.isArray(filas) || filas.length === 0) {
    throw new Error("No se actualizó ningún evento (HTTP 0)");
  }
  return filas[0];
}

/**
 * cambiarPublicadoEventoSupabase(id, publicado)
 * UPDATE events SET publicado = <bool> WHERE id = <id> (desactivar / reactivar).
 */
async function cambiarPublicadoEventoSupabase(id, publicado) {
  const filas = await supabaseActualizar("events", "id=eq." + encodeURIComponent(id), { publicado: Boolean(publicado) });
  return Array.isArray(filas) && filas.length > 0;
}

/**
 * guardarArticuloSupabase(id, datos, imagenUrl, altTexto)
 * INSERT/UPDATE en `articles` y crea/actualiza su imagen principal en
 * `article_images` (es_principal = true). Devuelve la fila de `articles`.
 */
async function guardarArticuloSupabase(id, datos, imagenUrl, altTexto) {
  let articulo;
  if (id === null || id === undefined) {
    const creadas = await supabaseInsertar("articles", datos);
    articulo = Array.isArray(creadas) ? creadas[0] : creadas;
  } else {
    const filas = await supabaseActualizar("articles", "id=eq." + encodeURIComponent(id), datos);
    if (!Array.isArray(filas) || filas.length === 0) {
      throw new Error("No se actualizó ningún artículo (HTTP 0)");
    }
    articulo = filas[0];
  }

  // Imagen principal: se actualiza la existente o se inserta una nueva
  if (imagenUrl) {
    const existentes = await supabaseConsultar(
      "article_images",
      "select=id&article_id=eq." + encodeURIComponent(articulo.id) + "&es_principal=eq.true&limit=1"
    );
    if (existentes.length > 0) {
      await supabaseActualizar("article_images", "id=eq." + existentes[0].id, { url: imagenUrl, alt_text: altTexto });
    } else {
      await supabaseInsertar("article_images", {
        article_id: articulo.id,
        url: imagenUrl,
        alt_text: altTexto,
        es_principal: true,
        orden: 1
      });
    }
  }

  return articulo;
}

/**
 * cambiarPublicadoArticuloSupabase(id, publicado)
 * UPDATE articles SET publicado = <bool> WHERE id = <id> (desactivar / reactivar).
 */
async function cambiarPublicadoArticuloSupabase(id, publicado) {
  const filas = await supabaseActualizar("articles", "id=eq." + encodeURIComponent(id), { publicado: Boolean(publicado) });
  return Array.isArray(filas) && filas.length > 0;
}
