import ContactForm from '@/components/contact-form';
import { FlyThrough, LayerStack, Tilt, useMotionOk } from '@/components/depth';
import { Typewriter, useReveal, useScrollProgress } from '@/components/motion';
import { Chip, Fig, PillLink, PlayDiagram, SectionHeading, SiteLayout, Spec } from '@/components/site-layout';
import { type Portfolio } from '@/types/portfolio';
import { Head, Link } from '@inertiajs/react';
import { ArrowUpRight, Github, Linkedin, Mail } from 'lucide-react';
import { type CSSProperties, useRef, useState } from 'react';

/*
 * Home page, "Studio" look, written for business owners (clients). Recruiters get /hire (pages/hire.tsx).
 * Content comes from config/portfolio.php (`client` for the hero and about text).
 * Layout rules: hairline rows instead of cards, mono "FIG." labels, two-tone section titles,
 * left-to-right reveals, lots of air. The basketball version lives on at /demos/hardwood.
 */

const stagger = (i: number) => ({ '--d': i }) as CSSProperties;
const num = (i: number) => String(i + 1).padStart(2, '0');

/** Screenshot of a demo for the hover preview (made by `npm run demo:previews`). */
const previewFor = (url: string) => `/images/previews/${url.split('/').filter(Boolean).pop()}.jpg`;

const STEPS = [
    [
        'Qualification call',
        '15 minutes to talk through your business, your customers and what the site needs to do. If I am not the right fit, I will say so.',
        'Free',
    ],
    [
        'Free homepage concept',
        'If we are a fit, I design one concept of your homepage and send it as a private link. You get one round of comments on it. One concept per business.',
        'Free',
    ],
    [
        'Agreement and deposit',
        'You get a written quote and a short agreement listing exactly what is included. A signed agreement and a 50% deposit start the full build.',
        'Before any build',
    ],
    [
        'Build and launch',
        'I build the rest of the site with check-ins along the way, then launch it on your domain and fix anything that is not right.',
        '1-4 weeks',
    ],
] as const;

/** Process steps with a hairline that fills as you scroll; each step brightens as the line reaches it. */
function Process() {
    const list = useRef<HTMLOListElement>(null);
    const [p, setP] = useState(0);
    useScrollProgress(list, setP);
    return (
        <ol ref={list} className="border-maple-line relative border-t pl-6 sm:pl-8">
            <span aria-hidden="true" className="bg-maple-line absolute top-0 bottom-0 left-0 w-px" />
            <span aria-hidden="true" className="bg-royal absolute top-0 left-0 w-px" style={{ height: `${p * 100}%` }} />
            {STEPS.map(([title, text, note], i) => (
                <li
                    key={title}
                    className="border-maple-line grid gap-x-8 gap-y-1 border-b py-7 transition-opacity duration-500 sm:grid-cols-[3rem_1fr_7rem]"
                    style={{ opacity: p >= i / STEPS.length ? 1 : 0.35 }}
                >
                    <span aria-hidden="true" className="font-cond text-royal pt-1">
                        {num(i)}
                    </span>
                    <div>
                        <h3 className="font-display text-xl sm:text-2xl">{title}</h3>
                        <p className="text-ink-soft mt-1 max-w-xl">{text}</p>
                    </div>
                    <span className="font-cond text-ink-muted pt-1 sm:text-right">{note}</span>
                </li>
            ))}
        </ol>
    );
}

export default function PortfolioPage({ portfolio }: { portfolio: Portfolio }) {
    const { name, location, client, resume_url, links, services, packages, package_notes, care_plan, demos, client_work: work } = portfolio;
    useReveal();
    const fly = useMotionOk();
    // Five example sites to start with; the rest open with one tap (keeps the page short on phones).
    const [allDemos, setAllDemos] = useState(false);
    const shownDemos = allDemos ? demos : demos.slice(0, 5);
    const wrap = 'mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10';

    return (
        <>
            <Head title={`${name} · ${client.title}`}>
                <meta name="description" content={client.tagline} />
            </Head>

            <SiteLayout name={name} resumeUrl={resume_url} home>
                <main id="top">
                    {/* Hero */}
                    <section className="border-maple-line border-b">
                        <div className={`${wrap} grid gap-10 py-16 sm:py-24 lg:grid-cols-[7fr_5fr] lg:py-32`}>
                            <div>
                                <Fig n={1} className="mb-8 flex items-center gap-2">
                                    <span className="relative flex size-1.5">
                                        <span className="bg-royal absolute inline-flex size-full animate-ping rounded-full opacity-60" />
                                        <span className="bg-royal relative inline-flex size-1.5 rounded-full" />
                                    </span>
                                    {client.eyebrow} · {location}
                                </Fig>
                                <h1 className="font-display max-w-4xl text-5xl leading-[1.02] sm:text-6xl lg:text-[80px]">
                                    Built to win
                                    <br />
                                    <span className="title-dim">your next customer.</span>
                                </h1>
                                <p className="font-display text-ink mt-8 min-h-[2.8em] text-xl sm:min-h-[1.4em] sm:text-2xl">
                                    <span className="text-ink-muted">I build </span>
                                    <Typewriter phrases={client.typing} />
                                </p>
                                <p className="text-ink-soft mt-4 max-w-xl">{client.tagline}</p>
                                <div className="mt-9 flex flex-wrap gap-3">
                                    <PillLink href="/start" internal cta="hero_start">
                                        Start with a free call <ArrowUpRight className="size-3.5" />
                                    </PillLink>
                                    <PillLink href="#work" variant="outline" cta="hero_examples">
                                        See example sites
                                    </PillLink>
                                </div>
                            </div>

                            {/* What working together looks like */}
                            <div className="self-end">
                                <LayerStack className="mb-8" />
                                <dl className="font-cond border-maple-line border-t">
                                    {client.facts.map(([k, v]) => (
                                        <div key={k} className="border-maple-line flex justify-between gap-4 border-b py-3">
                                            <dt className="text-ink-muted">{k}</dt>
                                            <dd className="text-ink text-right">{v}</dd>
                                        </div>
                                    ))}
                                </dl>
                                <Link href="/hire" className="font-cond text-ink-muted hover:text-royal mt-4 inline-flex min-h-11 items-center gap-1">
                                    Hiring an engineer? See my engineering work <ArrowUpRight className="size-3.5" />
                                </Link>
                            </div>
                        </div>
                    </section>

                    {/* Work: demo sites, each with its screenshot (visible on phones too) */}
                    <section id="work" className="border-maple-line scroll-mt-16 border-b">
                        <div className={`${wrap} py-16 lg:py-24`}>
                            <SectionHeading
                                n={2}
                                eyebrow="Client work first · then example sites for fictional businesses"
                                title="What your site"
                                dim="could look like."
                                className="mb-10"
                            />
                            {/* Real client work, shown first and kept apart from the fictional demos. */}
                            {work && (
                                <article className="border-maple-line mb-14 border-t pt-8" aria-labelledby="client-work-title">
                                    <p className="font-cond text-ink-muted mb-5 flex flex-wrap items-center gap-x-3 gap-y-1">
                                        <span className="text-royal">Client work</span>
                                        <span aria-hidden="true">/</span>
                                        <span>Real business</span>
                                        <span aria-hidden="true">/</span>
                                        <span>{work.status}</span>
                                    </p>
                                    <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[1.25fr_1fr]">
                                        <a
                                            href={work.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            data-reveal="left"
                                            data-cta="client_work_image"
                                            className="group relative block"
                                            aria-label={`Open the ${work.title} live demo in a new tab`}
                                        >
                                            <Tilt>
                                                <img
                                                    src={work.images.desktop}
                                                    alt={`The ${work.title} home page on a laptop`}
                                                    width={1440}
                                                    height={900}
                                                    className="border-maple-line aspect-[16/10] w-full rounded-sm border object-cover object-top"
                                                />
                                                <img
                                                    src={work.images.phone}
                                                    alt={`The ${work.title} home page on a phone`}
                                                    width={390}
                                                    height={844}
                                                    loading="lazy"
                                                    className="tilt-lift border-maple-line absolute right-4 -bottom-6 w-[22%] rounded-md border shadow-2xl"
                                                />
                                            </Tilt>
                                        </a>
                                        <div className="min-w-0" data-reveal="left" style={stagger(1)}>
                                            <h3 id="client-work-title" className="font-display text-3xl sm:text-4xl">
                                                {work.title}
                                            </h3>
                                            <p className="font-cond text-ink-muted mt-2">
                                                {work.type} · {work.place}
                                            </p>
                                            <p className="text-ink-soft mt-4 max-w-xl">{work.description}</p>
                                            <ul className="border-maple-line mt-5 border-t">
                                                {work.points.map((point) => (
                                                    <li key={point} className="border-maple-line text-ink-soft border-b py-2.5 text-sm">
                                                        {point}
                                                    </li>
                                                ))}
                                            </ul>
                                            <div className="mt-6">
                                                <PillLink href={work.url} cta="client_work_open">
                                                    Open the live demo <ArrowUpRight className="size-3.5" />
                                                </PillLink>
                                            </div>
                                            <p className="text-ink-muted mt-4 max-w-xl text-xs">{work.status_note}</p>
                                        </div>
                                    </div>
                                </article>
                            )}
                            <div className="border-maple-line border-t">
                                {shownDemos.map((d, i) => (
                                    <Link
                                        key={d.url}
                                        href={d.url}
                                        // Only the first five slide in on scroll. Rows added by "Show all" appear after the
                                        // reveal observer has run, so they must not start hidden.
                                        data-reveal={i < 5 ? 'left' : undefined}
                                        style={stagger(i % 3)}
                                        className="group border-maple-line hover:bg-maple-light grid gap-x-8 gap-y-4 border-b py-6 transition-colors sm:grid-cols-[220px_1fr] lg:grid-cols-[3rem_240px_1fr_260px]"
                                    >
                                        <span aria-hidden="true" className="font-cond text-ink-muted hidden pt-1 lg:block">
                                            {num(i)}
                                        </span>
                                        <img
                                            src={previewFor(d.url)}
                                            alt={`Screenshot of the ${d.title} site`}
                                            width={640}
                                            height={400}
                                            loading="lazy"
                                            className="border-maple-line aspect-[16/10] w-full rounded-sm border object-cover object-top"
                                        />
                                        <div className="min-w-0">
                                            <h3 className="font-display text-xl sm:text-2xl">{d.title}</h3>
                                            <p className="text-ink-soft mt-2 max-w-2xl text-sm">{d.description}</p>
                                            {d.goal && (
                                                <p className="text-ink-soft mt-2 max-w-2xl text-sm">
                                                    <span className="font-cond text-ink-muted mr-2">Design goal</span>
                                                    {d.goal}
                                                </p>
                                            )}
                                            <span className="font-cond text-ink group-hover:text-royal mt-3 inline-flex min-h-11 items-center gap-1">
                                                Open it{' '}
                                                <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                            </span>
                                        </div>
                                        <Spec
                                            className="sm:col-span-2 lg:col-span-1"
                                            rows={[
                                                ['Type', d.type],
                                                ['Package', d.package],
                                                ['Business', d.fictional === false ? 'Real tool I built' : 'Fictional'],
                                                ['Status', d.url.startsWith('/demos/') ? 'Demo' : 'Live'],
                                            ]}
                                        />
                                    </Link>
                                ))}
                            </div>
                            {!allDemos && demos.length > shownDemos.length && (
                                <button
                                    type="button"
                                    onClick={() => setAllDemos(true)}
                                    className="font-cond text-ink hover:text-royal mt-6 inline-flex min-h-11 items-center gap-2"
                                >
                                    Show all {demos.length} example sites <span aria-hidden="true">+</span>
                                </button>
                            )}
                            <div className="border-maple-line mt-12 flex flex-wrap items-center justify-between gap-6 border-t pt-8">
                                <p className="font-display max-w-xl text-xl sm:text-2xl">
                                    Want one of these for your business? <span className="title-dim">It starts with a 15-minute call.</span>
                                </p>
                                <PillLink href="/start" internal cta="examples_start">
                                    Start a project <ArrowUpRight className="size-3.5" />
                                </PillLink>
                            </div>
                        </div>
                    </section>

                    {/* Services */}
                    <section id="services" className="border-maple-line scroll-mt-16 border-b">
                        <div className={`${wrap} py-20 lg:py-28`}>
                            <SectionHeading n={3} eyebrow="What I build" title="Four services," dim="one way of working." className="mb-4" />
                            <p className="text-ink-soft mb-12 max-w-xl">Every one starts with your goal and ends with something you can measure.</p>
                            <div className="border-maple-line border-t">
                                {services.map((s, i) => (
                                    <Link
                                        key={s.slug}
                                        href={route('services.show', s.slug)}
                                        data-reveal="left"
                                        style={stagger(i)}
                                        className="group border-maple-line hover:bg-maple-light grid items-center gap-x-8 gap-y-3 border-b py-7 transition-colors sm:grid-cols-[3rem_120px_1fr_auto]"
                                    >
                                        <span aria-hidden="true" className="font-cond text-ink-muted">
                                            {num(i)}
                                        </span>
                                        <PlayDiagram icon={s.icon} className="text-ink hidden h-16 w-[120px] sm:block" />
                                        <div className="min-w-0">
                                            <h3 className="font-display text-2xl sm:text-3xl">{s.title}</h3>
                                            <p className="text-ink-soft mt-1 max-w-2xl">{s.description}</p>
                                        </div>
                                        <span className="font-cond text-ink group-hover:text-royal inline-flex items-center gap-1">
                                            Details{' '}
                                            <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                        </span>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* Process: a short 3D fly-through; a plain list for reduced motion and before JavaScript loads */}
                    <section id="process" className="border-maple-line scroll-mt-16 border-b">
                        {fly ? (
                            <FlyThrough steps={STEPS} footClassName={wrap}>
                                <div className={`${wrap} flex flex-wrap items-center justify-between gap-x-10 gap-y-4`}>
                                    <SectionHeading n={4} eyebrow="How I work" title="Simple, honest," dim="and fast." />
                                    <div className="hidden sm:block">
                                        <PillLink href="/start" internal>
                                            Start a project <ArrowUpRight className="size-3.5" />
                                        </PillLink>
                                    </div>
                                </div>
                            </FlyThrough>
                        ) : (
                            <div className={`${wrap} grid gap-x-16 gap-y-10 py-20 lg:grid-cols-[5fr_7fr] lg:py-28`}>
                                <div className="lg:sticky lg:top-24 lg:self-start">
                                    <SectionHeading n={4} eyebrow="How I work" title="Simple, honest," dim="and fast." className="mb-4" />
                                    <p className="text-ink-soft mb-8 max-w-md">You see your new homepage before you pay a thing.</p>
                                    <PillLink href="/start" internal>
                                        Start a project <ArrowUpRight className="size-3.5" />
                                    </PillLink>
                                </div>
                                <Process />
                            </div>
                        )}
                    </section>

                    {/* Packages */}
                    <section id="packages" className="border-maple-line scroll-mt-16 border-b">
                        <div className={`${wrap} py-20 lg:py-28`}>
                            <SectionHeading n={5} eyebrow="Packages" title="Clear prices," dim="no surprises." className="mb-4" />
                            <p className="text-ink-soft mb-12 max-w-xl">
                                Fixed prices for websites, with what is and is not included written down. Most established businesses choose the
                                Business Website.
                            </p>
                            <div className="border-maple-line border-t">
                                {packages.map((pkg, i) => (
                                    <div
                                        key={pkg.name}
                                        data-reveal="left"
                                        style={stagger(i)}
                                        className={`border-maple-line grid gap-x-8 gap-y-2 border-b py-7 sm:grid-cols-[3rem_1fr_auto] ${pkg.featured ? 'bg-maple-light -mx-5 px-5 sm:-mx-8 sm:px-8 lg:-mx-10 lg:px-10' : ''}`}
                                    >
                                        <span aria-hidden="true" className="font-cond text-ink-muted pt-1.5">
                                            {num(i)}
                                        </span>
                                        <div className="min-w-0">
                                            <h3 className="font-display flex flex-wrap items-center gap-3 text-2xl sm:text-3xl">
                                                {pkg.label ?? pkg.name}
                                                {pkg.featured && <Chip tone="royal">Recommended</Chip>}
                                            </h3>
                                            <p className="text-ink-soft mt-1 max-w-2xl">{pkg.summary}</p>
                                            {pkg.includes && (
                                                <ul className="text-ink-soft mt-4 grid max-w-2xl gap-x-8 gap-y-1.5 text-sm sm:grid-cols-2">
                                                    {pkg.includes.map((item) => (
                                                        <li key={item} className="flex gap-2">
                                                            <span aria-hidden="true" className="text-royal">
                                                                +
                                                            </span>
                                                            {item}
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                            {pkg.best_for && <p className="font-cond text-ink-muted mt-4">Best for: {pkg.best_for}</p>}
                                        </div>
                                        <p className="font-display text-3xl tabular-nums sm:text-right sm:text-4xl">{pkg.price}</p>
                                    </div>
                                ))}
                                {care_plan && (
                                    <div className="border-maple-line grid gap-x-8 gap-y-1 border-b py-6 sm:grid-cols-[3rem_1fr_auto]">
                                        <span aria-hidden="true" className="font-cond text-ink-muted pt-1">
                                            +
                                        </span>
                                        <p className="text-ink-soft max-w-2xl">{care_plan.summary}</p>
                                        <p className="font-display text-2xl tabular-nums sm:text-right">{care_plan.price}</p>
                                    </div>
                                )}
                            </div>
                            {package_notes && (
                                <div className="mt-12 grid gap-x-16 gap-y-8 lg:grid-cols-[5fr_7fr]">
                                    <div>
                                        <Fig className="border-maple-line mb-3 border-b pb-3">Every website includes</Fig>
                                        <p className="text-ink-soft max-w-md">{package_notes.included}</p>
                                        <p className="text-ink-soft mt-4 max-w-md text-sm">{package_notes.warranty}</p>
                                    </div>
                                    <div>
                                        <Fig className="border-maple-line border-b pb-3">Not included in the price</Fig>
                                        <dl>
                                            {package_notes.not_included.map(([item, note]) => (
                                                <div
                                                    key={item}
                                                    className="border-maple-line grid gap-x-6 gap-y-1 border-b py-3 sm:grid-cols-[11rem_1fr]"
                                                >
                                                    <dt className="text-ink">{item}</dt>
                                                    <dd className="text-ink-soft text-sm">{note}</dd>
                                                </div>
                                            ))}
                                        </dl>
                                    </div>
                                </div>
                            )}
                            <div className="mt-10">
                                <PillLink href="/start" internal cta="packages_start">
                                    Start with a free call <ArrowUpRight className="size-3.5" />
                                </PillLink>
                            </div>
                        </div>
                    </section>

                    {/* About: who the client works with (the engineering story is on /hire) */}
                    <section id="about" className="border-maple-line scroll-mt-16 border-b">
                        <div className={`${wrap} grid gap-x-16 gap-y-8 py-16 lg:grid-cols-[5fr_7fr] lg:py-24`}>
                            <SectionHeading n={6} eyebrow="About" title="Who you'll" dim="work with." className="!mb-0" />
                            <div className="max-w-xl">
                                {client.about.map((p, i) => (
                                    <p key={i} data-reveal className="text-ink-soft mb-4">
                                        {p}
                                    </p>
                                ))}
                                {client.about_facts && (
                                    <dl className="font-cond border-maple-line mt-6 border-t">
                                        {client.about_facts.map(([k, v]) => (
                                            <div key={k} className="border-maple-line flex justify-between gap-4 border-b py-3">
                                                <dt className="text-ink-muted">{k}</dt>
                                                <dd className="text-ink text-right">{v}</dd>
                                            </div>
                                        ))}
                                    </dl>
                                )}
                                <Link href="/hire" className="font-cond text-ink hover:text-royal mt-4 inline-flex min-h-11 items-center gap-1">
                                    My engineering work and resume <ArrowUpRight className="size-3.5" />
                                </Link>
                            </div>
                        </div>
                    </section>

                    {/* Contact */}
                    <section id="contact" className="scroll-mt-16">
                        <div className={`${wrap} py-20 lg:py-28`}>
                            <SectionHeading n={7} eyebrow="Get started" title="Let's build" dim="something." className="mb-12" />
                            <div className="grid gap-12 lg:grid-cols-[5fr_7fr]">
                                <div>
                                    <p className="text-ink-soft max-w-md">
                                        Tell me about your business and what you need. I reply within a day or two, and we start with a free 15-minute
                                        call.
                                    </p>
                                    <ul className="font-cond mt-8 space-y-1">
                                        {links.email && (
                                            <li>
                                                <a
                                                    href={`mailto:${links.email}`}
                                                    className="text-ink hover:text-royal flex min-h-11 items-center gap-3"
                                                >
                                                    <Mail className="size-4" /> {links.email}
                                                </a>
                                            </li>
                                        )}
                                        {links.linkedin && (
                                            <li>
                                                <a
                                                    href={links.linkedin}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="text-ink hover:text-royal flex min-h-11 items-center gap-3"
                                                >
                                                    <Linkedin className="size-4" /> LinkedIn
                                                </a>
                                            </li>
                                        )}
                                        {links.github && (
                                            <li>
                                                <a
                                                    href={links.github}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="text-ink hover:text-royal flex min-h-11 items-center gap-3"
                                                >
                                                    <Github className="size-4" /> GitHub
                                                </a>
                                            </li>
                                        )}
                                    </ul>
                                </div>
                                <div className="bg-maple-light border-maple-line relative min-w-0 rounded-sm border">
                                    <ContactForm services={services.map((s) => s.title)} />
                                </div>
                            </div>
                        </div>
                    </section>
                </main>
            </SiteLayout>
        </>
    );
}
