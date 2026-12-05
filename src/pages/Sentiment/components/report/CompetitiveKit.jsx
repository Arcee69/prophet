import {
    CI_COLORS as K,
    CI_SLIDE_HEIGHT,
    CI_SLIDE_WIDTH,
    FONT_DECK,
} from './reportTheme';
import { KitLogo } from './ReportKit';

// Building blocks for the Competitive Intelligence template the client supplied in
// December 2026: a green and orange stripe across the top, a running header with the
// section number, bordered cards with a coloured left edge, and a footer carrying the
// period. Pages are 1280 x 800 (16:10).
//
// Capture rules as elsewhere: inline styles only, SVG without <text>, strings
// trimmed before render.

export const CI_PAD_X = 48;
const FOOTER_TOP = 762;
export const CI_FOOTER = 'ArabyProphet competitive intelligence - a product of Chain Reactions Africa';

// ---------------------------------------------------------------------------
// Page shell
// ---------------------------------------------------------------------------

export const CiSlide = ({ children, label, runningTitle, period, logo, cover = false, footer = CI_FOOTER }) => (
    <div
        data-report-page="true"
        style={{
            position: 'relative',
            width: CI_SLIDE_WIDTH,
            height: CI_SLIDE_HEIGHT,
            boxSizing: 'border-box',
            backgroundColor: '#FFFFFF',
            color: K.ink,
            fontFamily: FONT_DECK,
            overflow: 'hidden',
            padding: cover ? 0 : `86px ${CI_PAD_X}px ${CI_SLIDE_HEIGHT - FOOTER_TOP + 14}px`,
            display: 'flex',
            flexDirection: 'column',
        }}
    >
        <div style={{ position: 'absolute', left: 0, top: 0, width: '75.5%', height: 6, backgroundColor: K.green }} />
        <div style={{ position: 'absolute', left: '75.5%', right: 0, top: 0, height: 6, backgroundColor: K.orange }} />

        {!cover && (
            <>
                <div style={{ position: 'absolute', left: CI_PAD_X, top: 22 }}>
                    <KitLogo logo={logo} height={26} />
                </div>
                <div style={{ position: 'absolute', right: CI_PAD_X, top: 26, display: 'flex', alignItems: 'baseline', gap: 18 }}>
                    {runningTitle && (
                        <span style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: 0.3, color: K.inkSoft, textTransform: 'uppercase' }}>{runningTitle}</span>
                    )}
                    <span style={{ fontSize: 14.5, fontWeight: 800, color: K.ink }}>{label}</span>
                </div>
                <div style={{ position: 'absolute', left: CI_PAD_X, right: CI_PAD_X, top: 66, height: 1, backgroundColor: K.rule }} />
            </>
        )}

        {children}

        <div style={{ position: 'absolute', left: CI_PAD_X, right: CI_PAD_X, top: FOOTER_TOP, display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 600, color: K.inkSoft }}>
            <span>{footer}</span>
            <span>{period}</span>
        </div>
    </div>
);

export const CiTitle = ({ eyebrow, eyebrowColor = K.blue, title, subtitle, style }) => (
    <div style={{ flexShrink: 0, marginBottom: 20, ...style }}>
        {eyebrow && <p style={{ margin: '0 0 8px', fontSize: 13.5, fontWeight: 800, letterSpacing: 0.4, textTransform: 'uppercase', color: eyebrowColor }}>{eyebrow}</p>}
        <h2 style={{ margin: 0, fontSize: 40, lineHeight: 1.1, fontWeight: 800, letterSpacing: -0.6, color: K.ink }}>{title}</h2>
        {subtitle && <p style={{ margin: '8px 0 0', fontSize: 14.5, lineHeight: 1.4, color: K.inkSoft }}>{subtitle}</p>}
    </div>
);

// ---------------------------------------------------------------------------
// Cards
// ---------------------------------------------------------------------------

const PANEL_TINTS = {
    white: { background: '#FFFFFF', border: K.line },
    green: { background: K.greenTint, border: K.greenEdge },
    cream: { background: K.creamTint, border: K.creamEdge },
    blue: { background: K.blueTint, border: K.blueEdge },
    pale: { background: K.paleBlue, border: K.blueEdge },
    pink: { background: K.pinkTint, border: K.pinkEdge },
    orange: { background: K.orangeTint, border: K.orangeEdge },
};

// A bordered card. `accent` draws the coloured left edge as its own box: html2canvas
// mis-draws a thick single border around a radius.
export const Panel = ({ children, tint = 'white', accent, background, border, style }) => {
    const t = PANEL_TINTS[tint] || PANEL_TINTS.white;
    return (
        <div
            style={{
                position: 'relative',
                backgroundColor: background || t.background,
                border: `1px solid ${border || t.border}`,
                borderRadius: 12,
                padding: accent ? '16px 20px 16px 24px' : '16px 20px',
                boxSizing: 'border-box',
                minWidth: 0,
                overflow: 'hidden',
                ...style,
            }}
        >
            {accent && <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, backgroundColor: accent }} />}
            {children}
        </div>
    );
};

export const PanelLabel = ({ children, color = K.blue, style }) => (
    <p style={{ margin: 0, fontSize: 13, fontWeight: 800, letterSpacing: 0.4, textTransform: 'uppercase', color, ...style }}>{children}</p>
);

export const Pill = ({ children, color = K.muted, background = '#EEF2F7', style }) => (
    <span style={{ display: 'inline-block', padding: '4px 10px', borderRadius: 6, fontSize: 12, fontWeight: 800, letterSpacing: 0.2, color, backgroundColor: background, whiteSpace: 'nowrap', ...style }}>
        {children}
    </span>
);

export const Dot = ({ color, size = 8, style }) => (
    <span style={{ display: 'inline-block', width: size, height: size, borderRadius: size, backgroundColor: color, flexShrink: 0, ...style }} />
);

// ---------------------------------------------------------------------------
// Tables and bars
// ---------------------------------------------------------------------------

// Navy header row. Each column: { label, width | flex, align }.
export const NavyHead = ({ columns, height = 36 }) => (
    <div style={{ display: 'flex', alignItems: 'center', height, padding: '0 16px', backgroundColor: K.navy, flexShrink: 0 }}>
        {columns.map((c) => (
            <span key={c.label} style={{ width: c.width, flex: c.flex, flexShrink: 0, textAlign: c.align || 'left', fontSize: 12, fontWeight: 800, letterSpacing: 0.4, textTransform: 'uppercase', color: '#FFFFFF' }}>
                {c.label}
            </span>
        ))}
    </div>
);

export const CiBar = ({ value, max, color, height = 10 }) => {
    const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
    return (
        <div style={{ width: '100%', height, borderRadius: height, backgroundColor: K.track, overflow: 'hidden' }}>
            {ratio > 0 && <div style={{ width: `${Math.max(ratio * 100, 1.2)}%`, height: '100%', borderRadius: height, backgroundColor: color }} />}
        </div>
    );
};

// Segments side by side, 2px surface gap between fills.
export const SplitBar = ({ segments, height = 22 }) => {
    const visible = segments.filter((s) => s.value > 0);
    return (
        <div style={{ display: 'flex', gap: visible.length > 1 ? 2 : 0, width: '100%', height }}>
            {visible.map((s) => <div key={s.key} style={{ flexGrow: s.value, flexBasis: 0, height: '100%', backgroundColor: s.color }} />)}
        </div>
    );
};

// A score on a centred scale: grows right for positive, left for negative.
export const ScoreBar = ({ value, range, color, height = 12 }) => {
    const half = 50;
    const extent = range > 0 ? Math.min(half, (Math.abs(value || 0) / range) * half) : 0;
    const positive = (value || 0) >= 0;
    return (
        <div style={{ position: 'relative', width: '100%', height }}>
            <div style={{ position: 'absolute', inset: 0, borderRadius: height, backgroundColor: K.track }} />
            {extent > 0 && (
                <div style={{ position: 'absolute', top: 0, bottom: 0, left: `${positive ? half : half - extent}%`, width: `${extent}%`, borderRadius: height, backgroundColor: color }} />
            )}
            <div style={{ position: 'absolute', left: '50%', top: -4, bottom: -4, width: 1, backgroundColor: K.faint }} />
        </div>
    );
};
