import type { Citation, Contributor } from '../data/citations';

/** A piece of a formatted citation; italic segments render as <i>/<cite>. */
export interface CitationSegment {
  text: string;
  italic?: boolean;
}

const fullName = (c: Contributor) => `${c.first} ${c.last}`;

/** MLA 9 author element: "Last, First", "Last, First, and First Last", or "Last, First, et al." */
function authorList(authors: Contributor[]): string {
  const [first, second] = authors;
  if (!first) return '';
  const lead = `${first.last}, ${first.first}`;
  if (authors.length === 1) return lead;
  if (authors.length === 2 && second) return `${lead}, and ${fullName(second)}`;
  return `${lead}, et al`;
}

/** Joins names in running prose: "A", "A and B", "A, B, and C". */
function proseNames(people: Contributor[]): string {
  const names = people.map(fullName);
  if (names.length <= 2) return names.join(' and ');
  return `${names.slice(0, -1).join(', ')}, and ${names.at(-1)}`;
}

const endWithPeriod = (text: string) => (/[.?!]$/.test(text) ? text : `${text}.`);

/**
 * A title in quotation marks, ending in a period placed inside any closing quote
 * (“… of ‘Frankenstein.’”). Words wrapped in *asterisks* are italicized.
 */
function quotedTitle(title: string): CitationSegment[] {
  const closing = title.match(/[’”]+$/)?.[0] ?? '';
  const core = title.slice(0, title.length - closing.length);
  const text = `“${endWithPeriod(core)}${closing}”`;
  return text
    .split('*')
    .map((part, i) => (i % 2 ? { text: part, italic: true } : { text: part }))
    .filter((part) => part.text);
}

export function formatMla(entry: Citation): CitationSegment[] {
  const parts: CitationSegment[] = [];
  const push = (text: string, italic = false) => parts.push(italic ? { text, italic } : { text });

  switch (entry.type) {
    case 'book': {
      push(`${endWithPeriod(authorList(entry.authors))} `);
      push(entry.title, true);
      push('. ');
      if (entry.originalYear) push(`${entry.originalYear}. `);
      const publication = [
        entry.editors?.length ? `Edited by ${proseNames(entry.editors)}` : '',
        entry.edition ?? '',
        entry.publisher ?? '',
        entry.year ?? '',
      ].filter(Boolean);
      if (publication.length) push(`${publication.join(', ')}.`);
      break;
    }
    case 'chapter': {
      push(`${endWithPeriod(authorList(entry.authors))} `);
      parts.push(...quotedTitle(entry.title));
      push(' ');
      push(entry.container, true);
      const details = [
        `edited by ${proseNames(entry.editors)}`,
        entry.publisher,
        entry.year,
        entry.pages ? `pp. ${entry.pages}` : '',
      ].filter(Boolean);
      push(`, ${details.join(', ')}.`);
      break;
    }
    case 'film': {
      push(entry.title, true);
      push('. ');
      const people = [`Directed by ${fullName(entry.director)}`];
      if (entry.performers?.length) people.push(`performances by ${proseNames(entry.performers)}`);
      push(`${[...people, entry.studio, entry.year].join(', ')}.`);
      break;
    }
    case 'article': {
      push(`${endWithPeriod(authorList(entry.authors))} `);
      parts.push(...quotedTitle(entry.title));
      push(' ');
      push(entry.container, true);
      const details = [
        entry.volume ? `vol. ${entry.volume}` : '',
        entry.issue ? `no. ${entry.issue}` : '',
        entry.year,
        entry.pages ? `pp. ${entry.pages}` : '',
      ].filter(Boolean);
      push(`, ${details.join(', ')}.`);
      const locator = entry.doi ? `https://doi.org/${entry.doi}` : entry.url;
      if (locator) push(` ${locator}.`);
      break;
    }
    case 'web': {
      if (entry.authors?.length) push(`${endWithPeriod(authorList(entry.authors))} `);
      parts.push(...quotedTitle(entry.title));
      push(' ');
      push(entry.site, true);
      const details = [entry.publisher ?? '', entry.date ?? '', entry.url].filter(Boolean);
      push(`, ${details.join(', ')}.`);
      if (entry.accessed) push(` Accessed ${entry.accessed}.`);
      break;
    }
  }
  return parts;
}

/** MLA alphabetises by the first element, ignoring a leading article. */
function sortKey(entry: Citation): string {
  const lead =
    entry.type === 'film'
      ? entry.title
      : entry.type === 'web' && !entry.authors?.length
        ? entry.title
        : (entry.authors?.[0]?.last ?? entry.title);
  return lead.replace(/^(a|an|the)\s+/i, '').toLowerCase();
}

export function sortCitations(entries: Citation[]): Citation[] {
  return [...entries].sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
}
