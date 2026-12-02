/**
 * Lines the creature says when his live voice can't be reached (no connection,
 * a timeout, or a server error), so he never goes silent. Shared by the website
 * and /api/creature-voice; pi/robot_voice.py keeps its own copy for when the
 * robot has no internet at all.
 */
export const OFFLINE_LINES = [
  'Forgive me. The storm has scattered my words, and I cannot find them just now. Ask me again in a little while.',
  'I hear you, but my voice is far from me at this moment. Stay a while, and ask once more.',
  'Even the cottagers did not answer me at once. Give me a moment, and try your question again.',
  'My thoughts are lost somewhere in the cold. Speak to me again soon, and I will try to answer.',
  'I am still here, though my words have failed me for now. Please ask again.',
  'Something has silenced me, as the world so often did. Do not walk away yet; ask me once more.',
  'The connection that carries my voice has broken for a moment. Ask me again, and I will try to reply.',
  'I have waited a long time to be heard, and I can wait a moment longer. Please ask me again.',
] as const;

let last = -1;

/** A random offline line, never the same one twice in a row. */
export function pickOfflineLine(): string {
  let index = Math.floor(Math.random() * OFFLINE_LINES.length);
  if (index === last) index = (index + 1) % OFFLINE_LINES.length;
  last = index;
  return OFFLINE_LINES[index]!;
}
