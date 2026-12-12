export type PlayerSession = { pin: string; playerId: string; playerKey: string; name: string }
export type HostSession = { pin: string; hostKey: string }

function store<T>(storage: () => Storage, key: string) {
  return {
    get(): T | null {
      try {
        return JSON.parse(storage().getItem(key) ?? 'null') as T | null
      } catch {
        return null
      }
    },
    set(value: T): void {
      try {
        storage().setItem(key, JSON.stringify(value))
      } catch {
        // Private mode without storage: the game still works, it just cannot survive a reload.
      }
    },
    clear(): void {
      try {
        storage().removeItem(key)
      } catch {
        // see above
      }
    },
  }
}

/** Per tab, so several players can share one browser, and a reload keeps the seat. */
export const playerSession = store<PlayerSession>(() => sessionStorage, 'kahluht.player')

/** Per browser, so the presentation window finds the lobby its host opened. */
export const hostSession = store<HostSession>(() => localStorage, 'kahluht.host')

/** Where players join. Can be pinned at build time when the host opens the app under another address. */
export const PUBLIC_URL = ((import.meta.env.VITE_PUBLIC_URL as string | undefined) || location.origin).replace(/\/$/, '')

export const joinUrl = (pin: string) => `${PUBLIC_URL}/join/${pin}`
