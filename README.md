# Portfolio de Emanuel Gonzalez

Portfolio personal hecho con HTML, CSS y JavaScript, sin framework ni compilación. La taza de la portada, la pared de «Sobre mí», las tazas de los proyectos y la pizarra son escenas 3D de [Three.js](https://threejs.org) generadas por código.

## Verlo en tu computadora

La escena 3D usa módulos de JavaScript, que el navegador solo carga desde un servidor. Con Node instalado:

```
npx http-server . -p 8080
```

Después abrí `http://localhost:8080`. Si abrís `index.html` directamente, vas a ver la imagen de respaldo de la taza.

## Publicarlo en GitHub Pages

En el repositorio: **Settings → Pages → Deploy from a branch**, rama `main`, carpeta `/ (root)`.

## Estructura

| Ruta | Contenido |
|---|---|
| `index.html` | Página completa |
| `css/estilos.css` | Colores, tipografía y diseño |
| `js/navegacion.js` | Barra superior y carta lateral |
| `js/portada.js` | Movimiento de la taza: entrada, salida con el scroll e inercia |
| `js/taza/` | Modelo 3D, reflejos y líquido |
| `js/sobre-mi.js` | Balanceo del cuadro |
| `js/cuadro/` | Pared, cuadro, azulejos y repisa en 3D |
| `js/proyectos.js` | Viaje de las tazas desde la repisa hasta cada proyecto, y su movimiento |
| `js/tecnologias.js` | Escritura con tiza |
| `js/pizarra/` | Pizarra en 3D |
| `js/contacto.js` | Impresión y vaivén del ticket, y botón para copiar el correo |
| `herramientas/` | Cálculo de la luz y del dibujo de la espuma; genera `img/luz-*.webp`. El sitio no lo usa al cargar |
| `img/luz-*.webp` | Luz precalculada que usa la escena |
| `img/cuadro.webp` | Cuadro fijo para equipos sin WebGL o con ahorro de datos |
| `img/proyecto-*.webp` | Taza de cada proyecto |
| `img/vista-previa.jpg` | Imagen que se muestra al compartir el enlace |
| `img/taza.webp` | Imagen fija para equipos sin WebGL o con movimiento reducido |

## Licencias de terceros

Three.js: MIT (`js/vendor/three.LICENSE`). Hedvig Letters Serif, Hanken Grotesk, Sometype Mono, Kreon, Bebas Neue, Fredericka the Great y Caveat Brush: SIL Open Font License.
