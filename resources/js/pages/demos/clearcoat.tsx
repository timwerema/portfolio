import '@fontsource-variable/outfit/wght';
import '@fontsource/cormorant-garamond/500';
import '@fontsource/cormorant-garamond/500-italic';
import '@fontsource/cormorant-garamond/600';
import '@fontsource/cormorant-garamond/700';

import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import Wheel3D from '@/components/wheel-3d';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, Check, ChevronDown, CircleCheck, ClipboardList, MapPin, Plus, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { type FormEvent, useId, useMemo, useState } from 'react';

/*
 * DEMO SITE for a fictional business ("Clearcoat", ceramic / PPF / wraps, Dallas-Fort Worth).
 * Chrome-luxury design: layered blacks, chrome wordmark, serif + sans.
 * Wrap visualizer, filterable work log and a quote list. The quote form is
 * simulated: nothing is sent. No real reviews, photos or customers.
 */

const C = {
    black: '#050507',
    dark: '#0b0b0f',
    dark2: '#111116',
    dark3: '#18181e',
    line: 'rgba(255,255,255,0.08)',
    lineStrong: 'rgba(255,255,255,0.16)',
    text: '#ececf0',
    muted: '#a4a4ae',
    gold: '#d4a838',
};
const serif = { fontFamily: "'Cormorant Garamond', Georgia, serif" };

const CSS = `
.cc-chrome{background:linear-gradient(110deg,#8c8c95 0%,#f4f4f7 22%,#9b9ba4 38%,#ffffff 50%,#8f8f98 62%,#e9e9ee 80%,#8c8c95 100%);background-size:250% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:cc-sweep 6s linear infinite}
@keyframes cc-sweep{0%{background-position:100% 0}100%{background-position:-150% 0}}
.cc-hero-car{animation:cc-drive 1.6s cubic-bezier(.2,.7,.2,1) both}
@keyframes cc-drive{from{opacity:0;transform:translateX(-4%) scale(1.04)}to{opacity:1;transform:none}}
@media (min-width:1024px){.cc-hero-car{-webkit-mask-image:linear-gradient(90deg,transparent,#000 30%,#000 90%,transparent),linear-gradient(180deg,transparent,#000 22%,#000 88%,transparent);-webkit-mask-composite:source-in;mask-image:linear-gradient(90deg,transparent,#000 30%,#000 90%,transparent),linear-gradient(180deg,transparent,#000 22%,#000 88%,transparent);mask-composite:intersect}}
@media (prefers-reduced-motion:reduce){.cc-hero-car{animation:none}}
.cc-sheen{animation:cc-sheen 5s ease-in-out infinite}
@keyframes cc-sheen{0%,60%{transform:translateX(-120%) skewX(-20deg)}100%{transform:translateX(220%) skewX(-20deg)}}
@media (prefers-reduced-motion:reduce){.cc-chrome,.cc-sheen{animation:none}}
`;

// ---------------------------------------------------------------- services & pricing
type Size = 'Sedan / coupe' | 'SUV' | 'Truck' | 'Exotic';
const SIZE_FACTOR: Record<Size, number> = { 'Sedan / coupe': 1, SUV: 1.2, Truck: 1.25, Exotic: 1.4 };

const SERVICES = [
    {
        id: 'ceramic',
        name: 'Ceramic coating',
        tag: '01',
        blurb: 'A hard, glassy layer bonded to your paint. Water beads off, dirt rinses away and the gloss lasts for years.',
        options: [
            { id: 'ceramic-2', label: '2-year coating + one-step polish', price: 699, time: '1 day' },
            { id: 'ceramic-5', label: '5-year coating + paint correction', price: 1199, time: '2 days' },
        ],
    },
    {
        id: 'ppf',
        name: 'Paint protection film',
        tag: '02',
        blurb: 'Clear, self-healing film that takes the rock chips and scratches so your paint does not. Nearly invisible.',
        options: [
            { id: 'ppf-front', label: 'Front end: bumper, hood, fenders, mirrors', price: 1499, time: '1–2 days' },
            { id: 'ppf-full', label: 'Full body', price: 5500, time: '4–5 days' },
        ],
    },
    {
        id: 'wrap',
        name: 'Colour wraps',
        tag: '03',
        blurb: 'Change the colour and finish without touching the paint, and peel it off when you want a change. Try it below.',
        options: [
            { id: 'wrap-roof', label: 'Roof wrap', price: 450, time: '½ day' },
            { id: 'wrap-chrome-delete', label: 'Chrome delete (trim and badges)', price: 650, time: '1 day' },
            { id: 'wrap-full', label: 'Full colour change', price: 3200, time: '4–5 days' },
        ],
    },
    {
        id: 'detail',
        name: 'Detailing',
        tag: '04',
        blurb: 'Hand wash, decontamination, interior deep clean. The right prep before any coating, or a reset on its own.',
        options: [
            { id: 'detail-signature', label: 'Signature detail (inside & out)', price: 179, time: '3 hrs' },
            { id: 'detail-interior', label: 'Interior deep clean & steam', price: 149, time: '3 hrs' },
        ],
    },
];

// ---------------------------------------------------------------- wrap visualizer
type Finish = 'Gloss' | 'Satin' | 'Matte' | 'Chrome';
const WRAP_COLOURS = [
    { name: 'Satin Black', hex: '#1b1b1f' },
    { name: 'Nardo Grey', hex: '#7c7f84' },
    { name: 'Midnight Purple', hex: '#3b2257' },
    { name: 'Racing Green', hex: '#1f4a36' },
    { name: 'Deep Blue', hex: '#183a7a' },
    { name: 'Candy Red', hex: '#9b1424' },
    { name: 'Desert Sand', hex: '#b59a74' },
    { name: 'Gold', hex: '#b8892c' },
];
const COVERAGE = [
    { id: 'full', label: 'Full wrap', price: 3200 },
    { id: 'roof', label: 'Roof only', price: 450 },
    { id: 'accents', label: 'Accents (mirrors, roof, trim)', price: 900 },
] as const;
type Coverage = (typeof COVERAGE)[number]['id'];

const shade = (hex: string, amt: number) => {
    const n = parseInt(hex.slice(1), 16);
    const c = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
    return `#${[c(n >> 16), c((n >> 8) & 255), c(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};

type Body = 'coupe' | 'suv' | 'truck';

// Wheel studio: finishes shown on the spinnable 3D wheel (demo prices, like the rest of this page).
const WHEEL_FINISHES = [
    { name: 'Brushed Silver', hex: '#b9bcc4' },
    { name: 'Gloss Black', hex: '#2a2a30' },
    { name: 'Gunmetal', hex: '#62656f' },
    { name: 'Satin Bronze', hex: '#94714a' },
    { name: 'Gold', hex: '#b8892c' },
];
const CALIPERS = [
    { name: 'Gold', hex: '#d4a838' },
    { name: 'Red', hex: '#c22d2d' },
    { name: 'Blue', hex: '#2f6fd0' },
    { name: 'Black', hex: '#1c1c20' },
];
const WHEEL_PRICE = 640;
const CALIPER_PRICE = 380;

/** Side-profile outlines. Wheels sit at the same spots so every body shares the same rig. */
const SHAPES: Record<
    Body,
    { body: string; roof: string; glass: string[]; pillars: string; lines: string; mirror: string; trim: string; wheelR: number }
> = {
    coupe: {
        body: 'M36 168 C 54 164, 82 146, 132 136 L 236 92 C 268 80, 330 74, 388 76 C 440 78, 478 96, 516 122 L 588 136 C 608 140, 618 152, 614 168 L 608 180 L 36 180 Z',
        roof: 'M246 96 C 276 84, 330 79, 384 80 C 426 82, 456 96, 486 116 L 258 118 Z',
        glass: ['M262 100 L 302 88 C 340 82, 378 84, 404 90 L 452 116 L 270 118 Z'],
        pillars: 'M356 84 L 362 118',
        lines: 'M120 150 C 260 132, 430 128, 590 146 M300 120 L 296 176 M 430 120 L 438 172',
        mirror: 'M462 116 l 18 -4 l 2 10 z',
        trim: 'M40 166 h 36 M 586 150 h 24',
        wheelR: 36,
    },
    suv: {
        body: 'M34 172 C 38 150, 60 136, 104 132 L 168 128 L 214 80 C 222 72, 234 68, 252 68 L 476 68 C 494 68, 504 74, 512 86 L 548 126 L 594 132 C 612 136, 618 150, 614 172 L 608 182 L 34 182 Z',
        roof: 'M222 76 C 230 70, 240 68, 254 68 L 474 68 C 490 68, 500 74, 506 82 L 230 82 Z',
        glass: ['M224 86 L 236 76 L 344 76 L 344 124 L 180 126 Z', 'M356 76 L 470 76 C 482 76, 490 80, 496 88 L 528 124 L 356 124 Z'],
        pillars: 'M350 72 L 350 126',
        lines: 'M110 150 L 600 150 M350 126 L 350 178',
        mirror: 'M520 126 l 16 -6 l 2 12 z',
        trim: 'M36 168 h 30 M 588 146 h 24 M 230 72 h 270',
        wheelR: 40,
    },
    truck: {
        body: 'M34 172 C 40 152, 62 140, 100 136 L 196 132 L 232 84 C 240 74, 252 70, 268 70 L 368 70 C 382 70, 388 78, 390 92 L 394 132 L 606 132 L 610 172 L 606 182 L 34 182 Z',
        roof: 'M240 78 C 246 72, 256 70, 268 70 L 368 70 C 378 70, 384 74, 386 80 L 244 82 Z',
        glass: ['M244 90 L 256 80 L 300 80 L 300 126 L 218 128 Z', 'M310 80 L 370 80 C 378 80, 382 84, 383 92 L 386 126 L 310 126 Z'],
        pillars: 'M305 76 L 305 128',
        lines: 'M104 150 L 392 150 M394 132 L 394 182 M400 140 L 600 140',
        mirror: 'M210 128 l -16 -6 l -2 12 z',
        trim: 'M36 168 h 30 M 394 132 h 212',
        wheelR: 40,
    },
};

/** Side-profile vehicle. Body colour/finish apply to the wrapped panels per coverage. */
function Car({
    colour,
    finish,
    coverage = 'full',
    body = 'coupe',
    base = '#2a2a31',
    sheen = true,
}: {
    colour: string;
    finish: Finish;
    coverage?: Coverage;
    body?: Body;
    base?: string;
    sheen?: boolean;
}) {
    const id = useId().replace(/:/g, '');
    const shape = SHAPES[body];
    const bodyFill = coverage === 'full' ? `url(#body-${id})` : base;
    const roofFill = coverage === 'full' || coverage === 'roof' || coverage === 'accents' ? `url(#body-${id})` : base;
    const accent = coverage === 'accents' ? `url(#body-${id})` : '#0d0d10';
    const stops =
        finish === 'Chrome'
            ? [shade(colour, 0.45), shade(colour, -0.15), shade(colour, 0.55), shade(colour, -0.25), shade(colour, 0.3)]
            : finish === 'Gloss'
              ? [shade(colour, 0.22), colour, colour, shade(colour, -0.12), shade(colour, -0.2)]
              : finish === 'Satin'
                ? [shade(colour, 0.1), colour, colour, colour, shade(colour, -0.1)]
                : [colour, colour, colour, colour, shade(colour, -0.05)];
    const label = body === 'coupe' ? 'Coupe' : body === 'suv' ? 'SUV' : 'Pickup truck';
    return (
        <svg viewBox="0 0 640 230" className="h-auto w-full" role="img" aria-label={`${label} with ${finish.toLowerCase()} wrap`}>
            <defs>
                <linearGradient id={`body-${id}`} x1="0" y1="0" x2="0" y2="1">
                    {stops.map((s, i) => (
                        <stop key={i} offset={`${i * 25}%`} stopColor={s} />
                    ))}
                </linearGradient>
                <linearGradient id={`glass-${id}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#3a3f4a" />
                    <stop offset="100%" stopColor="#0e1015" />
                </linearGradient>
                <clipPath id={`clip-${id}`}>
                    <path d={shape.body} />
                </clipPath>
            </defs>
            <ellipse cx="322" cy="200" rx="300" ry="14" fill="#000" opacity=".55" />
            <path d={shape.body} fill={bodyFill} />
            <path d={shape.roof} fill={roofFill} />
            {shape.glass.map((g) => (
                <path key={g} d={g} fill={`url(#glass-${id})`} />
            ))}
            <path d={shape.pillars} stroke={roofFill} strokeWidth="6" />
            <path d={shape.lines} fill="none" stroke="#000" strokeOpacity=".28" strokeWidth="2.5" />
            <path d={shape.mirror} fill={accent} />
            <path d={shape.trim} stroke={accent} strokeWidth="6" strokeLinecap="round" />
            {sheen && finish !== 'Matte' && (
                <g clipPath={`url(#clip-${id})`}>
                    <rect
                        className="cc-sheen"
                        x="0"
                        y="60"
                        width="90"
                        height="140"
                        fill="#fff"
                        opacity={finish === 'Chrome' ? 0.35 : finish === 'Gloss' ? 0.18 : 0.08}
                    />
                </g>
            )}
            {[160, 500].map((x) => (
                <g key={x}>
                    <circle cx={x} cy="180" r={shape.wheelR} fill="#060608" />
                    <circle cx={x} cy="180" r={shape.wheelR - 12} fill="#2c2c33" stroke="#9a9aa3" strokeWidth="2" />
                    {[0, 72, 144, 216, 288].map((a) => (
                        <path
                            key={a}
                            d={`M${x} 180 L ${x + (shape.wheelR - 14) * Math.cos((a * Math.PI) / 180)} ${180 + (shape.wheelR - 14) * Math.sin((a * Math.PI) / 180)}`}
                            stroke="#b7b7c0"
                            strokeWidth="4"
                            strokeLinecap="round"
                        />
                    ))}
                    <circle cx={x} cy="180" r="5" fill="#d0d0d6" />
                </g>
            ))}
        </svg>
    );
}

// ---------------------------------------------------------------- photos (Wikimedia Commons, free licences; credited in the footer)
const PHOTO = (name: string) => `/images/demos/clearcoat/${name}.webp`;
const PHOTO_CREDITS = [
    {
        file: 'model-y',
        title: 'Tesla Model Y 1X7A6211',
        artist: 'Alexander Migl',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
        page: 'https://commons.wikimedia.org/wiki/File:Tesla_Model_Y_1X7A6211.jpg',
    },
    {
        file: 'm4',
        title: '2024 BMW M4 (G82) Competition IMG 9367',
        artist: 'Alexander-93',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
        page: 'https://commons.wikimedia.org/wiki/File:2024_BMW_M4_(G82)_Competition_IMG_9367.jpg',
    },
    {
        file: 'f150',
        title: '2021 Ford F-150 Raptor',
        artist: 'HJUdall',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
        page: 'https://commons.wikimedia.org/wiki/File:2021_Ford_F-150_Raptor.jpg',
    },
    {
        file: '911',
        title: 'Porsche 992 GT3 with touring package 1X7A1548',
        artist: 'Alexander-93',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
        page: 'https://commons.wikimedia.org/wiki/File:Porsche_992_GT3_with_touring_package_1X7A1548.jpg',
    },
    {
        file: 'accord',
        title: '2023 Honda Accord front view',
        artist: 'deathpallie325',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
        page: 'https://commons.wikimedia.org/wiki/File:2023_Honda_Accord_front_view.jpg',
    },
    {
        file: 'challenger',
        title: 'Dodge Challenger SRT8 (2011)-20180909-RM-171447',
        artist: 'Ermell',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
        page: 'https://commons.wikimedia.org/wiki/File:Dodge_Challenger_SRT8_(2011)-20180909-RM-171447.jpg',
    },
    {
        file: 'rrsport',
        title: 'LAND ROVER RANGE ROVER SPORT (L494) China (10)',
        artist: 'Dinkun Chen',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
        page: 'https://commons.wikimedia.org/wiki/File:LAND_ROVER_RANGE_ROVER_SPORT_(L494)_China_(10).jpg',
    },
    {
        file: 'tacoma',
        title: 'BakFlip G2 Toyota Tacoma TRD 4X4',
        artist: 'Esskay840',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
        page: 'https://commons.wikimedia.org/wiki/File:BakFlip_G2_Toyota_Tacoma_TRD_4X4.jpg',
    },
    {
        file: 'c63',
        title: 'AMG C63 Rear',
        artist: 'MrWalkr',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
        page: 'https://commons.wikimedia.org/wiki/File:AMG_C63_Rear.jpg',
    },
    {
        file: 'corvette',
        title: 'Chevrolet Corvette C8 Bahrain 2021',
        artist: 'Mohammed Hamad',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
        page: 'https://commons.wikimedia.org/wiki/File:Chevrolet_Corvette_C8_Bahrain_2021.jpg',
    },
    {
        file: 'ferrari',
        title: 'Ferrari 488 Pista Blue',
        artist: 'Calreyn88',
        license: 'CC BY 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by/4.0',
        page: 'https://commons.wikimedia.org/wiki/File:Ferrari_488_Pista_Blue.jpg',
        changes: 'cropped, darkened, badges and background signs blurred',
    },
];

// ---------------------------------------------------------------- work log (sample jobs, fictional)
const JOBS = [
    {
        car: '2023 Tesla Model Y',
        photo: 'model-y',
        type: 'SUV',
        service: 'PPF',
        detail: 'Front-end PPF + ceramic on wheels',
        colour: '#d9d9de',
        finish: 'Gloss' as Finish,
        city: 'Frisco',
    },
    {
        car: '2024 BMW M4',
        photo: 'm4',
        type: 'Exotic',
        service: 'Wrap',
        detail: 'Full wrap, Satin Nardo Grey',
        colour: '#7c7f84',
        finish: 'Satin' as Finish,
        city: 'Dallas',
    },
    {
        car: '2021 Ford F-150 Raptor',
        photo: 'f150',
        type: 'Truck',
        service: 'Ceramic',
        detail: '5-year ceramic + paint correction',
        colour: '#152a4d',
        finish: 'Gloss' as Finish,
        city: 'Plano',
    },
    {
        car: '2023 Porsche 911 GT3',
        photo: '911',
        type: 'Exotic',
        service: 'PPF',
        detail: 'Full-body PPF, matte finish film',
        colour: '#c9c9cd',
        finish: 'Matte' as Finish,
        city: 'Highland Park',
    },
    {
        car: '2023 Honda Accord',
        photo: 'accord',
        type: 'Sedan',
        service: 'Detail',
        detail: 'Signature detail + interior steam',
        colour: '#2b2f36',
        finish: 'Gloss' as Finish,
        city: 'Irving',
    },
    {
        car: '2019 Dodge Challenger',
        photo: 'challenger',
        type: 'Sedan',
        service: 'Wrap',
        detail: 'Paint correction + 5-year ceramic',
        colour: '#b3121b',
        finish: 'Gloss' as Finish,
        city: 'Arlington',
    },
    {
        car: '2021 Range Rover Sport',
        photo: 'rrsport',
        type: 'SUV',
        service: 'Wrap',
        detail: 'Chrome delete + roof in gloss black',
        colour: '#55575b',
        finish: 'Gloss' as Finish,
        city: 'Southlake',
    },
    {
        car: '2022 Toyota Tacoma',
        photo: 'tacoma',
        type: 'Truck',
        service: 'Detail',
        detail: 'Interior deep clean after a lake weekend',
        colour: '#9b1c1c',
        finish: 'Satin' as Finish,
        city: 'Fort Worth',
    },
    {
        car: '2020 Mercedes-AMG C63',
        photo: 'c63',
        type: 'Sedan',
        service: 'Ceramic',
        detail: '2-year ceramic + one-step polish',
        colour: '#1b1b1f',
        finish: 'Gloss' as Finish,
        city: 'Dallas',
    },
    {
        car: '2021 Chevrolet Corvette',
        photo: 'corvette',
        type: 'Exotic',
        service: 'Wrap',
        detail: 'Front-end PPF + ceramic',
        colour: '#c4c6cb',
        finish: 'Chrome' as Finish,
        city: 'Plano',
    },
];
const JOB_SERVICES = ['All', 'Ceramic', 'PPF', 'Wrap', 'Detail'];
const JOB_TYPES = ['All', 'Sedan', 'SUV', 'Truck', 'Exotic'];

const POLICIES = [
    ['Deposit', '20% to book. It comes off your final bill.'],
    ['Prep', 'Cars arrive washed for PPF and wraps; we handle the decontamination.'],
    ['Weather', 'Mobile jobs move for free if rain is forecast. We text you the day before.'],
    ['Changes', 'Reschedule or cancel free up to 48 hours before your slot.'],
    ['Warranty', 'Films and coatings are covered by the manufacturer warranty; we register it for you.'],
    ['Aftercare', 'Every job comes with a care guide and a free check-up after 30 days.'],
];
const CITIES = ['Dallas', 'Plano', 'Frisco', 'Irving', 'Arlington', 'Fort Worth', 'Southlake', 'Highland Park'];

type QuoteItem = { id: string; label: string; price: number };

export default function ClearcoatDemo() {
    // visualizer
    const [wrapColour, setWrapColour] = useState(WRAP_COLOURS[2]);
    const [finish, setFinish] = useState<Finish>('Satin');
    const [coverage, setCoverage] = useState<Coverage>('full');
    const [body, setBody] = useState<Body>('coupe');
    // wheel studio
    const [wheelFinish, setWheelFinish] = useState(WHEEL_FINISHES[0]);
    const [caliper, setCaliper] = useState(CALIPERS[0]);
    // work log
    const [svc, setSvc] = useState('All');
    const [vtype, setVtype] = useState('All');
    const [query, setQuery] = useState('');
    const [showAll, setShowAll] = useState(false);
    // quote
    const [quote, setQuote] = useState<QuoteItem[]>([]);
    const [quoteOpen, setQuoteOpen] = useState(false);
    const [size, setSize] = useState<Size>('Sedan / coupe');
    const [sent, setSent] = useState(false);
    const [vehicle, setVehicle] = useState('');

    const coverageInfo = COVERAGE.find((c) => c.id === coverage)!;
    const bodyFactor = body === 'coupe' ? 1 : body === 'suv' ? 1.2 : 1.25;
    const wrapBase = coverageInfo.price + (finish === 'Chrome' ? (coverage === 'full' ? 2400 : 300) : 0);
    const wrapPrice = Math.round(wrapBase * bodyFactor); // shown in the visualizer for the chosen vehicle

    const inQuote = (id: string) => quote.some((q) => q.id === id);
    const wheelLabel = `Wheels: ${wheelFinish.name}, ${caliper.name} calipers (set of 4)`;
    const toggle = (item: QuoteItem) => setQuote((q) => (q.some((x) => x.id === item.id) ? q.filter((x) => x.id !== item.id) : [...q, item]));
    const wheelsAdded = quote.some((x) => x.id === 'wheels' && x.label === wheelLabel);
    const toggleWheels = () => {
        const item = { id: 'wheels', label: wheelLabel, price: WHEEL_PRICE + CALIPER_PRICE };
        setQuote((q) => [...q.filter((x) => x.id !== 'wheels'), ...(wheelsAdded ? [] : [item])]);
        setSent(false);
    };
    const addWrap = () => {
        const item = {
            id: `wrap-vis-${wrapColour.name}-${finish}-${coverage}`,
            label: `${coverageInfo.label}: ${finish} ${wrapColour.name}`,
            price: wrapBase, // the quote drawer applies the vehicle-size factor
        };
        if (body !== 'coupe') setSize(body === 'suv' ? 'SUV' : 'Truck');
        setQuote((q) => [...q.filter((x) => !x.id.startsWith('wrap-vis-')), item]);
        setSent(false);
        setQuoteOpen(true);
    };

    const factor = SIZE_FACTOR[size];
    const estimate = Math.round(quote.reduce((s, q) => s + q.price, 0) * factor);

    const jobs = useMemo(() => {
        const q = query.trim().toLowerCase();
        return JOBS.filter(
            (j) =>
                (svc === 'All' || j.service === svc) &&
                (vtype === 'All' || j.type === vtype) &&
                (!q || `${j.car} ${j.detail} ${j.city}`.toLowerCase().includes(q)),
        );
    }, [svc, vtype, query]);
    const visible = showAll ? jobs : jobs.slice(0, 5);

    const submit = (e: FormEvent) => {
        e.preventDefault();
        setSent(true);
    };

    const chip = (active: boolean) =>
        `inline-flex min-h-10 items-center rounded-full border px-4 text-sm tracking-wide transition-colors ${active ? 'border-white bg-white text-black' : 'border-white/15 text-[#a4a4ae] hover:border-white/40 hover:text-white'}`;
    const btnLight =
        'inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-7 text-sm font-semibold tracking-[0.12em] text-black uppercase transition hover:bg-[#d8d8de]';
    const btnGhost =
        'inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/25 px-7 text-sm font-semibold tracking-[0.12em] uppercase transition hover:border-white';
    const eyebrow = 'text-xs font-medium tracking-[0.35em] uppercase';

    return (
        <>
            <Head title="Clearcoat (demo site)">
                <meta name="robots" content="noindex, nofollow" />
            </Head>
            <style>{CSS}</style>

            <div className="min-h-screen" style={{ background: C.black, color: C.text, fontFamily: "'Outfit Variable', system-ui, sans-serif" }}>
                {/* Demo banner */}
                <div className="border-b text-sm" style={{ borderColor: C.line, background: C.dark2, color: C.muted }}>
                    <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-2.5 sm:px-8">
                        <p>Demo site for a fictional business, designed &amp; built by Timasi Werema.</p>
                        <Link href="/#work" className="inline-flex min-h-8 items-center gap-1 text-white underline underline-offset-4">
                            <ArrowLeft className="size-4" /> Back to portfolio
                        </Link>
                    </div>
                </div>

                {/* Nav */}
                <header className="sticky top-0 z-30 border-b backdrop-blur-md" style={{ borderColor: C.line, background: 'rgba(5,5,7,0.78)' }}>
                    <nav className="mx-auto flex max-w-[1240px] items-center justify-between gap-3 px-4 py-4 sm:gap-4 sm:px-8">
                        <a
                            href="#top"
                            className="cc-chrome text-lg font-bold tracking-[0.18em] min-[380px]:text-2xl min-[380px]:tracking-[0.3em]"
                            style={serif}
                        >
                            CLEARCOAT
                        </a>
                        <div className="flex shrink-0 items-center gap-6 text-xs font-medium tracking-[0.25em] uppercase" style={{ color: C.muted }}>
                            <a href="#services" className="hidden py-2 hover:text-white md:inline">
                                Services
                            </a>
                            <a href="#visualizer" className="hidden py-2 hover:text-white md:inline">
                                Visualizer
                            </a>
                            <a href="#wheels" className="hidden py-2 hover:text-white lg:inline">
                                Wheels
                            </a>
                            <a href="#work" className="hidden py-2 hover:text-white md:inline">
                                Work
                            </a>
                            <a href="#good-to-know" className="hidden py-2 hover:text-white lg:inline">
                                Good to know
                            </a>
                            <button
                                type="button"
                                onClick={() => setQuoteOpen(true)}
                                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 px-4 text-white"
                            >
                                <ClipboardList className="size-4" /> Quote
                                {quote.length > 0 && (
                                    <span
                                        className="flex size-5 items-center justify-center rounded-full text-[11px] text-black"
                                        style={{ background: C.gold }}
                                    >
                                        {quote.length}
                                    </span>
                                )}
                            </button>
                        </div>
                    </nav>
                </header>

                <main id="top">
                    {/* Hero: the car sits behind the headline and fades into black on the left, where the text is. */}
                    <section className="relative isolate overflow-hidden border-b" style={{ borderColor: C.line, background: C.black }}>
                        <img
                            src={PHOTO('ferrari')}
                            alt="Blue supercar with white racing stripes, front three-quarter view"
                            className="cc-hero-car absolute inset-0 -z-10 h-full w-full object-cover object-[70%_60%] lg:inset-auto lg:right-0 lg:bottom-[60px] lg:h-auto lg:w-[64%] lg:max-w-[980px]"
                            fetchPriority="high"
                        />
                        <div
                            aria-hidden="true"
                            className="absolute inset-0 -z-10"
                            style={{
                                background: `linear-gradient(90deg, ${C.black} 0%, ${C.black} 28%, rgba(5,5,7,0.7) 46%, rgba(5,5,7,0.15) 72%, transparent 100%), linear-gradient(0deg, ${C.black} 0%, transparent 25%)`,
                            }}
                        />
                        {/* On phones the text sits right on the photo, so dim it more there. */}
                        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-black/55 lg:hidden" />
                        <div className="mx-auto max-w-[1240px] px-5 pt-20 pb-28 sm:px-8 lg:pt-32 lg:pb-40">
                            <div className="max-w-[640px]">
                                <p className={eyebrow} style={{ color: C.gold }}>
                                    Ceramic · PPF · Wraps — Dallas–Fort Worth
                                </p>
                                <h1 className="mt-5 text-[52px] leading-[0.95] font-medium sm:text-7xl lg:text-[96px]" style={serif}>
                                    Protection that
                                    <br />
                                    <em className="cc-chrome font-semibold not-italic">looks like art.</em>
                                </h1>
                                <p className="mt-6 max-w-lg text-lg font-light" style={{ color: C.muted }}>
                                    Studio-grade coatings, paint protection film and colour-change wraps — in our Dallas studio or at your driveway.
                                </p>
                                <div className="mt-9 flex flex-wrap gap-3">
                                    <a href="#services" className={btnLight}>
                                        Build your quote <ArrowRight className="size-4" />
                                    </a>
                                    <a href="#visualizer" className={btnGhost}>
                                        Try the wrap visualizer
                                    </a>
                                </div>
                            </div>
                        </div>
                        <p
                            className="mx-auto max-w-[1240px] px-5 pb-3 text-xs sm:px-8 lg:absolute lg:right-8 lg:bottom-20 lg:p-0"
                            style={{ color: C.muted }}
                        >
                            Sample photo, credited below.
                        </p>
                        <ul
                            className="mx-auto flex max-w-[1240px] flex-wrap gap-x-10 gap-y-3 border-t px-5 py-6 text-sm sm:px-8"
                            style={{ borderColor: C.line, color: C.muted }}
                        >
                            {['Studio or mobile', 'Manufacturer-warrantied films', 'Fully insured', 'Text updates on every job'].map((t) => (
                                <li key={t} className="flex items-center gap-2">
                                    <ShieldCheck className="size-4" style={{ color: C.gold }} /> {t}
                                </li>
                            ))}
                        </ul>
                    </section>

                    {/* Services */}
                    <section id="services" className="scroll-mt-20" style={{ background: C.dark }}>
                        <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8">
                            <p className={eyebrow} style={{ color: C.muted }}>
                                Services
                            </p>
                            <h2 className="mt-3 text-5xl font-medium sm:text-6xl" style={serif}>
                                Choose your protection
                            </h2>
                            <p className="mt-3 max-w-xl" style={{ color: C.muted }}>
                                Add anything to your quote. Prices are starting points for a sedan; your final quote adjusts for vehicle size and
                                condition.
                            </p>
                            <div className="mt-10 border-t" style={{ borderColor: C.lineStrong }}>
                                {SERVICES.map((s) => (
                                    <article key={s.id} className="flex flex-wrap gap-x-12 gap-y-5 border-b py-10" style={{ borderColor: C.line }}>
                                        <div className="min-w-0 flex-[1_1_320px]">
                                            <p className="text-sm tracking-[0.3em]" style={{ color: C.gold }}>
                                                {s.tag}
                                            </p>
                                            <h3 className="mt-1 text-4xl font-semibold" style={serif}>
                                                {s.name}
                                            </h3>
                                            <p className="mt-3 max-w-md font-light" style={{ color: C.muted }}>
                                                {s.blurb}
                                            </p>
                                        </div>
                                        <ul className="min-w-0 flex-[1_1_420px] divide-y" style={{ borderColor: C.line }}>
                                            {s.options.map((o) => {
                                                const added = inQuote(o.id);
                                                return (
                                                    <li
                                                        key={o.id}
                                                        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4"
                                                        style={{ borderColor: C.line }}
                                                    >
                                                        <div>
                                                            <p>{o.label}</p>
                                                            <p className="text-sm" style={{ color: C.muted }}>
                                                                from ${o.price.toLocaleString()} · {o.time}
                                                            </p>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            aria-pressed={added}
                                                            onClick={() => toggle({ id: o.id, label: `${s.name}: ${o.label}`, price: o.price })}
                                                            className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-sm transition ${added ? 'border-transparent text-black' : 'border-white/25 hover:border-white'}`}
                                                            style={added ? { background: C.gold } : undefined}
                                                        >
                                                            {added ? <Check className="size-4" /> : <Plus className="size-4" />}
                                                            {added ? 'In quote' : 'Add to quote'}
                                                        </button>
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    </article>
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* Wrap visualizer */}
                    <section
                        id="visualizer"
                        className="scroll-mt-20 border-y"
                        style={{ borderColor: C.line, background: `linear-gradient(180deg, ${C.black}, ${C.dark2})` }}
                    >
                        <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8">
                            <p className={eyebrow} style={{ color: C.muted }}>
                                Wrap visualizer
                            </p>
                            <h2 className="mt-3 text-5xl font-medium sm:text-6xl" style={serif}>
                                See it before we wrap it
                            </h2>
                            <div className="mt-8 flex flex-wrap items-center gap-x-12 gap-y-8">
                                <div className="min-w-0 flex-[999_1_520px]">
                                    <Car colour={wrapColour.hex} finish={finish} coverage={coverage} body={body} />
                                    <p className="mt-2 text-center text-sm" style={{ color: C.muted }} aria-live="polite">
                                        {coverageInfo.label} · {finish} {wrapColour.name}
                                    </p>
                                </div>
                                <div className="min-w-0 flex-[1_1_320px] space-y-6">
                                    <fieldset>
                                        <legend className="text-xs tracking-[0.25em] uppercase" style={{ color: C.muted }}>
                                            Vehicle
                                        </legend>
                                        <div className="mt-3 flex flex-wrap gap-2">
                                            {(
                                                [
                                                    ['coupe', 'Car / coupe'],
                                                    ['suv', 'SUV'],
                                                    ['truck', 'Truck'],
                                                ] as const
                                            ).map(([b, label]) => (
                                                <button
                                                    key={b}
                                                    type="button"
                                                    aria-pressed={body === b}
                                                    onClick={() => setBody(b)}
                                                    className={chip(body === b)}
                                                >
                                                    {label}
                                                </button>
                                            ))}
                                        </div>
                                    </fieldset>
                                    <fieldset>
                                        <legend className="text-xs tracking-[0.25em] uppercase" style={{ color: C.muted }}>
                                            Colour · {wrapColour.name}
                                        </legend>
                                        <div className="mt-3 flex flex-wrap gap-2">
                                            {WRAP_COLOURS.map((c) => (
                                                <button
                                                    key={c.name}
                                                    type="button"
                                                    aria-label={c.name}
                                                    aria-pressed={c.name === wrapColour.name}
                                                    onClick={() => setWrapColour(c)}
                                                    className="flex size-11 items-center justify-center rounded-full border-2"
                                                    style={{ borderColor: c.name === wrapColour.name ? '#fff' : 'transparent' }}
                                                >
                                                    <span className="size-8 rounded-full border border-white/20" style={{ background: c.hex }} />
                                                </button>
                                            ))}
                                        </div>
                                    </fieldset>
                                    <fieldset>
                                        <legend className="text-xs tracking-[0.25em] uppercase" style={{ color: C.muted }}>
                                            Finish
                                        </legend>
                                        <div className="mt-3 flex flex-wrap gap-2">
                                            {(['Gloss', 'Satin', 'Matte', 'Chrome'] as Finish[]).map((f) => (
                                                <button
                                                    key={f}
                                                    type="button"
                                                    aria-pressed={finish === f}
                                                    onClick={() => setFinish(f)}
                                                    className={chip(finish === f)}
                                                >
                                                    {f}
                                                </button>
                                            ))}
                                        </div>
                                    </fieldset>
                                    <fieldset>
                                        <legend className="text-xs tracking-[0.25em] uppercase" style={{ color: C.muted }}>
                                            Coverage
                                        </legend>
                                        <div className="mt-3 flex flex-wrap gap-2">
                                            {COVERAGE.map((c) => (
                                                <button
                                                    key={c.id}
                                                    type="button"
                                                    aria-pressed={coverage === c.id}
                                                    onClick={() => setCoverage(c.id)}
                                                    className={chip(coverage === c.id)}
                                                >
                                                    {c.label}
                                                </button>
                                            ))}
                                        </div>
                                    </fieldset>
                                    <div className="flex flex-wrap items-center gap-4 border-t pt-5" style={{ borderColor: C.line }}>
                                        <p>
                                            <span className="text-sm" style={{ color: C.muted }}>
                                                Estimated from
                                            </span>
                                            <br />
                                            <span className="text-4xl font-semibold" style={serif}>
                                                ${wrapPrice.toLocaleString()}
                                            </span>
                                        </p>
                                        <button type="button" onClick={addWrap} className={btnLight}>
                                            Add to quote
                                        </button>
                                    </div>
                                    {finish === 'Chrome' && (
                                        <p className="text-sm" style={{ color: C.muted }}>
                                            Chrome films cost more and take longer to install.
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Wheel studio: a wheel you can spin, in the finish you pick */}
                    <section id="wheels" className="scroll-mt-20" style={{ background: C.black }}>
                        <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8">
                            <p className={eyebrow} style={{ color: C.muted }}>
                                Wheel studio
                            </p>
                            <h2 className="mt-3 text-5xl font-medium sm:text-6xl" style={serif}>
                                Spin it. Pick a finish.
                            </h2>
                            <div className="mt-8 flex flex-wrap items-center gap-x-12 gap-y-8">
                                <div className="flex min-w-0 flex-[999_1_320px] flex-col items-center">
                                    <div
                                        className="rounded-full"
                                        style={{
                                            background:
                                                'radial-gradient(closest-side, rgba(255,255,255,0.10), rgba(255,255,255,0.03) 62%, transparent)',
                                        }}
                                    >
                                        <Wheel3D
                                            size={320}
                                            rim={wheelFinish.hex}
                                            caliper={caliper.hex}
                                            label={`Wheel in ${wheelFinish.name} with ${caliper.name} calipers. Drag or use the arrow keys to turn it.`}
                                        />
                                    </div>
                                    <p className="mt-2 text-center text-sm" style={{ color: C.muted }} aria-live="polite">
                                        {wheelFinish.name} wheels · {caliper.name} calipers
                                    </p>
                                    <p className="mt-1 text-center text-xs" style={{ color: C.muted }}>
                                        Drag sideways to turn the wheel
                                    </p>
                                </div>
                                <div className="min-w-0 flex-[1_1_380px] space-y-7">
                                    <fieldset>
                                        <legend className="text-xs tracking-[0.25em] uppercase" style={{ color: C.muted }}>
                                            Wheel finish
                                        </legend>
                                        <div className="mt-3 flex flex-wrap gap-2">
                                            {WHEEL_FINISHES.map((f) => (
                                                <button
                                                    key={f.name}
                                                    type="button"
                                                    aria-pressed={wheelFinish.name === f.name}
                                                    onClick={() => setWheelFinish(f)}
                                                    className={chip(wheelFinish.name === f.name)}
                                                >
                                                    <span
                                                        aria-hidden="true"
                                                        className="mr-2 inline-block size-3 rounded-full border border-white/30 align-[-1px]"
                                                        style={{ background: f.hex }}
                                                    />
                                                    {f.name}
                                                </button>
                                            ))}
                                        </div>
                                    </fieldset>
                                    <fieldset>
                                        <legend className="text-xs tracking-[0.25em] uppercase" style={{ color: C.muted }}>
                                            Brake calipers
                                        </legend>
                                        <div className="mt-3 flex flex-wrap gap-2">
                                            {CALIPERS.map((c) => (
                                                <button
                                                    key={c.name}
                                                    type="button"
                                                    aria-pressed={caliper.name === c.name}
                                                    onClick={() => setCaliper(c)}
                                                    className={chip(caliper.name === c.name)}
                                                >
                                                    <span
                                                        aria-hidden="true"
                                                        className="mr-2 inline-block size-3 rounded-full border border-white/30 align-[-1px]"
                                                        style={{ background: c.hex }}
                                                    />
                                                    {c.name}
                                                </button>
                                            ))}
                                        </div>
                                    </fieldset>
                                    <div className="flex flex-wrap items-center gap-4 border-t pt-5" style={{ borderColor: C.line }}>
                                        <p>
                                            <span className="text-sm" style={{ color: C.muted }}>
                                                Set of four, from
                                            </span>
                                            <br />
                                            <span className="text-4xl font-semibold" style={serif}>
                                                ${(WHEEL_PRICE + CALIPER_PRICE).toLocaleString()}
                                            </span>
                                        </p>
                                        <button type="button" aria-pressed={wheelsAdded} onClick={toggleWheels} className={btnLight}>
                                            {wheelsAdded ? 'In quote (tap to remove)' : 'Add to quote'}
                                        </button>
                                    </div>
                                    <p className="text-sm" style={{ color: C.muted }}>
                                        Wheels come off the car, get refinished in your colour and ceramic coated before they go back on.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Work log */}
                    <section id="work" className="scroll-mt-20" style={{ background: C.dark }}>
                        <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8">
                            <p className={eyebrow} style={{ color: C.muted }}>
                                Recent work
                            </p>
                            <h2 className="mt-3 text-5xl font-medium sm:text-6xl" style={serif}>
                                The work log
                            </h2>
                            <div className="mt-8 flex flex-wrap items-center gap-3">
                                <div role="group" aria-label="Filter by service" className="flex flex-wrap gap-2">
                                    {JOB_SERVICES.map((s) => (
                                        <button key={s} type="button" aria-pressed={svc === s} onClick={() => setSvc(s)} className={chip(svc === s)}>
                                            {s}
                                        </button>
                                    ))}
                                </div>
                                <label className="relative ml-auto min-w-[220px] flex-[0_1_300px]">
                                    <span className="sr-only">Search work</span>
                                    <Search className="absolute top-1/2 left-4 size-4 -translate-y-1/2" style={{ color: C.muted }} />
                                    <input
                                        value={query}
                                        onChange={(e) => setQuery(e.target.value)}
                                        placeholder="Search make, model or city"
                                        className="min-h-11 w-full rounded-full border bg-transparent pr-4 pl-11 text-sm placeholder:text-[#7d7d88]"
                                        style={{ borderColor: C.lineStrong }}
                                    />
                                </label>
                            </div>
                            <div role="group" aria-label="Filter by vehicle type" className="mt-3 flex flex-wrap gap-2">
                                {JOB_TYPES.map((t) => (
                                    <button
                                        key={t}
                                        type="button"
                                        aria-pressed={vtype === t}
                                        onClick={() => setVtype(t)}
                                        className={chip(vtype === t)}
                                    >
                                        {t === 'All' ? 'All vehicles' : t}
                                    </button>
                                ))}
                            </div>
                            <ul className="mt-8 border-t" style={{ borderColor: C.lineStrong }} aria-live="polite">
                                {visible.map((j) => (
                                    <li
                                        key={j.car}
                                        className="flex flex-wrap items-center gap-x-8 gap-y-3 border-b py-5"
                                        style={{ borderColor: C.line }}
                                    >
                                        <img
                                            src={PHOTO(j.photo)}
                                            alt={`${j.car} (similar model)`}
                                            loading="lazy"
                                            className="aspect-[3/2] w-[180px] shrink-0 rounded-sm object-cover"
                                        />
                                        <div className="min-w-0 flex-[1_1_240px]">
                                            <p className="text-2xl font-semibold" style={serif}>
                                                {j.car}
                                            </p>
                                            <p style={{ color: C.muted }}>{j.detail}</p>
                                        </div>
                                        <p className="text-sm tracking-[0.2em] uppercase" style={{ color: C.gold }}>
                                            {j.service}
                                        </p>
                                        <p className="flex w-36 items-center gap-1.5 text-sm" style={{ color: C.muted }}>
                                            <MapPin className="size-4" /> {j.city}
                                        </p>
                                    </li>
                                ))}
                            </ul>
                            {jobs.length === 0 && (
                                <p className="py-10 text-center" style={{ color: C.muted }}>
                                    No jobs match those filters yet.
                                </p>
                            )}
                            {jobs.length > 5 && (
                                <div className="mt-6 text-center">
                                    <button type="button" onClick={() => setShowAll((v) => !v)} className={btnGhost}>
                                        {showAll ? 'Show less' : `View all ${jobs.length} jobs`}
                                    </button>
                                </div>
                            )}
                            <p className="mt-6 text-sm" style={{ color: C.muted }}>
                                Sample jobs for this demo, shown with photos of similar models from Wikimedia Commons (credits at the bottom). A real
                                site would use the shop's own photos.
                            </p>
                        </div>
                    </section>

                    {/* Good to know */}
                    <section id="good-to-know" className="scroll-mt-20 border-t" style={{ borderColor: C.line, background: C.black }}>
                        <div className="mx-auto flex max-w-[1240px] flex-wrap gap-x-16 gap-y-10 px-5 py-20 sm:px-8">
                            <div className="min-w-0 flex-[2_1_480px]">
                                <p className={eyebrow} style={{ color: C.muted }}>
                                    Good to know
                                </p>
                                <h2 className="mt-3 text-5xl font-medium" style={serif}>
                                    How it works
                                </h2>
                                <dl className="mt-8 border-t" style={{ borderColor: C.lineStrong }}>
                                    {POLICIES.map(([k, v]) => (
                                        <div key={k} className="flex flex-wrap gap-x-8 gap-y-1 border-b py-4" style={{ borderColor: C.line }}>
                                            <dt className="w-32 shrink-0 text-sm tracking-[0.2em] uppercase" style={{ color: C.gold }}>
                                                {k}
                                            </dt>
                                            <dd className="min-w-0 flex-1 font-light">{v}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </div>
                            <div className="min-w-0 flex-[1_1_300px]">
                                <p className={eyebrow} style={{ color: C.muted }}>
                                    Service area
                                </p>
                                <p className="mt-3 text-3xl font-medium" style={serif}>
                                    Dallas studio, mobile across DFW
                                </p>
                                <p className="mt-2 font-light" style={{ color: C.muted }}>
                                    Coatings and detailing come to you within about 30 miles of Dallas. PPF and wraps are installed in our
                                    climate-controlled studio.
                                </p>
                                <ul className="mt-5 flex flex-wrap gap-2">
                                    {CITIES.map((c) => (
                                        <li key={c} className="rounded-full border px-3 py-1.5 text-sm" style={{ borderColor: C.lineStrong }}>
                                            {c}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    </section>

                    {/* FAQ */}
                    <section className="border-t" style={{ borderColor: C.line, background: C.dark }}>
                        <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8">
                            <h2 className="text-5xl font-medium" style={serif}>
                                Questions
                            </h2>
                            <div className="mt-6 border-t" style={{ borderColor: C.lineStrong }}>
                                {[
                                    [
                                        'Ceramic or PPF — which do I need?',
                                        'Ceramic makes paint glossy and easy to clean. PPF physically stops rock chips. Many owners put PPF on the front and ceramic over everything.',
                                    ],
                                    [
                                        'Will a wrap damage my paint?',
                                        'No. Quality wrap film protects the paint underneath and removes cleanly within its rated life.',
                                    ],
                                    [
                                        'How long will I be without my car?',
                                        'From a few hours for a detail up to 5 days for full-body PPF or a colour change.',
                                    ],
                                ].map(([q, a]) => (
                                    <details
                                        key={q}
                                        className="group border-b [&_summary::-webkit-details-marker]:hidden"
                                        style={{ borderColor: C.line }}
                                    >
                                        <summary
                                            className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-xl"
                                            style={serif}
                                        >
                                            {q}
                                            <ChevronDown
                                                className="size-5 shrink-0 transition-transform group-open:rotate-180"
                                                style={{ color: C.gold }}
                                            />
                                        </summary>
                                        <p className="pb-5 font-light" style={{ color: C.muted }}>
                                            {a}
                                        </p>
                                    </details>
                                ))}
                            </div>
                        </div>
                    </section>
                </main>

                <footer className="border-t" style={{ borderColor: C.line }}>
                    <div
                        className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm sm:px-8"
                        style={{ color: C.muted }}
                    >
                        <div className="min-w-0 flex-[1_1_360px]">
                            <p>Clearcoat is a fictional business. This site is a portfolio demo; the cars pictured are not Clearcoat jobs.</p>
                            <details className="mt-3">
                                <summary className="cursor-pointer underline underline-offset-4">Photo credits</summary>
                                <ul className="mt-2 space-y-1 text-xs">
                                    {PHOTO_CREDITS.map((p) => (
                                        <li key={p.file}>
                                            <a href={p.page} target="_blank" rel="noopener" className="underline">
                                                {p.title}
                                            </a>{' '}
                                            by {p.artist},{' '}
                                            <a href={p.licenseUrl} target="_blank" rel="noopener" className="underline">
                                                {p.license}
                                            </a>
                                            {p.license !== 'CC0' && ` (${'changes' in p ? p.changes : 'resized and cropped'})`}
                                        </li>
                                    ))}
                                </ul>
                            </details>
                        </div>
                        <Link href="/#contact" className="inline-flex min-h-11 items-center font-semibold text-white underline underline-offset-4">
                            Want a site like this? Let's talk →
                        </Link>
                    </div>
                </footer>
            </div>

            {/* Quote drawer */}
            <Sheet open={quoteOpen} onOpenChange={setQuoteOpen}>
                <SheetContent
                    side="right"
                    className="flex w-full flex-col gap-0 overflow-y-auto border-l p-0 sm:max-w-md"
                    style={{ background: C.dark, color: C.text, borderColor: C.line }}
                >
                    <div className="border-b px-6 py-5" style={{ borderColor: C.line }}>
                        <SheetTitle className="text-3xl font-semibold text-white" style={serif}>
                            {sent ? 'Request sent' : 'Your quote'}
                        </SheetTitle>
                        <SheetDescription style={{ color: C.muted }}>
                            {sent ? 'Demo only: nothing was sent.' : 'Estimates. We confirm the price after seeing the car.'}
                        </SheetDescription>
                    </div>

                    {sent ? (
                        <div role="status" className="flex flex-1 flex-col gap-3 p-6">
                            <CircleCheck className="size-12" style={{ color: C.gold }} />
                            <p className="text-3xl" style={serif}>
                                Thanks{vehicle ? ` — we'll look at your ${vehicle}` : ''}.
                            </p>
                            <p style={{ color: C.muted }}>
                                On a real site, the shop would get this request by email and text you back within a few hours. This is a demo, so
                                nothing was sent.
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    setSent(false);
                                    setQuote([]);
                                    setQuoteOpen(false);
                                }}
                                className={`${btnLight} mt-4`}
                            >
                                Start over
                            </button>
                        </div>
                    ) : quote.length === 0 ? (
                        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
                            <ClipboardList className="size-10" style={{ color: C.muted }} />
                            <p style={{ color: C.muted }}>Nothing in your quote yet. Add services or a wrap from the visualizer.</p>
                            <a href="#services" onClick={() => setQuoteOpen(false)} className={btnLight}>
                                Browse services
                            </a>
                        </div>
                    ) : (
                        <form onSubmit={submit} className="flex flex-1 flex-col">
                            <ul className="divide-y px-6" style={{ borderColor: C.line }}>
                                {quote.map((q) => (
                                    <li key={q.id} className="flex items-start justify-between gap-3 py-4" style={{ borderColor: C.line }}>
                                        <span className="min-w-0">
                                            <span className="block">{q.label}</span>
                                            <span className="text-sm" style={{ color: C.muted }}>
                                                from ${Math.round(q.price * factor).toLocaleString()}
                                            </span>
                                        </span>
                                        <button
                                            type="button"
                                            aria-label={`Remove ${q.label}`}
                                            onClick={() => toggle(q)}
                                            className="flex size-9 shrink-0 items-center justify-center"
                                            style={{ color: C.muted }}
                                        >
                                            <Trash2 className="size-4" />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                            <div className="space-y-4 border-t p-6" style={{ borderColor: C.line }}>
                                <label className="flex flex-col gap-1.5 text-sm">
                                    Vehicle size
                                    <select
                                        value={size}
                                        onChange={(e) => setSize(e.target.value as Size)}
                                        className="min-h-11 rounded-lg border bg-transparent px-3"
                                        style={{ borderColor: C.lineStrong }}
                                    >
                                        {Object.keys(SIZE_FACTOR).map((s) => (
                                            <option key={s} className="text-black">
                                                {s}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label className="flex flex-col gap-1.5 text-sm">
                                    Year, make and model
                                    <input
                                        required
                                        value={vehicle}
                                        onChange={(e) => setVehicle(e.target.value)}
                                        placeholder="2022 BMW M4"
                                        className="min-h-11 rounded-lg border bg-transparent px-3"
                                        style={{ borderColor: C.lineStrong }}
                                    />
                                </label>
                                <div className="flex flex-wrap gap-3">
                                    <label className="flex flex-[1_1_140px] flex-col gap-1.5 text-sm">
                                        Name
                                        <input
                                            required
                                            autoComplete="name"
                                            className="min-h-11 rounded-lg border bg-transparent px-3"
                                            style={{ borderColor: C.lineStrong }}
                                        />
                                    </label>
                                    <label className="flex flex-[1_1_140px] flex-col gap-1.5 text-sm">
                                        Phone or email
                                        <input
                                            required
                                            className="min-h-11 rounded-lg border bg-transparent px-3"
                                            style={{ borderColor: C.lineStrong }}
                                        />
                                    </label>
                                </div>
                                <div className="flex items-end justify-between border-t pt-4" style={{ borderColor: C.line }}>
                                    <span style={{ color: C.muted }}>Estimated total</span>
                                    <span className="text-3xl font-semibold" style={serif}>
                                        ${estimate.toLocaleString()}
                                    </span>
                                </div>
                                <button type="submit" className={`${btnLight} w-full`}>
                                    Send quote request
                                </button>
                            </div>
                        </form>
                    )}
                </SheetContent>
            </Sheet>
        </>
    );
}
