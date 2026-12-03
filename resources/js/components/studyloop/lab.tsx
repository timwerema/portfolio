import {
    buildMock,
    check,
    DAY,
    diagnose,
    dueCount,
    type LabState,
    mastery,
    type Mistake,
    MOCK_MINUTES,
    nextUp,
    type PackCard,
    type Problem,
    readiness,
    readPack,
    record,
    type Row,
    seeded,
    skillById,
    SKILLS,
    type SkillState,
    type Step,
    streak,
    type TopicId,
    topicMastery,
    TOPICS,
    usePack,
} from '@/lib/oslab';
import { ArrowLeft, ArrowRight, BookOpen, Check, FileUp, Flame, Lightbulb, Play, Timer, Trash2, X } from 'lucide-react';
import { type ChangeEvent, type CSSProperties, type FormEvent, type ReactNode, useEffect, useState } from 'react';

/*
 * StudyLoop practice lab: short interactive problems for an operating-systems exam (plus quick Python reps).
 * One question on screen at a time, you answer before anything is revealed, and a wrong answer gets an
 * explanation of that specific mistake. All problems are generated and their answers computed in lib/oslab.ts.
 */

export const C = {
    bg: 'var(--sl-bg)',
    card: 'var(--sl-card)',
    ink: 'var(--sl-ink)',
    soft: 'var(--sl-soft)',
    line: 'var(--sl-line)',
    brand: 'var(--sl-brand)',
    mint: 'var(--sl-mint)',
    mintBg: 'var(--sl-mintBg)',
    red: 'var(--sl-red)',
    redBg: 'var(--sl-redBg)',
    gold: 'var(--sl-gold)',
};
const CSS = `@keyframes sl-in{from{opacity:0;transform:translateX(-14px)}to{opacity:1;transform:none}}
.sl-in{animation:sl-in .22s ease-out}
@media (prefers-reduced-motion: reduce){.sl-in{animation:none}}`;

export const btn =
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 font-semibold transition-opacity hover:opacity-90 disabled:opacity-40';
export const solid: CSSProperties = { background: C.brand, color: '#fff' };
export const outline: CSSProperties = { borderColor: C.line, color: C.ink };
export const mono = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const SECONDS_PER_STEP = 25;

const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
export const localDay = (t: number) => {
    const d = new Date(t);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const fresh = () => seeded((Date.now() ^ Math.floor(Math.random() * 2 ** 31)) >>> 0);

type Sess = {
    skill: string;
    problem: Problem;
    idx: number;
    input: string;
    answered: { ok: boolean; yours: string } | null;
    results: boolean[];
    hints: number;
    hint: boolean;
    demo: boolean;
    intro: boolean;
    t0: number;
    budget: number | null;
    queue: string[];
    topic?: TopicId;
    done: { took: number; timedOut: boolean; before?: SkillState; after: SkillState } | null;
};
type Mock = { items: ReturnType<typeof buildMock>; pi: number; si: number; answers: string[][]; t0: number; input: string; confirm: boolean };
type Wrong = Mistake & { topic: TopicId };
type Result = { score: number; byTopic: Record<string, [number, number]>; wrong: Wrong[]; weak: string[]; seconds: number };

type Props = {
    lab: LabState;
    onChange: (fn: (lab: LabState) => LabState) => void;
    examDate: string;
    /** Add a course pack's flashcards to the current course; returns how many were new. */
    onCards?: (cards: PackCard[]) => number;
};

export function Rows({ rows }: { rows?: Row[] }) {
    if (!rows?.length) return null;
    const tone = (t?: string): CSSProperties =>
        t === 'now'
            ? { background: C.brand, color: '#fff', borderColor: C.brand }
            : t === 'fault'
              ? { background: C.redBg, color: C.red, borderColor: C.red }
              : t === 'free'
                ? { background: C.mintBg, color: C.mint, borderColor: C.mint }
                : t === 'dim'
                  ? { color: C.soft, borderColor: C.line }
                  : { borderColor: C.line };
    return (
        <div className="mt-4 space-y-3">
            {rows.map((r) => (
                <div key={r.label}>
                    <p className="text-xs font-semibold" style={{ color: C.soft }}>
                        {r.label}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                        {r.cells.length ? (
                            r.cells.map((c, i) => (
                                <span key={i} className="rounded-lg border px-2 py-1 text-sm" style={{ fontFamily: mono, ...tone(c.tone) }}>
                                    {c.t}
                                </span>
                            ))
                        ) : (
                            <span className="text-sm" style={{ color: C.soft }}>
                                (none)
                            </span>
                        )}
                    </div>
                </div>
            ))}
        </div>
    );
}

export function Code({ children }: { children: string }) {
    return (
        <pre
            className="mt-3 overflow-x-auto rounded-xl border p-3 text-sm leading-relaxed"
            style={{ fontFamily: mono, borderColor: C.line, background: C.bg }}
        >
            {children}
        </pre>
    );
}

export function Bar({ value }: { value: number }) {
    return (
        <span className="block h-2 w-full overflow-hidden rounded-full" style={{ background: C.line }} aria-hidden>
            <span
                className="block h-full rounded-full"
                style={{ width: `${value}%`, background: value >= 75 ? C.mint : value >= 25 ? C.gold : C.red }}
            />
        </span>
    );
}

/** One question: multiple choice buttons or a number box. Calls back with the raw answer. */
export function Ask({
    step,
    isCode,
    codeChoices = isCode,
    input,
    setInput,
    onAnswer,
    locked,
}: {
    step: Step;
    isCode: boolean;
    codeChoices?: boolean;
    input: string;
    setInput: (s: string) => void;
    onAnswer: (v: string) => void;
    locked: { ok: boolean; yours: string } | null;
}) {
    const submit = (e: FormEvent) => {
        e.preventDefault();
        if (input.trim() && !locked) onAnswer(input);
    };
    return (
        <>
            {isCode ? <Code>{step.ask}</Code> : <p className="mt-4 text-lg font-bold">{step.ask}</p>}
            {step.kind === 'choice' ? (
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {step.choices!.map((c) => {
                        const right = locked && check(step, c);
                        const picked = locked?.yours === c;
                        return (
                            <button
                                key={c}
                                type="button"
                                disabled={!!locked}
                                onClick={() => onAnswer(c)}
                                className="min-h-12 rounded-xl border px-4 py-2 text-left font-semibold disabled:cursor-default"
                                style={{
                                    borderColor: right ? C.mint : picked ? C.red : C.line,
                                    background: right ? C.mintBg : picked ? C.redBg : 'transparent',
                                    fontFamily: codeChoices ? mono : undefined,
                                    whiteSpace: codeChoices ? 'pre-wrap' : undefined,
                                    opacity: locked && !right && !picked ? 0.55 : 1,
                                }}
                            >
                                {c}
                                {right && <span className="sr-only"> (correct)</span>}
                                {picked && !right && <span className="sr-only"> (your answer, incorrect)</span>}
                            </button>
                        );
                    })}
                </div>
            ) : (
                <form onSubmit={submit} className="mt-4 flex flex-wrap items-center gap-2">
                    <label className="min-w-0 flex-[1_1_160px]">
                        <span className="sr-only">Your answer{step.unit ? ` in ${step.unit}` : ''}</span>
                        <input
                            inputMode="decimal"
                            autoComplete="off"
                            value={input}
                            disabled={!!locked}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder={step.unit ? `Answer (${step.unit})` : 'Answer'}
                            className="min-h-12 w-full rounded-xl border px-3 text-lg"
                            style={{ borderColor: locked ? (locked.ok ? C.mint : C.red) : C.line, background: C.bg, color: C.ink, fontFamily: mono }}
                        />
                    </label>
                    {!locked && (
                        <button type="submit" className={btn} style={solid} disabled={!input.trim()}>
                            Check
                        </button>
                    )}
                </form>
            )}
        </>
    );
}

export function Label({ children }: { children: ReactNode }) {
    return (
        <p className="text-xs font-semibold tracking-wide uppercase" style={{ color: C.soft }}>
            {children}
        </p>
    );
}

const GRADE_ROWS: [string, number][] = [
    ['Assignments', 15],
    ['Exam 1', 25],
    ['Quizzes', 15],
    ['Attendance', 10],
];
const FINAL_WEIGHT = 100 - GRADE_ROWS.reduce((a, [, w]) => a + w, 0);

function Grades({ lab, onChange, mock }: { lab: LabState; onChange: Props['onChange']; mock?: number }) {
    const g = lab.grades ?? {};
    const set = (k: string, v: string) => onChange((l) => ({ ...l, grades: { ...(l.grades ?? {}), [k]: v } }));
    const filled = GRADE_ROWS.every(([n]) => g[n] !== undefined && g[n] !== '' && !Number.isNaN(Number(g[n])));
    const earned = GRADE_ROWS.reduce((a, [n, w]) => a + (w * Number(g[n] || 0)) / 100, 0);
    const target = Number(g.target || 0);
    const need = ((target - earned) / FINAL_WEIGHT) * 100;
    return (
        <details className="border-t py-4" style={{ borderColor: C.line }}>
            <summary className="min-h-11 cursor-pointer py-2 font-bold">Course grade estimate</summary>
            <p className="text-sm" style={{ color: C.soft }}>
                Type your current scores (they stay on this device). Weights: {GRADE_ROWS.map(([n, w]) => `${n} ${w}%`).join(', ')}, final exam{' '}
                {FINAL_WEIGHT}%. This is arithmetic only: it ignores any curve and assumes the scores you type are right.
            </p>
            <div className="mt-3 grid max-w-xl grid-cols-2 gap-3 sm:grid-cols-5">
                {[...GRADE_ROWS.map(([n]) => n), 'target'].map((n) => (
                    <label key={n} className="text-sm font-semibold">
                        {n === 'target' ? 'Target course %' : `${n} %`}
                        <input
                            inputMode="decimal"
                            value={g[n] ?? ''}
                            onChange={(e) => set(n, e.target.value)}
                            className="mt-1 min-h-11 w-full rounded-xl border px-3"
                            style={{ borderColor: C.line, background: C.bg, color: C.ink }}
                        />
                    </label>
                ))}
            </div>
            {filled ? (
                <ul className="mt-3 space-y-1 text-sm">
                    <li>
                        Points already earned: <strong>{earned.toFixed(1)}</strong> of {100 - FINAL_WEIGHT}.
                    </li>
                    {g.target && (
                        <li>
                            To finish at {target}% you need <strong>{need.toFixed(1)}%</strong> on the final
                            {need > 100
                                ? ' (more than 100%: not reachable without a curve or extra credit).'
                                : need <= 0
                                  ? ' (already reached).'
                                  : '.'}
                        </li>
                    )}
                    {mock !== undefined && (
                        <li>
                            If the final goes like your last mock ({mock}%): course total{' '}
                            <strong>{(earned + (FINAL_WEIGHT * mock) / 100).toFixed(1)}%</strong>.
                        </li>
                    )}
                </ul>
            ) : (
                <p className="mt-3 text-sm" style={{ color: C.soft }}>
                    Fill in all four scores to see the numbers.
                </p>
            )}
        </details>
    );
}

export default function Lab({ lab, onChange, examDate, onCards }: Props) {
    usePack(lab.pack);
    const [packNote, setPackNote] = useState('');
    const [now, setNow] = useState(() => Date.now());
    const [sess, setSess] = useState<Sess | null>(null);
    const [mock, setMock] = useState<Mock | null>(null);
    const [result, setResult] = useState<Result | null>(null);
    const [beatClock, setBeatClock] = useState(false);

    useEffect(() => {
        const t = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(t);
    }, []);

    const today = localDay(now);
    const touchDay = (l: LabState): string[] => (l.days.includes(today) ? l.days : [...l.days, today].slice(-60));

    const loadPack = async (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        try {
            const pack = readPack(JSON.parse(await file.text()));
            const added = onCards ? onCards(pack.cards) : 0;
            onChange((l) => ({ ...l, pack: { name: pack.name, problems: pack.problems } }));
            setPackNote(
                `Loaded "${pack.name}": ${pack.problems.length} exercises${onCards ? ` and ${added} new flashcard${added === 1 ? '' : 's'} (in the Review, Quiz and Recall tabs)` : ''}. It stays on this device.`,
            );
        } catch (err) {
            setPackNote(err instanceof Error ? err.message : 'Could not read that file.');
        }
    };

    /* ---------------------------------------------------------- practice session */

    const start = (id: string, opts: { demo?: boolean; queue?: string[]; topic?: TopicId; skipIntro?: boolean } = {}) => {
        const skill = skillById(id);
        const level = lab.skills[id]?.level ?? 1;
        const problem = skill.make(fresh(), level);
        setResult(null);
        setSess({
            skill: id,
            problem,
            idx: 0,
            input: '',
            answered: null,
            results: [],
            hints: 0,
            hint: false,
            demo: !!opts.demo,
            intro: !opts.demo && !opts.skipIntro && !lab.skills[id] && !skill.pack,
            t0: Date.now(),
            budget: beatClock && !opts.demo ? problem.steps.length * SECONDS_PER_STEP : null,
            queue: opts.queue ?? [],
            topic: opts.topic,
            done: null,
        });
    };

    const finish = (s: Sess, results: boolean[], timedOut = false) => {
        const before = lab.skills[s.skill];
        const after = record(before, { correct: results.filter(Boolean).length, total: s.problem.steps.length, hints: s.hints }, Date.now());
        onChange((l) => ({ ...l, skills: { ...l.skills, [s.skill]: after }, days: touchDay(l) }));
        setSess({ ...s, results, done: { took: Math.round((Date.now() - s.t0) / 1000), timedOut, before, after } });
    };

    const answer = (v: string) => {
        if (!sess || sess.answered) return;
        const step = sess.problem.steps[sess.idx];
        const ok = check(step, v);
        if (!ok)
            onChange((l) => ({
                ...l,
                mistakes: [
                    { at: Date.now(), skill: sess.skill, ask: step.ask, yours: v, answer: step.answer, why: diagnose(step, v) ?? step.why },
                    ...l.mistakes,
                ].slice(0, 40),
            }));
        setSess({ ...sess, answered: { ok, yours: v }, results: [...sess.results, ok] });
    };

    const next = () => {
        if (!sess) return;
        if (sess.idx + 1 < sess.problem.steps.length) setSess({ ...sess, idx: sess.idx + 1, input: '', answered: null, hint: false });
        else if (sess.demo) start(sess.skill, { queue: sess.queue, topic: sess.topic, skipIntro: true });
        else finish(sess, sess.results);
    };

    const elapsed = sess ? Math.round((now - sess.t0) / 1000) : 0;
    const outOfTime = !!sess && sess.budget !== null && !sess.done && !sess.intro && elapsed >= sess.budget;
    useEffect(() => {
        if (!outOfTime || !sess) return;
        const results = [...sess.results, ...Array(sess.problem.steps.length - sess.results.length).fill(false)];
        finish(sess, results, true);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [outOfTime]);

    /* ---------------------------------------------------------- mock exam */

    const startMock = () => {
        const items = buildMock(fresh());
        setSess(null);
        setResult(null);
        setMock({ items, pi: 0, si: 0, answers: items.map(() => []), t0: Date.now(), input: '', confirm: false });
    };

    const gradeMock = (m: Mock) => {
        const byTopic: Record<string, [number, number]> = {};
        const wrong: Wrong[] = [];
        const weak: [string, number][] = [];
        const skills: Record<string, SkillState> = {};
        let score = 0;
        m.items.forEach((it, i) => {
            const marks = it.problem.steps.map((s, j) => check(s, m.answers[i][j] ?? ''));
            const got = (it.points * marks.filter(Boolean).length) / marks.length;
            score += got;
            byTopic[it.topic] = [(byTopic[it.topic]?.[0] ?? 0) + got, (byTopic[it.topic]?.[1] ?? 0) + it.points];
            if (got < it.points) weak.push([it.problem.skill, it.points - got]);
            skills[it.problem.skill] = record(
                lab.skills[it.problem.skill],
                { correct: marks.filter(Boolean).length, total: marks.length, hints: 0 },
                Date.now(),
            );
            it.problem.steps.forEach((s, j) => {
                if (marks[j]) return;
                const yours = m.answers[i][j] ?? '';
                wrong.push({
                    at: Date.now(),
                    skill: it.problem.skill,
                    topic: it.topic,
                    ask: s.ask,
                    yours: yours || '(no answer)',
                    answer: s.answer,
                    why: diagnose(s, yours) ?? s.why,
                });
            });
        });
        const rounded = Math.round(score);
        const seconds = Math.min(MOCK_MINUTES * 60, Math.round((Date.now() - m.t0) / 1000));
        onChange((l) => ({
            ...l,
            skills: { ...l.skills, ...skills },
            days: touchDay(l),
            mistakes: [...wrong.map(({ at, skill, ask, yours, answer, why }) => ({ at, skill, ask, yours, answer, why })), ...l.mistakes].slice(
                0,
                40,
            ),
            mocks: [{ at: Date.now(), score: rounded, byTopic, seconds }, ...l.mocks].slice(0, 10),
        }));
        setMock(null);
        setResult({ score: rounded, byTopic, wrong, weak: weak.sort((a, b) => b[1] - a[1]).map(([id]) => id), seconds });
    };

    const mockAnswer = (v: string) => {
        if (!mock) return;
        const answers = mock.answers.map((a, i) => (i === mock.pi ? Object.assign([...a], { [mock.si]: v }) : a));
        const steps = mock.items[mock.pi].problem.steps.length;
        if (mock.si + 1 < steps) setMock({ ...mock, answers, si: mock.si + 1, input: '', confirm: false });
        else if (mock.pi + 1 < mock.items.length) setMock({ ...mock, answers, pi: mock.pi + 1, si: 0, input: '', confirm: false });
        else gradeMock({ ...mock, answers });
    };

    const mockLeft = mock ? MOCK_MINUTES * 60 - Math.round((now - mock.t0) / 1000) : 0;
    const mockOver = !!mock && mockLeft <= 0;
    useEffect(() => {
        if (mockOver && mock) gradeMock(mock);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mockOver]);

    /* ---------------------------------------------------------- screens */

    const back = (
        <button
            type="button"
            onClick={() => {
                setSess(null);
                setResult(null);
            }}
            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold underline underline-offset-4"
            style={{ color: C.soft }}
        >
            <ArrowLeft className="size-4" /> Overview
        </button>
    );
    const fromPack = (
        <p className="mt-6 text-xs" style={{ color: C.soft }}>
            From your course pack: the question and the answer key come from your professor's materials. Explanations of mistakes are added study
            notes.
        </p>
    );
    const generated = (
        <p className="mt-6 text-xs" style={{ color: C.soft }}>
            Generated practice. Numbers are random and the answer is computed with the standard textbook method, not taken from your professor's
            slides. If your course uses a different rule, go with your course.
        </p>
    );

    if (mock) {
        const it = mock.items[mock.pi];
        const step = it.problem.steps[mock.si];
        const stepsDone = mock.items.slice(0, mock.pi).reduce((a, x) => a + x.problem.steps.length, 0) + mock.si;
        const stepsAll = mock.items.reduce((a, x) => a + x.problem.steps.length, 0);
        return (
            <div>
                <style>{CSS}</style>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Label>
                        Mock exam · problem {mock.pi + 1} of {mock.items.length} · {it.points} point{it.points === 1 ? '' : 's'}
                    </Label>
                    <span
                        className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-bold"
                        style={{ borderColor: mockLeft < 300 ? C.red : C.line, color: mockLeft < 300 ? C.red : C.ink, fontFamily: mono }}
                        role="timer"
                        aria-label={`${Math.ceil(mockLeft / 60)} minutes left`}
                    >
                        <Timer className="size-4" /> {clock(mockLeft)}
                    </span>
                </div>
                <div className="mt-2">
                    <Bar value={(stepsDone / stepsAll) * 100} />
                </div>
                <div key={`${mock.pi}-${mock.si}`} className="sl-in mt-5">
                    <h3 className="text-xl font-extrabold">{it.problem.title}</h3>
                    <p className="mt-2">{it.problem.setup}</p>
                    {it.problem.code && <Code>{it.problem.code}</Code>}
                    {it.problem.rules && (
                        <p className="mt-2 text-sm" style={{ color: C.soft }}>
                            {it.problem.rules}
                        </p>
                    )}
                    <Rows rows={step.view} />
                    <Ask
                        step={step}
                        isCode={!!it.problem.codeAsks}
                        codeChoices={!!it.problem.codeChoices}
                        input={mock.input}
                        setInput={(input) => setMock({ ...mock, input })}
                        onAnswer={mockAnswer}
                        locked={null}
                    />
                    <div className="mt-5 flex flex-wrap gap-3">
                        <button type="button" onClick={() => mockAnswer('')} className={`${btn} border`} style={outline}>
                            Skip this part
                        </button>
                        <button
                            type="button"
                            onClick={() => (mock.confirm ? gradeMock(mock) : setMock({ ...mock, confirm: true }))}
                            className={`${btn} border`}
                            style={{ borderColor: mock.confirm ? C.red : C.line, color: mock.confirm ? C.red : C.soft }}
                        >
                            {mock.confirm ? 'Tap again to end and grade' : 'End exam now'}
                        </button>
                    </div>
                    <p className="mt-4 text-sm" style={{ color: C.soft }}>
                        No feedback until the end, like the real thing. Answers lock when you move on.
                    </p>
                </div>
            </div>
        );
    }

    if (result) {
        return (
            <div className="sl-in">
                <style>{CSS}</style>
                {back}
                <Label>Mock exam result · {clock(result.seconds)} used</Label>
                <p className="mt-1 text-5xl font-extrabold" style={{ color: result.score >= 90 ? C.mint : result.score >= 70 ? C.gold : C.red }}>
                    {result.score}
                    <span className="text-2xl" style={{ color: C.soft }}>
                        {' '}
                        / 100
                    </span>
                </p>
                <table className="mt-5 w-full max-w-xl text-left text-sm">
                    <caption className="sr-only">Score by topic</caption>
                    <thead style={{ color: C.soft }}>
                        <tr>
                            <th className="py-2 font-semibold">Topic</th>
                            <th className="py-2 font-semibold">Points</th>
                            <th className="w-2/5 py-2 font-semibold">
                                <span className="sr-only">Bar</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {TOPICS.filter((t) => result.byTopic[t.id]).map((t) => {
                            const [got, of] = result.byTopic[t.id];
                            return (
                                <tr key={t.id} className="border-t" style={{ borderColor: C.line }}>
                                    <td className="py-2 font-semibold">{t.name}</td>
                                    <td className="py-2" style={{ fontFamily: mono }}>
                                        {got.toFixed(1)} / {of}
                                    </td>
                                    <td className="py-2">
                                        <Bar value={(got / of) * 100} />
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
                <div className="mt-5 flex flex-wrap gap-3">
                    {result.weak.length > 0 && (
                        <button
                            type="button"
                            onClick={() => start(result.weak[0], { queue: result.weak.slice(1), skipIntro: true })}
                            className={btn}
                            style={solid}
                        >
                            <Play className="size-4" /> Fix my {result.weak.length} weak spot{result.weak.length === 1 ? '' : 's'}
                        </button>
                    )}
                    <button type="button" onClick={startMock} className={`${btn} border`} style={outline}>
                        New mock, new numbers
                    </button>
                </div>
                {result.wrong.length > 0 && (
                    <details className="mt-6 border-t py-2" style={{ borderColor: C.line }} open={result.wrong.length <= 6}>
                        <summary className="min-h-11 cursor-pointer py-2 text-lg font-extrabold">What went wrong ({result.wrong.length})</summary>
                        <ul>
                            {result.wrong.map((w, i) => (
                                <li key={i} className="border-t py-3 text-sm" style={{ borderColor: C.line }}>
                                    <p className="font-semibold">
                                        {skillById(w.skill).name}: {w.ask}
                                    </p>
                                    <p className="mt-1">
                                        <span style={{ color: C.red }}>You: {w.yours}</span> ·{' '}
                                        <span style={{ color: C.mint }}>Answer: {w.answer}</span>
                                    </p>
                                    <p className="mt-1" style={{ color: C.soft }}>
                                        {w.why}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    </details>
                )}
                <Grades lab={lab} onChange={onChange} mock={result.score} />
                {generated}
            </div>
        );
    }

    if (sess) {
        const skill = skillById(sess.skill);
        const p = sess.problem;
        const isCode = skill.topic === 'py';
        if (sess.intro)
            return (
                <div className="sl-in">
                    <style>{CSS}</style>
                    {back}
                    <Label>New skill · {TOPICS.find((t) => t.id === skill.topic)!.name}</Label>
                    <h3 className="mt-1 text-2xl font-extrabold">{skill.name}</h3>
                    <p className="mt-3 max-w-2xl text-lg">{skill.explain}</p>
                    <p className="mt-2 text-xs" style={{ color: C.soft }}>
                        Supplemental explanation in plain words, not from your lecture slides.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-3">
                        <button
                            type="button"
                            onClick={() => start(sess.skill, { demo: true, queue: sess.queue, topic: sess.topic })}
                            className={btn}
                            style={solid}
                        >
                            <Play className="size-4" /> Show me one first
                        </button>
                        <button
                            type="button"
                            onClick={() => setSess({ ...sess, intro: false, t0: Date.now() })}
                            className={`${btn} border`}
                            style={outline}
                        >
                            Let me try
                        </button>
                    </div>
                </div>
            );

        if (sess.done) {
            const right = sess.results.filter(Boolean).length;
            const total = p.steps.length;
            const { before, after, took, timedOut } = sess.done;
            const was = before?.level ?? 1;
            const upNext = sess.queue[0] ?? nextUp({ ...lab, skills: { ...lab.skills, [sess.skill]: after } }, now, sess.skill, sess.topic).id;
            return (
                <div className="sl-in">
                    <style>{CSS}</style>
                    {back}
                    <Label>{skill.name}</Label>
                    <p className="mt-1 text-4xl font-extrabold" style={{ color: right === total ? C.mint : right / total >= 0.6 ? C.gold : C.red }}>
                        {right} / {total}
                    </p>
                    <p className="mt-2">
                        {timedOut
                            ? 'Time ran out. On a real exam an unfinished question earns nothing, so practise moving on sooner.'
                            : right === total && !sess.hints
                              ? 'Clean. No mistakes and no hints.'
                              : right === total
                                ? 'All correct, with a hint. Next time try it without.'
                                : right / total >= 0.6
                                  ? 'Close. Read the explanations for the ones you missed, then go again with new numbers.'
                                  : 'This one needs more work, and that is what it is for. It will come back first.'}{' '}
                        Took {clock(took)}.
                    </p>
                    <p className="mt-2 text-sm" style={{ color: C.soft }}>
                        {after.level > was
                            ? `Two clean runs in a row: difficulty goes up to level ${after.level}.`
                            : after.level < was
                              ? `Dropping to level ${after.level} to rebuild the basics.`
                              : `Level ${after.level} of 3.`}{' '}
                        Mastery {mastery(after)}%.{' '}
                        {after.due - Date.now() < DAY / 2
                            ? 'It comes back today.'
                            : `It comes back in ${Math.round((after.due - Date.now()) / DAY)} day${Math.round((after.due - Date.now()) / DAY) === 1 ? '' : 's'}.`}
                    </p>
                    <div className="mt-5 flex flex-wrap gap-3">
                        <button
                            type="button"
                            onClick={() => start(upNext, { queue: sess.queue.slice(1), topic: sess.topic })}
                            className={btn}
                            style={solid}
                        >
                            Next: {skillById(upNext).name} <ArrowRight className="size-4" />
                        </button>
                        <button
                            type="button"
                            onClick={() => start(sess.skill, { queue: sess.queue, topic: sess.topic })}
                            className={`${btn} border`}
                            style={outline}
                        >
                            {skill.pack ? 'Try it again' : 'Same skill, new numbers'}
                        </button>
                    </div>
                    {skill.pack ? fromPack : generated}
                </div>
            );
        }

        const step = p.steps[sess.idx];
        const locked = sess.demo ? { ok: true, yours: step.answer } : sess.answered;
        const trap = sess.answered && !sess.answered.ok ? diagnose(step, sess.answered.yours) : undefined;
        const left = sess.budget !== null ? sess.budget - elapsed : null;
        const canHint = !sess.demo && !locked && !!step.hint && (lab.skills[sess.skill]?.level ?? 1) <= 2;
        return (
            <div>
                <style>{CSS}</style>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    {back}
                    <span
                        className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-bold"
                        style={{
                            borderColor: left !== null && left < 15 ? C.red : C.line,
                            color: left !== null && left < 15 ? C.red : C.soft,
                            fontFamily: mono,
                        }}
                        role="timer"
                    >
                        <Timer className="size-4" /> {left !== null ? clock(left) : clock(elapsed)}
                    </span>
                </div>
                <Label>
                    {sess.demo ? 'Worked example · ' : ''}
                    {skill.name} · level {lab.skills[sess.skill]?.level ?? 1} · part {sess.idx + 1} of {p.steps.length}
                </Label>
                <div className="mt-2">
                    <Bar value={((sess.idx + (locked ? 1 : 0)) / p.steps.length) * 100} />
                </div>
                <h3 className="mt-4 text-xl font-extrabold">{p.title}</h3>
                {p.source && (
                    <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: C.gold }}>
                        <BookOpen className="size-4" /> {p.source}
                    </p>
                )}
                <p className="mt-2">{p.setup}</p>
                {p.code && <Code>{p.code}</Code>}
                {p.rules && (
                    <p className="mt-2 text-sm" style={{ color: C.soft }}>
                        {p.rules}
                    </p>
                )}
                <div key={sess.idx} className="sl-in">
                    <Rows rows={locked && step.after ? step.after : step.view} />
                    <Ask
                        step={step}
                        isCode={isCode || !!p.codeAsks}
                        codeChoices={isCode || !!p.codeChoices}
                        input={sess.demo ? step.answer : sess.input}
                        setInput={(input) => setSess({ ...sess, input })}
                        onAnswer={answer}
                        locked={locked}
                    />
                    {canHint &&
                        (sess.hint ? (
                            <p className="mt-3 rounded-xl border p-3 text-sm" style={{ borderColor: C.gold }}>
                                <strong>Hint:</strong> {step.hint}
                            </p>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setSess({ ...sess, hint: true, hints: sess.hints + 1 })}
                                className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold underline underline-offset-4"
                                style={{ color: C.soft }}
                            >
                                <Lightbulb className="size-4" /> Give me a hint
                            </button>
                        ))}
                    {locked && (
                        <div
                            className="mt-4 rounded-xl border p-4"
                            style={{ borderColor: locked.ok ? C.mint : C.red, background: locked.ok ? C.mintBg : C.redBg }}
                            role="status"
                            aria-live="polite"
                        >
                            <p className="flex items-center gap-2 font-bold" style={{ color: locked.ok ? C.mint : C.red }}>
                                {locked.ok ? <Check className="size-5" /> : <X className="size-5" />}
                                {sess.demo
                                    ? `Answer: ${step.answer}${step.unit ? ` ${step.unit}` : ''}`
                                    : locked.ok
                                      ? 'Correct'
                                      : `Not quite. Answer: ${step.answer}${step.unit ? ` ${step.unit}` : ''}`}
                            </p>
                            {trap && (
                                <p className="mt-2">
                                    <strong>Where it went wrong:</strong> {trap}
                                </p>
                            )}
                            <p className="mt-2">{step.why}</p>
                        </div>
                    )}
                    {locked && (
                        <button type="button" onClick={next} className={`${btn} mt-4`} style={solid} autoFocus>
                            {sess.idx + 1 < p.steps.length ? 'Next' : sess.demo ? 'Now you try, with new numbers' : 'Finish'}{' '}
                            <ArrowRight className="size-4" />
                        </button>
                    )}
                </div>
            </div>
        );
    }

    /* ---------------------------------------------------------- overview */

    const ready = readiness(lab);
    const daysLeft = Math.max(0, Math.ceil((new Date(examDate + 'T23:59:59').getTime() - now) / DAY));
    const run = streak(lab.days, today);
    const up = nextUp(lab, now);
    const due = dueCount(lab, now);
    const lastMock = lab.mocks[0];
    return (
        <div>
            <style>{CSS}</style>
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
                <div>
                    <Label>Exam readiness</Label>
                    <p className="text-5xl font-extrabold" style={{ color: ready >= 75 ? C.mint : ready >= 40 ? C.gold : C.ink }}>
                        {ready}%
                    </p>
                </div>
                <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
                    {(
                        [
                            [daysLeft, daysLeft === 1 ? 'day to the exam' : 'days to the exam'],
                            [due, 'skills due now'],
                            [run, run === 1 ? 'day streak' : 'day streak'],
                            [lastMock ? `${lastMock.score}%` : '–', 'last mock'],
                        ] as [ReactNode, string][]
                    ).map(([v, l]) => (
                        <div key={l}>
                            <dd className="flex items-center gap-1 text-2xl font-extrabold">
                                {l.includes('streak') && <Flame className="size-5" style={{ color: run ? C.gold : C.soft }} />}
                                {v}
                            </dd>
                            <dt style={{ color: C.soft }}>{l}</dt>
                        </div>
                    ))}
                </dl>
            </div>
            <div className="mt-3">
                <Bar value={ready} />
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => start(up.id)} className={`${btn} min-h-14 text-lg`} style={solid}>
                    <Play className="size-5" /> Next up: {up.name}
                </button>
                <button type="button" onClick={startMock} className={`${btn} min-h-14 border`} style={outline}>
                    <Timer className="size-5" /> Mock exam · {MOCK_MINUTES} min
                </button>
            </div>
            <p className="mt-2 text-sm" style={{ color: C.soft }}>
                Each problem is about two minutes, one tap at a time. Things you miss come back first; new skills arrive in exam order.
            </p>
            <label className="mt-3 inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
                <input
                    type="checkbox"
                    checked={beatClock}
                    onChange={(e) => setBeatClock(e.target.checked)}
                    className="size-5"
                    style={{ accentColor: C.brand }}
                />
                Beat the clock: {SECONDS_PER_STEP} seconds per part, and the problem ends when time runs out
            </label>

            <h3 className="mt-8 text-lg font-extrabold">Topics</h3>
            <ul>
                {TOPICS.map((t) => {
                    const m = topicMastery(lab, t.id);
                    return (
                        <li key={t.id} className="border-t py-4" style={{ borderColor: C.line }}>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                                <span className="min-w-0 flex-[1_1_200px] font-bold">
                                    {t.name}
                                    {t.extra && (
                                        <span className="ml-2 text-xs font-semibold" style={{ color: C.soft }}>
                                            not part of the exam score
                                        </span>
                                    )}
                                </span>
                                <span className="flex flex-[1_1_160px] items-center gap-3">
                                    <Bar value={m} />
                                    <span className="w-10 shrink-0 text-right text-sm font-bold" style={{ fontFamily: mono }}>
                                        {m}%
                                    </span>
                                </span>
                                <button
                                    type="button"
                                    onClick={() => start(nextUp(lab, now, undefined, t.id).id, { topic: t.id })}
                                    className="inline-flex min-h-11 items-center gap-1 rounded-xl border px-4 text-sm font-semibold"
                                    style={outline}
                                    aria-label={`Practise ${t.name}`}
                                >
                                    Practise <ArrowRight className="size-4" />
                                </button>
                            </div>
                            <div className="mt-2 flex flex-wrap gap-2">
                                {SKILLS.filter((s) => s.topic === t.id).map((s) => {
                                    const st = lab.skills[s.id];
                                    const pct = mastery(st);
                                    return (
                                        <button
                                            key={s.id}
                                            type="button"
                                            onClick={() => start(s.id, { topic: t.id })}
                                            className="inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm font-semibold"
                                            style={{ borderColor: !st ? C.line : pct >= 75 ? C.mint : st.box === 0 ? C.red : C.gold, color: C.ink }}
                                            aria-label={`${s.name}: ${st ? `${pct}% mastered, level ${st.level}` : 'not started'}`}
                                        >
                                            {s.pack && (
                                                <BookOpen className="size-4" style={{ color: C.gold }} aria-label="From your professor's materials" />
                                            )}
                                            {s.name}
                                            <span className="text-xs" style={{ color: C.soft, fontFamily: mono }}>
                                                {st ? `${pct}%` : 'new'}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </li>
                    );
                })}
            </ul>

            <div className="border-t py-4" style={{ borderColor: C.line }}>
                <p className="font-bold">Course pack</p>
                <p className="mt-1 text-sm" style={{ color: C.soft }}>
                    {lab.pack
                        ? `"${lab.pack.name}" is loaded: ${lab.pack.problems.length} of your professor's exercises, marked with a book icon in the topics above.`
                        : "Load a course pack (.json) with your professor's own exercises and flashcards. It is read on this device and never uploaded."}
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                    <label
                        className={`${btn} cursor-pointer border focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--sl-brand)]`}
                        style={outline}
                    >
                        <FileUp className="size-4" /> {lab.pack ? 'Replace course pack' : 'Load course pack'}
                        <input type="file" accept=".json,application/json" onChange={loadPack} className="sr-only" />
                    </label>
                    {lab.pack && (
                        <button
                            type="button"
                            onClick={() => {
                                onChange((l) => ({ ...l, pack: undefined }));
                                setPackNote('Course pack removed. Its flashcards stay in the course until you delete them.');
                            }}
                            className={`${btn} border`}
                            style={{ borderColor: C.line, color: C.soft }}
                        >
                            <Trash2 className="size-4" /> Remove
                        </button>
                    )}
                </div>
                {packNote && (
                    <p className="mt-2 text-sm" role="status">
                        {packNote}
                    </p>
                )}
            </div>

            <details className="border-t py-4" style={{ borderColor: C.line }}>
                <summary className="min-h-11 cursor-pointer py-2 font-bold">Mistake history ({lab.mistakes.length})</summary>
                {lab.mistakes.length ? (
                    <ul>
                        {lab.mistakes.map((w, i) => (
                            <li key={i} className="border-t py-3 text-sm" style={{ borderColor: C.line }}>
                                <p className="font-semibold">
                                    {skillById(w.skill)?.name ?? w.skill}
                                    <span className="font-normal" style={{ color: C.soft }}>
                                        {' '}
                                        · {new Date(w.at).toLocaleDateString()}
                                    </span>
                                </p>
                                <p className="mt-1 whitespace-pre-wrap">{w.ask}</p>
                                <p className="mt-1">
                                    <span style={{ color: C.red }}>You: {w.yours}</span> · <span style={{ color: C.mint }}>Answer: {w.answer}</span>
                                </p>
                                <p className="mt-1" style={{ color: C.soft }}>
                                    {w.why}
                                </p>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-sm" style={{ color: C.soft }}>
                        Nothing yet. Wrong answers are kept here with the reason, so you can see patterns.
                    </p>
                )}
            </details>
            {lab.mocks.length > 0 && (
                <details className="border-t py-4" style={{ borderColor: C.line }}>
                    <summary className="min-h-11 cursor-pointer py-2 font-bold">Past mock exams ({lab.mocks.length})</summary>
                    <ul className="text-sm">
                        {lab.mocks.map((m) => (
                            <li key={m.at} className="flex justify-between border-t py-2" style={{ borderColor: C.line }}>
                                <span>{new Date(m.at).toLocaleString()}</span>
                                <span style={{ fontFamily: mono }}>
                                    {m.score} / 100 · {clock(m.seconds)}
                                </span>
                            </li>
                        ))}
                    </ul>
                </details>
            )}
            <Grades lab={lab} onChange={onChange} mock={lastMock?.score} />
            {generated}
        </div>
    );
}
