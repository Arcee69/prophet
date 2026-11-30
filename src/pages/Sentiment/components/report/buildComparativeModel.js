import { DECK_COLORS as C, clampText, formatFull } from './reportTheme';
import { channelIdOf, levelOf } from './buildReputationModel';
import {
    CHANNELS,
    TONES,
    TONE_LABEL,
    buildTerms,
    buildThemes,
    buildTrend,
    byActions,
    countTones,
    describeItem,
    dominantOf,
    formatViews,
    pct1,
    periodLabel,
    share,
    signed1,
    startOfDay,
    sumBy,
    validDate,
} from './buildReportModel';

// Turns a Competitive Intelligence report into the slide deck ComparativeReportDocument
// renders.
//
// Two sources, in order of preference:
//  - The board's own items (`mentionsByBrand`), when the report is generated from
//    the Sentiment board. Every figure is then counted, and the weekly trend, top
//    themes, top posts and repost check are available.
//  - The report service's response alone, when a saved report is rebuilt on My
//    Reports. Per-brand and per-channel totals and tone shares come from the
//    response; slides that need item-level data are dropped.
//
// The service's written recommendations feed the priorities slide. Everything else
// is counted, and slide headlines are generated from the counts.

const BRAND_COLORS = [C.green, C.blue, C.orange, C.magenta];
const SOCIAL_TYPES = ['Twitter', 'Youtube', 'Linkedin'];
const CHANNEL_ID = { News: 'news', Twitter: 'twitter', Youtube: 'youtube', Linkedin: 'linkedin' };

// ---------------------------------------------------------------------------
// Readers
// ---------------------------------------------------------------------------

const list = (value) => (Array.isArray(value) ? value : []);
const str = (value) => (typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '');
const strings = (value, limit) => list(value).map(str).filter(Boolean).slice(0, limit);
const number = (value) => {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
};

// "nnpc", "NNPC " and "access_bank" all name the same brand as the board's input.
const normKey = (value) => str(value).toLowerCase().replace(/[\s_-]+/g, '');
const sameKey = (a, b) => normKey(a) !== '' && normKey(a) === normKey(b);

// Without the board's own spelling, a short key reads as an acronym (nnpc -> NNPC)
// and anything longer as a name (dangote -> Dangote, access bank -> Access Bank).
export const displayNameOf = (key) => {
    const clean = str(key).replace(/[_-]+/g, ' ');
    if (/^[a-z0-9]{2,4}$/i.test(clean)) return clean.toUpperCase();
    return clean.replace(/\b\w/g, (char) => char.toUpperCase());
};

export const unwrapComparative = (body) => {
    const data = body?.data;
    if (body?.success === false || !data || typeof data !== 'object') return null;
    return data.executive_summary || data.competitive_overview ? data : null;
};

const brandKeysOf = (report, boardKeys) => {
    const meta = report.report_metadata || {};
    const overview = report.competitive_overview || {};
    const lead = str(meta.lead_brand) || str(overview.lead_brand) || boardKeys[0] || '';

    const named = [
        ...strings(meta.competitor_brands),
        ...strings(overview.competitor_brands),
        ...list(report.sentiment_comparison).map((item) => str(item?.brand)),
        ...list(report.chart_data?.visibility_comparison).map((item) => str(item?.brand)),
        ...boardKeys,
    ];

    const keys = [lead];
    named.forEach((key) => {
        if (key && !keys.some((existing) => sameKey(existing, key))) keys.push(key);
    });
    return keys.filter(Boolean).slice(0, BRAND_COLORS.length);
};

// One figure from a chart_data series, e.g. chartValue(report, 'visibility_comparison', 'mentions', 'nnpc').
const chartValue = (report, series, metric, key) => number(
    list(report.chart_data?.[series]).find(
        (item) => sameKey(item?.brand, key) && str(item?.metric).toLowerCase() === metric
    )?.value
);

// The service sends shares as fractions or as percentages; either way, to percent.
const responseShares = (report, key) => {
    const row = list(report.sentiment_comparison).find((item) => sameKey(item?.brand, key)) || {};
    const values = ['positive_share', 'neutral_share', 'negative_share'].map((field) => number(row[field]));
    if (values.some((value) => value === null)) return null;
    const total = values[0] + values[1] + values[2];
    if (total <= 0) return null;
    const [positive, neutral, negative] = values.map((value) => (value / total) * 100);
    return { positive, neutral, negative };
};

// Explicit reposts: an X item whose text opens with "RT @".
const isRepost = (mention) => mention.type === 'Twitter' && /^\s*RT\s+@/i.test(`${mention.title || ''} ${mention.description || ''}`);

const tonePctOf = (tones) => (tones.scored > 0
    ? Object.fromEntries(TONES.map((tone) => [tone, share(tones[tone], tones.scored)]))
    : null);

// ---------------------------------------------------------------------------
// Brands
// ---------------------------------------------------------------------------

const brandFromItems = ({ mentions, summary, report, key, brandNames, startDate, endDate }) => {
    const channels = Object.fromEntries(CHANNELS.map((channel) => {
        const items = mentions.filter((m) => m.type === channel.type);
        return [channel.type, {
            items: items.length,
            views: sumBy(items, (m) => m.views),
            actions: sumBy(items, (m) => m.engagement),
        }];
    }));
    const social = mentions.filter((m) => SOCIAL_TYPES.includes(m.type));
    // The rate uses only posts that recorded views, so a post with likes but no view
    // count cannot inflate it.
    const rated = social.filter((m) => m.views > 0);
    const ratedViews = sumBy(rated, (m) => m.views);
    const tones = countTones(mentions);
    const tonePct = tonePctOf(tones) || responseShares(report, key);
    const topItems = [...mentions].sort(byActions).slice(0, 2).map(describeItem);

    return {
        source: 'items',
        mentions: mentions.length,
        channels,
        newsViews: channels.News.views,
        socialViews: sumBy(social, (m) => m.views),
        actions: sumBy(social, (m) => m.engagement),
        likes: sumBy(social, (m) => m.likes),
        comments: sumBy(social, (m) => m.comments),
        rate: ratedViews > 0 ? (sumBy(rated, (m) => m.engagement) / ratedViews) * 100 : null,
        rateActions: sumBy(rated, (m) => m.engagement),
        tones: tones.scored > 0 ? tones : null,
        tonePct,
        net: tonePct ? tonePct.positive - tonePct.negative : null,
        reposts: mentions.filter(isRepost).length,
        trend: buildTrend(mentions, startDate, endDate),
        themes: buildThemes(summary?.top_words, mentions, buildTerms(mentions, brandNames)).rows.slice(0, 3),
        topItem: topItems[0] || null,
        topItems,
        coverage: {
            scored: tones.scored,
            dated: mentions.filter((m) => validDate(m.publishedAt)).length,
            withActions: mentions.filter((m) => (m.engagement || 0) > 0).length,
        },
    };
};

const brandFromResponse = ({ report, key, lead }) => {
    const rows = list(report.channel_comparison);
    const channels = Object.fromEntries(CHANNELS.map((channel) => {
        const row = rows.find((item) => channelIdOf(item?.channel) === CHANNEL_ID[channel.type]) || {};
        const metrics = lead
            ? row.lead_brand_metrics
            : list(row.competitor_metrics).find((item) => sameKey(item?.brand, key))?.metrics;
        return [channel.type, {
            items: number(metrics?.mentions) ?? 0,
            views: number(metrics?.reach) ?? 0,
            actions: number(metrics?.engagement) ?? 0,
        }];
    }));
    const channelMentions = sumBy(Object.values(channels), (c) => c.items);
    const socialViews = sumBy(SOCIAL_TYPES, (type) => channels[type].views);
    const actions = sumBy(SOCIAL_TYPES, (type) => channels[type].actions);
    const tonePct = responseShares(report, key);
    const sample = number(list(report.sentiment_comparison).find((item) => sameKey(item?.brand, key))?.sample_size);

    return {
        source: 'response',
        mentions: chartValue(report, 'visibility_comparison', 'mentions', key) ?? sample ?? channelMentions,
        channels,
        newsViews: channels.News.views,
        socialViews,
        actions,
        likes: null,
        comments: null,
        rate: socialViews > 0 ? (actions / socialViews) * 100 : null,
        rateActions: actions,
        tones: null,
        tonePct,
        net: tonePct ? tonePct.positive - tonePct.negative : null,
        reposts: null,
        trend: null,
        themes: [],
        topItem: null,
        topItems: [],
        coverage: null,
    };
};

const rankOf = (brands, brand, field) => {
    const ranked = brands.filter((b) => b.matched && b[field] !== null).sort((a, b) => b[field] - a[field]);
    const index = ranked.findIndex((b) => b.key === brand.key);
    return { rank: index === -1 ? null : index + 1, of: ranked.length, leader: ranked[0] || null };
};

const ORDINALS = ['first', 'second', 'third', 'fourth'];

// ---------------------------------------------------------------------------
// Copy - one sentence per slide, all from the counts
// ---------------------------------------------------------------------------

const buildCopy = ({ lead, matched, unmatched, totals, ranks, reposts, itemsMode, recommendations }) => {
    const L = clampText(lead.name, 26);
    const name = (brand) => clampText(brand.name, 22);
    const mentionLeader = ranks.mentions.leader;
    const actionLeader = ranks.actions.leader;
    const unmatchedNames = unmatched.map(name).join(', ');
    const unmatchedLine = unmatched.length
        ? `${unmatchedNames} had no matches and cannot be ranked.`
        : '';
    const ofMatched = `${ranks.mentions.rank ? ORDINALS[ranks.mentions.rank - 1] || `#${ranks.mentions.rank}` : 'unranked'} of ${matched.length}`;

    const verdict = [
        mentionLeader ? `${name(mentionLeader)} led the captured benchmark with ${lead.key === mentionLeader.key ? lead.mentionShare.toFixed(1) : mentionLeader.mentionShare.toFixed(1)}% of mentions.` : '',
        mentionLeader && lead.key !== mentionLeader.key ? `${L} placed ${ofMatched} at ${lead.mentionShare.toFixed(1)}%.` : '',
        reposts && Math.abs(reposts.leadShare - lead.mentionShare) >= 0.5
            ? `Excluding explicit X reposts moves ${L} to ${reposts.leadShare.toFixed(1)}%.`
            : '',
        unmatchedLine,
    ].filter(Boolean).join(' ');

    const sameLeader = mentionLeader && actionLeader && mentionLeader.key === actionLeader.key;
    const leadersLine = !mentionLeader
        ? 'No brand in the set had matched coverage'
        : sameLeader
            ? `${name(mentionLeader)} led in mentions and recorded social actions`
            : actionLeader
                ? `${name(mentionLeader)} led mentions; ${name(actionLeader)} led social actions`
                : `${name(mentionLeader)} led in mentions`;

    const toneBrands = matched.filter((b) => b.tonePct);
    const dominants = toneBrands.map((b) => dominantOf(b.tonePct));
    const bestNet = [...toneBrands].sort((a, b) => b.net - a.net)[0];
    const toneTitle = toneBrands.length > 1 && dominants.every((d) => d === dominants[0])
        ? `${TONE_LABEL[dominants[0]]} coverage led for all ${toneBrands.length} matched brands`
        : bestNet
            ? `${name(bestNet)} had the strongest net tone at ${signed1(bestNet.net)} pp`
            : 'Tone was not scored for this set';

    const leadTheme = lead.themes[0];
    const topPost = [...matched].map((b) => ({ brand: b, item: b.topItem })).filter((x) => x.item)
        .sort((a, b) => byActions(a.item, b.item))[0];
    const peakLabel = lead.trend?.peak
        ? (lead.trend.peak.isFirst && lead.trend.granularity === 'week' ? 'the first week' : lead.trend.peak.label)
        : '';

    const titles = {
        brief: leadersLine,
        share: `${L} accounted for ${lead.mentionShare.toFixed(1)}% of captured peer mentions`,
        trend: lead.trend?.peak && lead.mentions > 0
            ? `${L} recorded ${lead.trend.peak.total} of its ${lead.mentions} mentions in ${peakLabel}`
            : `${L}’s channel mix across ${lead.mentions} mentions`,
        channelsOnly: `${L} recorded ${lead.mentions} mentions across ${CHANNELS.filter((c) => lead.channels[c.type].items > 0).length} channels`,
        visibility: itemsMode
            ? `${L} recorded ${formatViews(lead.socialViews)} social views`
            : `${L} reported a social reach of ${formatViews(lead.socialViews)}`,
        tone: toneTitle,
        narrative: leadTheme
            ? `“${clampText(leadTheme.label, 28)}” drove ${leadTheme.items} of ${L}’s ${lead.mentions} mentions`
            : 'Leading themes by brand',
        examples: topPost && topPost.item.engagement > 0
            ? `${name(topPost.brand)}’s top captured ${topPost.item.channel} post drew ${formatFull(topPost.item.likes)} likes`
            : 'Highest-response item for each brand',
        positioning: reposts && Math.abs(reposts.leadShare - lead.mentionShare) >= 0.5
            ? `${L}’s mention share ${reposts.leadShare > lead.mentionShare ? 'rose' : 'fell'} after excluding X reposts`
            : `${L} holds ${lead.mentionShare.toFixed(1)}% of mentions and ${lead.actionShare.toFixed(1)}% of actions`,
        priorities: recommendations.length
            ? 'Priorities from this period’s benchmark'
            : 'Monitoring priorities from this period’s benchmark',
    };

    const readout = {
        headline: leadersLine,
        body: [
            mentionLeader && lead.key !== mentionLeader.key
                ? `${L} placed ${ofMatched} among brands with matches, at ${lead.mentionShare.toFixed(1)}% of mentions and ${lead.actionShare.toFixed(1)}% of social actions.`
                : mentionLeader ? `${L} led the set at ${lead.mentionShare.toFixed(1)}% of mentions and ${lead.actionShare.toFixed(1)}% of social actions.` : '',
            unmatched.length ? `${unmatchedNames} returned no matched items; a separate query is needed before a full comparison.` : '',
        ].filter(Boolean).join(' '),
    };

    const leadRate = lead.rate;
    const takeaways = {
        share: `${L} holds ${lead.mentionShare.toFixed(1)}% of mentions, ${lead.socialViewShare.toFixed(1)}% of social ${itemsMode ? 'views' : 'reach'} and ${lead.actionShare.toFixed(1)}% of social actions.`,
        trend: lead.trend?.peak
            ? `${L} recorded ${lead.trend.peak.total} of ${lead.mentions} mentions in ${lead.trend.peak.label}. On a common peer scale, small weekly counts sit near the baseline.`
            : `Channel shares use each brand’s own mentions as the base.`,
        visibility: `${itemsMode ? `${L} had ${formatViews(lead.socialViews)} social views` : `${L}’s social reach was ${formatViews(lead.socialViews)}`} (${lead.socialViewShare.toFixed(1)}% of ${formatViews(totals.socialViews)}).${leadRate === null ? '' : ` Its ${leadRate.toFixed(2)}% action rate rests on ${plural(lead.rateActions, 'action')}.`}`,
        tone: lead.tones && lead.tones.negative === 0 && lead.mentions < 30
            ? `${L} had no coded negatives, but with ${lead.mentions} items it should not be read as safer than a larger peer sample.`
            : `Net tone is positive share minus negative share; compare it alongside each brand’s item count.`,
        narrative: unmatched.length
            ? `${unmatchedNames} has no matched items, so topic share is unavailable for ${unmatched.length === 1 ? 'that peer' : 'those peers'}.`
            : 'Each brand’s themes use its own item base, so shares are comparable within a brand, not across brands.',
        examples: topPost
            ? `The highest-response ${L} item drew ${formatViews(lead.topItem?.views || 0)} views and ${plural(lead.topItem?.engagement || 0, 'action')}.`
            : '',
        positioning: reposts
            ? `Explicit X reposts make up ${pct1(reposts.total, totals.mentions)} of captured mentions; report repost-inclusive and original-post shares side by side.`
            : 'Positions show share of the captured set, not change over time.',
    };

    return { verdict, readout, titles, takeaways };
};

const plural = (n, word) => `${formatFull(n)} ${word}${n === 1 ? '' : 's'}`;

// Recommendations from the service, highest priority first; data-driven fallback.
const buildPriorities = ({ report, lead, ranks, unmatched, reposts, matched }) => {
    const rank = (value) => number(value) ?? { high: 1, medium: 2, low: 3 }[levelOf(value)];
    const colorOf = { 1: C.red, 2: C.orange, 3: C.blue };
    const fromService = list(report.strategic_recommendations)
        .map((item, order) => ({
            order,
            rank: rank(item?.priority),
            title: str(item?.recommendation),
            body: str(item?.rationale) || str(item?.competitive_context),
            metric: str(item?.success_measure) || str(item?.priority),
        }))
        .filter((item) => item.title)
        .sort((a, b) => (a.rank - b.rank) || (a.order - b.order))
        .slice(0, 4)
        .map((item) => ({
            title: clampText(item.title, 64),
            body: clampText(item.body, 150),
            metric: clampText(item.metric, 34),
            color: colorOf[item.rank] || C.blue,
        }));
    if (fromService.length > 0) return { items: fromService, source: 'service' };

    const items = [];
    if (unmatched.length) {
        items.push({
            title: `Rebuild the ${clampText(unmatched.map((b) => b.name).join(' and '), 30)} query`,
            body: 'Run it with confirmed aliases and the same date and channel scope. No match is not proof of no coverage.',
            metric: '0 matched items',
            color: C.blue,
        });
    }
    const leader = ranks.mentions.leader;
    if (leader && leader.key !== lead.key) {
        items.push({
            title: `Close the mention gap to ${clampText(leader.name, 24)}`,
            body: 'Benchmark against technical and project-milestone coverage, not only transaction spikes.',
            metric: `${lead.mentionShare.toFixed(1)}% vs ${leader.mentionShare.toFixed(1)}%`,
            color: C.green,
        });
    }
    const bestRate = [...matched].filter((b) => b.rate !== null).sort((a, b) => b.rate - a.rate)[0];
    if (bestRate && lead.rate !== null && bestRate.key !== lead.key) {
        items.push({
            title: 'Lift response per view',
            body: 'Turn the best-performing posts into short, shareable formats and track actions by platform.',
            metric: `${lead.rate.toFixed(2)}% vs ${bestRate.rate.toFixed(2)}%`,
            color: C.orange,
        });
    }
    if (reposts) {
        items.push({
            title: 'Publish original and repost volumes separately',
            body: 'Repost volume moves the benchmark; report both so leadership sees distribution and response apart.',
            metric: `${lead.mentionShare.toFixed(1)}% → ${reposts.leadShare.toFixed(1)}%`,
            color: C.purple,
        });
    }
    return { items: items.slice(0, 4), source: 'data' };
};

// ---------------------------------------------------------------------------

// `brands` and `brandKeys` are the board's display names and the keys the sentiment
// API returned them under; `summaries` and `mentionsByBrand` are in the same order.
// All four are empty when a saved report is rebuilt from its response alone.
export const buildComparativeModel = ({
    brands: boardNames = [],
    brandKeys = [],
    summaries = [],
    mentionsByBrand = [],
    response,
    startDate,
    endDate,
}) => {
    const report = unwrapComparative(response);
    const r = report || {};
    const meta = r.report_metadata || {};
    const range = meta.reporting_period || {};
    const start = validDate(startDate) ? startDate : range.start_date;
    const end = validDate(endDate) ? endDate : range.end_date;

    const boardIndex = (key) => brandKeys.findIndex((boardKey) => sameKey(boardKey, key));
    const itemsMode = mentionsByBrand.length > 0;
    const keys = brandKeysOf(r, brandKeys);
    const names = keys.map((key) => boardNames[boardIndex(key)] || displayNameOf(key));

    const compared = keys.map((key, index) => {
        const at = boardIndex(key);
        const base = itemsMode && at !== -1
            ? brandFromItems({ mentions: mentionsByBrand[at] || [], summary: summaries[at], report: r, key, brandNames: names, startDate: start, endDate: end })
            : brandFromResponse({ report: r, key, lead: index === 0 });
        return { key, name: names[index], color: BRAND_COLORS[index], lead: index === 0, ...base };
    });

    const totals = {
        mentions: sumBy(compared, (b) => b.mentions),
        socialViews: sumBy(compared, (b) => b.socialViews),
        newsViews: sumBy(compared, (b) => b.newsViews),
        actions: sumBy(compared, (b) => b.actions),
        reposts: itemsMode ? sumBy(compared, (b) => b.reposts || 0) : 0,
    };

    const brands = compared.map((brand) => ({
        ...brand,
        matched: brand.mentions > 0,
        mentionShare: share(brand.mentions, totals.mentions),
        socialViewShare: share(brand.socialViews, totals.socialViews),
        newsViewShare: share(brand.newsViews, totals.newsViews),
        actionShare: share(brand.actions, totals.actions),
    }));
    const lead = brands[0] || null;
    const matched = brands.filter((b) => b.matched);
    const unmatched = brands.filter((b) => !b.matched);

    const ranks = lead ? {
        mentions: rankOf(brands, lead, 'mentions'),
        socialViews: rankOf(brands, lead, 'socialViews'),
        newsViews: rankOf(brands, lead, 'newsViews'),
        actions: rankOf(brands, lead, 'actions'),
        rate: rankOf(brands, lead, 'rate'),
        net: rankOf(brands, lead, 'net'),
    } : {};

    const reposts = itemsMode && lead && totals.reposts > 0
        ? {
            total: totals.reposts,
            leadShare: share(lead.mentions - lead.reposts, totals.mentions - totals.reposts),
            leadOriginal: lead.mentions - lead.reposts,
            base: totals.mentions - totals.reposts,
        }
        : null;

    // A common weekly scale: every brand's buckets share one date range and labels.
    const trend = itemsMode && lead?.trend?.buckets.length
        ? {
            granularity: lead.trend.granularity,
            labels: lead.trend.buckets.map((b) => b.label),
            // A brand the service named but the board did not send has no item trend.
            series: matched.filter((b) => b.trend?.buckets.length === lead.trend.buckets.length)
                .map((b) => ({ name: b.name, color: b.color, data: b.trend.buckets.map((bucket) => bucket.total) })),
        }
        : null;

    const priorities = lead ? buildPriorities({ report: r, lead, ranks, unmatched, reposts, matched }) : { items: [], source: 'data' };
    const copy = lead ? buildCopy({ lead, matched, unmatched, totals, ranks, reposts, itemsMode, recommendations: priorities.source === 'service' ? priorities.items : [] }) : null;

    const sourceRefs = list(r.evidence_and_methodology?.source_references)
        .map((item) => ({
            title: str(item?.title),
            source: str(item?.platform) || str(item?.url),
            date: '',
            brand: brands.find((b) => sameKey(b.key, item?.brand))?.name || '',
        }))
        .filter((item) => item.title);
    const evidence = itemsMode
        // Each brand's top item first, then each brand's runner-up.
        ? [0, 1].flatMap((rank) => matched.filter((b) => b.topItems[rank]).map((b) => ({ ...b.topItems[rank], brand: b.name })))
        : sourceRefs;

    const generatedOn = new Date();
    const endsToday = validDate(end) && startOfDay(end).getTime() === startOfDay(generatedOn).getTime();
    const generatedLabel = generatedOn.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const label = str(range.label) || periodLabel(start, end);

    return {
        hasReport: Boolean(report) && brands.length > 1,
        title: brands.map((b) => b.name).join(' vs '),
        itemsMode,
        period: { label, short: periodLabel(start, end, true) },
        footer: `ArabyProphet  /  ${clampText(lead?.name || '', 36)}  /  Competitive Intelligence  /  ${periodLabel(start, end, true)}`,
        sourceLine: itemsMode
            ? `Source: ArabyProphet platform data. Generated ${generatedLabel}.${endsToday ? ' Final day may be partial.' : ''}`
            : 'Source: ArabyProphet report service, per-brand and per-channel totals.',
        labels: {
            social: itemsMode ? 'Social views' : 'Social reach',
            news: itemsMode ? 'News visibility proxy' : 'News reach',
            unit: itemsMode ? 'views' : 'reach',
        },
        lead,
        brands,
        matched,
        unmatched,
        totals,
        ranks,
        reposts,
        trend,
        priorities,
        copy,
        evidence: evidence.slice(0, 5),
    };
};

export default buildComparativeModel;
