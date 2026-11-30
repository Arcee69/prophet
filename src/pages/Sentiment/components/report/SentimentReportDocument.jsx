import React from 'react';
import {
    BarRow,
    Card,
    CardLabel,
    DivergingBar,
    KpiTile,
    Legend,
    LineChart,
    Logo,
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
    DECK_COLORS as C,
    DECK_TONE_COLORS as TONE_COLORS,
    FONT_DECK,
    SLIDE_WIDTH,
    clampText,
    formatFull,
} from './reportTheme';
import { TONES, TONE_LABEL, formatViews, pct1, share, signed1 } from './buildReportModel';

// The Sentiment Intelligence deck: 16:9 slides, one data view per card, one sentence
// of interpretation per slide. Figures come from buildReportModel; nothing here
// computes anything beyond layout.

const grid = (columns, gap = 16) => ({ display: 'grid', gridTemplateColumns: columns, gap });
const count = (n) => (n === null || n === undefined ? '—' : formatFull(n));
const plural = (n, word, many = `${word}s`) => `${formatFull(n)} ${n === 1 ? word : many}`;

// Positive / neutral / negative, then unscored items in gray if there are any.
const toneSegments = (tones) => [
    ...TONES.map((tone) => ({ key: tone, value: tones[tone] || 0, color: TONE_COLORS[tone] })),
    { key: 'unscored', value: tones.unscored || 0, color: C.faint },
];

// A row of small figures inside a card.
const MiniStats = ({ items }) => (
    <div style={{ ...grid(`repeat(${items.length}, 1fr)`, 12) }}>
        {items.map((item) => (
            <div key={item.label} style={{ backgroundColor: '#FFFFFF', border: `1px solid ${C.line}`, borderRadius: 10, padding: '12px 14px' }}>
                <p style={{ margin: 0, fontSize: 22, fontWeight: 800, color: C.ink }}>{item.value}</p>
                <p style={{ margin: '4px 0 0', fontSize: 11.5, color: C.muted }}>{item.label}</p>
            </div>
        ))}
    </div>
);

const Divider = () => <div style={{ height: 1, backgroundColor: C.line, margin: '14px 0' }} />;

// ---------------------------------------------------------------------------
// 01 - Cover
// ---------------------------------------------------------------------------

const CoverSlide = ({ model, logo, index, total }) => {
    const { tone, groups, period, copy, brand } = model;
    const dominant = tone.dominant;
    const brandSize = brand.length > 30 ? 40 : brand.length > 20 ? 48 : 58;

    return (
        <Slide footer={model.footer} index={index} total={total} padded={false}>
            <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 18, backgroundColor: C.green }} />
            <div style={{ position: 'absolute', right: -170, top: -250, width: 600, height: 600, borderRadius: 600, backgroundColor: C.greenSoft }} />

            <div style={{ position: 'absolute', left: 64, top: 30 }}>
                <Logo logo={logo} height={48} />
            </div>

            <div style={{ position: 'absolute', left: 64, top: 130, width: 700 }}>
                <h1 style={{ margin: 0, fontSize: brandSize, lineHeight: 1.05, fontWeight: 800, color: C.ink, letterSpacing: -1 }}>
                    {clampText(brand, 44)}
                </h1>
                <p style={{ margin: '10px 0 0', fontSize: 40, lineHeight: 1.1, fontWeight: 800, color: C.ink, letterSpacing: -0.6 }}>
                    Sentiment Intelligence
                </p>
                <p style={{ margin: '14px 0 0', fontSize: 15, fontWeight: 700, color: C.muted }}>
                    {period.label}  ·  {plural(period.days, 'day')}
                    {model.isComparison ? `  ·  vs ${model.brands.slice(1).map((b) => clampText(b, 18)).join(', ')}` : ''}
                </p>
            </div>

            <div style={{ position: 'absolute', left: 64, top: 346, width: 700 }}>
                <Card style={{ padding: '18px 22px', minHeight: 112 }}>
                    <CardLabel color={C.green} style={{ marginBottom: 10, fontSize: 13 }}>Executive verdict</CardLabel>
                    <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.55, color: C.inkSoft }}>{copy.verdict}</p>
                </Card>
            </div>

            <div style={{ position: 'absolute', left: 64, top: 488, width: 700, ...grid('1fr 1fr 1fr', 16) }}>
                <KpiTile
                    value={formatFull(tone.total)}
                    label="Screened mentions"
                    note={`${groups.news.items} online news / ${groups.social.items} social`}
                    color={C.green}
                />
                <KpiTile
                    value={`${tone.pct.positive.toFixed(1)}%`}
                    label="Positive tone"
                    note={tone.hasCounts ? `${tone.positive} of ${tone.base} scored items` : 'From average score'}
                    color={C.blue}
                />
                <KpiTile
                    value={signed1(tone.net)}
                    label="Net tone (pp)"
                    note="Positive minus negative share"
                    color={C.orange}
                    valueColor={C.brown}
                />
            </div>

            <div style={{ position: 'absolute', left: 820, top: 150, width: 380, height: 380, borderRadius: 380, backgroundColor: '#EAF5F0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Ring
                    size={330}
                    thickness={16}
                    track={C.greenTrack}
                    max={100}
                    segments={[{ value: tone.pct[dominant], color: TONE_COLORS[dominant] }]}
                >
                    <div style={{ width: 280, height: 280, borderRadius: 280, backgroundColor: C.surface, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                        <span style={{ fontSize: 58, fontWeight: 800, color: C.ink, letterSpacing: -1.5 }}>{tone.pct[dominant].toFixed(1)}%</span>
                        <span style={{ marginTop: 8, fontSize: 14, fontWeight: 800, letterSpacing: 0.4, textTransform: 'uppercase', color: C.green }}>
                            {TONE_LABEL[dominant]} coverage
                        </span>
                        <span style={{ marginTop: 10, fontSize: 13, color: C.muted }}>
                            {tone.hasCounts ? `${tone[dominant]} of ${tone.base} scored items` : 'Derived from average score'}
                        </span>
                    </div>
                </Ring>
            </div>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// 02 - Executive brief
// ---------------------------------------------------------------------------

const ExecutiveBriefSlide = ({ model, logo, index, total }) => {
    const { tone, groups, copy, trend, themes, geography } = model;
    const watch = [
        { label: 'Leading theme', value: themes.rows[0] ? `${clampText(themes.rows[0].label, 22)} · ${themes.rows[0].items}` : '—', color: C.green },
        { label: 'Negative items', value: count(tone.negative), color: C.red },
        { label: `Busiest ${trend.granularity || 'period'}`, value: trend.peak ? `${trend.peak.label} · ${trend.peak.total}` : '—', color: C.blue },
        { label: 'Scored / country-tagged', value: `${pct1(tone.scored, tone.total)} / ${pct1(geography.tagged, geography.total)}`, color: C.purple },
    ];

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Executive brief"
                title={copy.titles.brief}
                subtitle={`Platform-coded coverage across ${plural(tone.total, 'item')}, ${model.period.label}. Labels describe coverage, not stakeholder opinion.`}
            />

            <Card background={C.greenSoft} border="#CBE5DA" style={{ padding: '16px 22px', flexShrink: 0 }}>
                <CardLabel color={C.green} style={{ marginBottom: 6 }}>Executive verdict</CardLabel>
                <p style={{ margin: 0, fontSize: 24, fontWeight: 800, color: C.ink }}>{copy.briefVerdict.headline}</p>
                <p style={{ margin: '6px 0 0', fontSize: 14.5, lineHeight: 1.5, color: C.inkSoft }}>{copy.briefVerdict.body}</p>
            </Card>

            <div style={{ marginTop: 14, ...grid('repeat(4, 1fr)', 16), flexShrink: 0 }}>
                <KpiTile value={formatFull(tone.total)} label="Total mentions" note={`${groups.news.items} online news / ${groups.social.items} social`} color={C.green} />
                <KpiTile value={count(tone.positive)} label="Positive" note={`${tone.pct.positive.toFixed(1)}% ${tone.hasCounts ? 'of scored items' : 'from average score'}`} color={C.blue} />
                <KpiTile value={count(tone.neutral)} label="Neutral" note={`${tone.pct.neutral.toFixed(1)}% ${tone.hasCounts ? 'of scored items' : 'from average score'}`} color={C.purple} />
                <KpiTile
                    value={count(tone.negative)}
                    label="Negative"
                    note={tone.negative === 0 ? 'No negative items recorded' : `${tone.pct.negative.toFixed(1)}% ${tone.hasCounts ? 'of scored items' : 'from average score'}`}
                    color={C.red}
                />
            </div>

            <div style={{ marginTop: 14, flex: 1, minHeight: 0, ...grid('1.25fr 1fr', 16) }}>
                <Card>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                        <CardLabel color={C.green}>Tone by source group</CardLabel>
                        <Legend items={TONES.map((t) => ({ label: TONE_LABEL[t], color: TONE_COLORS[t] }))} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        {[groups.news, groups.social].map((group) => (
                            <div key={group.key}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 7 }}>
                                    <span style={{ fontSize: 14, fontWeight: 700 }}>{group.label}  <span style={{ color: C.muted, fontWeight: 400 }}>/ {plural(group.items, 'item')}</span></span>
                                    <span style={{ fontSize: 13, fontWeight: 800 }}>{group.tones.positive} / {group.tones.neutral} / {group.tones.negative}</span>
                                </div>
                                <StackedBar segments={toneSegments(group.tones)} />
                            </div>
                        ))}
                    </div>
                </Card>
                <Card>
                    <CardLabel color={C.blue}>Watch list</CardLabel>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                        {watch.map((row, i) => (
                            <div key={row.label} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0', borderTop: i === 0 ? 'none' : `1px solid ${C.line}` }}>
                                <Swatch color={row.color} size={8} />
                                <span style={{ flex: 1, fontSize: 13, color: C.inkSoft }}>{row.label}</span>
                                <span style={{ fontSize: 14, fontWeight: 800, color: C.ink }}>{row.value}</span>
                            </div>
                        ))}
                    </div>
                </Card>
            </div>

            <SourceNote>{model.sourceLine}</SourceNote>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// 03 - Coverage tone
// ---------------------------------------------------------------------------

const CoverageToneSlide = ({ model, logo, index, total }) => {
    const { tone, groups, copy } = model;
    const rows = [
        ...TONES.map((t) => ({ key: t, label: TONE_LABEL[t], color: TONE_COLORS[t], value: tone[t], pct: tone.pct[t] })),
        ...(tone.unscored > 0 && tone.hasCounts ? [{ key: 'unscored', label: 'Not scored', color: C.faint, value: tone.unscored, pct: null }] : []),
    ];
    const groupMax = Math.max(1, tone.total);

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Coverage tone"
                title={copy.titles.tone}
                subtitle={`${plural(tone.total, 'matched item')} form the base for the tone and channel charts.`}
            />

            <div style={{ flex: 1, minHeight: 0, ...grid('1fr 1fr', 20) }}>
                <Card style={{ display: 'flex', flexDirection: 'column' }}>
                    <CardLabel>Sentiment mix</CardLabel>
                    <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 34 }}>
                        <Ring
                            size={220}
                            thickness={24}
                            segments={tone.hasCounts ? toneSegments(tone) : TONES.map((t) => ({ value: tone.pct[t], color: TONE_COLORS[t] }))}
                        >
                            <span style={{ fontSize: 44, fontWeight: 800, color: C.ink, lineHeight: 1 }}>{tone.hasCounts ? tone.total : '—'}</span>
                            <span style={{ marginTop: 6, fontSize: 11.5, fontWeight: 800, letterSpacing: 0.4, color: C.muted }}>CODED ITEMS</span>
                        </Ring>
                        <div style={{ flex: 1 }}>
                            {rows.map((row, i) => (
                                <div key={row.key} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '13px 0', borderTop: i === 0 ? 'none' : `1px solid ${C.line}` }}>
                                    <Swatch color={row.color} size={11} />
                                    <span style={{ flex: 1, fontSize: 14.5, fontWeight: 700, color: C.ink }}>{row.label}</span>
                                    <span style={{ fontSize: 14, fontWeight: 800, color: C.ink }}>
                                        {count(row.value)}{row.pct === null ? '' : `  /  ${row.pct.toFixed(1)}%`}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </Card>

                <Card style={{ display: 'flex', flexDirection: 'column' }}>
                    <CardLabel>News vs social mentions</CardLabel>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
                        {[groups.news, groups.social].map((group) => (
                            <BarRow
                                key={group.key}
                                label={group.label}
                                value={group.items}
                                max={groupMax}
                                color={group.color}
                                valueText={`${group.items}  /  ${pct1(group.items, tone.total)}`}
                                labelSize={15}
                            />
                        ))}
                    </div>
                    <Divider />
                    <CardLabel color={C.green} style={{ marginBottom: 6 }}>Net sentiment</CardLabel>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
                        <span style={{ fontSize: 40, fontWeight: 800, color: C.ink, whiteSpace: 'nowrap' }}>{signed1(tone.net)} pp</span>
                        <span style={{ fontSize: 13, lineHeight: 1.5, color: C.muted }}>
                            Positive share {tone.pct.positive.toFixed(1)}% minus negative share {tone.pct.negative.toFixed(1)}%. Tone of monitored coverage.
                        </span>
                    </div>
                    <Divider />
                    <CardLabel color={C.green} style={{ marginBottom: 10 }}>Net tone by source group</CardLabel>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {[groups.news, groups.social].map((group) => {
                            const net = share(group.tones.positive, group.tones.scored) - share(group.tones.negative, group.tones.scored);
                            return (
                                <div key={group.key} style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                                    <span style={{ width: 120, fontSize: 14, fontWeight: 700 }}>{group.label}</span>
                                    <DivergingBar value={net} width={260} height={12} />
                                    <span style={{ flex: 1, textAlign: 'right', fontSize: 14, fontWeight: 800 }}>
                                        {group.tones.scored ? `${signed1(net)} pp` : '—'}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </Card>
            </div>

            <div style={{ marginTop: 16 }}><Takeaway>{copy.takeaways.tone}</Takeaway></div>
            <SourceNote>{model.sourceLine}</SourceNote>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// 04 - Coverage & channels
// ---------------------------------------------------------------------------

const ChannelsSlide = ({ model, logo, index, total }) => {
    const { channels, copy } = model;
    const active = channels.filter((c) => c.items > 0);
    const missing = channels.filter((c) => c.items === 0).map((c) => c.label);
    const columns = [
        { label: 'Channel', flex: 1 },
        { label: 'Items', width: 64, align: 'right' },
        { label: 'Views', width: 86, align: 'right' },
        { label: 'Likes', width: 70, align: 'right' },
        { label: 'Comments', width: 90, align: 'right' },
        { label: 'Per 1K views', width: 104, align: 'right' },
    ];

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Coverage & channels"
                title={copy.titles.channels}
                subtitle="Tone, visibility and recorded engagement, shown separately by channel."
            />

            <div style={{ flex: 1, minHeight: 0, ...grid('1fr 1.15fr', 20) }}>
                <Card>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                        <CardLabel>Positive / neutral / negative</CardLabel>
                        <Legend items={TONES.map((t) => ({ label: TONE_LABEL[t], color: TONE_COLORS[t] }))} style={{ gap: '4px 14px' }} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                        {channels.map((channel) => (
                            <div key={channel.type}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                                    <span style={{ fontSize: 15, fontWeight: 700 }}>{channel.label}  /  {plural(channel.items, 'item')}</span>
                                    <span style={{ fontSize: 13, fontWeight: 800, color: channel.items ? C.ink : C.muted }}>
                                        {channel.items
                                            ? `${channel.tones.positive} / ${channel.tones.neutral} / ${channel.tones.negative}${channel.tones.unscored ? `  · ${channel.tones.unscored} unscored` : ''}`
                                            : 'No matched items'}
                                    </span>
                                </div>
                                {channel.items > 0 && <StackedBar segments={toneSegments(channel.tones)} />}
                            </div>
                        ))}
                    </div>
                </Card>

                <Card>
                    <CardLabel>Recorded visibility and actions</CardLabel>
                    <TableHead columns={columns} />
                    {active.map((channel) => {
                        const actions = channel.likes + channel.comments;
                        const noActions = channel.type === 'News' && actions === 0;
                        return (
                            <div key={channel.type} style={{ display: 'flex', alignItems: 'center', padding: '13px 0', borderBottom: `1px solid ${C.line}` }}>
                                <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 9 }}>
                                    <Swatch color={channel.color} size={10} />
                                    <span style={{ fontSize: 14, fontWeight: 700 }}>{channel.label}</span>
                                </div>
                                <span style={{ width: 64, textAlign: 'right', fontSize: 14 }}>{formatFull(channel.items)}</span>
                                <span style={{ width: 86, textAlign: 'right', fontSize: 14, fontWeight: 800 }}>{formatViews(channel.views)}</span>
                                <span style={{ width: 70, textAlign: 'right', fontSize: 14, color: noActions ? C.faint : C.ink }}>{noActions ? '—' : formatFull(channel.likes)}</span>
                                <span style={{ width: 90, textAlign: 'right', fontSize: 14, color: noActions ? C.faint : C.ink }}>{noActions ? '—' : formatFull(channel.comments)}</span>
                                <span style={{ width: 104, textAlign: 'right', fontSize: 14, fontWeight: 800, color: noActions ? C.faint : C.ink }}>
                                    {noActions || channel.views === 0 ? '—' : ((actions / channel.views) * 1000).toFixed(1)}
                                </span>
                            </div>
                        );
                    })}
                    {active.length === 0 && <p style={{ margin: '14px 0 0', fontSize: 13, color: C.muted }}>No matched items on any channel.</p>}
                    <p style={{ margin: '12px 0 0', fontSize: 11.5, lineHeight: 1.5, color: C.muted }}>
                        Per 1K views = (likes + comments) ÷ views × 1,000. News sites expose no likes or comments.
                    </p>
                    <div style={{ marginTop: 16 }}>
                        <MiniStats
                            items={[
                                { label: 'Recorded views, all channels', value: formatViews(model.method.views) },
                                { label: 'Likes + comments', value: formatFull(model.method.actions) },
                                { label: 'Items with any action', value: `${model.method.withActions} of ${model.method.retrieved}` },
                            ]}
                        />
                    </div>
                </Card>
            </div>

            <div style={{ marginTop: 16 }}><Takeaway>{copy.takeaways.channels}</Takeaway></div>
            <SourceNote>
                Likes + comments only; unique audience reach is unavailable.{missing.length ? ` No matched items on ${missing.join(', ')}.` : ''}
            </SourceNote>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// 05 - Competitive set (comparison boards only)
// ---------------------------------------------------------------------------

const CompetitionSlide = ({ model, logo, index, total }) => {
    const { competitors, copy } = model;
    const columns = [
        { label: 'Brand', width: 230 },
        { label: 'Share of voice', flex: 1 },
        { label: 'Items', width: 80, align: 'right' },
        { label: 'Positive', width: 96, align: 'right' },
        { label: 'Negative', width: 96, align: 'right' },
        { label: 'Net tone (pp)', width: 230, align: 'right' },
    ];

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Competitive set"
                title={copy.titles.competition}
                subtitle={`Every brand on the board, counted the same way over ${model.period.label}.`}
            />

            <Card style={{ flexShrink: 0 }}>
                <TableHead columns={columns} />
                {competitors.map((row, i) => (
                    <div key={row.name} style={{ display: 'flex', alignItems: 'center', padding: '13px 0', borderBottom: i === competitors.length - 1 ? 'none' : `1px solid ${C.line}` }}>
                        <div style={{ width: 230, display: 'flex', alignItems: 'center', gap: 10 }}>
                            <Swatch color={row.color} size={11} />
                            <span style={{ fontSize: 15, fontWeight: 700 }}>{clampText(row.name, 22)}</span>
                        </div>
                        <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 12, paddingRight: 24 }}>
                            <div style={{ flex: 1, height: 12, borderRadius: 12, backgroundColor: C.track, overflow: 'hidden' }}>
                                <div style={{ width: `${row.sov}%`, height: '100%', borderRadius: 12, backgroundColor: row.color }} />
                            </div>
                            <span style={{ width: 52, textAlign: 'right', fontSize: 14, fontWeight: 800 }}>{row.sov.toFixed(1)}%</span>
                        </div>
                        <span style={{ width: 80, textAlign: 'right', fontSize: 14 }}>{formatFull(row.items)}</span>
                        <span style={{ width: 96, textAlign: 'right', fontSize: 14, fontWeight: 700 }}>{row.positivePct.toFixed(1)}%</span>
                        <span style={{ width: 96, textAlign: 'right', fontSize: 14, fontWeight: 700 }}>{row.negativePct.toFixed(1)}%</span>
                        <div style={{ width: 230, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 14 }}>
                            <DivergingBar value={row.net} width={130} />
                            <span style={{ width: 56, textAlign: 'right', fontSize: 15, fontWeight: 800 }}>{signed1(row.net)}</span>
                        </div>
                    </div>
                ))}
            </Card>

            <div style={{ marginTop: 14, flex: 1, minHeight: 0, ...grid('1fr 1fr', 20) }}>
                <Card>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                        <CardLabel>Tone mix by brand</CardLabel>
                        <Legend items={TONES.map((t) => ({ label: TONE_LABEL[t], color: TONE_COLORS[t] }))} style={{ gap: '4px 14px' }} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        {competitors.map((row) => (
                            <div key={row.name}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 13.5 }}>
                                    <span style={{ fontWeight: 700 }}>{clampText(row.name, 26)}</span>
                                    <span style={{ fontWeight: 800 }}>{row.tones.positive} / {row.tones.neutral} / {row.tones.negative}</span>
                                </div>
                                <StackedBar segments={toneSegments(row.tones)} height={12} />
                            </div>
                        ))}
                    </div>
                </Card>
                <Card>
                    <CardLabel>Recorded views and actions by brand</CardLabel>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        {competitors.map((row) => (
                            <BarRow
                                key={row.name}
                                label={clampText(row.name, 26)}
                                value={row.views}
                                max={Math.max(1, ...competitors.map((c) => c.views))}
                                color={row.color}
                                valueText={`${formatViews(row.views)} views  ·  ${plural(row.engagement, 'action')}`}
                                labelSize={13.5}
                            />
                        ))}
                    </div>
                </Card>
            </div>

            <div style={{ marginTop: 14 }}><Takeaway>{copy.takeaways.competition}</Takeaway></div>
            <SourceNote>{model.sourceLine}</SourceNote>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// 06 - Geography
// ---------------------------------------------------------------------------

const GeographySlide = ({ model, logo, index, total }) => {
    const { geography, publishers, copy } = model;
    const rows = [...geography.rows, { name: 'Unknown', items: geography.unknown, unknown: true }];
    const max = Math.max(1, geography.total);
    const geoPalette = [C.blue, C.purple, C.green, C.magenta, C.orange];
    const taggedPct = share(geography.tagged, geography.total);

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Geography & sources"
                title={copy.titles.geography}
                subtitle="Locations come from the data’s location fields. They do not establish publishing origin or audience location."
            />

            <div style={{ flex: 1, minHeight: 0, ...grid('1.3fr 1.1fr 0.8fr', 18) }}>
                <Card>
                    <CardLabel>Country tags  /  {plural(geography.total, 'match', 'matches')}</CardLabel>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        {rows.map((row, i) => (
                            <BarRow
                                key={row.name}
                                label={row.name}
                                value={row.items}
                                max={max}
                                color={row.unknown ? C.brown : geoPalette[i % geoPalette.length]}
                                valueText={`${plural(row.items, 'item')}  /  ${pct1(row.items, geography.total)}`}
                            />
                        ))}
                    </div>
                </Card>

                <Card>
                    <CardLabel>Top news publishers  /  {plural(publishers.base, 'article')}</CardLabel>
                    {publishers.top.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                            {publishers.top.map((row) => (
                                <BarRow
                                    key={row.name}
                                    label={clampText(row.name, 28)}
                                    value={row.items}
                                    max={Math.max(1, publishers.base)}
                                    color={C.blue}
                                    valueText={`${row.items}  /  ${pct1(row.items, publishers.base)}`}
                                    labelSize={13.5}
                                />
                            ))}
                        </div>
                    ) : (
                        <p style={{ margin: 0, fontSize: 13, color: C.muted }}>No online news items in this period.</p>
                    )}
                    <p style={{ margin: '14px 0 0', fontSize: 12, color: C.muted }}>{plural(publishers.unique, 'unique publisher')}.</p>
                </Card>

                <Card style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <CardLabel style={{ alignSelf: 'flex-start' }}>Usable location data</CardLabel>
                    <div style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
                        <Ring size={190} thickness={18} max={100} segments={[{ value: taggedPct, color: C.green }]}>
                            <span style={{ fontSize: 36, fontWeight: 800, color: C.ink }}>{taggedPct.toFixed(1)}%</span>
                            <span style={{ marginTop: 4, fontSize: 11.5, fontWeight: 800, color: C.green }}>{geography.tagged} OF {geography.total} MATCHES</span>
                        </Ring>
                    </div>
                    <p style={{ margin: '10px 0 0', fontSize: 12, lineHeight: 1.45, color: C.muted, textAlign: 'center' }}>
                        Unknown includes blank and regional tags.
                    </p>
                </Card>
            </div>

            <div style={{ marginTop: 16 }}><Takeaway>{copy.takeaways.geography}</Takeaway></div>
            <SourceNote>
                {geography.basis === 'news-regions'
                    ? 'No item carried a location, so country counts use the platform’s news location roll-up.'
                    : model.sourceLine}
            </SourceNote>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// 07 - Coverage trend
// ---------------------------------------------------------------------------

const TrendSlide = ({ model, logo, index, total }) => {
    const { trend, channels, tone, copy } = model;
    const buckets = trend.buckets;
    const series = [
        { name: 'Total', color: C.ink, data: buckets.map((b) => b.total) },
        { name: 'Positive', color: TONE_COLORS.positive, data: buckets.map((b) => b.positive) },
        { name: 'Neutral', color: TONE_COLORS.neutral, data: buckets.map((b) => b.neutral) },
        ...(buckets.some((b) => b.negative > 0) ? [{ name: 'Negative', color: TONE_COLORS.negative, data: buckets.map((b) => b.negative) }] : []),
    ];
    const active = channels.filter((c) => c.items > 0);
    const missing = channels.filter((c) => c.items === 0).map((c) => c.label);
    const unit = trend.granularity === 'week' ? 'Weekly' : 'Daily';
    const chartWidth = Math.round((SLIDE_WIDTH - 112 - 20) * (1.75 / 2.75)) - 46;

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Coverage trend"
                title={copy.titles.trend}
                subtitle={`${unit} tone and publication volume.${buckets.length ? ` The final window covers ${buckets[buckets.length - 1].label}.` : ''}`}
            />

            <div style={{ flex: 1, minHeight: 0, ...grid('1.75fr 1fr', 20) }}>
                <Card style={{ display: 'flex', flexDirection: 'column' }}>
                    <CardLabel>{unit} screened mentions</CardLabel>
                    <div style={{ flex: 1, minHeight: 0 }}>
                        <LineChart series={series} labels={buckets.map((b) => b.label)} width={chartWidth} height={300} />
                    </div>
                    <Legend items={series.map((s) => ({ label: s.name, color: s.color }))} style={{ marginTop: 6 }} />
                </Card>

                <Card>
                    <CardLabel>Channel mix  /  {plural(tone.total, 'item')}</CardLabel>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {active.map((channel) => (
                            <BarRow
                                key={channel.type}
                                label={channel.label}
                                value={channel.items}
                                max={Math.max(1, tone.total)}
                                color={channel.color}
                                valueText={`${channel.items}  /  ${pct1(channel.items, tone.total)}`}
                                labelSize={15}
                            />
                        ))}
                    </div>
                    {missing.length > 0 && (
                        <p style={{ margin: '10px 0 0', fontSize: 12.5, lineHeight: 1.5, color: C.muted }}>No matched items on {missing.join(', ')}.</p>
                    )}
                    {trend.undated > 0 && (
                        <p style={{ margin: '8px 0 0', fontSize: 12.5, color: C.muted }}>{plural(trend.undated, 'item')} carried no date and are not plotted.</p>
                    )}
                    {buckets.length <= 5 && (
                        <div style={{ marginTop: 14 }}>
                            <TableHead
                                columns={[
                                    { label: trend.granularity === 'week' ? 'Week' : 'Day', flex: 1 },
                                    { label: 'Items', width: 52, align: 'right' },
                                    { label: 'Pos', width: 44, align: 'right' },
                                    { label: 'Neu', width: 44, align: 'right' },
                                    { label: 'Neg', width: 44, align: 'right' },
                                ]}
                            />
                            {buckets.map((b) => (
                                <div key={b.label} style={{ display: 'flex', padding: '5px 0', borderBottom: `1px solid ${C.line}`, fontSize: 13 }}>
                                    <span style={{ flex: 1, fontWeight: 700 }}>{b.label}</span>
                                    <span style={{ width: 52, textAlign: 'right', fontWeight: 800 }}>{b.total}</span>
                                    <span style={{ width: 44, textAlign: 'right' }}>{b.positive}</span>
                                    <span style={{ width: 44, textAlign: 'right' }}>{b.neutral}</span>
                                    <span style={{ width: 44, textAlign: 'right' }}>{b.negative}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </Card>
            </div>

            <div style={{ marginTop: 16 }}><Takeaway>{copy.takeaways.trend}</Takeaway></div>
            <SourceNote>{model.sourceLine}</SourceNote>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// 08 - Narrative drivers
// ---------------------------------------------------------------------------

const NarrativeSlide = ({ model, logo, index, total }) => {
    const { terms, themes, tone, copy } = model;
    const toneLegend = [
        ...TONES.filter((t) => terms.some((term) => term.tone === t)).map((t) => ({ label: `Mostly ${TONE_LABEL[t].toLowerCase()}`, color: TONE_COLORS[t] })),
        ...(terms.some((term) => !term.tone) ? [{ label: 'Unscored', color: C.faint }] : []),
    ];

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Narrative drivers"
                title={copy.titles.narrative}
                subtitle="Leading themes alongside the most repeated terms in item headlines."
            />

            <div style={{ flex: 1, minHeight: 0, ...grid('1fr 1fr', 20) }}>
                <Card style={{ display: 'flex', flexDirection: 'column' }}>
                    <CardLabel color={C.purple}>Most repeated headline terms</CardLabel>
                    <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'center', gap: '6px 18px', padding: '0 10px' }}>
                        {terms.map((term) => (
                            <span key={term.text} style={{ fontSize: term.size, fontWeight: 800, color: term.color, lineHeight: 1.2 }}>
                                {term.text}
                                <span style={{ fontSize: 11, fontWeight: 700, color: C.muted, marginLeft: 3 }}>{term.count}</span>
                            </span>
                        ))}
                        {terms.length === 0 && <span style={{ fontSize: 13, color: C.muted }}>No repeated terms.</span>}
                    </div>
                    {toneLegend.length > 0 && <Legend items={toneLegend} style={{ justifyContent: 'center', marginTop: 8 }} />}
                </Card>

                <Card>
                    <CardLabel color={C.blue}>{themes.source === 'keywords' ? 'Primary themes' : 'Leading terms'}</CardLabel>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                        {themes.rows.map((theme) => (
                            <BarRow
                                key={theme.label}
                                label={clampText(theme.label, 30)}
                                value={theme.items}
                                max={Math.max(1, tone.total)}
                                color={theme.color}
                                valueText={`${theme.items}  /  ${pct1(theme.items, tone.total)}${theme.positivePct === null ? '' : `  ·  ${theme.positivePct.toFixed(0)}% pos`}`}
                                labelSize={15}
                            />
                        ))}
                        {themes.rows.length === 0 && <p style={{ margin: 0, fontSize: 13, color: C.muted }}>No themes in this period.</p>}
                    </div>
                </Card>
            </div>

            <div style={{ marginTop: 16 }}><Takeaway>{copy.takeaways.narrative}</Takeaway></div>
            <SourceNote>
                Headline terms exclude brand names and generic words; the small figure is the number of items using the term.
                {themes.source === 'keywords' ? ' Themes are platform keywords re-counted against item text.' : ''}
            </SourceNote>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// 09 - Top coverage
// ---------------------------------------------------------------------------

const ContentSlide = ({ model, logo, index, total }) => {
    const { topItems, copy } = model;
    const columns = [
        { label: '#', width: 44 },
        { label: 'Item', flex: 1 },
        { label: 'Tone', width: 110 },
        { label: 'Views', width: 90, align: 'right' },
        { label: 'Likes', width: 76, align: 'right' },
        { label: 'Comments', width: 96, align: 'right' },
    ];

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Coverage examples"
                title={copy.titles.content}
                subtitle="Highest-impact items from the monitoring data and the label the platform gave each one."
            />

            <Card style={{ flex: 1, minHeight: 0, padding: '16px 22px' }}>
                <TableHead columns={columns} />
                {topItems.map((item, i) => (
                    <div key={`${item.url}-${i}`} style={{ display: 'flex', alignItems: 'center', padding: '9px 0', borderBottom: i === topItems.length - 1 ? 'none' : `1px solid ${C.line}` }}>
                        <span style={{ width: 44, flexShrink: 0, fontSize: 16, fontWeight: 800, color: C.brown }}>{String(i + 1).padStart(2, '0')}</span>
                        <div style={{ flex: 1, minWidth: 0, paddingRight: 20 }}>
                            <p style={{ margin: 0, fontSize: 11, fontWeight: 800, letterSpacing: 0.3, textTransform: 'uppercase', color: C.blue }}>
                                {item.channel}{item.source !== item.channel ? `  ·  ${clampText(item.source, 34)}` : ''}  ·  {item.date}
                            </p>
                            <p style={{ margin: '3px 0 0', fontSize: 13.5, fontWeight: 600, lineHeight: 1.35, color: C.ink, whiteSpace: 'nowrap' }}>
                                {clampText(item.title, 88)}
                            </p>
                        </div>
                        <div style={{ width: 110, flexShrink: 0 }}><TonePill tone={item.tone} /></div>
                        <span style={{ width: 90, flexShrink: 0, textAlign: 'right', fontSize: 14, fontWeight: 800 }}>{formatViews(item.views)}</span>
                        {/* News sites expose no likes or comments: not captured, rather than zero. */}
                        <span style={{ width: 76, flexShrink: 0, textAlign: 'right', fontSize: 14, color: item.isNews ? C.faint : C.ink }}>{item.isNews ? '—' : formatFull(item.likes)}</span>
                        <span style={{ width: 96, flexShrink: 0, textAlign: 'right', fontSize: 14, color: item.isNews ? C.faint : C.ink }}>{item.isNews ? '—' : formatFull(item.comments)}</span>
                    </div>
                ))}
            </Card>

            <div style={{ marginTop: 16 }}><Takeaway>{copy.takeaways.content}</Takeaway></div>
            <SourceNote>{model.sourceLine}</SourceNote>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// 10 - Communications priorities
// ---------------------------------------------------------------------------

const PrioritiesSlide = ({ model, logo, index, total }) => (
    <Slide footer={model.footer} index={index} total={total}>
        <SlideHeader
            logo={logo}
            number={index}
            eyebrow="Communications priorities"
            title="Monitoring priorities from this period’s data"
            subtitle="For corporate affairs and the digital team. Each priority is tied to the figure on its right."
        />

        <Card style={{ flex: 1, minHeight: 0, padding: '8px 26px', display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly' }}>
            {model.copy.priorities.map((priority, i) => (
                <div key={priority.title} style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '20px 0', borderTop: i === 0 ? 'none' : `1px solid ${C.line}` }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ margin: 0, fontSize: 17, fontWeight: 800, color: C.ink, display: 'flex', alignItems: 'center', gap: 10 }}>
                            <Swatch color={priority.color} size={10} />
                            <span style={{ color: C.brown }}>{String(i + 1).padStart(2, '0')}</span>
                            {priority.title}
                        </p>
                        <p style={{ margin: '6px 0 0 20px', fontSize: 14, lineHeight: 1.5, color: C.inkSoft }}>{priority.body}</p>
                    </div>
                    <span
                        style={{
                            flexShrink: 0,
                            padding: '9px 14px',
                            borderRadius: 8,
                            backgroundColor: '#FFFFFF',
                            border: `1px solid ${C.line}`,
                            fontSize: 14,
                            fontWeight: 800,
                            color: C.ink,
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {priority.metric}
                    </span>
                </div>
            ))}
        </Card>

        <SourceNote>{model.sourceLine}</SourceNote>
    </Slide>
);

// ---------------------------------------------------------------------------
// 11 - Method & sources
// ---------------------------------------------------------------------------

const MethodSlide = ({ model, logo, index, total }) => {
    const { method, tone } = model;
    const stats = [
        { label: 'Items retrieved', value: formatFull(method.retrieved) },
        { label: 'Platform-reported total', value: method.reported ? formatFull(method.reported) : '—' },
        { label: 'Items with a tone score', value: `${formatFull(method.scored)}  ·  ${pct1(method.scored, method.retrieved)}` },
        { label: 'Dated items', value: `${formatFull(method.dated)}  ·  ${pct1(method.dated, method.retrieved)}` },
        { label: 'Country-tagged items', value: `${formatFull(method.located)}  ·  ${pct1(method.located, method.retrieved)}` },
        { label: 'Items with likes or comments', value: `${formatFull(method.withActions)}  ·  ${pct1(method.withActions, method.retrieved)}` },
        { label: 'Unique news publishers', value: formatFull(method.publishers) },
        { label: 'Channels with coverage', value: `${method.activeChannels} of 4` },
    ];
    const definitions = [
        ['Tone', `Positive above +0.1, negative below −0.1, otherwise neutral.${tone.hasCounts ? '' : ' No item scores were returned, so shares derive from the average score.'}`],
        ['Net tone', 'Positive share minus negative share of scored items, in percentage points.'],
        ['Engagement', 'Captured likes and comments only. Views and unique reach are kept separate.'],
    ];

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Method & sources"
                title="What the monitoring data can support"
                subtitle={`${model.period.label}. Labels describe coverage; none is verified stakeholder opinion.`}
            />

            <div style={{ flex: 1, minHeight: 0, ...grid('1.6fr 1fr', 20) }}>
                <Card>
                    <CardLabel color={C.green}>ArabyProphet monitoring data</CardLabel>
                    <div style={{ ...grid('1fr 1fr', '0 28px') }}>
                        {stats.map((stat) => (
                            <div key={stat.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '9px 0', borderBottom: `1px solid ${C.line}` }}>
                                <span style={{ fontSize: 13, color: C.inkSoft }}>{stat.label}</span>
                                <span style={{ fontSize: 14, fontWeight: 800, color: C.ink }}>{stat.value}</span>
                            </div>
                        ))}
                    </div>
                    <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 9 }}>
                        {definitions.map(([term, text]) => (
                            <p key={term} style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5, color: C.inkSoft }}>
                                <strong style={{ color: C.ink }}>{term}.</strong> {text}
                            </p>
                        ))}
                    </div>
                </Card>

                <Card>
                    <CardLabel color={C.brown}>Linked evidence  /  open source</CardLabel>
                    {method.evidence.map((item, i) => (
                        <div key={`${item.url}-${i}`} style={{ padding: '10px 0', borderTop: i === 0 ? 'none' : `1px solid ${C.line}` }}>
                            <p style={{ margin: 0, fontSize: 13, fontWeight: 800, color: C.blue }}>{clampText(item.source, 30)}  /  {item.date}</p>
                            <p style={{ margin: '4px 0 0', fontSize: 12.5, lineHeight: 1.4, color: C.inkSoft }}>{clampText(item.title, 70)}</p>
                        </div>
                    ))}
                    {method.evidence.length === 0 && <p style={{ margin: 0, fontSize: 13, color: C.muted }}>No linked items.</p>}
                </Card>
            </div>

            <SourceNote>{model.sourceLine}</SourceNote>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// Document
// ---------------------------------------------------------------------------

// Rendered off-screen at slide size; the exporter walks the [data-report-page]
// nodes and puts one node on one PDF page.
const SentimentReportDocument = React.forwardRef(({ model, logo }, ref) => {
    if (!model) return null;

    const slides = [
        { key: 'cover', Component: CoverSlide },
        { key: 'brief', Component: ExecutiveBriefSlide },
        { key: 'tone', Component: CoverageToneSlide },
        { key: 'channels', Component: ChannelsSlide },
        model.isComparison && { key: 'competition', Component: CompetitionSlide },
        { key: 'geography', Component: GeographySlide },
        model.trend.buckets.length > 0 && { key: 'trend', Component: TrendSlide },
        (model.terms.length > 0 || model.themes.rows.length > 0) && { key: 'narrative', Component: NarrativeSlide },
        model.topItems.length > 0 && { key: 'content', Component: ContentSlide },
        model.copy.priorities.length > 0 && { key: 'priorities', Component: PrioritiesSlide },
        { key: 'method', Component: MethodSlide },
    ].filter(Boolean);

    return (
        <div ref={ref} style={{ width: SLIDE_WIDTH, backgroundColor: '#FFFFFF', fontFamily: FONT_DECK, color: C.ink }}>
            {slides.map(({ key, Component }, i) => (
                <Component key={key} model={model} logo={logo} index={i + 1} total={slides.length} />
            ))}
        </div>
    );
});

SentimentReportDocument.displayName = 'SentimentReportDocument';

export default SentimentReportDocument;
