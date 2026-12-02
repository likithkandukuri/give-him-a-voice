/**
 * The three versions of the creature. Paragraphs and notes use the wording of
 * the author's essay; MLA in-text citations are kept with each quotation.
 */

export type VersionId = 'novel' | 'film' | 'robot';

export interface CreatureVersion {
  id: VersionId;
  /** Short label, e.g. "The Novel". */
  label: string;
  year: string;
  work: string;
  credit: string;
  medium: string;
  /** One-line description of the creature's voice in this version. */
  voiceLine: string;
  /** Short paragraphs shown in this version's tab. */
  paragraphs: string[];
  /** Handwritten-style margin notes, each placed after paragraph `after` (0-based). */
  notes?: { after: number; text: string }[];
  /** Featured quotation. `cite` is the MLA in-text citation without parentheses. */
  quote: { text: string; cite?: string; speaker: string };
  /** Film only: key scenes shown as frames on a film strip. */
  frames?: { cite?: string; title: string; text: string; kind: 'bolt' | 'flower' | 'torch' }[];
  /** Status note for work that is still in progress. */
  status?: string;
}

export const versions: CreatureVersion[] = [
  {
    id: 'novel',
    label: 'The Novel',
    year: '1818',
    work: 'Frankenstein, or The Modern Prometheus',
    credit: 'Mary Shelley',
    medium: 'Book',
    voiceLine: 'He tells his story in his own words.',
    paragraphs: [
      'In the book, the creature teaches himself how to read and speak, and he tells Victor his whole story in his own words.',
      'The best example of this in the book is the old blind man, De Lacey. He tells the creature, “I am blind and cannot judge of your countenance, but there is something in your words which persuades me that you are sincere” (Shelley 169).',
      'Peter Brooks points this out too when he says, “For the Monster is eloquent” (Brooks 206). He explains that the creature knows the way people look at him is never going to help him.',
      'To be honest, this part hit me the most. As soon as the rest of the family walks in and sees him, they attack him, and his voice does not matter anymore.',
    ],
    notes: [
      { after: 0, text: 'the one thing that made him human, his voice' },
      { after: 3, text: 'That is basically embodiment.' },
    ],
    quote: {
      text: 'I was benevolent and good; misery made me a fiend.',
      cite: 'Shelley 124',
      speaker: 'The creature, to Victor',
    },
  },
  {
    id: 'film',
    label: 'The Film',
    year: '1931',
    work: 'Frankenstein',
    credit: 'Directed by James Whale · Boris Karloff as the creature',
    medium: 'Film',
    voiceLine: 'The movie takes the voice away.',
    paragraphs: [
      'The 1931 movie is even worse because it takes the voice away completely.',
      'Jill Lepore writes that the monster who was “prodigiously eloquent, learned, and persuasive in the novel” became “all but speechless, too” (Lepore).',
      'Now that I think about it, if he could talk like he does in the book, the scene by the lake might have gone completely differently.',
    ],
    quote: {
      text: 'a lurching, grunting Boris Karloff played the creature',
      cite: 'Lepore',
      speaker: 'Jill Lepore',
    },
    frames: [
      {
        cite: 'Whale 24:57',
        title: '“It’s alive! It’s alive!”',
        text: 'When Henry Frankenstein brings him to life, he is excited about the body moving, not about what the creature thinks or feels.',
        kind: 'bolt',
      },
      {
        cite: 'Whale 49:15',
        title: 'Maria by the lake',
        text: 'The only time the creature seems gentle is when he meets a little girl named Maria, and they throw flowers into the water together.',
        kind: 'flower',
      },
      {
        title: 'The torches',
        text: 'When he runs out of flowers, he throws her in too, and she drowns. He can’t explain that he didn’t mean it, so the villagers chase him like a monster.',
        kind: 'torch',
      },
    ],
  },
  {
    id: 'robot',
    label: 'The AI Robot',
    year: '2026',
    work: 'Give Him a Voice',
    credit: 'Likith Kumar Kandukuri',
    medium: 'Robot',
    voiceLine: 'It is built to talk back.',
    paragraphs: [
      'I’m making its body look stitched together on purpose, so people have to deal with how it looks first.',
      'But when you talk to it, it will talk back as the creature from the book. That is basically interface, the way a person and a made thing connect with each other.',
      'To be honest, the voice will come from AI and not a real mind.',
    ],
    quote: {
      text: 'My robot is my way of giving the creature his voice back.',
      speaker: 'Likith Kumar Kandukuri',
    },
    status: 'In progress · see the Build Log',
  },
];

export type DimensionId = 'embodiment' | 'interface' | 'voice' | 'judgment';

export interface ComparisonDimension {
  id: DimensionId;
  label: string;
  question: string;
  /** 'description' rows describe the works (and the robot's plan); 'interpretation' rows are the project's argument. */
  basis: 'description' | 'interpretation';
  entries: Record<VersionId, string>;
}

export const comparison: ComparisonDimension[] = [
  {
    id: 'embodiment',
    label: 'Embodiment',
    question: 'What do people see first?',
    basis: 'description',
    entries: {
      novel: 'A body that scares everyone',
      film: 'Flat head, bolts in his neck, slow walk',
      robot: 'A stitched-together body on wheels',
    },
  },
  {
    id: 'interface',
    label: 'Interface',
    question: 'How do people meet him?',
    basis: 'description',
    entries: {
      novel: 'Through his own words',
      film: 'Through the camera',
      robot: 'By talking to him',
    },
  },
  {
    id: 'voice',
    label: 'Voice',
    question: 'Can he speak for himself?',
    basis: 'description',
    entries: {
      novel: 'Yes: “For the Monster is eloquent” (Brooks 206)',
      film: 'No: “all but speechless, too” (Lepore)',
      robot: 'Yes, through AI',
    },
  },
  {
    id: 'judgment',
    label: 'Judgment',
    question: 'Human or monster?',
    basis: 'interpretation',
    entries: {
      novel: 'Human, until people see him',
      film: 'Monster',
      robot: 'The question the project tests',
    },
  },
];

/** "What you see" vs. "what you hear" for each version, shown as a toggle. */
export const seeHear: Record<VersionId, { see: string; hear: string }> = {
  novel: { see: 'Nothing. He is only described on the page.', hear: 'His whole story, in his own words.' },
  film: { see: 'A flat head, bolts in his neck, arms out.', hear: 'Grunts.' },
  robot: { see: 'A stitched-together body on wheels.', hear: 'The creature from the book, through AI.' },
};

/** Home page "silence to voice" strip. */
export const voiceJourney: { id: VersionId; year: string; state: string; caption: string }[] = [
  { id: 'novel', year: '1818', state: 'He speaks', caption: 'He tells Victor his whole story in his own words.' },
  { id: 'film', year: '1931', state: 'Silence', caption: 'He just grunts.' },
  { id: 'robot', year: '2026', state: 'Voice returned', caption: 'A speaker connected to AI, so it can talk back.' },
];
