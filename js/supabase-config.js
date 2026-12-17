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
async function obtenerArticulosSupabase() {
  const query =
    "select=*,categories(nombre,slug),users(nombre),article_images(id,url,alt_text,es_principal,orden),article_tags(tags(id,nombre,slug))" +
    "&publicado=eq.true&deleted_at=is.null&order=id.asc";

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
    "&id=eq." + encodeURIComponent(id) + "&publicado=eq.true&deleted_at=is.null";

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
async function obtenerEventosSupabase() {
  return await supabaseConsultar(
    "events",
    "select=*&publicado=eq.true&order=fecha_inicio.asc"
  );
}
