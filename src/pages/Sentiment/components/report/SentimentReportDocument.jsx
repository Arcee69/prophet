import React from 'react';
import { Ring } from './ReportPrimitives';
import {
    DailyChart,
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
    SLIDE_WIDTH,
    clampText,
    formatFull,
} from './reportTheme';
import { TONES, TONE_LABEL, formatViews } from './buildReportModel';

// The Sentiment Intelligence deck on the client's report template: eleven 16:9
// slides, numbers first, one finding per card. Figures and written findings come
// from buildSentimentModel; nothing here computes anything beyond layout.

const grid = (columns, gap = 16) => ({ display: 'grid', gridTemplateColumns: columns, gap });

const toneSegments = (tones) => [
    ...TONES.map((tone) => ({ key: tone, value: tones[tone] || 0, color: TONE_COLORS[tone] })),
    { key: 'unscored', value: tones.unscored || 0, color: TONE_COLORS.unscored },
];

// The cover and pulse donuts: counts when items are scored, shares otherwise.
const donutSegments = (tone) => (tone.hasCounts
    ? toneSegments(tone)
    : TONES.map((t) => ({ key: t, value: tone.pct[t], color: TONE_COLORS[t] })));

const TONE_TINT = { positive: 'green', neutral: 'slate', negative: 'red' };

// ---------------------------------------------------------------------------
// Cover
// ---------------------------------------------------------------------------

const CoverSlide = ({ model, logo, index, total }) => {
    const { brand, period, tone, cover, signals } = model;
    // Long names wrap to a second line at a smaller size rather than being cut.
    const title = clampText(brand, 64);
    const titleSize = title.length > 34 ? 40 : title.length > 18 ? 48 : 58;

    return (
        <KitSlide index={index} total={total} padded={false}>
            <div style={{ position: 'absolute', left: 56, top: 40 }}>
                <KitLogo logo={logo} height={40} />
            </div>

            <div style={{ position: 'absolute', left: 56, top: 136, height: 34, padding: '0 16px', borderRadius: 6, backgroundColor: B.creamTint, display: 'flex', alignItems: 'center' }}>
                <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: 0.4, color: B.brown }}>SENTIMENT INTELLIGENCE REPORT</span>
            </div>

            <div style={{ position: 'absolute', left: 56, top: 196, width: 900 }}>
                <h1 style={{ margin: 0, fontSize: titleSize, lineHeight: 1.08, fontWeight: 800, letterSpacing: -1, color: B.ink }}>{title}</h1>
                <p style={{ margin: '14px 0 0', fontSize: 19, color: B.inkSoft }}>Media and social coverage</p>
                <p style={{ margin: '18px 0 0', fontSize: 15, color: B.inkSoft }}>
                    {period.label}{period.timeZone ? `  ·  ${period.timeZone}` : ''}
                </p>
            </div>

            <div style={{ position: 'absolute', right: 56, top: 150 }}>
                <Ring size={172} thickness={17} gap={0} track={B.track} segments={donutSegments(tone)}>
                    <span style={{ fontSize: 34, fontWeight: 800, color: B.ink, lineHeight: 1 }}>{formatFull(tone.total)}</span>
                    <span style={{ marginTop: 8, fontSize: 11.5, fontWeight: 800, letterSpacing: 0.3, color: B.inkSoft }}>MATCHED ITEMS</span>
                </Ring>
            </div>

            <div style={{ position: 'absolute', left: 56, right: 56, top: 380, ...grid('repeat(4, 1fr)', 16) }}>
                {cover.kpis.map((kpi) => <KitTile key={kpi.label} {...kpi} style={{ minHeight: 142 }} />)}
            </div>

            <div style={{ position: 'absolute', left: 56, right: 56, top: 542 }}>
                <SignalBar dark label="Executive signal" title={signals.cover.title} body={signals.cover.body} style={{ minHeight: 116 }} />
            </div>
        </KitSlide>
    );
};

// ---------------------------------------------------------------------------
// Sentiment pulse
// ---------------------------------------------------------------------------

const PulseSlide = ({ model, logo, index, total, eyebrow }) => {
    const { tone, channels, brand, netLabel } = model;
    return (
        <KitSlide index={index} total={total}>
            <KitHeader
                logo={logo}
                eyebrow={eyebrow}
                title="How the conversation feels"
                subtitle={`Coverage tone across ${formatFull(tone.hasCounts ? tone.scored : tone.total)} ${tone.hasCounts ? 'classified' : 'monitored'} ${clampText(brand, 40)} items; it does not measure public opinion.`}
            />

            <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', gap: 36 }}>
                <div style={{ width: 246, display: 'flex', justifyContent: 'center' }}>
                    <Ring size={212} thickness={17} gap={0} track={B.track} segments={donutSegments(tone)}>
                        <span style={{ fontSize: 38, fontWeight: 800, color: B.ink, lineHeight: 1 }}>{netLabel}</span>
                        <span style={{ marginTop: 8, fontSize: 11.5, fontWeight: 800, letterSpacing: 0.3, color: B.inkSoft }}>NET TONE · PP</span>
                    </Ring>
                </div>

                <div style={{ width: 236, display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {TONES.map((t) => (
                        <KitTile
                            key={t}
                            valueFirst
                            tint={TONE_TINT[t]}
                            value={`${tone.pct[t].toFixed(1)}%`}
                            label={TONE_LABEL[t]}
                            note={tone.hasCounts ? `${formatFull(tone[t])} ${tone[t] === 1 ? 'item' : 'items'}` : 'From average score'}
                            style={{ padding: '16px 20px' }}
                        />
                    ))}
                </div>

                <div style={{ flex: 1, minWidth: 0, alignSelf: 'flex-start', paddingTop: 6 }}>
                    <SectionLabel>Sentiment by channel</SectionLabel>
                    {channels.map((c) => (
                        <div key={c.type} style={{ display: 'flex', alignItems: 'center', height: 82, borderBottom: `1px solid ${B.line}` }}>
                            <span style={{ width: 150, flexShrink: 0, fontSize: 16, fontWeight: 800, color: B.ink }}>{c.label}</span>
                            {c.count === 0 ? (
                                <span style={{ fontSize: 14.5, color: B.inkSoft }}>No matched items</span>
                            ) : c.tones.scored === 0 ? (
                                <span style={{ fontSize: 14.5, color: B.inkSoft }}>{formatFull(c.count)} {c.count === 1 ? 'item' : 'items'}, none scored</span>
                            ) : (
                                <>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <ToneBar segments={toneSegments(c.tones)} height={18} />
                                    </div>
                                    <span style={{ width: 110, flexShrink: 0, textAlign: 'right', fontSize: 15, fontWeight: 800, color: B.inkSoft, letterSpacing: 0.5 }}>
                                        {c.tones.positive} / {c.tones.neutral} / {c.tones.negative}
                                    </span>
                                </>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            <FootNote style={{ marginTop: 16 }}>
                Net tone = positive share minus negative share.{' '}
                {tone.hasCounts
                    ? tone.unscored > 0
                        ? `${formatFull(tone.unscored)} ${tone.unscored === 1 ? 'item was' : 'items were'} uncoded and sit outside the shares.`
                        : 'No item was uncoded.'
                    : 'No item-level labels were returned, so shares come from the average score.'}{' '}
                Channel counts read positive / neutral / negative.
            </FootNote>
        </KitSlide>
    );
};

// ---------------------------------------------------------------------------
// What the labels say and what they miss
// ---------------------------------------------------------------------------

const LabelsSlide = ({ model, logo, index, total, eyebrow }) => {
    const { labels } = model.signals;
    const cards = [
        { key: 'positive', label: 'Positive labels', tint: 'green', ...labels.positive },
        { key: 'neutral', label: 'Neutral labels', tint: 'blue', ...labels.neutral },
        { key: 'negative', label: 'Negative coverage sources', tint: 'red', ...labels.negative },
        { key: 'interpretation', label: 'Interpretation', tint: 'cream', ...labels.interpretation },
    ];
    return (
        <KitSlide index={index} total={total}>
            <KitHeader
                logo={logo}
                eyebrow={eyebrow}
                title="What the labels say and what they miss"
                subtitle="A story can carry a reputational risk even if its language is neutral."
            />
            <div style={{ ...grid('1fr 1fr', 26), gridAutoRows: '1fr', rowGap: 22, height: 418 }}>
                {cards.map((card) => (
                    <InsightCard key={card.key} label={card.label} tint={card.tint} title={clampText(card.title, 62)} body={clampText(card.body, 240)} />
                ))}
            </div>
        </KitSlide>
    );
};

// ---------------------------------------------------------------------------
// Conversation movement
// ---------------------------------------------------------------------------

const MovementSlide = ({ model, logo, index, total, eyebrow }) => {
    const { movement, brand, period } = model;
    const weekly = movement.granularity === 'week';
    const values = movement.points.map((p) => p.total);
    const tints = ['green', 'blue'];

    return (
        <KitSlide index={index} total={total}>
            <KitHeader
                logo={logo}
                eyebrow={eyebrow}
                title="When attention moved"
                subtitle={`${weekly ? 'Weekly' : 'Daily'} counts of matched ${clampText(brand, 40)} coverage across the ${period.days}-day monitoring window.`}
            />
            <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: 30 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <SectionLabel>{weekly ? 'Weekly mentions' : 'Daily mentions'}</SectionLabel>
                    <div style={{ marginTop: 18 }}>
                        <DailyChart
                            values={values}
                            labels={movement.points.map((p) => p.label)}
                            ticks={movement.ticks}
                            marked={movement.peaks.map((p) => p.index)}
                            width={800}
                            height={350}
                            color={B.green}
                        />
                    </div>
                </div>
                <div style={{ width: 362, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>
                    {movement.peaks.map((peak, i) => (
                        <InsightCard key={peak.index} tint={tints[i]} label={peak.when} title={clampText(peak.title, 84)} body={clampText(peak.body, 150)} style={{ minHeight: 170 }} />
                    ))}
                </div>
            </div>
            <FootNote style={{ marginTop: 12 }}>
                {weekly
                    ? `Coverage appeared in ${movement.activeDays} of ${movement.points.length} weeks.`
                    : `Coverage appeared on ${movement.activeDays} of ${movement.points.length} dates. A zero marks no matched item for that date.`}
                {movement.undated > 0 ? ` ${formatFull(movement.undated)} undated ${movement.undated === 1 ? 'item is' : 'items are'} counted elsewhere but not plotted.` : ''}
            </FootNote>
        </KitSlide>
    );
};

// ---------------------------------------------------------------------------
// Channel performance
// ---------------------------------------------------------------------------

const ChannelsSlide = ({ model, logo, index, total, eyebrow }) => {
    const { channels, tone, measured, signals } = model;
    const ordered = [...channels].sort((a, b) => (b.count - a.count));
    const max = Math.max(1, ...channels.map((c) => c.count));
    return (
        <KitSlide index={index} total={total}>
            <KitHeader
                logo={logo}
                eyebrow={eyebrow}
                title="Volume, visibility and engagement"
                subtitle={`Channel totals apply to the ${formatFull(tone.total)} matched records; proxy units and recorded views measure different things.`}
            />
            <div style={{ ...grid('1fr 1fr', 28), flexShrink: 0 }}>
                <div>
                    <SectionLabel>Coverage mix</SectionLabel>
                    {ordered.map((c) => (
                        <div key={c.type} style={{ display: 'flex', alignItems: 'center', height: 64, borderBottom: `1px solid ${B.line}` }}>
                            <span style={{ width: 12, height: 12, borderRadius: 12, backgroundColor: CHANNEL_COLORS[c.type], flexShrink: 0 }} />
                            <span style={{ width: 150, marginLeft: 12, flexShrink: 0, fontSize: 16, fontWeight: 800, color: B.ink }}>{c.label}</span>
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <TrackBar value={c.count} max={max} color={CHANNEL_COLORS[c.type]} height={11} />
                            </div>
                            <span style={{ width: 70, textAlign: 'right', fontSize: 16, fontWeight: 800, color: B.ink }}>{formatFull(c.count)}</span>
                        </div>
                    ))}
                </div>
                <div>
                    <SectionLabel>Measured signals</SectionLabel>
                    <div style={{ ...grid('1fr 1fr', 12), marginTop: 18 }}>
                        {measured.map((tile) => <KitTile key={tile.label} {...tile} style={{ minHeight: 132 }} />)}
                    </div>
                </div>
            </div>
            <SignalBar label="Channel signal" title={signals.channelSignal.title} body={signals.channelSignal.body} style={{ marginTop: 'auto' }} />
        </KitSlide>
    );
};

// ---------------------------------------------------------------------------
// Narrative intelligence
// ---------------------------------------------------------------------------

const CLOUD_COLORS = [B.green, B.blue, B.brown, B.slate];

const NarrativeSlide = ({ model, logo, index, total, eyebrow }) => {
    const { topics, brand } = model;
    const max = Math.max(1, ...topics.map((t) => t.count));
    const min = Math.min(max, ...topics.map((t) => t.count));
    // Size encodes mentions; a long phrase is scaled down to fit its column (about
    // 250px) rather than cut.
    const sizeOf = (topic) => {
        const bySize = 20 + (max === min ? 10 : ((topic.count - min) / (max - min)) * 16);
        return Math.round(Math.min(bySize, 250 / (0.58 * Math.max(4, topic.label.length))));
    };

    return (
        <KitSlide index={index} total={total}>
            <KitHeader
                logo={logo}
                eyebrow={eyebrow}
                title="What people are talking about"
                subtitle={`Repeated terms from matched ${clampText(brand, 40)} headlines and snippets; each counts at most once per item.`}
            />
            <div style={{ flex: 1, minHeight: 0, ...grid('1fr 1fr', 28) }}>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <SectionLabel>Leading coverage terms</SectionLabel>
                    {topics.map((t) => (
                        <div key={t.label} style={{ display: 'flex', alignItems: 'center', height: 44 }}>
                            <span style={{ width: 200, flexShrink: 0, fontSize: 15, fontWeight: 800, color: B.ink }}>{clampText(t.label, 22)}</span>
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <ToneBar segments={toneSegments(t.tones)} height={14} scale={t.count / max} />
                            </div>
                            <span style={{ width: 52, textAlign: 'right', fontSize: 15, fontWeight: 800, color: B.ink }}>{formatFull(t.count)}</span>
                        </div>
                    ))}
                    <div style={{ display: 'flex', gap: 60, marginTop: 'auto', paddingTop: 12 }}>
                        {TONES.map((tone) => (
                            <span key={tone} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: B.inkSoft }}>
                                <span style={{ width: 12, height: 12, borderRadius: 12, backgroundColor: TONE_COLORS[tone] }} />
                                {TONE_LABEL[tone]}
                            </span>
                        ))}
                    </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <div style={{ flex: 1, backgroundColor: B.panel, borderRadius: 12, padding: '22px 24px', boxSizing: 'border-box' }}>
                        <p style={{ margin: 0, fontSize: 12.5, fontWeight: 800, letterSpacing: 0.4, color: B.eyebrow }}>WORD CLOUD</p>
                        <div style={{ ...grid('1fr 1fr', 10), rowGap: 22, marginTop: 30, alignItems: 'center' }}>
                            {topics.map((t, i) => (
                                <span key={t.label} style={{ textAlign: 'center', fontSize: sizeOf(t), lineHeight: 1.15, whiteSpace: 'nowrap', fontWeight: 800, color: CLOUD_COLORS[Math.floor(i / 2) % CLOUD_COLORS.length] }}>
                                    {clampText(t.label, 30)}
                                </span>
                            ))}
                        </div>
                    </div>
                    <p style={{ margin: '14px 0 0 22px', fontSize: 13.5, lineHeight: 1.5, color: B.inkSoft }}>
                        Word size represents mentions of the term. Colours in the cloud are decorative; bar colours show item tone. Terms may overlap.
                    </p>
                </div>
            </div>
        </KitSlide>
    );
};

// ---------------------------------------------------------------------------
// Audience intelligence
// ---------------------------------------------------------------------------

const AudienceSlide = ({ model, logo, index, total, eyebrow }) => {
    const { audience } = model;
    const max = Math.max(1, ...audience.rows.map((r) => r.count));
    return (
        <KitSlide index={index} total={total}>
            <KitHeader
                logo={logo}
                eyebrow={eyebrow}
                title="What the location tags can tell us"
                subtitle="Location is export metadata. It does not establish audience geography or verify where a publisher or author was."
            />
            <div style={{ flex: 1, minHeight: 0, ...grid('1fr 1fr', 28) }}>
                <div>
                    <SectionLabel>{audience.basis === 'regions' ? 'Platform news locations' : 'Reported location tags'}</SectionLabel>
                    {audience.rows.length === 0 && <p style={{ margin: '18px 0 0', fontSize: 15, color: B.inkSoft }}>No location information was returned.</p>}
                    {audience.rows.map((row) => (
                        <div key={row.name} style={{ display: 'flex', alignItems: 'center', height: 54 }}>
                            <span style={{ width: 210, flexShrink: 0, fontSize: 15.5, fontWeight: 800, color: B.ink }}>{clampText(row.name, 24)}</span>
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <TrackBar value={row.count} max={max} color={row.kind === 'country' ? B.green : B.slate} height={11} />
                            </div>
                            <span style={{ width: 60, textAlign: 'right', fontSize: 15.5, fontWeight: 800, color: B.ink }}>{formatFull(row.count)}</span>
                        </div>
                    ))}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
                    <InsightCard label="Tag completeness" tint="green" title={clampText(audience.completeness.title, 60)} body={clampText(audience.completeness.body, 200)} style={{ minHeight: 180 }} />
                    <InsightCard label="Coverage gap" tint="cream" title={clampText(audience.gap.title, 60)} body={clampText(audience.gap.body, 200)} style={{ minHeight: 180 }} />
                </div>
            </div>
        </KitSlide>
    );
};

// ---------------------------------------------------------------------------
// Content performance
// ---------------------------------------------------------------------------

const ContentSlide = ({ model, logo, index, total, eyebrow }) => {
    const { contentItems, signals } = model;
    const news = contentItems.basis === 'news';
    // Column-major, as in the template: 01-03 down the left, 04-06 down the right.
    const half = Math.ceil(contentItems.length / 2);
    const columns = [contentItems.slice(0, half), contentItems.slice(half)];

    return (
        <KitSlide index={index} total={total}>
            <KitHeader
                logo={logo}
                eyebrow={eyebrow}
                title="Top-performing coverage"
                subtitle={news
                    ? 'Ranked by the news proxy for matched online news; no matched social item was captured.'
                    : 'Ranked by views recorded for matched social items. Online news is not ranked against social views.'}
            />
            <div style={{ ...grid('1fr 1fr', 28), flexShrink: 0 }}>
                {columns.map((column, c) => (
                    <div key={c} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        {column.map((item, i) => {
                            const rank = c * half + i + 1;
                            return (
                                <div key={`${item.url}-${rank}`} style={{ display: 'flex', alignItems: 'center', gap: 18, height: 92, padding: '0 20px', borderRadius: 12, backgroundColor: B.panel, boxSizing: 'border-box' }}>
                                    <span style={{ width: 34, flexShrink: 0, fontSize: 20, fontWeight: 800, color: B.blue }}>{String(rank).padStart(2, '0')}</span>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <p style={{ margin: 0, fontSize: 12.5, fontWeight: 800, color: B.inkSoft }}>
                                            {[news ? clampText(item.source, 28) : item.channel, item.date, item.tone ? TONE_LABEL[item.tone] : 'Not scored'].join(' · ')}
                                        </p>
                                        <PdfLink url={item.url}>
                                            <p style={{ margin: '6px 0 0', fontSize: 15, lineHeight: 1.3, fontWeight: 800, color: B.ink }}>{clampText(item.title, 72)}</p>
                                        </PdfLink>
                                    </div>
                                    <span style={{ flexShrink: 0, fontSize: 15, fontWeight: 800, color: B.blue, whiteSpace: 'nowrap' }}>
                                        {formatViews(item.views)} {news ? 'proxy' : item.views === 1 ? 'view' : 'views'}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                ))}
            </div>
            {signals.contentSignal && (
                <SignalBar label="Content signal" tint="green" title={clampText(signals.contentSignal.title, 96)} body={signals.contentSignal.body} style={{ marginTop: 'auto' }} />
            )}
        </KitSlide>
    );
};

// ---------------------------------------------------------------------------
// Coverage sources you can verify
// ---------------------------------------------------------------------------

const SourcesSlide = ({ model, logo, index, total, eyebrow }) => (
    <KitSlide index={index} total={total}>
        <KitHeader
            logo={logo}
            eyebrow={eyebrow}
            title="Coverage sources you can verify"
            subtitle="Selected for visibility and distinct story angles. Click a title to open the source."
        />
        <div style={{ ...grid('1fr 1fr 1fr', 24), rowGap: 20, flexShrink: 0 }}>
            {model.sources.map((item, i) => (
                <div key={`${item.url}-${i}`} style={{ height: 178, padding: '18px 20px', borderRadius: 12, backgroundColor: B.panel, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                        <span style={{ fontSize: 13, fontWeight: 800, color: B.blue, whiteSpace: 'nowrap' }}>{clampText(item.source, 30)}</span>
                        <span style={{ fontSize: 13, fontWeight: 800, color: B.inkSoft, whiteSpace: 'nowrap' }}>{item.date}</span>
                    </div>
                    <PdfLink url={item.url}>
                        <p style={{ margin: '10px 0 0', fontSize: 16.5, lineHeight: 1.3, fontWeight: 800, color: B.ink }}>{clampText(item.title, 64)}</p>
                    </PdfLink>
                    {item.note && <p style={{ margin: '8px 0 0', fontSize: 13.5, lineHeight: 1.45, color: B.inkSoft }}>{clampText(item.note, 84)}</p>}
                    <p style={{ margin: 'auto 0 0', fontSize: 13, fontWeight: 800, color: item.tone ? TONE_COLORS[item.tone] : B.slate }}>
                        Platform: {item.tone ? TONE_LABEL[item.tone] : 'Not scored'}
                        {item.type !== 'News' && <span style={{ color: B.inkSoft }}>{`   /   ${formatViews(item.views)} views · ${formatFull(item.actions)} actions`}</span>}
                    </p>
                </div>
            ))}
        </div>
        <FootNote style={{ marginTop: 'auto' }}>
            The platform label describes each item’s language, not its reputational risk. Neutral-coded items can still cover an adverse development.
        </FootNote>
    </KitSlide>
);

// ---------------------------------------------------------------------------
// Executive action
// ---------------------------------------------------------------------------

const ActionsSlide = ({ model, logo, index, total, eyebrow }) => {
    const { signals, brand } = model;
    return (
        <KitSlide index={index} total={total}>
            <KitHeader
                logo={logo}
                eyebrow={eyebrow}
                title={`What ${clampText(brand, 30)} should do next`}
                subtitle="Four communications actions grounded in this period’s monitored coverage."
            />
            <div style={{ ...grid('1fr 1fr', 26), gridAutoRows: '1fr', rowGap: 20, flexShrink: 0 }}>
                {signals.actions.map((action, i) => (
                    <InsightCard
                        key={action.owner}
                        tint={action.tint}
                        label={`${String(i + 1).padStart(2, '0')} / ${action.owner}`}
                        title={clampText(action.title, 56)}
                        body={clampText(action.body, 190)}
                        style={{ minHeight: 140, padding: '20px 24px' }}
                    />
                ))}
            </div>
            <SignalBar dark label="Executive conclusion" title={signals.conclusion.title} body={signals.conclusion.body} style={{ marginTop: 'auto' }} />
        </KitSlide>
    );
};

// ---------------------------------------------------------------------------
// Methodology
// ---------------------------------------------------------------------------

const MethodSlide = ({ model, logo, index, total, eyebrow }) => {
    const { method, brand, period } = model;
    return (
        <KitSlide index={index} total={total}>
            <KitHeader
                logo={logo}
                eyebrow={eyebrow}
                title="How this report is built"
                subtitle={`ArabyProphet monitoring for ${clampText(brand, 40)}  |  ${period.label}${period.timeZone ? `  |  ${period.timeZone}` : ''}`}
            />
            <div style={{ flex: 1, minHeight: 0, ...grid('1fr 1fr', 28) }}>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <div style={{ ...grid('1fr 1fr', 12), rowGap: 20 }}>
                        {method.tiles.map((tile) => <KitTile key={tile.label} {...tile} style={{ minHeight: 132 }} />)}
                    </div>
                    <p style={{ margin: '40px 0 0', fontSize: 14.5, lineHeight: 1.5, color: B.inkSoft }}>
                        {period.timeZone ? `Dates use ${period.timeZone}. ` : ''}
                        {method.undated > 0 ? `${formatFull(method.undated)} undated ${method.undated === 1 ? 'item is' : 'items are'} counted but not plotted. ` : ''}
                        Platform tone is shown as reported. Linked examples are drawn from these items.
                    </p>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                    <InsightCard
                        tint="panel"
                        label="Inclusion & deduplication"
                        title="Brand relevance comes first"
                        body={`Count items whose title, text or link names ${clampText(brand, 40)}. Unrelated uses of the name are excluded. Canonical URLs and post IDs remove repeat records.`}
                        style={{ flex: 1 }}
                    />
                    <InsightCard
                        tint="cream"
                        label="Definitions & gaps"
                        title="Read channel measurements separately"
                        body={`Views are reported platform counts. The news proxy is not unique reach; actions are recorded likes and comments. Coverage is not exhaustive.${method.lastItem ? ` Last matched item: ${method.lastItem}${method.windowEnd && method.windowEnd !== method.lastItem ? `; the window ran through ${method.windowEnd}` : ''}.` : ''}`}
                        style={{ flex: 1.15 }}
                    />
                </div>
            </div>
        </KitSlide>
    );
};

// ---------------------------------------------------------------------------
// Document
// ---------------------------------------------------------------------------

// Rendered off-screen at slide size; the exporter walks the [data-report-page]
// nodes and puts one node on one PDF page. A slide whose data is missing is left
// out, and the section numbers ("01", "01A") follow whatever remains.
const SentimentReportDocument = React.forwardRef(({ model, logo }, ref) => {
    if (!model) return null;

    const slides = [
        { key: 'cover', Component: CoverSlide },
        { key: 'pulse', Component: PulseSlide, section: 'Sentiment pulse' },
        model.tone.hasCounts && model.tone.total > 0 && { key: 'labels', Component: LabelsSlide, section: 'Sentiment pulse', sub: true },
        model.movement.points.length > 0 && { key: 'movement', Component: MovementSlide, section: 'Conversation movement' },
        { key: 'channels', Component: ChannelsSlide, section: 'Channel performance' },
        model.topics.length > 0 && { key: 'narrative', Component: NarrativeSlide, section: 'Narrative intelligence' },
        { key: 'audience', Component: AudienceSlide, section: 'Audience intelligence' },
        model.contentItems.length > 0 && { key: 'content', Component: ContentSlide, section: 'Content performance' },
        model.sources.length > 0 && { key: 'sources', Component: SourcesSlide, section: 'Content performance', sub: true },
        { key: 'actions', Component: ActionsSlide, section: 'Executive action' },
        { key: 'method', Component: MethodSlide, section: 'Methodology' },
    ].filter(Boolean);

    let number = 0;
    const numbered = slides.map((slide) => {
        if (!slide.section) return slide;
        if (!slide.sub) number += 1;
        return { ...slide, eyebrow: `${String(number).padStart(2, '0')}${slide.sub ? 'A' : ''} / ${slide.section}` };
    });

    return (
        <div ref={ref} style={{ width: SLIDE_WIDTH, backgroundColor: '#FFFFFF' }}>
            {numbered.map(({ key, Component, eyebrow }, i) => (
                <Component key={key} model={model} logo={logo} index={i + 1} total={numbered.length} eyebrow={eyebrow} />
            ))}
        </div>
    );
});

SentimentReportDocument.displayName = 'SentimentReportDocument';

export default SentimentReportDocument;
