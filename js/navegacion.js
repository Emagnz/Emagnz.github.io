// Navegación dual: la barra superior se va con el scroll y la carta lateral ocupa su lugar.
(() => {
  const barra = document.querySelector('.barra');
  const carta = document.getElementById('carta');
  const borde = carta.querySelector('.carta__borde');
  const enlaces = [...carta.querySelectorAll('a')];
  const hoja = document.getElementById('carta-hoja');
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  let cierre;
  let vaiven;

  // La hoja se ladea al deslizarse y se endereza al frenar. Parte del ángulo actual, por si se interrumpe.
  const inclinar = (grados) => {
    if (quieto.matches) return;
    const actual = getComputedStyle(hoja).rotate;
    vaiven?.cancel();
    vaiven = hoja.animate([
      { rotate: actual === 'none' ? '0deg' : actual, easing: 'cubic-bezier(0.3, 0, 0.4, 1)' },
      { rotate: `${grados}deg`, offset: 0.3, easing: 'cubic-bezier(0.35, 0, 0.2, 1)' },
      { rotate: '0deg' },
    ], 620);
  };

  const abrir = (abierta) => {
    clearTimeout(cierre);
    if (abierta !== carta.classList.contains('abierta')) inclinar(abierta ? 3 : -3);
    carta.classList.toggle('abierta', abierta);
    borde.setAttribute('aria-expanded', String(abierta));
    borde.setAttribute('aria-label', abierta ? 'Cerrar la carta de secciones' : 'Abrir la carta de secciones');
  };

  // Disponible desde que la barra sale de pantalla hasta que se vuelve al inicio.
  new IntersectionObserver(([entrada]) => {
    carta.classList.toggle('disponible', !entrada.isIntersecting);
    if (entrada.isIntersecting) abrir(false);
  }).observe(barra);

  // Mouse: se abre al acercarse y espera un instante antes de replegarse.
  carta.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') abrir(true);
  });
  carta.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') cierre = setTimeout(abrir, 260, false);
  });

  // Toque y teclado: se abre con el borde de la hoja.
  borde.addEventListener('click', (e) => {
    const abierta = !carta.classList.contains('abierta');
    abrir(abierta);
    if (abierta && e.detail === 0) enlaces[0].focus();
  });
  document.addEventListener('pointerdown', (e) => {
    if (!carta.contains(e.target)) abrir(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !carta.classList.contains('abierta')) return;
    if (carta.contains(document.activeElement)) borde.focus();
    abrir(false);
  });
  carta.addEventListener('focusout', (e) => {
    if (e.relatedTarget && !carta.contains(e.relatedTarget)) abrir(false);
  });
  enlaces.forEach((a) => a.addEventListener('click', () => abrir(false)));

  // Indicador de la sección actual.
  const observador = new IntersectionObserver((entradas) => {
    for (const { isIntersecting, target } of entradas) {
      if (!isIntersecting) continue;
      for (const a of enlaces) {
        if (a.hash === `#${target.dataset.seccion}`) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      }
    }
  }, { rootMargin: '-40% 0px -59% 0px' });
  document.querySelectorAll('[data-seccion]').forEach((s) => observador.observe(s));
})();
