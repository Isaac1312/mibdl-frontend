// Lógica de las pantallas. Para hablar con el backend uso Api (api.js).
(() => {
  const $ = (id) => document.getElementById(id);

  // Creo un elemento HTML: el('li', {}, 'Físico') → <li>Físico</li>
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

  function aviso(mensaje, esError = false) {
    const t = $('toast');
    t.textContent = mensaje;
    t.className = 'toast' + (esError ? ' error' : '');
    clearTimeout(aviso.temporizador);
    aviso.temporizador = setTimeout(() => t.classList.add('hidden'), 3500);
  }

  // Si la acción falla, muestro el mensaje de error en el aviso
  async function protegido(accion) {
    try {
      return await accion();
    } catch (e) {
      aviso(e.message || Api.mensajes.general, true);
    }
  }

  // Acceso

  function mostrarFormulario(cual) {
    $('form-login').classList.toggle('hidden', cual !== 'login');
    $('form-registro').classList.toggle('hidden', cual !== 'registro');
    $('login-error').textContent = '';
    $('registro-error').textContent = '';
    $('reg-usuario-aviso').textContent = '';
  }
  $('ir-registro').addEventListener('click', (e) => { e.preventDefault(); mostrarFormulario('registro'); });
  $('ir-login').addEventListener('click', (e) => { e.preventDefault(); mostrarFormulario('login'); });

  document.querySelectorAll('.ver-contrasena').forEach((boton) => {
    boton.addEventListener('click', () => {
      const campo = $(boton.dataset.para);
      const oculto = campo.type === 'password';
      campo.type = oculto ? 'text' : 'password';
      boton.textContent = oculto ? 'Ocultar' : 'Mostrar';
    });
  });

  // Sesión

  let usuarioActual = null;

  // Guardo la sesión en el navegador para que siga abierta al recargar.
  // Uso try/catch porque en modo privado algunos navegadores no dejan guardar.
  const CLAVE_SESION = 'mibdl.usuario';
  function guardarSesion(usuario) {
    try { localStorage.setItem(CLAVE_SESION, JSON.stringify(usuario)); } catch { /* sin almacenamiento */ }
  }
  function leerSesion() {
    try { return JSON.parse(localStorage.getItem(CLAVE_SESION)); } catch { return null; }
  }
  function borrarSesion() {
    try { localStorage.removeItem(CLAVE_SESION); } catch { /* sin almacenamiento */ }
  }

  function entrar(usuario) {
    usuarioActual = usuario;
    guardarSesion(usuario);
    $('usuario-actual').textContent = usuario.nombre || usuario.nombreUsuario;
    $('inicio-nombre').textContent = usuario.nombre || usuario.nombreUsuario;
    $('acceso').classList.add('hidden');
    $('app').classList.remove('hidden');
    mostrarPantalla('inicio');
  }

  // Desactivo el botón mientras espero la respuesta para que no se envíe dos veces
  async function conBotonOcupado(formulario, textoEspera, accion) {
    const boton = formulario.querySelector('button[type="submit"]');
    const textoOriginal = boton.textContent;
    boton.disabled = true;
    boton.textContent = textoEspera;
    try {
      await accion();
    } finally {
      boton.disabled = false;
      boton.textContent = textoOriginal;
    }
  }

  const correoValido = (correo) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo);

  $('form-login').addEventListener('submit', (e) => {
    e.preventDefault();
    const error = $('login-error');
    const nombreUsuario = $('login-usuario').value.trim();
    const contrasena = $('login-contrasena').value;
    error.textContent = '';
    if (!nombreUsuario || !contrasena) {
      error.textContent = Api.mensajes.faltanCredenciales;
      return;
    }
    conBotonOcupado(e.target, 'Entrando…', async () => {
      try {
        entrar(await Api.auth.login(nombreUsuario, contrasena));
        $('form-login').reset();
      } catch (err) {
        error.textContent = err.message || Api.mensajes.general;
      }
    });
  });

  $('form-registro').addEventListener('submit', (e) => {
    e.preventDefault();
    const error = $('registro-error');
    const datos = {
      nombreUsuario: $('reg-usuario').value.trim(),
      nombre: $('reg-nombre').value.trim(),
      apellidos: $('reg-apellidos').value.trim(),
      correo: $('reg-correo').value.trim(),
      contrasena: $('reg-contrasena').value,
    };
    error.textContent = '';
    if (Object.values(datos).some((valor) => !valor)) {
      error.textContent = Api.mensajes.faltanCamposRegistro;
      return;
    }
    if (!correoValido(datos.correo)) {
      error.textContent = Api.mensajes.correoInvalido;
      return;
    }
    if ($('reg-usuario-aviso').classList.contains('error')) {
      error.textContent = Api.mensajes.nombreUsuarioOcupado;
      return;
    }
    conBotonOcupado(e.target, 'Creando cuenta…', async () => {
      try {
        entrar(await Api.auth.registrar(datos));
        $('form-registro').reset();
        $('reg-usuario-aviso').textContent = '';
        aviso('Tu cuenta está lista.');
      } catch (err) {
        error.textContent = err.message || Api.mensajes.general;
      }
    });
  });

  // Cuando termina de escribir el nombre de usuario, reviso si ya está ocupado
  async function revisarNombreUsuario() {
    const nombre = $('reg-usuario').value.trim();
    const nota = $('reg-usuario-aviso');
    nota.classList.remove('error');
    nota.textContent = '';
    if (!nombre) return;
    try {
      const ocupado = await Api.auth.nombreOcupado(nombre);
      if ($('reg-usuario').value.trim() !== nombre) return;   // ya escribió otro
      nota.textContent = ocupado ? Api.mensajes.nombreUsuarioOcupado : 'Ese nombre de usuario está libre.';
      nota.classList.toggle('error', ocupado);
    } catch { /* si falla, el registro igual avisa con el 409 */ }
  }
  $('reg-usuario').addEventListener('change', revisarNombreUsuario);
  $('reg-usuario').addEventListener('input', () => {
    $('reg-usuario-aviso').textContent = '';
    $('reg-usuario-aviso').classList.remove('error');
  });

  function salir() {
    usuarioActual = null;
    autorActual = null;
    $('etiqueta-autor').classList.add('hidden');
    borrarSesion();
    cerrarMenu();
    $('app').classList.add('hidden');
    $('acceso').classList.remove('hidden');
    $('form-login').reset();
    mostrarFormulario('login');
  }
  $('btn-salir').addEventListener('click', salir);

  // Menú

  function abrirMenu() {
    $('menu').classList.add('abierto');
    $('menu-fondo').classList.remove('hidden');
    $('btn-menu').setAttribute('aria-expanded', 'true');
  }
  function cerrarMenu() {
    $('menu').classList.remove('abierto');
    $('menu-fondo').classList.add('hidden');
    $('btn-menu').setAttribute('aria-expanded', 'false');
  }
  $('btn-menu').addEventListener('click', () => {
    $('menu').classList.contains('abierto') ? cerrarMenu() : abrirMenu();
  });
  $('menu-fondo').addEventListener('click', cerrarMenu);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarMenu(); });

  function mostrarPantalla(nombre) {
    document.querySelectorAll('.pantalla').forEach((p) => p.classList.toggle('hidden', p.id !== 'pantalla-' + nombre));
    document.querySelectorAll('.menu-item').forEach((b) => b.classList.toggle('activo', b.dataset.pantalla === nombre));
    window.scrollTo(0, 0);
    // Estas pantallas cargan sus datos cada vez que las abro
    if (nombre === 'lista') { barraLista.acomodar(); cargarLista(); }
    if (nombre === 'catalogo') cargarCatalogo();
    if (nombre === 'lecturas') cargarLecturas();
    if (nombre === 'estadisticas') cargarEstadisticas();
    if (nombre === 'inicio') cargarInicio();
    revisarTituloPegado();
  }
  document.querySelectorAll('.menu-item').forEach((boton) => {
    boton.addEventListener('click', () => {
      mostrarPantalla(boton.dataset.pantalla);
      cerrarMenu();
    });
  });

  // Mi lista por leer

  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function fechaCorta(texto) {
    if (!texto) return '';
    const [anio, mes, dia] = texto.split('-').map(Number);
    return `${dia} ${MESES[mes - 1]} ${anio}`;
  }

  function filaLibro(item) {
    const etiqueta = item.prioridad
      ? el('span', { class: `etiqueta prioridad-${item.prioridad}` }, `Prioridad ${item.prioridad}`)
      : el('span', { class: 'etiqueta sin-prioridad' }, 'Sin prioridad');
    const quitar = el('button', { type: 'button' }, 'Quitar');
    quitar.addEventListener('click', () => quitarDeLista(item, quitar));
    return el('li', { class: 'libro-fila' },
      el('div', { class: 'libro-info' },
        el('p', { class: 'libro-titulo' }, item.titulo),
        el('p', { class: 'libro-fecha' }, `Agregado el ${fechaCorta(item.fechaAgregado)}`)),
      etiqueta,
      quitar);
  }

  // Pido la lista y en "Agregar libro" dejo solo los libros que todavía no están en ella
  async function cargarLista() {
    if (!usuarioActual) return;
    $('lista-resumen').textContent = 'Cargando…';
    await protegido(async () => {
      const [lista, libros] = await Promise.all([
        Api.listaPorLeer.listar(usuarioActual.usuarioId),
        Api.libros.listar(),
      ]);

      const n = lista.length;
      $('lista-resumen').textContent = n === 1 ? '1 libro pendiente' : `${n} libros pendientes`;
      $('lista-libros').replaceChildren(...lista.map(filaLibro));
      $('lista-vacia').classList.toggle('hidden', n > 0);

      const enLista = new Set(lista.map((item) => item.libroId));
      const disponibles = libros.filter((libro) => !enLista.has(libro.libroId));
      const selector = $('agregar-libro');
      if (disponibles.length) {
        selector.replaceChildren(...disponibles.map((libro) => el('option', { value: libro.libroId }, libro.titulo)));
      } else {
        selector.replaceChildren(el('option', { value: '' }, 'Ya tienes todos los libros en tu lista'));
      }
      selector.disabled = !disponibles.length;
      $('form-agregar-lista').querySelector('button[type="submit"]').disabled = !disponibles.length;
    });
    if ($('lista-resumen').textContent === 'Cargando…') $('lista-resumen').textContent = '';
  }

  // Barra de prioridad: 1 alta … 5 baja, y 6 = sin prioridad (se envía como null).
  // La uso en Mi lista por leer y en la ventanita del catálogo.
  function crearBarraPrioridad(contenedor, idEtiqueta) {
    const flecha = el('span', { class: 'prioridad-flecha', 'aria-hidden': 'true' });
    const pasos = [1, 2, 3, 4, 5, 6].map((valor) => el('button', {
      type: 'button',
      class: 'prioridad-paso' + (valor === 6 ? ' prioridad-nula' : ''),
      'data-valor': valor,
      role: 'radio',
      'aria-checked': 'false',
      'aria-label': valor === 6 ? 'Sin prioridad' : `Prioridad ${valor}`,
      tabindex: '-1',
    }, String(valor)));
    const selector = el('div', { class: 'prioridad-selector', role: 'radiogroup', 'aria-labelledby': idEtiqueta, tabindex: '0' },
      flecha,
      el('div', { class: 'prioridad-barra' },
        el('div', { class: 'prioridad-colores' }, pasos.slice(0, 5)),
        pasos[5]),
      el('div', { class: 'prioridad-extremos', 'aria-hidden': 'true' },
        el('span', {}, 'Alta'), el('span', {}, 'Baja'), el('span', {}, 'Nula')));
    contenedor.replaceChildren(selector);

    let elegida = 6;

    function marcar(valor) {
      elegida = valor;
      pasos.forEach((paso, i) => paso.setAttribute('aria-checked', String(i + 1 === valor)));
    }

    function elegir(valor) {
      marcar(valor);
      const caja = selector.getBoundingClientRect();
      const c = pasos[valor - 1].getBoundingClientRect();
      flecha.style.left = `${c.left - caja.left + c.width / 2}px`;
    }

    function masCercano(x) {
      let mejor = 6;
      let distancia = Infinity;
      pasos.forEach((paso, i) => {
        const c = paso.getBoundingClientRect();
        const d = Math.abs(x - (c.left + c.width / 2));
        if (d < distancia) { distancia = d; mejor = i + 1; }
      });
      return mejor;
    }

    // Al arrastrar, la flecha sigue al puntero y al soltar se queda en el número más cercano
    selector.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      selector.focus();
      selector.setPointerCapture(e.pointerId);
      selector.classList.add('arrastrando');
      elegir(masCercano(e.clientX));
    });
    selector.addEventListener('pointermove', (e) => {
      if (!selector.classList.contains('arrastrando')) return;
      const caja = selector.getBoundingClientRect();
      const x = Math.min(Math.max(e.clientX, caja.left), caja.right);
      flecha.style.left = `${x - caja.left}px`;
      marcar(masCercano(e.clientX));
    });
    const soltar = () => {
      if (!selector.classList.contains('arrastrando')) return;
      selector.classList.remove('arrastrando');
      elegir(elegida);
    };
    selector.addEventListener('pointerup', soltar);
    selector.addEventListener('pointercancel', soltar);

    selector.addEventListener('keydown', (e) => {
      const teclas = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
      if (e.key in teclas) {
        e.preventDefault();
        elegir(Math.min(6, Math.max(1, elegida + teclas[e.key])));
      } else if (e.key === 'Home') { e.preventDefault(); elegir(1); }
      else if (e.key === 'End') { e.preventDefault(); elegir(6); }
    });

    window.addEventListener('resize', () => elegir(elegida));

    return {
      get valor() { return elegida === 6 ? null : elegida; },
      elegir,
      acomodar: () => elegir(elegida),   // solo puedo medir la flecha si la barra está visible
    };
  }

  const barraLista = crearBarraPrioridad($('lista-prioridad'), 'prioridad-etiqueta');

  $('form-agregar-lista').addEventListener('submit', (e) => {
    e.preventDefault();
    const selector = $('agregar-libro');
    const libroId = Number(selector.value);
    if (!libroId) return;
    const titulo = selector.options[selector.selectedIndex].text;
    const prioridad = barraLista.valor;

    conBotonOcupado(e.target, 'Agregando…', () => protegido(async () => {
      await Api.listaPorLeer.agregar(usuarioActual.usuarioId, libroId, prioridad);
      barraLista.elegir(6);
      aviso(`Se agregó ${titulo} a tu lista.`);
      await cargarLista();
    }));
  });

  function quitarDeLista(item, boton) {
    boton.disabled = true;
    protegido(async () => {
      await Api.listaPorLeer.quitar(usuarioActual.usuarioId, item.libroId);
      aviso(`Se quitó ${item.titulo} de tu lista.`);
    }).finally(cargarLista);
  }

  // Catálogo

  let librosCatalogo = [];
  let sagasPorId = new Map();
  let enMiLista = new Set();

  const FILTROS_INICIALES = { tipo: 'Todos', saga: 'todas', genero: 'todos' };
  let filtros = { ...FILTROS_INICIALES };

  // Quito tildes y mayúsculas para que 'garcia' encuentre 'García'
  const normalizar = (texto) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  async function cargarCatalogo() {
    if (!usuarioActual) return;
    $('catalogo-resumen').textContent = 'Cargando…';
    await protegido(async () => {
      const [libros, sagas] = await Promise.all([Api.libros.listar(), Api.sagas.listar()]);
      // Preparo el texto de búsqueda una sola vez, no cada vez que se escribe
      librosCatalogo = libros.map((libro) => ({
        ...libro,
        textoBusqueda: normalizar([libro.titulo, ...(libro.autores || []), libro.saga || ''].join(' ')),
      }));
      sagasPorId = new Map(sagas.map((saga) => [saga.sagaId, saga]));

      // Si el backend está apagado, igual muestro el catálogo y solo aviso del error
      try {
        const lista = await Api.listaPorLeer.listar(usuarioActual.usuarioId);
        enMiLista = new Set(lista.map((item) => item.libroId));
      } catch (e) {
        enMiLista = new Set();
        aviso(e.message || Api.mensajes.general, true);
      }
      llenarMenusFiltro();
      dibujarCatalogo();
    });
    if ($('catalogo-resumen').textContent === 'Cargando…') $('catalogo-resumen').textContent = '';
  }

  function llenarMenusFiltro() {
    const sagas = [...sagasPorId.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    $('catalogo-saga').replaceChildren(
      el('option', { value: 'todas' }, 'Todas las sagas'),
      ...sagas.map((saga) => el('option', { value: String(saga.sagaId) }, saga.nombre)),
      el('option', { value: 'ninguna' }, 'Sin saga'));

    // Los géneros ya vienen unidos: los del libro y los de su saga
    const generos = [...new Set(librosCatalogo.flatMap((libro) => libro.generos || []))]
      .sort((a, b) => a.localeCompare(b, 'es'));
    $('catalogo-genero').replaceChildren(
      el('option', { value: 'todos' }, 'Todos los géneros'),
      ...generos.map((genero) => el('option', { value: genero }, genero)));

    if (filtros.saga !== 'todas' && filtros.saga !== 'ninguna' && !sagasPorId.has(Number(filtros.saga))) filtros.saga = 'todas';
    if (filtros.genero !== 'todos' && !generos.includes(filtros.genero)) filtros.genero = 'todos';
    $('catalogo-saga').value = filtros.saga;
    $('catalogo-genero').value = filtros.genero;
  }

  function dibujarFiltros() {
    const ORDEN_TIPOS = ['Novela', 'Cómic', 'Manga', 'Ensayo'];
    const posicion = (t) => (ORDEN_TIPOS.includes(t) ? ORDEN_TIPOS.indexOf(t) : ORDEN_TIPOS.length);
    const tipos = ['Todos', ...[...new Set(librosCatalogo.map((libro) => libro.tipo))].sort((a, b) => posicion(a) - posicion(b))];
    const cuantos = (tipo) => (tipo === 'Todos' ? librosCatalogo.length : librosCatalogo.filter((l) => l.tipo === tipo).length);
    $('catalogo-filtros').replaceChildren(...tipos.map((tipo) => el('button', {
      type: 'button',
      class: 'segmento' + (tipo === filtros.tipo ? ' activo' : ''),
      'aria-pressed': String(tipo === filtros.tipo),
      onclick: () => { filtros.tipo = tipo; dibujarCatalogo(); },
    }, el('span', { class: 'segmento-texto' }, tipo), el('span', { class: 'segmento-num' }, String(cuantos(tipo))))));
  }

  function cumpleFiltros(libro, buscado) {
    if (filtros.tipo !== 'Todos' && libro.tipo !== filtros.tipo) return false;
    if (filtros.saga === 'ninguna' && libro.sagaId != null) return false;
    if (filtros.saga !== 'todas' && filtros.saga !== 'ninguna' && libro.sagaId !== Number(filtros.saga)) return false;
    if (filtros.genero !== 'todos' && !(libro.generos || []).includes(filtros.genero)) return false;
    return libro.textoBusqueda.includes(buscado);
  }

  function filtrarPorSaga(sagaId) {
    filtros.saga = String(sagaId);
    $('catalogo-saga').value = filtros.saga;
    dibujarCatalogo();
    document.querySelector('.catalogo-controles').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function filtrarPorGenero(genero) {
    filtros.genero = genero;
    $('catalogo-genero').value = genero;
    dibujarCatalogo();
    document.querySelector('.catalogo-controles').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function tarjetaLibro(libro) {
    const accion = enMiLista.has(libro.libroId)
      ? el('span', { class: 'en-lista' }, '✓ En tu lista')
      : el('button', { type: 'button', onclick: () => abrirDialogoAgregar(libro) }, 'Agregar a mi lista');
    const saga = libro.saga
      ? el('button', {
        type: 'button', class: 'tarjeta-saga', title: `Ver la saga ${libro.saga}`,
        onclick: () => filtrarPorSaga(libro.sagaId),
      }, libro.volumen ? `${libro.saga} · Vol. ${libro.volumen}` : libro.saga)
      : [];
    return el('article', { class: 'libro-tarjeta' },
      el('div', { class: 'tarjeta-arriba' },
        el('span', { class: 'etiqueta tarjeta-tipo' }, libro.tipo),
        el('span', { class: 'tarjeta-anio' }, (libro.fechaPublicacion || '').slice(0, 4))),
      el('h3', { class: 'tarjeta-titulo' },
        el('button', { type: 'button', class: 'titulo-boton', onclick: () => abrirDetalle(libro) }, libro.titulo)),
      el('p', { class: 'tarjeta-autores' }, (libro.autores || []).join(', ')),
      saga,
      el('div', { class: 'tarjeta-generos' }, (libro.generos || []).map((genero) => el('button', {
        type: 'button', class: 'etiqueta etiqueta-boton', title: `Ver libros de ${genero}`,
        onclick: () => filtrarPorGenero(genero),
      }, genero))),
      el('div', { class: 'tarjeta-accion' }, accion,
        el('button', { type: 'button', class: 'secundario', onclick: () => abrirDetalle(libro) }, 'Detalles')));
  }

  function dibujarInfoSaga(cantidad) {
    const saga = sagasPorId.get(Number(filtros.saga));
    $('saga-info').classList.toggle('hidden', !saga);
    if (!saga) return;
    $('saga-info-nombre').textContent = saga.nombre;
    $('saga-info-descripcion').textContent = saga.descripcion || '';
    const partes = [cantidad === 1 ? '1 libro en el catálogo' : `${cantidad} libros en el catálogo`];
    if (saga.generos && saga.generos.length) partes.push(`Géneros: ${saga.generos.join(', ')}`);
    $('saga-info-detalle').textContent = partes.join(' · ');
  }

  function dibujarCatalogo() {
    const buscado = normalizar($('catalogo-buscar').value.trim());
    let visibles = librosCatalogo.filter((libro) => cumpleFiltros(libro, buscado));

    // Con una saga elegida, ordeno por volumen
    const sagaElegida = sagasPorId.has(Number(filtros.saga));
    if (sagaElegida) {
      visibles = [...visibles].sort((a, b) => (a.volumen ?? Infinity) - (b.volumen ?? Infinity));
    }

    dibujarFiltros();
    dibujarInfoSaga(visibles.length);
    $('catalogo-libros').replaceChildren(...visibles.map(tarjetaLibro));
    $('catalogo-vacio').classList.toggle('hidden', visibles.length > 0);
    $('catalogo-resumen').textContent = visibles.length === 1 ? '1 libro' : `${visibles.length} libros`;

    const hayFiltros = buscado !== ''
      || Object.keys(FILTROS_INICIALES).some((clave) => filtros[clave] !== FILTROS_INICIALES[clave]);
    $('catalogo-limpiar').classList.toggle('hidden', !hayFiltros);
  }

  $('catalogo-buscar').addEventListener('input', dibujarCatalogo);
  $('catalogo-saga').addEventListener('change', (e) => { filtros.saga = e.target.value; dibujarCatalogo(); });
  $('catalogo-genero').addEventListener('change', (e) => { filtros.genero = e.target.value; dibujarCatalogo(); });
  $('catalogo-limpiar').addEventListener('click', () => {
    filtros = { ...FILTROS_INICIALES };
    $('catalogo-buscar').value = '';
    $('catalogo-saga').value = filtros.saga;
    $('catalogo-genero').value = filtros.genero;
    dibujarCatalogo();
  });

  // Ventanita "Agregar a mi lista"

  const dialogo = $('dialogo-agregar');
  const barraDialogo = crearBarraPrioridad($('dialogo-prioridad'), 'dialogo-prioridad-etiqueta');
  let libroElegido = null;

  function abrirDialogoAgregar(libro) {
    libroElegido = libro;
    $('dialogo-libro').textContent = libro.titulo;
    $('dialogo-error').textContent = '';
    dialogo.showModal();
    barraDialogo.elegir(6);
  }

  $('dialogo-cancelar').addEventListener('click', () => dialogo.close());
  dialogo.addEventListener('click', (e) => { if (e.target === dialogo) dialogo.close(); });

  $('form-dialogo-agregar').addEventListener('submit', (e) => {
    e.preventDefault();
    const libro = libroElegido;
    conBotonOcupado(e.target, 'Agregando…', async () => {
      try {
        await Api.listaPorLeer.agregar(usuarioActual.usuarioId, libro.libroId, barraDialogo.valor);
        dialogo.close();
        enMiLista.add(libro.libroId);
        dibujarCatalogo();
        aviso(`Se agregó ${libro.titulo} a tu lista.`);
      } catch (err) {
        // Muestro el error dentro de la ventanita porque el aviso quedaría detrás
        $('dialogo-error').textContent = err.message || Api.mensajes.general;
      }
    });
  });

  // Ventanita: detalle de un libro

  let libroDetalle = null;

  function abrirDetalle(libro) {
    protegido(async () => {
      const [detalle, versiones] = await Promise.all([
        Api.libros.obtener(libro.libroId),
        Api.lecturas.versiones(libro.libroId),
      ]);
      libroDetalle = detalle;
      $('detalle-libro').textContent = detalle.titulo;
      const datos = [
        ['Tipo', detalle.tipo],
        ['Autores', (detalle.autores || []).join(', ')],
        ['Publicado', fechaCorta(detalle.fechaPublicacion)],
        ['Saga', detalle.saga && (detalle.volumen ? `${detalle.saga} · Vol. ${detalle.volumen}` : detalle.saga)],
        ['Capítulos', detalle.totalCapitulos],
        ['Géneros', (detalle.generos || []).join(', ')],
      ].filter(([, valor]) => valor);
      $('detalle-datos').replaceChildren(...datos.flatMap(([nombre, valor]) => [el('dt', {}, nombre), el('dd', {}, String(valor))]));
      $('detalle-ediciones').replaceChildren(...(versiones.length
        ? versiones.map((v) => el('li', {}, [v.editorial || 'Sin editorial', (v.fechaEdicion || '').slice(0, 4),
          `${v.totalPaginas} págs`].filter(Boolean).join(' · ')))
        : [el('li', {}, 'Todavía no tiene ediciones.')]));
      $('detalle-agregar').classList.toggle('hidden', enMiLista.has(detalle.libroId));
      $('detalle-error').textContent = '';
      $('dialogo-detalle').showModal();
    });
  }

  $('form-detalle').addEventListener('submit', (e) => {
    e.preventDefault();
    $('dialogo-detalle').close();
    abrirDialogoAgregar(libroDetalle);
  });

  // Todas las ventanitas se cierran con "Cancelar" o con un clic afuera
  document.querySelectorAll('dialog.dialogo').forEach((d) => {
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    d.querySelectorAll('[data-cerrar]').forEach((boton) => boton.addEventListener('click', () => d.close()));
  });

  // Mis lecturas

  // Los estados que permite el CHECK de la tabla progreso
  const ESTADOS = {
    leyendo: { nombre: 'Leyendo', plural: 'Leyendo', resumen: (n) => `${n} leyendo` },
    pausado: { nombre: 'Pausado', plural: 'Pausados', resumen: (n) => (n === 1 ? '1 pausado' : `${n} pausados`) },
    terminado: { nombre: 'Terminado', plural: 'Terminados', resumen: (n) => (n === 1 ? '1 terminado' : `${n} terminados`) },
    // En la base de datos es 'abandonado'; en pantalla lo muestro como "Dejado"
    abandonado: { nombre: 'Dejado', plural: 'Dejados', resumen: (n) => (n === 1 ? '1 dejado' : `${n} dejados`) },
  };
  const ORDEN_ESTADOS = Object.keys(ESTADOS);

  let lecturas = [];
  let filtroEstado = 'leyendo';

  function duracion(minutos) {
    if (!minutos) return '0 min';
    const h = Math.floor(minutos / 60);
    const m = minutos % 60;
    if (!h) return `${m} min`;
    return m ? `${h} h ${m} min` : `${h} h`;
  }

  function hoyTexto() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  async function cargarLecturas() {
    if (!usuarioActual) return;
    $('lecturas-resumen').textContent = 'Cargando…';
    await protegido(async () => {
      lecturas = await Api.lecturas.listar(usuarioActual.usuarioId);
      dibujarLecturas();
    });
    if ($('lecturas-resumen').textContent === 'Cargando…') $('lecturas-resumen').textContent = '';
  }

  function dibujarFiltrosLecturas(cuantos) {
    const opciones = [['todos', 'Todos', lecturas.length],
      ...ORDEN_ESTADOS.map((estado) => [estado, ESTADOS[estado].plural, cuantos[estado] || 0])];
    $('lecturas-filtros').replaceChildren(...opciones.map(([clave, texto, n]) => el('button', {
      type: 'button',
      class: 'segmento' + (clave === filtroEstado ? ' activo' : ''),
      'aria-pressed': String(clave === filtroEstado),
      onclick: () => { filtroEstado = clave; dibujarLecturas(); },
    }, el('span', { class: 'segmento-texto' }, texto), el('span', { class: 'segmento-num' }, String(n)))));
  }

  function estrellasFijas(n) {
    return el('span', { class: 'estrellas', role: 'img', 'aria-label': `Calificación: ${n} de 5` },
      '★'.repeat(n), el('span', { class: 'estrellas-vacias' }, '★'.repeat(5 - n)));
  }

  function tablaSesiones(sesiones) {
    return el('details', { class: 'lectura-sesiones' },
      el('summary', {}, `Ver sesiones (${sesiones.length})`),
      el('table', {},
        el('thead', {}, el('tr', {}, ['#', 'Fecha', 'Páginas', 'Capítulo', 'Tiempo'].map((t) => el('th', {}, t)))),
        el('tbody', {}, sesiones.map((s) => el('tr', {},
          el('td', {}, String(s.numSesion)),
          el('td', {}, fechaCorta(s.fecha)),
          el('td', {}, `${s.paginaInicio}–${s.paginaFin}`),
          el('td', {}, s.capituloAlcanzado != null ? String(s.capituloAlcanzado) : '—'),
          el('td', {}, duracion(s.minutos)))))));
  }

  function botonAccion(texto, accion, clase = 'secundario') {
    return el('button', { type: 'button', class: clase, onclick: accion }, texto);
  }

  function cambiarEstado(lectura, estado, mensaje, boton) {
    boton.disabled = true;
    protegido(async () => {
      await Api.lecturas.cambiarEstado(usuarioActual.usuarioId, lectura.progresoId, estado);
      aviso(mensaje);
    }).finally(cargarLecturas);
  }

  function tarjetaLectura(l) {
    const datos = [
      l.sesiones.length === 1 ? '1 sesión' : `${l.sesiones.length} sesiones`,
      `${duracion(l.minutosTotales)} de lectura`,
      `empezado el ${fechaCorta(l.fechaInicio)}`,
    ];
    if (l.estado === 'terminado' && l.fechaFin) datos.push(`terminado el ${fechaCorta(l.fechaFin)}`);
    if (l.estado === 'abandonado' && l.fechaFin) datos.push(`dejado el ${fechaCorta(l.fechaFin)}`);

    const acciones = [];
    if (l.estado === 'leyendo') {
      acciones.push(
        botonAccion('Registrar sesión', () => abrirDialogoSesion(l), ''),
        botonAccion('Terminar', () => abrirDialogoTerminar(l)),
        botonAccion('Pausar', (e) => cambiarEstado(l, 'pausado', `Pausaste ${l.titulo}.`, e.target)),
        botonAccion('Dejar', (e) => cambiarEstado(l, 'abandonado', `Dejaste ${l.titulo}.`, e.target), 'secundario btn-dejar'));
    } else if (l.estado === 'pausado') {
      acciones.push(
        botonAccion('Retomar', (e) => cambiarEstado(l, 'leyendo', `Retomaste ${l.titulo}.`, e.target), ''),
        botonAccion('Dejar', (e) => cambiarEstado(l, 'abandonado', `Dejaste ${l.titulo}.`, e.target), 'secundario btn-dejar'));
    } else if (l.estado === 'abandonado') {
      acciones.push(botonAccion('Retomar', (e) => cambiarEstado(l, 'leyendo', `Retomaste ${l.titulo}.`, e.target), ''));
    }
    acciones.push(botonAccion('Eliminar', () => abrirDialogoEliminarLectura(l), 'secundario btn-dejar'));

    return el('article', { class: `libro-tarjeta lectura-tarjeta lectura-${l.estado}` },
      el('div', { class: 'tarjeta-arriba' },
        el('span', { class: `etiqueta estado-${l.estado}` }, ESTADOS[l.estado].nombre),
        el('span', { class: 'tarjeta-anio' }, l.formato)),
      el('h3', { class: 'tarjeta-titulo' }, l.titulo),
      el('p', { class: 'lectura-edicion' },
        [l.editorial || 'Edición sin editorial', l.fechaEdicion ? l.fechaEdicion.slice(0, 4) : null,
          l.totalPaginas ? `${l.totalPaginas} págs` : null].filter(Boolean).join(' · ')),
      el('div', { class: 'lectura-progreso' },
        el('div', { class: 'progreso', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(l.porcentajeLeido) },
          el('span', { style: `width: ${l.porcentajeLeido}%` })),
        el('p', { class: 'lectura-paginas' },
          el('strong', {}, `${l.porcentajeLeido} %`),
          ` · ${Math.min(l.paginasLeidas, l.totalPaginas)} de ${l.totalPaginas} páginas`)),
      l.estado === 'terminado' && l.calificacion ? estrellasFijas(l.calificacion) : [],
      el('p', { class: 'lectura-datos' }, datos.join(' · ')),
      acciones.length ? el('div', { class: 'lectura-acciones' }, acciones) : [],
      l.sesiones.length ? tablaSesiones(l.sesiones) : []);
  }

  function dibujarLecturas() {
    const cuantos = {};
    lecturas.forEach((l) => { cuantos[l.estado] = (cuantos[l.estado] || 0) + 1; });

    $('lecturas-resumen').textContent = '';
    dibujarFiltrosLecturas(cuantos);

    const visibles = lecturas
      .filter((l) => filtroEstado === 'todos' || l.estado === filtroEstado)
      .sort((a, b) => ORDEN_ESTADOS.indexOf(a.estado) - ORDEN_ESTADOS.indexOf(b.estado)
        || (b.fechaInicio || '').localeCompare(a.fechaInicio || ''));

    $('lecturas-lista').replaceChildren(...visibles.map(tarjetaLectura));
    const vacio = $('lecturas-vacio');
    vacio.classList.toggle('hidden', visibles.length > 0);
    if (!lecturas.length) vacio.textContent = 'Todavía no has empezado ningún libro. Toca "Empezar un libro".';
    else if (filtroEstado === 'leyendo') vacio.textContent = 'No estás leyendo ningún libro ahora. Toca "Empezar un libro".';
    else vacio.textContent = 'No tienes lecturas en este estado.';
  }

  // Ventanita: eliminar una lectura. Sus sesiones se borran con ella (ON DELETE CASCADE)

  let lecturaAEliminar = null;

  function abrirDialogoEliminarLectura(l) {
    lecturaAEliminar = l;
    const n = l.sesiones.length;
    $('eliminar-lectura-nombre').textContent = l.titulo;
    $('eliminar-lectura-ayuda').textContent = (n === 0
      ? 'Se borrará esta lectura.'
      : `Se borrará esta lectura y ${n === 1 ? 'su sesión' : `sus ${n} sesiones`}, y dejarán de contar en tus estadísticas.`)
      + ' Esto no se puede deshacer.';
    $('eliminar-lectura-error').textContent = '';
    $('dialogo-eliminar-lectura').showModal();
  }

  $('form-eliminar-lectura').addEventListener('submit', (e) => {
    e.preventDefault();
    const l = lecturaAEliminar;
    conBotonOcupado(e.target, 'Eliminando…', async () => {
      try {
        await Api.lecturas.eliminar(usuarioActual.usuarioId, l.progresoId);
        $('dialogo-eliminar-lectura').close();
        aviso(`Eliminaste tu lectura de ${l.titulo}.`);
        await cargarLecturas();
      } catch (err) {
        $('eliminar-lectura-error').textContent = err.message || Api.mensajes.general;
      }
    });
  });

  // Ventanita: registrar sesión

  let lecturaElegida = null;

  function abrirDialogoSesion(l) {
    lecturaElegida = l;
    const ultimaPagina = l.sesiones.reduce((max, s) => Math.max(max, s.paginaFin), 0);
    $('sesion-libro').textContent = l.titulo;
    $('sesion-ayuda').textContent = ultimaPagina
      ? `${l.editorial} · ${l.totalPaginas} páginas · vas en la página ${ultimaPagina}`
      : `${l.editorial} · ${l.totalPaginas} páginas · tu primera sesión`;
    $('sesion-fecha').value = hoyTexto();
    $('sesion-fecha').min = l.fechaInicio || '';
    $('sesion-fecha').max = hoyTexto();
    $('sesion-pag-inicio').value = String(Math.min(ultimaPagina + 1, l.totalPaginas));
    $('sesion-pag-fin').value = '';
    $('sesion-pag-fin').max = String(l.totalPaginas);
    $('sesion-capitulo').value = '';
    $('sesion-minutos').value = '';
    $('sesion-error').textContent = '';
    $('dialogo-sesion').showModal();
    $('sesion-pag-fin').focus();
  }

  $('form-sesion').addEventListener('submit', (e) => {
    e.preventDefault();
    const l = lecturaElegida;
    const error = $('sesion-error');
    const texto = (id) => $(id).value.trim();
    error.textContent = '';

    if (!texto('sesion-fecha') || !texto('sesion-pag-inicio') || !texto('sesion-pag-fin') || !texto('sesion-minutos')) {
      error.textContent = Api.mensajes.faltanDatosSesion;
      return;
    }
    const sesion = {
      fecha: texto('sesion-fecha'),
      paginaInicio: Number(texto('sesion-pag-inicio')),
      paginaFin: Number(texto('sesion-pag-fin')),
      capituloAlcanzado: texto('sesion-capitulo') ? Number(texto('sesion-capitulo')) : null,
      minutos: Number(texto('sesion-minutos')),
    };
    // Reviso las reglas de la tabla sesion_lectura antes de enviar
    if (sesion.paginaFin < sesion.paginaInicio) { error.textContent = Api.mensajes.paginasInvalidas; return; }
    if (sesion.paginaInicio < 1 || sesion.paginaFin > l.totalPaginas) { error.textContent = Api.mensajes.paginaFueraDeRango; return; }
    if (!(sesion.minutos > 0)) { error.textContent = Api.mensajes.minutosInvalidos; return; }

    conBotonOcupado(e.target, 'Guardando…', async () => {
      try {
        await Api.lecturas.registrarSesion(usuarioActual.usuarioId, l.progresoId, sesion);
        $('dialogo-sesion').close();
        aviso('Sesión guardada.');
        await cargarLecturas();
        // Si llegó a la última página, ofrezco marcarlo como terminado
        if (sesion.paginaFin >= l.totalPaginas) {
          abrirDialogoTerminar(lecturas.find((x) => x.progresoId === l.progresoId) || l, true);
        }
      } catch (err) {
        error.textContent = err.message || Api.mensajes.general;
      }
    });
  });

  // Estrellas para calificar (1 a 5)
  function crearEstrellas(contenedor, idEtiqueta) {
    const estrellas = [1, 2, 3, 4, 5].map((n) => el('button', {
      type: 'button', class: 'estrella', role: 'radio', 'aria-checked': 'false',
      'aria-label': n === 1 ? '1 estrella' : `${n} estrellas`, tabindex: '-1',
    }, '★'));
    const grupo = el('div', { class: 'estrellas-selector', role: 'radiogroup', 'aria-labelledby': idEtiqueta, tabindex: '0' }, estrellas);
    const texto = el('span', { class: 'estrellas-texto' });
    contenedor.replaceChildren(el('div', { class: 'estrellas-fila' }, grupo, texto));
    const NOMBRES = ['', 'No me gustó', 'Regular', 'Bueno', 'Muy bueno', '¡Me encantó!'];
    let valor = 0;

    const encender = (n) => estrellas.forEach((estrella, i) => estrella.classList.toggle('encendida', i < n));
    function elegir(n) {
      valor = n;
      encender(n);
      estrellas.forEach((estrella, i) => estrella.setAttribute('aria-checked', String(i + 1 === n)));
      texto.textContent = NOMBRES[n];
    }
    estrellas.forEach((estrella, i) => {
      estrella.addEventListener('click', () => elegir(i + 1));
      estrella.addEventListener('mouseenter', () => { encender(i + 1); texto.textContent = NOMBRES[i + 1]; });
    });
    grupo.addEventListener('mouseleave', () => { encender(valor); texto.textContent = NOMBRES[valor]; });
    grupo.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); elegir(Math.min(5, valor + 1)); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); elegir(Math.max(1, valor - 1)); }
    });
    return { get valor() { return valor; }, elegir };
  }

  // Ventanita: terminar y calificar

  const estrellasTerminar = crearEstrellas($('terminar-estrellas'), 'terminar-calificacion-etiqueta');
  $('terminar-estrellas').addEventListener('click', () => { $('terminar-error').textContent = ''; });

  function abrirDialogoTerminar(l, llegoAlFinal = false) {
    lecturaElegida = l;
    $('terminar-libro').textContent = l.titulo;
    $('terminar-ayuda').textContent = llegoAlFinal
      ? '¡Llegaste a la última página! ¿Lo marcas como terminado?'
      : `Vas en el ${l.porcentajeLeido} %. Se guarda como terminado hoy.`;
    $('terminar-error').textContent = '';
    estrellasTerminar.elegir(0);
    $('dialogo-terminar').showModal();
  }

  $('form-terminar').addEventListener('submit', (e) => {
    e.preventDefault();
    const l = lecturaElegida;
    if (!estrellasTerminar.valor) {
      $('terminar-error').textContent = Api.mensajes.faltaCalificacion;
      return;
    }
    conBotonOcupado(e.target, 'Guardando…', async () => {
      try {
        await Api.lecturas.cambiarEstado(usuarioActual.usuarioId, l.progresoId, 'terminado', estrellasTerminar.valor);
        $('dialogo-terminar').close();
        aviso(`¡Terminaste ${l.titulo}!`);
        await cargarLecturas();
      } catch (err) {
        $('terminar-error').textContent = err.message || Api.mensajes.general;
      }
    });
  });

  // Ventanita: empezar un libro (libro → edición → formato)

  async function llenarVersiones() {
    const libroId = Number($('empezar-libro').value);
    const versiones = await Api.lecturas.versiones(libroId);
    $('empezar-version').replaceChildren(...versiones.map((v) => el('option', { value: v.versionId },
      `${v.editorial} (${(v.fechaEdicion || '').slice(0, 4)}) · ${v.totalPaginas} págs`)));
  }

  $('btn-empezar').addEventListener('click', () => protegido(async () => {
    const [libros, formatos] = await Promise.all([Api.libros.listar(), Api.lecturas.formatos()]);
    $('empezar-libro').replaceChildren(...libros.map((l) => el('option', { value: l.libroId }, l.titulo)));
    $('empezar-formato').replaceChildren(...formatos.map((f) => el('option', { value: f.formatoId }, f.nombre)),
      el('option', { value: 'nuevo' }, '+ Otro formato'));
    $('empezar-formato-nuevo').value = '';
    $('empezar-formato-nuevo-campo').classList.add('hidden');
    await llenarVersiones();
    $('empezar-error').textContent = '';
    $('dialogo-empezar').showModal();
  }));

  $('empezar-libro').addEventListener('change', () => {
    llenarVersiones().catch((err) => { $('empezar-error').textContent = err.message || Api.mensajes.general; });
  });

  $('empezar-formato').addEventListener('change', () => {
    const nuevo = $('empezar-formato').value === 'nuevo';
    $('empezar-formato-nuevo-campo').classList.toggle('hidden', !nuevo);
    if (nuevo) $('empezar-formato-nuevo').focus();
  });

  $('form-empezar').addEventListener('submit', (e) => {
    e.preventDefault();
    const versionId = Number($('empezar-version').value);
    const formatoNuevo = $('empezar-formato').value === 'nuevo';
    const nombreFormato = $('empezar-formato-nuevo').value.trim();
    let formatoId = formatoNuevo ? null : Number($('empezar-formato').value);
    const titulo = $('empezar-libro').options[$('empezar-libro').selectedIndex]?.text || '';
    if (!versionId || (!formatoNuevo && !formatoId)) {
      $('empezar-error').textContent = Api.mensajes.faltanDatosLectura;
      return;
    }
    if (formatoNuevo && !nombreFormato) {
      $('empezar-error').textContent = Api.mensajes.faltaNombreFormato;
      return;
    }
    if (lecturas.some((l) => l.titulo === titulo && ['leyendo', 'pausado'].includes(l.estado))) {
      $('empezar-error').textContent = Api.mensajes.lecturaYaIniciada;
      return;
    }
    conBotonOcupado(e.target, 'Empezando…', async () => {
      try {
        if (formatoNuevo) {
          const formato = await Api.formatos.crear(nombreFormato);
          // Lo dejo elegido en la lista por si falla lo siguiente y vuelve a intentar
          const select = $('empezar-formato');
          select.insertBefore(el('option', { value: formato.formatoId }, formato.nombre), select.lastElementChild);
          select.value = String(formato.formatoId);
          $('empezar-formato-nuevo-campo').classList.add('hidden');
          formatoId = formato.formatoId;
        }
        await Api.lecturas.empezar(usuarioActual.usuarioId, versionId, formatoId);
        $('dialogo-empezar').close();
        aviso(`Empezaste ${titulo}. ¡Buena lectura!`);
        filtroEstado = 'leyendo';
        await cargarLecturas();
      } catch (err) {
        $('empezar-error').textContent = err.message || Api.mensajes.general;
      }
    });
  });

  // Estadísticas

  const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const MESES_LARGOS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  let porMes = [];   // filas de la vista vw_paginas_por_mes
  let anioElegido = null;

  const numero = (n) => n.toLocaleString('es-CR');

  async function cargarEstadisticas() {
    if (!usuarioActual) return;
    $('estad-resumen').textContent = 'Cargando…';
    await protegido(async () => {
      const [lecturasUsuario, meses, libros] = await Promise.all([
        Api.lecturas.listar(usuarioActual.usuarioId),
        Api.estadisticas.paginasPorMes(usuarioActual.usuarioId),
        Api.libros.listar(),
      ]);
      porMes = meses;
      const anios = [...new Set(meses.map((m) => m.anio))].sort((a, b) => a - b);
      if (!anios.includes(anioElegido)) anioElegido = anios.length ? anios[anios.length - 1] : new Date().getFullYear();

      dibujarNumeros(lecturasUsuario, meses);
      dibujarAnios(anios);
      dibujarMeses();

      dibujarBarras($('estad-formatos'), contar(lecturasUsuario.map((l) => l.formato)));
      // Géneros de cada libro leído (los suyos + los de su saga)
      const generosDe = new Map(libros.map((l) => [l.titulo, l.generos || []]));
      dibujarBarras($('estad-generos'), contar(lecturasUsuario.flatMap((l) => generosDe.get(l.titulo) || [])));
      $('estad-resumen').textContent = '';
    });
    if ($('estad-resumen').textContent === 'Cargando…') $('estad-resumen').textContent = '';
  }

  function contar(lista) {
    const conteo = new Map();
    lista.forEach((x) => conteo.set(x, (conteo.get(x) || 0) + 1));
    return [...conteo.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'));
  }

  function dibujarNumeros(lecturasUsuario, meses) {
    const terminadas = lecturasUsuario.filter((l) => l.estado === 'terminado');
    const leyendo = lecturasUsuario.filter((l) => l.estado === 'leyendo').length;
    const paginas = meses.reduce((t, m) => t + m.paginasLeidas, 0);
    const minutos = meses.reduce((t, m) => t + m.minutosTotales, 0);
    const sesiones = meses.reduce((t, m) => t + m.numSesiones, 0);
    const calificadas = terminadas.filter((l) => l.calificacion);
    const promedio = calificadas.length
      ? calificadas.reduce((t, l) => t + l.calificacion, 0) / calificadas.length
      : null;

    const tarjeta = (valor, etiqueta, detalle) => el('div', { class: 'estad-numero' },
      el('span', { class: 'estad-valor' }, valor),
      el('span', { class: 'estad-etiqueta' }, etiqueta),
      el('span', { class: 'estad-detalle' }, detalle));

    $('estad-numeros').replaceChildren(
      tarjeta(String(terminadas.length), terminadas.length === 1 ? 'Libro terminado' : 'Libros terminados',
        leyendo === 1 ? '1 leyendo ahora' : `${leyendo} leyendo ahora`),
      tarjeta(numero(paginas), 'Páginas leídas', sesiones === 1 ? 'en 1 sesión' : `en ${sesiones} sesiones`),
      tarjeta(duracion(minutos), 'Tiempo de lectura',
        sesiones ? `${duracion(Math.round(minutos / sesiones))} por sesión` : 'sin sesiones todavía'),
      tarjeta(promedio == null ? '—' : `${promedio.toLocaleString('es-CR', { maximumFractionDigits: 1 })} ★`,
        'Calificación promedio',
        calificadas.length === 1 ? 'de 1 libro calificado' : `de ${calificadas.length} libros calificados`));
  }

  function dibujarAnios(anios) {
    const lista = anios.length ? anios : [anioElegido];
    $('estad-anios').replaceChildren(...lista.map((anio) => el('button', {
      type: 'button',
      class: 'segmento' + (anio === anioElegido ? ' activo' : ''),
      'aria-pressed': String(anio === anioElegido),
      onclick: () => { anioElegido = anio; dibujarAnios(anios); dibujarMeses(); },
    }, el('span', { class: 'segmento-texto' }, String(anio)))));
  }

  // Redondeo la escala hacia arriba: 223 → 250
  function maximoBonito(n) {
    if (n <= 0) return 10;
    const potencia = 10 ** Math.floor(Math.log10(n));
    const pasos = [1, 2, 2.5, 5, 10];
    return pasos.map((p) => p * potencia).find((v) => v >= n);
  }

  function dibujarMeses() {
    const delAnio = new Map(porMes.filter((m) => m.anio === anioElegido).map((m) => [m.mes, m]));
    const valores = MESES_CORTOS.map((_, i) => (delAnio.get(i + 1) || { anio: anioElegido, mes: i + 1, paginasLeidas: 0, numSesiones: 0, librosDistintos: 0, minutosTotales: 0 }));
    const mayor = Math.max(0, ...valores.map((m) => m.paginasLeidas));
    const tope = maximoBonito(mayor);

    const eje = el('div', { class: 'gm-eje', 'aria-hidden': 'true' },
      el('span', {}, numero(tope)), el('span', {}, numero(tope / 2)), el('span', {}, '0'));
    const lineas = el('div', { class: 'gm-lineas', 'aria-hidden': 'true' }, el('span'), el('span'), el('span', { class: 'gm-base' }));
    const columnas = el('div', { class: 'gm-columnas' }, valores.map((m) => {
      const alto = (m.paginasLeidas / tope) * 100;
      const texto = m.paginasLeidas
        ? `${MESES_LARGOS[m.mes - 1]} ${m.anio}: ${numero(m.paginasLeidas)} páginas`
        : `${MESES_LARGOS[m.mes - 1]} ${m.anio}: sin lecturas`;
      const pista = el('div', { class: 'gm-pista' }, el('div', { class: 'gm-barra', style: `height: ${alto}%` }));
      // Solo el mes con más páginas lleva su número; los demás se ven al pasar el mouse
      if (m.paginasLeidas && m.paginasLeidas === mayor) {
        pista.append(el('span', { class: 'gm-valor', style: `bottom: ${alto}%` }, numero(m.paginasLeidas)));
      }
      const col = el('div', { class: 'gm-col', tabindex: '0', 'aria-label': texto },
        pista, el('span', { class: 'gm-mes' }, MESES_CORTOS[m.mes - 1]));
      const detalle = m.paginasLeidas
        ? [`${numero(m.paginasLeidas)} páginas`,
          `${m.numSesiones === 1 ? '1 sesión' : `${m.numSesiones} sesiones`} · ${duracion(m.minutosTotales)}`,
          m.librosDistintos === 1 ? '1 libro' : `${m.librosDistintos} libros`]
        : ['Sin lecturas'];
      const mostrar = () => mostrarTooltip(col, `${MESES_LARGOS[m.mes - 1]} ${m.anio}`, detalle);
      col.addEventListener('mouseenter', mostrar);
      col.addEventListener('focus', mostrar);
      col.addEventListener('mouseleave', ocultarTooltip);
      col.addEventListener('blur', ocultarTooltip);
      return col;
    }));
    $('estad-meses').replaceChildren(eje, el('div', { class: 'gm-area' }, lineas, columnas));

    const conDatos = valores.filter((m) => m.paginasLeidas);
    $('estad-tabla-meses').replaceChildren(conDatos.length
      ? el('table', {},
        el('thead', {}, el('tr', {}, ['Mes', 'Páginas', 'Sesiones', 'Libros', 'Tiempo'].map((t) => el('th', {}, t)))),
        el('tbody', {}, conDatos.map((m) => el('tr', {},
          el('td', {}, MESES_LARGOS[m.mes - 1]),
          el('td', {}, numero(m.paginasLeidas)),
          el('td', {}, String(m.numSesiones)),
          el('td', {}, String(m.librosDistintos)),
          el('td', {}, duracion(m.minutosTotales))))))
      : el('p', { class: 'muted' }, `No hay sesiones en ${anioElegido}.`));
  }

  function dibujarBarras(contenedor, conteos) {
    if (!conteos.length) {
      contenedor.replaceChildren(el('p', { class: 'muted' }, 'Todavía no hay lecturas.'));
      return;
    }
    const mayor = conteos[0][1];
    contenedor.replaceChildren(...conteos.slice(0, 6).map(([nombre, n]) => el('div', { class: 'gb-fila' },
      el('span', { class: 'gb-nombre' }, nombre),
      el('div', { class: 'gb-pista' }, el('div', { class: 'gb-barra', style: `width: ${(n / mayor) * 100}%` })),
      el('span', { class: 'gb-valor' }, n === 1 ? '1 lectura' : `${n} lecturas`))));
  }

  function mostrarTooltip(elemento, titulo, lineas) {
    const tip = $('estad-tooltip');
    tip.replaceChildren(el('strong', {}, titulo), ...lineas.map((l) => el('span', {}, l)));
    tip.classList.remove('hidden');
    const caja = elemento.getBoundingClientRect();
    const ancho = tip.offsetWidth;
    const izquierda = Math.min(Math.max(8, caja.left + caja.width / 2 - ancho / 2), window.innerWidth - ancho - 8);
    tip.style.left = `${izquierda}px`;
    tip.style.top = `${Math.max(8, caja.top - tip.offsetHeight - 8)}px`;
  }
  function ocultarTooltip() { $('estad-tooltip').classList.add('hidden'); }
  window.addEventListener('scroll', ocultarTooltip, { passive: true });

  // Autores
  // Un usuario autor es un usuario con fila en la tabla autor (autor.alias = nombre_usuario).

  let autorActual = null;
  const nombreDeAutor = (a) => [a.nombre, a.apellidos].filter(Boolean).join(' ');

  async function cargarInicio() {
    if (!usuarioActual) return;
    await protegido(async () => {
      autorActual = await Api.autores.miAutor(usuarioActual);
      $('etiqueta-autor').classList.toggle('hidden', !autorActual);
      if (autorActual) dibujarEspacioAutor(await Api.autores.librosDeAutor(autorActual.autorId));
      else dibujarInvitacionAutor();
    });
  }

  function dibujarInvitacionAutor() {
    $('inicio-autor').replaceChildren(el('div', { class: 'estad-tarjeta autor-tarjeta' },
      el('span', { class: 'autor-icono', 'aria-hidden': 'true' }, '✒'),
      el('h3', {}, 'Conviértete en autor'),
      el('p', { class: 'autor-texto' },
        '¿Escribes? Regístrate como autor y publica tus propios libros en MiBDL. '
        + 'Los demás lectores podrán encontrarlos en el catálogo, agregarlos a su lista y leerlos.'),
      el('ul', { class: 'autor-ventajas' },
        el('li', {}, 'Publica novelas, cómics, mangas o ensayos'),
        el('li', {}, 'Agrega su edición, sus géneros y su saga'),
        el('li', {}, 'Tus libros salen en el catálogo con tu nombre')),
      el('button', { type: 'button', onclick: abrirDialogoAutor }, 'Quiero ser autor')));
  }

  function tarjetaPublicado(libro) {
    const edicion = libro.edicion;
    return el('article', { class: 'libro-tarjeta' },
      el('div', { class: 'tarjeta-arriba' },
        el('span', { class: 'etiqueta' }, libro.tipo),
        el('span', { class: 'tarjeta-anio' }, (libro.fechaPublicacion || '').slice(0, 4))),
      el('h3', { class: 'tarjeta-titulo' }, libro.titulo),
      libro.saga ? el('p', { class: 'tarjeta-saga' }, libro.volumen ? `${libro.saga} · Vol. ${libro.volumen}` : libro.saga) : [],
      edicion ? el('p', { class: 'lectura-edicion' },
        `${edicion.editorial || 'Edición propia'} · ${edicion.totalPaginas} págs`
        + (libro.totalCapitulos ? ` · ${libro.totalCapitulos} capítulos` : '')) : [],
      libro.generos.length ? el('div', { class: 'tarjeta-generos' }, libro.generos.map((g) => el('span', { class: 'etiqueta' }, g))) : [],
      libro.lectores ? el('p', { class: 'lectura-datos' },
        libro.lectores === 1 ? '1 persona lo está leyendo' : `${libro.lectores} personas lo están leyendo`) : [],
      el('div', { class: 'tarjeta-acciones-autor' },
        el('span', { class: 'en-lista' }, '✓ En el catálogo'),
        el('button', { type: 'button', class: 'secundario', onclick: () => abrirDialogoEdicion(libro) }, 'Agregar edición'),
        el('button', { type: 'button', class: 'secundario btn-dejar', onclick: () => abrirDialogoQuitarLibro(libro) }, 'Quitar')));
  }

  // Ventanita: agregar una edición a un libro publicado

  let libroEdicion = null;

  function abrirDialogoEdicion(libro) {
    libroEdicion = libro;
    $('edicion-libro').textContent = libro.titulo;
    $('edicion-editorial').value = '';
    $('edicion-paginas').value = '';
    $('edicion-fecha').value = hoyTexto();
    $('edicion-error').textContent = '';
    $('dialogo-edicion').showModal();
    $('edicion-editorial').focus();
  }

  $('form-edicion').addEventListener('submit', (e) => {
    e.preventDefault();
    const error = $('edicion-error');
    const libro = libroEdicion;
    const paginas = $('edicion-paginas').value.trim();
    const edicion = {
      editorial: $('edicion-editorial').value.trim() || null,
      fechaEdicion: $('edicion-fecha').value || null,
      totalPaginas: paginas ? Number(paginas) : null,
    };
    error.textContent = '';
    // Mismo CHECK de la tabla version: total_paginas > 0
    if (edicion.totalPaginas == null) { error.textContent = Api.mensajes.faltanPaginasEdicion; return; }
    if (!(edicion.totalPaginas > 0)) { error.textContent = Api.mensajes.paginasLibroInvalidas; return; }
    conBotonOcupado(e.target, 'Guardando…', async () => {
      try {
        await Api.autores.agregarEdicion(libro.libroId, edicion);
        $('dialogo-edicion').close();
        aviso(`Agregaste una edición de ${libro.titulo}.`);
        await cargarInicio();
      } catch (err) {
        error.textContent = err.message || Api.mensajes.general;
      }
    });
  });

  // Ventanita: cambiar alias de autor

  function abrirDialogoAlias() {
    $('alias-nuevo').value = nombreDeAutor(autorActual);
    $('alias-error').textContent = '';
    $('dialogo-alias').showModal();
    $('alias-nuevo').select();
  }

  $('form-alias').addEventListener('submit', (e) => {
    e.preventDefault();
    const alias = $('alias-nuevo').value.trim();
    if (!alias) { $('alias-error').textContent = Api.mensajes.faltaAlias; return; }
    conBotonOcupado(e.target, 'Guardando…', async () => {
      try {
        await Api.autores.cambiarAlias(autorActual, alias);
        $('dialogo-alias').close();
        aviso(`Ahora publicas como ${alias}.`);
        await cargarInicio();
      } catch (err) {
        $('alias-error').textContent = err.message || Api.mensajes.general;
      }
    });
  });

  // Ventanita: quitar un libro publicado

  let libroAQuitar = null;

  function abrirDialogoQuitarLibro(libro) {
    libroAQuitar = libro;
    $('quitar-libro-nombre').textContent = libro.titulo;
    const n = libro.lectores || 0;
    $('quitar-libro-ayuda').textContent = n === 0
      ? 'Nadie lo está leyendo, así que se borrará por completo: el libro, su edición y sus géneros. Esto no se puede deshacer.'
      : `${n === 1 ? '1 persona lo está leyendo' : `${n} personas lo están leyendo`}: se quitará del catálogo y de las listas por leer, `
        + `pero ${n === 1 ? 'podrá terminarlo' : 'podrán terminarlo'}. Esto no se puede deshacer.`;
    $('quitar-libro-error').textContent = '';
    $('dialogo-quitar-libro').showModal();
  }

  $('form-quitar-libro').addEventListener('submit', (e) => {
    e.preventDefault();
    const libro = libroAQuitar;
    conBotonOcupado(e.target, 'Quitando…', async () => {
      try {
        const { retirado } = await Api.autores.quitarLibro(autorActual, libro.libroId);
        $('dialogo-quitar-libro').close();
        aviso(retirado
          ? `Quitaste ${libro.titulo} del catálogo. Quienes lo leen pueden terminarlo.`
          : `Borraste ${libro.titulo}.`);
        await cargarInicio();
      } catch (err) {
        $('quitar-libro-error').textContent = err.message || Api.mensajes.general;
      }
    });
  });

  function dibujarEspacioAutor(libros) {
    $('inicio-autor').replaceChildren(
      el('div', { class: 'estad-tarjeta autor-tarjeta' },
        el('div', { class: 'autor-cabecera' },
          el('div', {},
            el('h3', {}, 'Tu espacio de autor'),
            el('p', { class: 'autor-texto' }, 'Publicas como ', el('strong', {}, nombreDeAutor(autorActual)))),
          el('div', { class: 'autor-botones' },
            el('button', { type: 'button', class: 'secundario', onclick: abrirDialogoAlias }, 'Cambiar alias'),
            el('button', { type: 'button', onclick: abrirDialogoPublicar }, 'Subir un libro')))),
      el('h3', { class: 'autor-subtitulo' }, libros.length ? `Mis libros publicados (${libros.length})` : 'Mis libros publicados'),
      libros.length
        ? el('div', { class: 'catalogo-grid' }, libros.map(tarjetaPublicado))
        : el('p', { class: 'lista-vacia' }, 'Todavía no has publicado libros. Toca "Subir un libro" para publicar el primero.'));
  }

  // Ventanita: volverse autor

  function abrirDialogoAutor() {
    $('autor-nombre').value = usuarioActual.nombre || '';
    $('autor-apellidos').value = usuarioActual.apellidos || '';
    $('autor-confirmo').checked = false;
    $('autor-error').textContent = '';
    $('dialogo-autor').showModal();
  }

  $('form-autor').addEventListener('submit', (e) => {
    e.preventDefault();
    const error = $('autor-error');
    const nombre = $('autor-nombre').value.trim();
    const apellidos = $('autor-apellidos').value.trim();
    error.textContent = '';
    if (!nombre) { error.textContent = Api.mensajes.faltanDatosAutor; return; }
    if (!$('autor-confirmo').checked) { error.textContent = Api.mensajes.faltaConfirmarAutor; return; }
    conBotonOcupado(e.target, 'Registrando…', async () => {
      try {
        await Api.autores.volverseAutor(usuarioActual, { nombre, apellidos });
        $('dialogo-autor').close();
        aviso('¡Ya eres autor! Ahora puedes publicar libros.');
        await cargarInicio();
      } catch (err) {
        error.textContent = err.message || Api.mensajes.general;
      }
    });
  });

  // Ventanita: subir un libro

  let generosElegidos = new Set();

  function abrirDialogoPublicar() {
    protegido(async () => {
      const { tipos, generos, sagas } = await Api.autores.opcionesLibro();
      $('publicar-tipo').replaceChildren(...tipos.map((t) => el('option', { value: t.tipoId }, t.nombre)));
      $('publicar-saga').replaceChildren(el('option', { value: '' }, 'Sin saga'),
        ...sagas.map((sg) => el('option', { value: sg.sagaId }, sg.nombre)),
        el('option', { value: 'nueva' }, '+ Nueva saga'));
      $('publicar-saga-nueva').classList.add('hidden');
      $('publicar-saga-nombre').value = '';
      $('publicar-saga-descripcion').value = '';

      generosElegidos = new Set();
      $('publicar-generos').replaceChildren(...generos.map((g) => el('button', {
        type: 'button', class: 'filtro', 'aria-pressed': 'false',
        onclick: (ev) => {
          const boton = ev.currentTarget;
          if (generosElegidos.has(g.generoId)) generosElegidos.delete(g.generoId);
          else generosElegidos.add(g.generoId);
          const activo = generosElegidos.has(g.generoId);
          boton.classList.toggle('activo', activo);
          boton.setAttribute('aria-pressed', String(activo));
        },
      }, g.nombre)));

      ['publicar-titulo-libro', 'publicar-capitulos', 'publicar-volumen', 'publicar-editorial', 'publicar-paginas']
        .forEach((id) => { $(id).value = ''; });
      $('publicar-fecha').value = hoyTexto();
      $('publicar-fecha-edicion').value = hoyTexto();
      $('publicar-volumen').disabled = true;
      $('publicar-autor').textContent = `Se publica a nombre de ${nombreDeAutor(autorActual)}.`;
      $('publicar-error').textContent = '';
      $('dialogo-publicar').showModal();
      $('publicar-titulo-libro').focus();
    });
  }

  // El volumen solo aplica si el libro es de una saga (CHECK de la tabla libro)
  $('publicar-saga').addEventListener('change', () => {
    const valor = $('publicar-saga').value;
    $('publicar-volumen').disabled = !valor;
    if (!valor) $('publicar-volumen').value = '';
    $('publicar-saga-nueva').classList.toggle('hidden', valor !== 'nueva');
    if (valor === 'nueva') $('publicar-saga-nombre').focus();
  });

  $('form-publicar').addEventListener('submit', (e) => {
    e.preventDefault();
    const error = $('publicar-error');
    const texto = (id) => $(id).value.trim();
    const numeroOpcional = (id) => (texto(id) ? Number(texto(id)) : null);
    const sagaNueva = $('publicar-saga').value === 'nueva';
    error.textContent = '';

    const libro = {
      titulo: texto('publicar-titulo-libro'),
      tipoId: Number($('publicar-tipo').value),
      fechaPublicacion: texto('publicar-fecha') || null,
      totalCapitulos: numeroOpcional('publicar-capitulos'),
      sagaId: sagaNueva ? null : numeroOpcional('publicar-saga'),
      volumen: numeroOpcional('publicar-volumen'),
      generoIds: [...generosElegidos],
      edicion: {
        editorial: texto('publicar-editorial') || null,
        fechaEdicion: texto('publicar-fecha-edicion') || null,
        totalPaginas: numeroOpcional('publicar-paginas'),
      },
    };
    // Reviso las reglas de las tablas libro y version antes de enviar
    if (!libro.titulo || !libro.tipoId || libro.edicion.totalPaginas == null) { error.textContent = Api.mensajes.faltanDatosLibro; return; }
    if (libro.totalCapitulos != null && !(libro.totalCapitulos > 0)) { error.textContent = Api.mensajes.capitulosInvalidos; return; }
    if (!(libro.edicion.totalPaginas > 0)) { error.textContent = Api.mensajes.paginasLibroInvalidas; return; }
    if (libro.volumen != null && !(libro.volumen > 0)) { error.textContent = Api.mensajes.volumenInvalido; return; }
    if (sagaNueva && !texto('publicar-saga-nombre')) { error.textContent = Api.mensajes.faltaNombreSaga; return; }

    conBotonOcupado(e.target, 'Publicando…', async () => {
      try {
        if (sagaNueva) {
          // La saga lleva los mismos géneros que elegí para el libro
          const saga = await Api.sagas.crear({
            nombre: texto('publicar-saga-nombre'),
            descripcion: texto('publicar-saga-descripcion') || null,
            generoIds: libro.generoIds,
          });
          // La dejo elegida en la lista por si falla la publicación y vuelve a intentar
          const select = $('publicar-saga');
          select.insertBefore(el('option', { value: saga.sagaId }, saga.nombre), select.lastElementChild);
          select.value = String(saga.sagaId);
          $('publicar-saga-nueva').classList.add('hidden');
          libro.sagaId = saga.sagaId;
        }
        const nuevo = await Api.autores.publicarLibro(autorActual, libro);
        $('dialogo-publicar').close();
        aviso(`Publicaste ${nuevo.titulo}. Ya está en el catálogo.`);
        await cargarInicio();
      } catch (err) {
        error.textContent = err.message || Api.mensajes.general;
      }
    });
  });

  // Título que se pega a la barra de arriba al bajar
  function revisarTituloPegado() {
    const barra = document.querySelector('.topbar');
    const titulo = document.querySelector('.pantalla:not(.hidden) > h2');
    if (!titulo || $('app').classList.contains('hidden')) return;
    const pegado = titulo.getBoundingClientRect().bottom <= barra.getBoundingClientRect().bottom;
    $('titulo-barra').textContent = titulo.textContent;
    barra.classList.toggle('con-titulo', pegado);
  }
  let revisionPendiente = false;
  window.addEventListener('scroll', () => {
    if (revisionPendiente) return;
    revisionPendiente = true;
    requestAnimationFrame(() => { revisionPendiente = false; revisarTituloPegado(); });
  }, { passive: true });
  window.addEventListener('resize', revisarTituloPegado);

  // Al abrir la página, si hay una sesión guardada entro directo
  const sesionGuardada = leerSesion();
  if (sesionGuardada && sesionGuardada.usuarioId) {
    entrar(sesionGuardada);
    // Pido otra vez los datos del usuario (GET /usuarios/{id}); si ya no existe, cierro la sesión
    Api.auth.obtener(sesionGuardada.usuarioId).then((usuario) => {
      if (!usuarioActual || usuarioActual.usuarioId !== usuario.usuarioId) return;
      usuarioActual = usuario;
      guardarSesion(usuario);
      $('usuario-actual').textContent = usuario.nombre || usuario.nombreUsuario;
      $('inicio-nombre').textContent = usuario.nombre || usuario.nombreUsuario;
    }).catch((err) => {
      if (err.estado !== 404) return;
      salir();
      $('login-error').textContent = Api.mensajes.sesionExpirada;
    });
  }
})();
