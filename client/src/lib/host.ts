import type { Answer, HostAction, HostState, QuestionView } from '../../../shared/protocol.ts'
import { estimateText } from './scale.ts'
import { socket } from './socket.ts'
import { letter } from './util.ts'

export const act = (action: HostAction): void => void socket.emit('host:action', action)

/** What the host's "next" does right now, or null if there is nothing to advance to. */
export function nextLabel(state: HostState): string | null {
  switch (state.phase) {
    case 'lobby':
      return state.players.length > 0 ? 'Quiz starten' : null
    case 'chapter':
      return 'Zur ersten Frage'
    case 'intro':
      return 'Antworten freigeben'
    case 'answering':
      return 'Zeit beenden'
    case 'reveal':
      return state.question && state.question.index + 1 < state.question.total ? 'Rangliste zeigen' : 'Siegerehrung'
    case 'leaderboard':
      return chapterDone(state) ? 'Nächstes Kapitel' : 'Nächste Frage'
    case 'podium':
      return null
  }
}

/** The question just played was the last of its chapter. */
export function chapterDone(state: HostState): boolean {
  const { chapter, question } = state
  return chapter !== null && question !== null && question.index === chapter.first + chapter.size - 1
}

export const PHASE_LABEL: Record<HostState['phase'], string> = {
  lobby: 'Lobby offen',
  chapter: 'Kapitelstart',
  intro: 'Frage wird gezeigt',
  answering: 'Antworten laufen',
  reveal: 'Auflösung',
  leaderboard: 'Rangliste',
  podium: 'Siegerehrung',
}

/** The solution in a line of text, for the host's eyes only. */
export function solutionText(q: QuestionView, solution: Answer): string {
  if (solution.kind === 'estimate') return q.kind === 'estimate' ? estimateText(q, solution.value) : String(solution.value)
  if (solution.kind === 'order') {
    return solution.order.map((item, place) => `${place + 1}. ${q.kind === 'order' ? (q.items[item]?.text ?? letter(item)) : letter(item)}`).join(' · ')
  }
  if (solution.kind === 'match') {
    return solution.pairs.map((target, i) => `${letter(i)} → ${q.kind === 'match' ? (q.right[target]?.text ?? target + 1) : target + 1}`).join(' · ')
  }
  if (solution.picks.length === 0) return 'Keine der Antworten'
  return solution.picks
    .map((i) => {
      const text = q.kind === 'single' || q.kind === 'multiple' ? q.options[i]?.text : undefined
      return text ? `${letter(i)} (${text})` : letter(i)
    })
    .join(', ')
}

/** Opens the presentation in its own window, ready to be dragged onto the projector. */
export function openScreen(pin: string, hostKey: string): void {
  window.open(`/screen#${pin}.${hostKey}`, 'kahluht-screen', 'popup,width=1280,height=720')
}
