import type { EsteiraFilters, EsteiraItem } from "../../types/esteira";

/**
 * Como a Esteira deve abrir quando se chega pelo Início: fila, responsável e, se houver, a ficha.
 * Fica só em memória: nada de cliente no endereço da página nem no navegador.
 */
interface EsteiraLaunch {
  filters: Partial<Pick<EsteiraFilters, "queue" | "owner">>;
  item?: EsteiraItem;
}

let pending: EsteiraLaunch | null = null;

export function setEsteiraLaunch(launch: EsteiraLaunch): void {
  pending = launch;
}
export function peekEsteiraLaunch(): EsteiraLaunch | null {
  return pending;
}
export function clearEsteiraLaunch(): void {
  pending = null;
}
