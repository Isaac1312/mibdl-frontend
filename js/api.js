// Todas las peticiones al backend pasan por aquí.
const Api = (() => {

  const BASE_URL = 'http://localhost:8080/api/v1';

  const MENSAJES = {
    // Generales
    sinConexion: 'Algo salió mal. Revisa tu conexión e intenta de nuevo.',
    general: 'Algo salió mal. Intenta de nuevo.',
    datosInvalidos: 'Revisa los datos e intenta de nuevo.',
    noEncontrado: 'No encontramos lo que buscabas.',

    // Cuenta
    credenciales: 'Usuario o contraseña incorrectos.',
    faltanCredenciales: 'Escribe tu usuario y tu contraseña.',
    usuarioYaExiste: 'Ese nombre de usuario o correo ya está en uso.',
    nombreUsuarioOcupado: 'Ese nombre de usuario ya está en uso.',
    faltanCamposRegistro: 'Completa todos los campos para crear tu cuenta.',
    correoInvalido: 'Escribe un correo válido.',
    sesionExpirada: 'Tu sesión expiró. Vuelve a iniciar sesión.',

    // Lista por leer
    libroYaEnLista: 'Ese libro ya está en tu lista.',
    libroNoEncontrado: 'No encontramos ese libro.',
    prioridadInvalida: 'La prioridad debe estar entre 1 y 5.',
    libroNoEstabaEnLista: 'Ese libro ya no estaba en tu lista.',

    // Lecturas
    paginasInvalidas: 'La página final no puede ser menor que la inicial.',
    calificacionInvalida: 'La calificación debe estar entre 1 y 5.',
    lecturaNoIniciada: 'Primero tienes que empezar a leer este libro.',
    lecturaPausada: 'Retoma la lectura para registrar una sesión.',
    lecturaYaTerminada: 'Este libro ya está terminado.',
    lecturaYaIniciada: 'Ya estás leyendo ese libro.',
    lecturaNoEncontrada: 'No encontramos esa lectura.',
    faltanDatosSesion: 'Completa la fecha, las páginas y los minutos.',
    faltanDatosLectura: 'Elige el libro, la edición y el formato.',
    paginaFueraDeRango: 'Esa página no existe en esta edición.',
    minutosInvalidos: 'Los minutos deben ser mayores que 0.',
    faltaCalificacion: 'Elige una calificación de 1 a 5 estrellas.',
    faltaNombreFormato: 'Escribe el nombre del formato.',
    formatoRepetido: 'Ese formato ya existe.',

    // Autores
    yaEresAutor: 'Ya eres autor.',
    faltanDatosAutor: 'Escribe tu nombre de autor.',
    faltaConfirmarAutor: 'Confirma que eres el autor de lo que publiques.',
    noEresAutor: 'Primero conviértete en autor.',
    faltanDatosLibro: 'Completa el título, el tipo y los datos de la edición.',
    capitulosInvalidos: 'Los capítulos deben ser más que 0.',
    paginasLibroInvalidas: 'Las páginas deben ser más que 0.',
    volumenInvalido: 'El volumen debe ser mayor que 0.',
    volumenSinSaga: 'Para poner un volumen, elige una saga.',
    volumenRepetido: 'Esa saga ya tiene un libro con ese volumen.',
    libroYaPublicado: 'Ya publicaste un libro con ese título.',
    faltaAlias: 'Escribe tu alias de autor.',
    libroNoEsTuyo: 'Solo puedes quitar los libros que publicaste.',
    faltaNombreSaga: 'Escribe el nombre de la saga.',
    faltanPaginasEdicion: 'Escribe cuántas páginas tiene la edición.',
  };

  // Mensaje según el código HTTP cuando la llamada no trae uno propio
  const MENSAJE_POR_CODIGO = {
    400: MENSAJES.datosInvalidos,
    404: MENSAJES.noEncontrado,
  };

  // Guardo el código HTTP y el texto técnico del backend; al usuario solo le muestro el mensaje
  class ErrorApi extends Error {
    constructor(mensaje, estado, detalle) {
      super(mensaje);
      this.estado = estado;
      this.detalle = detalle;
    }
  }

  const oyentes = [];
  const alHacerPeticion = (fn) => oyentes.push(fn);

  // Hago la petición y devuelvo el JSON. mensajes: textos propios por código, ej. { 409: '...' }
  async function pedir(metodo, ruta, cuerpo, mensajes = {}) {
    const url = BASE_URL + ruta;
    const opciones = { method: metodo, headers: {} };
    if (cuerpo !== undefined) {
      opciones.headers['Content-Type'] = 'application/json';
      opciones.body = JSON.stringify(cuerpo);
    }

    const registro = { metodo, url, cuerpo };
    let respuesta;
    try {
      respuesta = await fetch(url, opciones);
    } catch (e) {
      registro.error = e.message;
      oyentes.forEach((fn) => fn(registro));
      throw new ErrorApi(MENSAJES.sinConexion, 0, e.message);
    }

    // El 204 del DELETE no trae cuerpo
    const texto = await respuesta.text();
    let datos = null;
    if (texto) {
      try { datos = JSON.parse(texto); } catch { datos = texto; }
    }

    registro.estado = respuesta.status;
    registro.respuesta = datos;
    oyentes.forEach((fn) => fn(registro));

    if (!respuesta.ok) {
      // Uso el mensaje propio de la llamada; si no hay, el del código; si no, el general
      const mensaje = mensajes[respuesta.status]
        || MENSAJE_POR_CODIGO[respuesta.status]
        || MENSAJES.general;
      throw new ErrorApi(mensaje, respuesta.status, datos && datos.message);
    }
    return datos;
  }

  // Modo ejemplo: true = uso datos de ejemplo guardados en el navegador (sirve para probar sin backend);
  // false = llamo al backend real.
  const MODO_EJEMPLO = {
    auth: false,
    libros: false,
    sagas: false,
    lecturas: false,
    autores: false,
  };

  // El backend devuelve "id" y los tipos en minúscula; aquí los paso a los nombres que usan las pantallas
  const NOMBRE_TIPO = { novela: 'Novela', comic: 'Cómic', manga: 'Manga', ensayo: 'Ensayo' };
  const nombreTipo = (t) => NOMBRE_TIPO[t] || (t ? t[0].toUpperCase() + t.slice(1) : t);
  const ordenTipo = (nombre) => { const i = Object.values(NOMBRE_TIPO).indexOf(nombre); return i < 0 ? 99 : i; };
  const aUsuario = ({ id, ...u }) => ({ usuarioId: id, ...u });
  const aLibro = ({ id, tipo, ...l }) => ({ ...l, libroId: id, tipo: nombreTipo(tipo) });
  const aAutor = ({ id, ...a }) => ({ autorId: id, ...a });

  // Los 6 usuarios de datos.sql, con los mismos ids
  const USUARIOS_EJEMPLO = [
    { usuarioId: 1, nombreUsuario: 'lunadepapel', nombre: 'Valeria', apellidos: 'Quesada Montero', correo: 'valeria.quesada@mibdl.app', contrasena: 'Macondo#1967', fechaRegistro: '2026-01-10' },
    { usuarioId: 2, nombreUsuario: 'el_cronopio', nombre: 'Andrés', apellidos: 'Villalobos Rojas', correo: 'andres.villalobos@mibdl.app', contrasena: 'Rayuela_62!', fechaRegistro: '2026-02-03' },
    { usuarioId: 3, nombreUsuario: 'tinta_y_cafe', nombre: 'Daniela', apellidos: 'Brenes Solís', correo: 'daniela.brenes@mibdl.app', contrasena: 'Guts&Casca1990', fechaRegistro: '2026-03-15' },
    { usuarioId: 4, nombreUsuario: 'isaac_arce', nombre: 'Isaac', apellidos: 'Arce', correo: 'isaac.arce@mibdl.app', contrasena: 'Rorschach_1987', fechaRegistro: '2025-02-10' },
    { usuarioId: 5, nombreUsuario: 'maria_celeste', nombre: 'María Celeste', apellidos: 'Sánchez Marín', correo: 'mariaceleste.sanchez@mibdl.app', contrasena: 'Remedios&LaBella', fechaRegistro: '2024-02-01' },
    { usuarioId: 6, nombreUsuario: 'josue_gonzalez', nombre: 'Josué David', apellidos: 'González Alvarado', correo: 'josue.gonzalez@mibdl.app', contrasena: 'Dobby_es_libre2', fechaRegistro: '2024-04-10' },
  ];

  // Los usuarios que se registran en modo ejemplo los guardo en localStorage
  const CLAVE_REGISTRADOS = 'mibdl.usuariosRegistrados';
  function leerRegistrados() {
    try { return JSON.parse(localStorage.getItem(CLAVE_REGISTRADOS)) || []; } catch { return []; }
  }
  function guardarRegistrados(lista) {
    try { localStorage.setItem(CLAVE_REGISTRADOS, JSON.stringify(lista)); } catch { /* sin almacenamiento: solo dura esta visita */ }
  }
  const todosLosUsuarios = () => [...USUARIOS_EJEMPLO, ...leerRegistrados()];

  // Nunca devuelvo la contraseña
  const sinContrasena = ({ contrasena, ...resto }) => resto;
  const esperar = (ms) => new Promise((listo) => setTimeout(listo, ms));

  // Cuenta

  async function login(nombreUsuario, contrasena) {
    if (MODO_EJEMPLO.auth) {
      await esperar(300);
      const usuario = todosLosUsuarios().find((u) =>
        u.nombreUsuario.toLowerCase() === nombreUsuario.toLowerCase() && u.contrasena === contrasena);
      if (!usuario) throw new ErrorApi(MENSAJES.credenciales, 401);
      return sinContrasena(usuario);
    }
    return aUsuario(await pedir('POST', '/usuarios/login', { nombreUsuario, contrasena }, {
      401: MENSAJES.credenciales,
      400: MENSAJES.faltanCredenciales,
    }));
  }

  async function registrar(datos) {
    if (MODO_EJEMPLO.auth) {
      await esperar(300);
      const usuarios = todosLosUsuarios();
      const repetido = usuarios.some((u) =>
        u.nombreUsuario.toLowerCase() === datos.nombreUsuario.toLowerCase()
        || u.correo.toLowerCase() === datos.correo.toLowerCase());
      if (repetido) throw new ErrorApi(MENSAJES.usuarioYaExiste, 409);
      const nuevo = {
        usuarioId: Math.max(...usuarios.map((u) => u.usuarioId)) + 1,
        ...datos,
        fechaRegistro: new Date().toISOString().slice(0, 10),
      };
      guardarRegistrados([...leerRegistrados(), nuevo]);
      return sinContrasena(nuevo);
    }
    return aUsuario(await pedir('POST', '/usuarios', datos, {
      409: MENSAJES.usuarioYaExiste,
      400: MENSAJES.faltanCamposRegistro,
    }));
  }

  // Libros y sagas: GET /libros y GET /sagas.
  // Los géneros de cada libro ya vienen unidos (libro_genero ∪ saga_genero).
  // Los 5 libros de datos.sql, con los mismos ids que en la base de datos
  const LIBROS_EJEMPLO = [
    { libroId: 1, titulo: 'Harry Potter y la piedra filosofal', fechaPublicacion: '1997-06-26', tipo: 'Novela',
      autores: ['J. K. Rowling'], generos: ['Fantasía'], sagaId: 1, saga: 'Harry Potter', volumen: 1 },
    { libroId: 2, titulo: 'Harry Potter y la cámara secreta', fechaPublicacion: '1998-07-02', tipo: 'Novela',
      autores: ['J. K. Rowling'], generos: ['Fantasía'], sagaId: 1, saga: 'Harry Potter', volumen: 2 },
    { libroId: 3, titulo: 'Cien años de soledad', fechaPublicacion: '1967-05-30', tipo: 'Novela',
      autores: ['Gabriel García Márquez'], generos: ['Realismo mágico', 'Ficción'], sagaId: null, saga: null, volumen: null },
    { libroId: 4, titulo: 'Watchmen', fechaPublicacion: '1987-09-01', tipo: 'Cómic',
      autores: ['Alan Moore', 'Dave Gibbons'], generos: ['Superhéroes', 'Ficción'], sagaId: null, saga: null, volumen: null },
    { libroId: 5, titulo: 'Berserk Vol. 1', fechaPublicacion: '1990-11-26', tipo: 'Manga',
      autores: ['Kentaro Miura'], generos: ['Fantasía', 'Acción'], sagaId: 2, saga: 'Berserk', volumen: 1 },
  ];

  const SAGAS_EJEMPLO = [
    { sagaId: 1, nombre: 'Harry Potter', descripcion: 'Siete novelas sobre un niño que descubre que es mago y estudia en Hogwarts', generos: ['Fantasía'] },
    { sagaId: 2, nombre: 'Berserk', descripcion: 'Manga de fantasía oscura que sigue a Guts, un mercenario marcado por su destino', generos: ['Fantasía', 'Acción'] },
  ];

  async function listarSagas() {
    if (MODO_EJEMPLO.sagas) {
      await esperar(150);
      return SAGAS_EJEMPLO.map((saga) => ({ ...saga, generos: [...saga.generos] }));
    }
    return (await pedir('GET', '/sagas')).map(({ id, ...saga }) => ({ ...saga, sagaId: id }));
  }

  async function listarLibros() {
    if (MODO_EJEMPLO.libros) {
      await esperar(150);
      return todosLosLibros()
        .filter((libro) => !libro.retirado)   // los retirados no salen en el catálogo
        .map((libro) => ({ ...libro, autores: [...libro.autores], generos: [...libro.generos] }));
    }
    return (await pedir('GET', '/libros')).map(aLibro);
  }

  // Mis lecturas: /usuarios/{id}/progresos (vista vw_progreso_lectura) y sus sesiones.

  const VERSIONES_EJEMPLO = [
    { versionId: 1, libroId: 1, editorial: 'Bloomsbury', fechaEdicion: '1997-06-26', totalPaginas: 223 },
    { versionId: 2, libroId: 2, editorial: 'Bloomsbury', fechaEdicion: '1998-07-02', totalPaginas: 251 },
    { versionId: 3, libroId: 3, editorial: 'Sudamericana', fechaEdicion: '1967-05-30', totalPaginas: 471 },
    { versionId: 4, libroId: 3, editorial: 'Debolsillo', fechaEdicion: '2012-01-01', totalPaginas: 496 },
    { versionId: 5, libroId: 4, editorial: 'DC Comics', fechaEdicion: '1987-09-01', totalPaginas: 416 },
    { versionId: 6, libroId: 5, editorial: 'Hakusensha', fechaEdicion: '1990-11-26', totalPaginas: 224 },
  ];
  const FORMATOS_EJEMPLO = { 1: 'Físico', 2: 'Electrónico', 3: 'Audiolibro' };

  // Progreso y sesiones de datos.sql
  const LECTURAS_INICIALES = {
    progresos: [
      { progresoId: 1, usuarioId: 1, versionId: 1, formatoId: 1, fechaInicio: '2026-01-15', fechaFin: '2026-01-28', estado: 'terminado', calificacion: 5 },
      { progresoId: 2, usuarioId: 1, versionId: 3, formatoId: 2, fechaInicio: '2026-02-01', fechaFin: null, estado: 'leyendo', calificacion: null },
      { progresoId: 3, usuarioId: 2, versionId: 1, formatoId: 3, fechaInicio: '2026-03-01', fechaFin: '2026-03-20', estado: 'terminado', calificacion: 4 },
      { progresoId: 4, usuarioId: 2, versionId: 5, formatoId: 1, fechaInicio: '2026-04-05', fechaFin: null, estado: 'leyendo', calificacion: null },
      { progresoId: 5, usuarioId: 3, versionId: 6, formatoId: 2, fechaInicio: '2026-05-02', fechaFin: '2026-05-09', estado: 'terminado', calificacion: 5 },
      { progresoId: 6, usuarioId: 4, versionId: 5, formatoId: 1, fechaInicio: '2025-11-01', fechaFin: '2025-11-20', estado: 'abandonado', calificacion: 2 },
      { progresoId: 7, usuarioId: 5, versionId: 4, formatoId: 1, fechaInicio: '2026-06-10', fechaFin: null, estado: 'pausado', calificacion: null },
      { progresoId: 8, usuarioId: 6, versionId: 2, formatoId: 2, fechaInicio: '2026-08-01', fechaFin: null, estado: 'leyendo', calificacion: null },
    ],
    sesiones: [
      { progresoId: 1, numSesion: 1, fecha: '2026-01-15', paginaInicio: 1, paginaFin: 60, capituloAlcanzado: 5, minutos: 70 },
      { progresoId: 1, numSesion: 2, fecha: '2026-01-20', paginaInicio: 61, paginaFin: 150, capituloAlcanzado: 11, minutos: 95 },
      { progresoId: 1, numSesion: 3, fecha: '2026-01-28', paginaInicio: 151, paginaFin: 223, capituloAlcanzado: 17, minutos: 80 },
      { progresoId: 2, numSesion: 1, fecha: '2026-02-01', paginaInicio: 1, paginaFin: 40, capituloAlcanzado: 2, minutos: 55 },
      { progresoId: 2, numSesion: 2, fecha: '2026-02-08', paginaInicio: 41, paginaFin: 95, capituloAlcanzado: 4, minutos: 65 },
      { progresoId: 3, numSesion: 1, fecha: '2026-03-01', paginaInicio: 1, paginaFin: 110, capituloAlcanzado: 8, minutos: 120 },
      { progresoId: 3, numSesion: 2, fecha: '2026-03-20', paginaInicio: 111, paginaFin: 223, capituloAlcanzado: 17, minutos: 130 },
      { progresoId: 4, numSesion: 1, fecha: '2026-04-05', paginaInicio: 1, paginaFin: 50, capituloAlcanzado: 2, minutos: 60 },
      { progresoId: 5, numSesion: 1, fecha: '2026-05-02', paginaInicio: 1, paginaFin: 110, capituloAlcanzado: 4, minutos: 90 },
      { progresoId: 5, numSesion: 2, fecha: '2026-05-09', paginaInicio: 111, paginaFin: 224, capituloAlcanzado: 8, minutos: 95 },
      { progresoId: 6, numSesion: 1, fecha: '2025-11-01', paginaInicio: 1, paginaFin: 30, capituloAlcanzado: 1, minutos: 40 },
      { progresoId: 6, numSesion: 2, fecha: '2025-11-20', paginaInicio: 31, paginaFin: 45, capituloAlcanzado: 2, minutos: 25 },
      { progresoId: 7, numSesion: 1, fecha: '2026-06-10', paginaInicio: 1, paginaFin: 80, capituloAlcanzado: 4, minutos: 100 },
      { progresoId: 8, numSesion: 1, fecha: '2026-08-01', paginaInicio: 1, paginaFin: 70, capituloAlcanzado: 5, minutos: 85 },
      { progresoId: 8, numSesion: 2, fecha: '2026-08-03', paginaInicio: 71, paginaFin: 130, capituloAlcanzado: 9, minutos: 75 },
    ],
  };

  const CLAVE_LECTURAS = 'mibdl.lecturas';
  let lecturasEnMemoria = null;
  function leerDatosLecturas() {
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE_LECTURAS));
      if (guardado) return guardado;
    } catch { /* sin almacenamiento */ }
    return lecturasEnMemoria || structuredClone(LECTURAS_INICIALES);
  }
  function guardarDatosLecturas(datos) {
    lecturasEnMemoria = datos;
    try { localStorage.setItem(CLAVE_LECTURAS, JSON.stringify(datos)); } catch { /* solo dura esta visita */ }
  }

  const hoy = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  // Calculo el porcentaje igual que vw_progreso_lectura: suma de (paginaFin − paginaInicio + 1)
  function armarLectura(progreso, sesionesDeTodos) {
    const version = todasLasVersiones().find((v) => v.versionId === progreso.versionId);
    const libro = todosLosLibros().find((l) => l.libroId === version.libroId);
    const sesiones = sesionesDeTodos
      .filter((s) => s.progresoId === progreso.progresoId)
      .sort((a, b) => a.numSesion - b.numSesion)
      .map(({ progresoId, ...resto }) => resto);
    const paginasLeidas = sesiones.reduce((total, s) => total + (s.paginaFin - s.paginaInicio + 1), 0);
    const minutosTotales = sesiones.reduce((total, s) => total + (s.minutos || 0), 0);
    return {
      ...progreso,
      libroId: libro.libroId,
      titulo: libro.titulo,
      tipo: libro.tipo,
      saga: libro.saga,
      volumen: libro.volumen,
      editorial: version.editorial,
      fechaEdicion: version.fechaEdicion,
      totalPaginas: version.totalPaginas,
      formato: FORMATOS_EJEMPLO[progreso.formatoId],
      paginasLeidas,
      minutosTotales,
      porcentajeLeido: Math.min(100, Math.round((paginasLeidas / version.totalPaginas) * 100)),
      sesiones,
    };
  }

  function buscarProgreso(datos, progresoId) {
    const progreso = datos.progresos.find((p) => p.progresoId === progresoId);
    if (!progreso) throw new ErrorApi(MENSAJES.lecturaNoEncontrada, 404);
    return progreso;
  }

  async function listarLecturas(usuarioId) {
    if (MODO_EJEMPLO.lecturas) {
      await esperar(200);
      const datos = leerDatosLecturas();
      return datos.progresos
        .filter((p) => p.usuarioId === usuarioId)
        .map((p) => armarLectura(p, datos.sesiones));
    }
    // Pido las sesiones de todas las lecturas al mismo tiempo
    const progresos = await pedir('GET', `/usuarios/${usuarioId}/progresos`);
    return Promise.all(progresos.map(async (p) => {
      const sesiones = await pedir('GET', `/usuarios/${usuarioId}/progresos/${p.id}/sesiones`);
      return {
        progresoId: p.id,
        usuarioId,
        titulo: p.titulo,
        tipo: nombreTipo(p.tipo),
        saga: p.saga,
        volumen: p.volumen,
        editorial: p.editorial,
        fechaEdicion: null,
        totalPaginas: p.totalPaginas,
        formato: p.formato,
        estado: p.estado,
        fechaInicio: p.fechaInicio,
        fechaFin: p.fechaFin,
        calificacion: p.calificacion,
        paginasLeidas: p.paginasLeidas || 0,
        minutosTotales: p.minutosTotales || 0,
        porcentajeLeido: Math.min(100, Math.round(Number(p.porcentajeLeido) || 0)),
        sesiones: sesiones.map(({ progresoId, ...sesion }) => sesion),
      };
    }));
  }

  // En modo ejemplo no necesito el backend; si no, uso GET /formatos
  async function listarFormatosLectura() {
    if (MODO_EJEMPLO.lecturas) {
      return Object.entries(FORMATOS_EJEMPLO).map(([formatoId, nombre]) => ({ formatoId: Number(formatoId), nombre }));
    }
    return (await pedir('GET', '/formatos')).map(({ id, ...f }) => ({ ...f, formatoId: id }));
  }

  async function listarVersiones(libroId) {
    if (MODO_EJEMPLO.lecturas) {
      await esperar(100);
      return todasLasVersiones().filter((v) => v.libroId === libroId).map(({ libroId: _, ...v }) => v);
    }
    return (await pedir('GET', `/libros/${libroId}/versiones`, undefined, { 404: MENSAJES.libroNoEncontrado }))
      .map(({ id, libroId: _, ...v }) => ({ ...v, versionId: id }));
  }

  async function empezarLectura(usuarioId, versionId, formatoId) {
    if (MODO_EJEMPLO.lecturas) {
      await esperar(250);
      const datos = leerDatosLecturas();
      const version = todasLasVersiones().find((v) => v.versionId === versionId);
      if (!version || !FORMATOS_EJEMPLO[formatoId]) throw new ErrorApi(MENSAJES.faltanDatosLectura, 400);
      if (todosLosLibros().find((l) => l.libroId === version.libroId)?.retirado) throw new ErrorApi(MENSAJES.libroNoEncontrado, 404);
      // No permito dos lecturas abiertas (leyendo o pausada) del mismo libro
      const yaAbierta = datos.progresos.some((p) => p.usuarioId === usuarioId
        && ['leyendo', 'pausado'].includes(p.estado)
        && todasLasVersiones().find((v) => v.versionId === p.versionId).libroId === version.libroId);
      if (yaAbierta) throw new ErrorApi(MENSAJES.lecturaYaIniciada, 409);
      const nuevo = {
        progresoId: Math.max(0, ...datos.progresos.map((p) => p.progresoId)) + 1,
        usuarioId, versionId, formatoId,
        fechaInicio: hoy(), fechaFin: null, estado: 'leyendo', calificacion: null,
      };
      datos.progresos.push(nuevo);
      guardarDatosLecturas(datos);
      return armarLectura(nuevo, datos.sesiones);
    }
    return pedir('POST', `/usuarios/${usuarioId}/progresos`, { versionId, formatoId }, {
      400: MENSAJES.faltanDatosLectura,
    });
  }

  async function cambiarEstadoLectura(usuarioId, progresoId, estado, calificacion = null) {
    if (MODO_EJEMPLO.lecturas) {
      await esperar(200);
      const datos = leerDatosLecturas();
      const progreso = buscarProgreso(datos, progresoId);
      if (estado === 'terminado') {
        if (!(calificacion >= 1 && calificacion <= 5)) throw new ErrorApi(MENSAJES.calificacionInvalida, 400);
        progreso.calificacion = calificacion;
        progreso.fechaFin = hoy();
      } else if (estado === 'abandonado') {
        progreso.fechaFin = hoy();
      } else {
        progreso.fechaFin = null;
      }
      progreso.estado = estado;
      guardarDatosLecturas(datos);
      return armarLectura(progreso, datos.sesiones);
    }
    return pedir('PATCH', `/usuarios/${usuarioId}/progresos/${progresoId}`, { estado, calificacion }, {
      400: MENSAJES.calificacionInvalida,
      404: MENSAJES.lecturaNoEncontrada,
    });
  }

  async function registrarSesion(usuarioId, progresoId, sesion) {
    if (MODO_EJEMPLO.lecturas) {
      await esperar(250);
      const datos = leerDatosLecturas();
      const progreso = buscarProgreso(datos, progresoId);
      if (progreso.estado === 'pausado') throw new ErrorApi(MENSAJES.lecturaPausada, 409);
      if (progreso.estado === 'terminado') throw new ErrorApi(MENSAJES.lecturaYaTerminada, 409);
      if (progreso.estado !== 'leyendo') throw new ErrorApi(MENSAJES.lecturaNoIniciada, 409);
      const total = todasLasVersiones().find((v) => v.versionId === progreso.versionId).totalPaginas;
      // Mismas reglas que los CHECK de sesion_lectura
      if (sesion.paginaFin < sesion.paginaInicio) throw new ErrorApi(MENSAJES.paginasInvalidas, 400);
      if (sesion.paginaInicio < 1 || sesion.paginaFin > total) throw new ErrorApi(MENSAJES.paginaFueraDeRango, 400);
      if (!(sesion.minutos > 0)) throw new ErrorApi(MENSAJES.minutosInvalidos, 400);
      const numSesion = Math.max(0, ...datos.sesiones.filter((s) => s.progresoId === progresoId).map((s) => s.numSesion)) + 1;
      datos.sesiones.push({ progresoId, numSesion, ...sesion });
      guardarDatosLecturas(datos);
      return armarLectura(progreso, datos.sesiones);
    }
    return pedir('POST', `/usuarios/${usuarioId}/progresos/${progresoId}/sesiones`, sesion, {
      400: MENSAJES.paginasInvalidas,
      404: MENSAJES.lecturaNoEncontrada,
    });
  }

  // Estadísticas
  // GET /usuarios/{id}/estadisticas/mensual → filas de vw_paginas_por_mes
  async function paginasPorMes(usuarioId) {
    if (MODO_EJEMPLO.lecturas) {
      await esperar(150);
      // Agrupo las sesiones por año y mes, igual que la vista
      const datos = leerDatosLecturas();
      const progresos = new Map(datos.progresos.filter((p) => p.usuarioId === usuarioId).map((p) => [p.progresoId, p]));
      const grupos = new Map();
      datos.sesiones.filter((s) => progresos.has(s.progresoId)).forEach((s) => {
        const [anio, mes] = s.fecha.split('-').map(Number);
        const clave = `${anio}-${mes}`;
        if (!grupos.has(clave)) grupos.set(clave, { anio, mes, numSesiones: 0, libros: new Set(), paginasLeidas: 0, minutosTotales: 0 });
        const g = grupos.get(clave);
        g.numSesiones += 1;
        g.libros.add(todasLasVersiones().find((v) => v.versionId === progresos.get(s.progresoId).versionId).libroId);
        g.paginasLeidas += s.paginaFin - s.paginaInicio + 1;
        g.minutosTotales += s.minutos || 0;
      });
      return [...grupos.values()]
        .map(({ libros, ...g }) => ({ ...g, librosDistintos: libros.size }))
        .sort((a, b) => a.anio - b.anio || a.mes - b.mes);
    }
    return (await pedir('GET', `/usuarios/${usuarioId}/estadisticas/mensual`)).map((m) => ({
      ...m,
      numSesiones: m.numSesiones || 0,
      librosDistintos: m.librosDistintos || 0,
      paginasLeidas: m.paginasLeidas || 0,
      minutosTotales: m.minutosTotales || 0,
    }));
  }

  // Tipos y géneros de datos.sql
  const TIPOS_EJEMPLO = [
    { tipoId: 1, nombre: 'Novela' }, { tipoId: 2, nombre: 'Cómic' },
    { tipoId: 3, nombre: 'Manga' }, { tipoId: 4, nombre: 'Ensayo' },
  ];
  const GENEROS_EJEMPLO = [
    { generoId: 1, nombre: 'Fantasía' }, { generoId: 2, nombre: 'Realismo mágico' },
    { generoId: 3, nombre: 'Superhéroes' }, { generoId: 4, nombre: 'Acción' }, { generoId: 5, nombre: 'Ficción' },
  ];
  // Autores de datos.sql
  const AUTORES_EJEMPLO = [
    { autorId: 1, nombre: 'Joanne', apellidos: 'Rowling', alias: 'J. K. Rowling' },
    { autorId: 2, nombre: 'Gabriel', apellidos: 'García Márquez', alias: 'Gabo' },
    { autorId: 3, nombre: 'Alan', apellidos: 'Moore', alias: null },
    { autorId: 4, nombre: 'Dave', apellidos: 'Gibbons', alias: null },
    { autorId: 5, nombre: 'Kentaro', apellidos: 'Miura', alias: null },
  ];

  const CLAVE_AUTORIA = 'mibdl.autoria';
  let autoriaEnMemoria = null;
  function leerAutoria() {
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE_AUTORIA));
      if (guardado) return guardado;
    } catch { /* sin almacenamiento */ }
    return autoriaEnMemoria || { autores: [], libros: [], versiones: [] };
  }
  function guardarAutoria(datos) {
    autoriaEnMemoria = datos;
    try { localStorage.setItem(CLAVE_AUTORIA, JSON.stringify(datos)); } catch { /* solo dura esta visita */ }
  }

  function todosLosLibros() { return [...LIBROS_EJEMPLO, ...leerAutoria().libros]; }
  function todasLasVersiones() { return [...VERSIONES_EJEMPLO, ...leerAutoria().versiones]; }
  const nombreAutor = (a) => [a.nombre, a.apellidos].filter(Boolean).join(' ');

  async function miAutor(usuario) {
    if (MODO_EJEMPLO.autores) {
      await esperar(100);
      return leerAutoria().autores.find((a) => a.alias === usuario.nombreUsuario) || null;
    }
    const autor = (await pedir('GET', '/autores')).find((a) => a.alias === usuario.nombreUsuario);
    return autor ? aAutor(autor) : null;
  }

  async function volverseAutor(usuario, { nombre, apellidos }) {
    if (MODO_EJEMPLO.autores) {
      await esperar(250);
      if (!nombre) throw new ErrorApi(MENSAJES.faltanDatosAutor, 400);
      const datos = leerAutoria();
      if (datos.autores.some((a) => a.alias === usuario.nombreUsuario)) throw new ErrorApi(MENSAJES.yaEresAutor, 409);
      const todos = [...AUTORES_EJEMPLO, ...datos.autores];
      const autor = {
        autorId: Math.max(...todos.map((a) => a.autorId)) + 1,
        nombre,
        apellidos: apellidos || null,
        alias: usuario.nombreUsuario,   // así sé de qué usuario es este autor
      };
      datos.autores.push(autor);
      guardarAutoria(datos);
      return autor;
    }
    return aAutor(await pedir('POST', '/autores', { nombre, apellidos: apellidos || null, alias: usuario.nombreUsuario }, {
      400: MENSAJES.faltanDatosAutor,
    }));
  }

  async function opcionesLibro() {
    if (MODO_EJEMPLO.autores) {
      return { tipos: TIPOS_EJEMPLO, generos: GENEROS_EJEMPLO, sagas: SAGAS_EJEMPLO.map(({ sagaId, nombre }) => ({ sagaId, nombre })) };
    }
    const [tipos, generos, sagas] = await Promise.all([pedir('GET', '/tipos'), pedir('GET', '/generos'), pedir('GET', '/sagas')]);
    return {
      tipos: tipos.map((t) => ({ tipoId: t.id, nombre: nombreTipo(t.nombre) }))
        .sort((a, b) => ordenTipo(a.nombre) - ordenTipo(b.nombre)),
      generos: generos.map((g) => ({ generoId: g.id, nombre: g.nombre })),
      sagas: sagas.map((sg) => ({ sagaId: sg.id, nombre: sg.nombre })),
    };
  }

  async function librosDeAutor(autorId) {
    if (MODO_EJEMPLO.autores) {
      await esperar(100);
      const datos = leerAutoria();
      return datos.libros.filter((l) => l.autorId === autorId && !l.retirado).map((l) => ({
        ...l,
        edicion: datos.versiones.find((v) => v.libroId === l.libroId) || null,
        lectores: lectoresDe(l.libroId),
      }));
    }
    return (await pedir('GET', `/autores/${autorId}/libros`)).map((l) => ({
      libroId: l.id,
      titulo: l.titulo,
      fechaPublicacion: l.fechaPublicacion,
      totalCapitulos: l.totalCapitulos,
      tipo: nombreTipo(l.tipo),
      saga: l.saga,
      volumen: l.volumen,
      generos: l.generos || [],
      edicion: l.totalPaginas != null ? { editorial: l.editorial, totalPaginas: l.totalPaginas } : null,
      lectores: l.lectores || 0,
    }));
  }

  async function publicarLibro(autor, libro) {
    if (MODO_EJEMPLO.autores) {
      await esperar(300);
      const { titulo, tipoId, fechaPublicacion, totalCapitulos, sagaId, volumen, generoIds, edicion } = libro;
      // Mismas reglas que las tablas libro y version
      if (!titulo || !tipoId || !edicion || !edicion.totalPaginas) throw new ErrorApi(MENSAJES.faltanDatosLibro, 400);
      if (totalCapitulos != null && !(totalCapitulos > 0)) throw new ErrorApi(MENSAJES.capitulosInvalidos, 400);
      if (!(edicion.totalPaginas > 0)) throw new ErrorApi(MENSAJES.paginasLibroInvalidas, 400);
      if (volumen != null && !sagaId) throw new ErrorApi(MENSAJES.volumenSinSaga, 400);
      if (volumen != null && !(volumen > 0)) throw new ErrorApi(MENSAJES.volumenInvalido, 400);
      const libros = todosLosLibros();
      if (sagaId && volumen != null && libros.some((l) => l.sagaId === sagaId && l.volumen === volumen)) {
        throw new ErrorApi(MENSAJES.volumenRepetido, 409);
      }
      const datos = leerAutoria();
      if (datos.libros.some((l) => l.autorId === autor.autorId && l.titulo.toLowerCase() === titulo.toLowerCase())) {
        throw new ErrorApi(MENSAJES.libroYaPublicado, 409);
      }
      const saga = SAGAS_EJEMPLO.find((sg) => sg.sagaId === sagaId) || null;
      const generosPropios = GENEROS_EJEMPLO.filter((g) => (generoIds || []).includes(g.generoId)).map((g) => g.nombre);
      const nuevo = {
        libroId: Math.max(...libros.map((l) => l.libroId)) + 1,
        titulo,
        fechaPublicacion: fechaPublicacion || null,
        totalCapitulos: totalCapitulos ?? null,
        tipo: TIPOS_EJEMPLO.find((t) => t.tipoId === tipoId).nombre,
        autores: [nombreAutor(autor)],
        autorId: autor.autorId,
        // Géneros del libro + los de su saga
        generos: [...new Set([...generosPropios, ...(saga ? saga.generos : [])])],
        sagaId: saga ? saga.sagaId : null,
        saga: saga ? saga.nombre : null,
        volumen: volumen ?? null,
      };
      const version = {
        versionId: Math.max(...todasLasVersiones().map((v) => v.versionId)) + 1,
        libroId: nuevo.libroId,
        editorial: edicion.editorial || null,
        fechaEdicion: edicion.fechaEdicion || null,
        totalPaginas: edicion.totalPaginas,
      };
      datos.libros.push(nuevo);
      datos.versiones.push(version);
      guardarAutoria(datos);
      return { ...nuevo, edicion: version };
    }
    // POST /libros guarda en una transacción: libro, libro_autor, libro_genero y su primera version
    const { edicion, ...datos } = libro;
    return aLibro(await pedir('POST', '/libros', {
      ...datos,
      autorIds: [autor.autorId],
      editorial: edicion.editorial,
      fechaEdicion: edicion.fechaEdicion,
      totalPaginas: edicion.totalPaginas,
    }, {
      400: MENSAJES.faltanDatosLibro,
      409: MENSAJES.volumenRepetido,
    }));
  }

  function lectoresDe(libroId) {
    const versiones = new Set(todasLasVersiones().filter((v) => v.libroId === libroId).map((v) => v.versionId));
    return new Set(leerDatosLecturas().progresos.filter((p) => versiones.has(p.versionId)).map((p) => p.usuarioId)).size;
  }

  // Si nadie lo lee, lo borro; si alguien lo lee, lo retiro del catálogo y puede terminarlo
  async function quitarLibro(autor, libroId) {
    if (MODO_EJEMPLO.autores) {
      await esperar(250);
      const datos = leerAutoria();
      const libro = datos.libros.find((l) => l.libroId === libroId && !l.retirado);
      if (!libro) throw new ErrorApi(MENSAJES.libroNoEncontrado, 404);
      if (libro.autorId !== autor.autorId) throw new ErrorApi(MENSAJES.libroNoEsTuyo, 403);

      if (lectoresDe(libroId) === 0) {
        datos.libros = datos.libros.filter((l) => l.libroId !== libroId);
        datos.versiones = datos.versiones.filter((v) => v.libroId !== libroId);
        guardarAutoria(datos);
        return { retirado: false };
      }
      // Retiro: quito autor y géneros; el libro y su edición se quedan para quienes lo leen
      libro.retirado = true;
      libro.autorId = null;
      libro.autores = [];
      libro.generos = [];
      guardarAutoria(datos);
      return { retirado: true };
    }
    return pedir('DELETE', `/autores/${autor.autorId}/libros/${libroId}`, undefined, {
      404: MENSAJES.libroNoEsTuyo,
    });
  }

  // Guardo el alias como nombre público del autor
  async function cambiarAlias(autor, alias) {
    if (MODO_EJEMPLO.autores) {
      await esperar(200);
      if (!alias) throw new ErrorApi(MENSAJES.faltaAlias, 400);
      const datos = leerAutoria();
      const fila = datos.autores.find((a) => a.autorId === autor.autorId);
      if (!fila) throw new ErrorApi(MENSAJES.noEresAutor, 404);
      fila.nombre = alias;
      fila.apellidos = null;
      // En la base de datos el nombre sale de un JOIN; aquí lo actualizo en sus libros
      datos.libros.forEach((l) => { if (l.autorId === fila.autorId) l.autores = [alias]; });
      guardarAutoria(datos);
      return fila;
    }
    return aAutor(await pedir('PATCH', `/autores/${autor.autorId}`, { nombre: alias }, { 400: MENSAJES.faltaAlias }));
  }

  // Registro: si GET /usuarios/byusername/{nombre} da 404, el nombre está libre
  async function nombreUsuarioOcupado(nombreUsuario) {
    try {
      await pedir('GET', `/usuarios/byusername/${encodeURIComponent(nombreUsuario)}`);
      return true;
    } catch (e) {
      if (e.estado === 404) return false;
      throw e;
    }
  }

  // Pido otra vez los datos del usuario de la sesión guardada
  async function obtenerUsuario(usuarioId) {
    return aUsuario(await pedir('GET', `/usuarios/${usuarioId}`));
  }

  // Detalle de un libro del catálogo
  async function obtenerLibro(libroId) {
    return aLibro(await pedir('GET', `/libros/${libroId}`, undefined, { 404: MENSAJES.libroNoEncontrado }));
  }

  async function crearFormato(nombre) {
    const { id, ...f } = await pedir('POST', '/formatos', { nombre }, {
      400: MENSAJES.faltaNombreFormato,
      409: MENSAJES.formatoRepetido,
    });
    return { ...f, formatoId: id };
  }

  // POST /sagas guarda la saga y sus géneros (saga_genero) en una transacción
  async function crearSaga({ nombre, descripcion, generoIds }) {
    const { id, ...saga } = await pedir('POST', '/sagas', { nombre, descripcion, generoIds }, {
      400: MENSAJES.faltaNombreSaga,
    });
    return { ...saga, sagaId: id };
  }

  // Otra edición (version) de un libro que ya publiqué
  async function agregarEdicion(libroId, edicion) {
    const { id, ...v } = await pedir('POST', `/libros/${libroId}/versiones`, edicion, {
      400: MENSAJES.faltanPaginasEdicion,
      404: MENSAJES.libroNoEncontrado,
    });
    return { ...v, versionId: id };
  }

  // Borra el progreso; sus sesiones se borran por el ON DELETE CASCADE
  async function eliminarLectura(usuarioId, progresoId) {
    await pedir('DELETE', `/usuarios/${usuarioId}/progresos/${progresoId}`, undefined, {
      404: MENSAJES.lecturaNoEncontrada,
    });
  }

  return {
    alHacerPeticion,
    mensajes: MENSAJES,
    modoEjemplo: MODO_EJEMPLO,

    auth: {
      login,
      registrar,
      nombreOcupado: nombreUsuarioOcupado,
      obtener: obtenerUsuario,
    },

    libros: {
      listar: listarLibros,
      obtener: obtenerLibro,
    },

    sagas: {
      listar: listarSagas,
      crear: crearSaga,
    },

    estadisticas: {
      paginasPorMes,
    },

    autores: {
      miAutor,
      volverseAutor,
      opcionesLibro,
      librosDeAutor,
      publicarLibro,
      quitarLibro,
      cambiarAlias,
      agregarEdicion,
    },

    lecturas: {
      listar: listarLecturas,
      versiones: listarVersiones,
      formatos: listarFormatosLectura,
      empezar: empezarLectura,
      cambiarEstado: cambiarEstadoLectura,
      registrarSesion,
      eliminar: eliminarLectura,
    },

    formatos: {
      listar: listarFormatosLectura,
      crear: crearFormato,
    },

    listaPorLeer: {
      listar: (usuarioId) => pedir('GET', `/usuarios/${usuarioId}/lista-futura`),
      agregar: (usuarioId, libroId, prioridad) =>
        pedir('POST', `/usuarios/${usuarioId}/lista-futura`, { libroId, prioridad }, {
          409: MENSAJES.libroYaEnLista,
        }),
      quitar: (usuarioId, libroId) =>
        pedir('DELETE', `/usuarios/${usuarioId}/lista-futura/${libroId}`, undefined, {
          404: MENSAJES.libroNoEstabaEnLista,
        }),
    },
  };
})();
