# CONTEXTO MAESTRO — RAÍCES Y HALLAZGOS DE BOLIVIA

## 1. Información y Flujo Git
- **Universidad / Materia:** UPDS — Ingeniería de Sistemas — Diseño Web II.
- **Repositorio:** `https://github.com/FENRIEL137/RaicesYHallazgosDeBolivia.git`
- **Rama actual de cierre Sprint 1 (Nils):** `sprint1-nils` (al finalizar fusionar a `main`).
- **Bitácora obligatoria:** Al terminar cualquier bloque de cambios, actualiza `CAMBIOS_RECORRIDO.txt` con la fecha, archivos creados/modificados y resumen de lo hecho.

## 2. Base de Datos en Supabase (Acceso del Agente)
- **Gestión de BD por el agente:** Lee el token y el ID del proyecto desde `.env.local` (**NUNCA** lo subas a Git; verifica que `.env.local` esté en `.gitignore`).
- **Endpoint Management API:** `https://api.supabase.com/v1/projects/fflkvvofslgxkeiwmgwv/database/query` usando el header `Authorization: Bearer <token>` desde la terminal para crear/modificar tablas y cargar datos.
- **Seguridad frontend:** En el navegador (`js/supabase-config.js`) usa **únicamente** la URL del proyecto (`https://fflkvvofslgxkeiwmgwv.supabase.co`) y la clave pública (`anon`). **Jamás** expongas el Personal Access Token ni `service_role` en archivos del frontend ni en `CONTEXT.md`.
- **Tablas en Supabase:** `users`, `user_preferences`, `categories`, `tags`, `articles`, `article_images`, `article_tags`, `comments`, `pages` y **`events`** (eventos culturales de Bolivia: `id`, `titulo`, `slug`, `descripcion`, `categoria_evento`, `departamento`, `lugar`, `fecha_inicio`, `fecha_fin`, `imagen_url`, `precio_entrada`, `publicado`, `created_at`).

## 3. Reglas de Arquitectura Modular y Código
- **Componentes compartidos (`shared/`):** El `navbar` y el `footer` deben residir exclusivamente en `shared/` (`navbar.html`, `footer.html`, `layout.js`). Ninguna página debe duplicar ese HTML.
- **Regla de carpetas por sección:** Cada nueva sección o vista dedicada que se cree debe ir dentro de su propia carpeta con sus archivos correspondientes (ej. `articulo/index.html` + `articulo/articulo.js`, `eventos/index.html` + `eventos/eventos.js`).
- **Stack:** HTML5 semántico + Tailwind CSS (CDN) + CSS3 (`css/estilos.css`) + JavaScript Nativo (ES6) + jQuery 3.7.1 (CDN) + Bootstrap Icons + Google Fonts (`Playfair Display`, `Cormorant Garamond`, `Plus Jakarta Sans`).
- **Convención híbrida obligatoria:** JavaScript nativo (`addEventListener`, `fetch`, `localStorage`, `.filter()`, `.find()`) para eventos, lógica y consultas a Supabase; jQuery (`$()`, `.html()`, `.text()`, `.append()`, `.empty()`, `.addClass()`, `.removeClass()`, `.fadeIn()`, `.fadeOut()`) para manipular el DOM y transiciones.
- **Código didáctico:** Comenta siempre en español cada sección y función para la defensa individual.

## 4. Identidad Visual Estilo Museo del Louvre (https://www.louvre.fr/es)
- **Paleta:** Negro Museo `#0F0F0F`, Marfil `#FAF8F5`, Blanco `#FFFFFF`, Borde `#E5E0D8`, Dorado Louvre `#C5A059` (hover `#9E7B36`), Tinta `#1A1A1A` / `#5C5852`.
- **Esquinas arquitectónicas:** `border-radius: 0px` (`rounded-none`).
- **Imágenes:** Siempre validar URLs funcionales reales (preferir Unsplash/Pexels/Wikimedia verificadas) e incluir atributo `onerror` con imagen de respaldo elegante para que nunca se muestren íconos rotos.