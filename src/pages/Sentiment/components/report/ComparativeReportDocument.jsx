import React from 'react';
import {
    BarRow,
    Card,
    CardLabel,
    DeckCover,
    DivergingBar,
    KpiTile,
    Legend,
    LineChart,
    ScatterChart,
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
import { CHANNELS, TONES, TONE_LABEL, formatViews, pct1, signed1 } from './buildReportModel';

// The Competitive Intelligence deck: 16:9 slides comparing the lead brand with its
// peers on mentions, visibility, actions, tone and themes. Figures come from
// buildComparativeModel; nothing here computes beyond layout.

const grid = (columns, gap = 16) => ({ display: 'grid', gridTemplateColumns: columns, gap });
const plural = (n, word, many = `${word}s`) => `${formatFull(n)} ${n === 1 ? word : many}`;
const ordinal = (rank, of) => (rank ? `${rank} of ${of}` : 'Unranked');

// `swatch` is off where the surrounding chart colours by something other than brand.
const BrandLabel = ({ brand, size = 14, chars = 24, muted = false, swatch = true }) => (
    <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
        {swatch && <Swatch color={muted ? C.faint : brand.color} size={10} />}
        <span style={{ fontSize: size, fontWeight: 700, color: muted ? C.muted : C.ink, whiteSpace: 'nowrap' }}>{clampText(brand.name, chars)}</span>
    </span>
);

const Unranked = ({ text = 'No matches / unranked' }) => (
    <span style={{ fontSize: 12.5, color: C.muted }}>{text}</span>
);

const toneSegments = (pct) => TONES.map((tone) => ({ key: tone, value: pct?.[tone] || 0, color: TONE_COLORS[tone] }));

// ---------------------------------------------------------------------------
// 01 - Cover
// ---------------------------------------------------------------------------

const CoverSlide = ({ model, logo, index, total }) => {
    const { lead, totals, copy, period, labels } = model;
    const news = lead.channels.News.items;
    const socialChannels = CHANNELS.filter((c) => c.group === 'social' && lead.channels[c.type].views > 0).map((c) => c.label);

    return (
        <DeckCover
            footer={model.footer}
            index={index}
            total={total}
            logo={logo}
            title={clampText(lead.name, 44)}
            edition="Competitive Intelligence"
            periodLine={`${period.label}  ·  vs ${model.brands.slice(1).map((b) => clampText(b.name, 18)).join(', ')}`}
            verdict={copy.verdict}
            kpis={[
                { value: formatFull(lead.mentions), label: 'Screened mentions', note: `${news} online news / ${lead.mentions - news} social`, color: C.green },
                { value: formatViews(lead.socialViews), label: labels.social, note: socialChannels.length ? socialChannels.join(' and ') : 'None recorded', color: C.blue },
                { value: formatFull(lead.actions), label: 'Social actions', note: lead.likes === null ? 'Likes + comments' : `${formatFull(lead.likes)} likes / ${formatFull(lead.comments)} comments`, color: C.orange, valueColor: C.brown },
            ]}
            ring={{
                value: lead.mentionShare,
                color: lead.color,
                big: `${lead.mentionShare.toFixed(1)}%`,
                label: 'Share of mentions',
                note: `${formatFull(lead.mentions)} of ${formatFull(totals.mentions)} brand mentions`,
            }}
        />
    );
};

// ---------------------------------------------------------------------------
// 02 - Executive brief
// ---------------------------------------------------------------------------

const BriefSlide = ({ model, logo, index, total }) => {
    const { lead, totals, copy, ranks, brands, labels } = model;
    const rankRows = [
        { label: 'Mentions', rank: ranks.mentions, value: (b) => formatFull(b.mentions) },
        { label: labels.social, rank: ranks.socialViews, value: (b) => formatViews(b.socialViews) },
        { label: labels.news, rank: ranks.newsViews, value: (b) => formatViews(b.newsViews) },
        { label: 'Social actions', rank: ranks.actions, value: (b) => formatFull(b.actions) },
        { label: 'Actions per view', rank: ranks.rate, value: (b) => (b.rate === null ? '—' : `${b.rate.toFixed(2)}%`) },
        { label: 'Net tone', rank: ranks.net, value: (b) => (b.net === null ? '—' : `${signed1(b.net)} pp`) },
    ];

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Executive brief"
                title={copy.titles.brief}
                subtitle={`Captured peer benchmark, ${model.period.label}.`}
            />

            <Card background={C.greenSoft} border="#CBE5DA" style={{ padding: '12px 22px', flexShrink: 0 }}>
                <CardLabel color={C.green} style={{ marginBottom: 4 }}>Board readout</CardLabel>
                <p style={{ margin: 0, fontSize: 20, fontWeight: 800, color: C.ink }}>{copy.readout.headline}</p>
                <p style={{ margin: '4px 0 0', fontSize: 13.5, lineHeight: 1.45, color: C.inkSoft }}>{copy.readout.body}</p>
            </Card>

            <div style={{ marginTop: 12, ...grid('repeat(4, 1fr)', 16), flexShrink: 0 }}>
                <KpiTile value={formatFull(lead.mentions)} label="Screened mentions" note={`${lead.channels.News.items} online news / ${lead.mentions - lead.channels.News.items} social`} color={C.green} />
                <KpiTile value={`${lead.mentionShare.toFixed(1)}%`} label="Share of mentions" note={`${formatFull(lead.mentions)} of ${formatFull(totals.mentions)}`} color={C.blue} />
                <KpiTile value={`${lead.socialViewShare.toFixed(1)}%`} label={`${labels.social} share`} note={`${formatViews(lead.socialViews)} of ${formatViews(totals.socialViews)}`} color={C.purple} />
                <KpiTile value={formatFull(lead.actions)} label="Social actions" note={`${lead.actionShare.toFixed(1)}% of ${formatFull(totals.actions)} actions`} color={C.orange} valueColor={C.brown} />
            </div>

            <div style={{ marginTop: 12, flex: 1, minHeight: 0, ...grid('1.25fr 1fr', 16) }}>
                <Card style={{ padding: '12px 22px' }}>
                    <CardLabel color={C.green} style={{ marginBottom: 8 }}>Where {clampText(lead.name, 24)} ranks</CardLabel>
                    {rankRows.map((row, i) => (
                        <div key={row.label} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '3px 0', borderTop: i === 0 ? 'none' : `1px solid ${C.line}`, fontSize: 12.5 }}>
                            <span style={{ flex: 1, color: C.inkSoft }}>{row.label}</span>
                            <span style={{ width: 70, textAlign: 'right', fontWeight: 800 }}>{ordinal(row.rank.rank, row.rank.of)}</span>
                            <span style={{ width: 210, textAlign: 'right', color: C.muted, whiteSpace: 'nowrap' }}>
                                {row.rank.leader ? `Leader: ${clampText(row.rank.leader.name, 16)} · ${row.value(row.rank.leader)}` : '—'}
                            </span>
                        </div>
                    ))}
                </Card>
                <Card style={{ padding: '12px 22px' }}>
                    <CardLabel color={C.blue} style={{ marginBottom: 8 }}>Benchmark set</CardLabel>
                    {brands.map((brand, i) => (
                        <div key={brand.key} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '7px 0', borderTop: i === 0 ? 'none' : `1px solid ${C.line}` }}>
                            <div style={{ flex: 1, minWidth: 0 }}><BrandLabel brand={brand} size={13.5} muted={!brand.matched} /></div>
                            {brand.matched ? (
                                <span style={{ fontSize: 13.5, fontWeight: 800 }}>{formatFull(brand.mentions)}  ·  {brand.mentionShare.toFixed(1)}%</span>
                            ) : <Unranked />}
                        </div>
                    ))}
                </Card>
            </div>

            <SourceNote>{model.sourceLine}</SourceNote>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// 03 - Share of voice
// ---------------------------------------------------------------------------

const ShareSlide = ({ model, logo, index, total }) => {
    const { brands, totals, copy, labels } = model;
    const panels = [
        { label: 'Mentions', base: formatFull(totals.mentions), share: (b) => b.mentionShare, value: (b) => formatFull(b.mentions), color: C.green },
        { label: labels.news, base: formatViews(totals.newsViews), share: (b) => b.newsViewShare, value: (b) => formatViews(b.newsViews), color: C.brown },
        { label: labels.social, base: formatViews(totals.socialViews), share: (b) => b.socialViewShare, value: (b) => formatViews(b.socialViews), color: C.blue },
        { label: 'Social actions', base: formatFull(totals.actions), share: (b) => b.actionShare, value: (b) => formatFull(b.actions), color: C.purple },
    ];

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Share of voice"
                title={copy.titles.share}
                subtitle={`${formatFull(model.lead.mentions)} of ${formatFull(totals.mentions)} brand mentions in the monitored set, alongside visibility and action shares.`}
            />

            <div style={{ flex: 1, minHeight: 0, ...grid('repeat(4, 1fr)', 16) }}>
                {panels.map((panel) => (
                    <Card key={panel.label} style={{ padding: '16px 18px' }}>
                        <CardLabel color={panel.color} style={{ marginBottom: 2 }}>{panel.label}</CardLabel>
                        <p style={{ margin: '0 0 14px', fontSize: 12, color: C.muted }}>Base: {panel.base}</p>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                            {brands.map((brand) => (
                                <div key={brand.key}>
                                    {brand.matched ? (
                                        <>
                                            <BarRow
                                                label={clampText(brand.name, 18)}
                                                value={panel.share(brand)}
                                                max={100}
                                                color={brand.color}
                                                valueText={`${panel.share(brand).toFixed(1)}%`}
                                                height={9}
                                                labelSize={13.5}
                                            />
                                            <p style={{ margin: '4px 0 0', fontSize: 11.5, color: C.muted }}>{panel.value(brand)}</p>
                                        </>
                                    ) : (
                                        <>
                                            <p style={{ margin: 0, fontSize: 13.5, fontWeight: 700, color: C.muted }}>{clampText(brand.name, 18)}</p>
                                            <Unranked />
                                        </>
                                    )}
                                </div>
                            ))}
                        </div>
                    </Card>
                ))}
            </div>

            <div style={{ marginTop: 16 }}><Takeaway>{copy.takeaways.share}</Takeaway></div>
            <SourceNote>
                {model.itemsMode
                    ? 'Actions are captured likes and comments on social posts. News visibility and social views are separate signals; unique audience reach is unavailable.'
                    : model.sourceLine}
            </SourceNote>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// 04 - Coverage & channels
// ---------------------------------------------------------------------------

const ChannelsSlide = ({ model, logo, index, total }) => {
    const { lead, trend, matched, copy, brands } = model;
    const active = CHANNELS.filter((c) => lead.channels[c.type].items > 0);
    const missing = CHANNELS.filter((c) => lead.channels[c.type].items === 0).map((c) => c.label);
    const chartWidth = Math.round((SLIDE_WIDTH - 112 - 20) * (1.75 / 2.75)) - 46;

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Coverage & channels"
                title={trend ? copy.titles.trend : copy.titles.channelsOnly}
                subtitle={trend
                    ? `${trend.granularity === 'week' ? 'Weekly' : 'Daily'} peer counts on one scale and ${clampText(lead.name, 24)}’s channel split. The final window covers ${trend.labels[trend.labels.length - 1]}.`
                    : 'Mentions by channel for every brand in the set.'}
            />

            <div style={{ flex: 1, minHeight: 0, ...grid('1.75fr 1fr', 20) }}>
                {trend ? (
                    <Card style={{ display: 'flex', flexDirection: 'column' }}>
                        <CardLabel>{trend.granularity === 'week' ? 'Weekly' : 'Daily'} screened mentions</CardLabel>
                        <div style={{ flex: 1, minHeight: 0 }}>
                            <LineChart series={trend.series} labels={trend.labels} width={chartWidth} height={300} />
                        </div>
                        <Legend items={trend.series.map((s) => ({ label: clampText(s.name, 22), color: s.color }))} style={{ marginTop: 6 }} />
                    </Card>
                ) : (
                    <Card>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                            <CardLabel>Channel mix by brand</CardLabel>
                            <Legend items={CHANNELS.map((c) => ({ label: c.label, color: c.color }))} style={{ gap: '4px 14px' }} />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                            {brands.map((brand) => (
                                <div key={brand.key}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 7 }}>
                                        <BrandLabel brand={brand} muted={!brand.matched} swatch={false} />
                                        <span style={{ fontSize: 13, fontWeight: 800 }}>{brand.matched ? plural(brand.mentions, 'item') : 'No matched items'}</span>
                                    </div>
                                    {brand.matched && (
                                        <StackedBar segments={CHANNELS.map((c) => ({ key: c.type, value: brand.channels[c.type].items, color: c.color }))} />
                                    )}
                                </div>
                            ))}
                        </div>
                    </Card>
                )}

                <Card>
                    <CardLabel>{clampText(lead.name, 22)} channel mix  /  {plural(lead.mentions, 'item')}</CardLabel>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        {active.map((channel) => (
                            <BarRow
                                key={channel.type}
                                label={channel.label}
                                value={lead.channels[channel.type].items}
                                max={Math.max(1, lead.mentions)}
                                color={lead.color}
                                valueText={`${lead.channels[channel.type].items}  /  ${pct1(lead.channels[channel.type].items, lead.mentions)}`}
                                labelSize={15}
                            />
                        ))}
                    </div>
                    {missing.length > 0 && (
                        <p style={{ margin: '16px 0 0', fontSize: 12.5, lineHeight: 1.5, color: C.muted }}>No {clampText(lead.name, 22)} match on {missing.join(', ')}.</p>
                    )}
                    {trend && matched.length > 1 && (
                        <p style={{ margin: '10px 0 0', fontSize: 12.5, lineHeight: 1.5, color: C.muted }}>
                            Peer peak: {matched.filter((b) => !b.lead).map((b) => `${clampText(b.name, 16)} ${b.trend?.peak ? `${b.trend.peak.total} in ${b.trend.peak.label}` : '—'}`).join('; ')}.
                        </p>
                    )}
                </Card>
            </div>

            <div style={{ marginTop: 16 }}><Takeaway>{copy.takeaways.trend}</Takeaway></div>
            <SourceNote>{model.sourceLine}</SourceNote>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// 05 - Visibility & engagement
// ---------------------------------------------------------------------------

const VisibilitySlide = ({ model, logo, index, total }) => {
    const { brands, copy, labels } = model;
    const maxRate = Math.max(0.5, ...brands.map((b) => b.rate || 0));
    const scale = Math.ceil(maxRate * 2) / 2;
    const columns = [
        { label: 'Brand', flex: 1 },
        { label: labels.social, width: 130, align: 'right' },
        { label: labels.news, width: 170, align: 'right' },
        { label: 'Actions', width: 90, align: 'right' },
    ];

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Visibility & engagement"
                title={copy.titles.visibility}
                subtitle={`${labels.social} and the ${labels.news.toLowerCase()} are separate signals. Comparable unique audience reach is unavailable.`}
            />

            <div style={{ flex: 1, minHeight: 0, ...grid('1.35fr 1fr', 20) }}>
                <Card>
                    <CardLabel>Recorded visibility</CardLabel>
                    <TableHead columns={columns} />
                    {brands.map((brand) => (
                        <div key={brand.key} style={{ display: 'flex', alignItems: 'center', padding: '16px 0', borderBottom: `1px solid ${C.line}` }}>
                            <div style={{ flex: 1, minWidth: 0 }}><BrandLabel brand={brand} muted={!brand.matched} /></div>
                            {[
                                { width: 130, text: formatViews(brand.socialViews) },
                                { width: 170, text: formatViews(brand.newsViews) },
                                { width: 90, text: formatFull(brand.actions) },
                            ].map((cell, i) => (
                                <span key={i} style={{ width: cell.width, textAlign: 'right', fontSize: 14.5, fontWeight: 800, color: brand.matched ? C.ink : C.muted }}>
                                    {brand.matched ? cell.text : '—'}
                                </span>
                            ))}
                        </div>
                    ))}
                </Card>

                <Card>
                    <CardLabel style={{ marginBottom: 2 }}>Actions per recorded {labels.unit === 'views' ? 'view' : 'reach unit'}</CardLabel>
                    <p style={{ margin: '0 0 16px', fontSize: 12, color: C.muted }}>Bar scale: 0% to {scale.toFixed(1)}%</p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                        {brands.map((brand) => (brand.matched && brand.rate !== null ? (
                            <BarRow
                                key={brand.key}
                                label={clampText(brand.name, 24)}
                                value={brand.rate}
                                max={scale}
                                color={brand.color}
                                valueText={`${brand.rate.toFixed(2)}%  ·  ${plural(brand.rateActions, 'action')}`}
                            />
                        ) : (
                            <div key={brand.key} style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ fontSize: 14, fontWeight: 700, color: C.muted }}>{clampText(brand.name, 24)}</span>
                                <span style={{ fontSize: 13, fontWeight: 800, color: C.muted }}>Unavailable</span>
                            </div>
                        )))}
                    </div>
                </Card>
            </div>

            <div style={{ marginTop: 16 }}><Takeaway>{copy.takeaways.visibility}</Takeaway></div>
            <SourceNote>
                {model.itemsMode
                    ? 'Rate = likes + comments on social posts with recorded views, divided by those views. News sites expose no likes or comments.'
                    : 'Rate = reported social engagement divided by reported social reach.'}
            </SourceNote>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// 06 - Coverage tone
// ---------------------------------------------------------------------------

const ToneSlide = ({ model, logo, index, total }) => {
    const { brands, copy } = model;

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Coverage tone"
                title={copy.titles.tone}
                subtitle={model.itemsMode ? 'Platform-coded tone by brand, with counts beside the proportions.' : 'Tone shares by brand as reported by the report service.'}
            />

            <Card style={{ flex: 1, minHeight: 0, padding: '18px 26px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                    <CardLabel style={{ marginBottom: 0 }}>Positive / neutral / negative</CardLabel>
                    <Legend items={TONES.map((t) => ({ label: TONE_LABEL[t], color: TONE_COLORS[t] }))} />
                </div>
                <TableHead columns={[{ label: '', width: 230 }, { label: 'Tone mix', flex: 1 }, { label: 'Counts', width: 170, align: 'right' }, { label: 'Net tone (pp)', width: 230, align: 'right' }]} />
                {brands.map((brand) => (
                    <div key={brand.key} style={{ display: 'flex', alignItems: 'center', padding: '18px 0', borderBottom: `1px solid ${C.line}` }}>
                        <div style={{ width: 230 }}><BrandLabel brand={brand} size={15} muted={!brand.matched} /></div>
                        <div style={{ flex: 1, paddingRight: 24 }}>
                            {brand.matched && brand.tonePct ? (
                                <StackedBar segments={toneSegments(brand.tonePct)} height={18} />
                            ) : (
                                <Unranked text={brand.matched ? 'Tone not scored' : 'No matched items'} />
                            )}
                        </div>
                        <span style={{ width: 170, textAlign: 'right', fontSize: 14.5, fontWeight: 800, color: brand.tonePct ? C.ink : C.muted }}>
                            {!brand.matched || !brand.tonePct
                                ? 'Unavailable'
                                : brand.tones
                                    ? `${brand.tones.positive} / ${brand.tones.neutral} / ${brand.tones.negative}`
                                    : TONES.map((t) => `${brand.tonePct[t].toFixed(0)}%`).join(' / ')}
                        </span>
                        <div style={{ width: 230, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 14 }}>
                            {brand.matched && brand.net !== null && (
                                <>
                                    <DivergingBar value={brand.net} width={130} />
                                    <span style={{ width: 60, textAlign: 'right', fontSize: 15, fontWeight: 800 }}>{signed1(brand.net)}</span>
                                </>
                            )}
                        </div>
                    </div>
                ))}
            </Card>

            <div style={{ marginTop: 16 }}><Takeaway>{copy.takeaways.tone}</Takeaway></div>
            <SourceNote>Shares use each brand’s own scored items; co-mentions may appear in more than one brand’s base.</SourceNote>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// 07 - Narrative drivers (board data only)
// ---------------------------------------------------------------------------

const NarrativeSlide = ({ model, logo, index, total }) => {
    const { matched, copy } = model;
    const withThemes = matched.filter((b) => b.themes.length > 0);

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Narrative drivers"
                title={copy.titles.narrative}
                subtitle="Each brand’s leading themes, measured against its own item base."
            />

            <div style={{ flex: 1, minHeight: 0, ...grid(`repeat(${Math.max(withThemes.length, 2)}, 1fr)`, 16) }}>
                {withThemes.map((brand) => (
                    <Card key={brand.key}>
                        <BrandLabel brand={brand} size={15} />
                        <p style={{ margin: '4px 0 16px 18px', fontSize: 12, color: C.muted }}>{plural(brand.mentions, 'item')}</p>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                            {brand.themes.map((theme, i) => (
                                <div key={theme.label}>
                                    <p style={{ margin: '0 0 6px', fontSize: i === 0 ? 17 : 14.5, fontWeight: 800, color: C.ink }}>{clampText(theme.label, 30)}</p>
                                    <BarRow
                                        label={`${theme.items} of ${brand.mentions}`}
                                        value={theme.items}
                                        max={Math.max(1, brand.mentions)}
                                        color={brand.color}
                                        valueText={`${pct1(theme.items, brand.mentions)}${theme.positivePct === null ? '' : `  ·  ${theme.positivePct.toFixed(0)}% pos`}`}
                                        labelSize={12.5}
                                        height={10}
                                    />
                                </div>
                            ))}
                        </div>
                    </Card>
                ))}
            </div>

            <div style={{ marginTop: 16 }}><Takeaway>{copy.takeaways.narrative}</Takeaway></div>
            <SourceNote>Themes are platform keywords re-counted against item headlines and snippets. An item can carry more than one theme.</SourceNote>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// 08 - Coverage examples (board data only)
// ---------------------------------------------------------------------------

const ExamplesSlide = ({ model, logo, index, total }) => {
    const { matched, copy } = model;
    const rows = matched.flatMap((brand) => brand.topItems.map((item, i) => ({ brand, item, first: i === 0 })));
    const columns = [
        { label: 'Brand', width: 190 },
        { label: 'Item', flex: 1 },
        { label: 'Tone', width: 104 },
        { label: 'Views', width: 84, align: 'right' },
        { label: 'Likes', width: 70, align: 'right' },
        { label: 'Comments', width: 92, align: 'right' },
    ];

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Coverage examples"
                title={copy.titles.examples}
                subtitle="Each brand’s two highest-response items, ranked by likes + comments, then views."
            />

            <Card style={{ flex: 1, minHeight: 0, padding: '14px 22px' }}>
                <TableHead columns={columns} />
                {rows.map(({ brand, item, first }, i) => (
                    <div key={`${brand.key}-${i}`} style={{ display: 'flex', alignItems: 'center', padding: '7px 0', borderTop: first && i > 0 ? `1px solid ${C.line}` : 'none' }}>
                        <div style={{ width: 190, flexShrink: 0 }}>{first && <BrandLabel brand={brand} size={13.5} chars={18} />}</div>
                        <div style={{ flex: 1, minWidth: 0, paddingRight: 18 }}>
                            <p style={{ margin: 0, fontSize: 10.5, fontWeight: 800, letterSpacing: 0.3, textTransform: 'uppercase', color: C.blue }}>
                                {item.channel}{item.source !== item.channel ? `  ·  ${clampText(item.source, 28)}` : ''}  ·  {item.date}
                            </p>
                            <p style={{ margin: '2px 0 0', fontSize: 13, fontWeight: 600, color: C.ink, whiteSpace: 'nowrap' }}>{clampText(item.title, 64)}</p>
                        </div>
                        <div style={{ width: 104, flexShrink: 0 }}><TonePill tone={item.tone} /></div>
                        <span style={{ width: 84, flexShrink: 0, textAlign: 'right', fontSize: 13.5, fontWeight: 800 }}>{formatViews(item.views)}</span>
                        <span style={{ width: 70, flexShrink: 0, textAlign: 'right', fontSize: 13.5, color: item.isNews ? C.faint : C.ink }}>{item.isNews ? '—' : formatFull(item.likes)}</span>
                        <span style={{ width: 92, flexShrink: 0, textAlign: 'right', fontSize: 13.5, color: item.isNews ? C.faint : C.ink }}>{item.isNews ? '—' : formatFull(item.comments)}</span>
                    </div>
                ))}
            </Card>

            <div style={{ marginTop: 16 }}><Takeaway>{copy.takeaways.examples}</Takeaway></div>
            <SourceNote>News sites expose no likes or comments, shown as —.</SourceNote>
        </Slide>
    );
};

// ---------------------------------------------------------------------------
// 09 - Peer positioning
// ---------------------------------------------------------------------------

const PositioningSlide = ({ model, logo, index, total }) => {
    const { matched, lead, reposts, copy, ranks } = model;
    const chartWidth = Math.round((SLIDE_WIDTH - 112 - 20) * (1.7 / 2.7)) - 46;
    const leader = ranks.mentions.leader;

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Peer positioning"
                title={copy.titles.positioning}
                subtitle="Share of mentions against share of social actions. The chart shows position in this period, not change over time."
            />

            <div style={{ flex: 1, minHeight: 0, ...grid('1.7fr 1fr', 20) }}>
                <Card style={{ display: 'flex', flexDirection: 'column' }}>
                    <div style={{ flex: 1, minHeight: 0 }}>
                        <ScatterChart
                            width={chartWidth}
                            height={360}
                            xLabel="MENTION SHARE %"
                            yLabel="ACTION SHARE %"
                            points={matched.map((b) => ({ label: clampText(b.name, 22), x: b.mentionShare, y: b.actionShare, color: b.color }))}
                        />
                    </div>
                </Card>

                <Card background="#EAF3FA" border="#CFE0EE">
                    {reposts ? (
                        <>
                            <CardLabel color={C.brown}>Repost sensitivity</CardLabel>
                            <p style={{ margin: 0, fontSize: 58, fontWeight: 800, color: C.blue, letterSpacing: -1.5, lineHeight: 1 }}>{reposts.leadShare.toFixed(1)}%</p>
                            <p style={{ margin: '12px 0 0', fontSize: 14, lineHeight: 1.5, color: C.inkSoft }}>
                                {clampText(lead.name, 24)}’s share when explicit X reposts are excluded. The full captured share is {lead.mentionShare.toFixed(1)}%.
                            </p>
                            <p style={{ margin: '12px 0 0', fontSize: 13, fontWeight: 800, color: C.muted }}>
                                {formatFull(reposts.leadOriginal)} of {formatFull(reposts.base)} original-post mentions · {formatFull(reposts.total)} reposts removed
                            </p>
                        </>
                    ) : (
                        <>
                            <CardLabel color={C.brown}>Gap to the mention leader</CardLabel>
                            <p style={{ margin: 0, fontSize: 58, fontWeight: 800, color: C.blue, letterSpacing: -1.5, lineHeight: 1 }}>
                                {leader && leader.key !== lead.key ? `${(leader.mentionShare - lead.mentionShare).toFixed(1)}` : '0.0'}
                                <span style={{ fontSize: 24 }}> pp</span>
                            </p>
                            <p style={{ margin: '12px 0 0', fontSize: 14, lineHeight: 1.5, color: C.inkSoft }}>
                                {leader && leader.key !== lead.key
                                    ? `${clampText(leader.name, 22)} holds ${leader.mentionShare.toFixed(1)}% against ${clampText(lead.name, 22)}’s ${lead.mentionShare.toFixed(1)}%.`
                                    : `${clampText(lead.name, 22)} leads the set on mentions.`}
                            </p>
                        </>
                    )}
                    <div style={{ height: 1, backgroundColor: '#CFE0EE', margin: '18px 0 12px' }} />
                    <CardLabel color={C.blue} style={{ marginBottom: 8 }}>Rank this period</CardLabel>
                    {[
                        ['Mentions', ranks.mentions],
                        ['Social actions', ranks.actions],
                        ['Net tone', ranks.net],
                    ].map(([label, rank]) => (
                        <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: 14 }}>
                            <span style={{ color: C.inkSoft }}>{label}</span>
                            <span style={{ fontWeight: 800 }}>{ordinal(rank.rank, rank.of)}</span>
                        </div>
                    ))}
                </Card>
            </div>

            <div style={{ marginTop: 16 }}><Takeaway>{copy.takeaways.positioning}</Takeaway></div>
            <SourceNote>
                Prior-period rank movement is unavailable.{model.unmatched.length ? ` ${model.unmatched.map((b) => b.name).join(', ')} not plotted: no matched items.` : ''}
            </SourceNote>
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
            subtitle="For intelligence and corporate affairs teams. Each priority carries the figure or measure it is judged on."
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
            {model.priorities.source === 'service' ? 'Recommendations written by the ArabyProphet report service from this benchmark.' : model.sourceLine}
        </SourceNote>
    </Slide>
);

// ---------------------------------------------------------------------------
// 11 - Method & sources
// ---------------------------------------------------------------------------

const MethodSlide = ({ model, logo, index, total }) => {
    const { brands, evidence, itemsMode, totals } = model;
    const columns = itemsMode
        ? [{ label: 'Brand', flex: 1 }, { label: 'Items', width: 64, align: 'right' }, { label: 'Scored', width: 70, align: 'right' }, { label: 'Dated', width: 64, align: 'right' }, { label: 'With actions', width: 100, align: 'right' }, { label: 'X reposts', width: 84, align: 'right' }]
        : [{ label: 'Brand', flex: 1 }, ...CHANNELS.map((c) => ({ label: c.label, width: 92, align: 'right' }))];
    const definitions = [
        ['Share of mentions', `Each brand’s items as a share of all ${formatFull(totals.mentions)} brand mentions in the set. Co-mentions count for each brand.`],
        ['Visibility', itemsMode ? 'News visibility proxy and social views are recorded counts, kept separate. Unique reach is unavailable.' : 'Reach figures are the report service’s per-channel estimates, not unique people.'],
        ['Actions', 'Captured likes and comments on social posts. Reposts are not counted as actions.'],
    ];

    return (
        <Slide footer={model.footer} index={index} total={total}>
            <SlideHeader
                logo={logo}
                number={index}
                eyebrow="Method & sources"
                title="What the monitoring data can support"
                subtitle={`${model.period.label}. A captured benchmark, not a market census.`}
            />

            <div style={{ flex: 1, minHeight: 0, ...grid('1.6fr 1fr', 20) }}>
                <Card>
                    <CardLabel color={C.green}>{itemsMode ? 'Coverage by brand' : 'Mentions by channel'}</CardLabel>
                    <TableHead columns={columns} />
                    {brands.map((brand) => (
                        <div key={brand.key} style={{ display: 'flex', alignItems: 'center', padding: '9px 0', borderBottom: `1px solid ${C.line}`, fontSize: 13.5 }}>
                            <div style={{ flex: 1, minWidth: 0 }}><BrandLabel brand={brand} size={13.5} chars={20} muted={!brand.matched} /></div>
                            {itemsMode ? (
                                <>
                                    <span style={{ width: 64, textAlign: 'right', fontWeight: 800 }}>{formatFull(brand.mentions)}</span>
                                    <span style={{ width: 70, textAlign: 'right' }}>{brand.coverage ? pct1(brand.coverage.scored, brand.mentions) : '—'}</span>
                                    <span style={{ width: 64, textAlign: 'right' }}>{brand.coverage ? pct1(brand.coverage.dated, brand.mentions) : '—'}</span>
                                    <span style={{ width: 100, textAlign: 'right' }}>{brand.coverage ? formatFull(brand.coverage.withActions) : '—'}</span>
                                    <span style={{ width: 84, textAlign: 'right' }}>{brand.reposts === null ? '—' : formatFull(brand.reposts)}</span>
                                </>
                            ) : CHANNELS.map((c) => (
                                <span key={c.type} style={{ width: 92, textAlign: 'right' }}>{formatFull(brand.channels[c.type].items)}</span>
                            ))}
                        </div>
                    ))}
                    <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {definitions.map(([term, text]) => (
                            <p key={term} style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5, color: C.inkSoft }}>
                                <strong style={{ color: C.ink }}>{term}.</strong> {text}
                            </p>
                        ))}
                    </div>
                </Card>

                <Card>
                    <CardLabel color={C.brown}>Linked evidence  /  open source</CardLabel>
                    {evidence.map((item, i) => (
                        <div key={`${item.title}-${i}`} style={{ padding: '9px 0', borderTop: i === 0 ? 'none' : `1px solid ${C.line}` }}>
                            <p style={{ margin: 0, fontSize: 13, fontWeight: 800, color: C.blue }}>
                                {[item.brand && clampText(item.brand, 16), clampText(item.source, 26), item.date].filter(Boolean).join('  /  ')}
                            </p>
                            <p style={{ margin: '4px 0 0', fontSize: 12.5, lineHeight: 1.4, color: C.inkSoft }}>{clampText(item.title, 70)}</p>
                        </div>
                    ))}
                    {evidence.length === 0 && <p style={{ margin: 0, fontSize: 13, color: C.muted }}>No linked items.</p>}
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
const ComparativeReportDocument = React.forwardRef(({ model, logo }, ref) => {
    if (!model?.lead) return null;

    const slides = [
        { key: 'cover', Component: CoverSlide },
        { key: 'brief', Component: BriefSlide },
        { key: 'share', Component: ShareSlide },
        { key: 'channels', Component: ChannelsSlide },
        { key: 'visibility', Component: VisibilitySlide },
        model.matched.some((b) => b.tonePct) && { key: 'tone', Component: ToneSlide },
        model.matched.some((b) => b.themes.length > 0) && { key: 'narrative', Component: NarrativeSlide },
        model.matched.some((b) => b.topItems.length > 0) && { key: 'examples', Component: ExamplesSlide },
        model.matched.length > 1 && { key: 'positioning', Component: PositioningSlide },
        model.priorities.items.length > 0 && { key: 'priorities', Component: PrioritiesSlide },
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

ComparativeReportDocument.displayName = 'ComparativeReportDocument';

export default ComparativeReportDocument;
