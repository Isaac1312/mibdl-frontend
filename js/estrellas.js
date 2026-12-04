// Fondo de estrellas pixeladas en movimiento, dibujado en un <canvas>
(() => {
  const lienzo = document.getElementById('estrellas');
  const ctx = lienzo.getContext('2d');
  const CANTIDAD = 180;
  let estrellas = [];

  // Al cambiar el tamaño se borra el canvas; el siguiente cuadro lo vuelve a pintar
  function ajustarTamano() {
    lienzo.width = window.innerWidth;
    lienzo.height = window.innerHeight;
    for (const e of estrellas) {
      if (e.x > lienzo.width) e.x = Math.random() * lienzo.width;
      if (e.y > lienzo.height) e.y = Math.random() * lienzo.height;
    }
  }

  function crearEstrella() {
    return {
      x: Math.random() * lienzo.width,
      y: Math.random() * lienzo.height,
      tam: Math.random() < 0.8 ? 2 : 3,
      vel: 0.1 + Math.random() * 0.4,
      fase: Math.random() * Math.PI * 2,   // parpadeo
    };
  }

  function dibujar() {
    ctx.fillStyle = '#05060f';
    ctx.fillRect(0, 0, lienzo.width, lienzo.height);

    for (const e of estrellas) {
      e.y += e.vel;
      if (e.y > lienzo.height) {
        e.y = 0;
        e.x = Math.random() * lienzo.width;
      }
      e.fase += 0.03;

      const brillo = 0.45 + 0.55 * Math.abs(Math.sin(e.fase));
      ctx.fillStyle = `rgba(200, 215, 255, ${brillo})`;
      // Redondeo la posición para que la estrella quede alineada a los píxeles y se vea pixelada
      ctx.fillRect(Math.round(e.x), Math.round(e.y), e.tam, e.tam);
    }

    requestAnimationFrame(dibujar);
  }

  ajustarTamano();
  estrellas = Array.from({ length: CANTIDAD }, crearEstrella);
  window.addEventListener('resize', ajustarTamano);
  dibujar();
})();
