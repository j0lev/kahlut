import type { Quiz } from '../quiz.ts'

/**
 * The questions from the team's own list for the Christmas party.
 * Media paths (for `image` and `audio`) point into client/public; name media files neutrally,
 * players can see the file names in their browser.
 */
export const WEIHNACHTSFEIER: Quiz = {
  id: 'feier',
  title: 'Das luhbots-Weihnachtsquiz',
  blurb: 'Die Fragen von der Weihnachtsfeier-Liste: luhbots allgemein und Südkorea.',
  chapters: [
    {
      title: 'luhbots allgemein',
      questions: [
        {
          kind: 'single',
          title: 'Wie heißt unser Maskottchen?',
          time: 20,
          options: [
            { text: 'Sherlocktopus', correct: true },
            { text: 'Whatsopus' },
            { text: 'Okti' },
            { text: 'Hat keinen Namen' },
          ],
        },
        {
          kind: 'single',
          title: 'Welches war unser erster Wettkampf des Jahres?',
          time: 20,
          options: [{ text: 'German Open', correct: true }, { text: 'Schubert Cup' }, { text: 'Robocup Südkorea' }],
        },
        {
          kind: 'single',
          title: 'Welches ist das Lieblingsmusical der Software?',
          time: 20,
          options: [
            { text: 'Epic' },
            { text: 'Phantom der Oper' },
            { text: 'Hamilton', correct: true },
            { text: 'König der Löwen' },
          ],
        },
        {
          kind: 'single',
          title: 'Wie lange brauchen die PCBs der Elektronik durchschnittlich für die Fertigung?',
          time: 20,
          options: [{ text: '2 Wochen' }, { text: '1 Monat' }, { text: '2 Monate', correct: true }, { text: '1 Woche' }],
          note: '2 Monate oder mehr',
        },
        {
          kind: 'single',
          title: 'Wie viele Arbeitsunfälle gab es dieses Jahr?',
          time: 20,
          options: [{ text: '1' }, { text: '5' }, { text: '16' }, { text: '0', correct: true }],
          note: '0, denn wir arbeiten hier nicht. Das ist Freizeit.',
        },
        {
          kind: 'single',
          title: 'Wie heißt die Liste der Strategie, auf die schlecht fahrende Roboter gepackt werden?',
          time: 20,
          options: [{ text: 'HS', correct: true }, { text: 'AL' }, { text: 'HL' }, { text: 'AS' }],
          note: 'HS für Hurensohn',
        },
        {
          kind: 'estimate',
          title: 'Wie hoch ist die Wahrscheinlichkeit, dass man beim Starten der Gen-1-Roboter gerickrolled wird?',
          time: 30,
          scale: 'log',
          min: 1,
          max: 1_000_000,
          step: 1,
          prefix: '1/',
          answer: 1000,
          tolerance: 2,
        },
        {
          kind: 'single',
          title: 'Wo gehen die luhbots oft nach dem Teamtreffen hin?',
          time: 20,
          options: [{ text: 'Pizza essen' }, { text: 'Döner essen', correct: true }, { text: 'Kiosk' }],
          note: 'Döner essen natürlich! Wann Tadim-Sponsoring?',
        },
        {
          kind: 'single',
          title: 'Wie viele Spenden wurden letztes Jahr eingenommen?',
          time: 20,
          options: [{ text: '100' }, { text: '300' }, { text: '4500' }, { text: '7500', correct: true }],
        },
        {
          kind: 'single',
          title: 'Wie lange übt Horsepower schon Falschparken aus?',
          time: 20,
          options: [{ text: '2 Tage' }, { text: '1 Woche' }, { text: '2 Wochen', correct: true }, { text: '5 Tage' }],
        },
        {
          kind: 'multiple',
          title: 'Welche Abteilung hat meistens Schuld, wenn die Roboter nicht laufen?',
          time: 25,
          options: [
            { text: 'Elektronik', correct: true },
            { text: 'Mechanik', correct: true },
            { text: 'Software', correct: true },
            { text: 'Strategie', correct: true },
          ],
          note: 'Alle gemeinsam, denn wir sind ein Team!',
        },
        {
          kind: 'multiple',
          title: 'Über welche Maschinen verfügen wir nicht?',
          time: 20,
          noneCorrect: true,
          options: [{ text: 'Drehmaschine' }, { text: 'Fräse' }, { text: 'Stickmaschine' }, { text: 'Lasercutter' }],
          note: 'Fangfrage, wir haben alle',
        },
        {
          kind: 'single',
          title: 'Welches ist der meistverbrauchte Tee im Labor?',
          time: 20,
          options: [
            { text: 'Pfefferminze' },
            { text: 'Kamille' },
            { text: 'Schwarzer Tee' },
            { text: 'Italienische Zitrone', correct: true },
          ],
          note: 'Italienische Zitrone natürlich',
        },
      ],
    },
    {
      title: 'Südkorea',
      questions: [
        {
          kind: 'single',
          title: 'Wie viele funktionierende Roboter hatten wir maximal in Korea?',
          time: 20,
          options: [{ text: '6' }, { text: '8', correct: true }, { text: '10' }, { text: '12' }],
        },
        {
          kind: 'single',
          title: 'Wie viele Kilo Tomaten hat Tim ungefähr in Korea gegessen?',
          time: 20,
          options: [{ text: 'Keine' }, { text: '3' }, { text: '10' }, { text: 'Unendlich', correct: true }],
        },
        {
          kind: 'single',
          title: 'Was wurde an jeder Bahnstation gemacht?',
          time: 25,
          options: [
            { text: 'Sicherheitspläne begutachtet' },
            { text: 'Lautstark über Tigers beschwert' },
            { text: 'Spaßgetränke aus den Automaten bewertet', correct: true },
          ],
          note: 'Spaßgetränke natürlich',
        },
        {
          kind: 'multiple',
          title: 'Was wurde bei der Einreise von der Bundespolizei beschlagnahmt?',
          time: 20,
          options: [
            { text: 'WD40', correct: true },
            { text: 'Silikonspray', correct: true },
          ],
          note: 'Alle :(',
        },
        {
          kind: 'single',
          title: 'Wieso sind wir beim Karaoke von Laden zu Laden gegangen?',
          time: 25,
          options: [
            { text: 'Schlechte Liederauswahl' },
            { text: 'Keine Zahlungsmöglichkeit' },
            { text: 'Echo nicht einstellbar', correct: true },
            { text: 'Keine Rasseln' },
          ],
        },
        {
          kind: 'single',
          title: 'Wie viele Maskottchen waren in Korea mit?',
          time: 20,
          options: [{ text: '1' }, { text: '2' }, { text: '3', correct: true }, { text: '4' }],
        },
        {
          kind: 'single',
          title: 'Wie viele Roboter sind durch den Dribbler gestorben?',
          time: 20,
          options: [{ text: '1' }, { text: '2', correct: true }, { text: '3' }, { text: '4' }],
          note: 'Wahrscheinlich 2',
        },
        {
          kind: 'single',
          title: 'Wie heißt die meistgenutzte Rolle in der Strategie in Korea?',
          time: 20,
          options: [{ text: 'Striker' }, { text: 'Goalie' }, { text: 'Rambo', correct: true }],
          note: 'Ramboooooo',
        },
        {
          kind: 'single',
          title: 'Wie viele Leute sind bei der TDP-Paper-Session zu uns gekommen, um Fragen zu stellen?',
          time: 20,
          options: [{ text: '0', correct: true }, { text: '1' }, { text: '5' }, { text: '10' }],
          note: '0 :(',
        },
        {
          kind: 'single',
          title: 'Was war das objektiv beste Essen in Korea?',
          time: 20,
          options: [
            { text: 'Kimchi' },
            { text: 'Korean Fried Chicken', correct: true },
            { text: 'Korean BBQ' },
            { text: 'Bibimbap' },
          ],
        },
      ],
    },
  ],
}
