// Design tokens for the exported report decks (Sentiment, Competitive and
// Reputation Intelligence).
//
// Every deck is rendered off-screen and captured slide by slide with html2canvas, so
// values here are CSS pixels that map 1:1 onto the slide. Styling is inline rather
// than Tailwind on purpose: html2canvas resolves computed styles, and inline hex
// values are the only thing guaranteed to survive the capture identically across
// browsers.

// ---------------------------------------------------------------------------
// Slides
//
// A slide is 1280 x 720 CSS pixels and lands on a 13.333in x 7.5in PDF page, the same
// size as a widescreen presentation slide, so the ratio matches with no letterboxing.
// ---------------------------------------------------------------------------

export const SLIDE_WIDTH = 1280;
export const SLIDE_HEIGHT = 720;
export const SLIDE_PDF_PAGE = { width: 338.67, height: 190.5, orientation: 'landscape' };

export const DECK_COLORS = {
    green: '#0B7A5C',
    greenBright: '#1FA97A',
    greenSoft: '#E6F4EF',
    greenTrack: '#CFE3DC',
    blue: '#2272B4',
    purple: '#6A4C9C',
    orange: '#E8892A',
    brown: '#9A5408',
    red: '#B23A48',
    magenta: '#C2417F',
    ink: '#13253E',
    inkSoft: '#3C4B5E',
    muted: '#5B6878',
    faint: '#8A96A5',
    line: '#DCE3EA',
    surface: '#F4F7FA',
    track: '#E4EAF0',
};

// Tone colors on the deck. Neutral is a real hue rather than gray because it is
// usually the largest slice, and a gray majority reads as missing data.
export const DECK_TONE_COLORS = {
    positive: DECK_COLORS.green,
    neutral: DECK_COLORS.purple,
    negative: DECK_COLORS.red,
};

export const FONT_DECK = "'Inter', 'Helvetica Neue', Arial, sans-serif";

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

const grouped = new Intl.NumberFormat('en-US');

export const formatFull = (value) => grouped.format(Math.round(Number(value) || 0));

// Compact form for the big display numbers: 33,760 -> 33.8K, 10,130,000 -> 10.1M,
// 1,380,690,000 -> 1.38B. Precision drops as the number grows so every value stays
// roughly four characters wide and the tiles stay aligned.
const trimZeros = (text) => (text.includes('.') ? text.replace(/\.?0+$/, '') : text);

export const formatCompact = (value) => {
    const n = Number(value) || 0;
    const abs = Math.abs(n);

    const scaled = (divisor, suffix) => {
        const result = n / divisor;
        const magnitude = Math.abs(result);
        const digits = magnitude >= 100 ? 0 : magnitude >= 10 ? 1 : 2;
        return `${trimZeros(result.toFixed(digits))}${suffix}`;
    };

    if (abs >= 1_000_000_000) return scaled(1_000_000_000, 'B');
    if (abs >= 1_000_000) return scaled(1_000_000, 'M');
    if (abs >= 1_000) return scaled(1_000, 'K');
    return grouped.format(Math.round(n));
};

// Shortens text to fit a fixed number of lines in the printed layout.
//
// CSS line clamping (`-webkit-line-clamp`) cannot be used here: html2canvas lays the
// element out itself and ignores the clamp, so the full string renders and the
// surrounding `overflow: hidden` slices it through the middle of a line of glyphs.
// Trimming the string before it is rendered is the only thing both the browser and
// the capture agree on.
export const clampText = (value, maxChars) => {
    const clean = String(value || '').replace(/\s+/g, ' ').trim();
    if (clean.length <= maxChars) return clean;

    const cut = clean.slice(0, maxChars);
    const lastSpace = cut.lastIndexOf(' ');
    // Back off to a word boundary unless that would throw away most of the budget.
    const trimmed = lastSpace > maxChars * 0.6 ? cut.slice(0, lastSpace) : cut;
    return `${trimmed.replace(/[\s.,;:!?-]+$/, '')}…`;
};

// A slug safe for a downloaded filename.
export const slugify = (value) =>
    String(value || 'report')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60) || 'report';
