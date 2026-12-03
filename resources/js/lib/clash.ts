/**
 * Clash: a solo battle mode on top of the practice engine. You fight a computer opponent; a right answer hits it
 * (harder if you were fast or on a streak), a wrong answer or a timeout hits you. No server and no other players:
 * the "opponent" is only a health bar with a name. All numbers here are pure functions so they can be tested.
 */
import { type ClashRecord, type ClashState, type LabState, type Problem, SKILLS, type TopicId } from './oslab';
import { int, pick, type Rng } from './rng';

export type ArenaId = 'os' | 'sec' | 'py';
export const ARENAS: { id: ArenaId; name: string; blurb: string; topics: TopicId[]; seconds: number; bots: string[] }[] = [
    {
        id: 'os',
        name: 'Operating Systems',
        blurb: 'Your exam topics: fork, semaphores, memory, paging, disks, file systems.',
        topics: ['fork', 'sync', 'mem', 'vm', 'disk', 'fs'],
        seconds: 45,
        bots: ['Zombie Process', 'Race Condition', 'Page Fault', 'Thrasher', 'Deadlock', 'Kernel Panic'],
    },
    {
        id: 'sec',
        name: 'Security+',
        blurb: 'Attacks, ports, crypto, risk maths, controls, incident response.',
        topics: ['sec'],
        seconds: 20,
        bots: ['Script Kiddie', 'Phisher', 'Port Scanner', 'Botnet', 'Ransomware Crew', 'Zero Day'],
    },
    {
        id: 'py',
        name: 'Python reflexes',
        blurb: 'Predict the output, fast. For timed coding tests.',
        topics: ['py'],
        seconds: 30,
        bots: ['Off-By-One', 'Null Pointer', 'Infinite Loop', 'Stack Overflow', 'Heisenbug', 'Segfault'],
    },
];
export const arena = (id: ArenaId) => ARENAS.find((a) => a.id === id)!;

export const START_RATING = 1000;
export const newRecord = (): ClashRecord => ({ rating: START_RATING, wins: 0, losses: 0, streak: 0, bestCombo: 0 });
export const emptyClash = (): ClashState => ({ xp: 0, arenas: {} });

export const RANKS: [number, string][] = [
    [0, 'Bronze'],
    [1000, 'Silver'],
    [1150, 'Gold'],
    [1300, 'Platinum'],
    [1450, 'Diamond'],
    [1600, 'Root'],
];
export function rank(rating: number): { name: string; next: number | null; floor: number } {
    const i = RANKS.findLastIndex(([min]) => rating >= min);
    return { name: RANKS[i][1], floor: RANKS[i][0], next: RANKS[i + 1]?.[0] ?? null };
}
/** Level from experience points: each level needs 100 more than the one before. */
export function level(xp: number): { level: number; into: number; need: number } {
    let lv = 1;
    let left = xp;
    while (left >= lv * 100) {
        left -= lv * 100;
        lv++;
    }
    return { level: lv, into: left, need: lv * 100 };
}

const TIER_RATING = [900, 1050, 1200, 1350, 1500, 1700];
export type Bot = { name: string; tier: number; rating: number; hp: number };
/** The opponent whose rating is closest to yours (ties go to the tougher one). */
export function opponent(id: ArenaId, rating: number): Bot {
    let tier = 0;
    TIER_RATING.forEach((r, i) => {
        if (Math.abs(r - rating) <= Math.abs(TIER_RATING[tier] - rating)) tier = i;
    });
    return { name: arena(id).bots[tier], tier, rating: TIER_RATING[tier], hp: 100 + tier * 15 };
}

export const PLAYER_HP = 100;
export const MAX_ROUNDS = 14;
/** Damage you deal: a base hit, up to +10 for answering fast, +4 per answer in your current streak (up to +20). */
export const hit = (timeLeft: number, combo: number) => 20 + Math.round(10 * Math.min(1, Math.max(0, timeLeft))) + 4 * Math.min(5, combo);
/** Damage you take for a wrong answer or a timeout. Tougher opponents hit harder. */
export const hurt = (tier: number) => 18 + tier * 3;

/** Elo rating change: beating a stronger opponent is worth more; losing to a weaker one costs more. */
export function ratingChange(you: number, bot: number, won: boolean): number {
    const expected = 1 / (1 + 10 ** ((bot - you) / 400));
    const delta = Math.round(32 * ((won ? 1 : 0) - expected));
    return won ? Math.max(delta, 5) : Math.min(delta, -5);
}

export type Outcome = { won: boolean; right: number; rounds: number; bestCombo: number };
export function settle(state: ClashState | undefined, id: ArenaId, bot: Bot, o: Outcome): { state: ClashState; delta: number; xp: number } {
    const s = state ?? emptyClash();
    const rec = s.arenas[id] ?? newRecord();
    const delta = ratingChange(rec.rating, bot.rating, o.won);
    const xp = o.right * 10 + (o.won ? 50 : 10);
    return {
        delta,
        xp,
        state: {
            ...s,
            xp: s.xp + xp,
            arenas: {
                ...s.arenas,
                [id]: {
                    rating: Math.max(0, rec.rating + delta),
                    wins: rec.wins + (o.won ? 1 : 0),
                    losses: rec.losses + (o.won ? 0 : 1),
                    streak: o.won ? rec.streak + 1 : 0,
                    bestCombo: Math.max(rec.bestCombo, o.bestCombo),
                },
            },
        },
    };
}

export type Round = { skill: string; problem: Problem; at: number; seconds: number };
/** One question for a round. Skills you have not mastered come up more often; a skill is not repeated in a battle if avoidable. */
export function pickRound(r: Rng, id: ArenaId, lab: LabState, used: string[]): Round {
    const a = arena(id);
    const all = SKILLS.filter((s) => a.topics.includes(s.topic));
    const pool = all.filter((s) => !used.includes(s.id)).length ? all.filter((s) => !used.includes(s.id)) : all;
    const weighted = pool.flatMap((s) => {
        const box = lab.skills[s.id]?.box;
        return Array(box === undefined || box === 0 ? 3 : box <= 2 ? 2 : 1).fill(s);
    });
    const skill = pick(r, weighted);
    const problem = skill.make(r, lab.skills[skill.id]?.level ?? 1);
    const at = int(r, 0, problem.steps.length - 1);
    return { skill: skill.id, problem, at, seconds: a.seconds + (problem.steps[at].kind === 'number' ? 15 : 0) };
}
