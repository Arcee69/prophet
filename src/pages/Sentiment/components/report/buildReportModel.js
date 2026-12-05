import { toneOf } from '../../../../utils/sentimentHelpers';
import { formatCompact, formatFull } from './reportTheme';

// Counting and date helpers shared by the three report models (Sentiment,
// Competitive and Reputation Intelligence): tone counts, shares, period labels and
// the weekly trend used for long windows.

const DAY = 86_400_000;

export const TONES = ['positive', 'neutral', 'negative'];
export const TONE_LABEL = { positive: 'Positive', neutral: 'Neutral', negative: 'Negative' };

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

export const share = (n, base) => (base > 0 ? (n / base) * 100 : 0);
export const pct1 = (n, base) => `${share(n, base).toFixed(1)}%`;
// Exact below 10,000 so a small figure is not rounded away (1,998 rather than 2K).
export const formatViews = (n) => (Math.abs(n) < 10_000 ? formatFull(n) : formatCompact(n));
export const signed1 = (value) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)}`;

export const sumBy = (items, pick) => items.reduce((total, item) => total + (Number(pick(item)) || 0), 0);
const isScored = (mention) => typeof mention.sentiment === 'number';
const toneOfMention = (mention) => (isScored(mention) ? toneOf(mention.sentiment) : null);

export const countTones = (items) => {
    const counts = { positive: 0, neutral: 0, negative: 0, unscored: 0, scored: 0, total: items.length };
    items.forEach((mention) => {
        const tone = toneOfMention(mention);
        counts[tone || 'unscored'] += 1;
    });
    counts.scored = counts.total - counts.unscored;
    return counts;
};

export const dominantOf = (counts) => TONES.reduce((best, tone) => (counts[tone] > counts[best] ? tone : best), 'neutral');

export const hostOf = (url) => {
    try {
        return new URL(url).hostname.replace(/^www\./, '');
    } catch {
        return null;
    }
};

export const startOfDay = (value) => {
    const date = new Date(value);
    date.setHours(0, 0, 0, 0);
    return date;
};
const addDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
export const validDate = (value) => value && !Number.isNaN(new Date(value).getTime());

const MONTH_SHORT = (date) => date.toLocaleDateString('en-GB', { month: 'short' });
const MONTH_LONG = (date) => date.toLocaleDateString('en-GB', { month: 'long' });

// "4 Nov", "1-7 Nov", "29 Oct-4 Nov".
const rangeLabel = (from, to) => {
    if (from.getTime() === to.getTime()) return `${from.getDate()} ${MONTH_SHORT(from)}`;
    if (from.getMonth() === to.getMonth()) return `${from.getDate()}-${to.getDate()} ${MONTH_SHORT(to)}`;
    return `${from.getDate()} ${MONTH_SHORT(from)}-${to.getDate()} ${MONTH_SHORT(to)}`;
};

// "1-29 November 2026", "28 October-3 November 2026", or the full form across years.
export const periodLabel = (start, end, short = false) => {
    if (!validDate(start) || !validDate(end)) return 'Full monitored period';
    const from = new Date(start);
    const to = new Date(end);
    const month = short ? MONTH_SHORT : MONTH_LONG;
    if (from.getFullYear() !== to.getFullYear()) {
        return `${from.getDate()} ${month(from)} ${from.getFullYear()}-${to.getDate()} ${month(to)} ${to.getFullYear()}`;
    }
    if (from.getMonth() !== to.getMonth()) {
        return `${from.getDate()} ${month(from)}-${to.getDate()} ${month(to)} ${to.getFullYear()}`;
    }
    return from.getDate() === to.getDate()
        ? `${to.getDate()} ${month(to)} ${to.getFullYear()}`
        : `${from.getDate()}-${to.getDate()} ${month(to)} ${to.getFullYear()}`;
};

// Daily buckets for a window of two weeks or less, weekly beyond that. A short
// remainder (under four days) joins the last week rather than plotting a stub week
// whose low count would read as a collapse in coverage.
export const buildTrend = (mentions, start, end) => {
    const dated = mentions.filter((m) => validDate(m.publishedAt));
    if (dated.length === 0) return { granularity: null, buckets: [], undated: mentions.length, peak: null };

    const times = dated.map((m) => new Date(m.publishedAt).getTime());
    const first = startOfDay(validDate(start) ? start : Math.min(...times));
    const last = startOfDay(validDate(end) ? end : Math.max(...times));
    const span = Math.max(1, Math.round((last - first) / DAY) + 1);

    const ranges = [];
    let granularity = 'day';
    if (span <= 14) {
        for (let day = 0; day < span; day += 1) ranges.push([day, day]);
    } else {
        granularity = 'week';
        const full = Math.floor(span / 7);
        const remainder = span - full * 7;
        for (let week = 0; week < full; week += 1) ranges.push([week * 7, week * 7 + 6]);
        if (remainder >= 4) ranges.push([full * 7, span - 1]);
        else if (remainder > 0) ranges[ranges.length - 1][1] = span - 1;
    }

    const buckets = ranges.map(([from, to]) => {
        const fromDate = addDays(first, from);
        const toDate = addDays(first, to);
        return { label: rangeLabel(fromDate, toDate), from: fromDate, to: toDate, total: 0, positive: 0, neutral: 0, negative: 0, unscored: 0 };
    });

    dated.forEach((mention) => {
        const offset = Math.min(span - 1, Math.max(0, Math.round((startOfDay(mention.publishedAt) - first) / DAY)));
        const index = ranges.findIndex(([from, to]) => offset >= from && offset <= to);
        const bucket = buckets[index];
        if (!bucket) return;
        bucket.total += 1;
        bucket[toneOfMention(mention) || 'unscored'] += 1;
    });

    const peakIndex = buckets.reduce((best, bucket, i) => (bucket.total > buckets[best].total ? i : best), 0);
    return {
        granularity,
        buckets,
        undated: mentions.length - dated.length,
        peak: { ...buckets[peakIndex], index: peakIndex, isFirst: peakIndex === 0 },
    };
};
