import React from 'react';
import { Ring } from './ReportPrimitives';
import { DailyChart, KitLogo, PdfLink } from './ReportKit';
import {
    CiBar,
    CiSlide,
    CiTitle,
    Dot,
    NavyHead,
    Panel,
    PanelLabel,
    Pill,
    ScoreBar,
    SplitBar,
} from './CompetitiveKit';
import {
    CI_COLORS as K,
    CI_SLIDE_WIDTH,
    CI_TONE_COLORS as TONE_COLORS,
    clampText,
    formatFull,
} from './reportTheme';
import { TONES, TONE_LABEL } from './buildReportModel';
import { CI_CHANNELS, formatMetric, formatScore } from './buildComparativeModel';

// The Competitive Intelligence deck on the client's December 2026 template: 16:10
// pages, one colour per brand throughout, figures first. Everything shown comes from
// buildComparativeModel; nothing here computes beyond layout.

const grid = (columns, gap = 16) => ({ display: 'grid', gridTemplateColumns: columns, gap });
const short = (name, n = 22) => clampText(name, n);

const CHANNEL_STYLE = {
    Twitter: { accent: '#111111', head: '#F1F3F6' },
    News: { accent: '#3F5873', head: '#EAF0F7' },
    Youtube: { accent: '#E8173A', head: '#FDECEF' },
    Linkedin: { accent: '#0A66C2', head: '#E7F0FB' },
};

const TONE_TINT = {
    positive: { background: K.greenTint, border: K.greenEdge, color: K.green },
    neutral: { background: K.paleBlue, border: K.blueEdge, color: '#2F4A6B' },
    negative: { background: K.pinkTint, border: K.pinkEdge, color: K.crimson },
};

const Shell = ({ model, logo, label, children }) => (
    <CiSlide label={label} runningTitle={model.runningTitle} period={model.period} logo={logo}>
        {children}
    </CiSlide>
);

const BrandName = ({ brand, size = 14.5, bold = true, chars = 22 }) => (
    <span style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0, fontSize: size, fontWeight: bold ? 800 : 600, color: K.ink, whiteSpace: 'nowrap' }}>
        <Dot color={brand.color} size={8} />
        {short(brand.name, chars)}
    </span>
);

// ---------------------------------------------------------------------------
// 01 Cover
// ---------------------------------------------------------------------------

const CoverSlide = ({ model, logo }) => {
    const { lead, brands, narrative, industry, period } = model;
    const title = clampText(lead.name, 40);
    const titleSize = title.length > 26 ? 44 : title.length > 18 ? 52 : 60;
    const peers = brands.slice(1).map((b) => b.name).join(', ');

    return (
        <CiSlide cover period={period}>
            <div style={{ position: 'absolute', left: 64, top: 40 }}>
                <KitLogo logo={logo} height={40} />
            </div>
            {industry && (
                <Panel tint="green" accent={K.green} style={{ position: 'absolute', right: 48, top: 30, width: 208, padding: '12px 18px 12px 22px' }}>
                    <PanelLabel color={K.green} style={{ fontSize: 12.5 }}>Industry</PanelLabel>
                    <p style={{ margin: '6px 0 0', fontSize: 19, fontWeight: 800, color: K.ink }}>{clampText(industry, 18)}</p>
                </Panel>
            )}

            <div style={{ position: 'absolute', left: 48, top: 116, width: 820 }}>
                <p style={{ margin: 0, fontSize: 13, fontWeight: 800, letterSpacing: 0.4, color: K.inkSoft }}>EXECUTIVE COMPETITIVE INTELLIGENCE</p>
                <h1 style={{ margin: '22px 0 0', fontSize: titleSize, lineHeight: 1.05, fontWeight: 800, letterSpacing: -1, color: K.ink }}>{title}</h1>
                <p style={{ margin: '16px 0 0', fontSize: 24, fontWeight: 800, color: '#23405F' }}>vs {clampText(peers, 56)}</p>
                <p style={{ margin: '30px 0 0', fontSize: 27, fontWeight: 800, color: K.ink }}>Competitive Intelligence Report</p>
                <div style={{ marginTop: 12, width: 128, height: 4, backgroundColor: K.orange }} />
            </div>

            <div style={{ position: 'absolute', left: 898, top: 130 }}>
                <Ring size={232} thickness={22} gap={2} track={K.track} segments={brands.map((b) => ({ value: b.share || 0, color: b.color }))}>
                    <span style={{ fontSize: 46, fontWeight: 800, color: K.ink, letterSpacing: -1, lineHeight: 1 }}>{lead.share === null ? '—' : `${lead.share.toFixed(1)}%`}</span>
                    <span style={{ marginTop: 10, fontSize: 12, fontWeight: 800, color: K.inkSoft, textAlign: 'center', lineHeight: 1.3, padding: '0 34px' }}>
                        {clampText(lead.name, 26).toUpperCase()}<br />SHARE OF VOICE
                    </span>
                </Ring>
            </div>

            <Panel tint="cream" accent={K.brown} style={{ position: 'absolute', left: 48, right: 48, top: 388, height: 186, padding: '16px 24px 16px 26px' }}>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 800, color: K.brown }}>The competitive signal</p>
                <p style={{ margin: '12px 0 0', fontSize: 19.5, lineHeight: 1.3, fontWeight: 800, color: K.ink }}>{clampText(narrative.signal.title, 110)}</p>
                <p style={{ margin: '10px 0 0', fontSize: 14.5, lineHeight: 1.45, color: K.inkSoft }}>{clampText(narrative.signal.body, 480)}</p>
            </Panel>

            <div style={{ position: 'absolute', left: 48, right: 48, top: 590, ...grid(`repeat(${brands.length}, 1fr)`, 16) }}>
                {brands.map((b) => (
                    <Panel key={b.key} background={b.tint} border={b.edge} accent={b.color} style={{ height: 118, padding: '12px 14px 12px 18px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                            <span style={{ fontSize: 15.5, fontWeight: 800, color: K.ink, whiteSpace: 'nowrap' }}>{short(b.name, brands.length > 3 ? 18 : 26)}</span>
                            {b.lead && <span style={{ fontSize: 11, fontWeight: 800, color: K.green }}>LEAD</span>}
                        </div>
                        <div style={{ ...grid('1fr 1fr', 6), rowGap: 6, marginTop: 8 }}>
                            {[
                                [formatFull(b.mentions), 'Mentions'],
                                [formatMetric(b.reach), 'Reach'],
                                [formatScore(b.score), 'Sentiment'],
                                [b.share === null ? '—' : `${b.share.toFixed(1)}%`, 'Share of voice'],
                            ].map(([value, label]) => (
                                <div key={label}>
                                    <p style={{ margin: 0, fontSize: 15.5, lineHeight: 1.1, fontWeight: 800, color: K.ink }}>{value}</p>
                                    <p style={{ margin: '2px 0 0', fontSize: 9.5, fontWeight: 800, letterSpacing: 0.3, color: K.inkSoft, textTransform: 'uppercase' }}>{label}</p>
                                </div>
                            ))}
                        </div>
                    </Panel>
                ))}
            </div>
        </CiSlide>
    );
};

// ---------------------------------------------------------------------------
// 02 Executive summary
// ---------------------------------------------------------------------------

const SummarySlide = ({ model, logo, label }) => {
    const { narrative, lead } = model;
    const { summary } = narrative;
    const titled = summary.findings.some((f) => f.title);
    return (
        <Shell model={model} logo={logo} label={label}>
            <CiTitle title="Executive Summary" subtitle={`What drove attention, how to read the peer comparison and what ${short(lead.name, 30)} should do next.`} style={{ marginBottom: 16 }} />
            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <Panel tint="green" accent={K.green} style={{ padding: '18px 24px 18px 26px' }}>
                    <PanelLabel color={K.green}>The competitive signal</PanelLabel>
                    <p style={{ margin: '12px 0 0', fontSize: 23, lineHeight: 1.25, fontWeight: 800, color: K.ink }}>{clampText(summary.title, 110)}</p>
                    <p style={{ margin: '12px 0 0', fontSize: 15, lineHeight: 1.5, color: K.inkSoft }}>{clampText(summary.body, 300)}</p>
                </Panel>
                <Panel tint="cream" accent={K.brown} style={{ padding: '18px 24px 18px 26px' }}>
                    <PanelLabel color={K.brown}>{clampText(lead.name, 30)} position</PanelLabel>
                    <p style={{ margin: '10px 0 0', fontSize: 15, lineHeight: 1.5, color: K.inkSoft }}>{clampText(summary.position, 260)}</p>
                </Panel>
                <Panel tint="blue" accent={K.blue} style={{ flex: 1, padding: '18px 24px 18px 26px' }}>
                    <PanelLabel color={K.blue}>Key findings</PanelLabel>
                    <div style={{ ...grid('1fr 1fr', 40), rowGap: 14, marginTop: 14 }}>
                        {summary.findings.map((f, i) => (
                            <div key={i}>
                                {titled && f.title && <p style={{ margin: 0, fontSize: 16, fontWeight: 800, color: K.ink }}>{clampText(f.title, 48)}</p>}
                                <p style={{ margin: titled && f.title ? '6px 0 0' : 0, fontSize: 14.5, lineHeight: 1.45, color: K.inkSoft }}>
                                    {!titled && <Dot color={K.blue} size={7} style={{ marginRight: 8, marginBottom: 2 }} />}
                                    {clampText(f.body, titled ? 120 : 150)}
                                </p>
                            </div>
                        ))}
                    </div>
                </Panel>
            </div>
        </Shell>
    );
};

// ---------------------------------------------------------------------------
// 03 Competitive scorecard
// ---------------------------------------------------------------------------

const ScorecardSlide = ({ model, logo, label }) => {
    const { brands, leaders, narrative } = model;
    const columns = [
        { label: 'Brand', flex: 1 },
        { label: 'Mentions', width: 130, align: 'right' },
        { label: 'Reported reach', width: 170, align: 'right' },
        { label: 'Engagement', width: 150, align: 'right' },
        { label: 'Share of voice', width: 170, align: 'right' },
        { label: 'Avg sentiment', width: 170, align: 'right' },
    ];
    const cell = (brand, field, text, width) => {
        const leader = leaders[field];
        const leads = leader && leader.key === brand.key && brands.length > 1;
        return <span style={{ width, textAlign: 'right', fontSize: 15, fontWeight: 800, color: leads ? brand.color : K.ink }}>{text}</span>;
    };
    const maxMentions = Math.max(1, ...brands.map((b) => b.mentions));
    const maxReach = Math.max(1, ...brands.map((b) => b.reach || 0));
    const shareLeader = leaders.share;

    return (
        <Shell model={model} logo={logo} label={label}>
            <CiTitle title="Competitive Scorecard" subtitle="Volume, audience scale and tone for every brand in the comparison, side by side." style={{ marginBottom: 14 }} />
            <div style={{ flexShrink: 0 }}>
                <NavyHead columns={columns} />
                {brands.map((b, i) => (
                    <div key={b.key} style={{ display: 'flex', alignItems: 'center', height: 33, padding: '0 16px', backgroundColor: i % 2 ? K.rowAlt : '#FFFFFF', borderBottom: `1px solid ${K.rule}` }}>
                        <span style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 14 }}>
                            <BrandName brand={b} size={15} chars={26} />
                            {b.lead && <span style={{ fontSize: 11.5, fontWeight: 800, color: K.green }}>LEAD</span>}
                        </span>
                        {cell(b, 'mentions', formatFull(b.mentions), 130)}
                        {cell(b, 'reach', formatMetric(b.reach), 170)}
                        {cell(b, 'engagement', formatMetric(b.engagement), 150)}
                        {cell(b, 'share', b.share === null ? '—' : `${b.share.toFixed(1)}%`, 170)}
                        {cell(b, 'score', formatScore(b.score), 170)}
                    </div>
                ))}
                <p style={{ margin: '8px 0 0', fontSize: 13, color: K.inkSoft }}>
                    Coloured figures mark the leader on each measure. Share of voice is each brand’s share of all mentions in this comparison{brands.some((b) => !b.shareModelled) ? ', or the report service’s figure where it supplies one' : ''}.
                </p>
            </div>

            <div style={{ flex: 1, minHeight: 0, marginTop: 14, ...grid('1.72fr 1fr', 18) }}>
                <Panel style={{ padding: '16px 22px', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ ...grid('1fr 1fr', 34) }}>
                        {[['Mentions', 'mentions', maxMentions, (b) => formatFull(b.mentions)], ['Reported reach', 'reach', maxReach, (b) => formatMetric(b.reach)]].map(([title, field, max, fmt]) => (
                            <div key={field}>
                                <PanelLabel color={K.inkSoft} style={{ marginBottom: 10 }}>{title}</PanelLabel>
                                {brands.map((b) => (
                                    <div key={b.key} style={{ display: 'flex', alignItems: 'center', height: 27, gap: 10 }}>
                                        <span style={{ width: 132, flexShrink: 0 }}><BrandName brand={b} size={13} bold={b.lead} chars={15} /></span>
                                        <div style={{ flex: 1 }}><CiBar value={b[field] || 0} max={max} color={b.color} height={9} /></div>
                                        <span style={{ width: 54, textAlign: 'right', fontSize: 13.5, fontWeight: 800 }}>{fmt(b)}</span>
                                    </div>
                                ))}
                            </div>
                        ))}
                    </div>
                    <div style={{ height: 1, backgroundColor: K.rule, margin: '14px 0' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                        <PanelLabel color={K.inkSoft}>Share of voice</PanelLabel>
                        {shareLeader && <span style={{ fontSize: 13.5, fontWeight: 800, color: shareLeader.color }}>{short(shareLeader.name, 24)} holds {shareLeader.share.toFixed(1)}% of the conversation</span>}
                    </div>
                    <div style={{ marginTop: 12 }}>
                        <SplitBar segments={brands.map((b) => ({ key: b.key, value: b.share || 0, color: b.color }))} height={22} />
                    </div>
                    <div style={{ ...grid('1fr 1fr', 20), rowGap: 10, marginTop: 14 }}>
                        {brands.map((b) => (
                            <span key={b.key} style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 14, fontWeight: 800 }}>
                                <Dot color={b.color} />{short(b.name, 22)} {b.share === null ? '—' : `${b.share.toFixed(1)}%`}
                            </span>
                        ))}
                    </div>
                </Panel>
                <Panel tint="blue" accent={K.blue} style={{ padding: '18px 22px 18px 26px', display: 'flex', flexDirection: 'column' }}>
                    <PanelLabel color={K.blue}>Competitive position</PanelLabel>
                    <p style={{ margin: '14px 0 0', fontSize: 14, lineHeight: 1.45, color: K.inkSoft }}>{clampText(narrative.position.body, 600)}</p>
                    <p style={{ margin: 'auto 0 0', paddingTop: 12, fontSize: 12, lineHeight: 1.4, color: K.inkSoft }}>{clampText(narrative.position.basis, 200)}</p>
                </Panel>
            </div>
        </Shell>
    );
};

// ---------------------------------------------------------------------------
// 04 Channel comparison
// ---------------------------------------------------------------------------

const ChannelsSlide = ({ model, logo, label }) => {
    const { brands, channels } = model;
    return (
        <Shell model={model} logo={logo} label={label}>
            <CiTitle title="Channel Comparison" subtitle="Where each brand’s conversation happens, and how far it travels on every channel." style={{ marginBottom: 14 }} />
            <div style={{ flex: 1, minHeight: 0, ...grid('1fr 1fr', 18), gridAutoRows: '1fr', rowGap: 16 }}>
                {channels.map((c) => {
                    const style = CHANNEL_STYLE[c.type];
                    const cols = [
                        { label: 'Mentions', width: 82, get: (e) => formatFull(e.mentions) },
                        c.hasReach && { label: 'Reported reach', width: 122, get: (e) => formatMetric(e.reach ?? (e.mentions ? null : 0)) },
                        c.hasEngagement && { label: 'Engagement', width: 104, get: (e) => formatMetric(e.engagement ?? (e.mentions ? null : 0)) },
                    ].filter(Boolean);
                    return (
                        <Panel key={c.type} accent={style.accent} style={{ padding: '12px 16px 12px 20px', display: 'flex', flexDirection: 'column' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: 42, padding: '0 14px', borderRadius: 8, backgroundColor: style.head }}>
                                <span style={{ fontSize: 17, fontWeight: 800 }}>{c.label}</span>
                                <span style={{ fontSize: 14, fontWeight: 800 }}>{c.leader ? `${short(c.leader.name, 18)} leads · ${formatFull(c.leader.channels[c.type].mentions)} mentions` : 'No mentions'}</span>
                            </div>
                            <div style={{ display: 'flex', padding: '10px 2px 4px' }}>
                                <span style={{ flex: 1, fontSize: 12.5, fontWeight: 800, color: '#23405F' }}>BRAND</span>
                                {cols.map((col) => <span key={col.label} style={{ width: col.width, textAlign: 'right', fontSize: 12.5, fontWeight: 800, color: '#23405F' }}>{col.label}</span>)}
                            </div>
                            {brands.map((b, i) => (
                                <div key={b.key} style={{ display: 'flex', alignItems: 'center', height: 27, padding: '0 2px', backgroundColor: i % 2 === 0 ? K.rowAlt : 'transparent' }}>
                                    <span style={{ flex: 1, minWidth: 0 }}><BrandName brand={b} size={14} bold={b.lead} chars={20} /></span>
                                    {cols.map((col) => <span key={col.label} style={{ width: col.width, textAlign: 'right', fontSize: 14.5, fontWeight: 800 }}>{col.get(b.channels[c.type])}</span>)}
                                </div>
                            ))}
                            <div style={{ height: 1, backgroundColor: K.rule, margin: '8px 0' }} />
                            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.45, color: K.inkSoft }}>{c.sentence}</p>
                        </Panel>
                    );
                })}
            </div>
        </Shell>
    );
};

// ---------------------------------------------------------------------------
// 04A Coverage trend (needs items)
// ---------------------------------------------------------------------------

const TrendSlide = ({ model, logo, label }) => {
    const { trend, lead, brands } = model;
    const busiest = trend.peaks[0];
    const tickCount = Math.min(trend.labels.length, 8);
    const ticks = [...new Set(Array.from({ length: tickCount }, (_, i) => Math.round((i * (trend.labels.length - 1)) / Math.max(1, tickCount - 1))))];
    const mixTypes = [['News', 'News'], ['Twitter', 'X'], ['Linkedin', 'LI'], ['Youtube', 'YT']];
    const fullName = { News: 'online news', Twitter: 'X', Linkedin: 'LinkedIn', Youtube: 'YouTube' };
    const leadItems = lead.items;
    const social = leadItems.filter((m) => m.type !== 'News').length;
    const news = leadItems.length - social;
    const missing = mixTypes.filter(([type]) => !leadItems.some((m) => m.type === type)).map(([type]) => fullName[type]);

    return (
        <Shell model={model} logo={logo} label={label}>
            <CiTitle
                eyebrow="Coverage trend"
                eyebrowColor={K.green}
                title={busiest ? `${short(lead.name, 26)}’s busiest day was ${busiest.long}` : `${short(lead.name, 26)}’s daily coverage`}
                subtitle="Screened items. Daily and channel counts use distinct matching items, not the headline monitoring totals."
                style={{ marginBottom: 16 }}
            />
            <div style={{ ...grid('1.72fr 1fr', 18), height: 352, flexShrink: 0 }}>
                <Panel style={{ padding: '16px 20px' }}>
                    <PanelLabel color={K.green}>Daily {clampText(lead.name, 24)} mentions</PanelLabel>
                    <div style={{ marginTop: 6 }}>
                        <DailyChart values={trend.values} labels={trend.labels} ticks={ticks} marked={trend.peaks.map((p) => p.index)} width={680} height={252} color={K.green} />
                    </div>
                    <div style={{ display: 'flex', gap: 40, marginTop: 2 }}>
                        {trend.peaks.map((p) => (
                            <span key={p.index} style={{ fontSize: 13.5, fontWeight: 800, color: K.blue }}>
                                {p.date} • {plural(p.count, 'item')}{p.topic ? ` / ${clampText(p.topic, 24)}` : ''}
                            </span>
                        ))}
                    </div>
                </Panel>
                <Panel style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column' }}>
                    <PanelLabel color={K.blue}>Channel mix · item counts</PanelLabel>
                    <div style={{ display: 'flex', padding: '20px 0 8px', borderBottom: `1px solid ${K.rule}` }}>
                        <span style={{ flex: 1 }} />
                        {mixTypes.map(([, l]) => <span key={l} style={{ width: 52, textAlign: 'right', fontSize: 12.5, fontWeight: 800, color: '#23405F' }}>{l.toUpperCase()}</span>)}
                    </div>
                    {brands.map((b) => (
                        <div key={b.key} style={{ display: 'flex', alignItems: 'center', height: 42, borderBottom: `1px solid ${K.rule}` }}>
                            <span style={{ flex: 1, fontSize: 14.5, fontWeight: 800, color: b.color }}>{short(b.name, 16)}</span>
                            {mixTypes.map(([type, l]) => (
                                <span key={l} style={{ width: 52, textAlign: 'right', fontSize: 14.5, fontWeight: 800 }}>
                                    {b.items.length ? formatFull(b.items.filter((m) => m.type === type).length) : '—'}
                                </span>
                            ))}
                        </div>
                    ))}
                    <p style={{ margin: 'auto 0 0', fontSize: 14, lineHeight: 1.45, color: K.inkSoft }}>
                        {short(lead.name, 20)}: {plural(social, 'social item')} and {plural(news, 'online news item')}{missing.length ? `, with no matched ${missing.join(' or ')} record` : ''}.
                    </p>
                </Panel>
            </div>
            <Panel tint="orange" style={{ marginTop: 18, flex: 1, padding: '16px 22px' }}>
                <PanelLabel color={K.brown}>Peer spikes</PanelLabel>
                {trend.peerSpikes.length ? (
                    <>
                        <div style={{ ...grid(`repeat(${Math.min(3, trend.peerSpikes.length)}, 1fr)`, 24), marginTop: 14 }}>
                            {trend.peerSpikes.map(({ brand, peak }) => (
                                <span key={brand.key} style={{ fontSize: 14.5, fontWeight: 800, color: K.blue }}>
                                    {peak.date} • {short(brand.name, 16)}{peak.topic ? ` / ${clampText(peak.topic, 22)}` : ''}
                                </span>
                            ))}
                        </div>
                        <p style={{ margin: '12px 0 0', fontSize: 14, lineHeight: 1.45, color: K.inkSoft }}>
                            {trend.peerSpikes.map(({ brand, peak }) => `${short(brand.name, 16)}: ${plural(peak.count, 'item')}`).join('; ')} on the busiest day. Same-day terms illustrate the news agenda; they do not explain every post.
                        </p>
                    </>
                ) : (
                    <p style={{ margin: '12px 0 0', fontSize: 14, color: K.inkSoft }}>No peer recorded dated items in this window.</p>
                )}
            </Panel>
        </Shell>
    );
};

const plural = (n, one, many = `${one}s`) => `${formatFull(n)} ${n === 1 ? one : many}`;

// ---------------------------------------------------------------------------
// 05 Sentiment comparison
// ---------------------------------------------------------------------------

const SentimentSlide = ({ model, logo, label }) => {
    const { brands } = model;
    const scores = brands.map((b) => b.score).filter((s) => s !== null);
    const anyNegative = scores.some((s) => s < 0);
    const peak = Math.max(0.05, ...scores.map((s) => Math.abs(s)));
    const range = Math.ceil((peak * 1.3) / 0.05) * 0.05;

    const cardText = (b) => {
        if (b.interpretation) return b.interpretation;
        if (b.score === null) return 'No average score was returned for this brand.';
        const tones = b.tones;
        return `Average score ${formatScore(b.score)}, classified ${b.label.toLowerCase()}.${tones.scored ? ` ${tones.positive} of ${tones.scored} matched items carried a positive label.` : ''}${b.mentions > 0 && b.mentions < 30 ? ' The small sample limits interpretation.' : ''}`;
    };

    return (
        <Shell model={model} logo={logo} label={label}>
            <CiTitle title="Sentiment Comparison" subtitle="The tone of each brand’s coverage overall and by channel, and what drives it." style={{ marginBottom: 14 }} />
            <Panel accent={K.blue} style={{ flexShrink: 0, padding: '12px 22px 12px 26px' }}>
                <div style={{ display: 'flex', alignItems: 'center', height: 24 }}>
                    <span style={{ width: 340, fontSize: 12.5, fontWeight: 800, color: '#23405F' }}>AVERAGE SENTIMENT</span>
                    <div style={{ flex: 1, display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 800, color: '#23405F' }}>
                        {anyNegative ? <><span>NEGATIVE</span><span>NEUTRAL</span><span>POSITIVE</span></> : <><span>NEUTRAL</span><span>POSITIVE</span></>}
                    </div>
                    <span style={{ width: 170 }} />
                </div>
                {brands.map((b) => (
                    <div key={b.key} style={{ display: 'flex', alignItems: 'center', height: 32 }}>
                        <span style={{ width: 340 }}><BrandName brand={b} size={15} chars={26} /></span>
                        <div style={{ flex: 1 }}>
                            {anyNegative
                                ? <ScoreBar value={b.score} range={range} color={b.color} height={12} />
                                : <CiBar value={Math.max(0, b.score || 0)} max={range} color={b.color} height={12} />}
                        </div>
                        <span style={{ width: 170, textAlign: 'right', fontSize: 14.5, fontWeight: 800 }}>{formatScore(b.score)}  {b.score === null ? '' : b.label}</span>
                    </div>
                ))}
            </Panel>

            <div style={{ flexShrink: 0, marginTop: 14 }}>
                <NavyHead columns={[{ label: 'Sentiment by channel', flex: 1 }, ...brands.map((b) => ({ label: short(b.name, 18), width: 210, align: 'right' }))]} height={34} />
                {CI_CHANNELS.map((c, i) => (
                    <div key={c.type} style={{ display: 'flex', alignItems: 'center', height: 30, padding: '0 16px', backgroundColor: i % 2 ? K.rowAlt : '#FFFFFF', borderBottom: `1px solid ${K.rule}` }}>
                        <span style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 9, fontSize: 14.5, fontWeight: 800 }}><Dot color={CHANNEL_STYLE[c.type].accent} />{c.label}</span>
                        {brands.map((b) => {
                            const e = b.channels[c.type];
                            return <span key={b.key} style={{ width: 210, textAlign: 'right', fontSize: 14.5, fontWeight: 800 }}>{e.mentions > 0 ? formatScore(e.sentiment) : '—'}</span>;
                        })}
                    </div>
                ))}
            </div>

            <div style={{ flex: 1, minHeight: 0, marginTop: 14, ...grid(`repeat(${brands.length}, 1fr)`, 16) }}>
                {brands.map((b) => (
                    <Panel key={b.key} background={b.tint} border={b.edge} accent={b.color} style={{ padding: '12px 14px 12px 18px' }}>
                        <p style={{ margin: 0, fontSize: 15.5, fontWeight: 800 }}>{short(b.name, 22)}</p>
                        <p style={{ margin: '6px 0 0', fontSize: 12.5, fontWeight: 800, color: K.inkSoft }}>{plural(b.mentions, 'ITEM', 'ITEMS')}</p>
                        <p style={{ margin: '4px 0 0', fontSize: 12.5, fontWeight: 800, color: b.color }}>{b.score === null ? 'NOT SCORED' : `${b.label.toUpperCase()} OVERALL`}</p>
                        <p style={{ margin: '8px 0 0', fontSize: 13, lineHeight: 1.4, color: K.inkSoft }}>{clampText(cardText(b), brands.length > 3 ? 200 : 260)}</p>
                    </Panel>
                ))}
            </div>
        </Shell>
    );
};

// ---------------------------------------------------------------------------
// 05A Coverage tone (needs items)
// ---------------------------------------------------------------------------

const ToneSlide = ({ model, logo, label, sourcesLabel }) => {
    const { brands, watchTopic, lead, period } = model;
    const unlabelled = brands.reduce((sum, b) => sum + b.tones.unscored, 0);
    const neutralItem = [...lead.items].filter((m) => typeof m.sentiment === 'number' && Math.abs(m.sentiment) <= 0.1).sort((a, b) => b.views - a.views)[0];
    const labelCounts = watchTopic ? TONES.filter((t) => watchTopic.tones[t] > 0) : [];

    return (
        <Shell model={model} logo={logo} label={label}>
            <CiTitle eyebrow="Coverage tone" title="How the platform labelled the coverage" subtitle={`Screened, deduplicated matches for ${period}. One label per item for each matched brand.`} />
            <div style={{ ...grid('1.72fr 1fr', 18), height: 396, flexShrink: 0 }}>
                <Panel style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column' }}>
                    <PanelLabel color={K.blue}>Platform labels</PanelLabel>
                    <div style={{ display: 'flex', padding: '22px 6px 8px' }}>
                        <span style={{ flex: 1 }} />
                        {TONES.map((t) => (
                            <span key={t} style={{ width: 120, display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 7, fontSize: 14, fontWeight: 800 }}>
                                <Dot color={TONE_COLORS[t]} />{TONE_LABEL[t]}
                            </span>
                        ))}
                        <span style={{ width: 80, textAlign: 'right', fontSize: 14, fontWeight: 800 }}>Total</span>
                    </div>
                    {brands.map((b, i) => (
                        <div key={b.key} style={{ display: 'flex', alignItems: 'center', height: 50, padding: '0 6px', borderRadius: 6, backgroundColor: i % 2 === 0 ? '#F2F5F9' : 'transparent' }}>
                            <span style={{ flex: 1, fontSize: 16, fontWeight: 800 }}>{short(b.name, 26)}</span>
                            {b.items.length === 0 ? (
                                <span style={{ fontSize: 15, fontWeight: 800, color: K.muted }}>No matched items</span>
                            ) : (
                                <>
                                    {TONES.map((t) => <span key={t} style={{ width: 120, textAlign: 'right', paddingRight: 14, boxSizing: 'border-box', fontSize: 19, fontWeight: 800, color: TONE_COLORS[t] }}>{formatFull(b.tones[t])}</span>)}
                                    <span style={{ width: 80, textAlign: 'right', fontSize: 19, fontWeight: 800 }}>{formatFull(b.items.length)}</span>
                                </>
                            )}
                        </div>
                    ))}
                    <p style={{ margin: 'auto 0 0', fontSize: 14, color: K.inkSoft }}>Unlabelled items: {formatFull(unlabelled)} among the matched records.</p>
                </Panel>
                <Panel tint="pale" style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column' }}>
                    <PanelLabel color={K.blue}>Why a neutral tag can still matter</PanelLabel>
                    {watchTopic ? (
                        <>
                            <p style={{ margin: '14px 0 0', fontSize: 24, lineHeight: 1.2, fontWeight: 800 }}>The {clampText(watchTopic.label, 34)} story</p>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                                {labelCounts.map((t) => (
                                    <Pill key={t} color={TONE_TINT[t].color} background={t === 'neutral' ? '#FFFFFF' : TONE_TINT[t].background}>
                                        PLATFORM LABEL: {TONE_LABEL[t].toUpperCase()} × {watchTopic.tones[t]}
                                    </Pill>
                                ))}
                            </div>
                            <p style={{ margin: '14px 0 0', fontSize: 15, lineHeight: 1.5, color: K.inkSoft }}>
                                None of {short(lead.name, 20)}’s {plural(watchTopic.count, 'item')} on {clampText(watchTopic.label, 30)} was coded positive. Neutral language can still describe an unresolved issue; read the headline in context before responding.
                            </p>
                        </>
                    ) : neutralItem ? (
                        <>
                            <p style={{ margin: '14px 0 0', fontSize: 20, lineHeight: 1.25, fontWeight: 800 }}>{clampText(neutralItem.title, 70)}</p>
                            <div style={{ marginTop: 14 }}><Pill color={TONE_TINT.neutral.color} background="#FFFFFF">PLATFORM LABEL: NEUTRAL</Pill></div>
                            <p style={{ margin: '14px 0 0', fontSize: 15, lineHeight: 1.5, color: K.inkSoft }}>A neutral label describes the item’s language, not its consequence. Read the headline in context before deciding on a response.</p>
                        </>
                    ) : (
                        <p style={{ margin: '14px 0 0', fontSize: 15, lineHeight: 1.5, color: K.inkSoft }}>{short(lead.name, 24)} had no neutral-coded items in this period.</p>
                    )}
                    {sourcesLabel && <p style={{ margin: 'auto 0 0', fontSize: 14.5, fontWeight: 800, color: K.blue }}>See the sources on {sourcesLabel}  →</p>}
                </Panel>
            </div>
            <Panel tint="green" style={{ marginTop: 18, padding: '14px 22px' }}>
                <PanelLabel color={K.green}>How to read these counts</PanelLabel>
                <p style={{ margin: '6px 0 0', fontSize: 14.5, lineHeight: 1.45, color: K.inkSoft }}>
                    A positive label is not public approval. Zero negative labels means no item in the sample got that tag. No matched items means there was nothing to label.
                </p>
            </Panel>
        </Shell>
    );
};

// ---------------------------------------------------------------------------
// 05B / 05C Coverage sources (needs items)
// ---------------------------------------------------------------------------

const SourceColumn = ({ entry }) => {
    const { brand, cards } = entry;
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: 44, padding: '0 18px', borderRadius: 8, backgroundColor: K.paleBlue, border: `1px solid ${K.blueEdge}` }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 18, fontWeight: 800 }}><Dot color={brand.color} size={10} />{short(brand.name, 26)}</span>
                <span style={{ fontSize: 12.5, fontWeight: 800, color: K.inkSoft }}>{brand.items.length ? `${brand.lead ? 'LEAD · ' : ''}${plural(brand.items.length, 'MATCHED ITEM', 'MATCHED ITEMS')}` : 'NO MATCHED ITEMS'}</span>
            </div>
            {cards.length === 0 && (
                <Panel style={{ height: 142 }}>
                    <p style={{ margin: 0, fontSize: 12.5, fontWeight: 800, color: K.inkSoft }}>No linked record</p>
                    <p style={{ margin: '6px 0 0', fontSize: 18, fontWeight: 800 }}>No matched items</p>
                    <p style={{ margin: '6px 0 0', fontSize: 14, color: K.inkSoft }}>This is a coverage gap, not proof that no coverage appeared.</p>
                    <div style={{ marginTop: 10 }}><Pill>Coverage gap</Pill></div>
                </Panel>
            )}
            {cards.map((card, i) => (
                <Panel key={`${card.url}-${i}`} style={{ height: 142, padding: '12px 18px', display: 'flex', flexDirection: 'column' }}>
                    <p style={{ margin: 0, fontSize: 12.5, fontWeight: 800, color: K.blue }}>{card.date}  ·  {clampText(card.source, 34)}</p>
                    <PdfLink url={card.url}>
                        <p style={{ margin: '5px 0 0', fontSize: 16.5, lineHeight: 1.25, fontWeight: 800, color: K.ink }}>{clampText(card.title, card.note ? 56 : 104)}</p>
                    </PdfLink>
                    {card.note && <p style={{ margin: '4px 0 0', fontSize: 13.5, lineHeight: 1.4, color: K.inkSoft }}>{clampText(card.note, 78)}</p>}
                    <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
                        {card.tone
                            ? <Pill color={TONE_TINT[card.tone].color} background={TONE_TINT[card.tone].background}>Platform: {TONE_LABEL[card.tone]}</Pill>
                            : <Pill>Platform: not scored</Pill>}
                        {!card.isNews && <Pill>{formatMetric(card.views)} views · {formatFull(card.actions)} actions</Pill>}
                    </div>
                </Panel>
            ))}
        </div>
    );
};

const SourcesSlide = ({ model, logo, label, pair, first }) => {
    const names = pair.map((e) => short(e.brand.name, 20));
    const title = first
        ? `What the ${names.join(' and ')} stories mean`
        : `${names.join(' and ')} coverage`;
    return (
        <Shell model={model} logo={logo} label={label}>
            <CiTitle eyebrow="Coverage sources" title={clampText(title, 56)} subtitle="Click a headline to open the record. Labels are the platform’s automated tags, not an analyst’s reading." style={{ marginBottom: 14 }} />
            <div style={{ ...grid('1fr 1fr', 22), flexShrink: 0 }}>
                {pair.map((entry) => <SourceColumn key={entry.brand.key} entry={entry} />)}
            </div>
            <div style={{ marginTop: 'auto' }}>
                <PanelLabel color={K.blue}>Why these records</PanelLabel>
                <p style={{ margin: '4px 0 0', fontSize: 13.5, color: K.inkSoft }}>The most visible positive, neutral and negative item for each brand where one exists. Examples are not a complete list.</p>
            </div>
        </Shell>
    );
};

// ---------------------------------------------------------------------------
// 06 Competitive insights
// ---------------------------------------------------------------------------

const InsightsSlide = ({ model, logo, label }) => {
    const { gap, lead, narrative } = model;
    const { rival, channels } = gap;
    const leader = rival.mentions > lead.mentions ? rival : lead;
    const max = Math.max(1, ...channels.flatMap((g) => [g.lead, g.rival]));
    const step = max <= 50 ? 10 : max <= 500 ? 50 : max <= 5000 ? 500 : 5000;
    const scale = Math.ceil(max / step) * step;
    const names = channels.map((g) => (g.channel.label === 'Online news' ? 'online news' : g.channel.label));
    const title = `${short(leader.name, 22)}’s lead is clearest in ${names.join(' and ')}`;
    const [g1] = channels;
    const gapLine = `${short(rival.name, 20)} recorded ${formatFull(g1.rival)} ${names[0]} mentions against ${short(lead.name, 20)}’s ${formatFull(g1.lead)}.`;
    const insight = narrative.insight ? { ...narrative.insight, body: [...narrative.insight.body, gapLine] } : {
        title: leader.key === lead.key ? 'Hold the lead where it is widest.' : `Close the ${g1.channel.label} gap first.`,
        body: [
            gapLine,
            leader.key === lead.key
                ? `Keep ${short(lead.name, 20)}’s strongest channels supplied with verified updates so the gap holds.`
                : `Use verified milestones and expert voices in targeted ${names.join(' and ')} updates to narrow the gap.`,
        ],
    };

    return (
        <Shell model={model} logo={logo} label={label}>
            <CiTitle eyebrow="Competitive insights" title={clampText(title, 58)} subtitle="Monitoring totals. The chart compares mention counts, not unique reach or market share." />
            <div style={{ flex: 1, minHeight: 0, ...grid('1.72fr 1fr', 22) }}>
                <Panel style={{ padding: '22px 26px', display: 'flex', flexDirection: 'column' }}>
                    <PanelLabel color={K.inkSoft}>Mentions by channel</PanelLabel>
                    {channels.map((g, i) => (
                        <div key={g.channel.type} style={{ marginTop: 22, paddingTop: i ? 20 : 0, borderTop: i ? `1px solid ${K.rule}` : 'none' }}>
                            <p style={{ margin: 0, fontSize: 21, fontWeight: 800 }}>{g.channel.label}</p>
                            {[[lead, g.lead], [rival, g.rival]].map(([b, v]) => (
                                <div key={b.key} style={{ display: 'flex', alignItems: 'center', gap: 16, height: 42 }}>
                                    <span style={{ width: 150, fontSize: 15.5, fontWeight: 800 }}>{short(b.name, 16)}</span>
                                    <div style={{ flex: 1 }}><CiBar value={v} max={scale} color={b.color} height={17} /></div>
                                    <span style={{ width: 70, textAlign: 'right', fontSize: 20, fontWeight: 800 }}>{formatFull(v)}</span>
                                </div>
                            ))}
                        </div>
                    ))}
                    <p style={{ margin: 'auto 0 0', fontSize: 14, color: K.inkSoft }}>Common scale: 0–{formatFull(scale)} mentions</p>
                </Panel>
                <Panel tint="green" style={{ padding: '22px 26px' }}>
                    <PanelLabel color={K.green}>What it means</PanelLabel>
                    <p style={{ margin: '16px 0 0', fontSize: 27, lineHeight: 1.22, fontWeight: 800 }}>{clampText(insight.title, 70)}</p>
                    {insight.body.map((text, i) => (
                        <p key={i} style={{ margin: '16px 0 0', fontSize: 15.5, lineHeight: 1.5, color: K.inkSoft }}>{clampText(text, 230)}</p>
                    ))}
                </Panel>
            </div>
        </Shell>
    );
};

// ---------------------------------------------------------------------------
// 06A Word cloud (needs items)
// ---------------------------------------------------------------------------

const CloudSlide = ({ model, logo, label }) => {
    const { grid: rows, period, brands } = model;
    const rowHeight = brands.length > 3 ? 104 : 130;
    const empty = { positive: 'positive-coded', neutral: 'neutral-coded', negative: 'negative-coded' };
    return (
        <Shell model={model} logo={logo} label={label}>
            <CiTitle eyebrow="Word cloud" eyebrowColor={K.green} title="Coverage terms by brand and sentiment" subtitle={`Screened headlines and snippets · ${period} · labels apply to coverage items, not individual terms.`} style={{ marginBottom: 16 }} />
            <div style={{ ...grid('172px 1fr 1fr 1fr', 14), flexShrink: 0 }}>
                <span />
                {TONES.map((t) => (
                    <div key={t} style={{ height: 40, display: 'flex', alignItems: 'center', padding: '0 16px', borderRadius: 8, backgroundColor: TONE_TINT[t].background }}>
                        <span style={{ fontSize: 13, fontWeight: 800, color: TONE_TINT[t].color }}>{t.toUpperCase()}</span>
                    </div>
                ))}
                {rows.map(({ brand, cells }) => (
                    <React.Fragment key={brand.key}>
                        <Panel tint="pale" style={{ height: rowHeight, padding: '14px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: 15.5, fontWeight: 800, lineHeight: 1.2 }}>{short(brand.name, 24)}</span>
                            <span style={{ fontSize: 11.5, fontWeight: 800, color: K.inkSoft }}>{brand.lead ? 'LEAD' : 'PEER'}</span>
                        </Panel>
                        {TONES.map((t) => {
                            const cell = cells[t];
                            // As many terms as fit the cell: about two lines with four
                            // brands, three with fewer.
                            const budget = brands.length > 3 ? 54 : 78;
                            let used = 0;
                            const terms = cell.terms.filter((x, i) => {
                                used += x.label.length + 3;
                                return i === 0 || used <= budget;
                            });
                            const max = Math.max(1, ...terms.map((x) => x.count));
                            return (
                                <Panel key={t} background={TONE_TINT[t].background} border={TONE_TINT[t].border} style={{ height: rowHeight, padding: '10px 14px' }}>
                                    {brand.items.length === 0 ? (
                                        <p style={{ margin: '8px 0 0', fontSize: 14, fontWeight: 800, color: K.inkSoft }}>No matched records</p>
                                    ) : cell.count === 0 ? (
                                        <>
                                            <p style={{ margin: '8px 0 0', fontSize: 14.5, fontWeight: 800, color: TONE_TINT[t].color }}>0 {empty[t]} items</p>
                                        </>
                                    ) : (
                                        <>
                                            <p style={{ margin: 0, textAlign: 'right', fontSize: 12, fontWeight: 800, color: K.inkSoft }}>{plural(cell.count, 'item')}</p>
                                            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12, rowGap: 2 }}>
                                                {terms.length === 0 && <span style={{ fontSize: 13.5, color: K.inkSoft }}>No repeated terms</span>}
                                                {terms.map((term) => (
                                                    <span key={term.label} style={{ fontSize: Math.round((brands.length > 3 ? 12 : 14) + (term.count / max) * 6), fontWeight: 800, color: TONE_TINT[t].color, whiteSpace: 'nowrap' }}>
                                                        {clampText(term.label, 20)}
                                                    </span>
                                                ))}
                                            </div>
                                        </>
                                    )}
                                </Panel>
                            );
                        })}
                    </React.Fragment>
                ))}
            </div>
            <p style={{ margin: 'auto 0 0', fontSize: 13.5, lineHeight: 1.45, color: K.inkSoft }}>
                Larger type indicates more matches within that cell only. Terms count once per item, can recur across tones, and come from each brand’s own repeated terms.
            </p>
        </Shell>
    );
};

// ---------------------------------------------------------------------------
// 07 Strengths and gaps
// ---------------------------------------------------------------------------

const FindingCard = ({ item, color }) => (
    <Panel style={{ height: 146, flexShrink: 0, padding: '18px 22px' }}>
        <div style={{ display: 'flex', gap: 14 }}>
            <Dot color={color} size={9} style={{ marginTop: 8 }} />
            <div style={{ minWidth: 0 }}>
                {item.title && <p style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>{clampText(item.title, 46)}</p>}
                <p style={{ margin: item.title ? '8px 0 0' : 0, fontSize: 15, lineHeight: 1.45, color: K.inkSoft }}>{clampText(item.body, item.title ? 140 : 190)}</p>
            </div>
        </div>
    </Panel>
);

const StrengthsSlide = ({ model, logo, label }) => {
    const { strengths, gaps } = model.narrative;
    return (
        <Shell model={model} logo={logo} label={label}>
            <CiTitle eyebrow="Strengths and gaps" title="Build on relevant coverage. Fix where it falls short." subtitle={`${strengths.length === 1 ? 'One advantage' : `${['No', 'One', 'Two', 'Three'][strengths.length]} advantages`} to use and ${gaps.length === 1 ? 'one gap' : `${['no', 'one', 'two', 'three'][gaps.length]} gaps`} to close, based on the monitored period.`} />
            <div style={{ flex: 1, minHeight: 0, ...grid('1fr 1fr', 22) }}>
                {[['Build on', 'green', K.green, strengths], ['Fix first', 'cream', K.brown, gaps]].map(([title, tint, color, items]) => (
                    <div key={title} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                        <Panel tint={tint} style={{ height: 56, display: 'flex', alignItems: 'center', padding: '0 24px', flexShrink: 0 }}>
                            <span style={{ fontSize: 19, fontWeight: 800, letterSpacing: 0.5, color }}>{title.toUpperCase()}</span>
                        </Panel>
                        {items.map((item, i) => <FindingCard key={i} item={item} color={color} />)}
                    </div>
                ))}
            </div>
        </Shell>
    );
};

// ---------------------------------------------------------------------------
// 08 Risks and opportunities
// ---------------------------------------------------------------------------

const RisksSlide = ({ model, logo, label }) => {
    const { risks, opportunities } = model.narrative;
    const rows = Math.max(1, Math.min(3, Math.min(risks.length, opportunities.length) || Math.max(risks.length, opportunities.length)));
    const Card = ({ item, tint }) => (
        <Panel tint={tint} style={{ flex: 1, padding: '18px 24px' }}>
            {item ? (
                <>
                    {item.title && <p style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>{clampText(item.title, 46)}</p>}
                    <p style={{ margin: item.title ? '10px 0 0' : 0, fontSize: 15, lineHeight: 1.45, color: K.inkSoft }}>{clampText(item.body, 140)}</p>
                </>
            ) : <span />}
        </Panel>
    );
    return (
        <Shell model={model} logo={logo} label={label}>
            <CiTitle eyebrow="Risks and opportunities" title={`What to watch, and how ${short(model.lead.name, 22)} can respond`} subtitle="Qualitative priorities for management. No probability or impact scores are assumed." />
            <div style={{ display: 'flex', padding: '0 26px', marginBottom: 12 }}>
                <span style={{ flex: 1, fontSize: 15, fontWeight: 800, color: K.brown }}>WHAT TO WATCH</span>
                <span style={{ width: 100 }} />
                <span style={{ flex: 1, fontSize: 15, fontWeight: 800, color: K.blue }}>HOW TO RESPOND</span>
            </div>
            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 20, paddingBottom: 10 }}>
                {Array.from({ length: rows }, (_, i) => (
                    <div key={i} style={{ flex: 1, display: 'flex', alignItems: 'stretch' }}>
                        <Card item={risks[i]} tint="cream" />
                        <div style={{ width: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <svg width="36" height="16" viewBox="0 0 36 16"><line x1="2" y1="8" x2="32" y2="8" stroke={K.blue} strokeWidth="2.5" /><polyline points="24,2 32,8 24,14" fill="none" stroke={K.blue} strokeWidth="2.5" /></svg>
                        </div>
                        <Card item={opportunities[i]} tint="blue" />
                    </div>
                ))}
            </div>
        </Shell>
    );
};

// ---------------------------------------------------------------------------
// 09 Strategic recommendations
// ---------------------------------------------------------------------------

const PHASES = ['First 30 days', 'By day 60', 'By day 90'];

const RecommendationsSlide = ({ model, logo, label }) => {
    const recs = model.narrative.recommendations;
    return (
        <Shell model={model} logo={logo} label={label}>
            <CiTitle eyebrow="Strategic recommendations" title="A 90-day plan to turn progress into coverage" subtitle="Proposed sequence, suggested leads and measures for the next reporting cycle." />
            <div style={{ position: 'relative', height: 30, marginTop: 6, flexShrink: 0 }}>
                <div style={{ position: 'absolute', left: 34, right: 52, top: 14, height: 1, backgroundColor: K.blueEdge }} />
                {recs.map((_, i) => (
                    <span key={i} style={{ position: 'absolute', top: 5, left: `calc(${(i * 100) / recs.length}% + 26px)`, width: 20, height: 20, borderRadius: 20, backgroundColor: K.blue }} />
                ))}
            </div>
            <div style={{ ...grid(`repeat(${recs.length}, 1fr)`, 18), marginTop: 6, flexShrink: 0 }}>
                {recs.map((rec, i) => (
                    <Panel key={i} style={{ padding: 0, height: 420, display: 'flex', flexDirection: 'column' }}>
                        <div style={{ height: 54, display: 'flex', alignItems: 'center', padding: '0 22px', backgroundColor: K.blueTint }}>
                            <span style={{ fontSize: 14.5, fontWeight: 800, letterSpacing: 0.4, color: K.blue }}>{clampText(rec.timeframe || PHASES[i] || '', 28).toUpperCase()}</span>
                        </div>
                        <div style={{ padding: '22px 22px 18px', display: 'flex', flexDirection: 'column', flex: 1 }}>
                            <p style={{ margin: 0, fontSize: 24, lineHeight: 1.2, fontWeight: 800 }}>{clampText(rec.title, 54)}</p>
                            <p style={{ margin: '12px 0 0', fontSize: 15, lineHeight: 1.5, color: K.inkSoft }}>{clampText(rec.body, 200)}</p>
                            <div style={{ marginTop: 'auto', paddingTop: 14, borderTop: `1px solid ${K.rule}` }}>
                                {(rec.lead || rec.context) && (
                                    <>
                                        <p style={{ margin: 0, fontSize: 12.5, fontWeight: 800, color: K.blue }}>{rec.lead ? 'SUGGESTED LEAD' : 'COMPETITIVE CONTEXT'}</p>
                                        <p style={{ margin: '3px 0 10px', fontSize: 14, fontWeight: rec.lead ? 800 : 400, lineHeight: 1.4, color: K.ink }}>{clampText(rec.lead || rec.context, 90)}</p>
                                    </>
                                )}
                                {rec.measure && (
                                    <>
                                        <p style={{ margin: 0, fontSize: 12.5, fontWeight: 800, color: K.blue }}>SUCCESS MEASURE</p>
                                        <p style={{ margin: '3px 0 0', fontSize: 14, lineHeight: 1.4, color: K.ink }}>{clampText(rec.measure, 80)}</p>
                                    </>
                                )}
                            </div>
                        </div>
                    </Panel>
                ))}
            </div>
        </Shell>
    );
};

// ---------------------------------------------------------------------------
// 10 Executive conclusion
// ---------------------------------------------------------------------------

const ConclusionSlide = ({ model, logo, label }) => {
    const { conclusion } = model.narrative;
    const { lead, leaders } = model;
    const leads = leaders.mentions && leaders.mentions.key === lead.key;
    return (
        <Shell model={model} logo={logo} label={label}>
            <CiTitle
                eyebrow="Executive conclusion"
                title={leads ? `Hold ${short(lead.name, 22)}’s lead with verifiable progress` : `Build ${short(lead.name, 22)}’s visibility around verifiable progress`}
                subtitle="The decision for leadership and the measures to use at the next review."
            />
            <div style={{ backgroundColor: K.navy, borderRadius: 12, padding: '26px 32px', flexShrink: 0 }}>
                <p style={{ margin: 0, fontSize: 14.5, fontWeight: 800, letterSpacing: 0.4, color: '#A7E3C4' }}>MANAGEMENT ASK</p>
                <p style={{ margin: '16px 0 0', fontSize: 32, lineHeight: 1.2, fontWeight: 800, color: '#FFFFFF' }}>{clampText(conclusion.ask, 90)}</p>
                <p style={{ margin: '16px 0 0', fontSize: 16.5, lineHeight: 1.5, color: '#D5DEEA' }}>{clampText(conclusion.body, 260)}</p>
            </div>
            <p style={{ margin: '28px 0 12px', fontSize: 14.5, fontWeight: 800, letterSpacing: 0.4, color: K.blue }}>TRACK AT THE NEXT REVIEW</p>
            <div style={{ ...grid(`repeat(${conclusion.track.length}, 1fr)`, 18) }}>
                {conclusion.track.map((m, i) => (
                    <Panel key={i} tint="blue" style={{ padding: '18px 20px', minHeight: 150 }}>
                        <p style={{ margin: 0, fontSize: 14, fontWeight: 800, color: K.blue }}>{String(i + 1).padStart(2, '0')}</p>
                        <p style={{ margin: '10px 0 0', fontSize: 19, lineHeight: 1.25, fontWeight: 800 }}>{clampText(m.title, 60)}</p>
                        {m.body && <p style={{ margin: '8px 0 0', fontSize: 15, lineHeight: 1.45, color: K.inkSoft }}>{clampText(m.body, 110)}</p>}
                    </Panel>
                ))}
            </div>
        </Shell>
    );
};

// ---------------------------------------------------------------------------
// 11 Evidence and methodology
// ---------------------------------------------------------------------------

const Bullets = ({ items, color, chars }) => (
    <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 5 }}>
        {items.map((text, i) => (
            <p key={i} style={{ margin: 0, display: 'flex', gap: 10, fontSize: 13, lineHeight: 1.35, color: K.inkSoft }}>
                <Dot color={color} size={6} style={{ marginTop: 6 }} />
                <span>{clampText(text, chars)}</span>
            </p>
        ))}
    </div>
);

const EvidenceSlide = ({ model, logo, label }) => {
    const { methodology } = model.narrative;
    const refs = model.references;
    const half = Math.ceil(refs.length / 2);
    return (
        <Shell model={model} logo={logo} label={label}>
            <CiTitle title="Evidence and Methodology" subtitle="How the comparison was made, what the data covers and the sources behind the findings." style={{ marginBottom: 12 }} />
            <div style={{ ...grid('1fr 1fr', 18), flexShrink: 0 }}>
                <Panel tint="green" accent={K.green} style={{ height: 120, padding: '12px 18px 12px 22px' }}>
                    <PanelLabel color={K.green}>Methodology</PanelLabel>
                    <p style={{ margin: '6px 0 0', fontSize: 13, lineHeight: 1.4, color: K.inkSoft }}>{clampText(methodology.summary, 330)}</p>
                </Panel>
                <Panel tint="blue" accent={K.blue} style={{ height: 120, padding: '12px 18px 12px 22px' }}>
                    <PanelLabel color={K.blue}>Data coverage</PanelLabel>
                    <p style={{ margin: '6px 0 0', fontSize: 13, lineHeight: 1.4, color: K.inkSoft }}>{clampText(methodology.coverage, 330)}</p>
                </Panel>
                <Panel tint="pale" accent={K.blue} style={{ height: 184, padding: '12px 18px 12px 22px' }}>
                    <PanelLabel color={K.blue}>Estimation notes</PanelLabel>
                    <Bullets items={methodology.notes.slice(0, 3)} color={K.blue} chars={150} />
                </Panel>
                <Panel tint="pale" accent={K.brown} style={{ height: 184, padding: '12px 18px 12px 22px' }}>
                    <PanelLabel color={K.brown}>Data limitations</PanelLabel>
                    <Bullets items={methodology.limitations.slice(0, 4)} color={K.brown} chars={96} />
                </Panel>
            </div>
            <p style={{ margin: '14px 0 6px', fontSize: 13.5, fontWeight: 800, color: '#23405F' }}>SOURCE REFERENCES</p>
            <div style={{ ...grid('1fr 1fr', 22), flex: 1, minHeight: 0 }}>
                {[refs.slice(0, half), refs.slice(half)].map((column, c) => (
                    <div key={c}>
                        {column.map((ref, i) => (
                            <div key={i} style={{ display: 'flex', gap: 10, padding: '5px 0', borderTop: `1px solid ${K.rule}` }}>
                                <span style={{ width: 22, fontSize: 13, fontWeight: 800, color: ref.brand?.color || K.blue }}>{String(c * half + i + 1).padStart(2, '0')}</span>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <PdfLink url={ref.url}>
                                        <p style={{ margin: 0, fontSize: 13, fontWeight: 800, color: K.ink, whiteSpace: 'nowrap' }}>{clampText(ref.title, 74)}</p>
                                    </PdfLink>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2, fontSize: 12, color: K.inkSoft }}>
                                        <span>{[ref.host, ref.platform].filter(Boolean).join(' - ')}</span>
                                        {ref.brand && <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800 }}><Dot color={ref.brand.color} size={6} />{short(ref.brand.name, 20)}</span>}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                ))}
            </div>
        </Shell>
    );
};

// ---------------------------------------------------------------------------
// Document
// ---------------------------------------------------------------------------

// Rendered off-screen at page size; the exporter puts one [data-report-page] node on
// one PDF page. Slides that need item-level data are left out for a saved report,
// and the section labels ("04A", "05B") follow whatever remains.
const ComparativeReportDocument = React.forwardRef(({ model, logo }, ref) => {
    if (!model?.lead) return null;

    const withItems = model.itemsMode && model.brands.some((b) => b.items.length > 0);
    const sourcePairs = withItems
        ? [model.sources.slice(0, 2), model.sources.slice(2, 4)].filter((pair) => pair.length > 0)
        : [];

    const slides = [
        { key: 'summary', Component: SummarySlide },
        { key: 'scorecard', Component: ScorecardSlide },
        { key: 'channels', Component: ChannelsSlide },
        withItems && model.trend && { key: 'trend', Component: TrendSlide, sub: true },
        { key: 'sentiment', Component: SentimentSlide },
        withItems && { key: 'tone', Component: ToneSlide, sub: true },
        ...sourcePairs.map((pair, i) => ({ key: `sources-${i}`, Component: SourcesSlide, sub: true, props: { pair, first: i === 0 } })),
        model.gap.rival && model.gap.channels.length > 0 && { key: 'insights', Component: InsightsSlide },
        withItems && { key: 'cloud', Component: CloudSlide, sub: true },
        { key: 'strengths', Component: StrengthsSlide },
        { key: 'risks', Component: RisksSlide },
        { key: 'recommendations', Component: RecommendationsSlide },
        { key: 'conclusion', Component: ConclusionSlide },
        { key: 'evidence', Component: EvidenceSlide },
    ].filter(Boolean);

    // The cover is 01; main slides count on from 02, sub-slides take the next letter.
    let number = 1;
    let letter = 0;
    const labelled = slides.map((slide) => {
        if (slide.sub) letter += 1;
        else { number += 1; letter = 0; }
        return { ...slide, label: `${String(number).padStart(2, '0')}${letter ? String.fromCharCode(64 + letter) : ''}` };
    });
    const firstSources = labelled.find((s) => s.key === 'sources-0')?.label;

    return (
        <div ref={ref} style={{ width: CI_SLIDE_WIDTH, backgroundColor: '#FFFFFF' }}>
            <CoverSlide model={model} logo={logo} />
            {labelled.map(({ key, Component, label, props }) => (
                <Component key={key} model={model} logo={logo} label={label} sourcesLabel={firstSources} {...props} />
            ))}
        </div>
    );
});

ComparativeReportDocument.displayName = 'ComparativeReportDocument';

export default ComparativeReportDocument;
