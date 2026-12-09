/**
 * Instala un localStorage en memoria para los tests: en algunas versiones de
 * Node el global `localStorage` no está disponible bajo jsdom.
 */
export function instalarLocalStorageEnMemoria(): void {
  const datos = new Map<string, string>();
  const almacen: Storage = {
    get length() {
      return datos.size;
    },
    clear: () => datos.clear(),
    getItem: (clave) => datos.get(clave) ?? null,
    key: (indice) => [...datos.keys()][indice] ?? null,
    removeItem: (clave) => void datos.delete(clave),
    setItem: (clave, valor) => void datos.set(clave, String(valor)),
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: almacen,
    configurable: true,
    writable: true,
  });
}
