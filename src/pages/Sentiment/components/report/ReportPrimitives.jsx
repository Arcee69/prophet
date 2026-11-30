import {
    DECK_COLORS as C,
    FONT_DECK,
    SLIDE_HEIGHT,
    SLIDE_WIDTH,
} from './reportTheme';

// Building blocks for the Sentiment Intelligence slide deck.
//
// Every slide is rendered off-screen at 1280 x 720 and captured with html2canvas, so:
// inline styles only; SVG uses presentation attributes and never <text> (html2canvas
// serialises an <svg> to an image and drops webfonts); labels are HTML layered on
// top; long strings are trimmed before render rather than clipped by CSS.

export const PAD_X = 56;
const FOOTER_SPACE = 58;

// ---------------------------------------------------------------------------
// Slide shell
// ---------------------------------------------------------------------------

export const Slide = ({ children, footer, index, total, padded = true }) => (
    <div
        data-report-page="true"
        style={{
            position: 'relative',
            width: SLIDE_WIDTH,
            height: SLIDE_HEIGHT,
            boxSizing: 'border-box',
            backgroundColor: '#FFFFFF',
            color: C.ink,
            fontFamily: FONT_DECK,
            overflow: 'hidden',
            padding: padded ? `30px ${PAD_X}px ${FOOTER_SPACE}px` : 0,
            display: 'flex',
            flexDirection: 'column',
        }}
    >
        {children}
        <div
            style={{
                position: 'absolute',
                left: PAD_X,
                right: PAD_X,
                bottom: 16,
                paddingTop: 10,
                borderTop: `1px solid ${C.line}`,
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 10.5,
                fontWeight: 700,
                color: C.muted,
            }}
        >
            <span style={{ whiteSpace: 'pre' }}>{footer}</span>
            <span>{String(index).padStart(2, '0')} / {String(total).padStart(2, '0')}</span>
        </div>
    </div>
);

export const Logo = ({ logo, height = 36 }) => (logo ? (
    <img src={logo} alt="" crossOrigin="anonymous" style={{ height, width: 'auto', objectFit: 'contain', display: 'block' }} />
) : (
    <span style={{ fontSize: height * 0.6, fontWeight: 800, color: C.orange }}>àRà</span>
));

// Eyebrow, slide number and title, with the logo on the right - the interior header.
export const SlideHeader = ({ eyebrow, number, title, subtitle, logo }) => (
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 18, flexShrink: 0 }}>
        <div style={{ flex: 1, minWidth: 0, paddingRight: 28 }}>
            <p style={{ margin: '0 0 6px 40px', fontSize: 11.5, fontWeight: 800, letterSpacing: 0.6, textTransform: 'uppercase', color: C.brown }}>
                {eyebrow}
            </p>
            <div style={{ display: 'flex', alignItems: 'baseline' }}>
                <span style={{ width: 40, flexShrink: 0, fontSize: 15, fontWeight: 800, color: C.brown }}>
                    {String(number).padStart(2, '0')}
                </span>
                <h2 style={{ margin: 0, fontSize: 30, lineHeight: 1.18, fontWeight: 800, color: C.ink, letterSpacing: -0.3 }}>
                    {title}
                </h2>
            </div>
            {subtitle && (
                <p style={{ margin: '8px 0 0 40px', fontSize: 13.5, lineHeight: 1.45, color: C.muted }}>{subtitle}</p>
            )}
        </div>
        <Logo logo={logo} height={38} />
    </div>
);

// ---------------------------------------------------------------------------
// Cards
// ---------------------------------------------------------------------------

export const Card = ({ children, style, background = C.surface, border = C.line }) => (
    <div
        style={{
            position: 'relative',
            backgroundColor: background,
            border: `1px solid ${border}`,
            borderRadius: 12,
            padding: '18px 22px',
            boxSizing: 'border-box',
            minWidth: 0,
            ...style,
        }}
    >
        {children}
    </div>
);

export const CardLabel = ({ children, color = C.ink, style }) => (
    <p style={{ margin: '0 0 14px', fontSize: 12, fontWeight: 800, letterSpacing: 0.4, textTransform: 'uppercase', color, ...style }}>
        {children}
    </p>
);

// A headline figure with a coloured strip along the card's bottom edge. The strip is
// its own box rather than a thick border: html2canvas draws mixed border widths
// around a radius as a skewed wedge.
export const KpiTile = ({ value, label, note, color, valueColor, style }) => (
    <Card style={{ padding: '16px 20px 20px', ...style }}>
        <p style={{ margin: 0, fontSize: 34, lineHeight: 1.1, fontWeight: 800, color: valueColor || color, letterSpacing: -0.6 }}>
            {value}
        </p>
        <p style={{ margin: '10px 0 0', fontSize: 12, fontWeight: 800, letterSpacing: 0.3, textTransform: 'uppercase', color: C.ink }}>
            {label}
        </p>
        {note && <p style={{ margin: '5px 0 0', fontSize: 12, color: C.muted }}>{note}</p>}
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 5, borderRadius: '0 0 11px 11px', backgroundColor: color }} />
    </Card>
);

export const Takeaway = ({ children, label = 'Executive takeaway' }) => (
    <Card style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '15px 22px', flexShrink: 0 }}>
        <span style={{ width: 170, flexShrink: 0, fontSize: 12, fontWeight: 800, letterSpacing: 0.4, textTransform: 'uppercase', color: C.green }}>
            {label}
        </span>
        <span style={{ fontSize: 14, lineHeight: 1.45, color: C.inkSoft }}>{children}</span>
    </Card>
);

export const SourceNote = ({ children }) => (
    <p style={{ margin: '10px 0 0', fontSize: 10.5, color: C.muted, flexShrink: 0 }}>{children}</p>
);

export const Swatch = ({ color, size = 10 }) => (
    <span style={{ width: size, height: size, borderRadius: size, backgroundColor: color, display: 'inline-block', flexShrink: 0 }} />
);

export const Legend = ({ items, style }) => (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 22px', ...style }}>
        {items.map((item) => (
            <span key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, fontWeight: 700, color: C.inkSoft }}>
                <Swatch color={item.color} size={9} />
                {item.label}
            </span>
        ))}
    </div>
);

// ---------------------------------------------------------------------------
// Bars
// ---------------------------------------------------------------------------

// Label and value on one line, proportional track underneath.
export const BarRow = ({ label, valueText, value, max, color, height = 12, labelSize = 14 }) => {
    const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
    return (
        <div>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBottom: 7 }}>
                <span style={{ fontSize: labelSize, fontWeight: 700, color: C.ink, whiteSpace: 'nowrap' }}>{label}</span>
                <span style={{ fontSize: 13, fontWeight: 800, color: C.ink, whiteSpace: 'nowrap' }}>{valueText}</span>
            </div>
            <div style={{ height, borderRadius: height, backgroundColor: C.track, overflow: 'hidden' }}>
                {ratio > 0 && (
                    <div style={{ width: `${Math.max(ratio * 100, 1.5)}%`, height: '100%', borderRadius: height, backgroundColor: color }} />
                )}
            </div>
        </div>
    );
};

// Segments in a fixed order with a 2px surface gap between fills.
export const StackedBar = ({ segments, height = 14, radius = 4 }) => {
    const total = segments.reduce((sum, s) => sum + (s.value || 0), 0);
    const visible = segments.filter((s) => s.value > 0);
    return (
        <div style={{ display: 'flex', gap: 2, width: '100%', height, borderRadius: radius, overflow: 'hidden', backgroundColor: total > 0 ? 'transparent' : C.track }}>
            {visible.map((segment) => (
                <div key={segment.key} style={{ flexGrow: segment.value, flexBasis: 0, height: '100%', backgroundColor: segment.color }} />
            ))}
        </div>
    );
};

// Net tone runs -100 to +100, so it grows out of a centre line.
export const DivergingBar = ({ value, width = 120, height = 10 }) => {
    const half = width / 2;
    const extent = Math.min(half, (Math.abs(value) / 100) * half);
    const positive = value >= 0;
    return (
        <div style={{ position: 'relative', width, height, flexShrink: 0 }}>
            <div style={{ position: 'absolute', inset: 0, borderRadius: height, backgroundColor: C.track }} />
            <div
                style={{
                    position: 'absolute',
                    top: 0,
                    height,
                    width: extent,
                    left: positive ? half : half - extent,
                    borderRadius: height,
                    backgroundColor: positive ? C.green : C.red,
                }}
            />
            <div style={{ position: 'absolute', left: half - 0.5, top: -3, width: 1, height: height + 6, backgroundColor: C.faint }} />
        </div>
    );
};

// ---------------------------------------------------------------------------
// Ring
// ---------------------------------------------------------------------------

// Segments start at 12 o'clock and run clockwise. The rotation is an SVG transform
// attribute: html2canvas drops a CSS transform on an <svg>.
// `max` turns it into a gauge: one segment filled against a fixed scale (e.g. 100).
export const Ring = ({ segments, size = 200, thickness = 22, track = C.track, gap = 2, max, children }) => {
    const radius = (size - thickness) / 2;
    const circumference = 2 * Math.PI * radius;
    const total = max ?? segments.reduce((sum, s) => sum + (s.value || 0), 0);
    const visible = segments.filter((s) => s.value > 0);
    const spacer = visible.length > 1 ? gap : 0;

    let offset = 0;
    const arcs = visible.map((segment, index) => {
        const length = total > 0 ? (segment.value / total) * circumference : 0;
        const dash = Math.max(0, length - spacer);
        const arc = (
            <circle
                key={index}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={segment.color}
                strokeWidth={thickness}
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={-offset}
            />
        );
        offset += length;
        return arc;
    });

    return (
        <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
                <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={track} strokeWidth={thickness} />
                <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>{arcs}</g>
            </svg>
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
                {children}
            </div>
        </div>
    );
};

// ---------------------------------------------------------------------------
// Line chart
// ---------------------------------------------------------------------------

const niceStep = (raw) => {
    if (raw <= 1) return 1;
    const magnitude = 10 ** Math.floor(Math.log10(raw));
    const normalised = raw / magnitude;
    const nice = normalised <= 1 ? 1 : normalised <= 2 ? 2 : normalised <= 5 ? 5 : 10;
    return nice * magnitude;
};

// One y-axis, thin 2px lines, 10px markers with a surface ring. The first series
// (the total) is direct-labelled at each point when there are few points, and at
// its peak and last point otherwise.
export const LineChart = ({ series, labels, width, height }) => {
    const axisW = 34;
    const pad = { top: 26, right: 30, bottom: 30, left: axisW + 14 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const max = Math.max(1, ...series.flatMap((s) => s.data));
    const step = niceStep(Math.ceil(max / 3));
    const top = step * Math.max(1, Math.ceil(max / step));
    const ticks = [];
    for (let v = 0; v <= top; v += step) ticks.push(v);

    const count = Math.max(labels.length, 1);
    const xAt = (i) => pad.left + (count <= 1 ? plotW / 2 : (i / (count - 1)) * plotW);
    const yAt = (v) => pad.top + plotH - (v / top) * plotH;

    const lead = series[0];
    const peakIndex = lead ? lead.data.reduce((best, v, i) => (v > lead.data[best] ? i : best), 0) : 0;
    const labelled = lead
        ? lead.data.map((_, i) => i).filter((i) => count <= 6 || i === peakIndex || i === count - 1)
        : [];
    // Thin the x labels so they never collide: at most eight across the axis.
    const every = Math.max(1, Math.ceil(count / 8));

    return (
        <div style={{ position: 'relative', width, height }}>
            <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
                {ticks.map((tick) => (
                    <line key={tick} x1={pad.left} y1={yAt(tick)} x2={width - pad.right} y2={yAt(tick)} stroke={C.line} strokeWidth="1" />
                ))}
                {series.map((s) => (
                    <polyline
                        key={s.name}
                        points={s.data.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ')}
                        fill="none"
                        stroke={s.color}
                        strokeWidth="2"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                    />
                ))}
                {series.map((s) => s.data.map((v, i) => (
                    <circle key={`${s.name}-${i}`} cx={xAt(i)} cy={yAt(v)} r="5" fill={s.color} stroke="#FFFFFF" strokeWidth="2" />
                )))}
            </svg>

            {ticks.map((tick) => (
                <span key={tick} style={{ position: 'absolute', left: 0, width: axisW, top: yAt(tick) - 8, textAlign: 'right', fontSize: 11, color: C.muted }}>
                    {tick}
                </span>
            ))}

            {labels.map((label, i) => (i % every === 0 || i === count - 1) && (
                <span
                    key={label + i}
                    style={{
                        position: 'absolute',
                        top: height - pad.bottom + 10,
                        left: Math.max(0, Math.min(width - 90, xAt(i) - 45)),
                        width: 90,
                        textAlign: 'center',
                        fontSize: 11,
                        color: C.muted,
                        whiteSpace: 'nowrap',
                    }}
                >
                    {label}
                </span>
            ))}

            {labelled.map((i) => (
                <span
                    key={`value-${i}`}
                    style={{ position: 'absolute', left: xAt(i) + 8, top: yAt(lead.data[i]) - 24, fontSize: 13, fontWeight: 800, color: C.ink }}
                >
                    {lead.data[i]}
                </span>
            ))}
        </div>
    );
};

// ---------------------------------------------------------------------------
// Table
// ---------------------------------------------------------------------------

export const TableHead = ({ columns }) => (
    <div style={{ display: 'flex', alignItems: 'center', padding: '0 0 10px', borderBottom: `1px solid ${C.line}` }}>
        {columns.map((column) => (
            <div key={column.label} style={{ width: column.width, flex: column.flex, flexShrink: 0, textAlign: column.align || 'left' }}>
                <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: 0.4, textTransform: 'uppercase', color: C.muted }}>
                    {column.label}
                </span>
            </div>
        ))}
    </div>
);

export const TonePill = ({ tone }) => {
    const styles = {
        positive: { label: 'Positive', color: C.green, background: C.greenSoft },
        neutral: { label: 'Neutral', color: C.purple, background: '#EFEBF6' },
        negative: { label: 'Negative', color: C.red, background: '#F8E8EA' },
    };
    const style = styles[tone] || { label: 'Not scored', color: C.muted, background: C.track };
    return (
        <span
            style={{
                display: 'inline-block',
                padding: '4px 10px',
                borderRadius: 6,
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: 0.2,
                color: style.color,
                backgroundColor: style.background,
            }}
        >
            {style.label}
        </span>
    );
};
