import { formatLocation, getLocationName, toneOf } from './sentimentHelpers';

// Keeps a brand's sentiment data to the sources that actually name the brand.
//
// The sentiment API matches loosely, so a search for "Savannah Energy" can come
// back with stories about Savannah, Georgia, or a piece where the words only appear
// apart. Those items skew every count, the tone split, the top posts and the feed.
// A source is kept only when its title, text, description or link names the brand,
// and the API's own totals are corrected for what was left out. The board and every
// generated report read the screened payload.

// Searches often carry the legal suffix ("Savannah Energy PLC") that coverage drops.
const CORPORATE_SUFFIXES = new Set([
    'plc', 'ltd', 'limited', 'inc', 'incorporated', 'llc', 'corp', 'corporation',
    'co', 'company', 'group', 'holdings', 'sa', 'ag', 'nv', 'bv',
]);

const stripAccents = (value) => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '');

// Lower-cased words separated by single spaces; punctuation, underscores and
// hyphens all become spaces, so "savannah-energy" reads as "savannah energy".
const words = (value) => stripAccents(value).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Handles and hashtags run words together: "#SavannahEnergy" -> "Savannah Energy",
// "@NNPCLimited" -> "NNPC Limited".
const splitCamel = (value) => stripAccents(value)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');

const withoutSuffix = (phrase) => {
    const parts = phrase.split(' ');
    while (parts.length > 1 && CORPORATE_SUFFIXES.has(parts[parts.length - 1])) parts.pop();
    return parts.join(' ');
};

// A query string can echo the search itself (e.g. "?q=savannah+energy"), which says
// nothing about the page, so only the host and path are read.
const linkText = (url) => (typeof url === 'string' ? url.split(/[?#]/)[0] : '');

// The readable text of a raw API source (object or old bare-URL string) or of a
// normalised mention.
export const sourceText = (item) => {
    if (typeof item === 'string') return linkText(item);
    if (!item || typeof item !== 'object') return '';
    return [item.title, item.text, item.description, linkText(item.url)]
        .filter((part) => typeof part === 'string' && part)
        .join(' \n ');
};

// `names` are the ways the brand can be written: the search as typed and the key
// the API returned it under. Returns a predicate over a source, or null when there
// is no usable name (nothing is screened then).
export const brandMatcher = (names = []) => {
    const phrases = new Set();
    const compacts = new Set();
    let multiWord = false;

    names.filter((name) => typeof name === 'string' && name.trim()).forEach((name) => {
        [words(name), words(splitCamel(name))].forEach((phrase) => {
            const trimmed = withoutSuffix(phrase);
            if (!trimmed) return;
            phrases.add(trimmed);
            compacts.add(trimmed.replace(/ /g, ''));
        });
        if (withoutSuffix(words(name)).includes(' ')) multiWord = true;
    });
    if (phrases.size === 0) return null;

    return (item) => {
        const raw = sourceText(item);
        if (!raw) return false;
        const texts = [` ${words(raw)} `, ` ${words(splitCamel(raw))} `];
        if ([...phrases].some((phrase) => texts.some((text) => text.includes(` ${phrase} `)))) return true;

        // Words run together: "savannahenergy". In running text a multi-word name is
        // distinctive enough to accept a suffix too ("savannahenergyplc"); a single
        // word is not ("shell" must not match "shellfish").
        const tokens = texts[0].trim().split(' ');
        if (tokens.some((token) => [...compacts].some((compact) =>
            token === compact || (multiWord && compact.length >= 8 && token.startsWith(compact))))) return true;

        // Handles, hashtags and domains are where brands append a market or a word:
        // "@OPayNigeria", "@opayng", "#OPayAgents", "opayweb.com". Those accept a
        // suffix whatever the name's length.
        const tags = stripAccents(raw).match(/[@#][A-Za-z0-9_]+|[A-Za-z0-9-]+(?=\.[a-z]{2,}\b)/g) || [];
        return tags.some((tag) => {
            const compactTag = tag.toLowerCase().replace(/[^a-z0-9]/g, '');
            return [...compacts].some((compact) => compact.length >= 3 && compactTag.startsWith(compact));
        });
    };
};

// ---------------------------------------------------------------------------
// Correcting the API's aggregates
//
// The API computed its totals over every source it returned, unrelated ones
// included. Counts are corrected exactly (each left-out item was in the count).
// Averages and splits are recomputed from the kept items' own scores. Reach and the
// region roll-up lose the left-out items' recorded views and locations; how the API
// built those is not documented, so that part is a best correction. Keyword lists
// cannot be rebuilt from items and are kept as returned.
// ---------------------------------------------------------------------------

const scoreOf = (item) => (typeof item?.statistics?.sentiment === 'number' ? item.statistics.sentiment : null);
const viewsOf = (item) => {
    const value = Number(item?.statistics?.viewCount);
    return Number.isFinite(value) ? value : 0;
};
const scoresOf = (items) => items.map(scoreOf).filter((score) => score !== null);
const sum = (values) => values.reduce((total, value) => total + value, 0);
const meanOf = (items) => {
    const scores = scoresOf(items);
    return scores.length ? sum(scores) / scores.length : null;
};

// Whole-number shares of the kept scored items; neutral takes the rounding slack.
const toneSplit = (items) => {
    const scores = scoresOf(items);
    if (!scores.length) return null;
    const counts = { positive: 0, neutral: 0, negative: 0 };
    scores.forEach((score) => { counts[toneOf(score)] += 1; });
    const positive = Math.round((counts.positive / scores.length) * 100);
    const negative = Math.round((counts.negative / scores.length) * 100);
    return { positive, negative, neutral: Math.max(0, 100 - positive - negative) };
};

const REACH_KEYS = ['total_reach', 'estimated_reach', 'reach'];
const lessReach = (stats, droppedViews, keptViews) => Object.fromEntries(REACH_KEYS
    .filter((key) => typeof stats?.[key] === 'number')
    .map((key) => [key, Math.max(keptViews, stats[key] - droppedViews, 0)]));

// Per-place news roll-up ({ place: { mentions, average_score } }) without the
// left-out news items that carried that place. Assumes the place's average is over
// all its items, which holds for news (fully scored).
const lessRegions = (regions, droppedNews) => {
    if (!regions || typeof regions !== 'object' || Array.isArray(regions)) return regions;
    const byPlace = new Map();
    droppedNews.forEach((item) => {
        const place = formatLocation(item?.statistics?.location);
        if (!place) return;
        const key = place.toLowerCase();
        const entry = byPlace.get(key) || { count: 0, scores: [] };
        entry.count += 1;
        const score = scoreOf(item);
        if (score !== null) entry.scores.push(score);
        byPlace.set(key, entry);
    });
    if (byPlace.size === 0) return regions;

    return Object.fromEntries(Object.entries(regions).flatMap(([name, data]) => {
        const hit = byPlace.get(String(name).toLowerCase()) || byPlace.get(getLocationName(name).toLowerCase());
        if (!hit || typeof data?.mentions !== 'number') return [[name, data]];
        const mentions = data.mentions - hit.count;
        if (mentions <= 0) return [];
        const average = typeof data.average_score === 'number' && data.mentions - hit.scores.length > 0
            ? (data.average_score * data.mentions - sum(hit.scores)) / (data.mentions - hit.scores.length)
            : data.average_score;
        return [[name, { ...data, mentions, average_score: average }]];
    }));
};

const correctAggregates = (payload, keptBy, droppedBy) => {
    const summary = payload.summary && typeof payload.summary === 'object' ? payload.summary : null;
    const kept = Object.values(keptBy).flat();
    const dropped = Object.values(droppedBy).flat();
    const next = { ...payload };

    if (summary) {
        const corrected = { ...summary };
        if (typeof summary.total_mentions === 'number') {
            corrected.total_mentions = Math.max(0, summary.total_mentions - dropped.length);
        }
        Object.assign(corrected, lessReach(summary, sum(dropped.map(viewsOf)), sum(kept.map(viewsOf))));

        // Only recomputed when the kept items carry scores; otherwise there is
        // nothing better than the API's figure.
        const average = meanOf(kept);
        const split = toneSplit(kept);
        if (average !== null) {
            corrected.average_score = average;
            corrected.overall_sentiment = { average_score: average, ...split };
        }

        Object.entries(droppedBy).forEach(([channel, items]) => {
            const key = `${channel}_sentiment`;
            const stats = summary[key];
            if (!items.length || !stats || typeof stats !== 'object') return;
            const channelKept = keptBy[channel] || [];
            const channelAverage = meanOf(channelKept);
            corrected[key] = {
                ...stats,
                ...(typeof stats.mentions === 'number' ? { mentions: Math.max(0, stats.mentions - items.length) } : {}),
                ...(channelAverage !== null ? { average_score: channelAverage } : {}),
                ...lessReach(stats, sum(items.map(viewsOf)), sum(channelKept.map(viewsOf))),
            };
        });
        next.summary = corrected;
    }

    const droppedNews = droppedBy.news || [];
    ['location_sentiments', 'country_sentiments'].forEach((key) => {
        if (droppedNews.length && payload[key]?.news) {
            next[key] = { ...payload[key], news: lessRegions(payload[key].news, droppedNews) };
        }
    });
    return next;
};

// Returns a copy of one brand's API payload with every source list cut to the items
// that name the brand and the aggregates corrected, plus what was left out. A brand
// that lost nothing gets its payload back untouched.
export const screenSources = (payload = {}, names = []) => {
    const sources = payload?.sources;
    const isMatch = brandMatcher(names);
    const empty = { fetched: 0, kept: 0, dropped: 0, byChannel: {} };
    if (!isMatch || !sources || typeof sources !== 'object' || Array.isArray(sources)) {
        const fetched = sources && typeof sources === 'object'
            ? Object.values(sources).reduce((total, list) => total + (Array.isArray(list) ? list.length : 0), 0)
            : 0;
        return { payload, screening: { ...empty, fetched, kept: fetched } };
    }

    const screening = { ...empty };
    const keptBy = {};
    const droppedBy = {};
    Object.entries(sources).forEach(([channel, list]) => {
        if (!Array.isArray(list)) return;
        keptBy[channel] = [];
        droppedBy[channel] = [];
        list.forEach((item) => (isMatch(item) ? keptBy : droppedBy)[channel].push(item));
        screening.fetched += list.length;
        screening.kept += keptBy[channel].length;
        screening.dropped += droppedBy[channel].length;
        if (droppedBy[channel].length > 0) screening.byChannel[channel] = droppedBy[channel].length;
    });
    if (screening.dropped === 0) return { payload, screening };

    const screenedSources = Object.fromEntries(Object.entries(sources)
        .map(([channel, list]) => [channel, Array.isArray(list) ? keptBy[channel] : list]));
    return { payload: correctAggregates({ ...payload, sources: screenedSources }, keptBy, droppedBy), screening };
};
