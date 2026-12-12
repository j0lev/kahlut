import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { io, type Socket } from 'socket.io-client'
import type { ClientToServer, GameState, ServerToClient } from '../../../shared/protocol.ts'

const configured = import.meta.env.VITE_SERVER_URL as string | undefined

/** Without configuration the server is expected on port 3001 of the host the page came from (local development). */
export const SERVER_URL = (configured || `${location.protocol}//${location.hostname}:3001`).replace(/\/$/, '')

export const socket: Socket<ServerToClient, ClientToServer> = io(SERVER_URL, {
  transports: ['websocket', 'polling'],
  tryAllTransports: true,
})

// Countdowns run against the server's clock, so a phone with a wrong time still sees the right deadline.
let skew = 0
socket.on('state', (s) => {
  skew = s.now - Date.now()
})
export const serverNow = () => Date.now() + skew

function subscribeConnection(notify: () => void) {
  socket.on('connect', notify)
  socket.on('disconnect', notify)
  return () => {
    socket.off('connect', notify)
    socket.off('disconnect', notify)
  }
}

export function useConnected(): boolean {
  return useSyncExternalStore(subscribeConnection, () => socket.connected)
}

/** Runs `fn` now if connected, and again after every reconnect: the place to (re)claim a seat in a game. */
export function useOnConnect(fn: () => void): void {
  const latest = useRef(fn)
  latest.current = fn
  useEffect(() => {
    const run = () => latest.current()
    if (socket.connected) run()
    socket.on('connect', run)
    return () => {
      socket.off('connect', run)
    }
  }, [])
}

/** The latest game state the server sent for this role. */
export function useGameState<R extends GameState['role']>(role: R): Extract<GameState, { role: R }> | null {
  const [state, setState] = useState<Extract<GameState, { role: R }> | null>(null)
  useEffect(() => {
    const onState = (s: GameState) => {
      if (s.role === role) setState(s as Extract<GameState, { role: R }>)
    }
    socket.on('state', onState)
    return () => {
      socket.off('state', onState)
    }
  }, [role])
  return state
}

/** Fires when the game is gone for this client: kicked, or closed by the host. */
export function useGameEnd(handler: (reason: 'kicked' | 'closed') => void): void {
  const latest = useRef(handler)
  latest.current = handler
  useEffect(() => {
    const kicked = () => latest.current('kicked')
    const closed = () => latest.current('closed')
    socket.on('kicked', kicked)
    socket.on('closed', closed)
    return () => {
      socket.off('kicked', kicked)
      socket.off('closed', closed)
    }
  }, [])
}
