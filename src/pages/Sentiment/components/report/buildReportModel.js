import { DECK_COLORS as C, DECK_TONE_COLORS as TONE_COLORS, clampText, formatCompact, formatFull } from './reportTheme';
import { toneOf } from '../../../../utils/sentimentHelpers';

// Turns the board's raw API payloads into the Sentiment Intelligence slide deck.
//
// Every figure is counted from the item list the board already holds, so the deck
// can say "7 of 17 items" rather than quoting a rounded share. Slide headlines and
// takeaways are generated from those counts too: the deck leads with numbers and
// keeps prose to one sentence per slide.

const SMALL_SAMPLE = 30;
const DAY = 86_400_000;

export const TONES = ['positive', 'neutral', 'negative'];
export const TONE_LABEL = { positive: 'Positive', neutral: 'Neutral', negative: 'Negative' };

export const CHANNELS = [
    { type: 'News', key: 'news_sentiment', label: 'Online news', group: 'news', color: C.blue },
    { type: 'Twitter', key: 'twitter_sentiment', label: 'X', group: 'social', color: C.orange },
    { type: 'Youtube', key: 'youtube_sentiment', label: 'YouTube', group: 'social', color: C.brown },
    { type: 'Linkedin', key: 'linkedin_sentiment', label: 'LinkedIn', group: 'social', color: C.magenta },
];
const CHANNEL_BY_TYPE = Object.fromEntries(CHANNELS.map((channel) => [channel.type, channel]));

// Words that top a frequency count but say nothing about the story. Includes the
// French articles that appear in Francophone African coverage.
const STOP_WORDS = new Set([
    'the', 'and', 'for', 'that', 'this', 'with', 'from', 'have', 'has', 'had', 'was', 'were', 'are',
    'you', 'your', 'they', 'their', 'there', 'about', 'into', 'than', 'then', 'them', 'will', 'would',
    'been', 'being', 'said', 'says', 'more', 'most', 'some', 'such', 'over', 'after', 'also', 'when',
    'what', 'which', 'who', 'how', 'its', 'his', 'her', 'our', 'out', 'not', 'but', 'all', 'can',
    'new', 'one', 'two', 'now', 'get', 'got', 'just', 'like', 'make', 'made', 'via', 'amp', 'https',
    'http', 'www', 'com', 'today', 'news', 'video', 'watch', 'read', 'here', 'year', 'years', 'week',
    'les', 'des', 'une', 'pour', 'dans', 'par', 'sur', 'avec', 'est', 'qui', 'que', 'aux', 'son', 'ses',
    'plc', 'ltd', 'limited', 'inc', 'company', 'group',
]);

// Location fields that name a region rather than a country cannot place an item.
const REGIONAL = new Set([
    'africa', 'europe', 'asia', 'global', 'worldwide', 'international', 'world', 'middle east',
    'north america', 'south america', 'latin america', 'west africa', 'east africa', 'southern africa',
    'central africa', 'north africa', 'sub-saharan africa', 'unknown',
]);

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

// Fallback split for a brand with no per-item scores at all: the same derivation the
// dashboard uses, so the deck and the screen agree. Shares only, no counts.
const splitFromAverage = (score = 0) => {
    if (score > 0.1) {
        const positive = Math.round(((score + 1) / 2) * 100);
        return { positive, neutral: 100 - positive, negative: 0 };
    }
    if (score < -0.1) {
        const negative = Math.round(((-score + 1) / 2) * 100);
        return { positive: 0, neutral: 100 - negative, negative };
    }
    return { positive: 0, neutral: 100, negative: 0 };
};

// ---------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------

const buildTone = (mentions, summary) => {
    const counts = countTones(mentions);
    if (counts.scored > 0) {
        const pct = Object.fromEntries(TONES.map((tone) => [tone, share(counts[tone], counts.scored)]));
        return { ...counts, base: counts.scored, pct, net: pct.positive - pct.negative, dominant: dominantOf(counts), hasCounts: true };
    }
    const pct = splitFromAverage(summary?.average_score || 0);
    return {
        ...counts,
        positive: null,
        neutral: null,
        negative: null,
        base: 0,
        pct,
        net: pct.positive - pct.negative,
        dominant: dominantOf(pct),
        hasCounts: false,
    };
};

const buildChannels = (mentions, summary) => CHANNELS.map((channel) => {
    const items = mentions.filter((mention) => mention.type === channel.type);
    return {
        ...channel,
        items: items.length,
        tones: countTones(items),
        views: sumBy(items, (m) => m.views),
        likes: sumBy(items, (m) => m.likes),
        comments: sumBy(items, (m) => m.comments),
        engagement: sumBy(items, (m) => m.engagement),
        reported: summary?.[channel.key]?.mentions || 0,
    };
});

const buildGroups = (mentions) => {
    const news = mentions.filter((m) => CHANNEL_BY_TYPE[m.type]?.group === 'news');
    const social = mentions.filter((m) => CHANNEL_BY_TYPE[m.type]?.group === 'social');
    const shape = (key, label, color, items) => ({
        key,
        label,
        color,
        items: items.length,
        tones: countTones(items),
        views: sumBy(items, (m) => m.views),
        likes: sumBy(items, (m) => m.likes),
        comments: sumBy(items, (m) => m.comments),
    });
    return {
        news: shape('news', 'Online news', C.blue, news),
        social: shape('social', 'Social media', C.orange, social),
    };
};

const countryOf = (location) => {
    if (!location) return null;
    const parts = String(location).split(',').map((part) => part.trim()).filter(Boolean);
    const country = parts[parts.length - 1];
    return country && !REGIONAL.has(country.toLowerCase()) ? country : null;
};

const buildGeography = (mentions, summary, getLocationName) => {
    const counts = new Map();
    mentions.forEach((mention) => {
        const country = countryOf(mention.location);
        if (country) counts.set(country, (counts.get(country) || 0) + 1);
    });

    let basis = 'items';
    // No item carried a location: fall back to the API's news location roll-up.
    if (counts.size === 0) {
        const regions = summary?.location_sentiments?.news || summary?.country_sentiments?.news || {};
        if (!Array.isArray(regions)) {
            Object.entries(regions).forEach(([name, data]) => {
                const label = getLocationName ? getLocationName(name) : name;
                if (!label || REGIONAL.has(String(label).toLowerCase()) || !data?.mentions) return;
                counts.set(label, (counts.get(label) || 0) + data.mentions);
            });
            if (counts.size > 0) basis = 'news-regions';
        }
    }

    const ranked = [...counts.entries()].map(([name, items]) => ({ name, items })).sort((a, b) => b.items - a.items);
    const tagged = sumBy(ranked, (row) => row.items);
    const total = Math.max(mentions.length, tagged);
    const top = ranked.slice(0, 4);
    const rest = ranked.slice(4);
    const rows = rest.length > 0
        ? [...top, { name: `${rest.length} other ${rest.length === 1 ? 'country' : 'countries'}`, items: sumBy(rest, (r) => r.items) }]
        : top;

    return {
        rows,
        countries: ranked.length,
        tagged,
        unknown: Math.max(0, total - tagged),
        total,
        basis,
    };
};

const buildPublishers = (mentions) => {
    const news = mentions.filter((m) => m.type === 'News');
    const counts = new Map();
    news.forEach((mention) => {
        const host = hostOf(mention.url);
        if (host) counts.set(host, (counts.get(host) || 0) + 1);
    });
    const ranked = [...counts.entries()].map(([name, items]) => ({ name, items })).sort((a, b) => b.items - a.items);
    return { top: ranked.slice(0, 5), unique: ranked.length, base: news.length };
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

const tokenize = (text) => (String(text || '').toLowerCase().match(/\p{L}[\p{L}\p{N}'’-]*/gu) || [])
    .map((word) => word.replace(/['’]s$/, '').replace(/['’-]+$/, ''));

// Most repeated terms across item headlines, counted once per item, coloured by the
// tone most of their items carry.
export const buildTerms = (mentions, brandNames) => {
    const excluded = new Set(brandNames.flatMap((name) => tokenize(name)));
    const termItems = new Map();

    mentions.forEach((mention) => {
        const words = new Set(tokenize(mention.title).filter((word) =>
            word.length >= 3 && !STOP_WORDS.has(word) && !excluded.has(word) && !/^\d/.test(word)
        ));
        words.forEach((word) => {
            if (!termItems.has(word)) termItems.set(word, []);
            termItems.get(word).push(mention);
        });
    });

    const ranked = [...termItems.entries()]
        .map(([text, items]) => ({ text, count: items.length, tones: countTones(items) }))
        .sort((a, b) => (b.count - a.count) || a.text.localeCompare(b.text))
        .slice(0, 14);

    const max = Math.max(1, ...ranked.map((t) => t.count));
    const min = Math.min(max, ...ranked.map((t) => t.count));

    return ranked.map((term) => {
        const tone = term.tones.scored > 0 ? dominantOf(term.tones) : null;
        const cased = displayCase(term.text, mentions);
        return {
            text: cased === cased.toUpperCase() ? cased : term.text,
            count: term.count,
            tone,
            color: tone ? TONE_COLORS[tone] : C.faint,
            size: Math.round(16 + (max === min ? 8 : ((term.count - min) / (max - min)) * 22)),
        };
    });
};

// The spelling a word most often has in the headlines: keeps COTCO and PDMR in
// capitals and "Bini a Warak" as written, instead of forcing title case.
const displayCase = (phrase, mentions) => {
    const pattern = new RegExp(phrase.split(/\s+/).map(escapeRegExp).join('\\s+'), 'giu');
    const forms = new Map();
    mentions.forEach((m) => (String(m.title || '').match(pattern) || []).forEach((form) => forms.set(form, (forms.get(form) || 0) + 1)));
    const best = [...forms.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (best && best !== best.toLowerCase()) return best;
    return phrase.charAt(0).toUpperCase() + phrase.slice(1);
};

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The platform's own keywords, re-counted against item text so each carries a real
// item count and positive share. An item can match several themes.
export const buildThemes = (topWords, mentions, terms) => {
    const words = new Set();
    Object.values(topWords || {}).forEach((channel) => {
        ['positive', 'negative'].forEach((tone) => {
            (channel?.[tone] || []).forEach((word) => {
                const clean = String(word || '').toLowerCase().trim();
                if (clean.length >= 3 && !STOP_WORDS.has(clean)) words.add(clean);
            });
        });
    });

    const corpus = mentions.map((m) => ({ text: `${m.title || ''} ${m.description || ''}`.toLowerCase(), mention: m }));
    const measured = [...words].map((word) => {
        const pattern = new RegExp(`(^|[^\\p{L}])${escapeRegExp(word)}($|[^\\p{L}])`, 'u');
        const items = corpus.filter((entry) => pattern.test(entry.text)).map((entry) => entry.mention);
        return { label: word, items: items.length, tones: countTones(items), matches: items };
    }).filter((theme) => theme.items > 0);

    const source = measured.length > 0 ? 'keywords' : 'terms';
    const themes = measured.length > 0
        ? measured.sort((a, b) => b.items - a.items)
        : terms.map((term) => ({ label: term.text, items: term.count, tones: null }));

    return {
        source,
        rows: themes.slice(0, 5).map((theme) => ({
            label: displayCase(theme.label, mentions),
            items: theme.items,
            tones: theme.tones || null,
            // The items that carry the theme, for editions that drill into them.
            matches: theme.matches || [],
            positivePct: theme.tones && theme.tones.scored > 0 ? share(theme.tones.positive, theme.tones.scored) : null,
            // One hue: the bars encode volume only, and a tone colour here would be misread.
            color: C.blue,
        })),
    };
};

export const describeItem = (mention) => {
    const channel = CHANNEL_BY_TYPE[mention.type];
    return {
        title: mention.title,
        channel: channel?.label || mention.type,
        isNews: mention.type === 'News',
        channelColor: channel?.color || C.faint,
        source: mention.type === 'News' ? (hostOf(mention.url) || 'News') : channel?.label || mention.type,
        date: validDate(mention.publishedAt)
            ? new Date(mention.publishedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
            : '—',
        tone: toneOfMention(mention),
        views: mention.views || 0,
        likes: mention.likes || 0,
        comments: mention.comments || 0,
        engagement: mention.engagement || 0,
        url: mention.url,
    };
};

// Visibility first: news sites expose no likes or comments, so ranking on actions
// would bury every article beneath any social post with a single like.
export const byImpact = (a, b) => (b.views - a.views) || (b.engagement - a.engagement);
export const byActions = (a, b) => (b.engagement - a.engagement) || (b.views - a.views);

const buildCompetitors = (brandNames, summaries, mentionsByBrand, colorAt) => {
    const rows = brandNames.map((name, index) => {
        const mentions = mentionsByBrand[index] || [];
        const tone = buildTone(mentions, summaries[index]?.summary || {});
        return {
            name,
            color: colorAt(index),
            items: mentions.length,
            tones: countTones(mentions),
            positivePct: tone.pct.positive,
            negativePct: tone.pct.negative,
            net: tone.net,
            engagement: sumBy(mentions, (m) => m.engagement),
            views: sumBy(mentions, (m) => m.views),
        };
    });
    const total = sumBy(rows, (row) => row.items);
    return rows.map((row) => ({ ...row, sov: share(row.items, total) }));
};

// ---------------------------------------------------------------------------
// Headlines, takeaways and priorities - one sentence each, all from the counts
// ---------------------------------------------------------------------------

const buildCopy = ({ brand, tone, channels, groups, geography, publishers, trend, themes, topItems, topSocial, isComparison, competitors }) => {
    const name = clampText(brand, 28);
    const total = tone.total;
    const { news, social } = groups;
    const dominantLabel = TONE_LABEL[tone.dominant].toLowerCase();
    const dominantCount = tone.hasCounts ? tone[tone.dominant] : null;
    const smallSample = total > 0 && total < SMALL_SAMPLE;

    const positiveLeader = news.tones.positive >= social.tones.positive ? news : social;
    const positiveFromLeader = positiveLeader.tones.positive;
    const channelsByPositive = [...channels].sort((a, b) => b.tones.positive - a.tones.positive);
    const topPositiveChannel = channelsByPositive[0];
    const topVolumeChannel = [...channels].sort((a, b) => b.items - a.items)[0];
    const negativeChannel = [...channels].sort((a, b) => b.tones.negative - a.tones.negative)[0];
    const topTheme = themes.rows[0];

    const socialDominant = dominantOf(social.tones);
    const newsDominant = dominantOf(news.tones);

    // Cover verdict: two or three short factual sentences.
    const verdictParts = [];
    if (tone.hasCounts) {
        verdictParts.push(`${TONE_LABEL[tone.dominant]} coverage led with ${dominantCount} of ${tone.base} scored items.`);
        if (tone.positive > 0) {
            verdictParts.push(`${positiveFromLeader} of ${tone.positive} positive items came from ${positiveLeader.label.toLowerCase()}.`);
        }
        verdictParts.push(tone.negative > 0
            ? `${tone.negative} negative ${tone.negative === 1 ? 'item was' : 'items were'} recorded, most on ${negativeChannel.label}.`
            : 'No negative items were recorded.');
    } else {
        verdictParts.push(`No item-level scores were returned; the split shown is derived from the average sentiment score.`);
    }

    const titles = {
        brief: tone.hasCounts && tone.positive > 0
            ? `${positiveLeader.label} drove most of ${name}’s positive coverage`
            : `${name}’s coverage was mostly ${dominantLabel}`,
        tone: tone.hasCounts
            ? `${dominantCount} of ${name}’s ${tone.base} scored mentions were ${dominantLabel}`
            : `${name}’s coverage was mostly ${dominantLabel}`,
        channels: tone.hasCounts && tone.positive > 0
            ? `${topPositiveChannel.tones.positive} of ${name}’s ${tone.positive} positive mentions came from ${topPositiveChannel.label.toLowerCase() === 'x' ? 'X' : topPositiveChannel.label.toLowerCase()}`
            : `${topVolumeChannel.label} carried ${topVolumeChannel.items} of ${total} mentions`,
        geography: share(geography.tagged, geography.total) < 50
            ? `Only ${geography.tagged} of ${geography.total} mentions had usable country tags`
            : `${geography.rows[0]?.name || 'One market'} led tagged coverage with ${geography.rows[0]?.items || 0} of ${geography.tagged} items`,
        trend: trend.peak
            ? `${trend.peak.isFirst && trend.granularity === 'week' ? 'The first week' : trend.peak.label} accounted for ${trend.peak.total} of ${total} mentions`
            : 'No dated items in this period',
        narrative: topTheme
            ? `“${topTheme.label}” led with ${topTheme.items} of ${total} mentions`
            : 'No repeated themes in this period',
        content: topItems[0]
            ? `The most-viewed item drew ${formatViews(topItems[0].views)} views`
            : 'No recorded engagement in this period',
        competition: isComparison
            ? (() => {
                const bySov = [...competitors].sort((a, b) => b.sov - a.sov)[0];
                const byNet = [...competitors].sort((a, b) => b.net - a.net)[0];
                return bySov.name === byNet.name
                    ? `${clampText(bySov.name, 24)} led both share of voice and net tone`
                    : `${clampText(bySov.name, 24)} led share of voice; ${clampText(byNet.name, 24)} led net tone`;
            })()
            : '',
    };

    const briefVerdict = {
        headline: tone.hasCounts && tone.positive > 0
            ? `Positive coverage came mainly from ${positiveLeader.key === 'news' ? 'news' : 'social'}`
            : `Coverage was mostly ${dominantLabel}`,
        body: [
            !tone.hasCounts ? 'No item-level tone scores were returned, so shares come from the average sentiment score.' : '',
            !tone.hasCounts ? '' : news.tones.scored > 0 ? `${news.tones[newsDominant]} of ${news.tones.scored} scored online articles were coded ${newsDominant}.` : news.items > 0 ? 'No online news item carried a tone score.' : 'No online news items were matched.',
            !tone.hasCounts ? '' : social.tones.scored > 0 ? `${social.tones[socialDominant]} of ${social.tones.scored} scored social items were ${socialDominant}.` : social.items > 0 ? 'No social item carried a tone score.' : 'No social items were matched.',
            smallSample ? `${total} items cannot support a claim of widespread opinion.` : '',
        ].filter(Boolean).join(' '),
    };

    const takeaways = {
        tone: `${social.items > news.items ? 'Social' : 'Online news'} supplied ${Math.max(social.items, news.items)} of ${total} mentions. Net tone was ${signed1(tone.net)} pp.`,
        channels: `Across the ${social.items} social items, ${formatFull(social.likes)} likes and ${formatFull(social.comments)} comments were recorded on ${formatViews(social.views)} views.`,
        geography: `${geography.tagged} of ${geography.total} items (${pct1(geography.tagged, geography.total)}) carry a usable country tag${publishers.top[0] ? `; ${publishers.top[0].name} supplied ${publishers.top[0].items} of ${publishers.base} articles` : ''}.`,
        trend: trend.peak
            ? `Busiest ${trend.granularity}: ${trend.peak.label} with ${trend.peak.total} items (${pct1(trend.peak.total, total)}). Read the topic mix, not small swings in tone between ${trend.granularity}s.`
            : 'No dated items to plot.',
        narrative: themes.rows.length > 1
            ? `${themes.rows[0].items === themes.rows[1].items
                ? `“${themes.rows[0].label}” and “${themes.rows[1].label}” each appear in ${themes.rows[0].items} items.`
                : `“${themes.rows[0].label}” appears in ${themes.rows[0].items} items, “${themes.rows[1].label}” in ${themes.rows[1].items}.`} An item can carry more than one theme.`
            : 'Themes are counted from item headlines and snippets.',
        content: (() => {
            const negatives = topItems.filter((item) => item.tone === 'negative').length;
            const social = topSocial ? ` Top social item by actions: ${topSocial.channel}, ${formatViews(topSocial.views)} views and ${formatFull(topSocial.engagement)} actions.` : '';
            return `Ranked by recorded views. ${negatives > 0 ? `${negatives} of ${topItems.length} carry a negative label.` : `None of the ${topItems.length} carries a negative label.`}${social}`;
        })(),
        competition: isComparison
            ? `Share of voice is each brand’s share of the ${sumBy(competitors, (c) => c.items)} items retrieved across the set.`
            : '',
    };

    // Priorities: each tied to one figure, shown as a chip beside it.
    const priorities = [];
    const newsPos = share(news.tones.positive, news.tones.scored);
    const socialPos = share(social.tones.positive, social.tones.scored);
    if (news.tones.scored > 0 && social.tones.scored > 0 && Math.abs(newsPos - socialPos) >= 15) {
        priorities.push({
            title: 'Read news and social tone separately',
            body: `${newsPos > socialPos ? 'News' : 'Social'} runs ${Math.abs(newsPos - socialPos).toFixed(1)} pp more positive. A blended score hides the gap.`,
            metric: `News ${newsPos.toFixed(1)}% · Social ${socialPos.toFixed(1)}% positive`,
            color: C.blue,
        });
    }
    priorities.push(!tone.hasCounts ? null : tone.negative > 0
        ? {
            title: `Review the ${tone.negative} negative ${tone.negative === 1 ? 'item' : 'items'}`,
            body: `${negativeChannel.label} holds the most. Route each to its issue owner and keep the original post.`,
            metric: `${negativeChannel.tones.negative} on ${negativeChannel.label}`,
            color: C.red,
        }
        : {
            title: 'Keep issue tracking on, even at zero negatives',
            body: 'Neutral coverage can still flag procedural or legal developments.',
            metric: '0 negative items',
            color: C.red,
        });
    if (topTheme) {
        priorities.push({
            title: `Track “${clampText(topTheme.label, 26)}” as its own stream`,
            body: 'Follow the leading theme separately so a shift in its tone is caught early.',
            metric: `${topTheme.items} items · ${topTheme.positivePct === null ? 'unscored' : `${topTheme.positivePct.toFixed(0)}% positive`}`,
            color: C.green,
        });
    }
    if (topSocial) {
        priorities.push({
            title: 'Build on the best-performing social post',
            body: `Turn the ${topSocial.channel} post into short, shareable formats and track actions by platform.`,
            metric: `${formatViews(topSocial.views)} views · ${formatFull(topSocial.engagement)} actions`,
            color: C.orange,
        });
    } else {
        priorities.push({
            title: 'Open a social channel for the brand',
            body: 'No social items matched in this period, so there is no audience response to measure.',
            metric: '0 social items',
            color: C.orange,
        });
    }
    if (share(geography.tagged, geography.total) < 50) {
        priorities.push({
            title: 'Improve location metadata',
            body: 'Most items carry no usable country tag, so regional reads are not yet reliable.',
            metric: `${pct1(geography.tagged, geography.total)} tagged`,
            color: C.purple,
        });
    }

    return {
        verdict: verdictParts.join(' '),
        briefVerdict,
        titles,
        takeaways,
        priorities: priorities.filter(Boolean).slice(0, 4),
        smallSample,
    };
};

// ---------------------------------------------------------------------------

export const buildReportModel = ({
    brands: brandNames = [],
    summaries = [],
    mentionsByBrand = [],
    startDate,
    endDate,
    colorAt = () => C.green,
    getLocationName,
}) => {
    const brand = brandNames[0] || '—';
    const mentions = mentionsByBrand[0] || [];
    const summary = summaries[0]?.summary || {};

    const tone = buildTone(mentions, summary);
    const channels = buildChannels(mentions, summary);
    const groups = buildGroups(mentions);
    const geography = buildGeography(mentions, summaries[0], getLocationName);
    const publishers = buildPublishers(mentions);
    const trend = buildTrend(mentions, startDate, endDate);
    const terms = buildTerms(mentions, brandNames);
    const themes = buildThemes(summaries[0]?.top_words, mentions, terms);
    const topItems = [...mentions].sort(byImpact).slice(0, 6).map(describeItem);
    const socialItems = mentions.filter((m) => CHANNEL_BY_TYPE[m.type]?.group === 'social').sort(byActions);
    const topSocial = socialItems[0] ? describeItem(socialItems[0]) : null;
    const isComparison = brandNames.length > 1;
    const competitors = isComparison ? buildCompetitors(brandNames, summaries, mentionsByBrand, colorAt) : [];

    const copy = buildCopy({ brand, tone, channels, groups, geography, publishers, trend, themes, topItems, topSocial, isComparison, competitors });

    const generatedOn = new Date();
    const endsToday = validDate(endDate) && startOfDay(endDate).getTime() === startOfDay(generatedOn).getTime();
    const generatedLabel = generatedOn.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const period = {
        start: startDate,
        end: endDate,
        label: periodLabel(startDate, endDate),
        short: periodLabel(startDate, endDate, true),
        days: validDate(startDate) && validDate(endDate)
            ? Math.max(1, Math.round((startOfDay(endDate) - startOfDay(startDate)) / DAY) + 1)
            : trend.buckets.length,
    };

    return {
        brand,
        brands: brandNames,
        isComparison,
        generatedOn,
        period,
        footer: `ArabyProphet  /  ${clampText(brand, 36)}  /  Sentiment Intelligence  /  ${period.short}`,
        sourceLine: `Source: ArabyProphet platform data. Generated ${generatedLabel}.${endsToday ? ' Final day may be partial.' : ''}`,
        tone,
        channels,
        groups,
        geography,
        publishers,
        trend,
        terms,
        themes,
        topItems,
        competitors,
        copy,
        method: {
            retrieved: mentions.length,
            reported: summary.total_mentions || 0,
            scored: tone.scored,
            dated: mentions.length - trend.undated,
            located: geography.basis === 'items' ? geography.tagged : 0,
            withActions: mentions.filter((m) => (m.engagement || 0) > 0).length,
            publishers: publishers.unique,
            activeChannels: channels.filter((c) => c.items > 0).length,
            evidence: [...mentions].sort(byImpact).slice(0, 4).map(describeItem),
            views: sumBy(mentions, (m) => m.views),
            actions: sumBy(mentions, (m) => m.engagement),
        },
    };
};

export default buildReportModel;
