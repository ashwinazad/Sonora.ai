/**
 * SONORA AI — Chord & Key Transposition Utilities
 */

const PITCH_CLASSES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
];

const FLAT_TO_SHARP: Record<string, string> = {
  Db: "C#",
  Eb: "D#",
  Gb: "F#",
  Ab: "G#",
  Bb: "A#",
};

export function transposeNote(note: string, semitones: number): string {
  const normalized = FLAT_TO_SHARP[note] ?? note;
  const idx = PITCH_CLASSES.indexOf(normalized);
  if (idx === -1) return note;
  const target = ((idx + semitones) % 12 + 12) % 12;
  return PITCH_CLASSES[target];
}

export function transposeChord(chord: string, semitones: number): string {
  if (!chord || chord === "N" || semitones === 0) return chord;
  const match = chord.match(/^([A-G][#b]?)(.*)$/);
  if (!match) return chord;
  const [, root, quality] = match;
  return `${transposeNote(root, semitones)}${quality}`;
}

export function transposeKey(keyStr: string | null, semitones: number): string | null {
  if (!keyStr || semitones === 0) return keyStr;
  const parts = keyStr.split(" ");
  if (parts.length < 2) return keyStr;
  return `${transposeNote(parts[0], semitones)} ${parts.slice(1).join(" ")}`;
}
