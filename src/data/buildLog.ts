/**
 * The finished robot, part by part. Each part stands for a piece of the creature's body.
 * Photos and videos live in src/data/media.ts.
 */

/** Parts are "working" once they do their job in the robot. */
export type ComponentStatus = 'working' | 'in-progress' | 'planned';

export interface BuildComponent {
  id: 'pi' | 'mic' | 'speaker' | 'mind' | 'heart' | 'button' | 'chassis' | 'driver' | 'battery' | 'body';
  /** The part of the creature's body this component stands for. */
  metaphor: string;
  /** The real hardware (or service). */
  name: string;
  role: string;
  status: ComponentStatus;
}

export const buildComponents: BuildComponent[] = [
  {
    id: 'pi',
    metaphor: 'Brain',
    name: 'Raspberry Pi 5',
    role: 'Records the question, sends it to the server, and plays his reply.',
    status: 'working',
  },
  {
    id: 'mic',
    metaphor: 'Ears',
    name: 'USB microphone',
    role: 'Hears the visitor’s question.',
    status: 'working',
  },
  {
    id: 'speaker',
    metaphor: 'Voice',
    name: 'Waveshare USB sound card + 2 speakers',
    role: 'Speaks his reply out loud.',
    status: 'working',
  },
  {
    id: 'mind',
    metaphor: 'Mind',
    name: 'Google Gemini',
    role: 'Answers as Shelley’s creature, through my secure server.',
    status: 'working',
  },
  {
    id: 'heart',
    metaphor: 'Heart',
    name: 'Green LED',
    role: 'Glows while he listens and blinks while he thinks.',
    status: 'working',
  },
  {
    id: 'button',
    metaphor: 'Push-to-talk',
    name: 'Push button',
    role: 'Hold it to speak to him. Let go, and he answers.',
    status: 'working',
  },
  {
    id: 'chassis',
    metaphor: 'Legs',
    name: '2-wheel chassis with 2 motors',
    role: 'Carries him across the room.',
    status: 'working',
  },
  {
    id: 'driver',
    metaphor: 'Muscles',
    name: 'L293D motor driver + Arduino UNO',
    role: 'Turns the motors, driven with an IR remote.',
    status: 'working',
  },
  {
    id: 'battery',
    metaphor: 'Spark',
    name: 'Power bank + 4×AA batteries',
    role: 'The power bank runs the Pi and Arduino; the AA batteries run the motors.',
    status: 'working',
  },
  {
    id: 'body',
    metaphor: 'Skin',
    name: '“Patchwork Frankenstein” Funko POP!',
    role: 'Holding a daisy, on a two-level green body.',
    status: 'working',
  },
];

export const componentStatusLabels: Record<ComponentStatus, string> = {
  working: 'Working',
  'in-progress': 'In progress',
  planned: 'Planned',
};
