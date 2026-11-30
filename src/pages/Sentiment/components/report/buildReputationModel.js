import { DECK_COLORS as C, clampText, formatFull } from './reportTheme';
import {
    buildReportModel,
    byImpact,
    countTones,
    describeItem,
    pct1,
    periodLabel,
    share,
    sumBy,
    validDate,
} from './buildReportModel';
import { getLocationName } from '../../../../utils/sentimentHelpers';

// Turns a Reputation Intelligence report into the slide deck ReputationReportDocument
// renders.
//
// Two sources, in order of preference:
//  - The board's own items (`mentions`), when the report is generated from the
//    Sentiment board. The sentiment deck's model is built from them, so tone,
//    themes, trend and geography are counted, and the stakeholder map, risk table
//    and evidence log are measured against the same items.
//  - The report service's response alone, when a saved report is rebuilt on My
//    Reports. Its per-channel totals, reputation score, risks and recommendations
//    carry the deck; slides that need items are dropped.
//
// The service's reputation score, status, risks and recommendations are shown
// where it supplies them and labelled as the service's assessment.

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

export const toneLabel = (score) => {
    if (score === null || score === undefined) return 'Unscored';
    const magnitude = Math.abs(score);
    if (magnitude < 0.05) return 'Neutral';
    if (magnitude < 0.1) return score > 0 ? 'Mildly positive' : 'Mildly negative';
    return score > 0 ? 'Positive' : 'Negative';
};

const list = (value) => (Array.isArray(value) ? value : []);
const str = (value) => (typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '');
const strings = (value, limit) => list(value).map(str).filter(Boolean).slice(0, limit);
const number = (value) => {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
};
const capitalize = (value) => value.replace(/^\w/, (char) => char.toUpperCase());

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
// Stakeholder map
// ---------------------------------------------------------------------------

// Keyword-mapped from headlines and snippets. An item can map to more than one group;
// the tone shown is the item label, never the group's opinion.
const STAKEHOLDERS = [
    {
        key: 'authorities',
        short: 'Public authorities',
        label: 'Public authorities',
        color: C.green,
        terms: ['government', 'ministry', 'minister', 'regulator', 'regulatory', 'commission', 'agency', 'senate', 'parliament',
            'president', 'governor', 'approval', 'licence', 'license', 'permit', 'authority', 'authorities', 'federal',
            'court', 'ruling', 'tribunal', 'arbitration', 'agreement', 'signs', 'deal'],
    },
    {
        key: 'investors',
        short: 'Investors',
        label: 'Investors and markets',
        color: C.blue,
        terms: ['investor', 'investors', 'shares', 'shareholder', 'shareholders', 'stock', 'dividend', 'results', 'earnings',
            'revenue', 'profit', 'pdmr', 'director', 'dealings', 'trading', 'analyst', 'analysts', 'bond', 'financing',
            'acquisition', 'stake', 'valuation', 'listing'],
    },
    {
        key: 'industry',
        short: 'Industry peers',
        label: 'Industry and technical peers',
        color: C.purple,
        terms: ['conference', 'summit', 'panel', 'technical', 'engineering', 'nape', 'exhibition', 'forum', 'industry',
            'partner', 'partnership', 'contract', 'supplier', 'operator', 'presentation', 'webinar'],
    },
    {
        key: 'communities',
        short: 'Communities',
        label: 'Communities and customers',
        color: C.orange,
        terms: ['community', 'communities', 'host', 'residents', 'customers', 'customer', 'youth', 'protest', 'farmers',
            'villagers', 'csr', 'scholarship', 'consumers', 'tariff', 'outage', 'compensation'],
    },
];

const textOf = (mention) => `${mention.title || ''} ${mention.description || ''}`.toLowerCase();
const wordPattern = (terms) => new RegExp(`(^|[^\\p{L}])(${terms.join('|')})($|[^\\p{L}])`, 'u');

const buildStakeholders = (mentions) => {
    const total = mentions.length;
    const mapped = new Set();
    const groups = STAKEHOLDERS.map((group) => {
        const pattern = wordPattern(group.terms);
        const items = mentions.filter((m) => pattern.test(textOf(m)));
        items.forEach((m) => mapped.add(m));
        const top = [...items].sort(byImpact)[0];
        return {
            key: group.key,
            label: group.label,
            short: group.short,
            color: group.color,
            items: items.length,
            share: share(items.length, total),
            tones: countTones(items),
            actions: sumBy(items, (m) => m.engagement),
            views: sumBy(items, (m) => m.views),
            top: top ? describeItem(top) : null,
        };
    });
    return { groups, unmapped: total - mapped.size, total };
};

// ---------------------------------------------------------------------------
// Service sections
// ---------------------------------------------------------------------------

const readService = (r) => {
    const overview = r.reputation_overview || {};
    const exec = r.executive_summary || {};
    const audience = r.audience_and_visibility || {};
    const outlook = r.reputation_outlook || {};
    const platforms = list(r.sentiment_analysis?.platforms);

    return {
        score: number(overview.reputation_score) ?? number(exec.reputation_score),
        status: str(overview.reputation_status),
        risk: str(overview.risk_level),
        visibility: str(overview.visibility_status),
        outlook: str(outlook.outlook),
        confidence: str(outlook.confidence),
        mentions: number(audience.total_mentions),
        reach: number(audience.total_reach),
        sentiment: number(r.sentiment_analysis?.overall?.average_score),
        sentimentLabel: str(r.sentiment_analysis?.overall?.classification),
        channels: ['news', 'twitter', 'youtube', 'linkedin'].map((id) => {
            const row = platforms.find((item) => channelIdOf(item?.platform) === id) || {};
            return {
                id,
                label: { news: 'Online news', twitter: 'X', youtube: 'YouTube', linkedin: 'LinkedIn' }[id],
                mentions: number(row.mentions) ?? 0,
                reach: number(row.reach),
                score: number(row.average_score),
                classification: str(row.classification),
            };
        }),
        risks: list(r.reputation_risks)
            .map((item) => ({
                title: str(item?.title),
                severity: str(item?.severity),
                platform: str(item?.platform),
                impact: str(item?.potential_impact),
                response: str(item?.recommended_response),
            }))
            .filter((item) => item.title)
            .slice(0, 4),
        opportunities: list(r.reputation_opportunities)
            .map((item) => ({ title: str(item?.title), action: str(item?.recommended_action) || str(item?.description) }))
            .filter((item) => item.title)
            .slice(0, 2),
        recommendations: list(r.strategic_recommendations)
            .map((item, index) => ({
                rank: number(item?.priority) ?? index + 1,
                order: index,
                title: str(item?.recommendation),
                reason: str(item?.reason),
                impact: str(item?.expected_impact),
            }))
            .filter((item) => item.title)
            .sort((a, b) => (a.rank - b.rank) || (a.order - b.order))
            .slice(0, 4),
        watchpoints: strings(outlook.key_watchpoints, 4),
        sources: list(r.evidence_and_methodology?.source_references || r.source_references)
            .map((item) => ({ title: str(item?.title), source: str(item?.platform) || str(item?.url), date: '' }))
            .filter((item) => item.title)
            .slice(0, 4),
    };
};

const PRIORITY_COLOR = { high: C.red, medium: C.orange, low: C.blue };

// ---------------------------------------------------------------------------

export const buildReputationModel = ({ brand, summary = {}, mentions = [], response, startDate, endDate }) => {
    const report = unwrapReport(response);
    const r = report || {};
    const meta = r.report_metadata || {};
    const range = meta.reporting_period || {};
    const start = validDate(startDate) ? startDate : range.start_date && toDate(range.start_date);
    const end = validDate(endDate) ? endDate : range.end_date && toDate(range.end_date);
    const brandName = str(meta.brand_name) || brand || '—';
    const service = readService(r);

    const itemsMode = mentions.length > 0;
    const base = itemsMode
        ? buildReportModel({ brands: [brandName], summaries: [summary], mentionsByBrand: [mentions], startDate: start, endDate: end, getLocationName })
        : null;

    const L = clampText(brandName, 26);
    const total = base ? base.tone.total : (service.mentions ?? sumBy(service.channels, (c) => c.mentions));

    // Lead theme: the most common. Watch theme: among themes with at least two
    // items, the one with the lowest positive share - the issue to keep apart.
    const themeRows = base ? base.themes.rows : [];
    const leadTheme = themeRows[0] || null;
    const watchTheme = [...themeRows]
        .filter((t) => t.items >= 2 && t.positivePct !== null && t !== leadTheme)
        .sort((a, b) => (a.positivePct - b.positivePct) || (b.items - a.items))[0]
        || ([...themeRows].filter((t) => t.positivePct !== null).sort((a, b) => a.positivePct - b.positivePct)[0] ?? null);
    const watchToneLine = (theme) => {
        if (!theme?.tones) return '';
        const { positive, neutral, negative, scored } = theme.tones;
        if (scored === 0) return 'Not scored';
        if (neutral === scored) return `All ${scored} coded neutral`;
        return `${positive} positive / ${neutral} neutral / ${negative} negative`;
    };

    const peak = base?.trend.peak || null;
    const peakShare = peak ? share(peak.total, total) : null;
    const peakName = peak ? (peak.isFirst && base.trend.granularity === 'week' ? 'First-week' : `Peak ${base.trend.granularity === 'week' ? 'week' : 'day'}`) : '';

    // The theme most present in the busiest window, to explain the peak.
    const peakDriver = (() => {
        if (!peak || !peak.from) return null;
        const inPeak = (m) => {
            if (!validDate(m.publishedAt)) return false;
            const day = new Date(m.publishedAt);
            day.setHours(0, 0, 0, 0);
            return day >= peak.from && day <= peak.to;
        };
        return themeRows
            .map((t) => ({ theme: t, items: t.matches.filter(inPeak).length }))
            .sort((a, b) => b.items - a.items)[0];
    })();

    const stakeholders = itemsMode ? buildStakeholders(mentions) : null;

    // Status: the service's assessment when it gives one, otherwise from the counts.
    const negShare = base ? base.tone.pct.negative : 0;
    const dataStatus = !base
        ? null
        : negShare >= 15 ? 'Act' : base.tone.negative > 0 || (watchTheme && watchTheme.positivePct < 25) ? 'Watch' : 'Stable';
    const status = {
        label: capitalize(service.status) || dataStatus || '—',
        source: service.status ? 'service' : 'data',
        level: levelOf(service.risk || (dataStatus === 'Act' ? 'high' : dataStatus === 'Stable' ? 'low' : 'medium')),
    };

    // Risk and opportunity table.
    const evidenceFor = (title) => {
        const lower = title.toLowerCase();
        const theme = themeRows.find((t) => lower.includes(t.label.toLowerCase()));
        return theme ? `${plural(theme.items, 'item')} · ${theme.positivePct === null ? 'unscored' : `${theme.positivePct.toFixed(0)}% positive`}` : '';
    };
    const serviceRows = [
        ...service.risks.map((risk) => ({
            title: risk.title,
            kind: 'risk',
            priority: capitalize(risk.severity) || 'Medium',
            level: levelOf(risk.severity),
            evidence: evidenceFor(risk.title) || risk.platform || '—',
            signal: risk.response || risk.impact,
        })),
        ...service.opportunities.map((opp) => ({
            title: opp.title,
            kind: 'opportunity',
            priority: 'Opportunity',
            level: 'low',
            evidence: evidenceFor(opp.title) || '—',
            signal: opp.action,
        })),
    ].slice(0, 5);
    const dataRows = !base ? [] : [
        watchTheme && {
            title: `“${clampText(watchTheme.label, 28)}” coverage`,
            kind: 'risk',
            priority: watchTheme.tones?.negative > 0 ? 'High' : 'Watch',
            level: watchTheme.tones?.negative > 0 ? 'high' : 'medium',
            evidence: `${plural(watchTheme.items, 'item')} · ${watchTheme.positivePct.toFixed(0)}% positive`,
            signal: 'A formal notice, ruling or filing; any rise in negative items',
        },
        base.tone.negative > 0 && (() => {
            const channel = [...base.channels].sort((a, b) => b.tones.negative - a.tones.negative)[0];
            return {
                title: `Negative items on ${channel.label}`,
                kind: 'risk',
                priority: negShare >= 15 ? 'High' : 'Medium',
                level: negShare >= 15 ? 'high' : 'medium',
                evidence: `${channel.tones.negative} of ${base.tone.negative} negative items`,
                signal: 'Repeat coverage or pickup by a second outlet',
            };
        })(),
        leadTheme && leadTheme !== watchTheme && {
            title: `“${clampText(leadTheme.label, 28)}” narrative`,
            kind: 'opportunity',
            priority: 'Opportunity',
            level: 'low',
            evidence: `${plural(leadTheme.items, 'item')} · ${leadTheme.positivePct === null ? 'unscored' : `${leadTheme.positivePct.toFixed(0)}% positive`}`,
            signal: 'A documented milestone that can be cited',
        },
        share(base.geography.tagged, base.geography.total) < 50 && {
            title: 'Location metadata gap',
            kind: 'risk',
            priority: 'Low',
            level: 'low',
            evidence: `${pct1(base.geography.tagged, base.geography.total)} country-tagged`,
            signal: 'Tagged share above 50% before any regional read',
        },
    ].filter(Boolean);
    const riskRows = serviceRows.length ? serviceRows : dataRows;

    // Evidence log: the most visible items behind the watch and lead themes.
    const evidenceLog = (() => {
        if (!base) return [];
        const rows = [];
        const seen = new Set();
        [watchTheme, leadTheme].filter(Boolean).forEach((theme) => {
            [...theme.matches].sort(byImpact).slice(0, 3).forEach((m) => {
                if (seen.has(m)) return;
                seen.add(m);
                rows.push({ ...describeItem(m), theme: theme.label });
            });
        });
        [...mentions].sort(byImpact).forEach((m) => {
            if (rows.length >= 6 || seen.has(m)) return;
            seen.add(m);
            rows.push({ ...describeItem(m), theme: '—' });
        });
        return rows.slice(0, 6);
    })();

    // Priorities: the service's recommendations, else from the data.
    const priorities = service.recommendations.length
        ? {
            source: 'service',
            items: service.recommendations.map((rec) => ({
                title: clampText(rec.title, 64),
                body: clampText(rec.reason, 150),
                metric: clampText(rec.impact || `Priority ${rec.rank}`, 34),
                color: [C.red, C.green, C.blue, C.purple][Math.min(3, rec.rank - 1)] || C.blue,
            })),
        }
        : {
            source: 'data',
            items: !base ? [] : [
                watchTheme && {
                    title: `Keep a dated fact sheet for “${clampText(watchTheme.label, 24)}”`,
                    body: 'Log confirmed facts separately from media speculation and review on any formal filing or ruling.',
                    metric: `${plural(watchTheme.items, 'item')} · ${watchTheme.positivePct.toFixed(0)}% pos`,
                    color: C.red,
                },
                leadTheme && leadTheme !== watchTheme && {
                    title: `Publish “${clampText(leadTheme.label, 24)}” evidence in stages`,
                    body: 'Separate agreement, approvals, financing and delivery; cite the milestone and its owner.',
                    metric: `${plural(leadTheme.items, 'item')} · ${leadTheme.positivePct === null ? '—' : `${leadTheme.positivePct.toFixed(0)}% pos`}`,
                    color: C.green,
                },
                stakeholders && stakeholders.groups.some((g) => g.items === 0) && {
                    title: 'Broaden direct stakeholder evidence',
                    body: `No items mapped to ${stakeholders.groups.filter((g) => g.items === 0).map((g) => g.label.toLowerCase()).join(' or ')}. Collect primary material rather than inferring reaction from tone.`,
                    metric: `${stakeholders.groups.filter((g) => g.items === 0).length} groups with 0 items`,
                    color: C.blue,
                },
                {
                    title: 'Set a baseline before scoring reputation',
                    body: 'Use a comparable prior period and verified trust inputs before reporting an index or momentum.',
                    metric: 'No prior-period baseline',
                    color: C.purple,
                },
            ].filter(Boolean).slice(0, 4),
        };

    // Copy - one sentence per slide, from the counts.
    const verdict = base
        ? [
            leadTheme ? `“${leadTheme.label}” led coverage with ${leadTheme.items} of ${total} items.` : `${formatFull(total)} items were screened.`,
            watchTheme && watchTheme !== leadTheme ? `“${watchTheme.label}” (${plural(watchTheme.items, 'item')}, ${watchTheme.positivePct.toFixed(0)}% positive) is a separate issue to monitor.` : '',
            base.tone.negative > 0 ? `${plural(base.tone.negative, 'negative item')} recorded.` : 'No negative items were recorded.',
            'Coverage tone does not establish stakeholder trust.',
        ].filter(Boolean).join(' ')
        : [
            str(r.executive_summary?.headline),
            service.score !== null ? `The report service scores reputation at ${Math.round(service.score)}/100.` : '',
            service.risks.length ? `${plural(service.risks.length, 'risk')} flagged, led by ${service.risks[0].title.toLowerCase()}.` : '',
        ].filter(Boolean).join(' ') || `${formatFull(total)} mentions in the period.`;

    const separate = leadTheme && watchTheme && leadTheme !== watchTheme;
    const groupsByItems = stakeholders ? [...stakeholders.groups].sort((a, b) => b.items - a.items) : [];
    const silent = stakeholders ? stakeholders.groups.filter((g) => g.items === 0) : [];

    const titles = {
        brief: separate
            ? `“${clampText(leadTheme.label, 22)}” and “${clampText(watchTheme.label, 22)}” need separate responses`
            : leadTheme ? `${L}’s coverage centred on “${clampText(leadTheme.label, 26)}”` : `${L}’s reputation readout`,
        signals: base && base.tone.positive > 0
            ? `${base.tone.positive} positive mentions do not establish stakeholder trust`
            : 'Coverage tone is measured; trust is not',
        stakeholders: groupsByItems[0]?.items
            ? `${groupsByItems[0].short} drew ${groupsByItems[0].items} of ${total} items${silent.length ? `; ${silent[0].short.toLowerCase()} gave no direct signal` : ''}`
            : 'No stakeholder group was clearly visible',
        risk: riskRows[0]
            ? `${clampText(riskRows.find((row) => row.kind === 'risk')?.title || riskRows[0].title, 40)} is the priority watchpoint`
            : 'No priority watchpoint in this period',
        workflow: separate
            ? `“${clampText(leadTheme.label, 20)}” and “${clampText(watchTheme.label, 20)}” claims need separate sign-off`
            : 'Each claim needs a source and sign-off before it is repeated',
        priorities: priorities.source === 'service' ? 'Priorities for the next monitoring period' : 'Verify updates and keep the facts current',
    };

    const takeaways = {
        signals: base
            ? `${base.tone.positive} positive, ${base.tone.neutral} neutral and ${base.tone.negative} negative items. Use them to prompt an evidence review, not as a proxy for confidence.`
            : '',
        narrative: separate
            ? `“${leadTheme.label}” led on volume (${leadTheme.items}); “${watchTheme.label}” carried the weakest tone at ${watchTheme.positivePct.toFixed(0)}% positive.`
            : '',
        trend: peak
            ? `${peak.label} carried ${peak.total} of ${total} items${peakDriver?.items ? `, led by “${peakDriver.theme.label}” (${peakDriver.items})` : ''}. Timing is not evidence of a change in trust.`
            : '',
        stakeholders: stakeholders
            ? `${stakeholders.unmapped} of ${total} items mapped to no group. Reactions are not inferred from coverage tone.`
            : '',
        risk: base
            ? (base.tone.negative === 0
                ? 'No negative items in this sample, so no active media crisis is evidenced. A verified legal or operating event would change the assessment.'
                : `${plural(base.tone.negative, 'negative item')} (${base.tone.pct.negative.toFixed(1)}%) in this sample. Review each against its source before responding.`)
            : 'Priorities and responses are the report service’s assessment from the monitored data.',
        workflow: 'Label an agreement, procedural step or milestone as such; do not present it as delivery or resolution.',
    };

    const readout = {
        headline: separate ? 'Opportunity and scrutiny coexist' : base && base.tone.negative > 0 ? 'Scrutiny needs a response' : 'Coverage is visible, not yet tested',
        body: base
            ? [
                leadTheme ? `“${leadTheme.label}” gives a narrative to build on (${plural(leadTheme.items, 'item')}).` : '',
                separate ? `“${watchTheme.label}” is a separate issue (${watchToneLine(watchTheme).toLowerCase()}).` : '',
                'Keep milestone and issue communications distinct, each with an owner and a source.',
            ].filter(Boolean).join(' ')
            : str(r.executive_summary?.summary) || verdict,
    };

    const generatedOn = new Date();
    const generatedLabel = generatedOn.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

    return {
        hasReport: Boolean(report),
        brand: brandName,
        itemsMode,
        base,
        total,
        period: {
            label: str(range.label) || periodLabel(start, end),
            short: periodLabel(start, end, true),
        },
        footer: `ArabyProphet  /  ${clampText(brandName, 36)}  /  Reputation Intelligence  /  ${periodLabel(start, end, true)}`,
        sourceLine: itemsMode
            ? base.sourceLine
            : `Source: ArabyProphet report service. Rebuilt ${generatedLabel}.`,
        service,
        leadTheme,
        watchTheme,
        watchToneLine: watchToneLine(watchTheme),
        peak: peak ? { ...peak, share: peakShare, name: peakName } : null,
        stakeholders,
        status,
        riskRows,
        riskSource: serviceRows.length ? 'service' : 'data',
        evidenceLog,
        evidence: base ? base.method.evidence : service.sources,
        priorities,
        copy: { verdict, titles, takeaways, readout },
        priorityColor: PRIORITY_COLOR,
    };
};

const plural = (n, word) => `${formatFull(n)} ${word}${n === 1 ? '' : 's'}`;

export default buildReputationModel;
