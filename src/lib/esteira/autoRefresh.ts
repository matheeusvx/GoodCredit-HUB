/** Mesmo intervalo da sincronização do backend com o Rauzee. */
export const AUTO_REFRESH_MS = 5 * 60_000;
/** Frequência da verificação do prazo; não gera chamada à API por si só. */
export const AUTO_REFRESH_CHECK_MS = 15_000;

export function shouldAutoRefresh(hidden: boolean, lastReadAt: number, now: number): boolean {
  return !hidden && now - lastReadAt >= AUTO_REFRESH_MS;
}
