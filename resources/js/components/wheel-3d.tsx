import { type CSSProperties, useEffect, useMemo, useRef } from 'react';

/*
 * A car wheel you can spin with a finger or the mouse. Built from flat pieces placed in 3D with CSS
 * (two drawn faces, plus small strips arranged in a circle for the tread and the inside of the rim),
 * so there is no 3D library to download and it works without WebGL.
 * Drag sideways to turn it; up-and-down swipes still scroll the page. Arrow keys work too.
 * It turns slowly by itself until touched, stops when off screen, and stands still for reduced motion.
 */

const R = 120; // tyre radius in px at size 280
const W = 84; // tyre width
const TREAD = 32; // strips around the tyre
const BARREL = 20; // strips around the inside of the rim
const RIM = 82; // rim radius
const LIGHT = [-0.35, -0.6, 0.72]; // where the light comes from (left, above, in front)

const shade = (hex: string, amt: number) => {
    const n = parseInt(hex.slice(1), 16);
    const c = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
    return `#${[c(n >> 16), c((n >> 8) & 255), c(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};

/** One face of the wheel: tyre wall, rim lip and (on the front) five split spokes with see-through gaps. */
function Face({ rim, front }: { rim: string; front: boolean }) {
    const spokes = [0, 72, 144, 216, 288];
    return (
        <svg viewBox="-120 -120 240 240" width={R * 2} height={R * 2} aria-hidden="true">
            {/* Tyre wall: a ring, so the middle stays open */}
            <path d="M0-120a120 120 0 1 0 0 240a120 120 0 1 0 0-240ZM0-84a84 84 0 1 1 0 168a84 84 0 1 1 0-168Z" fill="#141417" fillRule="evenodd" />
            <circle r="111" fill="none" stroke="#2a2a2f" strokeWidth="1.5" />
            <circle r="96" fill="none" stroke="#1f1f23" strokeWidth="5" />
            <circle r="82" fill="none" stroke={shade(rim, 0.12)} strokeWidth="5" />
            <circle r="78" fill="none" stroke={shade(rim, -0.18)} strokeWidth="3" />
            {front ? (
                <>
                    {spokes.map((a) => (
                        <g key={a} transform={`rotate(${a})`}>
                            <path d="M-13-20 L-9-78 L-2-78 L-3-22Z" fill={rim} />
                            <path d="M13-20 L9-78 L2-78 L3-22Z" fill={shade(rim, -0.1)} />
                            <path d="M-9-78 L-2-78" stroke={shade(rim, 0.25)} strokeWidth="1.5" />
                        </g>
                    ))}
                    <circle r="25" fill={shade(rim, -0.06)} />
                    <circle r="25" fill="none" stroke={shade(rim, 0.2)} strokeWidth="1.5" />
                    {spokes.map((a) => (
                        <circle key={a} r="2.6" cx={17 * Math.sin((a * Math.PI) / 180)} cy={-17 * Math.cos((a * Math.PI) / 180)} fill="#0b0b0d" />
                    ))}
                    <circle r="8.5" fill="#101013" stroke={shade(rim, 0.25)} strokeWidth="1" />
                </>
            ) : (
                <>
                    <circle r="56" fill="#18181b" stroke="#2c2c31" strokeWidth="2" />
                    <circle r="20" fill="#0c0c0e" stroke="#34343a" strokeWidth="1.5" />
                </>
            )}
        </svg>
    );
}

export default function Wheel3D({
    rim = '#b9bcc4',
    caliper = '#d4a838',
    size = 280,
    label = 'Wheel preview. Drag or use the arrow keys to turn it.',
}: {
    rim?: string;
    caliper?: string;
    size?: number;
    label?: string;
}) {
    const scene = useRef<HTMLDivElement>(null);
    const wheel = useRef<HTMLDivElement>(null);
    const strips = useRef<(HTMLSpanElement | null)[]>([]);
    const faces = useRef<(HTMLDivElement | null)[]>([]);
    const scale = size / 280;

    const pieces = useMemo(() => {
        const ring = (count: number, radius: number, width: number, kind: 'tread' | 'barrel') =>
            Array.from({ length: count }, (_, i) => {
                const a = (i / count) * 360;
                const chord = 2 * radius * Math.tan(Math.PI / count) + 0.8;
                return { a, kind, w: chord, h: width, r: radius };
            });
        return [...ring(TREAD, R * Math.cos(Math.PI / TREAD), W, 'tread'), ...ring(BARREL, RIM * Math.cos(Math.PI / BARREL), W - 6, 'barrel')];
    }, []);

    useEffect(() => {
        const el = scene.current;
        const body = wheel.current;
        if (!el || !body) return;
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let ry = -32; // degrees turned around the upright axis
        let vel = 0;
        let auto = !still;
        let dragging = false;
        let visible = true;
        let lastX = 0;
        let frame = 0;
        let lastT = 0;

        const paint = () => {
            body.style.transform = `rotateX(-9deg) rotateY(${ry.toFixed(2)}deg)`;
            el.setAttribute('aria-valuenow', String(Math.round(((ry % 360) + 360) % 360)));
            const y = (ry * Math.PI) / 180;
            const [cx, sx] = [Math.cos((-9 * Math.PI) / 180), Math.sin((-9 * Math.PI) / 180)];
            // Brightness of a surface = how directly it faces the light (its "normal" dotted with the light direction).
            const lit = (nx: number, ny: number, nz: number) => {
                const x1 = nx * Math.cos(y) + nz * Math.sin(y);
                const z1 = -nx * Math.sin(y) + nz * Math.cos(y);
                const y2 = ny * cx - z1 * sx;
                const z2 = ny * sx + z1 * cx;
                return Math.max(0, x1 * LIGHT[0] + y2 * LIGHT[1] + z2 * LIGHT[2]);
            };
            pieces.forEach((p, i) => {
                const s = strips.current[i];
                if (!s) return;
                const t = (p.a * Math.PI) / 180;
                // Tread faces outward; the inside of the rim faces inward.
                const k = p.kind === 'tread' ? 1 : -1;
                s.style.setProperty('--l', lit(k * Math.sin(t), -k * Math.cos(t), 0).toFixed(3));
            });
            faces.current.forEach((f, i) => {
                if (f) f.style.filter = `brightness(${(0.55 + 0.75 * lit(0, 0, i === 0 ? 1 : -1)).toFixed(3)})`;
            });
        };

        const tick = (t: number) => {
            frame = 0;
            const dt = Math.min(48, t - (lastT || t));
            lastT = t;
            if (!dragging) {
                if (Math.abs(vel) > 0.01) {
                    ry += vel * dt;
                    vel *= Math.pow(0.94, dt / 16);
                } else if (auto) ry += dt * 0.014;
            }
            paint();
            if (visible && (auto || dragging || Math.abs(vel) > 0.01)) frame = requestAnimationFrame(tick);
        };
        const wake = () => {
            if (!frame) {
                lastT = 0;
                frame = requestAnimationFrame(tick);
            }
        };

        const down = (e: PointerEvent) => {
            dragging = true;
            auto = false;
            vel = 0;
            lastX = e.clientX;
            el.setPointerCapture(e.pointerId);
            wake();
        };
        const move = (e: PointerEvent) => {
            if (!dragging) return;
            const dx = e.clientX - lastX;
            lastX = e.clientX;
            ry += dx * 0.7;
            vel = dx * 0.012;
        };
        const up = () => {
            if (!dragging) return;
            dragging = false;
            if (still) vel = 0;
            wake();
        };
        const key = (e: KeyboardEvent) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault();
            auto = false;
            ry += e.key === 'ArrowRight' ? 15 : -15;
            paint();
        };
        const io = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            if (visible) wake();
        });

        paint();
        io.observe(el);
        el.addEventListener('pointerdown', down);
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
        el.addEventListener('keydown', key);
        return () => {
            cancelAnimationFrame(frame);
            io.disconnect();
            el.removeEventListener('pointerdown', down);
            el.removeEventListener('pointermove', move);
            el.removeEventListener('pointerup', up);
            el.removeEventListener('pointercancel', up);
            el.removeEventListener('keydown', key);
        };
    }, [pieces]);

    const centre: CSSProperties = { position: 'absolute', left: '50%', top: '50%' };
    const face = (z: number): CSSProperties => ({ ...centre, width: R * 2, height: R * 2, margin: -R, transform: `translateZ(${z}px)` });
    const barrel = shade(rim, -0.22);

    return (
        <div
            ref={scene}
            role="slider"
            tabIndex={0}
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={360}
            aria-valuenow={328}
            aria-valuetext="Turn with the left and right arrow keys"
            style={{
                width: size,
                height: size,
                perspective: 900,
                touchAction: 'pan-y',
                cursor: 'grab',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                position: 'relative',
            }}
        >
            <div style={{ ...centre, width: 0, height: 0, transform: `scale(${scale})`, transformStyle: 'preserve-3d' }}>
                <div ref={wheel} style={{ ...centre, transformStyle: 'preserve-3d', transform: 'rotateX(-9deg) rotateY(-32deg)' }}>
                    {pieces.map((p, i) => (
                        <span
                            key={`${p.kind}${i}`}
                            ref={(el) => {
                                strips.current[i] = el;
                            }}
                            style={
                                {
                                    ...centre,
                                    '--l': 0.4,
                                    width: p.w,
                                    height: p.h,
                                    marginLeft: -p.w / 2,
                                    marginTop: -p.h / 2,
                                    transform: `rotateZ(${p.a}deg) translateY(${-p.r}px) rotateX(90deg)`,
                                    backgroundColor:
                                        p.kind === 'tread'
                                            ? 'hsl(240 4% calc(4% + var(--l) * 17%))'
                                            : `color-mix(in srgb, ${barrel} calc(35% + var(--l) * 65%), #000)`,
                                    backgroundImage:
                                        p.kind === 'tread'
                                            ? 'linear-gradient(180deg, transparent 0 8%, rgb(0 0 0 / .55) 8% 11%, transparent 11% 30%, rgb(0 0 0 / .6) 30% 34%, transparent 34% 66%, rgb(0 0 0 / .6) 66% 70%, transparent 70% 89%, rgb(0 0 0 / .55) 89% 92%, transparent 92%), linear-gradient(90deg, transparent 0 42%, rgb(0 0 0 / .35) 42% 58%, transparent 58%)'
                                            : undefined,
                                } as CSSProperties
                            }
                        />
                    ))}
                    {/* Brake disc and caliper, seen through the spokes */}
                    <div style={face(4)}>
                        <svg viewBox="-120 -120 240 240" width={R * 2} height={R * 2} aria-hidden="true">
                            <circle r="60" fill="#3a3b40" />
                            <circle r="60" fill="none" stroke="#55565c" strokeWidth="2" />
                            <circle r="44" fill="none" stroke="#2c2d31" strokeWidth="1" />
                            <circle r="24" fill="#1a1a1d" />
                            <path d="M-38-52 A64 64 0 0 1 38-52 L27-37 A46 46 0 0 0 -27-37Z" fill={caliper} transform="rotate(62)" />
                        </svg>
                    </div>
                    <div
                        ref={(el) => {
                            faces.current[1] = el;
                        }}
                        style={{ ...face(-W / 2), transform: `translateZ(${-W / 2}px) rotateY(180deg)` }}
                    >
                        <Face rim={rim} front={false} />
                    </div>
                    <div
                        ref={(el) => {
                            faces.current[0] = el;
                        }}
                        style={face(W / 2)}
                    >
                        <Face rim={rim} front />
                    </div>
                </div>
            </div>
        </div>
    );
}
