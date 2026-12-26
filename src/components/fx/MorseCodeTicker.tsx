const MORSE: Record<string, string> = {
  A: '·−', B: '−···', C: '−·−·', D: '−··', E: '·', F: '··−·', G: '−−·', H: '····', I: '··', J: '·−−−',
  K: '−·−', L: '·−··', M: '−−', N: '−·', O: '−−−', P: '·−−·', Q: '−−·−', R: '·−·', S: '···', T: '−',
  U: '··−', V: '···−', W: '·−−', X: '−··−', Y: '−·−−', Z: '−−··',
};

// Spells a line in Morse code, with a gap between letters and a stroke between words.
const toMorse = (line: string) =>
  line
    .toUpperCase()
    .split(' ')
    .map((word) => Array.from(word).map((letter) => MORSE[letter] ?? '').join(' '))
    .join('   /   ');

// A strip of telegraph tape: call signs and their Morse code, running for ever. Decorative, so it is painted and not written. The
// style sheet runs it (`.morse-track`): the browser then slides one finished strip by itself, where a script would have to move it in
// every frame of the visit, in sight or not.
export default function MorseCodeTicker({ messages }: { messages: string[] }) {
  const line = messages.map((message) => `${message}  ·  ${toMorse(message)}   ★   `).join('');
  return (
    <div className="morse-ticker no-print" aria-hidden="true">
      <div className="morse-track">
        <span data-glyphs={line} />
        <span data-glyphs={line} />
      </div>
    </div>
  );
}
