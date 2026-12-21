# CONTEXTO MAESTRO — RAÍCES Y HALLAZGOS DE BOLIVIA

## 1. Información y Flujo Git
- **Universidad / Materia:** UPDS — Ingeniería de Sistemas — Diseño Web II.
- **Repositorio:** `https://github.com/FENRIEL137/RaicesYHallazgosDeBolivia.git`
- **Ramas Sprint 2:** `sprint2-gabriel` (Fase 1) y `sprint2-nils` (Fase 2), ambas se fusionan a `main`.
- **Bitácora obligatoria:** Al terminar cada bloque de cambios, actualiza `CAMBIOS_RECORRIDO.txt` bajo la sección **SPRINT 2** con fecha, archivos modificados y resumen.

## 2. Base de Datos en Supabase (Fuente Única de Datos)
- **Gestión por el agente:** Lee el token y el ID del proyecto desde `.env.local` (**NUNCA** lo subas a Git; debe seguir en `.gitignore`).
- **Endpoint Management API:** `https://api.supabase.com/v1/projects/fflkvvofslgxkeiwmgwv/database/query` con header `Authorization: Bearer <token>`.
- **Seguridad frontend:** En `js/supabase-config.js` usa **únicamente** la URL pública (`https://fflkvvofslgxkeiwmgwv.supabase.co`) y la clave pública `anon`. Nunca expongas el token privado ni `service_role`.
- **Tablas activas:** `users`, `user_preferences`, `categories`, `tags`, `articles`, `article_images`, `article_tags`, `comments`, `pages` y `events`.
- **Nota:** `js/datos.js` fue eliminado en el cierre del Sprint 1. **No** referencies `DB_RAICES` ni `obtenerPiezasCompletas()`.

## 3. Reglas de Arquitectura Modular y Código
- **Componentes compartidos (`shared/`):** `navbar.html`, `footer.html` y `layout.js` (no duplicar en cada HTML).
- **Carpetas por sección (con `<body data-base-path="../">`):**
  - `articulo/index.html` + `articulo/articulo.js`
  - `eventos/index.html` + `eventos/eventos.js`
  - `recorrido/index.html` + `recorrido/recorrido.js`
  - `login/index.html` + `login/auth.js`
- **Stack:** HTML5 + Tailwind CSS (CDN) + CSS3 (`css/estilos.css`) + JS Nativo (ES6) + jQuery 3.7.1 (CDN) + Bootstrap Icons + Google Fonts (`Playfair Display`, `Cormorant Garamond`, `Plus Jakarta Sans`).
- **Convención híbrida:** JavaScript nativo (`addEventListener`, `fetch`, `localStorage`, `.filter()`, `.sort()`, `.find()`) para eventos, lógica y Supabase; jQuery (`$()`, `.html()`, `.text()`, `.append()`, `.empty()`, `.addClass()`, `.removeClass()`, `.fadeIn()`, `.fadeOut()`, `.slideToggle()`) para manipular el DOM y animaciones.
- **Código didáctico:** Comentar en español cada función y bloque para la defensa individual.

## 4. Identidad Visual Estilo Museo del Louvre (https://www.louvre.fr/es)
- **Paleta:** Negro Museo `#0F0F0F`, Marfil `#FAF8F5`, Blanco `#FFFFFF`, Borde `#E5E0D8`, Dorado Louvre `#C5A059` (hover `#9E7B36`), Tinta `#1A1A1A` / `#5C5852`.
- **Esquinas arquitectónicas:** `border-radius: 0px` (`rounded-none`).
- **Imágenes:** URLs verificadas + `onerror` con respaldo elegante (`IMAGEN_RESPALDO_MUSEO` o `.sin-imagen`).

## 5. Estado por Sprints (Diferenciación Sprint 1 vs. Sprint 2)

### SPRINT 1 (COMPLETADO Y EN `main`)
- Base visual estilo Louvre en `index.html`, `css/estilos.css` y vistas modulares (`shared/`, `articulo/`, `eventos/`, `recorrido/`, `login/`).
- Migración completa a Supabase (10 tablas con RLS e imágenes HTTP 200) y eliminación de `js/datos.js`.
- `js/supabase-config.js`: helpers REST (`fetch`) para artículos, categorías, etiquetas, comentarios, usuarios y eventos.
- `js/catalogo.js`: buscador instantáneo, filtros combinables y tarjetas sincronizadas.
- `recorrido/recorrido.js`: modal de ficha técnica, botón "Ver más", recorrido por usuario (`mi_recorrido_bolivia_<user_id>`) con filas acordeón.
- `login/auth.js`: validación de acceso contra `users` en Supabase y estado de sesión (`sesion_raices`).
- `articulo/articulo.js` y `eventos/eventos.js`: página completa de artículo con carrusel/comentarios 3 en 3 y cartelera cultural.

### SPRINT 2 (EN DESARROLLO — 4 scripts propios, uno por integrante)
1. **`js/paginas-preferencias.js` (Santiago):** Lectura de páginas informativas (`pages`: Acerca de, Contacto, Privacidad) en modal editorial desde `index.html`/footer y gestión de preferencias de usuario (`user_preferences`: idioma y boletín) en `login/index.html` e `index.html`.
2. **`js/ui-responsivo.js` (Nils):** Accesibilidad (`aria-label`, foco visible), adaptación visual/alternancia de vista según ancho de pantalla y control visual/accesible del botón mostrar/ocultar contraseña en `login/index.html`.
3. **`js/filtros-validacion.js` (Jorge):** Ordenamiento de resultados (título o sala/departamento), etiquetas de resumen de filtros activos, validación de búsqueda y validación estructurada del login (formato de correo, campos vacíos y avisos de error/advertencia/éxito).
4. **`js/sesion-recorrido-s2.js` (Gabriel):** Hilos/respuestas y moderación de comentarios según rol (`administrador` vs. `usuario`), persistencia local de respaldo de comentarios en `localStorage`, notas/cantidad en «Mi Recorrido Cultural» e insignias/permisos visuales de rol.