import React from 'react';
import {
    Card,
    CardLabel,
    DeckCover,
    DivergingBar,
    KpiTile,
    Ring,
    Slide,
    SlideHeader,
    SourceNote,
    StackedBar,
    Swatch,
    TableHead,
    Takeaway,
    TonePill,
} from './ReportPrimitives';
import {
    GeographySlide,
    MethodSlide,
    NarrativeSlide,
    TrendSlide,
} from './SentimentReportDocument';
import {
    DECK_COLORS as C,
    DECK_TONE_COLORS as TONE_COLORS,
    FONT_DECK,
    SLIDE_WIDTH,
    clampText,
    formatCompact,
    formatFull,
} from './reportTheme';
import { TONES, TONE_LABEL, formatViews, pct1, share, signed1 } from './buildReportModel';

// The Reputation Intelligence deck: 16:9 slides on what the coverage shows about the
// brand's reputation and what it cannot establish. Tone, narrative, trend, geography
// and method slides are the sentiment deck's own, fed reputation headlines; the rest
// is specific to this edition. Figures come from buildReputationModel.

const grid = (columns, gap = 16) => ({ display: 'grid', gridTemplateColumns: columns, gap });
const plural = (n, word, many = `${word}s`) => `${formatFull(n)} ${n === 1 ? word : many}`;
const toneSegments = (tones) => [
    ...TONES.map((tone) => ({ key: tone, value: tones[tone] || 0, color: TONE_COLORS[tone] })),
    { key: 'unscored', value: tones.unscored || 0, color: C.faint },
];
const LEVEL_COLOR = { high: C.red, medium: C.orange, low: C.blue };
// The service's average sentiment, on its own −1 to +1 scale.
const scoreText = (score) => (score === null ? '—' : `${score > 0 ? '+' : score < 0 ? '−' : ''}${Math.abs(score).toFixed(2)}`);

const DataRow = ({ label, value, color, first }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0', borderTop: first ? 'none' : `1px solid ${C.line}` }}>
        {color && <Swatch color={color} size={8} />}
        <span style={{ flex: 1, fontSize: 13, color: C.inkSoft }}>{label}</span>
        <span style={{ fontSize: 14, fontWeight: 800, color: C.ink, textAlign: 'right' }}>{value}</span>
    </div>
);

const PriorityPill = ({ label, level }) => (
    <span
        style={{
            display: 'inline-block',
            padding: '4px 10px',
            borderRadius: 6,
            fontSize: 11.5,
            fontWeight: 800,
            color: '#FFFFFF',
            backgroundColor: LEVEL_COLOR[level] || C.orange,
            whiteSpace: 'nowrap',
        }}
    >
        {label}
    </span>
);

// The sentiment slides read headlines from model.copy; this hands them the
// reputation footer and any reputation-specific takeaway.
const asSentimentModel = (model) => {
    const { base, copy } = model;
    const takeaway = (key) => copy.takeaways[key] || base.copy.takeaways[key];
    return {
        ...base,
        footer: model.footer,
        copy: {
            ...base.copy,
            takeaways: { ...base.copy.takeaways, narrative: takeaway('narrative'), trend: takeaway('trend'), tone: takeaway('signals') },
        },
    };
};

// ---------------------------------------------------------------------------
// 01 - Cover
// ---------------------------------------------------------------------------

const CoverSlide = ({ model, logo, index, total }) => {
    const { base, service, watchTheme, peak, copy, period } = model;
    const kpis = base
        ? [
            { value: formatFull(base.tone.total), label: 'Screened mentions', note: `${base.groups.news.items} online news / ${base.groups.social.items} social`, color: C.green },
            watchTheme
                ? { value: formatFull(watchTheme.items), label: 'Watch-theme items', note: `“${clampText(watchTheme.label, 16)}” · ${model.watchToneLine}`, color: C.blue }
                : { value: signed1(base.tone.net), label: 'Net tone (pp)', note: 'Positive minus negative share', color: C.blue },
            { value: pct1(base.geography.tagged, base.geography.total), label: 'Country-tag coverage', note: `${base.geography.tagged} of ${base.geography.total} items`, color: C.orange, valueColor: C.brown },
        ]
        : [
            { value: formatFull(model.total), label: 'Mentions', note: 'Reported by the report service', color: C.green },
            { value: formatFull(service.risks.length), label: 'Risks flagged', note: service.risks[0] ? clampText(service.risks[0].title, 30) : 'None flagged', color: C.blue },
            { value: scoreText(service.sentiment), label: 'Average sentiment', note: service.sentimentLabel || 'Score from −1 to +1', color: C.orange, valueColor: C.brown },
        ];
    const ring = peak
        ? { value: peak.share, color: C.green, big: `${peak.share.toFixed(1)}%`, label: `${peak.name} share`, note: `${peak.total} of ${model.total} screened mentions` }
        : service.score !== null
            ? { value: service.score, color: C.green, big: `${Math.round(service.score)}`, label: 'Reputation score', note: 'Report service composite, 0-100' }
            : { value: 0, color: C.green, big: '—', label: 'Reputation score', note: 'Not scored' };

    return (
        <DeckCover
            footer={model.footer}
            index={index}
            total={total}
            logo={logo}
            title={clampText(model.brand, 44)}
            edition="Reputation Intelligence"
            periodLine={period.label}
            verdict={copy.verdict}
            kpis={kpis}
            ring={ring}
        />
    );
};

// ---------------------------------------------------------------------------
// 02 - Executive brief
// ---------------------------------------------------------------------------

const IndexCard = ({ model }) => {
    const { service } = model;
    return (
        <Card style={{ padding: '14px 22px' }}>
            <CardLabel color={C.blue} style={{ marginBottom: 8 }}>Index and momentum</CardLabel>
            <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                {service.score !== null ? (
                    <Ring size={96} thickness={10} max={100} segments={[{ value: service.score, color: C.blue }]}>
                        <span style={{ fontSize: 24, fontWeight: 800 }}>{Math.round(service.score)}</span>
                    </Ring>
                ) : (
                    <span style={{ fontSize: 22, fontWeight: 800, color: C.ink }}>Not scored</span>
                )}
                <div style={{ flex: 1 }}>
                    <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: C.inkSoft }}>
                        {service.score !== null
                            ? 'Reputation score from the report service, 0-100. Not a verified trust measure.'
                            : 'No validated trust inputs for a reputation index.'}
                    </p>
                    <p style={{ margin: '6px 0 0', fontSize: 13, fontWeight: 800, color: C.ink }}>Momentum: unavailable</p>
                    <p style={{ margin: '2px 0 0', fontSize: 12, color: C.muted }}>No comparable prior-period baseline.</p>
                </div>
            </div>
        </Card>
    );
};

const BriefSlide = ({ model, logo, index, total }) => {
    const { base, service, watchTheme, status, copy } = model;
    const kpis = base
        ? [
            { value: formatFull(base.tone.total), label: 'Screened mentions', note: `${base.groups.news.items} online news / ${base.groups.social.items} social`, color: C.green },
            { value: signed1(base.tone.net), label: 'Net tone (pp)', note: `${base.tone.positive} positive / ${base.tone.neutral} neutral / ${base.tone.negative} negative`, color: C.blue },
            watchTheme
                ? { value: formatFull(watchTheme.items), label: 'Watch-theme items', note: `“${clampText(watchTheme.label, 18)}” · ${model.watchToneLine}`, color: C.purple }
                : { value: formatFull(base.tone.negative), label: 'Negative items', note: `${base.tone.pct.negative.toFixed(1)}% of scored items`, color: C.purple },
            { value: pct1(base.geography.tagged, base.geography.total), label: 'Known country tag', note: `${base.geography.tagged} of ${base.geography.total} items`, color: C.orange, valueColor: C.brown },
        ]
        : [
            { value: formatFull(model.total), label: 'Mentions', note: 'Report service total', color: C.green },
            { value: service.reach === null ? '—' : formatCompact(service.reach), label: 'Reported reach', note: 'Not unique people', color: C.blue },
            { value: scoreText(service.sentiment), label: 'Average sentiment', note: service.sentimentLabel || 'Score from −1 to +1', color: C.purple },
            { value: formatFull(service.risks.length), label: 'Risks flagged', note: service.risk ? `${service.risk} risk level` : 'By the report service', color: C.orange, valueColor: C.brown },
        ];
    const statusRows = base
        ? [
            { label: 'Negative items', value: `${base.tone.negative} of ${base.tone.base}`, color: C.red },
            watchTheme && { label: `“${clampText(watchTheme.label, 20)}” positive share`, value: `${watchTheme.positivePct.toFixed(0)}%`, color: C.purple },
            model.peak && { label: `${model.peak.name} share of volume`, value: `${model.peak.share.toFixed(1)}%`, color: C.blue },
        ].filter(Boolean)
        : [
            service.risk && { label: 'Risk level', value: service.risk, color: C.red },
            service.visibility && { label: 'Visibility', value: service.visibility, color: C.blue },
            service.outlook && { label: 'Outlook', value: clampText(service.outlook, 28), color: C.green },
        ].filter(Boolean);

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Executive brief"
                title={copy.titles.brief}
                subtitle={`Directional assessment of ${plural(model.total, 'monitored item')}, ${model.period.label}. The evidence does not establish wider stakeholder trust.`}
            />

            <Card background={C.greenSoft} border="#CBE5DA" style={{ padding: '12px 22px', flexShrink: 0 }}>
                <CardLabel color={C.green} style={{ marginBottom: 4 }}>Executive verdict</CardLabel>
                <p style={{ margin: 0, fontSize: 22, fontWeight: 800, color: C.ink }}>{copy.readout.headline}</p>
                <p style={{ margin: '4px 0 0', fontSize: 14, lineHeight: 1.45, color: C.inkSoft }}>{clampText(copy.readout.body, 260)}</p>
            </Card>

            <div style={{ marginTop: 12, ...grid('repeat(4, 1fr)', 16), flexShrink: 0 }}>
                {kpis.map((kpi) => <KpiTile key={kpi.label} {...kpi} />)}
            </div>

            <div style={{ marginTop: 12, flex: 1, minHeight: 0, ...grid('1fr 1fr', 16) }}>
                <Card style={{ padding: '14px 22px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 }}>
                        <CardLabel color={C.green} style={{ marginBottom: 0 }}>Status</CardLabel>
                        <PriorityPill label={status.label} level={status.level} />
                        <span style={{ fontSize: 11.5, color: C.muted }}>{status.source === 'service' ? 'Report service assessment' : 'From the counts below'}</span>
                    </div>
                    {statusRows.map((row, i) => <DataRow key={row.label} {...row} first={i === 0} />)}
                </Card>
                <IndexCard model={model} />
            </div>

            <SourceNote>{model.sourceLine}</SourceNote>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// 03 - Stakeholder signals
// ---------------------------------------------------------------------------

const SignalsSlide = ({ model, logo, index, total }) => {
    const { base, watchTheme, stakeholders, copy } = model;
    const { tone } = base;
    const topPositive = base.topItems.find((item) => item.tone === 'positive');
    const silent = stakeholders.groups.filter((g) => g.items === 0);
    const rows = TONES.map((t) => ({ key: t, label: TONE_LABEL[t], color: TONE_COLORS[t], value: tone[t], pct: tone.pct[t] }));

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Stakeholder signals"
                title={copy.titles.signals}
                subtitle="Coverage tone is measured. This data does not measure trust or changes in reputation."
            />

            <div style={{ flex: 1, minHeight: 0, ...grid('1fr 1fr', 20) }}>
                <Card style={{ display: 'flex', flexDirection: 'column' }}>
                    <CardLabel>Sentiment mix</CardLabel>
                    <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 30 }}>
                        <Ring size={210} thickness={24} segments={toneSegments(tone)}>
                            <span style={{ fontSize: 42, fontWeight: 800, color: C.ink, lineHeight: 1 }}>{tone.total}</span>
                            <span style={{ marginTop: 6, fontSize: 11.5, fontWeight: 800, letterSpacing: 0.4, color: C.muted }}>CODED ITEMS</span>
                        </Ring>
                        <div style={{ flex: 1 }}>
                            {rows.map((row, i) => (
                                <div key={row.key} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderTop: i === 0 ? 'none' : `1px solid ${C.line}` }}>
                                    <Swatch color={row.color} size={11} />
                                    <span style={{ flex: 1, fontSize: 14.5, fontWeight: 700 }}>{row.label}</span>
                                    <span style={{ fontSize: 14, fontWeight: 800 }}>{row.value}  /  {row.pct.toFixed(1)}%</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </Card>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minHeight: 0 }}>
                    <IndexCard model={model} />
                    <Card style={{ flex: 1, padding: '14px 22px' }}>
                        <CardLabel color={C.green} style={{ marginBottom: 4 }}>Supporting evidence</CardLabel>
                        <DataRow first label="Positive items" value={`${tone.positive} of ${tone.base}`} color={C.green} />
                        <DataRow label="Top positive item" value={topPositive ? `${clampText(topPositive.source, 22)} · ${formatViews(topPositive.views)} views` : '—'} color={C.green} />
                        <CardLabel color={C.red} style={{ margin: '12px 0 4px' }}>Open questions</CardLabel>
                        <DataRow first label={watchTheme ? `“${clampText(watchTheme.label, 22)}” items` : 'Watch theme'} value={watchTheme ? `${watchTheme.items} · ${watchTheme.positivePct.toFixed(0)}% pos` : '—'} color={C.red} />
                        <DataRow label="Groups with no direct signal" value={silent.length ? clampText(silent.map((g) => g.label.split(' ')[0]).join(', '), 30) : 'None'} color={C.red} />
                    </Card>
                </div>
            </div>

            <div style={{ marginTop: 16 }}><Takeaway>{copy.takeaways.signals}</Takeaway></div>
            <SourceNote>{model.sourceLine}</SourceNote>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// 07 - Stakeholder map
// ---------------------------------------------------------------------------

const StakeholderSlide = ({ model, logo, index, total }) => {
    const { stakeholders, copy } = model;

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Stakeholder map"
                title={copy.titles.stakeholders}
                subtitle="Items mapped to stakeholder groups by the terms in their headlines and snippets. Tone is the item label, not the group’s view."
            />

            <div style={{ flex: 1, minHeight: 0, ...grid('1fr 1fr', 16), gridTemplateRows: '1fr 1fr' }}>
                {stakeholders.groups.map((group) => (
                    <Card key={group.key} style={{ padding: '14px 20px', display: 'flex', flexDirection: 'column' }}>
                        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15.5, fontWeight: 800, color: C.ink }}>
                                <Swatch color={group.color} size={10} />
                                {group.label}
                            </span>
                            <span style={{ fontSize: 14, fontWeight: 800 }}>{plural(group.items, 'item')}  /  {group.share.toFixed(1)}%</span>
                        </div>
                        {group.items > 0 ? (
                            <>
                                <div style={{ marginTop: 10 }}><StackedBar segments={toneSegments(group.tones)} height={10} /></div>
                                <p style={{ margin: '6px 0 0', fontSize: 12, color: C.muted }}>
                                    {group.tones.positive} / {group.tones.neutral} / {group.tones.negative} positive / neutral / negative  ·  {formatViews(group.views)} views  ·  {plural(group.actions, 'action')}
                                </p>
                                {group.top && (
                                    <div style={{ marginTop: 'auto', paddingTop: 8, borderTop: `1px solid ${C.line}` }}>
                                        <p style={{ margin: 0, fontSize: 10.5, fontWeight: 800, letterSpacing: 0.3, textTransform: 'uppercase', color: C.blue }}>
                                            Most visible  ·  {clampText(group.top.source, 26)}  ·  {group.top.date}
                                        </p>
                                        <p style={{ margin: '3px 0 0', fontSize: 13, fontWeight: 600, color: C.ink, whiteSpace: 'nowrap' }}>{clampText(group.top.title, 62)}</p>
                                    </div>
                                )}
                            </>
                        ) : (
                            <p style={{ margin: '12px 0 0', fontSize: 13.5, lineHeight: 1.5, color: C.muted }}>
                                No items mapped to this group. Acceptance or opposition cannot be inferred.
                            </p>
                        )}
                    </Card>
                ))}
            </div>

            <div style={{ marginTop: 16 }}><Takeaway>{copy.takeaways.stakeholders}</Takeaway></div>
            <SourceNote>An item can map to more than one group. Stakeholder reactions are not inferred from coverage tone.</SourceNote>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// 08 - Risk & opportunity
// ---------------------------------------------------------------------------

const RiskSlide = ({ model, logo, index, total }) => {
    const { riskRows, copy } = model;
    const columns = [
        { label: 'Issue / opportunity', width: 290 },
        { label: 'Priority', width: 150 },
        { label: 'Evidence this period', width: 230 },
        { label: model.riskSource === 'service' ? 'Recommended response' : 'Signal to watch', flex: 1 },
    ];

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Risk & opportunity"
                title={copy.titles.risk}
                subtitle={model.riskSource === 'service'
                    ? 'Risks and opportunities flagged by the report service, with the item evidence behind each where it can be matched.'
                    : 'Priority ratings are judgements from the observed counts, not measured likelihood.'}
            />

            <Card style={{ flex: 1, minHeight: 0, padding: '16px 22px' }}>
                <TableHead columns={columns} />
                {riskRows.map((row, i) => (
                    <div key={row.title} style={{ display: 'flex', alignItems: 'center', padding: '14px 0', borderBottom: i === riskRows.length - 1 ? 'none' : `1px solid ${C.line}` }}>
                        <span style={{ width: 290, paddingRight: 16, fontSize: 14.5, fontWeight: 800, color: C.ink }}>{clampText(row.title, 60)}</span>
                        <div style={{ width: 150 }}><PriorityPill label={clampText(row.priority, 16)} level={row.kind === 'opportunity' ? 'low' : row.level} /></div>
                        <span style={{ width: 230, paddingRight: 16, fontSize: 13.5, fontWeight: 700, color: C.ink }}>{clampText(row.evidence, 40)}</span>
                        <span style={{ flex: 1, fontSize: 13.5, lineHeight: 1.45, color: C.inkSoft }}>{clampText(row.signal, 110)}</span>
                    </div>
                ))}
                {riskRows.length === 0 && <p style={{ margin: '14px 0 0', fontSize: 13, color: C.muted }}>No risks or opportunities flagged in this period.</p>}
            </Card>

            <div style={{ marginTop: 16 }}><Takeaway>{copy.takeaways.risk}</Takeaway></div>
            <SourceNote>{model.sourceLine}</SourceNote>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// 09 - Evidence workflow
// ---------------------------------------------------------------------------

const STEPS = [
    { title: 'Capture the signal', body: 'Log the exact claim, date and outlet.', color: C.blue },
    { title: 'Verify the record', body: 'Match it to a filing or signed milestone.', color: C.purple },
    { title: 'Assign sign-off', body: 'Route project facts and legal facts to separate owners.', color: C.brown },
    { title: 'Publish and track', body: 'Issue a dated update; track corrections and repeats.', color: C.green },
];

const WorkflowSlide = ({ model, logo, index, total }) => {
    const { evidenceLog, copy } = model;
    const columns = [
        { label: 'Date', width: 70 },
        { label: 'Outlet', width: 180 },
        { label: 'Theme', width: 150 },
        { label: 'Claim / headline', flex: 1 },
        { label: 'Tone', width: 104 },
        { label: 'Views', width: 80, align: 'right' },
    ];

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Evidence workflow"
                title={copy.titles.workflow}
                subtitle="The same four checks for every claim, applied first to the most visible items behind the lead and watch themes."
            />

            <div style={{ ...grid('repeat(4, 1fr)', 14), flexShrink: 0 }}>
                {STEPS.map((step, i) => (
                    <Card key={step.title} style={{ padding: '12px 16px', display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                        <span style={{ fontSize: 24, fontWeight: 800, color: step.color, lineHeight: 1 }}>{String(i + 1).padStart(2, '0')}</span>
                        <div>
                            <p style={{ margin: 0, fontSize: 14, fontWeight: 800, color: C.ink }}>{step.title}</p>
                            <p style={{ margin: '4px 0 0', fontSize: 12, lineHeight: 1.4, color: C.inkSoft }}>{step.body}</p>
                        </div>
                    </Card>
                ))}
            </div>

            <Card style={{ marginTop: 14, flex: 1, minHeight: 0, padding: '14px 22px' }}>
                <CardLabel style={{ marginBottom: 8 }}>Evidence log  /  {plural(evidenceLog.length, 'item')} to capture first</CardLabel>
                <TableHead columns={columns} />
                {evidenceLog.map((item, i) => (
                    <div key={`${item.url}-${i}`} style={{ display: 'flex', alignItems: 'center', padding: '6px 0', borderBottom: i === evidenceLog.length - 1 ? 'none' : `1px solid ${C.line}`, fontSize: 13 }}>
                        <span style={{ width: 70, fontWeight: 700 }}>{item.date}</span>
                        <span style={{ width: 180, paddingRight: 10, color: C.blue, fontWeight: 700, whiteSpace: 'nowrap' }}>{clampText(item.source, 24)}</span>
                        <span style={{ width: 150, paddingRight: 10, fontWeight: 700, whiteSpace: 'nowrap' }}>{clampText(item.theme, 20)}</span>
                        <span style={{ flex: 1, paddingRight: 14, whiteSpace: 'nowrap', color: C.ink }}>{clampText(item.title, 56)}</span>
                        <div style={{ width: 104 }}><TonePill tone={item.tone} /></div>
                        <span style={{ width: 80, textAlign: 'right', fontWeight: 800 }}>{formatViews(item.views)}</span>
                    </div>
                ))}
            </Card>

            <div style={{ marginTop: 14 }}><Takeaway>{copy.takeaways.workflow}</Takeaway></div>
            <SourceNote>{model.sourceLine}</SourceNote>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// 10 - Priorities
// ---------------------------------------------------------------------------

const PrioritiesSlide = ({ model, logo, index, total }) => (
    <Slide footer={model.footer} index={index} total={total}>
        <SlideHeader
            logo={logo}
            number={index}
            eyebrow="Communications priorities"
            title={model.copy.titles.priorities}
            subtitle="Actions for the next monitoring period, each with the figure or measure it is judged on."
        />

        <Card style={{ flex: 1, minHeight: 0, padding: '8px 26px', display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly' }}>
            {model.priorities.items.map((priority, i) => (
                <div key={priority.title} style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '16px 0', borderTop: i === 0 ? 'none' : `1px solid ${C.line}` }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ margin: 0, fontSize: 17, fontWeight: 800, color: C.ink, display: 'flex', alignItems: 'center', gap: 10 }}>
                            <Swatch color={priority.color} size={10} />
                            <span style={{ color: C.brown }}>{String(i + 1).padStart(2, '0')}</span>
                            {priority.title}
                        </p>
                        <p style={{ margin: '6px 0 0 20px', fontSize: 14, lineHeight: 1.5, color: C.inkSoft }}>{priority.body}</p>
                    </div>
                    <span style={{ flexShrink: 0, maxWidth: 300, padding: '9px 14px', borderRadius: 8, backgroundColor: '#FFFFFF', border: `1px solid ${C.line}`, fontSize: 14, fontWeight: 800, color: C.ink }}>
                        {priority.metric}
                    </span>
                </div>
            ))}
        </Card>

        <SourceNote>
            {model.priorities.source === 'service' ? 'Recommendations written by the ArabyProphet report service from this period’s data.' : model.sourceLine}
        </SourceNote>
    </Slide>
);

// ---------------------------------------------------------------------------
// Saved reports: channel view and method from the service response alone
// ---------------------------------------------------------------------------

const ServiceChannelsSlide = ({ model, logo, index, total }) => {
    const channels = model.service.channels.filter((c) => c.mentions > 0);
    const mentionTotal = channels.reduce((sum, c) => sum + c.mentions, 0);
    const top = [...channels].sort((a, b) => b.mentions - a.mentions)[0];
    const reachTotal = channels.reduce((sum, c) => sum + (c.reach || 0), 0);
    const columns = [
        { label: 'Channel', flex: 1 },
        { label: 'Mentions', width: 150 },
        { label: 'Reach', width: 110, align: 'right' },
        { label: 'Average sentiment', width: 260, align: 'right' },
        { label: 'Classification', width: 150, align: 'right' },
    ];

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Coverage & channels"
                title={top ? `${top.label} carried ${top.mentions} of ${mentionTotal} mentions` : 'Coverage by channel'}
                subtitle="Per-channel totals and average sentiment as reported by the report service."
            />

            <Card style={{ flexShrink: 0, padding: '16px 22px' }}>
                <TableHead columns={columns} />
                {channels.map((c) => (
                    <div key={c.id} style={{ display: 'flex', alignItems: 'center', padding: '18px 0', borderBottom: `1px solid ${C.line}` }}>
                        <span style={{ flex: 1, fontSize: 15, fontWeight: 800 }}>{c.label}</span>
                        <div style={{ width: 150, display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div style={{ flex: 1, height: 10, borderRadius: 10, backgroundColor: C.track, overflow: 'hidden' }}>
                                <div style={{ width: `${share(c.mentions, mentionTotal)}%`, height: '100%', borderRadius: 10, backgroundColor: C.green }} />
                            </div>
                            <span style={{ width: 44, textAlign: 'right', fontSize: 14, fontWeight: 800 }}>{formatFull(c.mentions)}</span>
                        </div>
                        <span style={{ width: 110, textAlign: 'right', fontSize: 14, fontWeight: 700 }}>{c.reach === null ? '—' : formatCompact(c.reach)}</span>
                        <div style={{ width: 260, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 14 }}>
                            {c.score !== null && <DivergingBar value={c.score * 100} width={130} />}
                            <span style={{ width: 60, textAlign: 'right', fontSize: 14, fontWeight: 800 }}>{c.score === null ? '—' : c.score.toFixed(3)}</span>
                        </div>
                        <span style={{ width: 150, textAlign: 'right', fontSize: 13.5, color: C.inkSoft }}>{c.classification || toneLabel(c.score)}</span>
                    </div>
                ))}
            </Card>

            <div style={{ marginTop: 16, ...grid('repeat(4, 1fr)', 16), flexShrink: 0 }}>
                <KpiTile value={formatFull(mentionTotal)} label="Channel mentions" note={`${channels.length} of 4 channels with coverage`} color={C.green} />
                <KpiTile value={reachTotal ? formatCompact(reachTotal) : '—'} label="Reported reach" note="Not unique people" color={C.blue} />
                <KpiTile value={reachTotal && mentionTotal ? formatCompact(reachTotal / mentionTotal) : '—'} label="Reach per mention" note="How far an average item travelled" color={C.purple} />
                <KpiTile value={top ? pct1(top.mentions, mentionTotal) : '—'} label="Largest channel share" note={top ? top.label : ''} color={C.orange} valueColor={C.brown} />
            </div>

            <div style={{ flex: 1 }} />
            <SourceNote>Average sentiment runs from −1 to +1; the bar is scaled to ±1. Reach is the service’s estimate, not unique people.</SourceNote>
        </Slide>
    );
};

const toneLabel = (score) => (score === null ? 'Unscored' : Math.abs(score) < 0.05 ? 'Neutral' : score > 0 ? 'Positive' : 'Negative');

const ServiceMethodSlide = ({ model, logo, index, total }) => (
    <Slide footer={model.footer} index={index} total={total}>
        <SlideHeader
            logo={logo}
            number={index}
            eyebrow="Method & sources"
            title="What the report can support"
            subtitle={`${model.period.label}. Rebuilt from the saved report; item-level views are not stored with it.`}
        />
        <div style={{ flex: 1, minHeight: 0, ...grid('1.6fr 1fr', 20) }}>
            <Card>
                <CardLabel color={C.green}>Definitions</CardLabel>
                {[
                    ['Mentions and reach', 'Totals reported by the report service for the period. Reach is an estimate, not unique people.'],
                    ['Average sentiment', 'Machine-assisted score from −1 to +1 per channel, read with the channel mix.'],
                    ['Reputation score', 'The service’s 0-100 composite. Not a verified trust measure.'],
                    ['Momentum', 'Unavailable without a comparable prior period.'],
                    ['Not shown', 'Tone counts, themes, trend, geography and the stakeholder map need the item list, which saved reports do not keep. Generate the report from the Sentiment board for the full deck.'],
                ].map(([term, text]) => (
                    <p key={term} style={{ margin: '0 0 10px', fontSize: 13, lineHeight: 1.5, color: C.inkSoft }}>
                        <strong style={{ color: C.ink }}>{term}.</strong> {text}
                    </p>
                ))}
            </Card>
            <Card>
                <CardLabel color={C.brown}>Linked evidence  /  open source</CardLabel>
                {model.evidence.map((item, i) => (
                    <div key={`${item.title}-${i}`} style={{ padding: '9px 0', borderTop: i === 0 ? 'none' : `1px solid ${C.line}` }}>
                        <p style={{ margin: 0, fontSize: 13, fontWeight: 800, color: C.blue }}>{clampText(item.source, 34)}</p>
                        <p style={{ margin: '4px 0 0', fontSize: 12.5, lineHeight: 1.4, color: C.inkSoft }}>{clampText(item.title, 70)}</p>
                    </div>
                ))}
                {model.evidence.length === 0 && <p style={{ margin: 0, fontSize: 13, color: C.muted }}>No linked items.</p>}
            </Card>
        </div>
        <SourceNote>{model.sourceLine}</SourceNote>
    </Slide>
);

// ---------------------------------------------------------------------------
// Document
// ---------------------------------------------------------------------------

// Rendered off-screen at slide size; the exporter walks the [data-report-page]
// nodes and puts one node on one PDF page.
const ReputationReportDocument = React.forwardRef(({ model, logo }, ref) => {
    if (!model) return null;
    // Slides marked `shared` are the sentiment deck's own and read the sentiment model.
    const sentiment = model.base ? asSentimentModel(model) : null;

    const slides = model.base
        ? [
            { key: 'cover', Component: CoverSlide },
            { key: 'brief', Component: BriefSlide },
            { key: 'signals', Component: SignalsSlide },
            (model.base.terms.length > 0 || model.base.themes.rows.length > 0) && { key: 'narrative', Component: NarrativeSlide, shared: true },
            model.base.trend.buckets.length > 0 && { key: 'trend', Component: TrendSlide, shared: true },
            { key: 'geography', Component: GeographySlide, shared: true },
            { key: 'stakeholders', Component: StakeholderSlide },
            { key: 'risk', Component: RiskSlide },
            model.evidenceLog.length > 0 && { key: 'workflow', Component: WorkflowSlide },
            model.priorities.items.length > 0 && { key: 'priorities', Component: PrioritiesSlide },
            { key: 'method', Component: MethodSlide, shared: true },
        ]
        : [
            { key: 'cover', Component: CoverSlide },
            { key: 'brief', Component: BriefSlide },
            model.service.channels.some((c) => c.mentions > 0) && { key: 'channels', Component: ServiceChannelsSlide },
            model.riskRows.length > 0 && { key: 'risk', Component: RiskSlide },
            model.priorities.items.length > 0 && { key: 'priorities', Component: PrioritiesSlide },
            { key: 'method', Component: ServiceMethodSlide },
        ];
    const visible = slides.filter(Boolean);

    return (
        <div ref={ref} style={{ width: SLIDE_WIDTH, backgroundColor: '#FFFFFF', fontFamily: FONT_DECK, color: C.ink }}>
            {visible.map(({ key, Component, shared }, i) => (
                <Component key={key} model={shared ? sentiment : model} logo={logo} index={i + 1} total={visible.length} />
            ))}
        </div>
    );
});

ReputationReportDocument.displayName = 'ReputationReportDocument';

export default ReputationReportDocument;
