import { CI_BRAND_PALETTE, clampText, formatCompact, formatFull } from './reportTheme';
import { channelIdOf, levelOf } from './buildReputationModel';
import {
    TONES,
    TONE_LABEL,
    countTones,
    hostOf,
    periodLabel,
    share,
    startOfDay,
    sumBy,
    validDate,
} from './buildReportModel';
import { buildTopics, dedupe } from './buildSentimentModel';
import { toneOf } from '../../../../utils/sentimentHelpers';

// Turns a Competitive Intelligence report into the deck ComparativeReportDocument
// renders on the client's December 2026 template.
//
// Three inputs, each used for what it is good at:
//  - The board's screened totals per brand (mentions, reach, engagement, average
//    score, per-channel figures) for the scorecard, channel and sentiment slides.
//  - The board's screened items per brand for everything counted item by item:
//    daily trend, platform labels, coverage sources and the term grid.
//  - The report service's written analysis (position, insights, strengths, gaps,
//    risks, recommendations, conclusion, methodology) where it supplies it. Where it
//    does not, a line built from the same figures takes its place, so no slide is
//    left empty.
//
// A saved report rebuilt on My Reports has only the service response: totals come
// from its chart and channel data, and slides that need items are left out.

const MAX_BRANDS = CI_BRAND_PALETTE.length;
const DAY = 86_400_000;

export const CI_CHANNELS = [
    { type: 'Twitter', id: 'twitter', key: 'twitter_sentiment', label: 'X', short: 'X' },
    { type: 'News', id: 'news', key: 'news_sentiment', label: 'Online news', short: 'News' },
    { type: 'Youtube', id: 'youtube', key: 'youtube_sentiment', label: 'YouTube', short: 'YT' },
    { type: 'Linkedin', id: 'linkedin', key: 'linkedin_sentiment', label: 'LinkedIn', short: 'LI' },
];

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
const capitalize = (value) => value.replace(/^\w/, (char) => char.toUpperCase());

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

// "The overall sentiment was classified as neutral."
const classifiedAs = (text) => {
    const match = str(text).match(/classified as (positive|neutral|negative|mixed)/i);
    return match ? capitalize(match[1].toLowerCase()) : '';
};

const brandKeysOf = (report, boardKeys) => {
    const meta = report.report_metadata || {};
    const overview = report.competitive_overview || {};
    const lead = str(meta.lead_brand) || str(overview.lead_brand) || boardKeys[0] || '';
    const named = [
        ...boardKeys,
        ...strings(meta.competitor_brands),
        ...strings(overview.competitor_brands),
        ...list(report.sentiment_comparison).map((item) => str(item?.brand)),
        ...list(report.chart_data?.visibility_comparison).map((item) => str(item?.brand)),
    ];
    const keys = [lead];
    named.forEach((key) => {
        if (key && !keys.some((existing) => sameKey(existing, key))) keys.push(key);
    });
    return keys.filter(Boolean).slice(0, MAX_BRANDS);
};

const chartValue = (report, series, metric, key) => number(
    list(report.chart_data?.[series]).find(
        (item) => sameKey(item?.brand, key) && str(item?.metric).toLowerCase() === metric
    )?.value
);

const finding = (item) => (typeof item === 'string'
    ? { title: '', body: str(item) }
    : { title: str(item?.title), body: str(item?.description) || str(item?.insight) });
const findings = (value, limit) => list(value).map(finding).filter((item) => item.title || item.body).slice(0, limit);

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

export const formatScore = (value) => (value === null || value === undefined
    ? '—'
    : `${value > 0 ? '+' : value < 0 ? '-' : ''}${Math.abs(value).toFixed(3)}`);
export const formatMetric = (value) => (value === null || value === undefined ? '—' : formatCompact(value));
const pctText = (value) => (value === null || value === undefined ? '—' : `${value.toFixed(1)}%`);
const plural = (n, one, many = `${one}s`) => `${formatFull(n)} ${n === 1 ? one : many}`;
const listOf = (parts) => (parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);
const toneWord = (score) => (score === null ? 'Not scored' : TONE_LABEL[toneOf(score)]);
const dayLabel = (date) => date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }).toUpperCase();
const short = (name) => clampText(name, 22);

const isScored = (m) => typeof m.sentiment === 'number';
const toneOfItem = (m) => (isScored(m) ? toneOf(m.sentiment) : null);
const byVisibility = (a, b) => (b.views - a.views) || (b.engagement - a.engagement);

const sourceOf = (m) => {
    if (m.type === 'News') return hostOf(m.url) || 'Online news';
    return { Twitter: 'X / post', Youtube: 'YouTube / video', Linkedin: 'LinkedIn / post' }[m.type] || m.type;
};

const noteOf = (m) => {
    const title = String(m.title || '').replace(/…$/, '').trim();
    let text = String(m.description || '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
    if (title && text.toLowerCase().startsWith(title.toLowerCase())) text = text.slice(title.length).replace(/^[\s.,:;–-]+/, '');
    return text;
};

const describe = (m) => ({
    title: m.title || m.url,
    url: m.url,
    source: sourceOf(m),
    date: validDate(m.publishedAt) ? new Date(m.publishedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : 'Undated',
    tone: toneOfItem(m),
    note: noteOf(m),
    views: m.views || 0,
    actions: m.engagement || 0,
    isNews: m.type === 'News',
});

// ---------------------------------------------------------------------------
// Brands
// ---------------------------------------------------------------------------

const boardReach = (stats) => number(stats?.total_reach ?? stats?.estimated_reach ?? stats?.reach);

// Engagement summed over the channel records that carry it; null when none does.
const boardEngagement = (summary) => {
    const values = CI_CHANNELS
        .filter((c) => number(summary?.[c.key]?.mentions) > 0)
        .map((c) => number(summary?.[c.key]?.engagement))
        .filter((value) => value !== null);
    return values.length ? sumBy(values, (v) => v) : null;
};

const serviceChannel = (report, channel, key, lead) => {
    const row = list(report.channel_comparison).find((item) => channelIdOf(item?.channel) === channel.id) || {};
    const metrics = lead
        ? row.lead_brand_metrics
        : list(row.competitor_metrics).find((item) => sameKey(item?.brand, key))?.metrics;
    return {
        mentions: number(metrics?.mentions),
        reach: number(metrics?.reach),
        engagement: number(metrics?.engagement),
        sentiment: number(metrics?.average_sentiment),
        analysis: str(row.analysis),
    };
};

const labelOf = (overall, interpretation, score) => {
    const raw = typeof overall === 'string' ? overall : '';
    const fromBoard = ['positive', 'neutral', 'negative', 'mixed'].find((t) => raw.toLowerCase().includes(t));
    return (fromBoard && capitalize(fromBoard)) || classifiedAs(interpretation) || toneWord(score);
};

const buildBrand = ({ key, index, name, payload, items, report, itemsMode }) => {
    const summary = payload?.summary || {};
    const sentimentRow = list(report.sentiment_comparison).find((item) => sameKey(item?.brand, key)) || {};
    const serviceScore = number(sentimentRow.average_sentiment) ?? chartValue(report, 'sentiment_comparison', 'average sentiment', key);
    const boardScore = number(summary.average_score);

    const channels = Object.fromEntries(CI_CHANNELS.map((channel) => {
        const stats = summary[channel.key] || {};
        const service = serviceChannel(report, channel, key, index === 0);
        const channelItems = items.filter((m) => m.type === channel.type);
        return [channel.type, {
            mentions: (itemsMode ? number(stats.mentions) : null) ?? service.mentions ?? (itemsMode ? channelItems.length : 0) ?? 0,
            reach: (itemsMode ? boardReach(stats) : null) ?? service.reach,
            engagement: (itemsMode ? number(stats.engagement) : null) ?? service.engagement,
            sentiment: (itemsMode ? number(stats.average_score) : null) ?? service.sentiment,
            items: channelItems.length,
            analysis: service.analysis,
        }];
    }));

    const mentions = (itemsMode ? number(summary.total_mentions) : null)
        ?? chartValue(report, 'visibility_comparison', 'mentions', key)
        ?? number(sentimentRow.sample_size)
        ?? sumBy(Object.values(channels), (c) => c.mentions);
    const score = itemsMode ? (boardScore ?? serviceScore) : (serviceScore ?? boardScore);
    const interpretation = str(sentimentRow.interpretation);

    return {
        key,
        name,
        lead: index === 0,
        ...CI_BRAND_PALETTE[index],
        mentions: mentions || 0,
        reach: (itemsMode ? boardReach(summary) : null) ?? chartValue(report, 'visibility_comparison', 'reach', key),
        engagement: (itemsMode ? boardEngagement(summary) : null)
            ?? chartValue(report, 'engagement_comparison', 'engagement', key)
            ?? (itemsMode && items.length ? sumBy(items, (m) => m.engagement) : null),
        reportedShare: chartValue(report, 'share_of_voice_comparison', 'share of voice', key),
        score,
        label: labelOf(summary.overall_sentiment, interpretation, score),
        interpretation,
        channels,
        items,
        tones: countTones(items),
    };
};

const leaderOf = (brands, field) => brands
    .filter((b) => b[field] !== null && b[field] !== undefined && b[field] > 0)
    .reduce((best, b) => (!best || b[field] > best[field] ? b : best), null);

// ---------------------------------------------------------------------------
// Item analysis
// ---------------------------------------------------------------------------

// Daily counts on one shared window, so every brand's spikes line up by date.
const dailyWindow = (brands, start, end) => {
    const times = brands.flatMap((b) => b.items).filter((m) => validDate(m.publishedAt)).map((m) => new Date(m.publishedAt).getTime());
    if (!times.length) return null;
    const first = startOfDay(validDate(start) ? start : Math.min(...times));
    const last = startOfDay(validDate(end) ? end : Math.max(...times));
    const span = Math.max(1, Math.min(120, Math.round((last - first) / DAY) + 1));
    const days = Array.from({ length: span }, (_, i) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + i));
    const sameMonth = days[0].getMonth() === days[days.length - 1].getMonth();
    return {
        days,
        labels: days.map((d) => (sameMonth ? String(d.getDate()).padStart(2, '0') : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))),
        indexOf: (value) => Math.min(span - 1, Math.max(0, Math.round((startOfDay(value) - first) / DAY))),
    };
};

const dailyOf = (items, window) => {
    const counts = window.days.map(() => []);
    items.filter((m) => validDate(m.publishedAt)).forEach((m) => counts[window.indexOf(m.publishedAt)].push(m));
    return counts;
};

const topicIn = (items, topics) => {
    const set = new Set(items);
    return topics
        .map((t) => ({ label: t.label, count: t.items.filter((m) => set.has(m)).length }))
        .filter((t) => t.count > 0)
        .sort((a, b) => b.count - a.count)[0] || null;
};

// The busiest days for a brand, each with the term most of its items share.
const peaksOf = (daily, window, topics, limit) => daily
    .map((items, index) => ({ index, items }))
    .filter((d) => d.items.length > 0)
    .sort((a, b) => (b.items.length - a.items.length) || (a.index - b.index))
    .slice(0, limit)
    .map((d) => ({
        index: d.index,
        date: dayLabel(window.days[d.index]),
        long: window.days[d.index].toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }),
        count: d.items.length,
        topic: topicIn(d.items, topics)?.label || null,
    }));

// Three records worth opening per brand: the most visible positive, neutral and
// negative item where each exists, topped up with the most visible of the rest.
const sourcesOf = (items) => {
    const ranked = [...items].sort(byVisibility);
    const picked = [];
    ['positive', 'neutral', 'negative'].forEach((tone) => {
        const hit = ranked.find((m) => toneOfItem(m) === tone && !picked.includes(m));
        if (hit) picked.push(hit);
    });
    ranked.forEach((m) => { if (picked.length < 3 && !picked.includes(m)) picked.push(m); });
    return picked.slice(0, 3).map(describe);
};

// Terms per tone, from one shared vocabulary: the brand's own repeated terms,
// counted inside each tone's items.
const termGrid = (brand, topics) => Object.fromEntries(TONES.map((tone) => {
    const toneItems = brand.items.filter((m) => toneOfItem(m) === tone);
    const set = new Set(toneItems);
    const terms = topics
        .map((t) => ({ label: t.label, count: t.items.filter((m) => set.has(m)).length }))
        .filter((t) => t.count > 0)
        .sort((a, b) => b.count - a.count)
        .slice(0, 4);
    return [tone, { count: toneItems.length, terms }];
}));

// A topic whose scored items carry no positive label: the story a neutral tag can hide.
const watchTopicOf = (topics) => [...topics]
    .filter((t) => t.tones.scored >= 2 && t.tones.positive === 0)
    .sort((a, b) => (b.tones.negative - a.tones.negative) || (b.count - a.count))[0] || null;

// ---------------------------------------------------------------------------
// Written analysis: the service's where supplied, otherwise from the figures
// ---------------------------------------------------------------------------

const channelSentence = (channel, brands, leader) => {
    const lead = brands[0];
    const entry = (b) => b.channels[channel.type];
    if (!leader) return `No brand recorded ${channel.label} mentions in this period.`;
    if (leader.key === lead.key) {
        const runner = [...brands].filter((b) => b.key !== lead.key).sort((a, b) => entry(b).mentions - entry(a).mentions)[0];
        return `${short(lead.name)} led ${channel.label} with ${plural(entry(lead).mentions, 'mention')}${runner ? `, ahead of ${short(runner.name)} at ${formatFull(entry(runner).mentions)}` : ''}.`;
    }
    const rank = [...brands].sort((a, b) => entry(b).mentions - entry(a).mentions).findIndex((b) => b.key === lead.key) + 1;
    if (entry(lead).mentions === 0) return `${short(lead.name)} recorded no ${channel.label} mentions; ${short(leader.name)} led with ${formatFull(entry(leader).mentions)}.`;
    return brands.length === 2
        ? `${short(lead.name)} trailed ${short(leader.name)} with ${plural(entry(lead).mentions, 'mention')} against ${formatFull(entry(leader).mentions)}.`
        : `${short(lead.name)} ranked ${rank} of ${brands.length} with ${plural(entry(lead).mentions, 'mention')}, against ${formatFull(entry(leader).mentions)} for ${short(leader.name)}.`;
};

const buildNarrative = ({ report: r, brands, lead, leaders, itemsMode, period, watchTopic, leadTopics }) => {
    const exec = r.executive_summary || {};
    const overview = r.competitive_overview || {};
    const conclusionNode = r.executive_conclusion || {};
    const method = r.evidence_and_methodology || {};
    const sectionText = (name) => str(list(r.report_sections).find((s) => str(s?.section).toLowerCase() === name)?.content);
    const L = short(lead.name);
    const visLeader = leaders.mentions;
    const others = brands.filter((b) => !b.lead);

    const visibilityLine = visLeader && visLeader.key !== lead.key
        ? `${short(visLeader.name)} led on mentions with ${pctText(visLeader.share)} share of voice; ${L} held ${pctText(lead.share)}.`
        : `${L} led the set on mentions with ${pctText(lead.share)} share of voice.`;
    const engagementLine = leaders.engagement
        ? leaders.engagement.key === lead.key
            ? `${L} also recorded the most engagement (${formatMetric(lead.engagement)}).`
            : `${short(leaders.engagement.name)} recorded the most engagement (${formatMetric(leaders.engagement.engagement)}); ${L} recorded ${formatMetric(lead.engagement)}.`
        : '';

    const generatedTitle = visLeader && visLeader.key !== lead.key
        ? `${short(visLeader.name)} leads on visibility; ${L} holds ${pctText(lead.share)} of the conversation`
        : `${L} leads the monitored set with ${pctText(lead.share)} share of voice`;

    const signal = {
        title: str(exec.headline) || generatedTitle,
        body: str(exec.summary) || [visibilityLine, engagementLine].filter(Boolean).join(' '),
    };

    const summary = {
        title: visLeader && visLeader.key !== lead.key
            ? `${short(visLeader.name)} leads on visibility. ${L} should lead with verified stories.`
            : `${L} leads on visibility. Keep the lead with verified stories.`,
        body: sectionText('strategic direction') || str(overview.overall_analysis) || [visibilityLine, engagementLine].filter(Boolean).join(' '),
        position: str(exec.lead_brand_position)
            || `${L} recorded ${plural(lead.mentions, 'mention')}, ${formatMetric(lead.reach)} reported reach and an average score of ${formatScore(lead.score)}.${leadTopics[0] ? ` Its most repeated term was ${leadTopics[0].label} (${plural(leadTopics[0].count, 'item')}).` : ''}`,
        findings: (() => {
            const fromInsights = list(r.competitive_insights)
                .map((item) => ({ title: str(item?.title), body: str(item?.insight) || str(item?.lead_brand_implication) }))
                .filter((item) => item.title && item.body);
            if (fromInsights.length >= 2) return fromInsights.slice(0, 4);
            const fromExec = strings(exec.key_findings, 4).map((body) => ({ title: '', body }));
            if (fromExec.length) return fromExec;
            return [
                { title: 'Visibility', body: visibilityLine },
                engagementLine && { title: 'Engagement', body: engagementLine },
                leaders.score && { title: 'Tone', body: `${short(leaders.score.name)} had the highest average score (${formatScore(leaders.score.score)}); ${L} scored ${formatScore(lead.score)}.` },
                watchTopic && { title: 'Read the story behind the label', body: `None of ${L}’s ${plural(watchTopic.count, 'item')} on ${watchTopic.label} was coded positive. Check headline context before responding.` },
            ].filter(Boolean).slice(0, 4);
        })(),
    };

    const position = {
        body: sectionText('competitive position') || str(overview.overall_analysis) || [visibilityLine, engagementLine,
            leaders.reach ? `${short(leaders.reach.name)} led reported reach at ${formatMetric(leaders.reach.reach)}.` : ''].filter(Boolean).join(' '),
        basis: str(overview.comparison_basis)
            || `Basis: ${itemsMode ? 'screened board totals' : 'report service totals'} for mentions, reach, engagement and average sentiment, ${period}.`,
    };

    // Strengths and gaps, risks and opportunities.
    const generatedStrengths = [];
    const generatedGaps = [];
    const best = (field) => leaders[field] && leaders[field].key === lead.key;
    if (best('engagement')) generatedStrengths.push({ title: 'Highest recorded engagement', body: `${L} recorded ${formatMetric(lead.engagement)} engagement, the most in the set.` });
    if (best('score')) generatedStrengths.push({ title: 'Most favourable average tone', body: `${L}’s average score of ${formatScore(lead.score)} was the highest in the set.` });
    if (best('mentions')) generatedStrengths.push({ title: 'Largest share of voice', body: `${L} held ${pctText(lead.share)} of mentions in the comparison.` });
    const strongest = CI_CHANNELS.map((c) => ({ c, v: lead.channels[c.type].mentions })).sort((a, b) => b.v - a.v)[0];
    if (strongest?.v > 0) generatedStrengths.push({ title: `Most coverage on ${strongest.c.label}`, body: `${plural(strongest.v, 'mention')} came from ${strongest.c.label}, ${pctText(share(strongest.v, lead.mentions))} of ${L}’s total.` });
    if (leadTopics[0]) generatedStrengths.push({ title: 'Specific stories to pitch', body: `${leadTopics.slice(0, 2).map((t) => t.label).join(' and ')} gave ${L} repeated, concrete coverage.` });
    if (visLeader && visLeader.key !== lead.key) generatedGaps.push({ title: `Lower visibility than ${short(visLeader.name)}`, body: `${L} held ${pctText(lead.share)} of mentions against ${pctText(visLeader.share)}.` });
    const weakest = CI_CHANNELS.filter((c) => brands.some((b) => b.channels[c.type].mentions > 0)).map((c) => ({ c, v: lead.channels[c.type].mentions })).sort((a, b) => a.v - b.v)[0];
    if (weakest) generatedGaps.push({ title: `Limited ${weakest.c.label} presence`, body: `${L} recorded ${plural(weakest.v, 'mention')} on ${weakest.c.label}, where peers were active.` });
    if (lead.tones.negative > 0) generatedGaps.push({ title: 'Negative coverage to answer', body: `${plural(lead.tones.negative, 'item')} carried a negative label.` });
    if (watchTopic) generatedGaps.push({ title: `${clampText(watchTopic.label, 26)} needs its own line`, body: `None of its ${plural(watchTopic.count, 'item')} was coded positive.` });
    if (!best('score') && leaders.score) generatedGaps.push({ title: 'Tone below the leader', body: `${L} scored ${formatScore(lead.score)} against ${formatScore(leaders.score.score)} for ${short(leaders.score.name)}.` });

    const strengths = findings(r.lead_brand_strengths, 3);
    const gaps = findings(r.lead_brand_gaps, 3);
    const risks = findings(r.competitive_risks, 3);
    const opportunities = findings(r.competitive_opportunities, 3);

    const generatedRisks = [
        visLeader && visLeader.key !== lead.key && { title: `${short(visLeader.name)} dominates monitored coverage`, body: `A ${pctText(visLeader.share)} share gives it more room to shape the sector conversation.` },
        watchTopic && { title: `${clampText(watchTopic.label, 26)} coverage can turn`, body: 'Neutral-coded items on an unresolved issue can shift tone quickly.' },
        { title: 'Unrelated mentions distort the picture', body: 'Keyword matches can overstate volume and blur sentiment and reach.' },
    ].filter(Boolean);
    const generatedOpportunities = [
        { title: 'Pitch verified milestones', body: `Brief relevant outlets when ${L} has a concrete development to report.` },
        { title: 'Validate before benchmarking', body: 'Keep brand-only baselines so comparisons rest on relevant coverage.' },
        { title: 'Separate delivery from disputes', body: 'Give unresolved issues their own factual update, apart from project news.' },
    ];

    const recommendations = list(r.strategic_recommendations)
        .map((item, order) => ({
            order,
            rank: number(item?.priority) ?? { high: 1, medium: 2, low: 3 }[levelOf(item?.priority)] ?? 4,
            title: str(item?.recommendation),
            body: str(item?.rationale),
            context: str(item?.competitive_context),
            lead: str(item?.owner) || str(item?.suggested_lead) || str(item?.responsible) || str(item?.lead),
            measure: str(item?.success_measure),
            timeframe: str(item?.timeframe) || str(item?.timeline),
        }))
        .filter((item) => item.title)
        .sort((a, b) => (a.rank - b.rank) || (a.order - b.order))
        .slice(0, 3);
    const generatedRecs = [
        { title: 'Validate the baseline', body: 'Remove unrelated keyword matches and keep a brand-only baseline for every brand in the set.', measure: 'Share of mentions verified as brand-relevant', lead: '' },
        { title: 'Publish and pitch', body: `Use ${leadTopics[0] ? `the ${leadTopics[0].label} story` : 'verified milestones'} for targeted news outreach and a regular LinkedIn series.`, measure: 'Relevant news and LinkedIn pickups', lead: '' },
        { title: 'Review and scale', body: 'Review which formats earned relevant coverage; expand those and revise the rest.', measure: 'Verified milestones featured in coverage', lead: '' },
    ];

    const monitor = strings(conclusionNode.metrics_to_monitor, 3);
    const priorities = strings(conclusionNode.lead_brand_priorities, 3);
    const conclusion = {
        ask: priorities[0] || (visLeader && visLeader.key !== lead.key ? `Close the visibility gap to ${short(visLeader.name)} with verified stories.` : `Hold ${L}’s lead with verified, regular updates.`),
        body: str(conclusionNode.conclusion) || `Agree which milestones can be shared, who verifies them and which media pickups count as meaningful. Use verified progress to build visibility where peers lead.`,
        track: (monitor.length ? monitor : ['Validated brand mentions: company-specific items by channel', 'Relevant media pickups: news and LinkedIn mentions that matter to target audiences', 'Milestones in coverage: stories carrying a verified delivery or technical milestone'])
            .map((text) => {
                const [head, ...rest] = text.split(/:\s+|\s+[–-]\s+/);
                return rest.length ? { title: head, body: rest.join(': ') } : { title: text, body: '' };
            }),
    };

    const methodology = {
        summary: str(method.methodology_summary)
            || `The comparison uses ${itemsMode ? 'the board’s screened totals and items' : 'the report service’s per-brand and per-channel totals'} for each brand. Each brand is kept as a distinct keyword; no cross-brand aggregate is calculated beyond share of voice.`,
        coverage: str(method.data_coverage)
            || `Channels: ${listOf(CI_CHANNELS.filter((c) => brands.some((b) => b.channels[c.type].mentions > 0)).map((c) => c.label)) || 'none recorded'}. Period: ${period}.`,
        notes: strings(method.estimation_notes, 3).length ? strings(method.estimation_notes, 3) : [
            'Reach values are platform-derived estimates, not confirmed audience exposure.',
            'Sentiment scores are analytical outputs, not audited reputation measures.',
            'No engagement rates were calculated: platforms report engagement differently.',
        ],
        limitations: strings(method.data_limitations, 5).length ? strings(method.data_limitations, 5) : [
            'Items that do not name a brand are excluded before counting.',
            'Coverage is not exhaustive; a brand with no matched items may still have coverage elsewhere.',
            others.some((b) => b.mentions === 0) ? `${listOf(others.filter((b) => b.mentions === 0).map((b) => short(b.name)))} returned no matched items.` : '',
        ].filter(Boolean),
    };

    return {
        signal,
        summary,
        position,
        strengths: strengths.length ? strengths : generatedStrengths.slice(0, 3),
        gaps: gaps.length ? gaps : generatedGaps.slice(0, 3),
        risks: risks.length ? risks : generatedRisks.slice(0, 3),
        opportunities: opportunities.length ? opportunities : generatedOpportunities.slice(0, 3),
        insight: (() => {
            const item = list(r.competitive_insights).find((i) => str(i?.title));
            return item ? { title: str(item.title), body: [str(item.insight), str(item.lead_brand_implication)].filter(Boolean) } : null;
        })(),
        recommendations: recommendations.length ? recommendations : generatedRecs,
        conclusion,
        methodology,
    };
};

// ---------------------------------------------------------------------------

// `brands` and `brandKeys` are the board's display names and the keys the sentiment
// API returned them under; `summaries` and `mentionsByBrand` follow the same order.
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
    const period = (str(range.label) || periodLabel(start, end)).replace(/(\d)-(\d)/g, '$1–$2');

    const itemsMode = mentionsByBrand.length > 0;
    const boardIndex = (key) => brandKeys.findIndex((boardKey) => sameKey(boardKey, key));
    const keys = brandKeysOf(r, brandKeys);
    const names = keys.map((key) => boardNames[boardIndex(key)] || displayNameOf(key));

    const built = keys.map((key, index) => {
        const at = boardIndex(key);
        return buildBrand({
            key,
            index,
            name: names[index],
            payload: at === -1 ? null : summaries[at],
            items: itemsMode && at !== -1 ? dedupe(mentionsByBrand[at] || []) : [],
            report: r,
            itemsMode: itemsMode && at !== -1,
        });
    });

    const mentionTotal = sumBy(built, (b) => b.mentions);
    const brands = built.map((b) => ({
        ...b,
        share: b.reportedShare ?? (mentionTotal > 0 ? share(b.mentions, mentionTotal) : null),
        shareModelled: b.reportedShare === null,
    }));
    const lead = brands[0] || null;

    const leaders = {
        mentions: leaderOf(brands, 'mentions'),
        reach: leaderOf(brands, 'reach'),
        engagement: leaderOf(brands, 'engagement'),
        share: leaderOf(brands, 'share'),
        score: brands.filter((b) => b.score !== null).reduce((best, b) => (!best || b.score > best.score ? b : best), null),
    };

    // Item-level analysis.
    const allNames = names;
    const topicsByBrand = brands.map((b) => (b.items.length ? buildTopics(b.items, allNames, 10) : []));
    const window = itemsMode ? dailyWindow(brands, start, end) : null;
    const daily = window ? brands.map((b) => dailyOf(b.items, window)) : [];
    const trend = window && lead && lead.items.length
        ? {
            labels: window.labels,
            values: daily[0].map((d) => d.length),
            peaks: peaksOf(daily[0], window, topicsByBrand[0], 2),
            activeDays: daily[0].filter((d) => d.length > 0).length,
            peerSpikes: brands.slice(1)
                .map((b, i) => ({ brand: b, peak: peaksOf(daily[i + 1], window, topicsByBrand[i + 1], 1)[0] }))
                .filter((x) => x.peak),
        }
        : null;
    const watchTopic = lead ? watchTopicOf(topicsByBrand[0] || []) : null;

    const channels = CI_CHANNELS.map((channel) => {
        const leader = brands.filter((b) => b.channels[channel.type].mentions > 0)
            .reduce((best, b) => (!best || b.channels[channel.type].mentions > best.channels[channel.type].mentions ? b : best), null);
        const analysis = lead?.channels[channel.type].analysis || '';
        return {
            ...channel,
            leader,
            hasReach: brands.some((b) => (b.channels[channel.type].reach || 0) > 0),
            hasEngagement: brands.some((b) => (b.channels[channel.type].engagement || 0) > 0),
            sentence: clampText(analysis || channelSentence(channel, brands, leader), 170),
        };
    });

    // The two channels where the visibility gap between the lead and the mention
    // leader (or, when the lead leads, its runner-up) is widest.
    const rival = leaders.mentions && lead && leaders.mentions.key !== lead.key
        ? leaders.mentions
        : [...brands].filter((b) => !b.lead).sort((a, b) => b.mentions - a.mentions)[0] || null;
    const gapChannels = rival && lead
        ? CI_CHANNELS
            .map((c) => ({ channel: c, lead: lead.channels[c.type].mentions, rival: rival.channels[c.type].mentions }))
            .filter((g) => g.lead + g.rival > 0)
            .sort((a, b) => Math.abs(b.rival - b.lead) - Math.abs(a.rival - a.lead))
            .slice(0, 2)
        : [];

    const narrative = lead ? buildNarrative({ report: r, brands, lead, leaders, itemsMode, period, watchTopic, leadTopics: topicsByBrand[0] || [] }) : null;

    const sourceRefs = list(r.evidence_and_methodology?.source_references)
        .map((item) => ({
            title: str(item?.title),
            url: str(item?.url),
            host: hostOf(item?.url) || '',
            platform: str(item?.platform),
            brand: brands.find((b) => sameKey(b.key, item?.brand)) || null,
        }))
        .filter((item) => item.title);
    // Without service references, each brand's most visible items stand in.
    const references = (sourceRefs.length ? sourceRefs : [0, 1].flatMap((rank) => brands
        .map((b) => [...b.items].sort(byVisibility)[rank])
        .map((m, i) => m && ({ title: m.title, url: m.url, host: hostOf(m.url) || sourceOf(m), platform: m.type === 'News' ? 'news' : m.type, brand: brands[i] }))
        .filter(Boolean)))
        .slice(0, 8);

    const insightLeader = rival && lead && rival.mentions > lead.mentions ? rival : lead;

    return {
        hasReport: Boolean(report) && brands.length > 1,
        title: brands.map((b) => b.name).join(' vs '),
        itemsMode,
        period,
        industry: str(meta.industry) || str(meta.sector) || str(r.competitive_overview?.industry),
        runningTitle: `${clampText(brands.slice(0, 2).map((b) => b.name).join(' vs '), 40)}${brands.length > 2 ? ' vs…' : ''}  /  Competitive intelligence`,
        lead,
        brands,
        leaders,
        channels,
        trend,
        watchTopic,
        topicsByBrand,
        sources: brands.map((b) => ({ brand: b, cards: sourcesOf(b.items) })),
        grid: brands.map((b, i) => ({ brand: b, cells: termGrid(b, topicsByBrand[i] || []) })),
        gap: { rival, insightLeader, channels: gapChannels },
        narrative,
        references,
    };
};

export default buildComparativeModel;
