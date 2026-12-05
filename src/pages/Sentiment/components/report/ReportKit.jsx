import {
    BRIEF_COLORS as B,
    FONT_DECK,
    SLIDE_HEIGHT,
    SLIDE_WIDTH,
} from './reportTheme';

// Building blocks for the report template the client supplied in December 2026:
// a brown section eyebrow, a large navy title, tinted tiles and cards with no border,
// a navy signal bar and a footer rule.
//
// Same capture rules as the previous primitives: every slide is rendered off-screen
// at 1280 x 720 and captured with html2canvas, so styles are inline, SVG uses
// presentation attributes and never <text>, and long strings are trimmed before they
// render rather than clipped by CSS.

export const KIT_PAD_X = 56;
const FOOTER_RULE = 676;

export const DEFAULT_FOOTER = 'ArabyProphet sentiment analysis — a product of Chain Reactions Africa';

// ---------------------------------------------------------------------------
// Slide shell
// ---------------------------------------------------------------------------

// `stripe` draws a two-colour band along the top edge ({ left, right, split } with
// split as a fraction of the width); `period` sits beside the page number.
export const KitSlide = ({ children, index, total, footer = DEFAULT_FOOTER, padded = true, stripe, period }) => (
    <div
        data-report-page="true"
        style={{
            position: 'relative',
            width: SLIDE_WIDTH,
            height: SLIDE_HEIGHT,
            boxSizing: 'border-box',
            backgroundColor: '#FFFFFF',
            color: B.ink,
            fontFamily: FONT_DECK,
            overflow: 'hidden',
            padding: padded ? `44px ${KIT_PAD_X}px ${SLIDE_HEIGHT - FOOTER_RULE + 22}px` : 0,
            display: 'flex',
            flexDirection: 'column',
        }}
    >
        {stripe && (
            <>
                <div style={{ position: 'absolute', left: 0, top: 0, width: `${stripe.split * 100}%`, height: 6, backgroundColor: stripe.left }} />
                <div style={{ position: 'absolute', left: `${stripe.split * 100}%`, right: 0, top: 0, height: 6, backgroundColor: stripe.right }} />
            </>
        )}
        {children}
        <div style={{ position: 'absolute', left: KIT_PAD_X, right: KIT_PAD_X, top: FOOTER_RULE, height: 1, backgroundColor: B.line }} />
        <div
            style={{
                position: 'absolute',
                left: KIT_PAD_X,
                right: KIT_PAD_X,
                top: FOOTER_RULE + 11,
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 11.5,
                color: B.inkSoft,
            }}
        >
            <span>{footer}</span>
            <span style={{ display: 'flex', gap: 38 }}>
                {period && <span>{period}</span>}
                <span style={{ fontWeight: 800, color: B.ink }}>
                    {String(index).padStart(2, '0')} / {String(total).padStart(2, '0')}
                </span>
            </span>
        </div>
    </div>
);

export const KitLogo = ({ logo, height = 30 }) => (logo ? (
    <img src={logo} alt="" crossOrigin="anonymous" style={{ height, width: 'auto', objectFit: 'contain', display: 'block' }} />
) : (
    <span style={{ fontSize: height * 0.7, fontWeight: 800, color: '#F08A24' }}>àRà</span>
));

// "02 / CONVERSATION MOVEMENT", the title, one line of scope, logo top right.
export const KitHeader = ({ eyebrow, title, subtitle, logo }) => (
    <div style={{ position: 'relative', flexShrink: 0, marginBottom: 22, paddingRight: 140 }}>
        <p style={{ margin: 0, fontSize: 13, fontWeight: 800, letterSpacing: 0.4, textTransform: 'uppercase', color: B.eyebrow }}>{eyebrow}</p>
        <h2 style={{ margin: '14px 0 0', fontSize: 38, lineHeight: 1.12, fontWeight: 800, letterSpacing: -0.6, color: B.ink }}>{title}</h2>
        {subtitle && <p style={{ margin: '8px 0 0', fontSize: 14, lineHeight: 1.45, color: B.inkSoft }}>{subtitle}</p>}
        <div style={{ position: 'absolute', right: 0, top: -6 }}>
            <KitLogo logo={logo} height={30} />
        </div>
    </div>
);

// Brown label over a hairline: "SENTIMENT BY CHANNEL".
export const SectionLabel = ({ children, style }) => (
    <div style={{ paddingBottom: 10, marginBottom: 4, borderBottom: `1px solid ${B.line}`, flexShrink: 0, ...style }}>
        <span style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: 0.4, textTransform: 'uppercase', color: B.eyebrow }}>{children}</span>
    </div>
);

export const FootNote = ({ children, style }) => (
    <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: B.inkSoft, flexShrink: 0, ...style }}>{children}</p>
);

// ---------------------------------------------------------------------------
// Tiles and cards
// ---------------------------------------------------------------------------

const TINTS = {
    blue: { background: B.blueTint, label: B.blue },
    green: { background: B.greenTint, label: B.green },
    cream: { background: B.creamTint, label: B.brown },
    red: { background: B.redTint, label: B.red },
    slate: { background: B.slateTint, label: B.slate },
    panel: { background: B.panel, label: B.eyebrow },
};

// A headline figure. `valueFirst` puts the number above its label, as on the tone
// tiles; otherwise the label leads, as on the cover and the measured signals.
export const KitTile = ({ label, value, note, tint = 'blue', valueFirst = false, valueSize = 34, style }) => {
    const t = TINTS[tint] || TINTS.blue;
    const labelEl = (
        <p style={{ margin: valueFirst ? '8px 0 0' : 0, fontSize: 12.5, fontWeight: 800, letterSpacing: 0.4, textTransform: 'uppercase', color: t.label }}>{label}</p>
    );
    const valueEl = (
        <p style={{ margin: valueFirst ? 0 : '14px 0 0', fontSize: valueSize, lineHeight: 1.05, fontWeight: 800, letterSpacing: -0.6, color: B.ink }}>{value}</p>
    );
    return (
        <div style={{ backgroundColor: t.background, borderRadius: 12, padding: '18px 20px', boxSizing: 'border-box', minWidth: 0, ...style }}>
            {valueFirst ? valueEl : labelEl}
            {valueFirst ? labelEl : valueEl}
            {note && <p style={{ margin: '8px 0 0', fontSize: 14, lineHeight: 1.4, color: B.inkSoft }}>{note}</p>}
        </div>
    );
};

// Label, one-line finding and a short explanation on a tinted card.
export const InsightCard = ({ label, title, body, tint = 'blue', style, children }) => {
    const t = TINTS[tint] || TINTS.blue;
    return (
        <div style={{ backgroundColor: t.background, borderRadius: 12, padding: '22px 24px', boxSizing: 'border-box', minWidth: 0, ...style }}>
            {label && <p style={{ margin: 0, fontSize: 12.5, fontWeight: 800, letterSpacing: 0.4, textTransform: 'uppercase', color: t.label }}>{label}</p>}
            {title && <p style={{ margin: '12px 0 0', fontSize: 19.5, lineHeight: 1.25, fontWeight: 800, color: B.ink }}>{title}</p>}
            {body && <p style={{ margin: '10px 0 0', fontSize: 14.5, lineHeight: 1.5, color: B.inkSoft }}>{body}</p>}
            {children}
        </div>
    );
};

// Full-width conclusion. `dark` is the navy executive bar; otherwise a tinted card.
export const SignalBar = ({ label, title, body, dark = false, tint = 'blue', style }) => {
    const t = TINTS[tint] || TINTS.blue;
    return (
        <div
            style={{
                backgroundColor: dark ? B.navy : t.background,
                borderRadius: 12,
                padding: '20px 24px',
                boxSizing: 'border-box',
                flexShrink: 0,
                ...style,
            }}
        >
            <p style={{ margin: 0, fontSize: 12.5, fontWeight: 800, letterSpacing: 0.4, textTransform: 'uppercase', color: dark ? B.amber : t.label }}>{label}</p>
            <p style={{ margin: '12px 0 0', fontSize: dark ? 22 : 19.5, lineHeight: 1.25, fontWeight: 800, color: dark ? '#FFFFFF' : B.ink }}>{title}</p>
            {body && <p style={{ margin: '8px 0 0', fontSize: 14, lineHeight: 1.45, color: dark ? '#DCE2EC' : B.inkSoft }}>{body}</p>}
        </div>
    );
};

// A link the PDF keeps clickable: the exporter adds a link annotation over every
// [data-pdf-link] box, since the captured slide itself is only an image.
export const PdfLink = ({ url, children, style }) => (url ? (
    <a href={url} data-pdf-link={url} style={{ display: 'block', color: 'inherit', textDecoration: 'none', ...style }}>{children}</a>
) : <span style={style}>{children}</span>);

// ---------------------------------------------------------------------------
// Bars
// ---------------------------------------------------------------------------

// Rounded bar on a light track; the value sits at the end of the row.
export const TrackBar = ({ value, max, color, height = 12 }) => {
    const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
    return (
        <div style={{ height, borderRadius: height, backgroundColor: B.track, overflow: 'hidden', width: '100%' }}>
            {ratio > 0 && <div style={{ width: `${Math.max(ratio * 100, 2)}%`, height: '100%', borderRadius: height, backgroundColor: color }} />}
        </div>
    );
};

// Tone segments in a fixed order, 2px surface gap between fills. `scale` (0-1)
// shortens the whole bar so its length can encode volume as well.
export const ToneBar = ({ segments, height = 18, scale = 1 }) => {
    const visible = segments.filter((s) => s.value > 0);
    return (
        <div style={{ width: '100%', height }}>
            <div style={{ display: 'flex', gap: visible.length > 1 ? 2 : 0, width: `${Math.max(0, Math.min(1, scale)) * 100}%`, height: '100%' }}>
                {visible.map((s) => (
                    <div key={s.key} style={{ flexGrow: s.value, flexBasis: 0, height: '100%', backgroundColor: s.color }} />
                ))}
            </div>
        </div>
    );
};

// ---------------------------------------------------------------------------
// Daily line chart
// ---------------------------------------------------------------------------

const niceStep = (raw) => {
    if (raw <= 1) return 1;
    const magnitude = 10 ** Math.floor(Math.log10(raw));
    const n = raw / magnitude;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * magnitude;
};

// One series, one y-axis. `marked` indices get a dot and a value label (the peaks);
// `ticks` are the x indices that carry a date label.
export const DailyChart = ({ values, labels, ticks, marked = [], width, height, color = B.green }) => {
    const pad = { top: 30, right: 18, bottom: 34, left: 46 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;
    const max = Math.max(1, ...values);
    const step = max <= 6 ? 1 : niceStep(Math.ceil(max / 5));
    const top = step * Math.ceil(max / step);
    const yTicks = [];
    for (let v = 0; v <= top; v += step) yTicks.push(v);

    const count = Math.max(values.length, 1);
    const xAt = (i) => pad.left + (count <= 1 ? plotW / 2 : (i / (count - 1)) * plotW);
    const yAt = (v) => pad.top + plotH - (v / top) * plotH;

    return (
        <div style={{ position: 'relative', width, height }}>
            <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
                {yTicks.map((t) => (
                    <line key={t} x1={pad.left} y1={yAt(t)} x2={width - pad.right} y2={yAt(t)} stroke={B.line} strokeWidth="1" />
                ))}
                <polyline
                    points={values.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ')}
                    fill="none"
                    stroke={color}
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                />
                {marked.map((i) => (
                    <circle key={i} cx={xAt(i)} cy={yAt(values[i])} r="5.5" fill={color} stroke="#FFFFFF" strokeWidth="2" />
                ))}
            </svg>
            {yTicks.map((t) => (
                <span key={t} style={{ position: 'absolute', left: 0, width: pad.left - 16, top: yAt(t) - 9, textAlign: 'right', fontSize: 12.5, fontWeight: 700, color: B.inkSoft }}>{t}</span>
            ))}
            {ticks.map((i) => (
                <span
                    key={`x${i}`}
                    style={{
                        position: 'absolute',
                        top: height - pad.bottom + 12,
                        left: Math.max(0, Math.min(width - 80, xAt(i) - 40)),
                        width: 80,
                        textAlign: 'center',
                        fontSize: 12.5,
                        fontWeight: 700,
                        color: B.inkSoft,
                        whiteSpace: 'nowrap',
                    }}
                >
                    {labels[i]}
                </span>
            ))}
            {marked.map((i) => (
                <span key={`v${i}`} style={{ position: 'absolute', left: xAt(i) - 30, width: 60, top: yAt(values[i]) - 30, textAlign: 'center', fontSize: 15, fontWeight: 800, color }}>
                    {values[i]}
                </span>
            ))}
        </div>
    );
};

// ---------------------------------------------------------------------------
// Daily bars
// ---------------------------------------------------------------------------

// One bar per day on a shared baseline; `marked` days (the peaks) take the accent
// colour. No y-axis: the counts are given in the line under the chart.
export const DailyBars = ({ values, labels, ticks, marked = [], width, height, color = B.green, accent = '#C77A1E' }) => {
    const pad = { top: 8, bottom: 28 };
    const plotH = height - pad.top - pad.bottom;
    const max = Math.max(1, ...values);
    const slot = width / Math.max(1, values.length);
    const barW = Math.max(3, Math.min(16, slot * 0.62));
    const marks = new Set(marked);
    return (
        <div style={{ position: 'relative', width, height }}>
            <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
                <line x1="0" y1={pad.top + plotH} x2={width} y2={pad.top + plotH} stroke={B.line} strokeWidth="1" />
                {values.map((v, i) => {
                    if (v <= 0) return null;
                    const h = Math.max(3, (v / max) * plotH);
                    return <rect key={i} x={i * slot + (slot - barW) / 2} y={pad.top + plotH - h} width={barW} height={h} rx="2" fill={marks.has(i) ? accent : color} />;
                })}
            </svg>
            {ticks.map((i) => (
                <span key={i} style={{ position: 'absolute', top: height - pad.bottom + 10, left: Math.max(0, Math.min(width - 70, i * slot + slot / 2 - 35)), width: 70, textAlign: 'center', fontSize: 12.5, fontWeight: 700, color: B.inkSoft, whiteSpace: 'nowrap' }}>
                    {labels[i]}
                </span>
            ))}
        </div>
    );
};
