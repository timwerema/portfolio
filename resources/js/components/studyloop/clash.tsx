import {
    arena,
    type ArenaId,
    ARENAS,
    type Bot,
    emptyClash,
    hit,
    hurt,
    level,
    MAX_ROUNDS,
    newRecord,
    opponent,
    pickRound,
    PLAYER_HP,
    rank,
    type Round,
    settle,
} from '@/lib/clash';
import { check, diagnose, type LabState, type Mistake, skillById, usePack } from '@/lib/oslab';
import { ArrowLeft, ArrowRight, Bug, Check, Flame, Shield, Swords, Timer, Volume2, VolumeX, X } from 'lucide-react';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { Ask, Bar, btn, C, Code, fresh, Label, localDay, mono, outline, Rows, solid } from './lab';

/*
 * StudyLoop Clash: answer questions to win a fight against a computer opponent.
 * Solo and private: no accounts, no other players, nothing sent anywhere. Rules live in lib/clash.ts.
 */

const CSS = `@keyframes cl-in{from{opacity:0;transform:translateX(-14px)}to{opacity:1;transform:none}}
@keyframes cl-shake{0%,100%{transform:none}20%{transform:translateX(-6px)}40%{transform:translateX(6px)}60%{transform:translateX(-4px)}80%{transform:translateX(4px)}}
@keyframes cl-float{from{opacity:1;transform:translateY(0)}to{opacity:0;transform:translateY(-28px)}}
@keyframes cl-pop{0%{transform:scale(.6);opacity:0}60%{transform:scale(1.08);opacity:1}100%{transform:scale(1)}}
.cl-in{animation:cl-in .22s ease-out}.cl-shake{animation:cl-shake .35s ease-in-out}.cl-float{animation:cl-float 1.1s ease-out forwards}.cl-pop{animation:cl-pop .4s ease-out}
.cl-hp{transition:width .45s ease-out}
@media (prefers-reduced-motion: reduce){.cl-in,.cl-shake,.cl-pop{animation:none}.cl-float{animation:none;opacity:1}.cl-hp{transition:none}}`;

let audio: AudioContext | null = null;
/** Tiny synthesised blips (no sound files, so nothing extra to download). */
function blip(notes: number[], type: OscillatorType = 'square') {
    try {
        audio ??= new AudioContext();
        const ctx = audio;
        notes.forEach((f, i) => {
            const t = ctx.currentTime + i * 0.09;
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.type = type;
            o.frequency.value = f;
            g.gain.setValueAtTime(0.05, t);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
            o.connect(g).connect(ctx.destination);
            o.start(t);
            o.stop(t + 0.13);
        });
    } catch {
        /* no audio available: play silently */
    }
}

type Fight = {
    arena: ArenaId;
    bot: Bot;
    you: number;
    them: number;
    combo: number;
    bestCombo: number;
    right: number;
    n: number;
    used: string[];
    round: Round;
    t0: number;
    input: string;
    answered: { ok: boolean; yours: string; dmg: number; left: number } | null;
    misses: Mistake[];
};
type Result = {
    arena: ArenaId;
    bot: Bot;
    won: boolean;
    delta: number;
    xp: number;
    right: number;
    rounds: number;
    bestCombo: number;
    misses: Mistake[];
    rankBefore: string;
    rankAfter: string;
    rating: number;
};

function Fighter({ name, hp, max, you, hitKey, dmg }: { name: string; hp: number; max: number; you: boolean; hitKey: string | null; dmg: number }) {
    const pct = Math.max(0, (hp / max) * 100);
    const Icon = you ? Shield : Bug;
    return (
        <div key={hitKey ?? 'idle'} className={`relative min-w-0 flex-1 ${hitKey ? 'cl-shake' : ''}`}>
            <div className={`flex items-center gap-2 ${you ? '' : 'flex-row-reverse text-right'}`}>
                <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-xl"
                    style={{ background: you ? C.brand : C.redBg, color: you ? '#fff' : C.red }}
                >
                    <Icon className="size-5" />
                </span>
                <span className="min-w-0">
                    <span className="block truncate text-sm font-extrabold">{name}</span>
                    <span className="block text-xs" style={{ color: C.soft, fontFamily: mono }}>
                        {Math.max(0, hp)}/{max}
                    </span>
                </span>
            </div>
            <div
                className="mt-2 h-3 overflow-hidden rounded-full"
                style={{ background: C.line }}
                role="meter"
                aria-label={`${name} health`}
                aria-valuemin={0}
                aria-valuemax={max}
                aria-valuenow={Math.max(0, hp)}
            >
                <div
                    className={`cl-hp h-full rounded-full ${you ? '' : 'ml-auto'}`}
                    style={{ width: `${pct}%`, background: pct > 50 ? C.mint : pct > 25 ? C.gold : C.red }}
                />
            </div>
            {hitKey && (
                <span
                    className={`cl-float pointer-events-none absolute top-0 text-xl font-extrabold ${you ? 'right-0' : 'left-0'}`}
                    style={{ color: C.red }}
                    aria-hidden
                >
                    -{dmg}
                </span>
            )}
        </div>
    );
}

export default function Clash({ lab, onChange }: { lab: LabState; onChange: (fn: (lab: LabState) => LabState) => void }) {
    usePack(lab.pack);
    const clash = lab.clash ?? emptyClash();
    const muted = clash.muted ?? true;
    const [fight, setFight] = useState<Fight | null>(null);
    const [result, setResult] = useState<Result | null>(null);
    const [now, setNow] = useState(() => Date.now());
    const rng = useRef(fresh());
    const sound = (notes: number[], type?: OscillatorType) => !muted && blip(notes, type);

    useEffect(() => {
        if (!fight || fight.answered) return;
        const t = setInterval(() => setNow(Date.now()), 200);
        return () => clearInterval(t);
    }, [fight]);

    const start = (id: ArenaId) => {
        const bot = opponent(id, (clash.arenas[id] ?? newRecord()).rating);
        const round = pickRound(rng.current, id, lab, []);
        setResult(null);
        setNow(Date.now());
        setFight({
            arena: id,
            bot,
            you: PLAYER_HP,
            them: bot.hp,
            combo: 0,
            bestCombo: 0,
            right: 0,
            n: 1,
            used: [round.skill],
            round,
            t0: Date.now(),
            input: '',
            answered: null,
            misses: [],
        });
        sound([330, 440]);
    };

    const resolve = (f: Fight, value: string, timedOut = false) => {
        if (f.answered) return;
        const step = f.round.problem.steps[f.round.at];
        const left = Math.max(0, 1 - (Date.now() - f.t0) / 1000 / f.round.seconds);
        const ok = !timedOut && check(step, value);
        if (ok) {
            const dmg = hit(left, f.combo);
            sound(f.combo >= 2 ? [660, 880, 1100] : [660, 880]);
            setFight({
                ...f,
                them: f.them - dmg,
                combo: f.combo + 1,
                bestCombo: Math.max(f.bestCombo, f.combo + 1),
                right: f.right + 1,
                answered: { ok, yours: value, dmg, left },
            });
        } else {
            const dmg = hurt(f.bot.tier);
            const miss: Mistake = {
                at: Date.now(),
                skill: f.round.skill,
                ask: step.ask,
                yours: timedOut ? '(time ran out)' : value,
                answer: step.answer,
                why: diagnose(step, value) ?? step.why,
            };
            onChange((l) => ({ ...l, mistakes: [miss, ...l.mistakes].slice(0, 40) }));
            sound([220, 160], 'sawtooth');
            setFight({ ...f, you: f.you - dmg, combo: 0, answered: { ok, yours: miss.yours, dmg, left }, misses: [...f.misses, miss] });
        }
    };

    const left = fight ? fight.round.seconds - (now - fight.t0) / 1000 : 0;
    const timeUp = !!fight && !fight.answered && left <= 0;
    useEffect(() => {
        if (timeUp && fight) resolve(fight, '', true);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [timeUp]);

    const next = () => {
        if (!fight) return;
        const over = fight.you <= 0 || fight.them <= 0 || fight.n >= MAX_ROUNDS;
        if (!over) {
            const round = pickRound(rng.current, fight.arena, lab, fight.used);
            setNow(Date.now());
            setFight({ ...fight, n: fight.n + 1, used: [...fight.used, round.skill], round, t0: Date.now(), input: '', answered: null });
            return;
        }
        const won = fight.them <= 0 || (fight.you > 0 && fight.them / fight.bot.hp < fight.you / PLAYER_HP);
        const before = (clash.arenas[fight.arena] ?? newRecord()).rating;
        const s = settle(clash, fight.arena, fight.bot, { won, right: fight.right, rounds: fight.n, bestCombo: fight.bestCombo });
        const today = localDay(Date.now());
        onChange((l) => ({
            ...l,
            clash: { ...s.state, muted: l.clash?.muted },
            days: l.days.includes(today) ? l.days : [...l.days, today].slice(-60),
        }));
        sound(won ? [523, 659, 784, 1047] : [300, 220, 150], won ? 'square' : 'sawtooth');
        setResult({
            arena: fight.arena,
            bot: fight.bot,
            won,
            delta: s.delta,
            xp: s.xp,
            right: fight.right,
            rounds: fight.n,
            bestCombo: fight.bestCombo,
            misses: fight.misses,
            rankBefore: rank(before).name,
            rankAfter: rank(before + s.delta).name,
            rating: Math.max(0, before + s.delta),
        });
        setFight(null);
    };

    const lv = level(clash.xp);
    const lobby = (
        <button
            type="button"
            onClick={() => {
                setFight(null);
                setResult(null);
            }}
            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold underline underline-offset-4"
            style={{ color: C.soft }}
        >
            <ArrowLeft className="size-4" /> Arenas
        </button>
    );

    /* ---------------------------------------------------------- battle */
    if (fight) {
        const p = fight.round.problem;
        const step = p.steps[fight.round.at];
        const a = fight.answered;
        const frac = a ? a.left : Math.max(0, left / fight.round.seconds);
        const trap = a && !a.ok ? diagnose(step, a.yours) : undefined;
        const isCode = fight.arena === 'py';
        const done = fight.you <= 0 || fight.them <= 0 || fight.n >= MAX_ROUNDS;
        return (
            <div>
                <style>{CSS}</style>
                <div className="flex items-center justify-between gap-3">
                    {lobby}
                    <span className="text-xs font-semibold tracking-wide uppercase" style={{ color: C.soft }}>
                        Round {fight.n} of up to {MAX_ROUNDS}
                    </span>
                </div>
                <div className="mt-2 flex items-start gap-4">
                    <Fighter name="You" hp={fight.you} max={PLAYER_HP} you hitKey={a && !a.ok ? `y${fight.n}` : null} dmg={a?.dmg ?? 0} />
                    <span
                        className="mt-2 flex shrink-0 flex-col items-center text-xs font-extrabold"
                        style={{ color: fight.combo >= 2 ? C.gold : C.soft }}
                    >
                        <Flame className="size-5" aria-hidden />
                        <span aria-label={`Combo ${fight.combo}`}>x{fight.combo}</span>
                    </span>
                    <Fighter
                        name={fight.bot.name}
                        hp={fight.them}
                        max={fight.bot.hp}
                        you={false}
                        hitKey={a?.ok ? `b${fight.n}` : null}
                        dmg={a?.dmg ?? 0}
                    />
                </div>
                <div className="mt-4 flex items-center gap-2" role="timer" aria-label={`${Math.ceil(Math.max(0, left))} seconds left`}>
                    <Timer className="size-4 shrink-0" style={{ color: frac < 0.25 ? C.red : C.soft }} />
                    <span className="block h-2 flex-1 overflow-hidden rounded-full" style={{ background: C.line }}>
                        <span
                            className="block h-full rounded-full"
                            style={{
                                width: `${frac * 100}%`,
                                background: frac < 0.25 ? C.red : C.brand,
                                transition: a ? 'none' : 'width .2s linear',
                            }}
                        />
                    </span>
                    <span className="w-8 text-right text-xs font-bold" style={{ fontFamily: mono, color: frac < 0.25 ? C.red : C.soft }}>
                        {Math.ceil(Math.max(0, a ? a.left * fight.round.seconds : left))}s
                    </span>
                </div>

                <div key={fight.n} className="cl-in mt-5">
                    <Label>{skillById(fight.round.skill)?.name ?? p.title}</Label>
                    {p.source && (
                        <p className="mt-1 text-sm font-semibold" style={{ color: C.gold }}>
                            {p.source}
                        </p>
                    )}
                    <p className="mt-2">{p.setup}</p>
                    {p.code && <Code>{p.code}</Code>}
                    {p.rules && (
                        <p className="mt-2 text-sm" style={{ color: C.soft }}>
                            {p.rules}
                        </p>
                    )}
                    <Rows rows={a && step.after ? step.after : step.view} />
                    <Ask
                        step={step}
                        isCode={isCode || !!p.codeAsks}
                        codeChoices={isCode || !!p.codeChoices}
                        input={fight.input}
                        setInput={(input) => setFight({ ...fight, input })}
                        onAnswer={(v) => resolve(fight, v)}
                        locked={a ? { ok: a.ok, yours: a.yours } : null}
                    />
                    {a && (
                        <div
                            className="mt-4 rounded-xl border p-4"
                            style={{ borderColor: a.ok ? C.mint : C.red, background: a.ok ? C.mintBg : C.redBg }}
                            role="status"
                            aria-live="polite"
                        >
                            <p className="flex items-center gap-2 font-bold" style={{ color: a.ok ? C.mint : C.red }}>
                                {a.ok ? <Check className="size-5" /> : <X className="size-5" />}
                                {a.ok
                                    ? `Hit for ${a.dmg}${fight.combo >= 2 ? ` · combo x${fight.combo}` : ''}`
                                    : `${a.yours === '(time ran out)' ? 'Out of time' : 'Missed'}: you take ${a.dmg}. Answer: ${step.answer}${step.unit ? ` ${step.unit}` : ''}`}
                            </p>
                            {trap && (
                                <p className="mt-2">
                                    <strong>Where it went wrong:</strong> {trap}
                                </p>
                            )}
                            <p className="mt-2">{step.why}</p>
                        </div>
                    )}
                    {a && (
                        <button type="button" onClick={next} className={`${btn} mt-4`} style={solid} autoFocus>
                            {done ? 'See the result' : 'Next round'} <ArrowRight className="size-4" />
                        </button>
                    )}
                </div>
            </div>
        );
    }

    /* ---------------------------------------------------------- result */
    if (result) {
        const up = result.rankAfter !== result.rankBefore;
        return (
            <div>
                <style>{CSS}</style>
                {lobby}
                <p className="cl-pop mt-2 text-5xl font-extrabold tracking-tight" style={{ color: result.won ? C.mint : C.red }}>
                    {result.won ? 'Victory' : 'Defeat'}
                </p>
                <p className="mt-1" style={{ color: C.soft }}>
                    vs {result.bot.name} · {arena(result.arena).name}
                </p>
                <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3 text-sm">
                    {(
                        [
                            [`${result.delta > 0 ? '+' : ''}${result.delta}`, `rating (now ${result.rating})`],
                            [result.rankAfter, up ? (result.won ? 'promoted!' : 'rank dropped') : 'rank'],
                            [`+${result.xp}`, 'XP'],
                            [`${result.right} / ${result.rounds}`, 'answered right'],
                            [`x${result.bestCombo}`, 'best combo'],
                        ] as [string, string][]
                    ).map(([v, l]) => (
                        <div key={l}>
                            <dd className="text-2xl font-extrabold">{v}</dd>
                            <dt style={{ color: C.soft }}>{l}</dt>
                        </div>
                    ))}
                </dl>
                <div className="mt-5 flex flex-wrap gap-3">
                    <button type="button" onClick={() => start(result.arena)} className={btn} style={solid}>
                        <Swords className="size-4" /> Fight again
                    </button>
                    <button type="button" onClick={() => setResult(null)} className={`${btn} border`} style={outline}>
                        Back to arenas
                    </button>
                </div>
                {result.misses.length > 0 && (
                    <div className="mt-6">
                        <h3 className="text-lg font-extrabold">What you missed ({result.misses.length})</h3>
                        <ul>
                            {result.misses.map((w, i) => (
                                <li key={i} className="border-t py-3 text-sm" style={{ borderColor: C.line }}>
                                    <p className="font-semibold whitespace-pre-wrap">
                                        {skillById(w.skill)?.name ?? w.skill}: {w.ask}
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
                    </div>
                )}
            </div>
        );
    }

    /* ---------------------------------------------------------- lobby */
    const badge = (name: string): CSSProperties => ({
        borderColor: { Bronze: '#b0703c', Silver: C.soft, Gold: C.gold, Platinum: C.mint, Diamond: C.brand, Root: C.red }[name] ?? C.line,
    });
    return (
        <div>
            <style>{CSS}</style>
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <Label>Clash</Label>
                    <p className="text-3xl font-extrabold">Level {lv.level}</p>
                    <div className="mt-2 w-56 max-w-full">
                        <Bar value={(lv.into / lv.need) * 100} />
                    </div>
                    <p className="mt-1 text-xs" style={{ color: C.soft, fontFamily: mono }}>
                        {lv.into} / {lv.need} XP to level {lv.level + 1}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        onChange((l) => ({ ...l, clash: { ...(l.clash ?? emptyClash()), muted: !muted } }));
                        if (muted) blip([660, 880]);
                    }}
                    aria-pressed={!muted}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 text-sm font-semibold"
                    style={outline}
                >
                    {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />} Sound {muted ? 'off' : 'on'}
                </button>
            </div>
            <p className="mt-4 max-w-2xl" style={{ color: C.soft }}>
                Right answers hit your opponent. Fast answers and streaks hit harder. A wrong answer or running out of time hits you. Win to climb the
                ranks.
            </p>
            <ul className="mt-4">
                {ARENAS.map((ar) => {
                    const rec = clash.arenas[ar.id] ?? newRecord();
                    const rk = rank(rec.rating);
                    const bot = opponent(ar.id, rec.rating);
                    return (
                        <li key={ar.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t py-5" style={{ borderColor: C.line }}>
                            <div className="min-w-0 flex-[1_1_260px]">
                                <p className="text-xl font-extrabold">{ar.name}</p>
                                <p className="text-sm" style={{ color: C.soft }}>
                                    {ar.blurb}
                                </p>
                                <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                                    <span className="rounded-full border-2 px-3 py-0.5 font-bold" style={badge(rk.name)}>
                                        {rk.name}
                                    </span>
                                    <span style={{ fontFamily: mono }}>{rec.rating}</span>
                                    <span style={{ color: C.soft }}>
                                        {rec.wins}W {rec.losses}L{rec.streak >= 2 ? ` · ${rec.streak} wins in a row` : ''}
                                        {rk.next ? ` · ${rk.next - rec.rating} to next rank` : ''}
                                    </span>
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => start(ar.id)}
                                className={`${btn} min-h-14`}
                                style={solid}
                                aria-label={`Fight ${bot.name} in ${ar.name}`}
                            >
                                <Swords className="size-5" /> Fight {bot.name}
                            </button>
                        </li>
                    );
                })}
            </ul>
            <p className="mt-2 border-t pt-4 text-xs" style={{ borderColor: C.line, color: C.soft }}>
                Solo mode: opponents are computer-controlled health bars, not people. Ranks and progress stay on this device. Security+ questions are
                generated practice built from standard published facts, not official CompTIA material. Misses go to your mistake history in the
                Practice lab.
            </p>
        </div>
    );
}
