import { clampText, formatCompact, formatFull } from './reportTheme';
import { formatViews, signed1, sumBy, validDate } from './buildReportModel';
import buildSentimentModel, { SENTIMENT_CHANNELS, describe } from './buildSentimentModel';
import { getLocationName, toneOf } from '../../../../utils/sentimentHelpers';

// Turns a Reputation Intelligence report into the deck ReputationReportDocument
// renders on the client's December 2026 template.
//
// Generated from the board, every figure is counted from the brand's screened items
// through the Sentiment Intelligence model (tone, channels, topics, daily movement,
// location tags), and each slide's findings are built from those counts. The report
// service's written analysis (position, drivers, strengths, platform roles, risks,
// opportunities, recommendations, outlook) is used where it supplies it; where it
// does not, a line built from the same figures takes its place.
//
// Rebuilt on My Reports from a saved response, there is no item list: totals come
// from the service, the written sections carry the deck, and slides that need item
// counts are left out.

// ---------------------------------------------------------------------------
// Shared readers (also used by the comparative edition and My Reports)
// ---------------------------------------------------------------------------

export const channelIdOf = (name) => {
    const value = String(name || '').toLowerCase().trim();
    if (value === 'x' || value.includes('twit')) return 'twitter';
    if (value.includes('news')) return 'news';
    if (value.includes('you')) return 'youtube';
    if (value.includes('linked')) return 'linkedin';
    return null;
};

// "Critical", "Very high", "Medium to high" and so on, collapsed to three levels.
export const levelOf = (value) => {
    const v = String(value || '').toLowerCase();
    if (/crit|high|severe|urgent/.test(v)) return 'high';
    if (/low|minor/.test(v)) return 'low';
    return 'medium';
};

const list = (value) => (Array.isArray(value) ? value : []);
const str = (value) => (typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '');
const strings = (value, limit) => list(value).map(str).filter(Boolean).slice(0, limit);
const number = (value) => {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
};

// A date-only string ("2026-09-01") parses as UTC midnight, which is the previous day
// west of Greenwich, so it is read as local time instead.
const toDate = (value) => (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00`)
    : new Date(value));

export const formatPeriod = (start, end) => {
    if (!start || !end) return 'Full monitored period';
    const s = toDate(start);
    const e = toDate(end);
    const month = (date) => date.toLocaleDateString('en-GB', { month: 'long' });

    if (s.toDateString() === e.toDateString()) return `${e.getDate()} ${month(e)} ${e.getFullYear()}`;
    if (s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth()) {
        return `${s.getDate()}–${e.getDate()} ${month(e)} ${e.getFullYear()}`;
    }
    if (s.getFullYear() === e.getFullYear()) {
        return `${s.getDate()} ${month(s)} – ${e.getDate()} ${month(e)} ${e.getFullYear()}`;
    }
    return `${s.getDate()} ${month(s)} ${s.getFullYear()} – ${e.getDate()} ${month(e)} ${e.getFullYear()}`;
};

export const unwrapReport = (body) => {
    const data = body?.data;
    if (body?.success === false || !data || typeof data !== 'object') return null;
    return data.executive_summary || data.reputation_overview ? data : null;
};

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

const NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const Lead = (n) => (n >= 0 && n <= 10 ? NUMBER_WORDS[n] : formatFull(n));
const plural = (n, one, many = `${one}s`) => `${formatFull(n)} ${n === 1 ? one : many}`;
const listOf = (parts) => (parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);
const inline = (label) => (label === 'Online news' ? 'online news' : label);
const toneOfItem = (m) => (typeof m.sentiment === 'number' ? toneOf(m.sentiment) : null);
const byVisibility = (a, b) => (b.views - a.views) || (b.engagement - a.engagement);
const SMALL_SAMPLE = 30;
// Tile figures stay exact, as in the template, until they would no longer fit.
const exact = (n) => (Math.abs(n) < 100_000_000 ? formatFull(n) : formatCompact(n));

// "Headline sentence. The rest." -> { title, body }.
const splitLead = (text) => {
    const clean = str(text);
    if (!clean) return null;
    const match = clean.match(/^(.+?[.!?])\s+(.+)$/s);
    return match ? { title: match[1], body: match[2] } : { title: clean, body: '' };
};

// A link line under a card: "OPEN SOURCE · Business in Cameroon · 4 Nov".
const linkOf = (mention) => {
    if (!mention) return null;
    const d = describe(mention);
    return { url: d.url, source: d.type === 'News' ? d.source : d.channel, date: d.date };
};

// ---------------------------------------------------------------------------
// Stakeholder lens: keyword groups over headlines and snippets
// ---------------------------------------------------------------------------

const STAKEHOLDERS = [
    { key: 'investors', label: 'Investors', terms: ['investor', 'investors', 'shares', 'shareholder', 'shareholders', 'stock', 'dividend', 'results', 'earnings', 'revenue', 'profit', 'pdmr', 'director', 'dealings', 'trading', 'analyst', 'analysts', 'bond', 'financing', 'acquisition', 'stake', 'valuation', 'listing', 'disclosure'] },
    { key: 'authorities', label: 'Public authorities', terms: ['government', 'ministry', 'minister', 'regulator', 'regulatory', 'commission', 'agency', 'senate', 'parliament', 'president', 'governor', 'approval', 'licence', 'license', 'permit', 'authority', 'authorities', 'federal', 'court', 'ruling', 'tribunal', 'arbitration'] },
    { key: 'industry', label: 'Industry peers', terms: ['conference', 'summit', 'panel', 'technical', 'engineering', 'nape', 'exhibition', 'forum', 'industry', 'partner', 'partnership', 'contract', 'supplier', 'operator', 'presentation', 'webinar'] },
    { key: 'communities', label: 'Host communities', terms: ['community', 'communities', 'host', 'residents', 'customers', 'customer', 'youth', 'protest', 'farmers', 'villagers', 'csr', 'scholarship', 'consumers', 'tariff', 'outage', 'compensation', 'local'] },
];

const textOf = (m) => `${m.title || ''} ${m.description || ''}`.toLowerCase();
const wordPattern = (terms) => new RegExp(`(^|[^\\p{L}])(${terms.join('|')})($|[^\\p{L}])`, 'u');

const stakeholderCounts = (items) => STAKEHOLDERS.map((group) => {
    const pattern = wordPattern(group.terms);
    return { label: group.label, count: items.filter((m) => pattern.test(textOf(m))).length };
});

// ---------------------------------------------------------------------------
// Service sections
// ---------------------------------------------------------------------------

const RISK_STANCE = { high: 'Immediate control', medium: 'Active watch', low: 'Verify first' };

// A category for a service strength, from its own wording, as the template labels
// each proof card.
const strengthLabel = (text) => {
    const t = String(text || '').toLowerCase();
    if (/technical|expert|conference|presentation|engineer|professional/.test(t)) return 'Professional credibility';
    if (/project|renewable|hydro|solar|plant|pipeline|milestone/.test(t)) return 'Project narrative';
    if (/investor|share|market|financ|results/.test(t)) return 'Investor confidence';
    if (/news|media|coverage|article|press|visibility|footprint/.test(t)) return 'Earned-media visibility';
    return 'Reputation strength';
};
// Whether a count opened the sentence, so the next one is written in lower case.
const outsideLead = (n) => Boolean(n);

// Owner a recommendation most likely sits with, from its own wording. Shown as a
// suggested owner, as in the template.
const ownerOf = (text) => {
    const t = String(text || '').toLowerCase();
    if (/legal|arbitration|claim|lawsuit|litigation|disclosure|filing|investor|shareholder|regulator/.test(t)) return 'Investor relations + legal';
    if (/monitor|track|audit|measure|listening|baseline|review|screen|exclu|attribut|data/.test(t)) return 'Media intelligence';
    return 'Corporate affairs';
};

const readService = (r) => {
    const overview = r.reputation_overview || {};
    const exec = r.executive_summary || {};
    const audience = r.audience_and_visibility || {};
    const outlook = r.reputation_outlook || {};
    const drivers = r.conversation_drivers || {};
    const platforms = list(r.sentiment_analysis?.platforms);
    const analysis = r.platform_analysis || {};
    const sectionText = (...names) => names.map((name) => str(list(r.report_sections).find((s) => str(s?.section).toLowerCase() === name)?.content)).find(Boolean) || '';
    const driver = (item) => ({ title: str(item?.topic) || str(item?.title), body: str(item?.description) || str(item?.impact) });

    return {
        headline: str(exec.headline),
        summary: str(exec.summary),
        position: splitLead(overview.narrative) || splitLead(exec.overall_reputation_assessment),
        score: number(overview.reputation_score) ?? number(exec.reputation_score),
        outlook: str(outlook.outlook),
        confidence: str(outlook.confidence),
        watchpoints: strings(outlook.key_watchpoints, 5),
        mentions: number(audience.total_mentions),
        reach: number(audience.total_reach),
        sentiment: number(r.sentiment_analysis?.overall?.average_score),
        sentimentLabel: str(r.sentiment_analysis?.overall?.classification),
        channels: Object.fromEntries(['news', 'twitter', 'youtube', 'linkedin'].map((id) => {
            const row = platforms.find((item) => channelIdOf(item?.platform) === id) || {};
            const detail = analysis[id] || {};
            return [id, {
                mentions: number(row.mentions),
                reach: number(row.reach),
                score: number(row.average_score),
                role: str(detail.role),
                analysis: str(detail.analysis) || str(row.analysis),
            }];
        })),
        assets: list(drivers.positive_drivers).map(driver).filter((d) => d.title).slice(0, 4),
        pressures: list(drivers.negative_drivers).map(driver).filter((d) => d.title).slice(0, 4),
        strengths: list(r.key_reputation_strengths)
            .map((item) => ({ title: str(item?.title), body: str(item?.description), evidence: str(item?.evidence) }))
            .filter((item) => item.title)
            .slice(0, 4),
        risks: list(r.reputation_risks)
            .map((item) => ({
                title: str(item?.title),
                level: levelOf(item?.severity),
                body: str(item?.recommended_response) || str(item?.potential_impact),
            }))
            .filter((item) => item.title)
            .slice(0, 4),
        opportunities: list(r.reputation_opportunities)
            .map((item) => ({ title: str(item?.title), body: str(item?.recommended_action) || str(item?.description) }))
            .filter((item) => item.title)
            .slice(0, 4),
        recommendations: list(r.strategic_recommendations)
            .map((item, index) => ({
                rank: number(item?.priority) ?? { high: 1, medium: 2, low: 3 }[levelOf(item?.priority)] ?? index + 1,
                order: index,
                title: str(item?.recommendation),
                reason: str(item?.reason) || str(item?.rationale),
                impact: str(item?.expected_impact) || str(item?.success_measure),
                owner: str(item?.owner) || str(item?.responsible_team) || str(item?.department),
            }))
            .filter((item) => item.title)
            .sort((a, b) => (a.rank - b.rank) || (a.order - b.order))
            .slice(0, 5),
        location: r.location_insights?.available ? str(r.location_insights.analysis) : '',
        lens: sectionText('stakeholder lens', 'stakeholder analysis', 'stakeholders'),
        conclusion: splitLead(sectionText('conclusion', 'executive conclusion')),
    };
};

// ---------------------------------------------------------------------------
// Findings from the items
// ---------------------------------------------------------------------------

const buildFromItems = ({ base, svc, brand }) => {
    const { tone, channels, topics, movement, audience, signals, news, social } = base;
    const items = base.items;
    const byType = Object.fromEntries(channels.map((c) => [c.type, c]));
    const newsTones = byType.News.tones;
    const { leadTopic, watchTopic } = signals;
    const negatives = items.filter((m) => toneOfItem(m) === 'negative').sort(byVisibility);
    const negLeader = [...channels].sort((a, b) => b.tones.negative - a.tones.negative)[0];
    const topItemOf = (topic) => (topic ? [...topic.items].sort(byVisibility)[0] : null);
    const [peak, next] = movement.peaks;

    // Readout.
    const newsFavourable = newsTones.scored > 0 && newsTones.positive / newsTones.scored >= 0.5;
    const position = svc.position || {
        title: !tone.hasCounts
            ? `Coverage leaned ${tone.dominant} on the average score.`
            : tone.negative > tone.positive
                ? 'Negative coverage outweighed favourable coverage.'
                : newsFavourable
                    ? 'Company-relevant news coverage was mostly favourable.'
                    : `Coverage was mostly ${tone.dominant}.`,
        body: [
            leadTopic ? `${leadTopic.label} coverage offers credible material for communications.` : '',
            watchTopic ? `${watchTopic.label} calls for a measured, factual response.` : '',
            tone.negative > 0 ? `${plural(tone.negative, 'negative-coded item')} need an owner.` : '',
        ].filter(Boolean).join(' ') || `${plural(tone.total, 'item')} matched in this period.`,
    };
    const moved = peak
        ? {
            title: peak.topics.length ? `${listOf(peak.topics)} coverage` : 'The busiest day',
            body: `The ${peak.long} peak (${plural(peak.count, 'item')})${peak.topics.length ? ` combined reports on ${listOf(peak.topics)}` : ''}.${next ? ` The next busiest day was ${next.long} (${next.count}).` : ''}`,
        }
        : { title: 'No dated coverage', body: 'No matched item carried a publication date, so movement cannot be shown.' };
    const helped = svc.assets[0] || svc.strengths[0]
        || (leadTopic
            ? { title: leadTopic.label, body: `${leadTopic.tones.positive} of ${leadTopic.count} items on ${leadTopic.label} were positive-coded, the most of any repeated term.` }
            : { title: 'Neutral, factual coverage', body: 'No repeated term carried positive coverage; factual updates kept the tone neutral.' });
    const watch = svc.watchpoints.length
        ? { title: 'Watchpoints', body: listOf(svc.watchpoints.slice(0, 3)) }
        : svc.pressures[0]
            || (tone.negative > 0
                ? { title: 'Negative coverage', body: `${plural(tone.negative, 'item')} carried a negative label, most on ${negLeader.label}. Coordinate each response with its owner.` }
                : watchTopic
                    ? { title: watchTopic.label, body: `None of its ${plural(watchTopic.count, 'item')} was coded positive. Follow material updates and coordinate any response with the issue owner.` }
                    : { title: 'Material updates', body: 'Follow disclosures, milestones and any new issue stream, and coordinate responses with their owners.' });

    // Channel architecture.
    const peakLine = peak
        ? `Peak: ${peak.short} (${peak.count})${peak.topics.length ? `, on ${listOf(peak.topics)}` : ''}.${next ? ` Next: ${next.short} (${next.count})${next.topics.length ? `, on ${listOf(next.topics)}` : ''}.` : ''}`
        : 'No dated items to plot.';

    // Sentiment issue card.
    const issue = tone.negative > 0
        ? {
            title: `${plural(tone.negative, 'negative-coded item')} ${tone.negative === 1 ? 'needs' : 'need'} a response`,
            body: `Most sit on ${negLeader.label}. Route each to its owner with the original post${negatives[0] ? `; the most visible is “${clampText(negatives[0].title, 70)}”` : ''}.`,
        }
        : watchTopic
            ? {
                title: 'Neutral coverage can still raise a material issue',
                body: `No screened item was coded negative. The ${plural(watchTopic.count, 'neutral-coded item')} on ${watchTopic.label} carried no positive label, so ${watchTopic.label} remains a watchpoint.`,
            }
            : { title: 'No material issue flagged by the labels', body: 'Labels describe language, not consequence. Keep reviewing neutral items for developments the labels miss.' };

    // Platform analysis.
    const ROLE = {
        News: 'Credibility and scrutiny',
        Twitter: 'Commentary and rapid updates',
        Youtube: 'Video awareness',
        Linkedin: 'Professional audience',
    };
    const platformCards = [
        ['Twitter', 'twitter', 'green'],
        ['News', 'news', 'blue'],
        ['Youtube', 'youtube', 'cream'],
        ['Linkedin', 'linkedin', 'blue'],
    ].map(([type, id, tint]) => {
        const c = byType[type];
        const service = svc.channels[id];
        if (c.count === 0) {
            return {
                type,
                label: `${c.label} · no match`,
                title: 'No company-relevant item captured',
                body: `No ${c.label} item passed the inclusion rules. The sample cannot show how stakeholders discussed ${brand} on ${c.label}.`,
                link: null,
                tint: 'panel',
            };
        }
        const cTopics = topics
            .map((t) => ({ label: t.label, n: t.items.filter((m) => m.type === type).length }))
            .filter((t) => t.n > 0)
            .sort((a, b) => b.n - a.n)
            .slice(0, 3)
            .map((t) => t.label);
        const top = [...c.items].sort(byVisibility)[0];
        const single = c.count === 1;
        const generated = single
            ? `The single ${c.unit}${cTopics[0] ? ` covered ${cTopics[0]}` : ` was ${describe(top).title ? `“${clampText(describe(top).title, 60)}”` : 'captured'}`}. Its ${toneOfItem(top) || 'unscored'} label${top.views ? ` and ${formatViews(top.views)} recorded views` : ''} do not establish a wider pattern.`
            : `${Lead(c.tones.positive)} of ${c.count} ${c.units} ${c.tones.positive === 1 ? 'was' : 'were'} positive-coded${c.tones.negative ? `, ${c.tones.negative} negative` : ''}.${cTopics.length ? ` Coverage included ${listOf(cTopics)}.` : ''}`;
        return {
            type,
            label: `${c.label} · ${plural(c.count, 'item')}`,
            title: service.role || (single ? 'One item, not a trend' : ROLE[type]),
            body: service.analysis || generated,
            link: linkOf(top),
            tint,
        };
    });

    // Narrative map.
    const positiveTopics = [...topics].filter((t) => t.tones.positive > 0)
        .sort((a, b) => (b.tones.positive - a.tones.positive) || (b.count - a.count));
    const assets = svc.assets.length ? svc.assets : positiveTopics.slice(0, 4).map((t) => ({
        title: t.label,
        body: `${t.tones.positive} of ${plural(t.count, 'item')} positive-coded${sumBy(t.items, (m) => m.views) ? `; ${formatViews(sumBy(t.items, (m) => m.views))} recorded views or proxy units` : ''}.`,
    }));
    const pressureTopics = [...topics].filter((t) => t.tones.scored >= 2 && t.tones.positive === 0)
        .sort((a, b) => (b.tones.negative - a.tones.negative) || (b.count - a.count));
    const pressures = svc.pressures.length ? svc.pressures : [
        ...pressureTopics.slice(0, 2).map((t) => ({
            title: t.label,
            body: `${plural(t.count, 'item')}, none positive-coded${t.tones.negative ? `; ${t.tones.negative} negative` : ''}. Neutral language can still carry a substantive issue.`,
        })),
        tone.negative > 0 && { title: 'Negative-coded coverage', body: `${plural(tone.negative, 'item')} carried a negative label, most on ${negLeader.label}.` },
        { title: 'Entity ambiguity', body: 'Unrelated name matches are screened out, but ambiguous mentions can still inflate attention.' },
        { title: 'Limited stakeholder evidence', body: 'The monitored content does not measure how stakeholders responded.' },
    ].filter(Boolean).slice(0, 4);
    const groups = stakeholderCounts(items).sort((a, b) => b.count - a.count);
    const lens = svc.lens || `Items touching each group: ${groups.map((g) => `${g.label} ${g.count}`).join(' · ')} (keyword-mapped). These show where questions are likely to come from, not measured stakeholder opinions.`;

    // Proof system.
    const topicFor = (text) => {
        const words = String(text || '').toLowerCase().split(/\W+/).filter((w) => w.length > 3);
        return topics.find((t) => words.some((w) => t.label.toLowerCase().includes(w))) || null;
    };
    const posNews = byType.News.items.filter((m) => toneOfItem(m) === 'positive').sort(byVisibility)[0];
    const topNews = [...byType.News.items].sort(byVisibility)[0];
    const socialItems = items.filter((m) => m.type !== 'News');
    const topSocial = [...socialItems].sort((a, b) => (b.engagement - a.engagement) || (b.views - a.views))[0];
    const proof = svc.strengths.length
        ? svc.strengths.map((s) => ({ label: strengthLabel(`${s.title} ${s.body} ${s.evidence}`), title: s.title, body: s.body || s.evidence, link: linkOf(topItemOf(topicFor(`${s.title} ${s.evidence}`))) }))
        : [
            newsTones.positive > 0 && {
                label: 'Sector visibility',
                title: 'Favourable earned media',
                body: `${Lead(newsTones.positive)} of ${plural(byType.News.count, 'screened news item')} ${newsTones.positive === 1 ? 'was' : 'were'} positive-coded. Use the articles as evidence of coverage, not independent proof of delivery.`,
                link: linkOf(posNews),
            },
            topSocial && topSocial.engagement > 0 && {
                label: 'Audience response',
                title: 'The most-engaged social post',
                body: `The ${describe(topSocial).channel} post on ${describe(topSocial).date} drew ${formatViews(topSocial.views)} views and ${plural(topSocial.engagement, 'recorded action')}.`,
                link: linkOf(topSocial),
            },
            leadTopic && {
                label: 'Narrative asset',
                title: 'A concrete story to follow',
                body: `${leadTopic.label} featured in ${plural(leadTopic.count, 'item')} across ${listOf(SENTIMENT_CHANNELS.filter((c) => leadTopic.items.some((m) => m.type === c.type)).map((c) => inline(c.label)))}. Cite reported facts separately from any later milestone.`,
                link: linkOf(topItemOf(leadTopic)),
            },
            byType.News.count > 0 && {
                label: 'Earned-media visibility',
                title: 'A measurable news footprint',
                body: `${plural(byType.News.count, 'online item')} carried about ${formatViews(news.views)} visibility proxy units; that does not establish reader counts or unique reach.`,
                link: linkOf(topNews),
            },
        ].filter(Boolean).slice(0, 4);

    // Risk and opportunity radar.
    const lowChannels = channels.filter((c) => c.count > 0 && c.count <= 2).map((c) => c.label);
    const risks = svc.risks.length
        ? svc.risks.map((rk) => ({ title: `${RISK_STANCE[rk.level]} · ${rk.title}`, body: rk.body }))
        : [
            tone.negative > 0
                ? { title: 'Immediate control · negative coverage', body: `${plural(tone.negative, 'item')} carried a negative label, most on ${negLeader.label}. Route each to its owner.` }
                : { title: 'Immediate control · monitoring noise', body: 'Investigate when an apparent volume spike contains ambiguous or sensitive keyword matches.' },
            watchTopic && { title: `Active watch · ${clampText(watchTopic.label, 26)}`, body: 'Escalate on a material filing, ruling, status change or conflicting disclosure.' },
            { title: 'Verify first · adverse coverage', body: 'Confirm company attribution, substance and amplification before escalating a new issue.' },
            lowChannels.length && { title: 'Coverage gap · low-volume channels', body: `${listOf(lowChannels)}: wait for corroborated items across periods before assigning a direction.` },
        ].filter(Boolean).slice(0, 4);
    const opportunities = svc.opportunities.length ? svc.opportunities : [
        leadTopic && { title: `${clampText(leadTopic.label, 30)} storytelling`, body: 'Show the verified stage, the next milestone and what it means for stakeholders.' },
        topSocial && topSocial.engagement > 0 && { title: 'Thought leadership', body: `Turn the best-performing ${describe(topSocial).channel} content into clear, sourced explainers.` },
        newsTones.positive > 0 && { title: 'Earned media', body: 'Brief the outlets that already covered the company favourably when there is a real update.' },
        { title: 'Measurement quality', body: 'Audit exclusions weekly and count only attributable coverage in the report.' },
    ].filter(Boolean).slice(0, 4);
    const radarLine = `Lead with ${leadTopic ? `${leadTopic.label} evidence` : 'delivery proof'}; keep ${watchTopic ? `the ${watchTopic.label} response` : 'issue responses'} and monitoring controls separate.`;
    const radarLink = watchTopic ? { ...linkOf(topItemOf(watchTopic)), label: `${watchTopic.label} coverage` } : null;

    // Recommendations.
    const recommendations = svc.recommendations.length
        ? svc.recommendations.map((rec) => ({
            owner: rec.owner || ownerOf(`${rec.title} ${rec.reason}`),
            title: rec.title,
            body: [rec.reason, rec.impact && `Success: ${rec.impact}`].filter(Boolean).join(' '),
        }))
        : [
            { owner: 'Media intelligence', title: 'Keep only attributable mentions', body: `Audit excluded matches weekly. Success: each reported item has a clear link to ${brand}.` },
            { owner: 'Corporate affairs', title: leadTopic ? `Lead with ${clampText(leadTopic.label, 26)} evidence` : 'Lead with verifiable evidence', body: 'Prepare sourced updates on the strongest stories. Success: coverage cites a verifiable milestone or contribution.' },
            (watchTopic || tone.negative > 0) && { owner: 'Investor relations + legal', title: `Prepare one cleared line${watchTopic ? ` on ${clampText(watchTopic.label, 24)}` : ''}`, body: 'Distinguish claims, procedural updates and outcomes. Success: accurate descriptions in priority coverage.' },
            { owner: 'Corporate affairs', title: 'Verify new adverse signals before responding', body: 'Check authorship, relevance and traction. Success: no public escalation on an unverified post.' },
            { owner: 'Media intelligence', title: 'Set a recurring channel-quality review', body: 'Track attribution, views and observed actions by channel. Compare trends only on a consistent basis.' },
        ].filter(Boolean).slice(0, 5);
    const watchpoints = svc.watchpoints.length
        ? listOf(svc.watchpoints)
        : `${listOf([
            ...pressureTopics.slice(0, 2).map((t) => `${t.label} developments`),
            leadTopic && `${leadTopic.label} milestones`,
            'any negative-coded coverage',
        ].filter(Boolean))}.`;

    // Conclusion and method note.
    const total = tone.total;
    const small = total > 0 && total < SMALL_SAMPLE;
    const countries = audience.rows.filter((r) => r.kind === 'country').slice(0, 3);
    const outside = [
        audience.regional && `${Lead(audience.regional)} regional ${audience.regional === 1 ? 'tag' : 'tags'}`,
        audience.none && `${(outsideLead(audience.regional) ? Lead(audience.none).toLowerCase() : Lead(audience.none))} ${audience.none === 1 ? 'blank' : 'blanks'}`,
    ].filter(Boolean);
    const conclusion = svc.conclusion || {
        title: tone.hasCounts && tone.negative > tone.positive
            ? 'Contain the negative coverage before amplifying the positive.'
            : tone.hasCounts && tone.positive > 0
                ? 'Strengthen the reputation with evidence of delivery.'
                : 'Give neutral coverage a verifiable story.',
        body: [
            newsFavourable ? 'Relevant news was mostly favourable' : `Coverage was mostly ${tone.dominant}`,
            small ? ', but the screened sample is too small to establish broad trust or a change in reputation.' : '; it describes coverage, not verified public opinion.',
            svc.outlook ? ` The report service rates the outlook ${svc.outlook.toLowerCase()}${svc.confidence ? ` (${svc.confidence.toLowerCase()} confidence)` : ''}.` : ' Treat the outlook as conditional on delivery and material disclosures.',
        ].join(''),
    };
    const method = [
        {
            title: 'Coverage and inclusion',
            tint: 'blue',
            body: `All analysis uses the ${plural(total, `distinct ${brand} item`)} that passed brand-relevance screening. Monitoring window: ${base.period.label}.${base.method.lastItem ? ` Latest matched item: ${base.method.lastItem}.` : ''}`,
        },
        {
            title: 'What the sample can support',
            tint: 'cream',
            body: `${small ? `${Lead(total)} items provide a snapshot of monitored coverage. The sample does not support a change in public trust or a momentum rating` : `${plural(total, 'item')} describe monitored coverage, not verified public opinion. Trust and momentum need a comparable earlier period`}.${svc.score !== null ? ` The report service’s ${Math.round(svc.score)}/100 score is its own assessment, not a verified trust measure.` : ''}`,
        },
        {
            title: 'Counting and measurement',
            tint: 'green',
            body: 'Canonical URLs and post IDs remove repeats. Items that name the brand count; unrelated name matches do not. Social views and recorded actions are kept separate from the publisher visibility proxy.',
        },
        {
            title: 'Geography and evidence limits',
            tint: 'panel',
            body: `${countries.length ? `Country tags: ${countries.map((c) => `${c.name} ${c.count}`).join(', ')}.` : 'No item carried a country tag.'}${outside.length ? ` ${listOf(outside)} remain outside that split.` : ''} Tags are not audience locations; no public-opinion inference is made.`,
        },
    ];

    return {
        readout: { position, moved, helped, watch },
        peakLine,
        issue,
        platformCards,
        narrative: { assets, pressures, lens },
        proof,
        radar: { risks, opportunities, line: radarLine, link: radarLink },
        recommendations,
        watchpoints,
        conclusion,
        method,
        socialViewChannels: social.channels.filter((c) => c.views > 0).map((c) => c.label),
    };
};

// ---------------------------------------------------------------------------
// Findings from a saved response alone
// ---------------------------------------------------------------------------

const buildFromService = ({ svc, brand, period }) => {
    const channelRow = (id, label) => ({ id, label, count: svc.channels[id].mentions ?? 0, reach: svc.channels[id].reach });
    const rows = [channelRow('twitter', 'X'), channelRow('news', 'Online news'), channelRow('youtube', 'YouTube'), channelRow('linkedin', 'LinkedIn')];
    const total = svc.mentions ?? sumBy(rows, (r) => r.count);
    return {
        rows,
        total,
        readout: {
            position: svc.position || (svc.headline ? { title: svc.headline, body: '' } : null),
            moved: svc.assets[0] || svc.pressures[0] || null,
            helped: svc.strengths[0] || svc.assets[1] || null,
            watch: svc.watchpoints.length ? { title: 'Watchpoints', body: listOf(svc.watchpoints.slice(0, 3)) } : svc.pressures[0] || null,
        },
        platformCards: [['twitter', 'X', 'green'], ['news', 'Online news', 'blue'], ['youtube', 'YouTube', 'cream'], ['linkedin', 'LinkedIn', 'blue']]
            .map(([id, label, tint]) => {
                const c = svc.channels[id];
                const count = c.mentions ?? 0;
                return {
                    type: id,
                    label: count ? `${label} · ${plural(count, 'item')}` : `${label} · no match`,
                    title: c.role || (count ? `${label} coverage` : 'No company-relevant item captured'),
                    body: c.analysis || (count ? `${plural(count, 'mention')}${c.score !== null ? ` with an average score of ${c.score > 0 ? '+' : ''}${c.score.toFixed(2)}` : ''}.` : `The report service recorded no ${label} mentions.`),
                    link: null,
                    tint: count ? tint : 'panel',
                };
            }),
        narrative: (svc.assets.length || svc.pressures.length)
            ? { assets: svc.assets, pressures: svc.pressures.length ? svc.pressures : svc.risks.map((rk) => ({ title: rk.title, body: rk.body })), lens: svc.lens || 'These are communications needs, not measured stakeholder opinions.' }
            : null,
        proof: svc.strengths.map((s) => ({ label: strengthLabel(`${s.title} ${s.body} ${s.evidence}`), title: s.title, body: s.body || s.evidence, link: null })),
        radar: {
            risks: svc.risks.map((rk) => ({ title: `${RISK_STANCE[rk.level]} · ${rk.title}`, body: rk.body })),
            opportunities: svc.opportunities,
            line: 'Risks and opportunities as assessed by the report service.',
            link: null,
        },
        recommendations: svc.recommendations.map((rec) => ({
            owner: rec.owner || ownerOf(`${rec.title} ${rec.reason}`),
            title: rec.title,
            body: [rec.reason, rec.impact && `Success: ${rec.impact}`].filter(Boolean).join(' '),
        })),
        watchpoints: svc.watchpoints.length ? listOf(svc.watchpoints) : '',
        conclusion: svc.conclusion || {
            title: svc.headline || 'Reputation intelligence summary',
            body: [svc.summary, svc.outlook && `Outlook: ${svc.outlook}${svc.confidence ? ` (${svc.confidence.toLowerCase()} confidence)` : ''}.`].filter(Boolean).join(' '),
        },
        method: [
            { title: 'Coverage and inclusion', tint: 'blue', body: `Figures are the report service’s totals for ${brand}: ${plural(total, 'mention')} across ${period}.` },
            { title: 'What the sample can support', tint: 'cream', body: `The service’s figures describe monitored coverage, not verified public opinion.${svc.score !== null ? ` Its ${Math.round(svc.score)}/100 score is its own assessment, not a verified trust measure.` : ''}` },
            { title: 'Counting and measurement', tint: 'green', body: 'Saved reports keep the service’s totals, not the item list, so tone counts, daily movement and linked sources are not shown.' },
            { title: 'Geography and evidence limits', tint: 'panel', body: svc.location || 'Location signals were not available for this report. No public-opinion inference is made.' },
        ],
    };
};

// ---------------------------------------------------------------------------

export const buildReputationModel = ({ brand, summary = {}, mentions = [], response, startDate, endDate }) => {
    const report = unwrapReport(response);
    const r = report || {};
    const meta = r.report_metadata || {};
    const range = meta.reporting_period || {};
    const start = validDate(startDate) ? startDate : range.start_date && toDate(range.start_date);
    const end = validDate(endDate) ? endDate : range.end_date && toDate(range.end_date);
    const brandName = str(meta.brand_name) || brand || '—';
    const svc = readService(r);
    const itemsMode = mentions.length > 0;
    const name = clampText(brandName, 40);

    const shell = { hasReport: Boolean(report), brand: brandName, itemsMode, score: svc.score };

    if (itemsMode) {
        const base = buildSentimentModel({
            brands: [brandName],
            summaries: [summary],
            mentionsByBrand: [mentions],
            startDate: start,
            endDate: end,
            getLocationName,
        });
        const { tone, news, social, channels } = base;
        const found = buildFromItems({ base, svc, brand: name });
        const views = social.views;
        return {
            ...shell,
            base,
            period: base.period,
            cover: {
                ring: { total: tone.total, tone },
                tiles: [
                    { label: 'Screened mentions', value: formatFull(tone.total), note: 'Distinct company-relevant items', tint: 'green' },
                    { label: 'News / social', value: `${news.count} / ${social.count}`, note: 'Matched items by source type', tint: 'blue' },
                    tone.hasCounts
                        ? { label: 'Positive / neutral', value: `${tone.positive} / ${tone.neutral}`, note: tone.negative ? `${plural(tone.negative, 'negative-coded item')}` : 'No negative-coded items', tint: 'green' }
                        : { label: 'Net tone (pp)', value: signed1(tone.net), note: 'From the average score', tint: 'green' },
                    { label: 'Social views', value: formatFull(views), note: `Reported ${found.socialViewChannels.length ? listOf(found.socialViewChannels) : 'social'} views`, tint: 'cream' },
                ],
                signal: {
                    title: svc.headline || base.signals.cover.title,
                    body: base.signals.cover.body,
                },
            },
            architecture: {
                rows: [...channels].sort((a, b) => b.count - a.count).map((c) => ({ type: c.type, label: c.label, count: c.count })),
                tiles: [
                    { label: 'X · recorded views', value: formatFull(channels.find((c) => c.type === 'Twitter').views), note: plural(channels.find((c) => c.type === 'Twitter').count, 'matched post'), tint: 'blue' },
                    { label: 'YouTube · recorded views', value: formatFull(channels.find((c) => c.type === 'Youtube').views), note: plural(channels.find((c) => c.type === 'Youtube').count, 'matched video'), tint: 'blue' },
                    { label: 'News · visibility proxy', value: formatFull(news.views), note: 'Proxy units; not people', tint: 'cream' },
                    base.measured[3] && { ...base.measured[3], label: 'Social actions', note: `Likes and comments; ${base.measured[3].note.charAt(0).toLowerCase()}${base.measured[3].note.slice(1)}` },
                ],
                movement: base.movement,
                peakLine: found.peakLine,
                note: 'Recorded social views and news visibility proxy units are not comparable and should not be added together. Unique reach is unavailable.',
            },
            sentiment: { tone, channels, issue: found.issue, netLabel: base.netLabel },
            ...found,
        };
    }

    // A saved report: the service's totals and written sections only.
    const period = { label: formatPeriod(range.start_date || startDate, range.end_date || endDate), timeZone: '' };
    const found = buildFromService({ svc, brand: name, period: period.label });
    const newsCount = found.rows.find((row) => row.id === 'news').count;
    return {
        ...shell,
        base: null,
        period,
        cover: {
            ring: { total: found.total, channels: found.rows },
            tiles: [
                { label: 'Reported mentions', value: formatFull(found.total), note: 'Report service total', tint: 'green' },
                { label: 'News / social', value: `${newsCount} / ${Math.max(0, found.total - newsCount)}`, note: 'Mentions by source type', tint: 'blue' },
                { label: 'Average sentiment', value: svc.sentiment === null ? '—' : `${svc.sentiment > 0 ? '+' : ''}${svc.sentiment.toFixed(3)}`, note: svc.sentimentLabel || 'Report service score', tint: 'green' },
                { label: 'Reported reach', value: svc.reach === null ? '—' : exact(svc.reach), note: 'Platform estimate, not unique people', tint: 'cream' },
            ],
            signal: { title: svc.headline || 'Reputation intelligence summary', body: clampText(svc.summary, 220) },
        },
        architecture: {
            rows: found.rows.map((row) => ({ type: row.id, label: row.label, count: row.count })),
            tiles: found.rows.map((row) => ({ label: `${row.label} · reported reach`, value: row.reach === null ? '—' : exact(row.reach), note: plural(row.count, 'mention'), tint: row.id === 'news' ? 'cream' : 'blue' })),
            movement: null,
            peakLine: '',
            note: 'Reach figures are the report service’s platform estimates, not unique people, and are not comparable across channels.',
        },
        sentiment: null,
        ...found,
    };
};

export default buildReputationModel;
