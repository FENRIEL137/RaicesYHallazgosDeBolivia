# CONTEXTO MAESTRO — RAÍCES Y HALLAZGOS DE BOLIVIA

## 1. Información y Flujo Git
- **Universidad / Materia:** UPDS — Ingeniería de Sistemas — Diseño Web II.
- **Repositorio:** `https://github.com/FENRIEL137/RaicesYHallazgosDeBolivia.git`
- **Estado del proyecto:** **SPRINT 3 CERRADO Y CONSOLIDADO EN `main`**.
- **Bitácora del proyecto:** `CAMBIOS_RECORRIDO.txt` registra el historial completo de Sprints 1, 2 y 3.

## 2. Base de Datos en Supabase (Fuente Única de Datos)
- **Gestión por el agente:** Lee el token y el ID del proyecto desde `.env.local` (**NUNCA** se sube a Git; protegido en `.gitignore`).
- **Endpoint Management API:** `https://api.supabase.com/v1/projects/fflkvvofslgxkeiwmgwv/database/query` con header `Authorization: Bearer <token>`.
- **Seguridad frontend:** `js/supabase-config.js` utiliza **únicamente** la URL pública (`https://fflkvvofslgxkeiwmgwv.supabase.co`) y la clave pública `anon`. No existe ningún token privado ni `service_role` en el frontend.
- **Tablas activas (10):** `users`, `user_preferences`, `categories`, `tags`, `articles`, `article_images`, `article_tags`, `comments`, `pages` y `events`.
- **Retiro definitivo de `js/datos.js`:** `js/datos.js` fue eliminado y no quedan referencias a `datos.js`, `DB_RAICES` ni `obtenerPiezasCompletas()` en ningún archivo `.html` o `.js`.

## 3. Arquitectura Modular Consolidada
- **Componentes compartidos (`shared/`):** `navbar.html`, `footer.html` y `layout.js` (inyección dinámica, `data-base-path`, enlaces institucionales y resumen discreto de preferencias).
- **Módulos y vistas reales del portal (con `<body data-base-path="../">` en subcarpetas y `data-base-path=""` en raíz):**
  - Raíz: `index.html` + `js/supabase-config.js` + `js/catalogo.js` + `css/estilos.css`
  - Artículo completo: `articulo/index.html` + `articulo/articulo.js`
  - Agenda cultural: `eventos/index.html` + `eventos/eventos.js`
  - Mi Recorrido Cultural: `recorrido/index.html` + `recorrido/recorrido.js`
  - Acceso curatorial: `login/index.html` + `login/auth.js`
- **Nota de consolidación (Sprint 2 → Sprint 3):** En lugar de mantener funcionalidades fragmentadas en los 4 archivos separados del plan original del Sprint 2, la lógica central (modal accesible, ordenamiento y chips de filtros activos, preferencias, hilos/moderación de comentarios y limpieza de CSS) fue consolidada sobre los módulos reales del proyecto (`js/catalogo.js`, `recorrido/recorrido.js`, `eventos/eventos.js`, `articulo/articulo.js`, `shared/layout.js` y `css/estilos.css`).
- **Stack:** HTML5 + Tailwind CSS (CDN) + CSS3 (`css/estilos.css`) + JS Nativo (ES6) + jQuery 3.7.1 (CDN) + Bootstrap Icons + Google Fonts (`Playfair Display`, `Cormorant Garamond`, `Plus Jakarta Sans`).

## 4. Identidad Visual Estilo Museo del Louvre (https://www.louvre.fr/es)
- **Paleta:** Negro Museo `#0F0F0F`, Marfil `#FAF8F5`, Blanco `#FFFFFF`, Borde `#E5E0D8`, Dorado Louvre `#C5A059` (hover `#9E7B36`, texto AA `#7A5C1F`), Tinta `#1A1A1A` / `#5C5852`.
- **Esquinas arquitectónicas:** `border-radius: 0px` (`rounded-none`).
- **Imágenes:** URLs verificadas HTTP 200 + atributo `onerror` con respaldo elegante (`IMAGEN_RESPALDO_MUSEO` o `.sin-imagen`).

## 5. Cierre de Sprints y Trabajo Futuro

### SPRINT 1 (CERRADO)
- Base visual estilo Louvre, migración de las 10 tablas a Supabase con RLS, imágenes HTTP 200, catálogo interactivo, recorrido por usuario, login y vistas dedicadas (`articulo/`, `eventos/`, `recorrido/`, `login/`, `shared/`).

### SPRINT 2 (CERRADO)
- Páginas informativas (`pages`) en modal editorial, preferencias de usuario (`user_preferences`), accesibilidad/UI responsiva, ordenamiento/validación y comentarios con hilos (`parent_id`), moderación por rol y notas personales de recorrido.

### SPRINT 3 (CIERRE OFICIAL DEL PROYECTO)
- **Accesibilidad y CSS (Nils):** Gestión de foco en `#modalFicha` (`elementoFocoPrevio`, `aria-hidden`, trampa `Tab`/`Shift+Tab`), verificación integral de `data-base-path` en las 5 vistas y limpieza de selectores heredados/duplicados en `css/estilos.css`.
- **Ordenamiento y filtros activos (Jorge):** Consolidación de `#ordenCatalogo` y `#resumenFiltrosActivos` (chips removibles) en `js/catalogo.js`, y ordenamiento (`#ordenEventos`), chips (`#resumenFiltrosEventos`) y esqueleto de carga en `eventos/index.html` y `eventos/eventos.js`.
- **Verificación final:** Sin referencias a `datos.js`/`DB_RAICES`/`obtenerPiezasCompletas`, `.env.local` fuera de Git y código validado con `node --check`.

### TRABAJO FUTURO (POST-SPRINT 3)
- **Panel administrativo CRUD completo:** Gestión visual (crear, editar y eliminar) de artículos, imágenes, categorías, etiquetas, eventos culturales y moderación centralizada desde un módulo `admin/`.
- **Migración a Supabase Auth:** Sustituir la verificación directa contra la tabla académica `users` por autenticación real con Supabase Auth (contraseñas cifradas, tokens JWT y políticas RLS basadas en `auth.uid()`).
