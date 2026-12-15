# CONTEXTO MAESTRO DEL PROYECTO: RAÍCES Y HALLAZGOS DE BOLIVIA

## 1. Datos Institucionales y Equipo (Sprint 1)
- **Universidad:** Universidad Privada Domingo Savio (UPDS) — Ingeniería de Sistemas — Diseño Web II[cite: 2].
- **Proyecto:** Raíces y Hallazgos de Bolivia — Aplicación Web Interactiva de Galería Cultural[cite: 2].
- **Repositorio GitHub:** `https://github.com/FENRIEL137/RaicesYHallazgosDeBolivia.git`
- **Permisos de Git:** Tienes autorización para ejecutar comandos de Git (`git status`, `git checkout -b`, `git add`, `git commit`, `git push`) según la rama de cada integrante.
- **Repartición del Equipo:**
  1. **Nils Oliver Machaca Mamani:** Diseño UI/UX estilo Louvre, paleta de colores, tipografía, íconos, responsividad (`css/estilos.css`) y botón mostrar/ocultar contraseña en login[cite: 2, 9].
  2. **Santiago Castellon Arcos:** Estructura base semántica (`index.html`, `login.html`), contenedores principales y modelado de la base de datos en script (`js/datos.js`)[cite: 2, 9].
  3. **Jorge Mercado Calcina:** Buscador instantáneo, filtros combinables, contador y renderizado del catálogo (`js/catalogo.js`), más validación de credenciales en login[cite: 2, 9].
  4. **Gabriel Fidel Thokokary Jaldin:** Efectos hover, modal de ficha detallada (sin disparo accidental), lista dinámica «Mi Recorrido Cultural» con `localStorage`, comentarios y estado de sesión activa (`js/recorrido.js`, `js/auth.js`)[cite: 2, 9].

## 2. Stack Tecnológico y Arquitectura (Sin Backend SQL)
- **Tecnologías obligatorias:**
  - **HTML5** semántico.
  - **Tailwind CSS vía CDN** (`<script src="https://cdn.tailwindcss.com"></script>`) para control milimétrico de cuadrículas asimétricas tipo museo, degradados sobre imágenes y diseño responsivo sin instalar Node.js.
  - **CSS3 personalizado** (`css/estilos.css`) para variables de color, transiciones suaves y estados activos.
  - **JavaScript Nativo (Vanilla ES6)** + **jQuery 3.7.1 (vía CDN)**.
  - **Google Fonts:** `'Playfair Display'` y `'Cormorant Garamond'` (serif editorial para títulos) + `'Plus Jakarta Sans'` (sans-serif limpia para textos y controles).
  - **Bootstrap Icons (vía CDN)** para iconografía curatorial limpia.
- **Prohibiciones:** No usar PHP, MySQL, React, Vue, Angular ni Node.js. Toda la base de datos vive en `js/datos.js` y la persistencia del usuario en `localStorage`.
- **Regla de Código Didáctico (Para Defensa Individual):**
  - Código claro, modular, sin abstracciones innecesarias y **comentado en español en cada sección** (HTML, CSS y JS) para que cada integrante pueda explicarlo línea por línea[cite: 1].

## 3. Regla Híbrida Obligatoria: JavaScript Nativo + jQuery
Ambos deben convivir de forma ordenada en todos los scripts (`catalogo.js`, `recorrido.js`, `auth.js`)[cite: 1]:
- **JavaScript Nativo (Vanilla):** Úsalo obligatoriamente para registrar eventos (`document.getElementById`, `addEventListener` con `click`, `input`, `change`, `keydown`, `submit`), manipular `localStorage` y filtrar/buscar datos en `DB_RAICES` (`.filter()`, `.find()`, `.forEach()`)[cite: 10].
- **jQuery (`$`):** Úsalo como atajo expresivo para manipular el DOM e interfaces: seleccionar contenedores (`$("#id")`), inyectar o limpiar tarjetas (`.html()`, `.append()`, `.empty()`), actualizar textos y valores (`.text()`, `.val()`), alternar clases o atributos (`.addClass()`, `.removeClass()`, `.attr()`) y ejecutar transiciones visuales (`.fadeIn()`, `.fadeOut()`, `.delay()`)[cite: 10, 11, 12, 13].

## 4. Identidad Visual Inspirada en el Museo del Louvre (https://www.louvre.fr/)
- **Concepto:** Estética editorial, museográfica y curatorial de alto contraste.
- **Paleta de colores:**
  - Negro Museo (Header, Hero banner, Footer): `#0F0F0F`
  - Marfil / Piedra Caliza (Fondo de salas y galería): `#FAF8F5`
  - Blanco Galería (Tarjetas y modales): `#FFFFFF` con borde `1px solid #E5E0D8` y esquinas rectas (`rounded-none` / `border-radius: 0px`)
  - Dorado Louvre (Acentos, líneas divisorias, hover activo): `#C5A059` (hover `#9E7B36`)
  - Tinta Principal: `#1A1A1A` | Tinta Secundaria: `#5C5852`
- **Composición Louvre:** Hero a pantalla amplia con degradado oscuro sobre fotografía patrimonial, tipografía serif grande con amplio espaciado, cuadrículas asimétricas o de tarjetas limpias con foco en la fotografía y fichas técnicas sobrias.

## 5. Estructura de la Base de Datos en `js/datos.js` (`DB_RAICES`)
El archivo `js/datos.js` debe cargarse **primero** en el HTML antes que cualquier otro script. Contiene el objeto global `DB_RAICES` con estas 9 tablas relacionales simuladas[cite: 17]:
1. `DB_RAICES.users`: `{ id, nombre, email, password_hash, rol ('administrador'|'usuario'), activo (boolean), created_at, updated_at }`[cite: 17]
   - *Credenciales de prueba:* `nils.admin@raicesbolivia.bo` / `admin123` (admin) | `jorge.visitante@upds.edu.bo` / `user123` (usuario) | `inactivo@raicesbolivia.bo` / `user123` (cuenta suspendida).
2. `DB_RAICES.user_preferences`: `{ user_id, idioma, recibir_newsletter }`[cite: 17]
3. `DB_RAICES.categories`: `{ id, nombre, slug, descripcion }` (Salas del museo)[cite: 17]
4. `DB_RAICES.tags`: `{ id, nombre, slug }` (Etiquetas temáticas)[cite: 17]
5. `DB_RAICES.articles`: `{ id, titulo, slug, resumen, contenido, departamento, epoca, ubicacion_sala, category_id, author_id, publicado (boolean), deleted_at (null = visible), fecha_publicacion }`[cite: 17]
6. `DB_RAICES.article_images`: `{ id, article_id, url, alt_text, es_principal, orden }`[cite: 17]
7. `DB_RAICES.article_tags`: `{ article_id, tag_id }`[cite: 17]
8. `DB_RAICES.comments`: `{ id, article_id, user_id, parent_id, contenido, estado ('pendiente'|'aprobado'|'rechazado'), created_at }`[cite: 17]
9. `DB_RAICES.pages`: `{ id, slug, titulo, contenido, publicado }`[cite: 17]
- **Función auxiliar incluida:** `obtenerPiezasCompletas()` devuelve los artículos visibles (`publicado === true && deleted_at === null`) cruzados con `categoria_nombre`, `autor_nombre`, `imagen_url`, `imagen_alt` y `etiquetas`[cite: 17].