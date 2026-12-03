import { describe, expect, it } from 'vitest';
import {
    buddyAlloc,
    buddyFree,
    buildMock,
    check,
    chooseHole,
    counterFinal,
    diagnose,
    diskOrder,
    emptyLab,
    explore,
    judge,
    mastery,
    nextUp,
    PY,
    readiness,
    record,
    runForks,
    runs,
    seeded,
    simulatePaging,
    SKILLS,
    streak,
    type Block,
    type St,
} from '../oslab';

// Reference answers below are the worked examples in Silberschatz, Operating System Concepts.
const REFS = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1];
const QUEUE = [98, 183, 37, 122, 14, 124, 65, 67];

describe('page replacement simulator', () => {
    it('matches the textbook fault counts (3 frames)', () => {
        expect(simulatePaging(REFS, 3, 'FIFO').faults).toBe(15);
        expect(simulatePaging(REFS, 3, 'LRU').faults).toBe(12);
        expect(simulatePaging(REFS, 3, 'OPT').faults).toBe(9);
    });

    it("shows Belady's anomaly for FIFO", () => {
        const refs = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5];
        expect(simulatePaging(refs, 3, 'FIFO').faults).toBe(9);
        expect(simulatePaging(refs, 4, 'FIFO').faults).toBe(10);
    });
});

describe('disk scheduling simulator', () => {
    it('matches the textbook head movement (head at 53)', () => {
        expect(diskOrder(53, QUEUE, 'FCFS').total).toBe(640);
        expect(diskOrder(53, QUEUE, 'SSTF').total).toBe(236);
        expect(diskOrder(53, QUEUE, 'SSTF').order).toEqual([65, 67, 37, 14, 98, 122, 124, 183]);
        expect(diskOrder(53, QUEUE, 'SCAN', false, 199, false).total).toBe(236); // textbook: 53 → 0 → 183
        expect(diskOrder(53, QUEUE, 'SCAN', false).total).toBe(252); // professor: 53 → 0 → 183 → 199
        expect(diskOrder(53, QUEUE, 'SCAN', false).order).toEqual([37, 14, 65, 67, 98, 122, 124, 183]);
        expect(diskOrder(53, QUEUE, 'C-SCAN', true).total).toBe(382); // 53 → 199 → 0 → 37, jump counted
        expect(diskOrder(53, QUEUE, 'LOOK', true).total).toBe(299); // 53 → 183 → 14
        expect(diskOrder(53, QUEUE, 'C-LOOK', true).total).toBe(322); // 53 → 183 → 14 → 37
        expect(diskOrder(53, QUEUE, 'C-LOOK', true).order).toEqual([65, 67, 98, 122, 124, 183, 14, 37]);
    });
});

describe('fork simulator', () => {
    const X: St = { k: 'print', s: 'X' };
    it('doubles on every plain fork', () => {
        expect(runForks([{ k: 'fork' }, { k: 'fork' }, { k: 'fork' }, X])).toMatchObject({ procs: 8, prints: { X: 8 } });
    });
    it('handles fork() && fork() and fork() || fork(): three processes each', () => {
        expect(runForks([{ k: 'and' }, X]).procs).toBe(3);
        expect(runForks([{ k: 'or' }, X]).procs).toBe(3);
        expect(runForks([{ k: 'and' }, { k: 'fork' }, X]).prints.X).toBe(6);
    });
    it('only the child runs an if (fork() == 0) body, and exit stops it', () => {
        // fork(); if (fork()==0) { fork(); }  → 2, then 2 children, each child forks once more: 6
        expect(runForks([{ k: 'fork' }, { k: 'ifc', body: [{ k: 'fork' }] }, X])).toMatchObject({ procs: 6, prints: { X: 6 } });
        expect(runForks([{ k: 'ifc', body: [{ k: 'print', s: 'C' }], exit: true }, X])).toMatchObject({ procs: 2, prints: { C: 1, X: 1 } });
        expect(runForks([{ k: 'ifp', body: [{ k: 'fork' }] }, X])).toMatchObject({ procs: 3, prints: { X: 3 } });
    });
});

describe('hole selection', () => {
    it('picks the textbook hole for each strategy', () => {
        const holes = [100, 500, 200, 300, 600];
        expect(chooseHole(holes, 212, 'first')).toBe(1);
        expect(chooseHole(holes, 212, 'best')).toBe(3);
        expect(chooseHole(holes, 212, 'worst')).toBe(4);
        expect(chooseHole(holes, 700, 'first')).toBe(-1);
    });
});

describe('every generated problem is well formed', () => {
    it('across many seeds and all three levels', { timeout: 120000 }, () => {
        for (const skill of SKILLS)
            for (let level = 1; level <= 3; level++)
                for (let seed = 1; seed <= 100; seed++) {
                    const p = skill.make(seeded(seed * 7919 + level), level);
                    const where = `${skill.id} L${level} seed ${seed}`;
                    expect(p.steps.length, where).toBeGreaterThan(0);
                    expect(p.skill, where).toBe(skill.id);
                    for (const s of p.steps) {
                        expect(check(s, s.answer), `${where}: ${s.ask}`).toBe(true);
                        expect(s.why.length, where).toBeGreaterThan(10);
                        if (s.kind === 'choice') {
                            expect(s.choices, where).toContain(s.answer);
                            expect(new Set(s.choices).size, `${where}: duplicate choices ${s.choices}`).toBe(s.choices!.length);
                            expect(s.choices!.length, where).toBeGreaterThanOrEqual(2);
                        } else expect(Number.isFinite(Number(s.answer)), `${where}: ${s.answer}`).toBe(true);
                        // An explanation of a mistake must never be attached to a right answer.
                        for (const wrong of Object.keys(s.traps ?? {}))
                            expect(check(s, wrong), `${where}: trap "${wrong}" is correct for "${s.ask}"`).toBe(false);
                    }
                }
    });

    it('the same seed gives the same problem', () => {
        for (const skill of SKILLS) expect(skill.make(seeded(42), 2)).toEqual(skill.make(seeded(42), 2));
    });

    it('page-replacement steps agree with the simulator', () => {
        const p = SKILLS.find((s) => s.id === 'page-lru')!.make(seeded(5), 2);
        const refs = p.setup.split(': ')[1].replace('.', '').split(' ').map(Number);
        expect(p.steps.at(-1)!.answer).toBe(String(simulatePaging(refs, 3, 'LRU').faults));
    });
});

describe('answers and mistakes', () => {
    const step = { ask: '', kind: 'number' as const, answer: '8.33', tol: 0.02, hint: '', why: 'because', traps: { '16': 'full turn' } };
    it('accepts numbers within tolerance and with commas', () => {
        expect(check(step, '8.34')).toBe(true);
        expect(check(step, ' 8.3 ')).toBe(false);
        expect(check(step, '')).toBe(false);
        expect(check({ ...step, answer: '65804', tol: 0 }, '65,804')).toBe(true);
    });
    it('explains a recognised mistake', () => {
        expect(diagnose(step, '16.0')).toBe('full turn');
        expect(diagnose(step, '3')).toBeUndefined();
    });
    it('python snippets have distinct options', () => {
        for (const s of PY) expect(new Set([s.out, ...s.wrong]).size).toBe(s.wrong.length + 1);
    });
});

describe('progress', () => {
    const now = Date.UTC(2026, 11, 2);
    const DAY = 86400000;
    it('a clean problem moves the skill up a box and schedules it later', () => {
        const s = record(undefined, { correct: 4, total: 4, hints: 0 }, now);
        expect(s).toMatchObject({ box: 1, level: 1, due: now + DAY, seen: 1 });
        expect(mastery(s)).toBe(25);
    });
    it('two clean problems in a row raise the difficulty', () => {
        const a = record(undefined, { correct: 4, total: 4, hints: 0 }, now);
        expect(record(a, { correct: 3, total: 3, hints: 0 }, now).level).toBe(2);
    });
    it('a hint keeps the box; a bad problem sends it back to box 0, due now, one level easier', () => {
        const a = record(record(undefined, { correct: 4, total: 4, hints: 0 }, now), { correct: 4, total: 4, hints: 0 }, now);
        expect(record(a, { correct: 4, total: 4, hints: 1 }, now)).toMatchObject({ box: 2, level: 2 });
        expect(record(a, { correct: 1, total: 4, hints: 0 }, now)).toMatchObject({ box: 0, level: 1, due: now });
    });
    it('brings back what you missed first, then new skills in exam order', () => {
        const lab = emptyLab();
        expect(nextUp(lab, now).id).toBe('fork-count');
        lab.skills['fork-count'] = record(undefined, { correct: 2, total: 2, hints: 0 }, now);
        expect(nextUp(lab, now, 'fork-count').id).toBe('fork-trace');
        lab.skills['fork-trace'] = record(undefined, { correct: 0, total: 3, hints: 0 }, now);
        expect(nextUp(lab, now, 'sem-trace').id).toBe('fork-trace');
        expect(nextUp(lab, now, 'fork-trace').id).toBe('fork-loop'); // never the same skill twice in a row
        expect(nextUp(lab, now, undefined, 'py').id).toBe('py-output');
    });
    it('readiness is 0 with no work and 100 when everything is mastered', () => {
        const lab = emptyLab();
        expect(readiness(lab)).toBe(0);
        for (const s of SKILLS) lab.skills[s.id] = { level: 3, box: 4, due: 0, right: 9, wrong: 0, clean: 0, seen: 5 };
        expect(readiness(lab)).toBe(100);
    });
    it('counts a streak of days', () => {
        expect(streak(['2026-12-01', '2026-12-02', '2026-11-29'], '2026-12-02')).toBe(2);
        expect(streak(['2026-12-01'], '2026-12-02')).toBe(1);
        expect(streak(['2026-11-29'], '2026-12-02')).toBe(0);
    });
    it('the mock exam is worth exactly 100 points and leaves out the Python extras', () => {
        const mock = buildMock(seeded(1));
        expect(mock.reduce((a, m) => a + m.points, 0)).toBe(100);
        expect(mock.some((m) => m.topic === 'py')).toBe(false);
        const by = (t: string) => mock.filter((m) => m.topic === t).reduce((a, m) => a + m.points, 0);
        expect([by('fork'), by('sync'), by('mem'), by('vm'), by('disk'), by('fs')]).toEqual([15, 20, 20, 20, 15, 10]);
    });
});

// Worked examples and answers from the course's own slides (numbers only; no slide text is stored here).
describe("matches the professor's worked answers", () => {
    it('disk scheduling: head 55 moving up, cylinders 0-199', () => {
        const q = [176, 79, 34, 60, 92, 11, 44, 114];
        expect(diskOrder(55, q, 'FCFS').total).toBe(505);
        expect(diskOrder(55, q, 'SSTF').order).toEqual([60, 44, 34, 11, 79, 92, 114, 176]);
        expect(diskOrder(55, q, 'SSTF').total).toBe(219);
        expect(diskOrder(55, q, 'SCAN', true).total).toBe(343);
        expect(diskOrder(55, q, 'C-SCAN', true).total).toBe(387);
        expect(diskOrder(55, q, 'LOOK', true).total).toBe(286);
        expect(diskOrder(55, q, 'C-LOOK', true).total).toBe(319);
    });
    it('hole selection with next-fit (previous search stopped at H2)', () => {
        const h = [1, 3, 1.5, 4, 6, 2];
        expect(chooseHole(h, 2, 'first')).toBe(1);
        expect(chooseHole(h, 2, 'next', 1)).toBe(3);
        expect(chooseHole(h, 2, 'best')).toBe(5);
        expect(chooseHole(h, 2, 'worst')).toBe(4);
    });
    it('LD / ST interleavings: counter 10, A adds 1, B adds 2', () => {
        const got = [
            ['A1', 'B1', 'B2', 'A2'],
            ['B1', 'B2', 'A1', 'A2'],
            ['A1', 'B1', 'A2', 'B2'],
            ['B1', 'A1', 'A2', 'B2'],
            ['A1', 'A2', 'B1', 'B2'],
            ['B1', 'A1', 'B2', 'A2'],
        ].map((o) => counterFinal(o, 10, 1, 2));
        expect(got).toEqual([11, 13, 12, 12, 13, 11]);
    });
    it('semaphore placements from the exercises do what the answers say', () => {
        const sec = (s: string) => ({ k: 'sec' as const, s });
        const w = (v: string) => ({ k: 'wait' as const, v });
        const g = (v: string) => ({ k: 'signal' as const, v });
        expect(judge([sec('A'), sec('B'), g('S')], [w('S'), sec('C'), sec('D')], { S: 0 }, 'before').ok).toBe(true);
        expect(judge([w('M'), sec('A'), sec('B'), g('M')], [w('M'), sec('C'), sec('D'), g('M')], { M: 1 }, 'mutex').ok).toBe(true);
        expect(judge([sec('A'), g('S'), w('T'), sec('B')], [sec('C'), g('T'), w('S'), sec('D')], { S: 0, T: 0 }, 'rendezvous').ok).toBe(true);
        expect(judge([sec('A'), w('T'), g('S'), sec('B')], [sec('C'), w('S'), g('T'), sec('D')], { S: 0, T: 0 }, 'rendezvous').why).toMatch(
            /deadlock/,
        );
        // "final value is 12" and "final value is not 13"
        const ld = { k: 'ld' as const };
        const st = { k: 'st' as const };
        const add = (n: number) => ({ k: 'add' as const, n });
        expect([
            ...explore(
                [
                    [ld, add(1), w('X'), st, g('Y')],
                    [ld, add(2), g('X'), w('Y'), st],
                ],
                { X: 0, Y: 0 },
                10,
            ).finals,
        ]).toEqual([12]);
        const not13 = explore(
            [
                [ld, g('X'), add(1), w('Y'), st],
                [ld, g('Y'), add(2), w('X'), st],
            ],
            { X: 0, Y: 0 },
            10,
        );
        expect(not13.deadlock).toBeNull();
        expect([...not13.finals].sort()).toEqual([11, 12]);
    });
    it('deadlock exercise: three cases are no, yes, no', () => {
        const P = (...ws: string[]) => [
            ...ws.map((v) => ({ k: 'wait' as const, v })),
            ...[...ws].reverse().map((v) => ({ k: 'signal' as const, v })),
        ];
        expect(explore([P('s1', 's2'), P('s2', 's3'), P('s1', 's2', 's3')], { s1: 1, s2: 1, s3: 1 }).deadlock).toBeNull();
        expect(explore([P('s1', 's2'), P('s2', 's3'), P('s2', 's3', 's1')], { s1: 1, s2: 1, s3: 1 }).deadlock).toMatch(/waits for/);
        expect(explore([P('s1', 's2'), P('s2', 's3'), P('s2', 's3', 's1')], { s1: 2, s2: 1, s3: 1 }).deadlock).toBeNull();
    });
    it('buddy system: 16K with requests 3.6, 1.5, 1.2, 1.9, 2.7', () => {
        let bs: Block[] = [{ at: 0, size: 16, owner: null }];
        for (const [n, sz] of [
            ['A', 3.6],
            ['B', 1.5],
            ['C', 1.2],
            ['D', 1.9],
            ['E', 2.7],
        ] as [string, number][])
            bs = buddyAlloc(bs, n, sz)!;
        const show = (b: Block[]) => b.map((x) => `${x.size}${x.owner ?? ''}`).join(' ');
        expect(show(bs)).toBe('4A 2B 2C 2D 2 4E');
        bs = buddyFree(buddyFree(bs, 'A'), 'C');
        expect(show(bs)).toBe('4 2B 2 2D 2 4E');
        expect(show(buddyFree(bs, 'B'))).toBe('8 2D 2 4E');
    });
    it('counting method on the bitmap example', () => {
        const bits = '00111100111111000110000001110000'.split('').map((b) => b === '1');
        expect(runs(bits)).toEqual([
            [2, 4],
            [8, 6],
            [17, 2],
            [25, 3],
        ]);
    });
});

describe('Security+ generators', () => {
    it('subnet maths', async () => {
        const { maskOf, network } = await import('../secplus');
        expect(maskOf(24)).toBe('255.255.255.0');
        expect(maskOf(26)).toBe('255.255.255.192');
        expect(maskOf(22)).toBe('255.255.252.0');
        expect(maskOf(30)).toBe('255.255.255.252');
        expect(network([192, 168, 1, 130], 26)).toEqual({ net: '192.168.1.128', broadcast: '192.168.1.191', hosts: 62 });
        expect(network([10, 20, 5, 77], 22)).toEqual({ net: '10.20.4.0', broadcast: '10.20.7.255', hosts: 1022 });
        expect(network([172, 16, 9, 9], 30)).toEqual({ net: '172.16.9.8', broadcast: '172.16.9.11', hosts: 2 });
    });
    it('fact tables have no duplicate keys', async () => {
        const { PORTS, ALGOS, ATTACKS, FACTORS, IR } = await import('../secplus');
        for (const t of [
            PORTS.map((p) => p[0]),
            PORTS.map((p) => String(p[1])),
            ALGOS.map((a) => a[0]),
            ATTACKS.map((a) => a[0]),
            FACTORS.map((f) => f[0]),
            IR,
        ])
            expect(new Set(t).size).toBe(t.length);
        expect(Object.fromEntries(PORTS.map(([s, p]) => [s, p]))).toMatchObject({ SSH: 22, DNS: 53, HTTPS: 443, RDP: 3389, LDAPS: 636, SMB: 445 });
    });
    it('risk maths: SLE = AV × EF and ALE = SLE × ARO', () => {
        for (let seed = 1; seed < 60; seed++) {
            const p = SKILLS.find((s) => s.id === 'sec-risk')!.make(seeded(seed), 2);
            const [av, ef] = [Number(p.setup.match(/worth \$([\d,]+)/)![1].replace(/,/g, '')), Number(p.setup.match(/destroy (\d+)%/)![1])];
            expect(Number(p.steps[0].answer)).toBe((av * ef) / 100);
            const aro = Number(p.steps[1].why.match(/× ([\d.]+) =/)![1]);
            expect(Number(p.steps[1].answer)).toBeCloseTo(Number(p.steps[0].answer) * aro);
        }
    });
    it('are not part of the OS mock exam or readiness', () => {
        expect(buildMock(seeded(2)).some((m) => m.topic === 'sec')).toBe(false);
        expect(nextUp(emptyLab(), 0, undefined, 'sec').id).toBe('sec-cia');
    });
});

describe('clash battle rules', () => {
    it('ranks, levels and matchmaking', async () => {
        const c = await import('../clash');
        expect(c.rank(999).name).toBe('Bronze');
        expect(c.rank(1000)).toEqual({ name: 'Silver', floor: 1000, next: 1150 });
        expect(c.rank(2000).next).toBeNull();
        expect(c.level(0)).toEqual({ level: 1, into: 0, need: 100 });
        expect(c.level(100)).toEqual({ level: 2, into: 0, need: 200 });
        expect(c.level(350)).toEqual({ level: 3, into: 50, need: 300 });
        expect(c.opponent('sec', 1000)).toMatchObject({ tier: 1, name: 'Phisher', rating: 1050 });
        expect(c.opponent('os', 800).tier).toBe(0);
        expect(c.opponent('os', 5000).name).toBe('Kernel Panic');
    });
    it('fast answers and streaks hit harder; damage is capped', async () => {
        const c = await import('../clash');
        expect(c.hit(0, 0)).toBe(20);
        expect(c.hit(1, 0)).toBe(30);
        expect(c.hit(0.5, 2)).toBe(33);
        expect(c.hit(5, 99)).toBe(50);
        expect(c.hurt(3)).toBeGreaterThan(c.hurt(0));
    });
    it('rating: beating a stronger opponent is worth more than a weaker one', async () => {
        const c = await import('../clash');
        expect(c.ratingChange(1000, 1000, true)).toBe(16);
        expect(c.ratingChange(1000, 1000, false)).toBe(-16);
        expect(c.ratingChange(1000, 1200, true)).toBeGreaterThan(c.ratingChange(1000, 900, true));
        expect(c.ratingChange(1600, 900, true)).toBe(5);
        const won = c.settle(undefined, 'sec', c.opponent('sec', 1000), { won: true, right: 5, rounds: 6, bestCombo: 4 });
        expect(won.state.arenas.sec).toMatchObject({ wins: 1, losses: 0, streak: 1, bestCombo: 4 });
        expect(won.state.arenas.sec.rating).toBe(1000 + won.delta);
        expect(won.state.xp).toBe(100);
        expect(c.settle(won.state, 'sec', c.opponent('sec', 1000), { won: false, right: 1, rounds: 5, bestCombo: 1 }).state.arenas.sec).toMatchObject(
            { losses: 1, streak: 0, bestCombo: 4 },
        );
    });
    it('rounds come from the right arena and avoid repeating a skill', async () => {
        const c = await import('../clash');
        const used: string[] = [];
        for (let i = 0; i < 10; i++) {
            const round = c.pickRound(seeded(i + 1), 'sec', emptyLab(), used);
            expect(round.skill.startsWith('sec-')).toBe(true);
            expect(used).not.toContain(round.skill);
            expect(round.problem.steps[round.at]).toBeDefined();
            used.push(round.skill);
        }
        expect(c.pickRound(seeded(3), 'os', emptyLab(), []).seconds).toBeGreaterThanOrEqual(45);
    });
});
