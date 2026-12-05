import { DECK_COLORS as C } from './reportTheme';

// The ring chart shared by the three report decks. html2canvas serialises an <svg>
// to an image, so it uses presentation attributes only and carries its label as HTML
// laid over the centre.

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
