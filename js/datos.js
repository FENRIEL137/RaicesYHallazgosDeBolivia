/* =====================================================================
   js/datos.js — Base de datos simulada "Raíces y Hallazgos de Bolivia"
   Se carga PRIMERO en el HTML. No hay backend: todo vive en este objeto.
   Las 9 tablas imitan un modelo relacional (se relacionan por ids).
   ===================================================================== */

const DB_RAICES = {

  /* ---------- TABLA 1: users (usuarios del sistema) ----------
     password_hash: por ser una simulación académica, se guarda en texto
     simple con el prefijo "hash:" para representar el campo cifrado. */
  users: [
    { id: 1, nombre: "Nils Oliver Machaca Mamani", email: "nils.admin@raicesbolivia.bo", password_hash: "admin123", rol: "administrador", activo: true,  created_at: "2026-09-01", updated_at: "2026-09-01" },
    { id: 2, nombre: "Jorge Mercado Calcina",      email: "jorge.visitante@upds.edu.bo", password_hash: "user123",  rol: "usuario",       activo: true,  created_at: "2026-09-02", updated_at: "2026-09-02" },
    { id: 3, nombre: "Cuenta Suspendida",          email: "inactivo@raicesbolivia.bo",   password_hash: "user123",  rol: "usuario",       activo: false, created_at: "2026-09-03", updated_at: "2026-10-10" },
    { id: 4, nombre: "Santiago Castellon Arcos",   email: "santiago.curador@raicesbolivia.bo", password_hash: "admin123", rol: "administrador", activo: true, created_at: "2026-09-04", updated_at: "2026-09-04" },
    { id: 5, nombre: "Gabriel Fidel Thokokary Jaldin", email: "gabriel.visitante@upds.edu.bo", password_hash: "user123", rol: "usuario", activo: true, created_at: "2026-09-05", updated_at: "2026-09-05" }
  ],

  /* ---------- TABLA 2: user_preferences (preferencias por usuario) ---------- */
  user_preferences: [
    { user_id: 1, idioma: "es", recibir_newsletter: true },
    { user_id: 2, idioma: "es", recibir_newsletter: false },
    { user_id: 3, idioma: "es", recibir_newsletter: false },
    { user_id: 4, idioma: "es", recibir_newsletter: true },
    { user_id: 5, idioma: "en", recibir_newsletter: true }
  ],

  /* ---------- TABLA 3: categories (salas del museo) ---------- */
  categories: [
    { id: 1, nombre: "Arqueología Ancestral", slug: "arqueologia", descripcion: "Vestigios de las grandes civilizaciones preincaicas e incaicas." },
    { id: 2, nombre: "Arte Textil",           slug: "textil",      descripcion: "Tejidos andinos que narran cosmovisión y memoria." },
    { id: 3, nombre: "Historia Colonial",     slug: "colonial",    descripcion: "Arquitectura y economía de la época virreinal." },
    { id: 4, nombre: "Tradiciones Vivas",     slug: "tradiciones", descripcion: "Fiestas y danzas que siguen latiendo en el presente." },
    { id: 5, nombre: "Paleontología",         slug: "paleontologia", descripcion: "Huellas de la vida prehistórica en territorio boliviano." }
  ],

  /* ---------- TABLA 4: tags (etiquetas temáticas) ---------- */
  tags: [
    { id: 1, nombre: "Patrimonio UNESCO", slug: "unesco" },
    { id: 2, nombre: "Tiwanaku",          slug: "tiwanaku" },
    { id: 3, nombre: "Inca",              slug: "inca" },
    { id: 4, nombre: "Barroco Misional",  slug: "barroco" },
    { id: 5, nombre: "Textiles",          slug: "textiles" },
    { id: 6, nombre: "Folklore",          slug: "folklore" },
    { id: 7, nombre: "Minería",           slug: "mineria" },
    { id: 8, nombre: "Dinosaurios",       slug: "dinosaurios" }
  ],

  /* ---------- TABLA 5: articles (piezas / hallazgos) ---------- */
  articles: [
    { id: 1, titulo: "Puerta del Sol de Tiwanaku", slug: "puerta-del-sol",
      resumen: "Monolito tallado en una sola pieza de andesita, emblema de la cultura Tiwanaku.",
      contenido: "La Puerta del Sol es un monolito de unos 3 metros de alto tallado en andesita. En su friso central aparece la 'Deidad de los Báculos', rodeada de 48 figuras aladas. Se encuentra en el sitio de Tiwanaku, cerca del lago Titicaca, y fue declarada Patrimonio de la Humanidad en 2000.",
      departamento: "La Paz", epoca: "Tiwanaku (500–1000 d.C.)", ubicacion_sala: "Sala 1 · Kalasasaya",
      category_id: 1, author_id: 1, publicado: true, deleted_at: null, fecha_publicacion: "2026-10-01" },

    { id: 2, titulo: "Fuerte de Samaipata", slug: "fuerte-samaipata",
      resumen: "Roca esculpida con canales, nichos y figuras: gran centro ceremonial preincaico e inca.",
      contenido: "El Fuerte de Samaipata es una enorme roca de arenisca de unos 250 m de largo tallada con zigzags, nichos y canales rituales. Fue centro ceremonial de culturas amazónicas, luego ocupado por los incas. Es Patrimonio de la Humanidad desde 1998.",
      departamento: "Santa Cruz", epoca: "Chané e Inca (siglos XIV–XVI)", ubicacion_sala: "Sala 1 · Piedra Tallada",
      category_id: 1, author_id: 4, publicado: true, deleted_at: null, fecha_publicacion: "2026-10-03" },

    { id: 3, titulo: "Textiles Jalq'a", slug: "textiles-jalqa",
      resumen: "Tejidos de Chuquisaca con figuras fantásticas 'supay' sobre fondos oscuros.",
      contenido: "Las comunidades jalq'a, cercanas a Sucre, tejen ponchos y aqsus con animales fantásticos llamados 'supay', sobre fondos negros o marrones. Cada pieza condensa cosmovisión andina, memoria y economía familiar.",
      departamento: "Chuquisaca", epoca: "Tradición viva (siglos XIX–XXI)", ubicacion_sala: "Sala 2 · Hilos de Memoria",
      category_id: 2, author_id: 4, publicado: true, deleted_at: null, fecha_publicacion: "2026-10-05" },

    { id: 4, titulo: "Casa Nacional de Moneda", slug: "casa-de-la-moneda",
      resumen: "Edificio virreinal de Potosí donde se acuñó la plata del Cerro Rico.",
      contenido: "Construida en el siglo XVIII por la Corona española, la Casa de Moneda de Potosí acuñaba la plata extraída del Cerro Rico. Es un conjunto barroco con enormes maquinarias de madera y hoy alberga un museo nacional.",
      departamento: "Potosí", epoca: "Colonia (1759–1773)", ubicacion_sala: "Sala 3 · Plata y Poder",
      category_id: 3, author_id: 1, publicado: true, deleted_at: null, fecha_publicacion: "2026-10-08" },

    { id: 5, titulo: "Cal Orck'o", slug: "cal-orcko",
      resumen: "Muro con más de 5.000 huellas de dinosaurios cerca de Sucre.",
      contenido: "Cal Orck'o es una pared casi vertical de unos 1.500 m de largo con más de 5.000 huellas de dinosaurios de hace unos 68 millones de años. Es uno de los yacimientos de huellas más grandes del mundo.",
      departamento: "Chuquisaca", epoca: "Cretácico superior (68 M.a.)", ubicacion_sala: "Sala 5 · Tiempo Profundo",
      category_id: 5, author_id: 4, publicado: true, deleted_at: null, fecha_publicacion: "2026-10-10" },

    { id: 6, titulo: "Incallajta", slug: "incallajta",
      resumen: "Complejo inca en Cochabamba, uno de los mayores fuera del Cusco.",
      contenido: "Incallajta fue una fortaleza y centro administrativo inca levantado en el siglo XV bajo Tupac Yupanqui. Destaca el Kallanka, uno de los salones techados más grandes del mundo andino.",
      departamento: "Cochabamba", epoca: "Inca (siglo XV)", ubicacion_sala: "Sala 1 · Camino del Inca",
      category_id: 1, author_id: 1, publicado: true, deleted_at: null, fecha_publicacion: "2026-10-12" },

    { id: 7, titulo: "Diablada de Oruro", slug: "diablada-oruro",
      resumen: "Danza insignia del Carnaval de Oruro, Obra Maestra del Patrimonio Oral e Inmaterial.",
      contenido: "La Diablada se baila en el Carnaval de Oruro en honor a la Virgen del Socavón. Mezcla creencias andinas con simbolismo cristiano: diablos, Arcángel San Miguel y China Supay. Fue proclamada por la UNESCO en 2001.",
      departamento: "Oruro", epoca: "Tradición viva (siglo XVIII–hoy)", ubicacion_sala: "Sala 4 · Fiesta y Rito",
      category_id: 4, author_id: 4, publicado: true, deleted_at: null, fecha_publicacion: "2026-10-15" },

    { id: 8, titulo: "Misiones Jesuíticas de Chiquitos", slug: "misiones-chiquitos",
      resumen: "Iglesias barrocas de madera erigidas por jesuitas y chiquitanos.",
      contenido: "Las Misiones de Chiquitos (San Javier, Concepción, San José...) fusionan el barroco europeo con el trabajo indígena chiquitano. Sus iglesias de madera pintada son Patrimonio de la Humanidad desde 1990 y cada dos años acogen un célebre festival de música barroca.",
      departamento: "Santa Cruz", epoca: "Colonia (siglos XVII–XVIII)", ubicacion_sala: "Sala 3 · Barroco Misional",
      category_id: 3, author_id: 1, publicado: true, deleted_at: null, fecha_publicacion: "2026-10-18" },

    /* Artículo en borrador y eliminado: NO debe verse en la galería (prueba del filtro) */
    { id: 9, titulo: "Borrador: Isla del Sol (en revisión)", slug: "isla-del-sol-borrador",
      resumen: "Texto aún no aprobado por el curador.",
      contenido: "Contenido provisional sobre la Isla del Sol. No publicar.",
      departamento: "La Paz", epoca: "Inca (siglo XV)", ubicacion_sala: "Sala 1 · Pendiente",
      category_id: 1, author_id: 4, publicado: false, deleted_at: "2026-11-20", fecha_publicacion: "2026-11-01" }
  ],

  /* ---------- TABLA 6: article_images (imágenes por artículo verificadas HTTP 200) ---------- */
  article_images: [
    { id: 1,  article_id: 1, url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e3/Slune%C4%8Dn%C3%AD_br%C3%A1na_-_Puerta_del_Sol%2C_Tiwanaku_-_panoramio_%281%29.jpg/1280px-Slune%C4%8Dn%C3%AD_br%C3%A1na_-_Puerta_del_Sol%2C_Tiwanaku_-_panoramio_%281%29.jpg", alt_text: "Puerta del Sol en Tiwanaku", es_principal: true, orden: 1 },
    { id: 2,  article_id: 2, url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f4/JscFuerteSamaipata1.jpg/1280px-JscFuerteSamaipata1.jpg", alt_text: "Roca esculpida del Fuerte de Samaipata", es_principal: true, orden: 1 },
    { id: 3,  article_id: 3, url: "https://upload.wikimedia.org/wikipedia/commons/e/e5/Thumb_IMG_0662_1024.jpg", alt_text: "Tejido andino tradicional de Bolivia", es_principal: true, orden: 1 },
    { id: 4,  article_id: 4, url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/eb/Casa_de_la_Moneda_de_Potos%C3%AD_%28Bolivia%29.jpg/1280px-Casa_de_la_Moneda_de_Potos%C3%AD_%28Bolivia%29.jpg", alt_text: "Fachada de la Casa Nacional de Moneda de Potosí", es_principal: true, orden: 1 },
    { id: 5,  article_id: 5, url: "https://upload.wikimedia.org/wikipedia/commons/a/a0/018_Sucre_-_Dinovoetstappen.jpg", alt_text: "Muro con huellas de dinosaurios de Cal Orck'o en Sucre", es_principal: true, orden: 1 },
    { id: 6,  article_id: 6, url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4f/Incallajta.jpg/1280px-Incallajta.jpg", alt_text: "Muros incas de Incallajta en Cochabamba", es_principal: true, orden: 1 },
    { id: 7,  article_id: 7, url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e6/Diablada_-_Carnaval_2009_at_Oruro.jpg/1280px-Diablada_-_Carnaval_2009_at_Oruro.jpg", alt_text: "Danzarines de la Diablada en el Carnaval de Oruro", es_principal: true, orden: 1 },
    { id: 8,  article_id: 8, url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3c/Kerk_Conception_Exterieur.jpg/1280px-Kerk_Conception_Exterieur.jpg", alt_text: "Iglesia jesuítica de madera en Concepción, Chiquitos", es_principal: true, orden: 1 },
    { id: 9,  article_id: 9, url: "https://upload.wikimedia.org/wikipedia/commons/e/e0/Ilha_do_Sol38.jpg", alt_text: "Isla del Sol en el lago Titicaca", es_principal: true, orden: 1 },
    { id: 10, article_id: 1, url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d5/Monolito_Ponce_%28Tiwanaku%2C_Bolivia%29_%2836128424983%29.jpg/1280px-Monolito_Ponce_%28Tiwanaku%2C_Bolivia%29_%2836128424983%29.jpg", alt_text: "Monolito Ponce en el complejo arqueológico de Tiwanaku", es_principal: false, orden: 2 }
  ],

  /* ---------- TABLA 7: article_tags (relación muchos a muchos) ---------- */
  article_tags: [
    { article_id: 1, tag_id: 1 }, { article_id: 1, tag_id: 2 },
    { article_id: 2, tag_id: 1 }, { article_id: 2, tag_id: 3 },
    { article_id: 3, tag_id: 5 },
    { article_id: 4, tag_id: 1 }, { article_id: 4, tag_id: 7 },
    { article_id: 5, tag_id: 8 },
    { article_id: 6, tag_id: 3 },
    { article_id: 7, tag_id: 1 }, { article_id: 7, tag_id: 6 },
    { article_id: 8, tag_id: 1 }, { article_id: 8, tag_id: 4 },
    { article_id: 9, tag_id: 3 }
  ],

  /* ---------- TABLA 8: comments (comentarios moderados) ---------- */
  comments: [
    { id: 1, article_id: 1, user_id: 2, parent_id: null, contenido: "Impresionante precisión en la talla. ¡Hay que visitarla al amanecer!", estado: "aprobado",  created_at: "2026-11-02" },
    { id: 2, article_id: 1, user_id: 1, parent_id: 1,    contenido: "Gracias Jorge, el solsticio es el mejor momento.",                       estado: "aprobado",  created_at: "2026-11-03" },
    { id: 3, article_id: 7, user_id: 5, parent_id: null, contenido: "Viví la entrada del Carnaval, es emocionante.",                          estado: "aprobado",  created_at: "2026-11-05" },
    { id: 4, article_id: 5, user_id: 2, parent_id: null, contenido: "¿Se puede caminar cerca del muro?",                                       estado: "pendiente", created_at: "2026-11-10" },
    { id: 5, article_id: 3, user_id: 5, parent_id: null, contenido: "Texto ofensivo de ejemplo.",                                              estado: "rechazado", created_at: "2026-11-11" },
    { id: 6, article_id: 8, user_id: 2, parent_id: null, contenido: "El festival de música barroca es una joya.",                              estado: "aprobado",  created_at: "2026-11-12" }
  ],

  /* ---------- TABLA 9: pages (páginas estáticas) ---------- */
  pages: [
    { id: 1, slug: "acerca-de", titulo: "Acerca del Museo Virtual", contenido: "Galería cultural interactiva sobre el patrimonio de Bolivia, proyecto de Diseño Web II (UPDS).", publicado: true },
    { id: 2, slug: "contacto",  titulo: "Contacto",                  contenido: "Escríbenos a contacto@raicesbolivia.bo",                                                  publicado: true },
    { id: 3, slug: "privacidad", titulo: "Política de Privacidad",   contenido: "Borrador pendiente.",                                                                      publicado: false }
  ]
};

/* =====================================================================
   obtenerPiezasCompletas()
   1) Filtra los artículos visibles (publicado y sin borrado lógico).
   2) Cruza cada uno con categoría, autor, imagen principal y etiquetas.
   ===================================================================== */
function obtenerPiezasCompletas() {
  return DB_RAICES.articles
    .filter(a => a.publicado === true && a.deleted_at === null)
    .map(a => {
      const categoria = DB_RAICES.categories.find(c => c.id === a.category_id);
      const autor = DB_RAICES.users.find(u => u.id === a.author_id);
      /* Imagen principal; si no existe, se toma la primera disponible */
      const imagenes = DB_RAICES.article_images.filter(i => i.article_id === a.id);
      const imagen = imagenes.find(i => i.es_principal) || imagenes[0];
      /* Etiquetas: se buscan los tag_id en la tabla pivote y luego en tags */
      const etiquetas = DB_RAICES.article_tags
        .filter(at => at.article_id === a.id)
        .map(at => DB_RAICES.tags.find(t => t.id === at.tag_id))
        .filter(Boolean);
      return {
        ...a,
        categoria_nombre: categoria ? categoria.nombre : "Sin categoría",
        autor_nombre: autor ? autor.nombre : "Anónimo",
        imagen_url: imagen ? imagen.url : "",
        imagen_alt: imagen ? imagen.alt_text : a.titulo,
        etiquetas: etiquetas
      };
    });
}
