/**
 * Operaciones de escritura en curso fuera del documento de datos (importar, fotos, copias), para que
 * «Actualizar» no recargue la app a mitad (v0.7.1). Sin dependencias, para que cualquier módulo pueda anotarlas.
 */
const pendientes = new Set<Promise<unknown>>()

/** Anota una operación en curso y la devuelve tal cual */
export function anotar<T>(p: Promise<T>): Promise<T> {
  pendientes.add(p)
  const fuera = () => pendientes.delete(p)
  p.then(fuera, fuera)
  return p
}

/** Espera a que terminen todas, también las que empiecen mientras se espera */
export async function esperarOperaciones(): Promise<void> {
  while (pendientes.size) await Promise.allSettled(pendientes)
}
