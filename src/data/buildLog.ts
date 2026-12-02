/**
 * Build log content for the physical robot.
 *
 * Only record what has actually happened. Mark everything else "planned".
 * To add an entry: append to `buildEntries` with a real ISO date (YYYY-MM-DD)
 * and set `status` honestly. Put photos in /public/build-log/ and reference
 * them as "/build-log/your-file.jpg".
 */

export type BuildStatus = 'complete' | 'in-progress' | 'planned';

export interface BuildMedia {
  type: 'image' | 'video';
  /** Path under /public, e.g. "/build-log/chassis-first-test.jpg". */
  src: string;
  /** Required: describe what the photo or video shows. */
  alt: string;
  caption?: string;
}

export interface BuildEntry {
  id: string;
  title: string;
  status: BuildStatus;
  /** ISO date (YYYY-MM-DD). Leave undefined for planned work without a date. */
  date?: string;
  category: 'Hardware' | 'Software' | 'Body' | 'Testing' | 'Exhibition';
  summary: string;
  /** Optional detail sections — fill in as the work happens. */
  notes?: string[];
  obstacles?: string[];
  lessons?: string[];
  media?: BuildMedia[];
}

export const buildEntries: BuildEntry[] = [
  {
    id: 'website-phase-1',
    title: 'Project website and conversation page',
    status: 'complete',
    date: '2026-10-22',
    category: 'Software',
    summary: 'Built this website and the Talk to the Creature page.',
  },
  {
    id: 'gather-components',
    title: 'Gather the core components',
    status: 'complete',
    date: '2026-11-29',
    category: 'Hardware',
    summary: 'Gathered the core components for the robot.',
  },
  {
    id: 'pi-audio-test',
    title: 'First listen-and-speak test',
    status: 'complete',
    date: '2026-11-30',
    category: 'Testing',
    summary: 'Tested recording a spoken question on the Pi and speaking a reply.',
  },
  {
    id: 'secure-endpoint',
    title: 'Connect a live AI voice',
    status: 'complete',
    date: '2026-11-30',
    category: 'Software',
    summary:
      'Connected the creature to Google Gemini through the site’s secure server, for both the Talk page and the robot.',
  },
  {
    id: 'chassis-motion',
    title: 'Chassis, motors, and power',
    status: 'planned',
    category: 'Hardware',
    summary: 'Wire the motor driver and battery to the two-wheel chassis, then test slow, safe movement.',
  },
  {
    id: 'stitched-body',
    title: 'Build the stitched-together body',
    status: 'planned',
    category: 'Body',
    summary:
      'Make a visibly patched body around the electronics, so people have to deal with how it looks first. Leave room for the mic and speaker.',
  },
  {
    id: 'exhibition-run',
    title: 'Full conversation rehearsal',
    status: 'planned',
    category: 'Exhibition',
    summary: 'Have people talk to the finished robot and notice whether hearing it changes how they see it.',
  },
];

/** Parts are "working" once they do their job in the robot. */
export type ComponentStatus = 'working' | 'in-progress' | 'planned';

export interface BuildComponent {
  id: 'pi' | 'mic' | 'speaker' | 'chassis' | 'driver' | 'battery' | 'body';
  name: string;
  role: string;
  /** The part of the creature's body this component stands for. */
  metaphor: string;
  status: ComponentStatus;
}

export const buildComponents: BuildComponent[] = [
  {
    id: 'pi',
    name: 'Raspberry Pi',
    role: 'The small computer that runs everything: it hears the question and plays the answer.',
    metaphor: 'Brain',
    status: 'working',
  },
  {
    id: 'mic',
    name: 'USB microphone',
    role: 'Picks up the visitor’s spoken question.',
    metaphor: 'Ears',
    status: 'working',
  },
  {
    id: 'speaker',
    name: 'Speaker',
    role: 'Plays the creature’s reply loud enough for a room.',
    metaphor: 'Voice',
    status: 'planned',
  },
  {
    id: 'chassis',
    name: 'Two-wheel chassis',
    role: 'The rolling base that carries the electronics and the body.',
    metaphor: 'Legs',
    status: 'planned',
  },
  {
    id: 'driver',
    name: 'Motor driver',
    role: 'Lets the Pi control the motors safely.',
    metaphor: 'Muscles',
    status: 'planned',
  },
  {
    id: 'battery',
    name: 'Battery pack',
    role: 'Powers it all, so the creature can move without a cable.',
    metaphor: 'Spark',
    status: 'planned',
  },
  {
    id: 'body',
    name: 'Stitched-together body',
    role: 'What people see first, before they hear him.',
    metaphor: 'Skin',
    status: 'planned',
  },
];

export const statusLabels: Record<BuildStatus, string> = {
  complete: 'Complete',
  'in-progress': 'In progress',
  planned: 'Planned',
};

export const componentStatusLabels: Record<ComponentStatus, string> = {
  working: 'Working',
  'in-progress': 'In progress',
  planned: 'Planned',
};
