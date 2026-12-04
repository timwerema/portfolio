import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react';

/*
 * 3D depth for the public pages, done with CSS transforms only (no WebGL, no 3D library), so it costs
 * almost nothing to download and runs on the phone's graphics chip.
 * Everything here stands still when the visitor's device asks for reduced motion, and the content is
 * complete and readable if JavaScript never runs. Styles live in resources/css/app.css ("3D depth").
 */

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/** Runs `update` once now and then at most once per frame while the page scrolls or resizes. */
function onScrollFrame(update: () => void) {
    let frame = 0;
    const run = () => {
        frame = 0;
        update();
    };
    const queue = () => {
        if (!frame) frame = requestAnimationFrame(run);
    };
    update();
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    return () => {
        cancelAnimationFrame(frame);
        window.removeEventListener('scroll', queue);
        window.removeEventListener('resize', queue);
    };
}

/**
 * Tilts its content like a card held in the hand. With a mouse it leans toward the cursor; on a phone
 * it leans gently as it scrolls past. Give a child the class `tilt-lift` to float it above the rest.
 */
export function Tilt({ children, className = '', max = 6 }: { children: ReactNode; className?: string; max?: number }) {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const el = ref.current;
        if (!el || reduced()) return;
        const set = (rx: number, ry: number) => {
            el.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
            el.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
        };
        if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
            // Touch screens: the angle follows the element's place on screen.
            return onScrollFrame(() => {
                const r = el.getBoundingClientRect();
                if (r.bottom < -80 || r.top > window.innerHeight + 80) return;
                const c = clamp((r.top + r.height / 2) / window.innerHeight - 0.5, -0.6, 0.6);
                set(c * max * 1.6, -max * 0.8 + c * max);
            });
        }
        const rest = () => set(max * 0.3, -max * 0.8);
        let frame = 0;
        const move = (e: PointerEvent) => {
            if (frame) return;
            frame = requestAnimationFrame(() => {
                frame = 0;
                const r = el.getBoundingClientRect();
                set(-((e.clientY - r.top) / r.height - 0.5) * max * 1.4, ((e.clientX - r.left) / r.width - 0.5) * max * 2);
            });
        };
        rest();
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerleave', rest);
        return () => {
            cancelAnimationFrame(frame);
            el.removeEventListener('pointermove', move);
            el.removeEventListener('pointerleave', rest);
        };
    }, [max]);
    return (
        <div ref={ref} className={`tilt ${className}`}>
            <div className="tilt-plane">{children}</div>
        </div>
    );
}

const bar = (w: string, tone = 'bg-rule') => <span className={`${tone} block h-1.5 rounded-full`} style={{ width: w }} />;

/**
 * Three stacked "sheets" of one website (what customers see, the code, the saved bookings) drawn at an
 * angle. They sit close together at first and lift apart as the page scrolls. Decorative: the caption
 * under it says the same thing in words.
 */
export function LayerStack({ className = '' }: { className?: string }) {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        if (reduced()) return el.style.setProperty('--p', '0.7');
        // Starts when the stack is three quarters down the screen (or at once if it loads higher than that).
        const top = el.getBoundingClientRect().top + window.scrollY;
        return onScrollFrame(() => {
            const vh = window.innerHeight;
            const from = Math.max(0, top - vh * 0.75);
            el.style.setProperty('--p', clamp((window.scrollY - from) / (vh * 0.4)).toFixed(3));
        });
    }, []);
    const pane = (i: number, label: string, body: ReactNode) => (
        <div className="layer-pane" style={{ '--i': i } as CSSProperties}>
            <span className="layer-tab font-cond">{label}</span>
            <div className="border-rule flex items-center gap-1 border-b px-2.5 py-2">
                <i className="bg-rule size-1.5 rounded-full" />
                <i className="bg-rule size-1.5 rounded-full" />
                <i className="bg-rule size-1.5 rounded-full" />
            </div>
            <div className="p-3">{body}</div>
        </div>
    );
    return (
        <figure className={className}>
            <div ref={ref} className="layer-stack" aria-hidden="true">
                <div className="layer-stage">
                    {pane(
                        0,
                        '01 Bookings saved',
                        <div className="grid gap-2">
                            {[0, 1, 2, 3].map((r) => (
                                <div key={r} className="border-rule flex items-center gap-2 border-b pb-2">
                                    <span className={`size-1.5 rounded-full ${r === 1 ? 'bg-royal' : 'bg-rule'}`} />
                                    {bar('34%')}
                                    {bar('22%')}
                                    <span className="ml-auto" />
                                    {bar('14%', r === 1 ? 'bg-royal' : 'bg-rule')}
                                </div>
                            ))}
                        </div>,
                    )}
                    {pane(
                        1,
                        '02 Code',
                        <div className="grid gap-2">
                            {['46%', '72%', '58%', '80%', '38%', '64%'].map((w, r) => (
                                <div key={r} className="flex gap-2" style={{ paddingLeft: r % 3 ? 12 : 0 }}>
                                    {bar('12%', 'bg-royal')}
                                    {bar(w)}
                                </div>
                            ))}
                        </div>,
                    )}
                    {pane(
                        2,
                        '03 What customers see',
                        <div className="grid gap-2.5">
                            <div className="flex items-center justify-between">
                                {bar('18%', 'bg-ink')}
                                {bar('36%')}
                            </div>
                            <div className="grid grid-cols-[1.2fr_1fr] gap-2.5">
                                <div className="grid content-start gap-1.5 pt-1">
                                    {bar('92%', 'bg-ink')}
                                    {bar('68%', 'bg-ink')}
                                    {bar('80%')}
                                    <span className="bg-royal mt-1 block h-3 w-[46%] rounded-sm" />
                                </div>
                                <div className="layer-photo rounded-sm" />
                            </div>
                        </div>,
                    )}
                </div>
            </div>
            <figcaption className="font-cond text-ink-muted mt-2">
                One site, three layers: what your customers see, the code underneath, and the bookings and messages it saves for you.
            </figcaption>
        </figure>
    );
}

/** True once the page has loaded on a device that has not asked for reduced motion. */
export function useMotionOk() {
    const [ok, setOk] = useState(false);
    useEffect(() => setOk(!reduced() && CSS.supports('position', 'sticky')), []);
    return ok;
}

/**
 * A short "fly through" scene: the section pins to the screen and each step travels toward the viewer as
 * the page scrolls, like moving a camera down a hallway. Only transforms and opacity change, which phones
 * handle without redrawing the page. Use it only when `useMotionOk()` is true; otherwise show a plain list.
 */
export function FlyThrough({
    steps,
    children,
    footClassName = '',
}: {
    steps: readonly (readonly [string, string, string])[];
    children: ReactNode;
    footClassName?: string;
}) {
    const wrap = useRef<HTMLDivElement>(null);
    const items = useRef<(HTMLLIElement | null)[]>([]);
    const frames = useRef<(HTMLSpanElement | null)[]>([]);
    const meter = useRef<HTMLSpanElement>(null);
    const [at, setAt] = useState(0);
    const n = steps.length;
    const FRAMES = 7;

    useEffect(() => {
        const el = wrap.current;
        if (!el) return;
        // The heading mounts after the page's reveal-on-scroll observer has run, so show it straight away.
        el.querySelectorAll<HTMLElement>('[data-reveal]').forEach((e) => (e.dataset.shown = ''));
        return onScrollFrame(() => {
            const r = el.getBoundingClientRect();
            const vh = window.innerHeight;
            if (r.bottom < 0 || r.top > vh) return;
            const p = clamp(-r.top / Math.max(1, r.height - vh));
            // Which step the camera has reached (1.5 = halfway between steps 2 and 3). The curve makes it
            // linger on each step and move quickly between them, so the text is readable most of the time.
            const raw = clamp((p - 0.04) / 0.9) * (n - 1);
            const f = raw - Math.floor(raw);
            const t = Math.floor(raw) + (f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2);
            const depth = Math.min(900, window.innerWidth * 1.4);
            items.current.forEach((li, i) => {
                if (!li) return;
                const d = i - t; // steps still ahead are positive, steps already passed are negative
                const side = i % 2 ? 1 : -1;
                li.style.transform = `translate3d(${(d * side * 70).toFixed(1)}px, ${(d * 26).toFixed(1)}px, ${(-d * depth).toFixed(1)}px)`;
                li.style.opacity = (d >= 0 ? clamp(1.15 - d * 1.5) : clamp(1 + d * 2.6)).toFixed(3);
                li.style.pointerEvents = Math.abs(d) < 0.3 ? 'auto' : 'none';
            });
            frames.current.forEach((f, i) => {
                if (!f) return;
                const d = i * 0.5 + 0.25 - t;
                f.style.transform = `translate3d(0, 0, ${(-d * depth).toFixed(1)}px)`;
                f.style.opacity = (d >= 0 ? clamp(0.55 - d * 0.3) : clamp(0.55 + d * 4)).toFixed(3);
            });
            if (meter.current) meter.current.style.transform = `scaleX(${(t / (n - 1)).toFixed(3)})`;
            setAt(Math.round(t));
        });
    }, [n]);

    return (
        <div ref={wrap} className="fly" style={{ height: `calc(100svh + ${n * 48}vh)` }}>
            <div className="fly-stage">
                <div className="fly-head">{children}</div>
                <div className="fly-tunnel">
                    {Array.from({ length: FRAMES }, (_, i) => (
                        <span
                            key={i}
                            aria-hidden="true"
                            className="fly-frame"
                            ref={(el) => {
                                frames.current[i] = el;
                            }}
                        />
                    ))}
                    <ol className="fly-steps">
                        {steps.map(([title, text, note], i) => (
                            <li
                                key={title}
                                className="fly-step"
                                ref={(el) => {
                                    items.current[i] = el;
                                }}
                            >
                                <p className="font-cond text-royal flex items-center gap-3">
                                    <span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                                    <span className="text-ink-muted">{note}</span>
                                </p>
                                <h3 className="font-display mt-3 text-3xl sm:text-5xl">{title}</h3>
                                <p className="text-ink-soft mt-3 max-w-lg sm:text-lg">{text}</p>
                            </li>
                        ))}
                    </ol>
                </div>
                <div className={`fly-foot font-cond text-ink-muted ${footClassName}`} aria-hidden="true">
                    <span>
                        {String(at + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}
                    </span>
                    <span className="bg-maple-line relative block h-px flex-1 overflow-hidden">
                        <span ref={meter} className="bg-royal absolute inset-0 origin-left" style={{ transform: 'scaleX(0)' }} />
                    </span>
                    <span style={{ visibility: at === n - 1 ? 'hidden' : 'visible' }}>Keep scrolling</span>
                </div>
            </div>
        </div>
    );
}
