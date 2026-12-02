/**
 * Works Cited, stored as structured data and formatted in MLA 9 style by
 * `formatMla` in src/lib/mla.ts.
 *
 * Only add sources you have actually read and verified. Use `missing` to record
 * details that still need to be checked; those notes are shown only in development.
 * Wrap words in *asterisks* inside a title to italicize them (e.g. a book named in an article title).
 */

export interface Contributor {
  first: string;
  last: string;
}

interface CitationBase {
  id: string;
  title: string;
  /** Fields still to verify, e.g. "editor and publisher of the assigned edition". */
  missing?: string[];
  /** Short note explaining how the source is used in the project. */
  annotation?: string;
}

export interface BookCitation extends CitationBase {
  type: 'book';
  authors: Contributor[];
  originalYear?: string;
  editors?: Contributor[];
  edition?: string;
  publisher?: string;
  year?: string;
}

/** A chapter or essay in an edited collection. */
export interface ChapterCitation extends CitationBase {
  type: 'chapter';
  authors: Contributor[];
  container: string;
  editors: Contributor[];
  publisher: string;
  year: string;
  pages?: string;
}

export interface FilmCitation extends CitationBase {
  type: 'film';
  director: Contributor;
  performers?: Contributor[];
  studio: string;
  year: string;
}

export interface ArticleCitation extends CitationBase {
  type: 'article';
  authors: Contributor[];
  container: string;
  volume?: string;
  issue?: string;
  year: string;
  pages?: string;
  doi?: string;
  url?: string;
}

export interface WebCitation extends CitationBase {
  type: 'web';
  authors?: Contributor[];
  site: string;
  publisher?: string;
  date?: string;
  url: string;
  accessed?: string;
}

export type Citation = BookCitation | ChapterCitation | FilmCitation | ArticleCitation | WebCitation;

export const worksCited: Citation[] = [
  {
    id: 'brogan-relevant',
    type: 'web',
    authors: [{ first: 'Jacob', last: 'Brogan' }],
    title: 'Why *Frankenstein* Is Still Relevant, Almost 200 Years After It Was Published',
    site: 'Slate',
    date: '3 Jan. 2017',
    url: 'www.slate.com/articles/technology/future_tense/2017/01/why_frankenstein_is_still_relevant_almost_200_years_after_it_was_published.html',
  },
  {
    id: 'brooks-godlike',
    type: 'chapter',
    authors: [{ first: 'Peter', last: 'Brooks' }],
    title: 'Godlike Science/Unhallowed Arts: Language, Nature, and Monstrosity',
    container: 'The Endurance of Frankenstein: Essays on Mary Shelley’s Novel',
    editors: [
      { first: 'George', last: 'Levine' },
      { first: 'U. C.', last: 'Knoepflmacher' },
    ],
    publisher: 'U of California P',
    year: '1979',
    pages: '205–20',
  },
  {
    id: 'whale-frankenstein',
    type: 'film',
    title: 'Frankenstein',
    director: { first: 'James', last: 'Whale' },
    performers: [
      { first: 'Colin', last: 'Clive' },
      { first: 'Boris', last: 'Karloff' },
    ],
    studio: 'Universal Pictures',
    year: '1931',
  },
  {
    id: 'lepore-strange',
    type: 'web',
    authors: [{ first: 'Jill', last: 'Lepore' }],
    title: 'The Strange and Twisted Life of ‘Frankenstein’',
    site: 'The New Yorker',
    date: '12 Feb. 2018',
    url: 'www.newyorker.com/magazine/2018/02/12/the-strange-and-twisted-life-of-frankenstein',
  },
  {
    id: 'shelley-frankenstein',
    type: 'book',
    authors: [{ first: 'Mary', last: 'Shelley' }],
    title: 'Frankenstein, or The Modern Prometheus',
    publisher: 'Puffin Books',
    year: '1994',
  },
];
