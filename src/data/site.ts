export interface NavItem {
  label: string;
  href: string;
  /** Short description used in the footer and mobile menu. */
  description: string;
}

export const navigation: NavItem[] = [
  { label: 'Home', href: '/', description: 'The main idea' },
  { label: 'Talk to the Creature', href: '/talk', description: 'Ask him a question' },
  { label: 'Three Versions', href: '/three-versions', description: 'Novel, film, and robot' },
  { label: 'Build Log', href: '/build-log', description: 'Building the robot' },
  { label: 'About', href: '/about', description: 'Artist statement and sources' },
];

export const site = {
  title: 'Give Him a Voice',
  tagline: 'Frankenstein’s creature, speaking for himself',
  description:
    'A project comparing Frankenstein’s creature in Mary Shelley’s novel, James Whale’s 1931 film, and a robot built to talk back.',
  thesis:
    'I think a created being’s voice decides whether people see it as human or as a monster.',
  year: 2026,
  /** Any empty value is simply left out of the page. */
  author: 'Likith Kumar Kandukuri',
  course: 'AENG 121, Professor Shannon Sutorius',
  institution: 'University at Albany',
} as const;

/** Normalises a pathname so "/about/" and "/about" compare equal. */
export function normalizePath(path: string): string {
  if (path.length > 1 && path.endsWith('/')) return path.slice(0, -1);
  return path;
}

export function isCurrentPath(href: string, pathname: string): boolean {
  return normalizePath(href) === normalizePath(pathname);
}
