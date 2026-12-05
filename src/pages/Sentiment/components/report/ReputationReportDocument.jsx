import React from 'react';
import { Ring } from './ReportPrimitives';
import {
    DailyBars,
    FootNote,
    InsightCard,
    KitHeader,
    KitLogo,
    KitSlide,
    KitTile,
    PdfLink,
    SectionLabel,
    SignalBar,
    ToneBar,
    TrackBar,
} from './ReportKit';
import {
    BRIEF_CHANNEL_COLORS as CHANNEL_COLORS,
    BRIEF_COLORS as B,
    BRIEF_TONE_COLORS as TONE_COLORS,
    REPUTATION_STRIPE,
    SLIDE_WIDTH,
    clampText,
    formatFull,
} from './reportTheme';
import { TONES } from './buildReportModel';

// The Reputation Intelligence deck on the client's December 2026 template: ten 16:9
// slides in the sentiment template's frame, with a green and gold band on top and
// the period in the footer. Everything shown comes from buildReputationModel.

const FOOTER = 'ArabyProphet reputation intelligence — a product of Chain Reactions Africa';
const grid = (columns, gap = 16) => ({ display: 'grid', gridTemplateColumns: columns, gap });
const TYPE_OF = { twitter: 'Twitter', news: 'News', youtube: 'Youtube', linkedin: 'Linkedin' };
const channelColor = (type) => CHANNEL_COLORS[type] || CHANNEL_COLORS[TYPE_OF[type]] || B.slate;
const TONE_BACKGROUND = { positive: B.greenTint, neutral: B.slateTint, negative: B.redTint };

const toneSegments = (tones) => [
    ...TONES.map((tone) => ({ key: tone, value: tones[tone] || 0, color: TONE_COLORS[tone] })),
    { key: 'unscored', value: tones.unscored || 0, color: TONE_COLORS.unscored },
];

const Frame = ({ model, index, total, children, padded = true }) => (
    <KitSlide index={index} total={total} footer={FOOTER} stripe={REPUTATION_STRIPE} period={model.period.label} padded={padded}>
        {children}
    </KitSlide>
);

// "OPEN SOURCE · Business in Cameroon · 4 Nov", clickable in the PDF.
const SourceLink = ({ link, label, style }) => (link?.url ? (
    <PdfLink url={link.url} style={style}>
        <span style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: 0.3, color: B.blue, whiteSpace: 'nowrap' }}>
            OPEN SOURCE  ·  {clampText(label || [link.source, link.date].filter(Boolean).join('  ·  '), 60)}
        </span>
    </PdfLink>
) : null);

// ---------------------------------------------------------------------------
// Cover
// ---------------------------------------------------------------------------

const CoverSlide = ({ model, logo, index, total }) => {
    const { brand, period, cover } = model;
    const title = clampText(brand, 64);
    const titleSize = title.length > 34 ? 40 : title.length > 18 ? 48 : 58;
    const segments = cover.ring.tone
        ? (cover.ring.tone.hasCounts ? toneSegments(cover.ring.tone) : TONES.map((t) => ({ key: t, value: cover.ring.tone.pct[t], color: TONE_COLORS[t] })))
        : cover.ring.channels.map((c) => ({ key: c.id, value: c.count, color: channelColor(c.id) }));

    return (
        <Frame model={model} index={index} total={total} padded={false}>
            <div style={{ position: 'absolute', left: 56, top: 40 }}>
                <KitLogo logo={logo} height={40} />
            </div>
            <div style={{ position: 'absolute', left: 56, top: 138, height: 34, padding: '0 16px', borderRadius: 6, backgroundColor: B.creamTint, display: 'flex', alignItems: 'center' }}>
                <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: 0.4, color: B.brown }}>EXECUTIVE REPUTATION INTELLIGENCE</span>
            </div>
            <div style={{ position: 'absolute', left: 56, top: 198, width: 900 }}>
                <h1 style={{ margin: 0, fontSize: titleSize, lineHeight: 1.08, fontWeight: 800, letterSpacing: -1, color: B.ink }}>{title}</h1>
                <p style={{ margin: '12px 0 0', fontSize: 28, fontWeight: 800, color: '#33475E' }}>Reputation Intelligence Report</p>
                <p style={{ margin: '14px 0 0', fontSize: 15, color: B.inkSoft }}>{period.label}{period.timeZone ? `  ·  ${period.timeZone}` : ''}</p>
            </div>
            <div style={{ position: 'absolute', right: 56, top: 150 }}>
                <Ring size={172} thickness={17} gap={0} track={B.track} segments={segments}>
                    <span style={{ fontSize: 34, fontWeight: 800, color: B.ink, lineHeight: 1 }}>{formatFull(cover.ring.total)}</span>
                    <span style={{ marginTop: 8, fontSize: 11.5, fontWeight: 800, letterSpacing: 0.3, color: B.inkSoft }}>{model.itemsMode ? 'MATCHED ITEMS' : 'MENTIONS'}</span>
                </Ring>
            </div>
            <div style={{ position: 'absolute', left: 56, right: 56, top: 380, ...grid('repeat(4, 1fr)', 16) }}>
                {cover.tiles.map((tile) => <KitTile key={tile.label} {...tile} style={{ minHeight: 140 }} />)}
            </div>
            <div style={{ position: 'absolute', left: 56, right: 56, top: 544 }}>
                <SignalBar dark label="The executive signal" title={clampText(cover.signal.title, 110)} body={clampText(cover.signal.body, 220)} style={{ minHeight: 116 }} />
            </div>
        </Frame>
    );
};

// ---------------------------------------------------------------------------
// 01 Executive readout
// ---------------------------------------------------------------------------

const ReadoutSlide = ({ model, logo, index, total, eyebrow }) => {
    const { position, moved, helped, watch } = model.readout;
    const cards = [
        moved && { label: 'What moved', tint: 'blue', ...moved },
        helped && { label: 'What helped', tint: 'green', ...helped },
        watch && { label: 'What to watch', tint: 'cream', ...watch },
    ].filter(Boolean);
    return (
        <Frame model={model} index={index} total={total}>
            <KitHeader logo={logo} eyebrow={eyebrow} title="Executive Readout" subtitle="The headline position, what moved it, and where management attention should go next." />
            {position && <SignalBar dark label="Executive position" title={clampText(position.title, 110)} body={clampText(position.body, 230)} />}
            <div style={{ ...grid(`repeat(${cards.length}, 1fr)`, 18), marginTop: 30 }}>
                {cards.map((card) => (
                    <InsightCard key={card.label} label={card.label} tint={card.tint} title={clampText(card.title, 52)} body={clampText(card.body, 180)} style={{ minHeight: 196 }} />
                ))}
            </div>
        </Frame>
    );
};

// ---------------------------------------------------------------------------
// 02 Channel architecture
// ---------------------------------------------------------------------------

const ArchitectureSlide = ({ model, logo, index, total, eyebrow }) => {
    const { rows, tiles, movement, peakLine, note } = model.architecture;
    const max = Math.max(1, ...rows.map((r) => r.count));
    const values = movement ? movement.points.map((p) => p.total) : [];
    const ticks = movement ? [...new Set([0, Math.round((values.length - 1) / 3), Math.round((2 * (values.length - 1)) / 3), values.length - 1])] : [];
    return (
        <Frame model={model} index={index} total={total}>
            <KitHeader logo={logo} eyebrow={eyebrow} title="Channel Architecture" subtitle="Conversation volume, potential visibility and observed actions are kept on separate scales." />
            <div style={{ flex: 1, minHeight: 0, ...grid('1fr 1fr', 34) }}>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <SectionLabel>Company-relevant mentions</SectionLabel>
                    {rows.map((row) => (
                        <div key={row.type} style={{ display: 'flex', alignItems: 'center', height: 50 }}>
                            <span style={{ width: 12, height: 12, borderRadius: 12, backgroundColor: channelColor(row.type), flexShrink: 0 }} />
                            <span style={{ width: 150, marginLeft: 12, flexShrink: 0, fontSize: 16, fontWeight: 800 }}>{row.label}</span>
                            <div style={{ flex: 1 }}><TrackBar value={row.count} max={max} color={channelColor(row.type)} height={11} /></div>
                            <span style={{ width: 66, textAlign: 'right', fontSize: 16, fontWeight: 800 }}>{formatFull(row.count)}</span>
                        </div>
                    ))}
                    <SectionLabel style={{ marginTop: 18 }}>{movement ? 'Conversation movement · daily items' : 'Conversation movement'}</SectionLabel>
                    {movement && movement.points.length > 0 ? (
                        <>
                            <div style={{ marginTop: 12 }}>
                                <DailyBars values={values} labels={movement.points.map((p) => p.label)} ticks={ticks} marked={movement.peaks.map((p) => p.index)} width={560} height={104} color={B.green} />
                            </div>
                            <FootNote style={{ marginTop: 8, fontSize: 14 }}>{clampText(peakLine, 170)}</FootNote>
                        </>
                    ) : (
                        <FootNote style={{ marginTop: 12, fontSize: 14 }}>{model.itemsMode ? 'No dated items to plot.' : 'Daily movement needs the item list, which saved reports do not keep.'}</FootNote>
                    )}
                </div>
                <div>
                    <SectionLabel>Visibility and engagement</SectionLabel>
                    <div style={{ ...grid('1fr 1fr', 14), rowGap: 16, marginTop: 18 }}>
                        {tiles.filter(Boolean).map((tile) => <KitTile key={tile.label} {...tile} style={{ minHeight: 132 }} />)}
                    </div>
                    <FootNote style={{ marginTop: 18 }}>{note}</FootNote>
                </div>
            </div>
        </Frame>
    );
};

// ---------------------------------------------------------------------------
// 03 Sentiment and trust split (needs items)
// ---------------------------------------------------------------------------

const SentimentSlide = ({ model, logo, index, total, eyebrow }) => {
    const { tone, channels, issue, netLabel } = model.sentiment;
    const base = tone.hasCounts ? tone.scored : tone.total;
    return (
        <Frame model={model} index={index} total={total}>
            <KitHeader logo={logo} eyebrow={eyebrow} title="Sentiment and Trust Split" subtitle="Platform-coded tone describes content. It does not establish stakeholder trust or public approval." />
            <div style={{ display: 'flex', gap: 30, flexShrink: 0 }}>
                <div style={{ width: 246, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Ring size={196} thickness={17} gap={0} track={B.track} segments={tone.hasCounts ? toneSegments(tone) : TONES.map((t) => ({ key: t, value: tone.pct[t], color: TONE_COLORS[t] }))}>
                        <span style={{ fontSize: 36, fontWeight: 800, color: B.ink, lineHeight: 1 }}>{netLabel}</span>
                        <span style={{ marginTop: 8, fontSize: 11.5, fontWeight: 800, letterSpacing: 0.3, color: B.inkSoft }}>NET TONE · PP</span>
                    </Ring>
                </div>
                <div style={{ width: 256, display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {TONES.map((t) => (
                        <div key={t} style={{ backgroundColor: TONE_BACKGROUND[t], borderRadius: 12, padding: '14px 20px' }}>
                            <p style={{ margin: 0, fontSize: 25, fontWeight: 800, color: t === 'neutral' ? B.slate : TONE_COLORS[t] }}>
                                {tone.hasCounts ? `${formatFull(tone[t])} ${t}` : `${tone.pct[t].toFixed(1)}% ${t}`}
                            </p>
                            <p style={{ margin: '6px 0 0', fontSize: 14, color: B.inkSoft }}>{tone.hasCounts ? `${tone.pct[t].toFixed(1)}% of ${formatFull(base)}` : 'From the average score'}</p>
                        </div>
                    ))}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <SectionLabel>Channel tone · counts</SectionLabel>
                    {channels.map((c) => (
                        <div key={c.type} style={{ display: 'flex', alignItems: 'center', height: 56, borderBottom: `1px solid ${B.line}` }}>
                            <span style={{ width: 150, flexShrink: 0, fontSize: 15.5, fontWeight: 800 }}>{c.label}</span>
                            {c.count === 0 || c.tones.scored === 0 ? (
                                <span style={{ flex: 1, textAlign: 'right', fontSize: 14.5, fontWeight: 800, color: B.inkSoft }}>{c.count === 0 ? 'No matched item' : `${c.count} unscored`}</span>
                            ) : (
                                <>
                                    <div style={{ flex: 1 }}><ToneBar segments={toneSegments(c.tones)} height={17} /></div>
                                    <span style={{ width: 120, textAlign: 'right', fontSize: 15, fontWeight: 800, color: B.inkSoft }}>{c.tones.positive} / {c.tones.neutral} / {c.tones.negative}</span>
                                </>
                            )}
                        </div>
                    ))}
                    <FootNote style={{ marginTop: 14, fontSize: 14 }}>
                        Order: positive / neutral / negative. {tone.unscored ? `${formatFull(tone.unscored)} uncoded ${tone.unscored === 1 ? 'item' : 'items'}.` : 'No uncoded items.'} Net tone is positive share minus negative share.
                    </FootNote>
                </div>
            </div>
            <div style={{ marginTop: 'auto', backgroundColor: B.creamTint, borderRadius: 12, padding: '18px 22px', minHeight: 110, boxSizing: 'border-box' }}>
                <p style={{ margin: 0, fontSize: 16.5, fontWeight: 800, color: B.brown }}>{clampText(issue.title, 90)}</p>
                <p style={{ margin: '8px 0 0', fontSize: 14.5, lineHeight: 1.5, color: B.inkSoft }}>{clampText(issue.body, 230)}</p>
            </div>
        </Frame>
    );
};

// ---------------------------------------------------------------------------
// 04 Platform analysis
// ---------------------------------------------------------------------------

const PlatformSlide = ({ model, logo, index, total, eyebrow }) => (
    <Frame model={model} index={index} total={total}>
        <KitHeader logo={logo} eyebrow={eyebrow} title="Platform Analysis" subtitle="Each channel plays a different role; a single item does not establish a channel trend." />
        <div style={{ ...grid('1fr 1fr', 28), gridAutoRows: '1fr', rowGap: 24, height: 434 }}>
            {model.platformCards.map((card) => (
                <InsightCard key={card.type} tint={card.tint} label={card.label} title={clampText(card.title, 56)} body={clampText(card.body, 190)} style={{ display: 'flex', flexDirection: 'column' }}>
                    {card.link && <div style={{ marginTop: 'auto', paddingTop: 12 }}><SourceLink link={card.link} /></div>}
                </InsightCard>
            ))}
        </div>
    </Frame>
);

// ---------------------------------------------------------------------------
// 05 Narrative map
// ---------------------------------------------------------------------------

const NarrativeSlide = ({ model, logo, index, total, eyebrow }) => {
    const { assets, pressures, lens } = model.narrative;
    const Column = ({ title, items, tint, color }) => (
        <div>
            <SectionLabel>{title}</SectionLabel>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
                {items.map((item, i) => (
                    <div key={i} style={{ backgroundColor: tint, borderRadius: 12, padding: '11px 20px', minHeight: 72, boxSizing: 'border-box' }}>
                        <p style={{ margin: 0, fontSize: 16.5, fontWeight: 800, color }}>{clampText(item.title, 50)}</p>
                        <p style={{ margin: '6px 0 0', fontSize: 14, lineHeight: 1.4, color: B.inkSoft }}>{clampText(item.body, 110)}</p>
                    </div>
                ))}
            </div>
        </div>
    );
    return (
        <Frame model={model} index={index} total={total}>
            <KitHeader logo={logo} eyebrow={eyebrow} title="Narrative Map" subtitle="What supports the reputation, what puts it under pressure, and whose questions matter next." />
            <div style={{ ...grid('1fr 1fr', 28), flexShrink: 0 }}>
                <Column title="Reputation assets" items={assets.slice(0, 4)} tint={B.greenTint} color={B.green} />
                <Column title="Active pressure points" items={pressures.slice(0, 4)} tint={B.creamTint} color={B.brown} />
            </div>
            <div style={{ marginTop: 'auto', backgroundColor: B.blueTint, borderRadius: 12, padding: '13px 20px' }}>
                <p style={{ margin: 0, fontSize: 16.5, fontWeight: 800, color: B.blue }}>Stakeholder lens</p>
                <p style={{ margin: '6px 0 0', fontSize: 14, lineHeight: 1.45, color: B.inkSoft }}>{clampText(lens, 260)}</p>
            </div>
        </Frame>
    );
};

// ---------------------------------------------------------------------------
// 06 Reputation strengths and proof system
// ---------------------------------------------------------------------------

const ProofSlide = ({ model, logo, index, total, eyebrow }) => (
    <Frame model={model} index={index} total={total}>
        <KitHeader logo={logo} eyebrow={eyebrow} title="Reputation Strengths and Proof System" subtitle="Pair each reputation claim with evidence that a stakeholder can inspect." />
        <div style={{ ...grid('1fr 1fr', 28), gridAutoRows: '1fr', rowGap: 20, height: 400 }}>
            {model.proof.map((card, i) => (
                <InsightCard key={i} tint={i % 2 === 0 ? 'green' : 'blue'} label={card.label} title={clampText(card.title, 56)} body={clampText(card.body, 180)} style={{ display: 'flex', flexDirection: 'column' }}>
                    {card.link && <div style={{ marginTop: 'auto', paddingTop: 10 }}><SourceLink link={card.link} /></div>}
                </InsightCard>
            ))}
        </div>
        <div style={{ marginTop: 'auto', height: 46, borderRadius: 10, backgroundColor: B.navy, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 22 }}>
            {['Claim', 'Evidence', 'Public value', 'Visible outcome', 'Trust'].map((step, i) => (
                <React.Fragment key={step}>
                    {i > 0 && <span style={{ fontSize: 15, fontWeight: 800, color: '#FFFFFF' }}>→</span>}
                    <span style={{ fontSize: 14.5, fontWeight: 800, letterSpacing: 0.4, color: '#FFFFFF' }}>{step.toUpperCase()}</span>
                </React.Fragment>
            ))}
        </div>
    </Frame>
);

// ---------------------------------------------------------------------------
// 07 Risk and opportunity radar
// ---------------------------------------------------------------------------

const RadarSlide = ({ model, logo, index, total, eyebrow }) => {
    const { risks, opportunities, line, link } = model.radar;
    const Column = ({ title, items, tint, color }) => (
        <div>
            <SectionLabel>{title}</SectionLabel>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
                {items.map((item, i) => (
                    <div key={i} style={{ backgroundColor: tint, borderRadius: 12, padding: '11px 20px', minHeight: 84, boxSizing: 'border-box' }}>
                        <p style={{ margin: 0, fontSize: 16.5, fontWeight: 800, color }}>{clampText(item.title, 54)}</p>
                        <p style={{ margin: '6px 0 0', fontSize: 14, lineHeight: 1.4, color: B.inkSoft }}>{clampText(item.body, 120)}</p>
                    </div>
                ))}
            </div>
        </div>
    );
    return (
        <Frame model={model} index={index} total={total}>
            <KitHeader logo={logo} eyebrow={eyebrow} title="Risk and Opportunity Radar" subtitle="Qualitative priorities tied to evidence and escalation triggers, not calibrated probabilities." />
            <div style={{ ...grid('1fr 1fr', 28), flexShrink: 0 }}>
                <Column title="Risks and escalation triggers" items={risks.slice(0, 4)} tint={B.creamTint} color={B.brown} />
                <Column title="Opportunities and proof points" items={opportunities.slice(0, 4)} tint={B.greenTint} color={B.green} />
            </div>
            <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 20 }}>
                <FootNote style={{ fontSize: 14.5 }}>{clampText(line, 120)}</FootNote>
                {link && <SourceLink link={link} label={link.label} />}
            </div>
        </Frame>
    );
};

// ---------------------------------------------------------------------------
// 08 Strategic recommendations
// ---------------------------------------------------------------------------

const RecommendationsSlide = ({ model, logo, index, total, eyebrow }) => {
    const recs = model.recommendations.slice(0, 5);
    return (
        <Frame model={model} index={index} total={total}>
            <KitHeader logo={logo} eyebrow={eyebrow} title="Strategic Recommendations" subtitle="Prioritised actions, suggested owners and the evidence of progress to look for." />
            <div style={{ ...grid('1fr 1fr', 28), gridAutoRows: '1fr', rowGap: 16, flexShrink: 0 }}>
                {recs.map((rec, i) => (
                    <InsightCard
                        key={i}
                        tint={i % 2 === 0 ? 'blue' : 'green'}
                        label={`${String(i + 1).padStart(2, '0')} / ${rec.owner}`}
                        title={clampText(rec.title, 58)}
                        body={clampText(rec.body, 150)}
                        style={{ minHeight: 140, padding: '18px 22px' }}
                    />
                ))}
                {model.watchpoints && (
                    <div style={{ backgroundColor: B.creamTint, borderRadius: 12, padding: '18px 22px', boxSizing: 'border-box' }}>
                        <p style={{ margin: 0, fontSize: 16.5, fontWeight: 800, color: B.brown }}>Next watchpoints</p>
                        <p style={{ margin: '8px 0 0', fontSize: 14.5, lineHeight: 1.5, color: B.inkSoft }}>{clampText(model.watchpoints, 200)}</p>
                    </div>
                )}
            </div>
        </Frame>
    );
};

// ---------------------------------------------------------------------------
// 09 Executive conclusion and method note
// ---------------------------------------------------------------------------

const ConclusionSlide = ({ model, logo, index, total, eyebrow }) => {
    const { conclusion, method } = model;
    const titleColor = { blue: B.blue, cream: B.brown, green: B.green, panel: B.blue };
    const background = { blue: B.blueTint, cream: B.creamTint, green: B.greenTint, panel: B.panel };
    return (
        <Frame model={model} index={index} total={total}>
            <KitHeader logo={logo} eyebrow={eyebrow} title="Executive Conclusion and Method Note" subtitle="Position, outlook and the measurement basis for the headline figures." />
            <SignalBar dark label="Executive conclusion" title={clampText(conclusion.title, 100)} body={clampText(conclusion.body, 260)} />
            <div style={{ ...grid('1fr 1fr', 28), gridAutoRows: '1fr', rowGap: 18, marginTop: 14, flex: 1, minHeight: 0 }}>
                {method.map((card) => (
                    <div key={card.title} style={{ backgroundColor: background[card.tint], borderRadius: 12, padding: '16px 20px', boxSizing: 'border-box' }}>
                        <p style={{ margin: 0, fontSize: 16.5, fontWeight: 800, color: titleColor[card.tint] }}>{card.title}</p>
                        <p style={{ margin: '8px 0 0', fontSize: 14, lineHeight: 1.45, color: B.inkSoft }}>{clampText(card.body, 280)}</p>
                    </div>
                ))}
            </div>
        </Frame>
    );
};

// ---------------------------------------------------------------------------
// Document
// ---------------------------------------------------------------------------

// Rendered off-screen at slide size; the exporter puts one [data-report-page] node
// on one PDF page. A slide with nothing to show is left out and the section numbers
// follow whatever remains.
const ReputationReportDocument = React.forwardRef(({ model, logo }, ref) => {
    if (!model?.hasReport) return null;

    const r = model.readout;
    const slides = [
        { key: 'cover', Component: CoverSlide },
        (r.position || r.moved || r.helped || r.watch) && { key: 'readout', Component: ReadoutSlide, section: 'Executive readout' },
        { key: 'architecture', Component: ArchitectureSlide, section: 'Channel architecture' },
        model.sentiment && model.sentiment.tone.total > 0 && { key: 'sentiment', Component: SentimentSlide, section: 'Sentiment and trust split' },
        { key: 'platforms', Component: PlatformSlide, section: 'Platform analysis' },
        model.narrative && (model.narrative.assets.length || model.narrative.pressures.length) && { key: 'narrative', Component: NarrativeSlide, section: 'Narrative map' },
        model.proof.length > 0 && { key: 'proof', Component: ProofSlide, section: 'Reputation strengths and proof system' },
        (model.radar.risks.length || model.radar.opportunities.length) && { key: 'radar', Component: RadarSlide, section: 'Risk and opportunity radar' },
        model.recommendations.length > 0 && { key: 'recommendations', Component: RecommendationsSlide, section: 'Strategic recommendations' },
        { key: 'conclusion', Component: ConclusionSlide, section: 'Executive conclusion and method note' },
    ].filter(Boolean);

    let number = 0;
    const numbered = slides.map((slide) => {
        if (!slide.section) return slide;
        number += 1;
        return { ...slide, eyebrow: `${String(number).padStart(2, '0')} / ${slide.section}` };
    });

    return (
        <div ref={ref} style={{ width: SLIDE_WIDTH, backgroundColor: '#FFFFFF' }}>
            {numbered.map(({ key, Component, eyebrow }, i) => (
                <Component key={key} model={model} logo={logo} index={i + 1} total={numbered.length} eyebrow={eyebrow} />
            ))}
        </div>
    );
});

ReputationReportDocument.displayName = 'ReputationReportDocument';

export default ReputationReportDocument;
