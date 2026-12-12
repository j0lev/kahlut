import type { Quiz } from '../quiz.ts'

/**
 * Questions the team came up with on the evening itself, written on cards and asked on the spot. Some
 * answers belong to that evening (who wears glasses, how many heaters the room needs) and are kept as
 * they were asked.
 */
export const ZUGABE: Quiz = {
  id: 'zugabe',
  title: 'Zugabe!',
  blurb: 'Die Fragen, die am Abend spontan dazukamen: Team, Technik und Geld.',
  chapters: [
    {
      title: 'Team & Geschichten',
      questions: [
        {
          kind: 'single',
          title: 'Was war unser höchster Sieg in einem RoboCup-Turnier? Siege am grünen Tisch zählen nicht.',
          time: 20,
          options: [{ text: '3:0' }, { text: '5:0', correct: true }, { text: '7:0' }, { text: '10:0' }],
          note: '5:0 gegen ITAndroids, 2022. Das 10:0 gegen RobôCIn 2026 gab es am grünen Tisch.',
        },
        {
          kind: 'single',
          title: 'Wer war die erste Elektronikleitung von luhbots Soccer?',
          time: 20,
          options: [{ text: 'Max' }, { text: 'Timo', correct: true }, { text: 'Fabrice' }, { text: 'Felix' }],
        },
        {
          kind: 'single',
          title: 'Wer war in Bangkok der erste Robot Handler der luhbots?',
          time: 20,
          options: [{ text: 'Ole' }, { text: 'Leon', correct: true }, { text: 'Fabrice' }, { text: 'Timo' }],
        },
        {
          kind: 'single',
          title: 'Wo fand das erste Fotoshooting mit den Robotern statt?',
          time: 20,
          options: [
            { text: 'Georgengarten' },
            { text: 'Welfenschloss' },
            { text: 'Div-C-Spielfeld im Labor' },
            { text: 'HDI-Arena', correct: true },
          ],
        },
        {
          kind: 'single',
          title: 'Was ist das Lieblings-Karaokelied der luhbots?',
          time: 20,
          options: [
            { text: 'Bohemian Rhapsody' },
            { text: 'Africa', correct: true },
            { text: 'Mr. Brightside' },
            { text: 'Atemlos durch die Nacht' },
          ],
        },
        {
          kind: 'single',
          title: 'Welcher Sound läuft im meistgeklickten Reel der luhbots?',
          time: 20,
          options: [
            { text: 'Param-Pam-Pam' },
            { text: 'Marmeladenglasmomente' },
            { text: 'Shreksophone' },
            { text: 'Nothing beats a Jet2 holiday', correct: true },
          ],
        },
        {
          kind: 'single',
          title: 'Wie viele Jahresrückblicke gab es schon?',
          time: 15,
          options: [{ text: '2' }, { text: '3' }, { text: '4', correct: true }, { text: '5' }],
        },
        {
          kind: 'single',
          title: 'Wie viele luhbots-Mitglieder haben beim Kick-Off „67“ gemacht?',
          time: 20,
          options: [
            { text: '5' },
            { text: '7' },
            { text: '10', correct: true },
            { text: '12' },
            { text: 'Keiner' },
          ],
          note: 'Es gibt ein Video.',
        },
        {
          kind: 'single',
          title: 'Wie viele Personen im Raum tragen gerade eine Brille?',
          time: 25,
          options: [
            { text: '13' },
            { text: '14' },
            { text: '16', correct: true },
            { text: 'Was ist eine Brille?' },
            { text: 'Hallo Zoe!' },
          ],
          note: 'Stand: der Abend, an dem die Frage gestellt wurde.',
        },
        {
          kind: 'single',
          title: 'Wie viele zusätzliche Heizungen brauchen wir in der CAE, damit es warm ist?',
          time: 15,
          options: [{ text: '1' }, { text: '2' }, { text: '3', correct: true }, { text: '4' }],
        },
      ],
    },
    {
      title: 'Technik & Code',
      questions: [
        {
          kind: 'single',
          title: 'Welchen dieser Skills gibt es nicht?',
          time: 20,
          options: [
            { text: 'three_sixty_no_scope' },
            { text: 'pass_kick_vanilla' },
            { text: 'reflex_kick_2' },
            { text: 'score_goal', correct: true },
          ],
          note: 'Ausgerechnet „Tor schießen“ ist kein eigener Skill.',
        },
        {
          kind: 'single',
          title: 'Wie lange dauert die Fertigung unserer Platinen?',
          time: 15,
          options: [
            { text: '2–3 Tage', correct: true },
            { text: '1 Woche' },
            { text: '2 Wochen' },
            { text: '1 Monat' },
          ],
        },
        {
          kind: 'estimate',
          title: 'Wie schwer ist unsere neue Roboterhülle?',
          time: 25,
          min: 0,
          max: 1000,
          step: 10,
          unit: 'g',
          answer: 550,
          tolerance: 250,
        },
        {
          kind: 'single',
          title: 'Wie viele Lieder kann Gen 2 spielen?',
          time: 15,
          options: [{ text: '1' }, { text: '3', correct: true }, { text: '10' }, { text: 'Unendlich viele' }],
        },
        {
          kind: 'single',
          title: 'Wie viele Zeilen Code hat trioxide?',
          time: 20,
          options: [
            { text: 'ca. 30.000' },
            { text: 'ca. 50.000', correct: true },
            { text: 'ca. 80.000' },
            { text: 'ca. 100.000' },
          ],
        },
        {
          kind: 'single',
          title: 'Wie viele Zeilen Dead Code gab es am Ende des (bisher) letzten Strategie-Rewrites?',
          time: 20,
          options: [
            { text: 'ca. 1.000' },
            { text: 'ca. 5.000' },
            { text: 'ca. 10.000', correct: true },
            { text: 'ca. 20.000' },
          ],
        },
        {
          kind: 'single',
          title: 'Wie viele Gen-2-Roboter will Katya stemmen?',
          time: 15,
          options: [{ text: '4' }, { text: '6', correct: true }, { text: '8' }, { text: '12' }],
        },
      ],
    },
    {
      title: 'Geld & Sponsoren',
      questions: [
        {
          kind: 'estimate',
          title: 'Wie viel Preisgeld haben wir bekommen?',
          time: 25,
          min: 0,
          max: 5000,
          step: 50,
          unit: '€',
          answer: 750,
          tolerance: 1500,
        },
        {
          kind: 'estimate',
          title: 'Wie teuer ist ein Gen-1-Roboter?',
          time: 25,
          min: 0,
          max: 10000,
          step: 100,
          unit: '€',
          answer: 1500,
          tolerance: 3000,
        },
        {
          kind: 'single',
          title: 'Mit welchem Wert wird der Verein beim Notar gehandelt?',
          time: 20,
          options: [
            { text: '0 €' },
            { text: '5.000 €' },
            { text: '10.000 €' },
            { text: '30.000 €', correct: true },
          ],
        },
        {
          kind: 'estimate',
          title: 'Wie viel sind die Gleitlager wert, die igus uns gesponsert hat?',
          time: 25,
          min: 0,
          max: 2000,
          step: 10,
          unit: '€',
          answer: 340,
          tolerance: 500,
          note: 'Das sind 2.000 Gleitlager.',
        },
        {
          kind: 'single',
          title: 'Wie viele Flaschen hat uns Pulana gesponsert?',
          time: 20,
          options: [{ text: '864' }, { text: '960' }, { text: '1.008' }, { text: '1.152', correct: true }],
        },
        {
          kind: 'estimate',
          title: 'Wie viel Geld hat Katya in Korea bei Olive Young ausgegeben?',
          time: 25,
          min: 0,
          max: 1000,
          step: 10,
          unit: '€',
          answer: 450,
          tolerance: 300,
        },
      ],
    },
  ],
}
