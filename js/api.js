const Api = (() => {

  const BASE_URL = 'http://localhost:8080/api/v1';

  const oyentes = [];
  const alHacerPeticion = (fn) => oyentes.push(fn);

  //Hace una petición HTTP y devuelve el JSON de la respuesta.

  async function pedir(metodo, ruta, cuerpo) {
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
      throw new Error('No se pudo conectar con el backend. ¿Está corriendo en el puerto 8080?');
    }

    const texto = await respuesta.text();
    let datos = null;
    if (texto) {
      try { datos = JSON.parse(texto); } catch { datos = texto; }
    }

    registro.estado = respuesta.status;
    registro.respuesta = datos;
    oyentes.forEach((fn) => fn(registro));

    if (!respuesta.ok) {
      //El backend manda el motivo en "message"
      const mensaje = (datos && datos.message) || `Error HTTP ${respuesta.status}`;
      throw new Error(mensaje);
    }
    return datos;
  }

  return {
    alHacerPeticion,

    formatos: {
      listar: () => pedir('GET', '/formatos'),
      obtener: (id) => pedir('GET', `/formatos/${id}`),
    },

    listaPorLeer: {
      listar: (usuarioId) => pedir('GET', `/usuarios/${usuarioId}/lista-por-leer`),
      agregar: (usuarioId, libroId, prioridad) =>
        pedir('POST', `/usuarios/${usuarioId}/lista-por-leer`, { libroId, prioridad }),
      quitar: (usuarioId, libroId) =>
        pedir('DELETE', `/usuarios/${usuarioId}/lista-por-leer/${libroId}`),
    },
  };
})();