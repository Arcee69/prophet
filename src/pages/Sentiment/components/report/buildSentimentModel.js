import { clampText, formatFull } from './reportTheme';
import {
    TONES,
    TONE_LABEL,
    buildTrend,
    countTones,
    dominantOf,
    formatViews,
    hostOf,
    pct1,
    periodLabel,
    share,
    signed1,
    startOfDay,
    sumBy,
    validDate,
} from './buildReportModel';
import { toneOf } from '../../../../utils/sentimentHelpers';

// Turns the board's screened items into the Sentiment Intelligence deck laid out on
// the client's report template.
//
// Every figure is counted from the main brand's items, after repeats are removed, so
// slides can say "7 of 17 items" rather than quote a rounded share. The written
// lines (signals, card findings, actions) are generated from the same counts: each
// states what the numbers show and stops there.

const DAY = 86_400_000;
const SMALL_SAMPLE = 30;
// Daily points up to about a quarter; a longer window plots weekly.
const DAILY_LIMIT = 92;

export const SENTIMENT_CHANNELS = [
    { type: 'News', label: 'Online news', group: 'news', unit: 'item', units: 'items' },
    { type: 'Twitter', label: 'X', group: 'social', unit: 'post', units: 'posts' },
    { type: 'Youtube', label: 'YouTube', group: 'social', unit: 'video', units: 'videos' },
    { type: 'Linkedin', label: 'LinkedIn', group: 'social', unit: 'post', units: 'posts' },
];
const CHANNEL_BY_TYPE = Object.fromEntries(SENTIMENT_CHANNELS.map((c) => [c.type, c]));

const STOP_WORDS = new Set([
    'the', 'and', 'for', 'that', 'this', 'with', 'from', 'have', 'has', 'had', 'was', 'were', 'are',
    'you', 'your', 'they', 'their', 'there', 'about', 'into', 'than', 'then', 'them', 'will', 'would',
    'been', 'being', 'said', 'says', 'more', 'most', 'some', 'such', 'over', 'after', 'also', 'when',
    'what', 'which', 'who', 'how', 'its', 'his', 'her', 'our', 'out', 'not', 'but', 'all', 'can',
    'new', 'one', 'two', 'now', 'get', 'got', 'just', 'like', 'make', 'made', 'via', 'amp', 'https',
    'http', 'www', 'com', 'today', 'news', 'video', 'watch', 'read', 'here', 'year', 'years', 'week',
    'its', 'it’s', 'we', 'us', 'an', 'at', 'by', 'in', 'is', 'it', 'of', 'on', 'or', 'to', 'as', 'be',
    'les', 'des', 'une', 'pour', 'dans', 'par', 'sur', 'avec', 'est', 'qui', 'que', 'aux', 'son', 'ses',
    'plc', 'ltd', 'limited', 'inc', 'company', 'group', 'click', 'link', 'full', 'story', 'latest',
    'update', 'updates', 'first', 'last', 'next', 'other', 'many', 'much', 'very', 'only', 'even',
    'could', 'should', 'may', 'might', 'must', 'these', 'those', 'while', 'where', 'because', 'rt',
]);

const CONNECTORS = new Set(['à', 'a', 'de', 'du', 'des', 'la', 'le', 'of', 'and', 'the', 'en', 'et', 'y', 'di', 'da', 'do', 'van', 'von', 'al', 'el', 'bin', 'for', 'on']);

// Location values that name a region rather than a country cannot place an item.
const REGIONAL = new Set([
    'africa', 'europe', 'asia', 'global', 'worldwide', 'international', 'world', 'middle east',
    'north america', 'south america', 'latin america', 'west africa', 'east africa', 'southern africa',
    'central africa', 'north africa', 'sub-saharan africa', 'mena', 'emea', 'gulf',
]);

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

const NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
// "Three", "12": spelled out up to ten at the start of a sentence.
const Lead = (n) => (n >= 0 && n <= 10 ? NUMBER_WORDS[n] : formatFull(n));
const plural = (n, one, many = `${one}s`) => `${formatFull(n)} ${n === 1 ? one : many}`;
const listOf = (parts) => (parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);
const quote = (text) => `“${text}”`;
const sentence = (text) => text.charAt(0).toUpperCase() + text.slice(1);

const isScored = (m) => typeof m.sentiment === 'number';
const toneOfItem = (m) => (isScored(m) ? toneOf(m.sentiment) : null);
const channelOf = (m) => CHANNEL_BY_TYPE[m.type] || { type: m.type, label: m.type, group: 'social', unit: 'item', units: 'items' };
// Channel names inside a sentence: "online news", but "X", "YouTube", "LinkedIn".
const inline = (label) => (label === 'Online news' ? 'online news' : label);

const dayLong = (date) => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
const dayShort = (date) => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

// Shares split from the average score, for a payload with no item-level scores.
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

// Tracking parameters and fragments never make two records different.
const canonicalUrl = (url) => {
    try {
        const u = new URL(url);
        const params = [...u.searchParams.entries()]
            .filter(([key]) => !/^(utm_|fbclid|gclid|ref$|s$|t$|si$)/i.test(key))
            .sort(([a], [b]) => a.localeCompare(b));
        const query = params.length ? `?${new URLSearchParams(params).toString()}` : '';
        return `${u.hostname.replace(/^www\.|^m\.|^mobile\./, '').toLowerCase()}${u.pathname.replace(/\/+$/, '')}${query}`;
    } catch {
        return String(url || '').trim().toLowerCase();
    }
};

// One record per story: a repeat URL or post id is dropped, keeping the first.
export const dedupe = (mentions) => {
    const seen = new Set();
    return mentions.filter((m) => {
        const keys = [m.id && `${m.type}:${m.id}`, m.url && canonicalUrl(m.url)].filter(Boolean);
        if (keys.some((key) => seen.has(key))) return false;
        keys.forEach((key) => seen.add(key));
        return true;
    });
};

const publisherOf = (m) => {
    if (m.type !== 'News') return `${channelOf(m).label} / ${channelOf(m).unit}`;
    return hostOf(m.url) || 'Online news';
};

// The short form of an item used on cards and in the evidence lists.
export const describe = (m) => ({
    title: m.title || m.url,
    channel: channelOf(m).label,
    type: m.type,
    source: publisherOf(m),
    date: validDate(m.publishedAt) ? dayShort(new Date(m.publishedAt)) : 'Undated',
    tone: toneOfItem(m),
    views: m.views || 0,
    actions: m.engagement || 0,
    likes: m.likes || 0,
    comments: m.comments || 0,
    url: m.url,
    note: noteOf(m),
});

// The snippet minus any repeat of the headline, for the line under a card title.
const noteOf = (m) => {
    const title = String(m.title || '').replace(/…$/, '').trim();
    let text = String(m.description || '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
    if (title && text.toLowerCase().startsWith(title.toLowerCase())) text = text.slice(title.length).replace(/^[\s.,:;–-]+/, '');
    return text;
};

// Tile figures stay exact, as in the template, until they would no longer fit.
const formatTile = (n) => (Math.abs(n) < 100_000_000 ? formatFull(n) : formatViews(n));

const byViews = (a, b) => (b.views - a.views) || (b.engagement - a.engagement);
const byActions = (a, b) => (b.engagement - a.engagement) || (b.views - a.views);

// ---------------------------------------------------------------------------
// Topics: repeated words and phrases in headlines and snippets
// ---------------------------------------------------------------------------

const wordsOf = (text) => (String(text || '')
    .replace(/https?:\/\/\S+/g, ' ')
    .match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || [])
    .map((word) => word.replace(/['’]s$/i, '').replace(/['’-]+$/, ''))
    .filter(Boolean);

// Up to three-word phrases, each counted once per item. A phrase that is nearly as
// common as its own words replaces them ("Bini à Warak" rather than "Bini" and
// "Warak"); a word inside a phrase already chosen is not listed again.
export const buildTopics = (mentions, brandNames, limit = 8) => {
    const brandSeqs = brandNames.map((name) => wordsOf(name).map((w) => w.toLowerCase())).filter((seq) => seq.length);
    // A brand's distinctive first word ("savannah", "seplat") is never a topic. Its
    // generic words are ("gas" in "gas plant" for ANOH Gas) unless they sit inside
    // the brand name itself, which breaks a phrase (see runsOf).
    const heads = new Set(brandSeqs.map((seq) => seq[0]));
    // Handles and hashtags run the name together: "savannahenergy", "savannahenergyplc".
    const compacts = brandSeqs.map((seq) => seq.join('')).filter((c) => c.length >= 4);
    const isBrand = (lower) => heads.has(lower) || compacts.some((c) => lower.includes(c));
    const isEdge = (word) => {
        const lower = word.toLowerCase();
        if (isBrand(lower) || STOP_WORDS.has(lower) || /^\d/.test(word)) return false;
        return lower.length >= 3 || (word.length >= 2 && word === word.toUpperCase());
    };
    // The middle of a three-word phrase is a content word or a short connector
    // ("Bini à Warak", "Bank of Ghana"), never filler such as "news".
    const isMiddle = (word) => {
        const lower = word.toLowerCase();
        if (/\d/.test(word) || isBrand(lower)) return false;
        return CONNECTORS.has(lower) || !STOP_WORDS.has(lower);
    };

    // Runs of words a phrase may span: split at sentence ends and wherever a brand
    // name occurs, so "Savannah Energy signs" never yields "Energy signs".
    const runsOf = (text) => String(text || '').split(/[.!?;:|•–—]\s+|\n+/).flatMap((sentence) => {
        const words = wordsOf(sentence);
        const lower = words.map((w) => w.toLowerCase());
        const cut = new Array(words.length).fill(false);
        brandSeqs.forEach((seq) => {
            for (let i = 0; i + seq.length <= lower.length; i += 1) {
                if (seq.every((w, j) => lower[i + j] === w)) seq.forEach((_, j) => { cut[i + j] = true; });
            }
        });
        const runs = [];
        let run = [];
        words.forEach((word, i) => {
            if (cut[i]) {
                if (run.length) runs.push(run);
                run = [];
            } else {
                run.push(word);
            }
        });
        if (run.length) runs.push(run);
        return runs;
    });

    const phrases = new Map();
    mentions.forEach((mention) => {
        const seen = new Map();
        [...runsOf(mention.title), ...runsOf(mention.description)].forEach((words) => {
            for (let i = 0; i < words.length; i += 1) {
                for (let n = 1; n <= 3 && i + n <= words.length; n += 1) {
                    const gram = words.slice(i, i + n);
                    if (!isEdge(gram[0]) || !isEdge(gram[gram.length - 1])) continue;
                    if (n === 3 && !isMiddle(gram[1])) continue;
                    const key = gram.join(' ').toLowerCase();
                    if (!seen.has(key)) seen.set(key, gram.join(' '));
                }
            }
        });
        seen.forEach((form, key) => {
            if (!phrases.has(key)) phrases.set(key, { key, n: key.split(' ').length, items: [], forms: new Map() });
            const entry = phrases.get(key);
            entry.items.push(mention);
            entry.forms.set(form, (entry.forms.get(form) || 0) + 1);
        });
    });

    const contains = (outer, inner) => ` ${outer} `.includes(` ${inner} `);
    // A phrase in nearly every item is boilerplate (a sign-off, a publisher line) and
    // says no more about the story than the brand name does.
    const ceiling = mentions.length >= 6 ? mentions.length * 0.7 : Infinity;
    const ranked = [...phrases.values()]
        .filter((p) => p.items.length >= 2 && p.items.length <= ceiling)
        .sort((a, b) => (b.items.length - a.items.length) || (b.n - a.n) || a.key.localeCompare(b.key));

    // A phrase already chosen hides the shorter phrases inside it that are nearly as
    // common; a longer phrase is still kept beside a broader word ("Gas plant" next
    // to "Gas"), and the broader word then goes if its phrases cover most of it.
    const picked = [];
    ranked.forEach((candidate) => {
        if (picked.length >= limit * 2) return;
        const count = candidate.items.length;
        const hidden = picked.some((p) => (contains(p.key, candidate.key) && p.items.length >= count * 0.7)
            || (p.n > 1 && contains(candidate.key, p.key)));
        if (!hidden) picked.push(candidate);
    });
    const covered = (word) => {
        const within = new Set(picked.filter((p) => p !== word && contains(p.key, word.key)).flatMap((p) => p.items));
        return within.size >= word.items.length * 0.7;
    };
    const chosen = picked.filter((p) => !covered(p)).slice(0, limit);

    return chosen.map((p) => {
        const best = [...p.forms.entries()].sort((a, b) => b[1] - a[1])[0][0];
        const label = best === best.toLowerCase() ? sentence(best) : best;
        const tones = countTones(p.items);
        return {
            label,
            items: p.items,
            count: p.items.length,
            tones,
            dominant: tones.scored > 0 ? dominantOf(tones) : null,
            positivePct: tones.scored > 0 ? share(tones.positive, tones.scored) : null,
        };
    });
};

// The topics a subset of items mentions, most common first.
const topicsIn = (items, topics) => {
    const set = new Set(items);
    return topics
        .map((topic) => ({ label: topic.label, count: topic.items.filter((m) => set.has(m)).length }))
        .filter((t) => t.count > 0)
        .sort((a, b) => b.count - a.count);
};

const topicOfItem = (item, topics) => topics.find((topic) => topic.items.includes(item)) || null;

// ---------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------

const buildTone = (mentions, summary) => {
    const counts = countTones(mentions);
    if (counts.scored > 0) {
        const pct = Object.fromEntries(TONES.map((tone) => [tone, share(counts[tone], counts.scored)]));
        return { ...counts, pct, net: pct.positive - pct.negative, dominant: dominantOf(counts), hasCounts: true };
    }
    const pct = splitFromAverage(summary?.average_score || 0);
    return { ...counts, pct, net: pct.positive - pct.negative, dominant: dominantOf(pct), hasCounts: false };
};

const buildChannels = (mentions) => SENTIMENT_CHANNELS.map((channel) => {
    const items = mentions.filter((m) => m.type === channel.type);
    return {
        ...channel,
        items,
        count: items.length,
        tones: countTones(items),
        views: sumBy(items, (m) => m.views),
        likes: sumBy(items, (m) => m.likes),
        comments: sumBy(items, (m) => m.comments),
        actions: sumBy(items, (m) => m.engagement),
    };
});

// Daily counts across the whole window, with the two busiest days explained by the
// topics and channels of their items.
const buildMovement = (mentions, start, end, topics) => {
    const dated = mentions.filter((m) => validDate(m.publishedAt));
    if (dated.length === 0) return { points: [], undated: mentions.length, peaks: [], activeDays: 0, granularity: null };

    const times = dated.map((m) => new Date(m.publishedAt).getTime());
    const first = startOfDay(validDate(start) ? start : Math.min(...times));
    const last = startOfDay(validDate(end) ? end : Math.max(...times));
    const span = Math.max(1, Math.round((last - first) / DAY) + 1);

    let points;
    let granularity = 'day';
    if (span <= DAILY_LIMIT) {
        points = Array.from({ length: span }, (_, i) => {
            const date = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i);
            return { date, label: dayShort(date), long: dayLong(date), items: [] };
        });
        dated.forEach((m) => {
            const offset = Math.round((startOfDay(m.publishedAt) - first) / DAY);
            points[Math.min(span - 1, Math.max(0, offset))].items.push(m);
        });
    } else {
        granularity = 'week';
        const weekly = buildTrend(dated, first, last);
        points = weekly.buckets.map((bucket) => ({
            date: bucket.from,
            label: dayShort(bucket.from),
            long: bucket.label,
            items: dated.filter((m) => {
                const day = startOfDay(m.publishedAt);
                return day >= bucket.from && day <= bucket.to;
            }),
        }));
    }
    points = points.map((p) => ({ ...p, total: p.items.length }));

    const peaks = points
        .map((p, index) => ({ ...p, index }))
        .filter((p) => p.total > 0)
        .sort((a, b) => (b.total - a.total) || (a.index - b.index))
        .slice(0, 2)
        .map((p, rank) => {
            const found = topicsIn(p.items, topics);
            const byChannel = SENTIMENT_CHANNELS
                .map((c) => ({ label: c.label, count: p.items.filter((m) => m.type === c.type).length }))
                .filter((c) => c.count > 0)
                .sort((a, b) => b.count - a.count);
            const [t1, t2] = found;
            const title = t1 && t2
                ? `${quote(t1.label)} and ${quote(t2.label)} ${rank === 0 ? 'drove the peak' : 'led the day'}`
                : t1
                    ? `${quote(t1.label)} ${rank === 0 ? 'drove the peak' : 'led the day'}`
                    : `${byChannel[0].label} carried ${byChannel[0].count === p.total ? 'every item' : 'most items'}`;
            const topicLine = t1
                ? `${Lead(t1.count)} ${t1.count === 1 ? 'item' : 'items'} mentioned ${t1.label}${t2 ? `; ${t2.count} mentioned ${t2.label}` : ''}.`
                : '';
            const channelLine = `${listOf(byChannel.map((c) => `${c.count} ${c.label === 'Online news' ? 'in online news' : `on ${c.label}`}`))}.`;
            return {
                index: p.index,
                short: p.label,
                long: p.long,
                count: p.total,
                topics: found.slice(0, 2).map((t) => t.label),
                when: `${p.long}  ·  ${plural(p.total, 'item')}`,
                title,
                body: [topicLine, sentence(channelLine)].filter(Boolean).join(' '),
            };
        });

    // Five evenly spaced date labels, always including the first and last point.
    const tickCount = Math.min(points.length, 5);
    const ticks = tickCount <= 1
        ? [0]
        : [...new Set(Array.from({ length: tickCount }, (_, i) => Math.round((i * (points.length - 1)) / (tickCount - 1))))];

    return {
        points,
        ticks,
        granularity,
        undated: mentions.length - dated.length,
        activeDays: points.filter((p) => p.total > 0).length,
        peaks,
        span,
    };
};

const countryOf = (location) => {
    if (!location) return { kind: 'none' };
    const parts = String(location).split(',').map((part) => part.trim()).filter(Boolean);
    const last = parts[parts.length - 1];
    if (!last || last.toLowerCase() === 'unknown') return { kind: 'none' };
    if (REGIONAL.has(last.toLowerCase())) return { kind: 'regional' };
    return { kind: 'country', name: last };
};

const withArticle = (country) => (/^(United |Netherlands|Philippines|Gambia|Bahamas|Czech Republic|Democratic Republic|Central African)/.test(country) ? `the ${country}` : country);

const buildAudience = (mentions, payload, getLocationName) => {
    const countries = new Map();
    let regional = 0;
    let none = 0;
    mentions.forEach((m) => {
        const place = countryOf(m.location);
        if (place.kind === 'country') countries.set(place.name, (countries.get(place.name) || 0) + 1);
        else if (place.kind === 'regional') regional += 1;
        else none += 1;
    });

    let basis = 'items';
    // No item carries a location: use the platform's news roll-up instead, which
    // counts news mentions per place rather than tagging items.
    if (countries.size === 0 && regional === 0) {
        const regions = payload?.location_sentiments?.news || payload?.country_sentiments?.news || {};
        if (regions && !Array.isArray(regions)) {
            Object.entries(regions).forEach(([name, data]) => {
                const label = getLocationName ? getLocationName(name) : name;
                if (!label || !data?.mentions || REGIONAL.has(String(label).toLowerCase())) return;
                countries.set(label, (countries.get(label) || 0) + data.mentions);
            });
            if (countries.size > 0) basis = 'regions';
        }
    }

    const ranked = [...countries.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => (b.count - a.count) || a.name.localeCompare(b.name));
    const tagged = sumBy(ranked, (r) => r.count);
    const top = ranked.slice(0, 5);
    const rest = ranked.slice(5);
    const rows = [
        ...top.map((r) => ({ ...r, kind: 'country' })),
        rest.length > 0 && { name: `${rest.length} other ${rest.length === 1 ? 'country' : 'countries'}`, count: sumBy(rest, (r) => r.count), kind: 'country' },
        basis === 'items' && regional > 0 && { name: 'Regional tag only', count: regional, kind: 'gap' },
        basis === 'items' && none > 0 && { name: 'No location tag', count: none, kind: 'gap' },
    ].filter(Boolean);

    const total = mentions.length;
    const named = top.slice(0, 3);
    const countryLine = named.length
        ? `${Lead(named[0].count)} ${named[0].count === 1 ? 'points' : 'point'} to ${withArticle(named[0].name)}${named.slice(1).map((r, i) => `${i === named.length - 2 ? ' and' : ','} ${r.count} to ${withArticle(r.name)}`).join('')}.`
        : '';

    const completeness = total === 0
        ? { title: 'No matched items to locate', body: 'There were no matched items in this period, so there are no location tags to read.' }
        : basis === 'regions'
        ? {
            title: `No item carried a location tag`,
            body: `The platform’s news roll-up places ${plural(tagged, 'mention')} across ${plural(ranked.length, 'country', 'countries')}. ${countryLine} These are platform estimates, not verified source locations.`,
        }
        : {
            title: `${formatFull(tagged)} of ${formatFull(total)} ${tagged === 1 ? 'has' : 'have'} a usable country tag`,
            body: tagged > 0
                ? `${countryLine} These are reported tags, not verified source locations.`
                : 'No item carried a country-level tag, so no source geography can be read from this sample.',
        };

    const gaps = [regional > 0 && `${formatFull(regional)} ${regional === 1 ? 'tag is' : 'tags are'} regional`, none > 0 && `${formatFull(none)} ${none === 1 ? 'is' : 'are'} blank`].filter(Boolean);
    const thin = basis === 'items' && total > 0 && share(tagged, total) < 50;
    const gap = thin
        ? {
            title: 'Audience distribution is unavailable',
            body: `${sentence(listOf(gaps))}. No audience ranking is defensible from these tags.`,
        }
        : {
            title: ranked[0] ? `Tagged coverage centred on ${withArticle(ranked[0].name)}` : 'Audience distribution is unavailable',
            body: ranked[0]
                ? `${withArticle(ranked[0].name)} holds ${pct1(ranked[0].count, tagged)} of tagged ${basis === 'regions' ? 'news mentions' : 'items'}. Tags describe where items were placed, not who read them.`
                : 'No location information was returned for this period.',
        };

    return { rows, tagged, regional, none, total, basis, countries: ranked.length, completeness, gap: { ...gap, body: sentence(gap.body) } };
};

// Six items worth opening: one per leading topic first, then the most visible of
// the rest, never more than two from one channel while others are available, and
// the most visible negative item whenever there is one.
const pickSources = (mentions, topics) => {
    const ranked = [...mentions].sort(byViews);
    const picked = [];
    const add = (m) => { if (m && !picked.includes(m) && picked.length < 6) picked.push(m); };
    const channelCount = (type) => picked.filter((m) => m.type === type).length;
    const channels = new Set(mentions.map((m) => m.type));

    add(ranked.find((m) => toneOfItem(m) === 'negative'));
    topics.forEach((topic) => add(ranked.find((m) => topic.items.includes(m) && !picked.includes(m) && (channels.size === 1 || channelCount(m.type) < 2))));
    ranked.forEach((m) => { if (channels.size === 1 || channelCount(m.type) < 2) add(m); });
    ranked.forEach(add);

    return picked
        .sort((a, b) => (new Date(a.publishedAt || 0) - new Date(b.publishedAt || 0)))
        .map(describe);
};

// ---------------------------------------------------------------------------
// Written findings
// ---------------------------------------------------------------------------

const buildSignals = ({ brand, tone, channels, topics, audience, social, news, contentItems, socialRanked, period }) => {
    const total = tone.total;
    const dominant = TONE_LABEL[tone.dominant].toLowerCase();
    // Two tones level at the top: say so rather than let list order pick one.
    const leaders = tone.hasCounts ? TONES.filter((t) => tone[t] === tone[tone.dominant]) : [tone.dominant];
    const lean = leaders.length > 1
        ? `Coverage split evenly between ${listOf(leaders.map((t) => TONE_LABEL[t].toLowerCase()))}`
        : `Coverage leaned ${dominant}`;
    const posLeader = [...channels].sort((a, b) => b.tones.positive - a.tones.positive)[0];
    const neuLeader = [...channels].sort((a, b) => b.tones.neutral - a.tones.neutral)[0];
    const negLeader = [...channels].sort((a, b) => b.tones.negative - a.tones.negative)[0];

    // Lead topic: the one with the most positive items. Watch topic: among topics
    // with at least two scored items, one with no positive item, most items first.
    const leadTopic = [...topics].filter((t) => t.tones.positive > 0)
        .sort((a, b) => (b.tones.positive - a.tones.positive) || (b.count - a.count))[0] || null;
    const watchTopic = [...topics].filter((t) => t !== leadTopic && t.tones.scored >= 2 && t.tones.positive === 0)
        .sort((a, b) => (b.tones.negative - a.tones.negative) || (b.count - a.count))[0] || null;
    const negativeItems = [];
    channels.forEach((c) => c.items.forEach((m) => { if (toneOfItem(m) === 'negative') negativeItems.push(m); }));
    negativeItems.sort(byViews);

    // Cover: one headline and one line of direction.
    let cover;
    if (total === 0) {
        cover = { title: 'No matched coverage in this period.', body: `No item named ${brand} in the monitored channels. Widen the date range or check the brand spelling.` };
    } else if (!tone.hasCounts) {
        cover = {
            title: `Coverage leaned ${dominant} on the average score.`,
            body: `No item-level tone labels were returned, so shares come from the platform’s average score across ${plural(total, 'item')}.`,
        };
    } else {
        const clause = tone.negative > 0
            ? `${plural(tone.negative, 'negative item')} ${tone.negative === 1 ? 'needs' : 'need'} review`
            : tone.positive > 0
                ? `${inline(posLeader.label)} carried ${posLeader.tones.positive} of ${tone.positive} positive items`
                : 'no item was coded positive';
        cover = {
            title: `${lean}; ${clause}.`,
            body: [
                leadTopic ? `Lead with verifiable ${leadTopic.label} updates (${leadTopic.tones.positive} of ${leadTopic.count} items positive).` : '',
                watchTopic ? `Keep ${watchTopic.label} updates factual: none of its ${watchTopic.count} items was coded positive.` : '',
                !leadTopic && !watchTopic && topics[0] ? `${topics[0].label} was the most repeated term, in ${plural(topics[0].count, 'item')}.` : '',
            ].filter(Boolean).join(' ') || `${plural(total, 'item')} matched across ${plural(channels.filter((c) => c.count > 0).length, 'channel')}.`,
        };
    }

    // 01A: what the labels say and what they miss.
    const topicLine = (items, verb) => {
        const [t] = topicsIn(items, topics);
        return t ? ` ${sentence(verb)} items most often mentioned ${t.label} (${t.count}).` : '';
    };
    const positiveItems = channels.flatMap((c) => c.items.filter((m) => toneOfItem(m) === 'positive'));
    const neutralItems = channels.flatMap((c) => c.items.filter((m) => toneOfItem(m) === 'neutral'));
    const otherPositive = channels.filter((c) => c !== posLeader && c.tones.positive > 0);

    const labels = {
        positive: tone.positive > 0
            ? {
                title: share(posLeader.tones.positive, tone.positive) >= 60
                    ? `Positive tone was concentrated in ${inline(posLeader.label)}`
                    : 'Positive tone was spread across channels',
                body: `${Lead(posLeader.tones.positive)} of ${posLeader.tones.scored} ${posLeader.label === 'Online news' ? 'online news items' : `${posLeader.label} ${posLeader.units}`} were tagged positive.${otherPositive.length ? ` The remaining ${tone.positive - posLeader.tones.positive === 1 ? 'positive label' : `${formatFull(tone.positive - posLeader.tones.positive)} positive labels`} came from ${listOf(otherPositive.map((c) => inline(c.label)))}.` : ''}${topicLine(positiveItems, 'positive')}`,
            }
            : { title: 'No positive-coded item in the sample', body: `None of the ${plural(tone.scored, 'scored item')} was tagged positive.` },
        neutral: tone.neutral > 0
            ? {
                title: `${formatFull(tone.neutral)} of ${formatFull(tone.scored)} items carried a neutral label`,
                body: `${Lead(neuLeader.tones.neutral)} of ${neuLeader.tones.scored} ${neuLeader.label === 'Online news' ? 'online news items' : `matched ${neuLeader.label} ${neuLeader.units}`} were tagged neutral.${topicLine(neutralItems, 'neutral')}`,
            }
            : { title: 'No neutral-coded item in the sample', body: 'Every scored item carried a positive or negative label.' },
        negative: tone.negative > 0
            ? {
                title: `${plural(tone.negative, 'negative-coded item')} in the sample`,
                body: `${Lead(negLeader.tones.negative)} ${negLeader.tones.negative === 1 ? 'was' : 'were'} on ${negLeader.label}.${topicLine(negativeItems, 'negative')} Most visible: ${quote(clampText(negativeItems[0]?.title, 70))}.`,
            }
            : {
                title: 'No negative-coded source in the sample',
                body: `No negative-labelled item was found among the ${formatFull(tone.scored)} scored matches. That is not evidence of zero criticism or zero reputational exposure.`,
            },
        interpretation: {
            title: 'Use the story angle to decide your response',
            body: tone.negative > 0
                ? `Route the ${plural(tone.negative, 'negative item')} to their issue owners with the original posts.${watchTopic ? ` Clear any ${watchTopic.label} update before it is published.` : ''}`
                : watchTopic
                    ? `Neutral language on ${watchTopic.label} does not rule out an adverse story. Review those ${plural(watchTopic.count, 'item')} before responding, and avoid treating procedural reporting as an outcome.`
                    : 'Publish verifiable proof for the positive stories and review neutral items for developments the labels miss.',
        },
    };

    // 03: channel signal.
    const empty = channels.filter((c) => c.count === 0).map((c) => c.label);
    const channelSignal = {
        title: social.count >= news.count
            ? `Social supplied ${plural(social.count, 'item')}; online news supplied ${formatFull(news.count)}.`
            : `Online news supplied ${plural(news.count, 'item')}; social supplied ${formatFull(social.count)}.`,
        body: `${empty.length ? `No matched ${listOf(empty)} item was captured. ` : ''}Unique reach and impressions are unavailable.`,
    };

    // 06: content signal.
    const actionPosts = socialRanked.filter((m) => m.engagement > 0);
    const totalActions = sumBy(socialRanked, (m) => m.engagement);
    const likes = sumBy(socialRanked, (m) => m.likes);
    const comments = sumBy(socialRanked, (m) => m.comments);
    const actionWord = comments === 0 ? 'likes' : likes === 0 ? 'comments' : 'likes and comments';
    const top = contentItems[0];
    const topTopic = top ? topicOfItem(top.raw, topics) : null;
    const actionsLeader = [...socialRanked].sort(byActions)[0];
    const contentSignal = !top
        ? null
        : contentItems.basis === 'news'
            ? {
                title: `${top.source} led the news proxy with ${formatViews(top.views)}.`,
                body: 'No matched social item was captured, so online news is ranked on its own proxy. Proxy units are not people.',
            }
            : {
                title: totalActions > 0 && actionsLeader !== top.raw
                    ? `${topTopic ? `Coverage of ${topTopic.label} led on views` : 'The top post led on views'}; other posts drew the recorded ${actionWord}.`
                    : totalActions > 0
                        ? `The most-viewed post also drew the most recorded ${actionWord}.`
                        : `The top post drew ${formatViews(top.views)} views; no likes or comments were recorded.`,
                body: totalActions > 0
                    ? `${actionPosts.length === 1 ? 'One post generated' : `${Lead(actionPosts.length)} posts generated`} all ${formatFull(totalActions)} recorded ${actionWord}. View and action counts are export snapshots.`
                    : 'View counts are export snapshots and do not measure unique reach.',
            };

    // 07: four actions, each tied to a figure.
    const topSocial = actionsLeader && actionsLeader.engagement > 0 ? actionsLeader : socialRanked[0];
    const actions = [
        {
            owner: 'Corporate affairs',
            tint: 'green',
            title: leadTopic ? `Lead with verified ${clampText(leadTopic.label, 24)} news` : 'Give coverage a verifiable story',
            body: leadTopic
                ? `${leadTopic.tones.positive} of ${leadTopic.count} items on ${leadTopic.label} were positive. Confirm the next milestone with its owner before briefing media.`
                : `None of the leading terms carried positive coverage. Brief media on one confirmed, checkable development.`,
        },
        {
            owner: 'Legal + communications',
            tint: 'red',
            title: tone.negative > 0
                ? `Answer the ${plural(tone.negative, 'negative item')}`
                : watchTopic
                    ? `Keep ${clampText(watchTopic.label, 24)} updates separate`
                    : 'Keep a cleared holding line ready',
            body: tone.negative > 0
                ? `Most sit on ${negLeader.label}. Prepare a cleared holding line and keep the original posts on file.`
                : watchTopic
                    ? `All ${plural(watchTopic.tones.scored, 'scored item')} on it were neutral or negative. Use a cleared line that separates claims from rulings or outcomes.`
                    : 'No issue stream stood out this period; keep a short, cleared statement for any developing story.',
        },
        {
            owner: 'Media relations',
            tint: 'blue',
            title: topSocial ? 'Follow up on the best-performing post' : 'Open a social conversation',
            body: topSocial
                ? `The ${topSocial.type === 'News' ? 'article' : `${channelOf(topSocial).label} ${channelOf(topSocial).unit}`} on ${describe(topSocial).date} drew ${formatViews(topSocial.views)} views and ${plural(topSocial.engagement, 'recorded action')}. Build short, sourced follow-ups on the same work.`
                : 'No matched social item was captured, so there is no audience response to build on. Share sourced explainers on owned channels.',
        },
        {
            owner: 'Intelligence',
            tint: 'cream',
            title: 'Maintain a clean listening baseline',
            body: (() => {
                const gaps = [
                    tone.unscored > 0 && `${plural(tone.unscored, 'item')} carried no tone label`,
                    audience.basis === 'items' && audience.total > audience.tagged && `${pct1(audience.total - audience.tagged, audience.total)} of items lack a country tag`,
                ].filter(Boolean);
                return [
                    'Unrelated name matches are excluded.',
                    gaps.length ? `${sentence(listOf(gaps))}.` : '',
                    'Review neutral-coded coverage manually for adverse developments.',
                ].filter(Boolean).join(' ');
            })(),
        },
    ];

    const smallSample = total > 0 && total < SMALL_SAMPLE;
    const conclusion = total === 0
        ? { title: 'Re-run monitoring before drawing conclusions.', body: 'There is no matched coverage to base a communications plan on.' }
        : {
            title: tone.hasCounts && tone.negative > tone.positive
                ? 'Contain the negative stories before amplifying the positive ones.'
                : tone.hasCounts && tone.pct.positive >= 35
                    ? 'Make the positive story visible without overstating the evidence.'
                    : 'Give neutral coverage a clearer, verifiable story.',
            body: smallSample
                ? `${plural(total, 'matched item')} support a focused communications plan, not a broad claim about public sentiment.`
                : `${plural(total, 'matched item')} across ${period.label} describe coverage, not verified public opinion.`,
        };

    return { cover, labels, channelSignal, contentSignal, actions, conclusion, leadTopic, watchTopic };
};

// ---------------------------------------------------------------------------

export const buildSentimentModel = ({
    brands: brandNames = [],
    summaries = [],
    mentionsByBrand = [],
    startDate,
    endDate,
    getLocationName,
}) => {
    const brand = brandNames[0] || '—';
    const payload = summaries[0] || {};
    const mentions = dedupe(mentionsByBrand[0] || []);

    const tone = buildTone(mentions, payload.summary || {});
    const channels = buildChannels(mentions);
    const byType = Object.fromEntries(channels.map((c) => [c.type, c]));
    const socialItems = mentions.filter((m) => channelOf(m).group === 'social');
    const news = { count: byType.News.count, views: byType.News.views };
    const social = {
        count: socialItems.length,
        views: sumBy(socialItems, (m) => m.views),
        actions: sumBy(socialItems, (m) => m.engagement),
        channels: channels.filter((c) => c.group === 'social' && c.count > 0),
    };

    const topics = buildTopics(mentions, brandNames);
    const movement = buildMovement(mentions, startDate, endDate, topics);
    const audience = buildAudience(mentions, payload, getLocationName);

    const socialRanked = [...socialItems].sort(byViews);
    const contentPool = socialRanked.length > 0 ? socialRanked : [...byType.News.items].sort(byViews);
    const contentItems = contentPool.slice(0, 6).map((m) => ({ ...describe(m), raw: m }));
    contentItems.basis = socialRanked.length > 0 ? 'social' : 'news';

    const sources = pickSources(mentions, topics);

    const timeZone = (() => {
        try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; }
    })();
    const days = validDate(startDate) && validDate(endDate)
        ? Math.max(1, Math.round((startOfDay(endDate) - startOfDay(startDate)) / DAY) + 1)
        : movement.span || 0;
    const period = {
        label: periodLabel(startDate, endDate).replace(/-/g, '–'),
        days,
        timeZone,
        end: validDate(endDate) ? new Date(endDate) : null,
    };

    const datedTimes = mentions.filter((m) => validDate(m.publishedAt)).map((m) => new Date(m.publishedAt).getTime());
    const lastItem = datedTimes.length ? new Date(Math.max(...datedTimes)) : null;

    const signals = buildSignals({ brand, tone, channels, topics, audience, social, news, contentItems, socialRanked, period });
    const activeChannels = channels.filter((c) => c.count > 0);
    const socialViewChannels = social.channels.filter((c) => c.views > 0).map((c) => c.label);
    const actionChannels = social.channels.filter((c) => c.actions > 0);

    return {
        brand,
        items: mentions,
        period,
        tone,
        channels,
        news,
        social,
        topics,
        movement,
        audience,
        contentItems,
        sources,
        signals,
        cover: {
            kpis: [
                { label: 'Company mentions', value: formatFull(tone.total), note: 'Distinct, brand-relevant records', tint: 'blue' },
                {
                    label: 'Positive coverage',
                    value: tone.total === 0 ? '—' : `${tone.pct.positive.toFixed(1)}%`,
                    note: tone.total === 0 ? 'No matched items' : tone.hasCounts ? `${tone.positive} of ${tone.scored} platform-coded items` : 'From the average score',
                    tint: 'green',
                },
                {
                    label: 'Recorded social views',
                    value: formatTile(social.views),
                    note: `${socialViewChannels.length ? listOf(socialViewChannels) : 'Social channels'}; not unique reach`,
                    tint: 'blue',
                },
                { label: 'Recorded social actions', value: formatFull(social.actions), note: 'Likes and comments where captured', tint: 'cream' },
            ],
        },
        measured: [
            { label: 'X views', value: formatTile(byType.Twitter.views), note: `${plural(byType.Twitter.count, 'matched post')}`, tint: 'blue' },
            { label: 'YouTube views', value: formatTile(byType.Youtube.views), note: `${plural(byType.Youtube.count, 'matched video')}`, tint: 'blue' },
            { label: 'News proxy', value: formatTile(byType.News.views), note: `${plural(byType.News.count, 'item')}; not people`, tint: 'cream' },
            {
                label: 'Social actions',
                value: formatFull(social.actions),
                note: social.actions === 0
                    ? 'None recorded'
                    : actionChannels.length === 1
                        ? `All recorded on ${actionChannels[0].label}`
                        : listOf(actionChannels.map((c) => `${c.label} ${formatFull(c.actions)}`)),
                tint: 'green',
            },
        ],
        method: {
            tiles: [
                { label: 'Matched items', value: formatFull(tone.total), note: 'Distinct brand-relevant items', tint: 'blue' },
                { label: 'Active channels', value: formatFull(activeChannels.length), note: activeChannels.length ? listOf(activeChannels.map((c) => c.label)) : 'None', tint: 'green' },
                { label: 'Coded items', value: formatFull(tone.scored), note: `${formatFull(tone.unscored)} uncoded`, tint: 'cream' },
                { label: 'Days with hits', value: formatFull(movement.activeDays), note: `Across the ${days}-day window`, tint: 'blue' },
            ],
            lastItem: lastItem ? dayLong(lastItem) : null,
            windowEnd: period.end ? dayLong(period.end) : null,
            undated: movement.undated,
        },
        netLabel: signed1(tone.net),
    };
};

export default buildSentimentModel;
