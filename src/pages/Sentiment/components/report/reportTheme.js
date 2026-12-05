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
// Report template (client brief, December 2026)
//
// Tinted tiles with no border, a navy signal bar, a brown section eyebrow and a
// footer line. Sentiment Intelligence uses it now; the other two editions move to
// it next.
// ---------------------------------------------------------------------------

export const BRIEF_COLORS = {
    ink: '#131A2B',
    inkSoft: '#3D4859',
    muted: '#5E6878',
    faint: '#97A1AF',
    line: '#DFE5EC',
    eyebrow: '#A6500E',
    green: '#1F6A47',
    blue: '#1D5E9B',
    brown: '#A6500E',
    red: '#BF3446',
    slate: '#6B7588',
    greenTint: '#E3F0E8',
    blueTint: '#E9F0FB',
    creamTint: '#FAF0E1',
    redTint: '#FBECEC',
    slateTint: '#EEF1F6',
    panel: '#F3F4F8',
    track: '#E6EAF0',
    navy: '#131A2A',
    amber: '#F5AA55',
};

// Tone on the template: positive green, neutral slate, negative red. Every tone mark
// sits beside its count or label, so identity never rests on colour alone.
export const BRIEF_TONE_COLORS = {
    positive: BRIEF_COLORS.green,
    neutral: BRIEF_COLORS.slate,
    negative: BRIEF_COLORS.red,
    unscored: '#C9D0DA',
};

// ---------------------------------------------------------------------------
// Competitive Intelligence template (client brief, December 2026)
//
// A 16:10 page rather than 16:9: 1280 x 800 CSS px on a 338.67 x 211.67 mm PDF page.
// Green and orange stripe on top, a running header, bordered cards with a coloured
// left edge, and one colour per brand used everywhere that brand appears.
// ---------------------------------------------------------------------------

export const CI_SLIDE_WIDTH = 1280;
export const CI_SLIDE_HEIGHT = 800;
export const CI_PDF_PAGE = { width: 338.67, height: 211.67, orientation: 'landscape' };

export const CI_COLORS = {
    ink: '#0F2137',
    inkSoft: '#2E4157',
    muted: '#4D5F78',
    faint: '#8C9BAE',
    line: '#C8D5E2',
    rule: '#D5DEE8',
    navy: '#0D2038',
    blue: '#1452A0',
    green: '#0E6B47',
    brown: '#9A4206',
    orange: '#F0A020',
    crimson: '#A0294F',
    rowAlt: '#EAF1FA',
    track: '#E3EAF2',
    greenTint: '#DDF0E6',
    greenEdge: '#B9DCC8',
    creamTint: '#FDF0C5',
    creamEdge: '#E5D6A5',
    blueTint: '#DCEAFB',
    blueEdge: '#B7CFEA',
    paleBlue: '#E6EEF8',
    pinkTint: '#F8DDE7',
    pinkEdge: '#E8BFCF',
    orangeTint: '#FDE5D1',
    orangeEdge: '#EDC8A8',
};

// Lead brand first, then competitors in board order. Every brand is named beside
// its colour, so identity never rests on colour alone.
export const CI_BRAND_PALETTE = [
    { color: CI_COLORS.green, tint: CI_COLORS.greenTint, edge: CI_COLORS.greenEdge },
    { color: CI_COLORS.brown, tint: CI_COLORS.orangeTint, edge: CI_COLORS.orangeEdge },
    { color: CI_COLORS.blue, tint: CI_COLORS.blueTint, edge: CI_COLORS.blueEdge },
    { color: CI_COLORS.crimson, tint: CI_COLORS.pinkTint, edge: CI_COLORS.pinkEdge },
];

export const CI_TONE_COLORS = {
    positive: CI_COLORS.green,
    neutral: CI_COLORS.muted,
    negative: CI_COLORS.crimson,
};

// Reputation Intelligence uses the sentiment template's frame with a green and gold
// band along the top.
export const REPUTATION_STRIPE = { left: BRIEF_COLORS.green, right: '#E0A800', split: 0.72 };

// Channel identity in the coverage-mix bars, as in the template. Bars are
// direct-labelled, so X and LinkedIn sharing a blue family stays readable.
export const BRIEF_CHANNEL_COLORS = {
    News: '#F2861F',
    Twitter: '#1C88CB',
    Youtube: '#DC2E31',
    Linkedin: '#0A4F96',
};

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
