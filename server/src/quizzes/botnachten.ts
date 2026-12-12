import type { Quiz } from '../quiz.ts'

/**
 * Questions drawn from public sources about the team: luhbots-hannover.de (team pages, partner page and
 * tournament reports), the luhbots repositories on GitHub and the team description papers for
 * RoboCup 2023 and 2024.
 */
export const BOTNACHTEN: Quiz = {
  id: 'botnachten',
  title: 'Frohe Botnachten',
  blurb: 'Aus Website, GitHub und Turnierberichten: Turniere, Technik und das Jahr 2026.',
  chapters: [
    {
      title: 'Auf Tour',
      questions: [
        {
          kind: 'single',
          title: 'Wo trat luhbots Soccer 2022 zum allerersten Mal bei einer RoboCup-WM an?',
          time: 20,
          options: [{ text: 'Bangkok', correct: true }, { text: 'Bordeaux' }, { text: 'Eindhoven' }, { text: 'Sydney' }],
          note: 'Bangkok, Thailand – und direkt Platz 3 in Division B.',
        },
        {
          kind: 'order',
          title: 'Bring die RoboCup-Weltmeisterschaften mit luhbots in die richtige Reihenfolge.',
          time: 35,
          items: [
            { text: 'Bangkok (Thailand)' },
            { text: 'Bordeaux (Frankreich)' },
            { text: 'Eindhoven (Niederlande)' },
            { text: 'Incheon (Südkorea)' },
          ],
          ends: ['zuerst', 'zuletzt'],
          note: '2022, 2023, 2024, 2026. Bei der WM 2025 in Brasilien waren die luhbots nicht dabei.',
        },
        {
          kind: 'single',
          title: 'Welche Platzierung holten die luhbots bei der RoboCup 2023 in Bordeaux?',
          time: 20,
          options: [
            { text: 'Weltmeister' },
            { text: 'Vizeweltmeister', correct: true },
            { text: 'Platz 3' },
            { text: 'Aus in der Gruppenphase' },
          ],
          note: 'Platz 2 in Division B. Gestoppt erst im Finale, von RobôCIn aus Brasilien.',
        },
        {
          kind: 'single',
          title: 'Zur RoboCup 2025 in Brasilien konnten die luhbots nicht reisen. Was haben sie stattdessen gemacht?',
          time: 25,
          options: [
            { text: 'Ein eigenes Turnier ausgerichtet', correct: true },
            { text: 'Die WM per Livestream im Labor geschaut' },
            { text: 'Ein Online-Turnier im Simulator gespielt' },
            { text: 'Die Roboter in die Sommerpause geschickt' },
          ],
          note: 'Den Leibniz Cup, mit Immortals und RoboTeam Twente zu Gast. Grillabend und Kickertisch inklusive.',
        },
        {
          kind: 'estimate',
          title: 'Schubert Cup 2026, Gruppenspiel gegen die TIGERs Mannheim: Wie viele Gegentore gab es?',
          time: 25,
          min: 0,
          max: 20,
          step: 1,
          unit: 'Tore',
          answer: 10,
          tolerance: 5,
          note: '0:10. Zur Halbzeit stand es noch 0:2. Und bei den Schubert Open 2025? Auch 0:10.',
        },
        {
          kind: 'single',
          title: 'Schubert Cup 2026 gegen Immortals: Wie fiel das einzige Tor beim 0:1?',
          time: 20,
          options: [
            { text: 'Der Ball prallte von unserem Roboter ins eigene Tor', correct: true },
            { text: 'Strafstoß nach einem Foul' },
            { text: 'Chip-Schuss über unseren Torwart' },
            { text: 'Weitschuss in den Winkel' },
          ],
          note: 'Eigentor. Passiert den Besten.',
        },
        {
          kind: 'single',
          title: 'RoboCup 2026 in Incheon: Wo wurde gelötet, geschraubt und getestet, wenn die Halle zu war?',
          time: 20,
          options: [
            { text: 'Im Café im Erdgeschoss des Hotels', correct: true },
            { text: 'Im Taxi zur Halle' },
            { text: 'In der Karaoke-Bar' },
            { text: 'Auf dem Teppich der Hotellobby' },
          ],
          note: 'Das Hotelcafé wurde kurzerhand zum Labor.',
        },
      ],
    },
    {
      title: 'Unter der Haube',
      questions: [
        {
          kind: 'match',
          title: 'Verkabel die Elektronik-Module mit ihrer Aufgabe.',
          time: 45,
          pairs: [
            { left: { text: 'Automatix' }, right: { text: 'Schießt' } },
            { left: { text: 'Numalfix' }, right: { text: 'Steuert die Motoren' } },
            { left: { text: 'Verteilnix' }, right: { text: 'Verteilt den Strom' } },
            { left: { text: 'FELIX' }, right: { text: 'Farbe und Display' } },
          ],
          note: 'Kicker, Motorcontroller, Power-Board, Anzeige. Asterix lässt grüßen.',
        },
        {
          kind: 'single',
          title: 'Wie heißt das Software-Framework, das die luhbots 2023 als Open Source veröffentlicht haben?',
          time: 20,
          options: [{ text: 'Baguette', correct: true }, { text: 'Croissant' }, { text: 'Brezel' }, { text: 'Frikandel' }],
          note: 'Codename zur RoboCup 2024: „Frikandel. Let’s win Eindhoven!“',
        },
        {
          kind: 'single',
          title: 'Die neue Software heißt trioxide. In welcher Sprache ist sie geschrieben?',
          time: 20,
          options: [{ text: 'Rust', correct: true }, { text: 'C++' }, { text: 'Python' }, { text: 'Lua' }],
          note: 'Rust. Und Rost ist ein Oxid. Zufall?',
        },
        {
          kind: 'single',
          title: 'Octopus-Algorithmus (Paper zur RoboCup 2024): Wie heißt der Bereich, in dem sich die Angreifer aufhalten dürfen?',
          time: 20,
          options: [{ text: 'Aquarium', correct: true }, { text: 'Riff' }, { text: 'Planschbecken' }, { text: 'Tintenfass' }],
          note: 'Und die Messpunkte rund um den Roboter heißen Tentakel.',
        },
        {
          kind: 'single',
          title: 'Was trieb 2022 die Dribbler-Rolle an?',
          time: 20,
          options: [
            { text: 'Ein Drohnenmotor', correct: true },
            { text: 'Ein Scheibenwischermotor' },
            { text: 'Ein Akkuschrauber' },
            { text: 'Ein PC-Lüfter' },
          ],
          note: 'Seit 2023 dreht ein maxon-Motor: rund 20.000 statt 10.000 Umdrehungen pro Minute.',
        },
        {
          kind: 'estimate',
          title: 'Wie schnell darf der Golfball nach einem Schuss laut Regeln höchstens sein?',
          time: 25,
          min: 0,
          max: 15,
          step: 0.5,
          unit: 'm/s',
          answer: 6.5,
          tolerance: 3,
          note: '6,5 m/s, gut 23 km/h. Dafür entladen sich zwei Kondensatoren in Millisekunden.',
        },
        {
          kind: 'single',
          title: 'Wie oft pro Sekunde bekommt jeder Roboter per Funk neue Befehle?',
          time: 20,
          options: [{ text: '10-mal' }, { text: '60-mal' }, { text: '100-mal', correct: true }, { text: '1000-mal' }],
          note: '100-mal pro Sekunde, auf 2,4 GHz.',
        },
        {
          kind: 'multiple',
          title: 'Was steckt in einem luhbots-Roboter?',
          time: 25,
          options: [
            { text: 'Vier bürstenlose Antriebsmotoren', correct: true },
            { text: 'Eine Lichtschranke für den Ball', correct: true },
            { text: 'Ein Summer', correct: true },
            { text: 'Eine Kamera, mit der er das Spielfeld sieht' },
          ],
          note: 'Die Kamera hängt über dem Spielfeld. Die Roboter selbst sind blind.',
        },
      ],
    },
    {
      title: 'Jahresrückblick 2026',
      questions: [
        {
          kind: 'order',
          title: 'Das luhbots-Jahr 2026: Was kam wann?',
          time: 40,
          items: [
            { text: 'German Open in Köln' },
            { text: 'Schubert Cup in Crailsheim' },
            { text: 'RoboCup in Incheon' },
            { text: 'Maker Faire' },
            { text: 'Kick-Off für neue Mitglieder' },
          ],
          ends: ['Januar', 'Dezember'],
          note: 'März, April, Juli, August, November.',
        },
        {
          kind: 'single',
          title: 'German Open 2026 in Köln: Welche Messe nebenan hat sich das Team auch angesehen?',
          time: 20,
          options: [{ text: 'didacta', correct: true }, { text: 'gamescom' }, { text: 'Hannover Messe' }, { text: 'IdeenExpo' }],
          note: 'Die Bildungsmesse didacta. Bildungsauftrag erfüllt.',
        },
        {
          kind: 'single',
          title: 'Welcher Sponsor hat die luhbots schon zu seiner Weihnachtsfeier eingeladen?',
          time: 20,
          options: [
            { text: 'Vision Lasertechnik', correct: true },
            { text: 'maxon' },
            { text: 'igus' },
            { text: 'Würth Elektronik' },
          ],
          note: 'Danke an alle Partner!',
        },
        {
          kind: 'multiple',
          title: 'Wunschzettel-Check: Wer steht schon auf der Partnerseite der luhbots?',
          time: 25,
          options: [{ text: 'maxon', correct: true }, { text: 'igus', correct: true }, { text: 'AISLER', correct: true }, { text: 'LEGO' }],
          note: 'LEGO fehlt noch. Vielleicht liegt es ja unterm Baum.',
        },
        {
          kind: 'single',
          title: 'Und was steht auf dem Wunschzettel für die RoboCup 2027 in Nürnberg?',
          time: 20,
          options: [
            { text: 'Ein Podiumsplatz', correct: true },
            { text: 'Der Weltmeistertitel' },
            { text: 'Ein Sieg gegen die TIGERs' },
            { text: 'Mehr Taxifahrten' },
          ],
          note: '17. bis 21. Juni 2027. Frohe Botnachten!',
        },
      ],
    },
  ],
}
