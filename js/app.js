(() => {
  const $ = (id) => document.getElementById(id);

  // ---------- Utilidades ----------

  // Crea un elemento HTML
  function el(etiqueta, props = {}, ...hijos) {
    const nodo = document.createElement(etiqueta);
    Object.entries(props).forEach(([clave, valor]) => {
      if (clave === 'class') nodo.className = valor;
      else if (clave.startsWith('on')) nodo.addEventListener(clave.slice(2), valor);
      else nodo.setAttribute(clave, valor);
    });
    hijos.flat().forEach((hijo) => nodo.append(hijo));
    return nodo;
  }

  // Muestra un mensaje corto abajo a la derecha durante unos segundos
  function aviso(mensaje, esError = false) {
    const t = $('toast');
    t.textContent = mensaje;
    t.className = 'toast' + (esError ? ' error' : '');
    clearTimeout(aviso.temporizador);
    aviso.temporizador = setTimeout(() => t.classList.add('hidden'), 3500);
  }

  // Ejecuta una acción y, si falla, muestra el error en el aviso
  async function protegido(accion) {
    try {
      return await accion();
    } catch (e) {
      aviso(e.message, true);
    }
  }

  // ---------- Pestañas ----------
  document.querySelectorAll('.tab').forEach((boton) => {
    boton.addEventListener('click', () => {
      const elegida = boton.dataset.tab;
      document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b === boton));
      document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('hidden', p.id !== 'tab-' + elegida));
    });
  });

  // ---------- Log de peticiones ----------
  Api.alHacerPeticion((r) => {
    const estado = r.error
      ? el('span', { class: 'err' }, 'SIN CONEXIÓN')
      : el('span', { class: r.estado < 400 ? 'ok' : 'err' }, String(r.estado));
    const lineas = [`${r.metodo} ${r.url}`];
    if (r.cuerpo !== undefined) lineas.push('→ ' + JSON.stringify(r.cuerpo));
    if (r.respuesta !== undefined && r.respuesta !== null) lineas.push('← ' + JSON.stringify(r.respuesta));
    $('log').prepend(el('div', { class: 'log-entry' },
      new Date().toLocaleTimeString() + ' ', estado, '\n' + lineas.join('\n')));
  });
  $('btn-limpiar-log').addEventListener('click', () => { $('log').textContent = ''; });

  // ---------- Prueba de conexión ----------
  $('btn-probar').addEventListener('click', () => protegido(async () => {
    const formatos = await Api.formatos.listar();
    const lista = $('lista-formatos');
    lista.replaceChildren(...formatos.map((f) => el('li', {}, `${f.formatoId}. ${f.nombre}`)));
    aviso(`Se cargaron ${formatos.length} formatos`);
  }));
})();