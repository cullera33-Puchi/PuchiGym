/**
 * Cálculos guardados (v0.7.1). Los datos no se modifican: cada cambio crea listas y objetos nuevos. Por eso un
 * resultado se puede guardar por el objeto del que sale (WeakMap: se libera con él) y, si hace falta, por una clave
 * (el día de hoy, el objetivo). Lo que devuelven es compartido: quien lo usa no lo modifica.
 */
export function guardado<O extends object, R>(fn: (o: O) => R): (o: O) => R {
  const cache = new WeakMap<O, R>()
  return (o) => {
    if (cache.has(o)) return cache.get(o) as R
    const r = fn(o)
    cache.set(o, r)
    return r
  }
}

export function guardadoConClave<O extends object, R>(): (o: O, clave: string, calcular: () => R) => R {
  const cache = new WeakMap<O, Map<string, R>>()
  return (o, clave, calcular) => {
    let porClave = cache.get(o)
    if (!porClave) cache.set(o, (porClave = new Map()))
    if (porClave.has(clave)) return porClave.get(clave) as R
    const r = calcular()
    // Pocas claves por objeto (el día de hoy cambia una vez al día)
    if (porClave.size > 20) porClave.clear()
    porClave.set(clave, r)
    return r
  }
}
