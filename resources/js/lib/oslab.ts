/**
 * Practice lab for an operating-systems exam: every problem is GENERATED (random numbers) and its answer is
 * COMPUTED by the simulators in this file, never typed in by hand. The algorithms are the standard textbook ones
 * (Silberschatz, Galvin, Gagne: Operating System Concepts). Where textbooks and professors differ on a convention
 * (does C-SCAN count the return sweep? is 1 "free" in a bitmap?), the problem states the rule it uses.
 * Nothing here comes from a professor's slides; those become flashcards through lib/slides.ts.
 */

export type Rng = () => number;

/** Small seeded random generator (mulberry32), so a test can replay the exact same problem. */
export function seeded(seed: number): Rng {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const int = (r: Rng, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T>(r: Rng, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
const shuffled = <T>(r: Rng, xs: readonly T[]): T[] => {
    const a = [...xs];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
};
const round2 = (n: number) => Math.round(n * 100) / 100;

export type Tone = 'now' | 'hit' | 'fault' | 'free' | 'used' | 'dim';
export type Cell = { t: string; tone?: Tone };
export type Row = { label: string; cells: Cell[] };
export type Step = {
    ask: string;
    kind: 'choice' | 'number';
    choices?: string[];
    answer: string;
    /** Other answers that are just as right (ties). */
    accept?: string[];
    /** Allowed distance from the answer for numbers. */
    tol?: number;
    unit?: string;
    hint: string;
    why: string;
    /** Wrong answer → what that answer says about the mistake. */
    traps?: Record<string, string>;
    view?: Row[];
    after?: Row[];
};
export type Problem = {
    skill: string;
    title: string;
    setup: string;
    code?: string;
    rules?: string;
    steps: Step[];
    /** Answer options are code: show them in a monospace font. */
    codeChoices?: boolean;
    /** Questions are code: show them in a code block. */
    codeAsks?: boolean;
    /** Where it came from, shown on screen (for the professor's own exercises). */
    source?: string;
};

export type TopicId = 'fork' | 'sync' | 'mem' | 'vm' | 'disk' | 'fs' | 'py';
export const TOPICS: { id: TopicId; name: string; extra?: boolean }[] = [
    { id: 'fork', name: 'Process creation' },
    { id: 'sync', name: 'Synchronization' },
    { id: 'mem', name: 'Dynamic memory' },
    { id: 'vm', name: 'Virtual memory' },
    { id: 'disk', name: 'Mass storage' },
    { id: 'fs', name: 'File systems' },
    { id: 'py', name: 'Python reflexes (timed tests)', extra: true },
];

export type Skill = {
    id: string;
    topic: TopicId;
    name: string;
    /** Supplemental plain-language explanation (textbook-standard, not from lecture slides). */
    explain: string;
    /** Weight inside a 100-point mock exam (0 = not in the mock). */
    points: number;
    make: (r: Rng, level: number) => Problem;
    /** Comes from a private course pack (the professor's own exercises), not generated. */
    pack?: boolean;
};

export const norm = (s: string) => {
    const t = s.trim().replace(/,/g, '');
    return t !== '' && !Number.isNaN(Number(t)) ? String(Number(t)) : t;
};
export function check(step: Step, input: string): boolean {
    if (step.kind === 'number') {
        const n = Number(input.trim().replace(/,/g, ''));
        if (input.trim() === '' || Number.isNaN(n)) return false;
        return Math.abs(n - Number(step.answer)) <= (step.tol ?? 0) + 1e-9;
    }
    return input === step.answer || (step.accept ?? []).includes(input);
}
/** Why this particular wrong answer is wrong, if we recognise the mistake. */
export const diagnose = (step: Step, input: string) => step.traps?.[step.kind === 'number' ? norm(input) : input];

/* ------------------------------------------------------------------ process creation */

export type St =
    | { k: 'fork' }
    | { k: 'and' }
    | { k: 'or' }
    | { k: 'ifc'; body: St[]; exit?: boolean }
    | { k: 'ifp'; body: St[] }
    | { k: 'print'; s: string };

/** Run a tiny C-like program: how many processes exist at the end and how often each label is printed. */
export function runForks(prog: St[]): { procs: number; prints: Record<string, number>; reach: number[] } {
    const prints: Record<string, number> = {};
    const reach = prog.map(() => 0);
    let procs = 1;
    const top = new Map<St, number>(prog.map((s, i) => [s, i]));
    const run = (list: St[]): void => {
        if (!list.length) return;
        const [h, ...rest] = list;
        const at = top.get(h);
        if (at !== undefined) reach[at]++;
        if (h.k === 'print') {
            prints[h.s] = (prints[h.s] ?? 0) + 1;
            run(rest);
        } else if (h.k === 'fork') {
            procs++;
            run(rest); // child
            run(rest); // parent
        } else if (h.k === 'and' || h.k === 'or') {
            // fork() && fork(): only the parent (non-zero) runs the second fork.
            // fork() || fork(): only the child (zero) runs the second fork. Either way: 3 processes continue.
            procs += 2;
            run(rest);
            run(rest);
            run(rest);
        } else if (h.k === 'ifc') {
            procs++;
            run([...h.body, ...(h.exit ? [] : rest)]); // child
            run(rest); // parent
        } else {
            procs++;
            run(rest); // child
            run([...h.body, ...rest]); // parent
        }
    };
    run(prog);
    return { procs, prints, reach };
}

function forkCode(prog: St[], pad = '    '): string[] {
    return prog.flatMap((s) => {
        if (s.k === 'fork') return [`${pad}fork();`];
        if (s.k === 'and') return [`${pad}fork() && fork();`];
        if (s.k === 'or') return [`${pad}fork() || fork();`];
        if (s.k === 'print') return [`${pad}printf("${s.s}\\n");`];
        const head = s.k === 'ifc' ? 'if (fork() == 0) {' : 'if (fork() > 0) {';
        return [`${pad}${head}`, ...forkCode(s.body, pad + '    '), ...(s.k === 'ifc' && s.exit ? [`${pad}    exit(0);`] : []), `${pad}}`];
    });
}
const lineOf = (s: St) =>
    s.k === 'fork'
        ? 'fork();'
        : s.k === 'and'
          ? 'fork() && fork();'
          : s.k === 'or'
            ? 'fork() || fork();'
            : s.k === 'print'
              ? `printf("${s.s}")`
              : s.k === 'ifc'
                ? 'if (fork() == 0) {…}'
                : 'if (fork() > 0) {…}';

function forkCount(r: Rng, level: number): Problem {
    const P: St = { k: 'print', s: 'X' };
    let prog: St[];
    if (level <= 1) prog = [...Array.from({ length: int(r, 2, 3) }, (): St => ({ k: 'fork' })), P];
    else if (level === 2)
        prog = pick(r, [
            (): St[] => [{ k: 'fork' }, { k: 'ifc', body: [{ k: 'fork' }] }, P],
            (): St[] => [{ k: 'ifc', body: [{ k: 'fork' }, { k: 'print', s: 'C' }] }, { k: 'fork' }, P],
            (): St[] => [{ k: 'and' }, { k: 'fork' }, P],
            (): St[] => [{ k: 'fork' }, { k: 'ifp', body: [{ k: 'fork' }] }, P],
        ])();
    else
        prog = pick(r, [
            (): St[] => [{ k: 'fork' }, { k: 'ifc', body: [{ k: 'fork' }, { k: 'print', s: 'C' }], exit: true }, { k: 'fork' }, P],
            (): St[] => [{ k: 'or' }, { k: 'ifc', body: [{ k: 'print', s: 'C' }], exit: true }, P],
            (): St[] => [{ k: 'and' }, { k: 'ifp', body: [{ k: 'fork' }] }, P],
            (): St[] => [{ k: 'ifc', body: [{ k: 'fork' }], exit: true }, { k: 'or' }, P],
        ])();
    const res = runForks(prog);
    const view: Row[] = [
        {
            label: 'Processes that reach each line',
            cells: prog.map((s, i) => ({ t: `${lineOf(s)} ← ${res.reach[i]}` })),
        },
    ];
    const labels = Object.keys(res.prints).sort();
    const sequential = prog.filter((s) => s.k === 'fork').length;
    const steps: Step[] = [
        {
            ask: 'How many processes exist in total when this finishes running, counting the original one?',
            kind: 'number',
            answer: String(res.procs),
            hint: 'Go line by line. Write down how many processes reach each line; every process that executes a fork() adds exactly one more.',
            why: `Count who reaches each line: ${prog.map((s, i) => `${lineOf(s)} is reached by ${res.reach[i]}`).join('; ')}. Every process that runs a fork() adds one new process, which gives ${res.procs} in total.`,
            traps: {
                [String(sequential + 1)]: 'You added one process per fork() line. But the children also keep running and execute the later forks.',
                [String(res.procs - 1)]: 'That is the number of processes created. The question counts the original process too.',
                [String(2 * sequential)]: 'Forks multiply, they do not add: each fork() is executed by every process that reaches it.',
            },
            after: view,
        },
        ...labels.map(
            (l): Step => ({
                ask: `How many times is "${l}" printed?`,
                kind: 'number',
                answer: String(res.prints[l]),
                hint: `Which processes reach the printf("${l}") line? Each of them prints once.`,
                why: `"${l}" is printed once by every process that reaches that line: ${res.prints[l]} time${res.prints[l] === 1 ? '' : 's'}.`,
                traps: { [String(res.procs)]: 'Not every process reaches that line: check which ones enter the if-block or exit early.' },
                after: view,
            }),
        ),
    ];
    return {
        skill: 'fork-count',
        title: 'Count the processes',
        setup: 'Assume every fork() succeeds.',
        code: ['int main() {', ...forkCode(prog), '    return 0;', '}'].join('\n'),
        steps,
    };
}

function forkTrace(r: Rng, level: number): Problem {
    const kind = level <= 1 ? pick(r, ['copy', 'order'] as const) : pick(r, ['copy', 'order', 'exec', 'nowait'] as const);
    if (kind === 'copy') {
        const x = int(r, 2, 9);
        const k = int(r, 2, 9);
        return {
            skill: 'fork-trace',
            title: 'Parent and child: who prints what?',
            setup: 'Assume fork() succeeds.',
            code: `int x = ${x};\nif (fork() == 0) {\n    x = x + ${k};\n    printf("%d\\n", x);\n} else {\n    wait(NULL);\n    printf("%d\\n", x);\n}`,
            steps: [
                {
                    ask: 'What does the CHILD print?',
                    kind: 'number',
                    answer: String(x + k),
                    hint: 'fork() returns 0 in the child, so the child runs the first block.',
                    why: `In the child fork() returns 0, so it runs the first block: x = ${x} + ${k} = ${x + k}.`,
                    traps: { [String(x)]: 'That is the parent. fork() returns 0 in the child, so the child takes the if-branch and adds.' },
                },
                {
                    ask: 'What does the PARENT print?',
                    kind: 'number',
                    answer: String(x),
                    hint: 'After fork() the child has its own copy of every variable.',
                    why: `The child changed its own copy of x. Parent and child have separate address spaces, so the parent still has x = ${x}.`,
                    traps: {
                        [String(x + k)]:
                            'The child changed its own copy. fork() copies the address space; nothing is shared unless you set up shared memory.',
                    },
                },
                {
                    ask: 'Which line is printed first?',
                    kind: 'choice',
                    choices: ["Always the child's", "Always the parent's", 'Either order is possible'],
                    answer: "Always the child's",
                    hint: 'Look at what the parent does before its printf.',
                    why: 'The parent calls wait(NULL) first, which blocks until the child has terminated. So the child always prints first.',
                    traps: {
                        'Either order is possible':
                            'It would be either order without the wait(). wait() makes the parent block until the child ends.',
                    },
                },
            ],
        };
    }
    if (kind === 'order' || kind === 'nowait') {
        const wait = kind === 'order';
        return {
            skill: 'fork-trace',
            title: 'What can the output be?',
            setup: 'Assume fork() succeeds.',
            code: `if (fork() == 0) {\n    printf("A");\n} else {\n${wait ? '    wait(NULL);\n' : ''}    printf("B");\n}\nprintf("C");`,
            steps: [
                {
                    ask: 'How many times is "C" printed?',
                    kind: 'number',
                    answer: '2',
                    hint: 'Which processes get to the last line?',
                    why: 'Neither branch exits, so both the parent and the child continue to the last line. C is printed twice.',
                    traps: { '1': 'The child does not stop at the end of the if-block. It carries on and runs the last line too.' },
                },
                {
                    ask: 'Which outputs are possible?',
                    kind: 'choice',
                    choices: ['Only ACBC', 'Only BCAC', 'ACBC or BCAC only', 'ACBC, BCAC, ABCC or BACC'],
                    answer: wait ? 'Only ACBC' : 'ACBC, BCAC, ABCC or BACC',
                    hint: wait
                        ? 'wait(NULL) holds the parent until the child has finished completely.'
                        : 'With no wait(), the two processes run concurrently.',
                    why: wait
                        ? 'The parent waits until the child has terminated, so the child prints A and then C before the parent prints B and C.'
                        : 'With no wait() the parent and child run concurrently. Each keeps its own order (A before C, B before C), but the two can interleave in any way.',
                    traps: wait
                        ? {
                              'ACBC, BCAC, ABCC or BACC':
                                  'That would be true without wait(). Here the parent blocks until the child is completely done.',
                          }
                        : {
                              'Only ACBC': 'Nothing forces the child to run first: there is no wait().',
                              'ACBC or BCAC only': 'The scheduler can switch between them after any printf, so ABCC and BACC can happen too.',
                          },
                },
            ],
        };
    }
    const n = int(r, 1, 2);
    return {
        skill: 'fork-trace',
        title: 'fork() then exec()',
        setup: 'Assume fork() succeeds and every execlp() succeeds.',
        code: `${'fork();\n'.repeat(n)}execlp("ls", "ls", NULL);\nprintf("done\\n");`,
        steps: [
            {
                ask: 'How many processes run "ls"?',
                kind: 'number',
                answer: String(2 ** n),
                hint: 'How many processes exist after the fork lines? Each one reaches execlp().',
                why: `${n} fork() line${n === 1 ? '' : 's'} give ${2 ** n} processes, and every one of them calls execlp().`,
            },
            {
                ask: 'How many times is "done" printed?',
                kind: 'number',
                answer: '0',
                hint: 'What happens to the rest of a program after a successful exec?',
                why: 'A successful exec replaces the whole program image with "ls". The printf after it no longer exists, so it never runs. exec only returns if it fails.',
                traps: {
                    [String(2 ** n)]: 'exec does not return on success: the process is now running "ls", and the old code after exec is gone.',
                },
            },
        ],
    };
}

/* ------------------------------------------------------------------ synchronization */

const SEM_RULE =
    'Rule used here (textbook version with a waiting queue): wait(S) does S = S - 1, then blocks the caller if S < 0. signal(S) does S = S + 1, then wakes the longest-waiting process if S ≤ 0. So a negative S counts the blocked processes.';

function semTrace(r: Rng, level: number): Problem {
    for (;;) {
        const n = level <= 1 ? 3 : 4;
        let s = int(r, 0, level <= 1 ? 1 : 2);
        const init = s;
        const queue: number[] = [];
        const ops: { p: number; op: 'wait' | 'signal'; s: number; blocked: number[]; woke?: number }[] = [];
        const len = level <= 1 ? 5 : 7;
        let guard = 0;
        while (ops.length < len && guard++ < 200) {
            const p = int(r, 1, n);
            if (queue.includes(p)) continue;
            const op = r() < 0.62 ? 'wait' : 'signal';
            let woke: number | undefined;
            if (op === 'wait') {
                s--;
                if (s < 0) queue.push(p);
            } else {
                s++;
                if (s <= 0) woke = queue.shift();
            }
            ops.push({ p, op, s, blocked: [...queue], woke });
        }
        if (ops.length < len || !ops.some((o) => o.blocked.length) || queue.length === n) continue;
        const names = (q: number[]) => (q.length ? q.map((p) => `P${p}`).join(', ') : 'Nobody');
        const end = names([...queue].sort());
        const all = Array.from({ length: n }, (_, i) => i + 1);
        const others = shuffled(
            r,
            ['Nobody', ...all.map((p) => `P${p}`), ...all.flatMap((a) => all.filter((b) => b > a).map((b) => `P${a}, P${b}`))].filter(
                (x) => x !== end,
            ),
        ).slice(0, 3);
        const steps: Step[] = ops.map((o, i) => {
            const before = i ? ops[i - 1].s : init;
            return {
                ask: `Step ${i + 1}: P${o.p} calls ${o.op}(S). What is S afterwards?`,
                kind: 'number',
                answer: String(o.s),
                hint: o.op === 'wait' ? 'wait always subtracts 1 first, even when S is already 0 or negative.' : 'signal always adds 1.',
                why:
                    o.op === 'wait'
                        ? `wait: S = ${before} - 1 = ${o.s}. ${o.s < 0 ? `S is negative, so P${o.p} blocks.` : `S is not negative, so P${o.p} continues.`}`
                        : `signal: S = ${before} + 1 = ${o.s}. ${o.woke ? `S ≤ 0 means someone was waiting: P${o.woke} is woken.` : 'Nobody was waiting, so nobody is woken.'}`,
                traps:
                    o.op === 'wait' && before <= 0
                        ? {
                              [String(before)]:
                                  'In this version wait() still subtracts 1 when S is 0 or below. That is how the semaphore remembers how many are blocked.',
                          }
                        : undefined,
                view: [
                    { label: `S = ${before} · blocked`, cells: (i ? ops[i - 1].blocked : []).map((p) => ({ t: `P${p}`, tone: 'fault' as Tone })) },
                ],
                after: [{ label: `S = ${o.s} · blocked`, cells: o.blocked.map((p) => ({ t: `P${p}`, tone: 'fault' as Tone })) }],
            };
        });
        steps.push({
            ask: 'Who is still blocked at the end?',
            kind: 'choice',
            choices: shuffled(r, [end, ...others]),
            answer: end,
            hint: 'A process blocks when its wait() leaves S negative, and the longest-waiting one is freed by each signal() that leaves S ≤ 0.',
            why: `Final S = ${s}. ${s < 0 ? `|S| = ${-s} process${s === -1 ? ' is' : 'es are'} blocked: ${end}.` : 'S is not negative, so nobody is blocked.'}`,
        });
        return {
            skill: 'sem-trace',
            title: 'Trace the semaphore',
            setup: `A counting semaphore S starts at ${init}. Processes P1 to P${n} make these calls, one at a time.`,
            rules: SEM_RULE,
            steps,
        };
    }
}

function raceTrace(r: Rng, level: number): Problem {
    for (;;) {
        const x0 = int(r, 0, 5);
        const per = level >= 3 ? 2 : 1;
        // Each increment is LOAD (reg = x), ADD (reg = reg + 1), STORE (x = reg). Interleave two threads at random.
        const left = [per * 3, per * 3];
        const sched: number[] = [];
        while (left[0] + left[1] > 0) {
            const t = left[0] && left[1] ? (r() < 0.5 ? 0 : 1) : left[0] ? 0 : 1;
            sched.push(t);
            left[t]--;
        }
        let x = x0;
        const reg = [0, 0];
        const done = [0, 0];
        const rows = sched.map((t) => {
            const phase = done[t]++ % 3;
            if (phase === 0) reg[t] = x;
            else if (phase === 1) reg[t]++;
            else x = reg[t];
            return { t, phase, reg: reg[t], x };
        });
        const lost = x0 + 2 * per - x;
        if (level <= 1 && lost === 0 && r() < 0.7) continue; // show the bug more often than not
        const label = (o: (typeof rows)[number]) => `T${o.t + 1} ${['LOAD', 'ADD', 'STORE'][o.phase]}`;
        const table = (upTo: number): Row[] => [
            {
                label: 'Schedule (left to right)',
                cells: rows.map((o, i) => ({ t: label(o), tone: i === upTo ? 'now' : i < upTo ? 'dim' : undefined })),
            },
        ];
        const steps: Step[] = rows
            .map((o, i) => ({ o, i }))
            .filter(({ o }) => o.phase === 2)
            .map(({ o, i }) => ({
                ask: `T${o.t + 1} reaches its STORE (highlighted). What value does it write to x?`,
                kind: 'number' as const,
                answer: String(o.reg),
                hint: `T${o.t + 1} stores its own register: whatever x was when T${o.t + 1} did its LOAD, plus 1.`,
                why: `T${o.t + 1} loaded x = ${o.reg - 1} into its register, added 1, and now stores ${o.reg}. It does not look at x again before storing.`,
                view: table(i),
            }));
        steps.push(
            {
                ask: 'What is x at the end?',
                kind: 'number',
                answer: String(x),
                hint: 'x holds whatever the last STORE wrote.',
                why: `The last STORE wrote ${x}. Run one after the other, the result would be ${x0 + 2 * per}.`,
                traps: lost
                    ? { [String(x0 + 2 * per)]: "That is the result with no interleaving. Here one thread overwrote the other's update." }
                    : undefined,
            },
            {
                ask: 'Was an update lost (a race condition showed up)?',
                kind: 'choice',
                choices: ['Yes', 'No'],
                answer: lost ? 'Yes' : 'No',
                hint: `Compare with ${x0} + ${2 * per} increments.`,
                why: lost
                    ? `Yes: ${2 * per} increments should give ${x0 + 2 * per}, but x is ${x}. A thread loaded x, was interrupted, and later stored a stale value. The fix is to make LOAD-ADD-STORE a critical section (a mutex or a semaphore).`
                    : `No: this particular schedule happened to give the right answer, ${x}. The code still has a race condition, because another schedule gives a wrong result.`,
            },
        );
        return {
            skill: 'race',
            title: 'Shared variable, two threads',
            setup: `x starts at ${x0}. Threads T1 and T2 each run x = x + 1 ${per === 1 ? 'once' : 'twice'}, with no lock. The machine does it in three steps: LOAD (register = x), ADD (register + 1), STORE (x = register). Each thread has its own register.`,
            steps,
        };
    }
}

function boundedBuffer(r: Rng, level: number): Problem {
    for (;;) {
        const N = int(r, 2, 3);
        let c = int(r, 0, N);
        const start = c;
        let wp = 0;
        let wc = 0;
        const len = level <= 1 ? 5 : 7;
        const state = (): Row[] => [
            {
                label: `Buffer (${N} slots)`,
                cells: Array.from({ length: N }, (_, i) => ({ t: i < c ? 'item' : 'empty', tone: i < c ? 'used' : ('free' as Tone) })),
            },
            { label: 'Waiting', cells: [{ t: `${wp} producer${wp === 1 ? '' : 's'}` }, { t: `${wc} consumer${wc === 1 ? '' : 's'}` }] },
        ];
        const steps: Step[] = [];
        let blocks = 0;
        for (let i = 0; i < len; i++) {
            const prod = r() < (c >= N ? 0.6 : c === 0 ? 0.35 : 0.5);
            const view = state();
            let answer: string;
            let why: string;
            if (prod) {
                if (c === N) {
                    wp++;
                    blocks++;
                    answer = 'Blocks: buffer is full';
                    why = `All ${N} slots are taken, so wait(empty) blocks the producer until a consumer frees a slot.`;
                } else if (wc > 0) {
                    wc--;
                    answer = 'Goes ahead';
                    why = 'There is a free slot, so the producer adds an item. signal(full) wakes a waiting consumer, which takes it straight away.';
                } else {
                    c++;
                    answer = 'Goes ahead';
                    why = `There is a free slot, so the producer adds an item. The buffer now holds ${c}.`;
                }
            } else if (c === 0) {
                wc++;
                blocks++;
                answer = 'Blocks: buffer is empty';
                why = 'There is nothing to take, so wait(full) blocks the consumer until a producer adds an item.';
            } else if (wp > 0) {
                wp--;
                answer = 'Goes ahead';
                why = 'The consumer takes an item. signal(empty) wakes a waiting producer, which fills the slot again.';
            } else {
                c--;
                answer = 'Goes ahead';
                why = `The consumer takes an item. The buffer now holds ${c}.`;
            }
            steps.push({
                ask: `Step ${i + 1}: a new ${prod ? 'PRODUCER' : 'CONSUMER'} arrives. What happens?`,
                kind: 'choice',
                choices: ['Goes ahead', 'Blocks: buffer is full', 'Blocks: buffer is empty'],
                answer,
                hint: prod ? 'A producer needs an empty slot: it does wait(empty) first.' : 'A consumer needs an item: it does wait(full) first.',
                why,
                traps: prod
                    ? { 'Blocks: buffer is empty': 'An empty buffer is good news for a producer. Producers only block when it is full.' }
                    : { 'Blocks: buffer is full': 'A full buffer is good news for a consumer. Consumers only block when it is empty.' },
                view,
                after: state(),
            });
        }
        if (!blocks) continue;
        steps.push({
            ask: 'How many items are in the buffer at the end?',
            kind: 'number',
            answer: String(c),
            hint: 'Follow the buffer picture step by step.',
            why: `It holds ${c}.`,
        });
        if (level >= 2)
            steps.push({
                ask: 'A producer is changed to do wait(mutex) BEFORE wait(empty). The buffer is full. What happens?',
                kind: 'choice',
                choices: ['Deadlock', 'Nothing changes', 'An item is overwritten', 'Starvation of producers only'],
                answer: 'Deadlock',
                hint: 'The producer now holds mutex while it sleeps on empty. What does a consumer need first?',
                why: 'The producer holds mutex and blocks on empty. A consumer must get mutex to remove an item, but it cannot. Each waits for the other forever: deadlock. That is why wait(empty)/wait(full) comes before wait(mutex).',
            });
        return {
            skill: 'buffer',
            title: 'Producer and consumer',
            setup: `A bounded buffer has ${N} slots and starts with ${start} item${start === 1 ? '' : 's'}. It is protected the standard way: semaphores mutex = 1, empty (free slots) and full (items). A producer does wait(empty), wait(mutex), add, signal(mutex), signal(full). A consumer does wait(full), wait(mutex), remove, signal(mutex), signal(empty). A blocked process finishes its turn as soon as it is woken.`,
            steps,
        };
    }
}

/* ------------------------------------------------------------------ dynamic memory */

export type Fit = 'first' | 'next' | 'best' | 'worst';
/**
 * Index of the hole a request goes to, or -1 if none is big enough.
 * Next-fit (professor's rule): start at the hole AFTER the one where the previous search stopped, and wrap around.
 */
export function chooseHole(holes: number[], req: number, fit: Fit, stoppedAt = -1): number {
    if (fit === 'next') {
        for (let k = 1; k <= holes.length; k++) {
            const i = (stoppedAt + k) % holes.length;
            if (holes[i] >= req) return i;
        }
        return -1;
    }
    let at = -1;
    holes.forEach((h, i) => {
        if (h < req) return;
        if (at === -1) at = i;
        else if (fit === 'best' && h < holes[at]) at = i;
        else if (fit === 'worst' && h > holes[at]) at = i;
    });
    return at;
}

function fitProblem(fit: Fit) {
    return (r: Rng, level: number): Problem => {
        for (;;) {
            const count = level <= 1 ? 4 : 5;
            const holes = shuffled(r, [100, 150, 200, 250, 300, 350, 400, 450, 500, 600]).slice(0, count);
            const start = [...holes];
            const reqs = Array.from({ length: level <= 1 ? 3 : 4 }, () => int(r, 2, 11) * 25 + (level >= 2 ? pick(r, [0, 12, 0, 37]) : 0));
            const name = (i: number) => `Hole ${'ABCDE'[i]}`;
            const opt = (i: number, hs: number[]) => `${name(i)} (${hs[i]}K)`;
            const none = 'None fits: it has to wait';
            const steps: Step[] = [];
            let tie = false;
            let stopped = fit === 'next' ? int(r, 0, count - 1) : -1;
            const startStop = stopped;
            for (const req of reqs) {
                const at = chooseHole(holes, req, fit, stopped);
                const from = stopped;
                if (at >= 0) stopped = at;
                const fits = holes.filter((h) => h >= req);
                if (fit !== 'first' && at >= 0 && fits.filter((h) => h === holes[at]).length > 1) tie = true;
                const view: Row[] = [
                    { label: 'Free holes, in address order', cells: holes.map((h, i) => ({ t: opt(i, holes), tone: h >= req ? 'free' : 'dim' })) },
                ];
                const traps: Record<string, string> = {};
                (['first', 'next', 'best', 'worst'] as Fit[])
                    .filter((f) => f !== fit && (f !== 'next' || fit === 'first'))
                    .forEach((f) => {
                        const other = chooseHole(holes, req, f, from);
                        if (other >= 0 && other !== at)
                            traps[opt(other, holes)] = `That is where ${f}-fit would put it. This question uses ${fit}-fit.`;
                    });
                holes.forEach((h, i) => {
                    if (h < req) traps[opt(i, holes)] = `${name(i)} has only ${h}K, and the request needs ${req}K.`;
                });
                const answer = at < 0 ? none : opt(at, holes);
                const before = at < 0 ? 0 : holes[at];
                if (at >= 0) holes[at] -= req;
                steps.push({
                    ask: `A process asks for ${req}K. Using ${fit}-fit, where does it go?`,
                    kind: 'choice',
                    choices: [...view[0].cells.map((c) => c.t), none],
                    answer,
                    hint:
                        fit === 'first'
                            ? 'Scan from the lowest address and stop at the first hole that is big enough.'
                            : fit === 'next'
                              ? `The previous search stopped at ${name(from)}. Start at the NEXT hole, go forward (wrapping round), take the first one that fits.`
                              : fit === 'best'
                                ? 'Look at every hole that is big enough and take the smallest of them.'
                                : 'Take the largest hole (if it is big enough).',
                    why:
                        at < 0
                            ? `No hole is ${req}K or larger, so the request cannot be placed right now.`
                            : `${fit === 'first' ? `${name(at)} is the first hole in address order with at least ${req}K` : fit === 'next' ? `Starting after ${name(from)} and wrapping round, ${name(at)} is the first hole with at least ${req}K` : fit === 'best' ? `Of the holes that fit, ${name(at)} is the smallest (${before}K), leaving the least leftover` : `${name(at)} is the largest hole (${before}K)`}. It shrinks to ${before - req}K.`,
                    traps,
                    view,
                    after: [
                        { label: 'Free holes afterwards', cells: holes.map((h, i) => ({ t: opt(i, holes), tone: i === at ? 'now' : undefined })) },
                    ],
                });
            }
            if (tie || steps.every((s) => s.answer === none)) continue;
            const total = holes.reduce((a, b) => a + b, 0);
            const biggest = Math.max(...holes);
            steps.push({
                ask: 'How much free memory is left in total (in K)?',
                kind: 'number',
                answer: String(total),
                unit: 'K',
                hint: 'Add up what is left in every hole.',
                why: `${holes.join(' + ')} = ${total}K.`,
            });
            if (level >= 2 && total > biggest)
                steps.push({
                    ask: `A new process needs ${biggest + 1}K. Total free memory is ${total}K. Can it be placed without compaction?`,
                    kind: 'choice',
                    choices: ['Yes', 'No: external fragmentation', 'No: internal fragmentation'],
                    answer: 'No: external fragmentation',
                    hint: 'It needs one contiguous hole.',
                    why: `There is enough free memory in total (${total}K), but the largest single hole is ${biggest}K. Free memory split into pieces that are too small is external fragmentation. Compaction would merge the holes.`,
                    traps: {
                        'No: internal fragmentation':
                            'Internal fragmentation is wasted space inside an allocated block. Here the waste is between blocks: external.',
                        Yes: 'The memory has to be one contiguous piece, and no single hole is big enough.',
                    },
                });
            return {
                skill: `fit-${fit}`,
                title: `${fit[0].toUpperCase()}${fit.slice(1)}-fit allocation`,
                setup: `Memory has these free holes, listed in address order: ${start.map((h, i) => `${name(i)} = ${h}K`).join(', ')}. Requests arrive one at a time. A hole that is used shrinks; the leftover stays where it was.${fit === 'next' ? ` The previous search stopped at ${name(startStop)}.` : ''}`,
                steps,
            };
        }
    };
}

function translate(r: Rng, level: number): Problem {
    const size = level <= 1 ? pick(r, [100, 1000]) : pick(r, [256, 512, 1024, 2048, 4096]);
    const pages = level <= 1 ? 4 : 6;
    const frames = shuffled(
        r,
        Array.from({ length: 12 }, (_, i) => i + 1),
    ).slice(0, pages);
    const p = int(r, 0, pages - 1);
    const off = int(r, 1, size - 1);
    const logical = p * size + off;
    const f = frames[p];
    const table: Row[] = [
        { label: 'Page table: page → frame', cells: frames.map((fr, i) => ({ t: `${i} → ${fr}`, tone: i === p ? 'now' : undefined })) },
    ];
    const plain: Row[] = [{ label: 'Page table: page → frame', cells: frames.map((fr, i) => ({ t: `${i} → ${fr}` })) }];
    return {
        skill: 'translate',
        title: 'Logical to physical address',
        setup: `Page size is ${size.toLocaleString('en-US')} bytes. Translate logical address ${logical.toLocaleString('en-US')} (decimal).`,
        steps: [
            {
                ask: 'Which page number is it on?',
                kind: 'number',
                answer: String(p),
                hint: 'Divide the address by the page size and keep the whole-number part.',
                why: `${logical} ÷ ${size} = ${p} remainder ${off}. The quotient is the page number: ${p}.`,
                traps: {
                    [String(off)]: 'That is the remainder, which is the offset. The page number is the quotient.',
                    [String(p + 1)]: 'Pages are numbered from 0.',
                },
                view: plain,
            },
            {
                ask: 'What is the offset inside that page?',
                kind: 'number',
                answer: String(off),
                hint: 'The remainder of the same division.',
                why: `${logical} - ${p} × ${size} = ${off}. The offset is never changed by translation.`,
                view: plain,
            },
            {
                ask: 'What is the physical address?',
                kind: 'number',
                answer: String(f * size + off),
                hint: 'Look up the frame for that page, then frame × page size + offset.',
                why: `Page ${p} is in frame ${f}. Physical address = ${f} × ${size} + ${off} = ${f * size + off}.`,
                traps: {
                    [String(logical)]: 'That is the logical address again. Swap the page number for its frame number.',
                    [String(f * size)]: 'You found the start of the frame but dropped the offset.',
                    [String(f + off)]: 'Multiply the frame number by the page size before adding the offset.',
                },
                view: table,
            },
        ],
    };
}

function addressBits(r: Rng, level: number): Problem {
    const n = pick(r, [10, 11, 12, 13]);
    const m = n + int(r, level <= 1 ? 4 : 8, level <= 1 ? 10 : 20);
    const q = n + int(r, 4, m - n);
    const pow = (e: number) => `2^${e}`;
    return {
        skill: 'addr-bits',
        title: 'Split an address into bits',
        setup: `A system has a ${m}-bit logical address, a page size of 2^${n} bytes (${(2 ** n).toLocaleString('en-US')}), and 2^${q} bytes of physical memory.`,
        steps: [
            {
                ask: 'How many bits is the offset?',
                kind: 'number',
                answer: String(n),
                hint: 'The offset must be able to name every byte in one page.',
                why: `A page has 2^${n} bytes, so the offset needs ${n} bits.`,
            },
            {
                ask: 'How many bits is the page number?',
                kind: 'number',
                answer: String(m - n),
                hint: 'Logical address bits minus offset bits.',
                why: `${m} - ${n} = ${m - n} bits.`,
                traps: { [String(q - n)]: 'That is the frame number (physical side). The page number comes from the logical address.' },
            },
            {
                ask: 'How many entries does a single-level page table have?',
                kind: 'choice',
                choices: [...new Set([pow(m - n), pow(n), pow(m), pow(q - n)])],
                answer: pow(m - n),
                hint: 'One entry per page.',
                why: `There is one entry per page, and ${m - n} page-number bits give 2^${m - n} pages.`,
            },
            {
                ask: 'How many bits is the frame number?',
                kind: 'number',
                answer: String(q - n),
                hint: 'Physical address bits minus offset bits.',
                why: `Physical memory is 2^${q} bytes, so physical addresses are ${q} bits. ${q} - ${n} = ${q - n} bits for the frame number.`,
                traps: { [String(m - n)]: 'That is the page number. Frames are counted in physical memory.' },
            },
        ],
    };
}

function segmentation(r: Rng, level: number): Problem {
    const segs = Array.from({ length: 4 }, () => ({ base: int(r, 2, 60) * 100, limit: int(r, 1, 12) * 100 }));
    const view: Row[] = [{ label: 'Segment table: segment → base, limit', cells: segs.map((s, i) => ({ t: `${i} → ${s.base}, ${s.limit}` })) }];
    const steps: Step[] = [];
    const asks = level <= 1 ? 2 : 3;
    for (let i = 0; i < asks; i++) {
        const s = int(r, 0, 3);
        const legal = i === 0 ? true : i === 1 ? false : r() < 0.5;
        const d = legal ? int(r, 1, segs[s].limit - 1) : segs[s].limit + int(r, 0, 3) * 50;
        steps.push({
            ask: `Logical address <segment ${s}, offset ${d}>: legal, or does it trap?`,
            kind: 'choice',
            choices: ['Legal', 'Trap (addressing error)'],
            answer: legal ? 'Legal' : 'Trap (addressing error)',
            hint: 'Compare the offset with the limit of that segment.',
            why: legal
                ? `Offset ${d} is less than the limit ${segs[s].limit}, so it is legal.`
                : `Offset ${d} is not less than the limit ${segs[s].limit}. Legal offsets run from 0 to limit - 1, so the hardware traps.`,
            traps: d === segs[s].limit ? { Legal: 'An offset equal to the limit is one past the end. Legal offsets are 0 to limit - 1.' } : undefined,
            view,
        });
        if (legal)
            steps.push({
                ask: 'What is its physical address?',
                kind: 'number',
                answer: String(segs[s].base + d),
                hint: 'Base + offset.',
                why: `Base ${segs[s].base} + offset ${d} = ${segs[s].base + d}.`,
                traps: { [String(segs[s].limit + d)]: 'Add the base, not the limit. The limit is only used for the legality check.' },
                view,
            });
    }
    return {
        skill: 'segment',
        title: 'Segmentation: legal or trap?',
        setup: 'Each segment has a base (where it starts in physical memory) and a limit (its length).',
        steps,
    };
}

/* ------------------------------------------------------------------ virtual memory */

export type Replace = 'FIFO' | 'LRU' | 'OPT' | 'SC';
export type PageEvent = {
    ref: number;
    hit: boolean;
    victim: number | null;
    ties: number[];
    before: (number | null)[];
    frames: (number | null)[];
    fifoVictim: number | null;
    lruVictim: number | null;
    /** Second chance: FIFO queue (front first) with reference bits, before and after this reference. */
    queueBefore: string[];
    queueAfter: string[];
};

/** Page-replacement simulator. Frames keep their slot; a replaced page is swapped in place. */
export function simulatePaging(refs: number[], n: number, algo: Replace): { events: PageEvent[]; faults: number } {
    const frames: (number | null)[] = Array(n).fill(null);
    const loaded: number[] = []; // load order, oldest first
    const lastUse = new Map<number, number>();
    const bit = new Map<number, number>(); // second chance: reference bits
    const events: PageEvent[] = [];
    let faults = 0;
    const q = () => loaded.map((p) => `${p}${algo === 'SC' ? `(${bit.get(p) ?? 0})` : ''}`);
    refs.forEach((ref, i) => {
        const before = [...frames];
        const queueBefore = q();
        const hit = frames.includes(ref);
        let victim: number | null = null;
        let ties: number[] = [];
        let fifoVictim: number | null = null;
        let lruVictim: number | null = null;
        if (!hit) {
            faults++;
            const free = frames.indexOf(null);
            if (free >= 0) frames[free] = ref;
            else {
                const inMem = frames as number[];
                fifoVictim = loaded[0];
                lruVictim = [...inMem].sort((a, b) => lastUse.get(a)! - lastUse.get(b)!)[0];
                if (algo === 'SC') {
                    // Look at the front of the FIFO queue: bit 1 → clear it and move the page to the back; bit 0 → evict.
                    for (;;) {
                        const head = loaded[0];
                        if (bit.get(head)) {
                            bit.set(head, 0);
                            loaded.push(loaded.shift()!);
                        } else {
                            victim = head;
                            break;
                        }
                    }
                } else if (algo === 'FIFO') victim = fifoVictim;
                else if (algo === 'LRU') victim = lruVictim;
                else {
                    const next = (p: number) => {
                        const at = refs.indexOf(p, i + 1);
                        return at < 0 ? Infinity : at;
                    };
                    const far = Math.max(...inMem.map(next));
                    ties = inMem.filter((p) => next(p) === far);
                    victim = ties[0];
                }
                frames[frames.indexOf(victim)] = ref;
                loaded.splice(loaded.indexOf(victim), 1);
            }
            loaded.push(ref);
        }
        lastUse.set(ref, i);
        bit.set(ref, 1); // set on every reference, including the one that loads it
        events.push({ ref, hit, victim, ties, before, frames: [...frames], fifoVictim, lruVictim, queueBefore, queueAfter: q() });
    });
    return { events, faults };
}

function replacement(algo: Replace) {
    return (r: Rng, level: number): Problem => {
        for (;;) {
            const n = level >= 3 ? 4 : 3;
            const len = level <= 1 ? 8 : level === 2 ? 10 : 12;
            const refs: number[] = [];
            while (refs.length < len) {
                const recent = refs.slice(-3);
                refs.push(recent.length && r() < 0.35 ? pick(r, recent) : int(r, 0, n + 2));
            }
            const { events, faults } = simulatePaging(refs, n, algo);
            if (events.filter((e) => e.victim !== null).length < 2 || !events.some((e) => e.hit)) continue;
            const cells = (fr: (number | null)[], mark?: number): Cell[] =>
                fr.map((p) => ({ t: p === null ? '–' : String(p), tone: p === null ? 'free' : p === mark ? 'now' : 'used' }));
            const strip = (i: number): Row => ({
                label: 'Reference string',
                cells: refs.map((p, j) => ({ t: String(p), tone: j === i ? 'now' : j < i ? 'dim' : undefined })),
            });
            const steps: Step[] = events.map((e, i) => {
                const inMem = e.before.filter((p): p is number => p !== null);
                const evict = (p: number) => `Fault: evict ${p}`;
                const answer = e.hit ? 'Hit' : e.victim === null ? 'Fault: use a free frame' : evict(e.victim);
                const traps: Record<string, string> = {};
                if (e.hit) {
                    traps['Fault: use a free frame'] = `Page ${e.ref} is already in a frame, so this is a hit.`;
                    inMem.forEach((p) => (traps[evict(p)] = `Page ${e.ref} is already in memory. A hit never evicts anything.`));
                } else {
                    traps.Hit = `Page ${e.ref} is not in any frame right now, so it is a page fault.`;
                    if (e.victim === null)
                        inMem.forEach((p) => (traps[evict(p)] = 'There is still a free frame. Nothing is evicted until every frame is full.'));
                    else {
                        traps['Fault: use a free frame'] = 'Every frame is full, so one page has to leave.';
                        if (algo === 'SC' && e.fifoVictim !== e.victim)
                            traps[evict(e.fifoVictim!)] =
                                `${e.fifoVictim} is at the front of the queue, but its reference bit is 1: it gets a second chance (bit cleared, moved to the back).`;
                        if (algo !== 'FIFO' && algo !== 'SC' && e.fifoVictim !== e.victim && !e.ties.includes(e.fifoVictim!))
                            traps[evict(e.fifoVictim!)] =
                                `That is the page that was loaded first, which is FIFO. ${algo === 'LRU' ? 'LRU looks at when each page was last USED, not when it was loaded.' : 'OPT looks forward: which page is needed furthest in the future?'}`;
                        if (algo !== 'LRU' && algo !== 'SC' && e.lruVictim !== e.victim && !e.ties.includes(e.lruVictim!))
                            traps[evict(e.lruVictim!)] =
                                `That is the least recently used page, which is LRU. ${algo === 'FIFO' ? 'FIFO ignores use: it evicts the page that has been in memory longest.' : 'OPT looks forward, not backward.'}`;
                    }
                }
                let why: string;
                if (e.hit)
                    why = `Page ${e.ref} is already in memory: a hit. Frames do not change${algo === 'LRU' ? ', but it becomes the most recently used page' : algo === 'FIFO' ? ' (and a hit does not change the FIFO order)' : algo === 'SC' ? `, but its reference bit is set to 1. The queue order stays the same` : ''}.`;
                else if (e.victim === null)
                    why = `Page ${e.ref} is not in memory: a fault. A frame is still free, so it is loaded there with no eviction.`;
                else if (algo === 'FIFO')
                    why = `Fault. Page ${e.victim} has been in memory the longest (it was loaded before the others), so FIFO evicts it.`;
                else if (algo === 'SC') {
                    const skipped = e.queueBefore.filter((x) => x.endsWith('(1)')).map((x) => x.split('(')[0]);
                    const passed = e.queueBefore.slice(
                        0,
                        e.queueBefore.findIndex((x) => x.startsWith(`${e.victim}(`)),
                    );
                    why = `Fault. Queue front first: ${e.queueBefore.join(', ')}. ${passed.length ? `${passed.map((x) => x.split('(')[0]).join(', ')} had bit 1: cleared and sent to the back. ` : ''}${e.victim} has bit 0, so it is evicted.${skipped.length && passed.length === e.queueBefore.length ? '' : ''}`;
                } else if (algo === 'LRU') why = `Fault. Looking back through the string, page ${e.victim} was used longest ago, so LRU evicts it.`;
                else {
                    const nextUse = inMem.map((p) => {
                        const at = refs.indexOf(p, i + 1);
                        return `${p}: ${at < 0 ? 'never again' : `position ${at + 1}`}`;
                    });
                    why = `Fault. Next use of each page in memory is ${nextUse.join(', ')}. OPT evicts the one needed furthest away: ${e.victim}${e.ties.length > 1 ? ` (${e.ties.join(' and ')} are equally good choices)` : ''}.`;
                }
                return {
                    ask: `Reference ${i + 1}: page ${e.ref}. What happens?`,
                    kind: 'choice',
                    choices: ['Hit', 'Fault: use a free frame', ...inMem.map(evict)],
                    answer,
                    accept: e.ties.map(evict),
                    hint:
                        algo === 'FIFO'
                            ? 'First check if the page is already in a frame. If you must evict, pick the page that was loaded earliest.'
                            : algo === 'SC'
                              ? 'First check if the page is already in a frame (a hit just sets its bit to 1). On a fault, walk the queue from the front: bit 1 → clear it and move that page to the back; the first page with bit 0 is evicted.'
                              : algo === 'LRU'
                                ? 'First check if the page is already in a frame. If you must evict, scan the string backwards: which page in memory was used longest ago?'
                                : 'First check if the page is already in a frame. If you must evict, scan the string forwards: which page in memory is used last, or never again?',
                    why,
                    traps,
                    view: [
                        strip(i),
                        { label: 'Frames now', cells: cells(e.before) },
                        ...(algo === 'SC' ? [{ label: 'Queue, front first (reference bit)', cells: e.queueBefore.map((t) => ({ t })) }] : []),
                    ],
                    after: [
                        strip(i),
                        { label: 'Frames afterwards', cells: cells(e.frames, e.ref) },
                        ...(algo === 'SC' ? [{ label: 'Queue afterwards', cells: e.queueAfter.map((t) => ({ t })) }] : []),
                    ],
                };
            });
            steps.push({
                ask: 'How many page faults were there in total?',
                kind: 'number',
                answer: String(faults),
                hint: 'Count every reference that was not a hit, including the ones that filled free frames.',
                why: `${faults} of the ${len} references were faults, and ${len - faults} were hits.`,
                traps: {
                    [String(events.filter((e) => e.victim !== null).length)]:
                        'You counted only the evictions. Loading into a free frame is a page fault too.',
                },
            });
            return {
                skill: `page-${algo.toLowerCase()}`,
                title: `${algo === 'SC' ? 'Second-chance' : algo} page replacement`,
                setup: `${n} frames, all empty at the start. Reference string: ${refs.join(' ')}.`,
                rules:
                    algo === 'FIFO'
                        ? 'FIFO: evict the page that has been in memory longest.'
                        : algo === 'SC'
                          ? 'Second chance (FIFO with a reference bit): on a fault, look at the front of the queue. Bit 0: evict it. Bit 1: clear the bit and move the page to the back, then look again. Rule used here (the slides do not say): every reference sets the bit to 1, including the one that loads the page.'
                          : algo === 'LRU'
                            ? 'LRU: evict the page whose last use is furthest in the past.'
                            : 'OPT (optimal): evict the page whose next use is furthest in the future.',
                steps,
            };
        }
    };
}

function tlbEat(r: Rng): Problem {
    const a = pick(r, [80, 90, 95, 98]);
    const e = pick(r, [10, 20]);
    const m = pick(r, [100, 200]);
    const hit = e + m;
    const miss = e + 2 * m;
    const eat = round2((a / 100) * hit + (1 - a / 100) * miss);
    return {
        skill: 'eat-tlb',
        title: 'Effective access time with a TLB',
        setup: `A TLB lookup takes ${e} ns. One memory access takes ${m} ns. The TLB hit ratio is ${a}%. Single-level page table.`,
        rules: `This version counts the TLB lookup time. Some textbooks ignore it (${e} ns would be 0): use whichever your course uses.`,
        steps: [
            {
                ask: 'How long does a reference take on a TLB hit (ns)?',
                kind: 'number',
                answer: String(hit),
                unit: 'ns',
                hint: 'TLB lookup, then one memory access for the data.',
                why: `${e} (TLB) + ${m} (the data) = ${hit} ns.`,
            },
            {
                ask: 'How long on a TLB miss (ns)?',
                kind: 'number',
                answer: String(miss),
                unit: 'ns',
                hint: 'TLB lookup, then the page table in memory, then the data.',
                why: `${e} (TLB) + ${m} (page table) + ${m} (the data) = ${miss} ns.`,
                traps: {
                    [String(2 * m)]: 'The TLB was still searched before the miss was known: add its lookup time.',
                    [String(hit)]: 'On a miss the page table in memory must be read too: one extra memory access.',
                },
            },
            {
                ask: 'What is the effective access time (ns)?',
                kind: 'number',
                answer: String(eat),
                tol: 0.05,
                unit: 'ns',
                hint: 'Weighted average: hit ratio × hit time + miss ratio × miss time.',
                why: `${a / 100} × ${hit} + ${round2(1 - a / 100)} × ${miss} = ${eat} ns.`,
            },
        ],
    };
}

function demandEat(r: Rng): Problem {
    const ma = pick(r, [100, 200]);
    const ms = pick(r, [4, 8, 10]);
    const k = pick(r, [1000, 2000, 5000, 10000]);
    const fault = ms * 1_000_000;
    const eat = round2((1 - 1 / k) * ma + fault / k);
    return {
        skill: 'eat-demand',
        title: 'Effective access time with page faults',
        setup: `Memory access time is ${ma} ns. Servicing a page fault takes ${ms} ms. One access in ${k.toLocaleString('en-US')} causes a page fault.`,
        steps: [
            {
                ask: 'What is the page-fault service time in nanoseconds?',
                kind: 'number',
                answer: String(fault),
                unit: 'ns',
                hint: '1 ms = 1,000,000 ns.',
                why: `${ms} ms × 1,000,000 = ${fault.toLocaleString('en-US')} ns. Mixing units is the most common mistake in this formula.`,
                traps: { [String(ms * 1000)]: 'That is microseconds. A millisecond is a million nanoseconds.' },
            },
            {
                ask: 'What is the effective access time (ns)?',
                kind: 'number',
                answer: String(eat),
                tol: 0.5,
                unit: 'ns',
                hint: 'EAT = (1 - p) × memory access + p × fault time, with p = 1/' + k + '.',
                why: `p = 1/${k}. EAT = (1 - p) × ${ma} + p × ${fault.toLocaleString('en-US')} = ${eat.toLocaleString('en-US')} ns. One rare fault dominates everything else.`,
            },
        ],
    };
}

function workingSet(r: Rng, level: number): Problem {
    const delta = level <= 1 ? 3 : pick(r, [4, 5]);
    const len = delta + 6;
    const refs: number[] = [];
    while (refs.length < len) refs.push(refs.length && r() < 0.4 ? pick(r, refs.slice(-2)) : int(r, 1, 6));
    const steps: Step[] = [0, 1].map((k) => {
        const t = delta + 1 + k * 3 + int(r, 0, 1);
        const window = refs.slice(t - delta, t);
        const ws = [...new Set(window)].sort((a, b) => a - b);
        return {
            ask: `Right after reference number ${t}, how many pages are in the working set?`,
            kind: 'number' as const,
            answer: String(ws.length),
            hint: `Take the last ${delta} references up to and including number ${t}, and count the different pages.`,
            why: `The last ${delta} references are ${window.join(' ')}. The different pages are {${ws.join(', ')}}: ${ws.length} page${ws.length === 1 ? '' : 's'}.`,
            traps:
                ws.length < delta ? { [String(delta)]: 'Count each page once. Repeated references do not make the working set bigger.' } : undefined,
            view: [
                {
                    label: 'Reference string (numbered from 1)',
                    cells: refs.map((p, j) => ({ t: String(p), tone: j >= t - delta && j < t ? 'now' : 'dim' })),
                },
            ],
        };
    });
    return {
        skill: 'working-set',
        title: 'Working set',
        setup: `Reference string: ${refs.join(' ')}. The working-set window is Δ = ${delta} references.`,
        rules: 'Working set at time t: the set of different pages in the most recent Δ references (including reference t).',
        steps,
    };
}

/* ------------------------------------------------------------------ mass storage */

export type DiskAlgo = 'FCFS' | 'SSTF' | 'SCAN' | 'C-SCAN' | 'LOOK' | 'C-LOOK';
/** Order requests are served in, every position the head visits, and the total distance moved. */
/**
 * scanBothEnds: the professor's SCAN goes to the end of the disk, reverses, and goes on to the OTHER end too (his diagram
 * shows both trips to the ends). The textbook version stops at the last request on the way back: pass false.
 */
export function diskOrder(
    head: number,
    queue: number[],
    algo: DiskAlgo,
    up = true,
    max = 199,
    scanBothEnds = true,
): { order: number[]; path: number[]; total: number } {
    const asc = [...queue].sort((a, b) => a - b);
    const above = asc.filter((c) => c >= head);
    const below = asc.filter((c) => c < head);
    let order: number[];
    let path: number[];
    if (algo === 'FCFS') order = path = [...queue];
    else if (algo === 'SSTF') {
        const left = [...queue];
        order = [];
        let at = head;
        while (left.length) {
            const next = left.reduce((a, b) => (Math.abs(b - at) < Math.abs(a - at) ? b : a));
            left.splice(left.indexOf(next), 1);
            order.push(next);
            at = next;
        }
        path = order;
    } else {
        const first = up ? above : [...below].reverse();
        const far = up ? below : above;
        const wrap = algo === 'C-SCAN' || algo === 'C-LOOK';
        const second = wrap ? (up ? far : [...far].reverse()) : up ? [...far].reverse() : far;
        order = [...first, ...second];
        const end = up ? max : 0;
        const edges = !second.length ? [] : algo === 'SCAN' ? [end] : algo === 'C-SCAN' ? [end, max - end] : [];
        path = [...first, ...edges, ...second, ...(algo === 'SCAN' && scanBothEnds && second.length ? [max - end] : [])];
    }
    let total = 0;
    let at = head;
    for (const p of path) {
        total += Math.abs(p - at);
        at = p;
    }
    return { order, path, total };
}

const DISK_RULES: Record<DiskAlgo, string> = {
    FCFS: 'FCFS: serve requests in the order they arrived.',
    SSTF: 'SSTF: always serve the pending request closest to the head.',
    SCAN: 'SCAN (elevator): keep moving in the current direction serving requests, go all the way to the end of the disk, reverse, and go all the way to the other end. Rule used here (as drawn in your slides): both trips to the ends count, even past the last request.',
    'C-SCAN':
        'C-SCAN: serve requests while moving in one direction to the last cylinder, jump back to the other end without serving, and continue in the same direction. Rule used here: the jump back COUNTS as head movement. Check your course: some instructors do not count it.',
    LOOK: 'LOOK: like SCAN, but reverse at the last request in that direction instead of going to the end of the disk.',
    'C-LOOK':
        'C-LOOK: like C-SCAN, but only go as far as the last request, then jump to the furthest request at the other side. Rule used here: the jump COUNTS as head movement.',
};

function diskProblem(algo: DiskAlgo) {
    return (r: Rng, level: number): Problem => {
        for (;;) {
            const max = 199;
            const count = level <= 1 ? 5 : level === 2 ? 6 : 8;
            const head = int(r, 30, 160);
            const queue = shuffled(
                r,
                Array.from({ length: max - 1 }, (_, i) => i + 1).filter((c) => Math.abs(c - head) > 2),
            ).slice(0, count);
            const up = r() < 0.75; // the professor's examples move toward higher cylinders
            if (!queue.some((c) => c > head) || !queue.some((c) => c < head)) continue;
            // No ties: at every SSTF step the nearest request must be unique.
            const sstf = diskOrder(head, queue, 'SSTF');
            let at = head;
            let pend = [...queue];
            let tie = false;
            for (const next of sstf.order) {
                if (pend.filter((c) => Math.abs(c - at) === Math.abs(next - at)).length > 1) tie = true;
                pend = pend.filter((c) => c !== next);
                at = next;
            }
            if (tie) continue;
            const { order, path, total } = diskOrder(head, queue, algo, up, max);
            const directional = algo !== 'FCFS' && algo !== 'SSTF';
            const steps: Step[] = [];
            let pos = head;
            let pending = [...queue];
            order.forEach((next, i) => {
                const sorted = [...pending].sort((a, b) => a - b);
                const traps: Record<string, string> = {};
                const nearest = pending.reduce((a, b) => (Math.abs(b - pos) < Math.abs(a - pos) ? b : a));
                if (algo !== 'SSTF' && nearest !== next)
                    traps[String(nearest)] = `${nearest} is the closest request, which is what SSTF would pick. This is ${algo}.`;
                if (algo !== 'FCFS' && pending[0] !== next)
                    traps[String(pending[0])] = `${pending[0]} arrived first, which is what FCFS would pick. This is ${algo}.`;
                const view: Row[] = [
                    {
                        label: `Head at ${pos}${directional ? `, moving ${up ? 'up (toward 199)' : 'down (toward 0)'} at the start` : ''} · pending, sorted`,
                        cells: sorted.map((c) => ({ t: String(c) })),
                    },
                    ...(algo === 'FCFS' ? [{ label: 'Arrival order', cells: pending.map((c) => ({ t: String(c) })) }] : []),
                ];
                let why: string;
                if (algo === 'FCFS') why = `${next} is the oldest request still waiting. The head moves ${Math.abs(next - pos)}.`;
                else if (algo === 'SSTF') why = `From ${pos}, the closest pending request is ${next} (distance ${Math.abs(next - pos)}).`;
                else {
                    const same = up ? next >= pos : next <= pos;
                    const firstLeg = i < order.length - (up ? queue.filter((c) => c < head).length : queue.filter((c) => c >= head).length);
                    why = firstLeg
                        ? `The head keeps moving ${up ? 'up' : 'down'}, and ${next} is the next request in that direction.`
                        : algo === 'SCAN' || algo === 'LOOK'
                          ? `Nothing is left in the ${up ? 'up' : 'down'} direction, so the head has reversed. ${next} is the next request on the way back.`
                          : `Nothing is left ahead, so the head jumped to the other side and is sweeping ${up ? 'up' : 'down'} again. ${next} comes first.`;
                    if (!same && firstLeg) why = `${next} is next.`;
                }
                if (pending.length > 1)
                    steps.push({
                        ask: `Request ${i + 1} of ${order.length}: which cylinder is served next?`,
                        kind: 'choice',
                        choices: sorted.map(String),
                        answer: String(next),
                        hint: DISK_RULES[algo].split('. Rule used')[0],
                        why,
                        traps,
                        view,
                    });
                pending = pending.filter((c) => c !== next);
                pos = next;
            });
            const legs = [head, ...path];
            steps.push({
                ask: 'What is the total head movement, in cylinders?',
                kind: 'number',
                answer: String(total),
                unit: 'cylinders',
                hint: 'Write the head path in order, then add up the distance of every move.',
                why: `Path: ${legs.join(' → ')}. Distances: ${legs
                    .slice(1)
                    .map((p, i) => Math.abs(p - legs[i]))
                    .join(' + ')} = ${total}.`,
                traps:
                    algo === 'SCAN' || algo === 'C-SCAN'
                        ? {
                              [String(diskOrder(head, queue, algo === 'SCAN' ? 'LOOK' : 'C-LOOK', up, max).total)]:
                                  `That is the ${algo === 'SCAN' ? 'LOOK' : 'C-LOOK'} answer. ${algo} goes all the way to the end of the disk before turning.`,
                          }
                        : undefined,
            });
            return {
                skill: `disk-${algo.toLowerCase()}`,
                title: `${algo} disk scheduling`,
                setup: `Cylinders are numbered 0 to ${max}. The head is at ${head}${directional ? ` and moving ${up ? 'up, toward 199' : 'down, toward 0'}` : ''}. Requests, in arrival order: ${queue.join(', ')}.`,
                rules: DISK_RULES[algo],
                steps,
            };
        }
    };
}

function diskTime(r: Rng, level: number): Problem {
    const rpm = pick(r, [5000, 6000, 7500, 10000, 12000, 15000]);
    const seek = pick(r, [4, 5, 8, 9, 12]);
    const rot = round2(60000 / rpm);
    const half = round2(rot / 2);
    const steps: Step[] = [
        {
            ask: 'How long does one full rotation take (ms)?',
            kind: 'number',
            answer: String(rot),
            tol: 0.02,
            unit: 'ms',
            hint: 'There are 60,000 ms in a minute. Divide by rotations per minute.',
            why: `60,000 ms ÷ ${rpm} = ${rot} ms per rotation.`,
        },
        {
            ask: 'What is the average rotational latency (ms)?',
            kind: 'number',
            answer: String(half),
            tol: 0.02,
            unit: 'ms',
            hint: 'On average the sector you want is half a turn away.',
            why: `Half a rotation: ${rot} ÷ 2 = ${half} ms.`,
            traps: { [String(rot)]: 'A full rotation is the worst case. The average is half a rotation.' },
        },
        {
            ask: `Average seek time is ${seek} ms. What is the average access time, ignoring transfer time (ms)?`,
            kind: 'number',
            answer: String(round2(seek + half)),
            tol: 0.02,
            unit: 'ms',
            hint: 'Seek time + rotational latency.',
            why: `${seek} + ${half} = ${round2(seek + half)} ms.`,
        },
    ];
    if (level >= 2) {
        const sectors = pick(r, [100, 200, 500]);
        const t = round2(rot / sectors);
        steps.push({
            ask: `A track has ${sectors} sectors. How long does it take to read one sector once it is under the head (ms)?`,
            kind: 'number',
            answer: String(t),
            tol: 0.006,
            unit: 'ms',
            hint: 'One sector is 1/' + sectors + ' of a rotation.',
            why: `${rot} ms ÷ ${sectors} = ${t} ms.`,
        });
    }
    return {
        skill: 'disk-time',
        title: 'Disk access time',
        setup: `A hard disk spins at ${rpm.toLocaleString('en-US')} RPM. Answer to two decimal places.`,
        steps,
    };
}

function raid(r: Rng): Problem {
    // Professor's RAID table (n = number of disks): storage efficiency and how many disks can fail.
    const level = pick(r, [0, 1, 3, 4, 5, 6] as const);
    const n = level === 1 ? int(r, 2, 3) : level === 6 ? int(r, 4, 8) : int(r, 3, 8);
    const size = pick(r, [1, 2, 4, 8]);
    const usable = level === 0 ? n : level === 1 ? 1 : level === 6 ? n - 2 : n - 1;
    const tolerate = level === 0 ? 0 : level === 1 ? n - 1 : level === 6 ? 2 : 1;
    const how = {
        0: 'RAID 0 only stripes: no redundancy, so all the space is usable (efficiency 1) and any single failure loses data.',
        1: `RAID 1 mirrors: all ${n} disks hold the same data, so only one disk's worth is usable (efficiency 1/n).`,
        3: 'RAID 3 stripes bits or bytes and keeps parity on ONE dedicated disk, so one disk of space is lost (efficiency 1 - 1/n).',
        4: 'RAID 4 stripes blocks and keeps parity on ONE dedicated disk, so one disk of space is lost (efficiency 1 - 1/n).',
        5: 'RAID 5 stripes blocks and spreads the parity round robin across all disks, so one disk of space is lost (efficiency 1 - 1/n).',
        6: 'RAID 6 keeps two parity blocks (P and Q) per stripe, so two disks of space are lost (efficiency 1 - 2/n).',
    }[level];
    const choices = [...new Set(['0', '1', '2', String(n - 1)])].sort((a, b) => Number(a) - Number(b));
    return {
        skill: 'raid',
        title: `RAID ${level}`,
        setup: `An array has ${n} disks of ${size} TB each, set up as RAID ${level}.`,
        steps: [
            {
                ask: 'How much usable space is there (TB)?',
                kind: 'number',
                answer: String(usable * size),
                unit: 'TB',
                hint: 'How much of the raw space goes to copies or parity?',
                why: `${how} Usable: ${usable} × ${size} TB = ${usable * size} TB.`,
                traps: level === 0 ? undefined : { [String(n * size)]: 'That is the raw space. Redundancy (mirrors or parity) uses some of it.' },
            },
            {
                ask: 'How many disks can fail without losing data?',
                kind: 'choice',
                choices,
                answer: String(tolerate),
                hint: 'How many copies, or how many parity blocks per stripe?',
                why:
                    level === 0
                        ? 'None. With striping and no redundancy, one failed disk destroys the array.'
                        : level === 1
                          ? `${n - 1}. Every disk is a full copy, so the data survives as long as one disk is left.`
                          : level === 6
                            ? 'Two. Two independent parity blocks can rebuild any two missing disks.'
                            : 'One. A single parity block can rebuild exactly one missing disk (XOR of the others).',
            },
            ...(level === 4 || level === 5
                ? [
                      {
                          ask: `Why is RAID 5 better than RAID 4 for writes?`,
                          kind: 'choice' as const,
                          choices: [
                              'Parity is spread out, so the parity disk is not a bottleneck',
                              'It stores no parity',
                              'It mirrors every block',
                              'It uses smaller blocks',
                          ],
                          answer: 'Parity is spread out, so the parity disk is not a bottleneck',
                          hint: 'Every write also updates parity. Where does RAID 4 keep all of it?',
                          why: 'Every write updates parity. RAID 4 has all parity on one disk, so every write queues at that disk. RAID 5 rotates parity across disks, so different writes can touch different pairs of disks at the same time.',
                      },
                  ]
                : []),
        ],
    };
}

/* ------------------------------------------------------------------ file systems */

function bitmap(r: Rng, level: number): Problem {
    for (;;) {
        const len = level <= 1 ? 12 : 16;
        const oneFree = level <= 2 || r() < 0.5; // the professor's slides: 1 means free
        const free = Array.from({ length: len }, () => r() < 0.4);
        const k = level <= 1 ? 2 : 3;
        let run = -1;
        for (let i = 0; i + k <= len && run < 0; i++) if (free.slice(i, i + k).every(Boolean)) run = i;
        const first = free.indexOf(true);
        const count = free.filter(Boolean).length;
        if (first < 1 || run < 0 || run === first) continue;
        const bits = free.map((f) => (f === oneFree ? '1' : '0'));
        const view: Row[] = [
            { label: 'Block number', cells: bits.map((_, i) => ({ t: String(i), tone: 'dim' })) },
            { label: 'Bit', cells: bits.map((b) => ({ t: b })) },
        ];
        const inverse = len - count;
        return {
            skill: 'bitmap',
            title: 'Free-space bitmap',
            setup: `Bit vector for ${len} disk blocks, block 0 on the left: ${bits.join('')}. In THIS problem, ${oneFree ? '1 means free and 0 means allocated' : '0 means free and 1 means allocated'}.`,
            rules: 'Your slides use 1 = free. Some textbooks use the opposite, so always read which way round it is.',
            steps: [
                {
                    ask: 'How many blocks are free?',
                    kind: 'number',
                    answer: String(count),
                    hint: `Count the ${oneFree ? '1' : '0'} bits.`,
                    why: `There are ${count} bits set to ${oneFree ? '1' : '0'}, and that value means free here.`,
                    traps:
                        inverse !== count
                            ? { [String(inverse)]: `You counted the allocated blocks. In this problem ${oneFree ? '1' : '0'} means free.` }
                            : undefined,
                    view,
                },
                {
                    ask: 'What is the number of the first free block?',
                    kind: 'number',
                    answer: String(first),
                    hint: 'Scan from the left. Blocks are numbered from 0.',
                    why: `Scanning from block 0, the first ${oneFree ? '1' : '0'} is at block ${first}.`,
                    traps: { [String(first + 1)]: 'Block numbers start at 0, not 1.', '0': `Block 0 is allocated: its bit is ${bits[0]}.` },
                    view,
                },
                {
                    ask: `A file needs ${k} contiguous blocks. Using first fit, at which block does it start?`,
                    kind: 'number',
                    answer: String(run),
                    hint: `Find the first run of ${k} free bits next to each other.`,
                    why: `Blocks ${run} to ${run + k - 1} are the first ${k} free blocks in a row.`,
                    traps: { [String(first)]: `Block ${first} is free, but the run starting there is shorter than ${k} blocks.` },
                    view,
                },
                {
                    ask: 'The COUNTING method stores free space as (first free block, number of free blocks in a row). How many pairs does this disk need?',
                    kind: 'number',
                    answer: String(runs(free).length),
                    hint: 'One pair per run of consecutive free blocks.',
                    why: `The runs are ${runs(free)
                        .map(([a, n]) => `(${a}, ${n})`)
                        .join(', ')}: ${runs(free).length} pairs.`,
                    traps: { [String(count)]: 'That is one entry per free block. Counting stores one pair per RUN of free blocks.' },
                    view,
                },
            ],
        };
    }
}
/** Runs of consecutive free blocks as (start, length) pairs: the counting method. */
export function runs(free: boolean[]): [number, number][] {
    const out: [number, number][] = [];
    free.forEach((f, i) => {
        if (!f) return;
        if (i > 0 && free[i - 1]) out[out.length - 1][1]++;
        else out.push([i, 1]);
    });
    return out;
}

const human = (bytes: number) => {
    const units = ['bytes', 'KB', 'MB', 'GB', 'TB'];
    let u = 0;
    while (bytes >= 1024 && bytes % 1024 === 0 && u < 4) {
        bytes /= 1024;
        u++;
    }
    return `${bytes.toLocaleString('en-US')} ${units[u]}`;
};
function inode(r: Rng, level: number): Problem {
    // Professor's slides: 12 direct, 1 single, 1 double, 1 triple indirect; 4 KB blocks and 4-byte addresses.
    const B = level <= 1 ? 4096 : pick(r, [1024, 2048, 4096, 8192]);
    const direct = 12;
    const ptrs = B / 4;
    const tiers = level >= 3 ? 3 : 2;
    const reach = [direct, ptrs, ptrs ** 2, ptrs ** 3].slice(0, tiers + 1);
    const total = reach.reduce((a, b) => a + b, 0);
    const names = ['direct', 'single indirect', 'double indirect', 'triple indirect'];
    const k = int(r, direct + 1, direct + ptrs); // a block reached through the single indirect pointer
    const steps: Step[] = [
        {
            ask: 'How many block addresses fit in one index block?',
            kind: 'number',
            answer: String(ptrs),
            hint: 'Block size ÷ address size.',
            why: `${human(B)} ÷ 4 bytes = ${ptrs.toLocaleString('en-US')} addresses.`,
        },
        {
            ask: 'How big can a file be using the direct pointers only?',
            kind: 'choice',
            choices: [...new Set([human(direct * B), human(ptrs * B), human((direct + 1) * B), human(direct * 4)])],
            answer: human(direct * B),
            hint: '12 direct pointers, each to one block.',
            why: `12 × ${human(B)} = ${human(direct * B)}.`,
        },
        {
            ask: 'How much does the single indirect pointer ADD?',
            kind: 'choice',
            choices: [...new Set([human(ptrs * B), human(direct * B), human(ptrs * ptrs * B), human(ptrs * 4)])],
            answer: human(ptrs * B),
            hint: 'It points to one index block full of addresses, each to a data block.',
            why: `${ptrs.toLocaleString('en-US')} data blocks × ${human(B)} = ${human(ptrs * B)}.`,
        },
        {
            ask: 'How much does the double indirect pointer ADD?',
            kind: 'choice',
            choices: [...new Set([human(ptrs * ptrs * B), human(2 * ptrs * B), human(ptrs * B), human(ptrs ** 3 * B)])],
            answer: human(ptrs * ptrs * B),
            hint: 'An index block of addresses of index blocks.',
            why: `${ptrs.toLocaleString('en-US')} × ${ptrs.toLocaleString('en-US')} data blocks × ${human(B)} = ${human(ptrs * ptrs * B)}.`,
            traps: { [human(2 * ptrs * B)]: 'The levels multiply, they do not add: each first-level address leads to a whole index block.' },
        },
        {
            ask: `Largest file, in data blocks, with ${tiers === 3 ? 'direct + single + double + triple' : 'direct + single + double'} pointers?`,
            kind: 'number',
            answer: String(total),
            unit: 'blocks',
            hint: 'Add up what each kind of pointer reaches.',
            why: `${reach.map((x, i) => `${x.toLocaleString('en-US')} ${names[i]}`).join(' + ')} = ${total.toLocaleString('en-US')} blocks.`,
            traps: { [String(total - direct)]: 'Do not forget the 12 direct blocks.' },
        },
        {
            ask: `The inode is already in memory. How many disk reads to get data block number ${k} of the file (counting from 1)?`,
            kind: 'number',
            answer: '2',
            hint: `Blocks 1 to 12 are direct. Block ${k} is past them.`,
            why: `Block ${k} is beyond the 12 direct blocks but within the next ${ptrs.toLocaleString('en-US')}, so it is reached through the single indirect pointer: one read for the index block, one for the data block.`,
            traps: {
                '1': 'Only blocks 1 to 12 are one read away. This one goes through an index block first.',
                '3': 'That would be the double indirect range.',
            },
        },
    ];
    return {
        skill: 'inode',
        title: 'UNIX inode',
        setup: `Blocks are ${human(B)} and a block address is 4 bytes. The inode has 12 direct pointers, 1 single indirect, 1 double indirect${tiers === 3 ? ' and 1 triple indirect' : ''} pointer.`,
        steps,
    };
}

function fat(r: Rng, level: number): Problem {
    const size = 12;
    const len = level <= 1 ? 3 : int(r, 4, 5);
    const blocks = shuffled(
        r,
        Array.from({ length: size - 2 }, (_, i) => i + 2),
    );
    const chain = blocks.slice(0, len);
    const other = blocks.slice(len, len + 3);
    const table: string[] = Array(size).fill('free');
    chain.forEach((b, i) => (table[b] = i + 1 < len ? String(chain[i + 1]) : '⊥'));
    other.forEach((b, i) => (table[b] = i + 1 < other.length ? String(other[i + 1]) : '⊥'));
    const view = (at: number): Row[] => [
        { label: 'Block', cells: table.map((_, i) => ({ t: String(i), tone: i === at ? 'now' : 'dim' })) },
        { label: 'FAT entry (next block)', cells: table.map((t, i) => ({ t, tone: i === at ? 'now' : undefined })) },
    ];
    const steps: Step[] = chain.map((b, i) => {
        const next = table[b];
        return {
            ask: `The file is at block ${b} now. What comes next?`,
            kind: 'choice',
            choices: [
                ...new Set([
                    ...shuffled(r, [...chain, ...other].filter((x) => x !== b).map(String)).slice(0, 4),
                    next === '⊥' ? String(other[0]) : next,
                ]),
            ]
                .sort((a, c) => Number(a) - Number(c))
                .concat('End of file (⊥)'),
            answer: next === '⊥' ? 'End of file (⊥)' : next,
            hint: `Look at the FAT entry at index ${b}. It holds the number of the next block.`,
            why:
                next === '⊥'
                    ? `FAT[${b}] holds the end-of-file mark, so block ${b} is the last one.`
                    : `FAT[${b}] = ${next}, so block ${next} is next.`,
            traps:
                i + 1 < len
                    ? { [String(b + 1)]: 'Blocks of a file do not have to be next to each other. Follow the table entry, not the block number.' }
                    : undefined,
            view: view(b),
        };
    });
    steps.push({
        ask: 'How many blocks does the file use?',
        kind: 'number',
        answer: String(len),
        hint: 'Count every block you visited, including the first and the last.',
        why: `The chain is ${chain.join(' → ')} → ⊥ (end): ${len} blocks.`,
    });
    return {
        skill: 'fat',
        title: 'Follow a FAT chain',
        setup: `A file's directory entry says it starts at block ${chain[0]}. In the file-allocation table, each entry holds the number of the next block of the same file.`,
        steps,
    };
}

function blockAccess(r: Rng): Problem {
    const n = int(r, 20, 60);
    const k = int(r, 3, 15);
    return {
        skill: 'alloc-access',
        title: 'Disk reads to reach one block',
        setup: `A file has ${n} blocks. You want block number ${k} of the file (counting from 1). The directory entry is already in memory; nothing else is cached.`,
        steps: [
            {
                ask: 'Contiguous allocation: how many disk reads?',
                kind: 'number',
                answer: '1',
                hint: 'You know the start block and the blocks are side by side.',
                why: `The address is start + ${k - 1}, computed with no disk access. One read for the block itself.`,
            },
            {
                ask: 'Linked allocation: how many disk reads?',
                kind: 'number',
                answer: String(k),
                hint: 'Each block holds the pointer to the next one.',
                why: `The pointer to each block is stored inside the previous block, so you must read blocks 1 to ${k} in turn: ${k} reads. This is why linked allocation is poor at direct access.`,
                traps: { '1': 'You cannot jump straight there: the address of each block is stored in the block before it.' },
            },
            {
                ask: 'Indexed allocation (single index block): how many disk reads?',
                kind: 'number',
                answer: '2',
                hint: 'The index block is on disk too.',
                why: 'One read for the index block, which gives the address, then one read for the data block: 2.',
                traps: { '1': 'The index block is not in memory yet, so it costs a read of its own.' },
            },
        ],
    };
}

/* ------------------------------------------------------------------ Python reflexes */

/** Snippets with outputs. Every `out` is checked against a real Python run (see scripts/check-python-snippets.py). */
export const PY: { code: string; out: string; wrong: string[]; why: string }[] = [
    {
        code: 'print(7 // 2, 7 % 2, -7 // 2)',
        out: '3 1 -4',
        wrong: ['3 1 -3', '3.5 1 -3.5', '3 1 -3.5'],
        why: '// rounds DOWN (toward negative infinity), so -7 // 2 is -4, not -3.',
    },
    {
        code: 's = "hackerrank"\nprint(s[1:4], s[-3:], s[::-1][:3])',
        out: 'ack ank kna',
        wrong: ['hac ank kna', 'ack nk kna', 'acke ank knar'],
        why: 'A slice includes the start index and stops before the end index. s[::-1] reverses.',
    },
    {
        code: 'a = [1, 2, 3]\nb = a\nb.append(4)\nprint(len(a))',
        out: '4',
        wrong: ['3', 'Error', '7'],
        why: 'b = a does not copy. Both names point to the same list. Use a.copy() or a[:] for a copy.',
    },
    {
        code: 'd = {}\nfor ch in "banana":\n    d[ch] = d.get(ch, 0) + 1\nprint(d["a"], d["n"], len(d))',
        out: '3 2 3',
        wrong: ['3 2 6', '2 3 3', 'Error'],
        why: 'd.get(key, 0) is the counting pattern: no KeyError the first time a key is seen.',
    },
    {
        code: 'nums = [5, 3, 8, 1]\nprint(sorted(nums)[1], nums[1])',
        out: '3 3',
        wrong: ['3 1', '5 3', '1 3'],
        why: 'sorted() returns a new list and leaves nums alone. nums.sort() would change it in place and return None.',
    },
    {
        code: 'words = ["bb", "a", "ccc"]\nprint(sorted(words, key=len, reverse=True)[0])',
        out: 'ccc',
        wrong: ['a', 'bb', "['ccc', 'bb', 'a']"],
        why: 'key=len sorts by length; reverse=True puts the longest first.',
    },
    {
        code: 'for i, x in enumerate(["a", "b"], start=1):\n    print(i, x, end=" ")',
        out: '1 a 2 b ',
        wrong: ['0 a 1 b ', '1 a\n2 b', 'a 1 b 2 '],
        why: 'enumerate gives (index, value) pairs; start=1 moves the first index. end=" " replaces the newline.',
    },
    {
        code: 'print(list(range(10, 0, -3)))',
        out: '[10, 7, 4, 1]',
        wrong: ['[10, 7, 4, 1, 0]', '[10, 7, 4]', '[9, 6, 3]'],
        why: 'range stops BEFORE the end value. 1 is included because the next value, -2, would pass 0.',
    },
    {
        code: 'x = "3 4 5".split()\nprint(x[0] + x[1], sum(map(int, x)))',
        out: '34 12',
        wrong: ['7 12', '34 345', 'Error'],
        why: 'split() gives strings, and + on strings joins them. map(int, ...) is the HackerRank input pattern.',
    },
    {
        code: 'a = [1, 2, 3, 4, 5]\nprint(a[len(a) // 2], a[-1], a[1:-1])',
        out: '3 5 [2, 3, 4]',
        wrong: ['2 5 [2, 3, 4]', '3 5 [2, 3, 4, 5]', '3 4 [1, 2, 3]'],
        why: 'Index -1 is the last item. A slice a[1:-1] drops the first and last.',
    },
    {
        code: 'seen = set()\nfor n in [3, 1, 3, 2, 1]:\n    seen.add(n)\nprint(len(seen), 2 in seen)',
        out: '3 True',
        wrong: ['5 True', '3 False', '2 True'],
        why: 'A set keeps one of each value, and "in" on a set is fast (constant time), unlike on a list.',
    },
    {
        code: 'def f(n):\n    if n <= 1:\n        return 1\n    return n * f(n - 1)\nprint(f(4))',
        out: '24',
        wrong: ['10', '4', '12'],
        why: 'Recursion: 4 * 3 * 2 * 1. The base case stops it.',
    },
    {
        code: 'm = [[0] * 2] * 2\nm[0][0] = 9\nprint(m)',
        out: '[[9, 0], [9, 0]]',
        wrong: ['[[9, 0], [0, 0]]', '[[9, 9], [9, 9]]', 'Error'],
        why: 'The outer * 2 repeats the SAME inner list twice. Build grids with [[0] * 2 for _ in range(2)].',
    },
    {
        code: 'print("".join(sorted("cab")), "a,b".split(","), "Hi".lower())',
        out: "abc ['a', 'b'] hi",
        wrong: ["['a', 'b', 'c'] ['a', 'b'] hi", "abc ['a,b'] hi", 'abc a b hi'],
        why: 'sorted() on a string gives a list of characters; "".join puts them back together.',
    },
    {
        code: 'stack = []\nfor ch in "(()":\n    if ch == "(":\n        stack.append(ch)\n    elif stack:\n        stack.pop()\nprint(len(stack))',
        out: '1',
        wrong: ['0', '2', '3'],
        why: 'The matching-brackets pattern: push on open, pop on close. One "(" is left unmatched.',
    },
    {
        code: 'a = [4, 9, 2]\nprint(max(a), a.index(max(a)), min(a, default=0))',
        out: '9 1 2',
        wrong: ['9 2 2', '9 1 0', '2 1 9'],
        why: 'index() gives the position of the first match. default is only used when the list is empty.',
    },
    {
        code: 'print([x * x for x in range(5) if x % 2 == 0])',
        out: '[0, 4, 16]',
        wrong: ['[4, 16]', '[0, 1, 4, 9, 16]', '[0, 2, 4]'],
        why: 'A list comprehension with a filter: keep even x (0, 2, 4), then square.',
    },
    {
        code: 'pairs = list(zip([1, 2, 3], "ab"))\nprint(len(pairs), pairs[-1])',
        out: "2 (2, 'b')",
        wrong: ['3 (3, None)', "3 (3, 'b')", "2 [2, 'b']"],
        why: 'zip stops at the shorter input and gives tuples.',
    },
    {
        code: 'from collections import Counter\nc = Counter("mississippi")\nprint(c.most_common(1)[0][0], c["s"])',
        out: 'i 4',
        wrong: ['s 4', 'i 3', 'm 1'],
        why: 'Counter counts everything in one line. i and s both appear 4 times; most_common keeps first-seen order for ties, and i is seen first.',
    },
    {
        code: 'lo, hi = 0, 7\nwhile lo < hi:\n    mid = (lo + hi) // 2\n    if mid * mid < 20:\n        lo = mid + 1\n    else:\n        hi = mid\nprint(lo)',
        out: '5',
        wrong: ['4', '6', '7'],
        why: 'Binary search for the first value whose square is at least 20: 5 × 5 = 25.',
    },
];

function pyReflex(r: Rng): Problem {
    const items = shuffled(r, PY).slice(0, 3);
    return {
        skill: 'py-output',
        title: 'What does it print?',
        setup: 'Python 3. Three quick ones.',
        steps: items.map((it) => ({
            ask: it.code,
            kind: 'choice' as const,
            choices: shuffled(r, [it.out, ...it.wrong]),
            answer: it.out,
            hint: 'Run it in your head one line at a time.',
            why: it.why,
        })),
    };
}

/* ------------------------------------------------------------------ concurrency explorer (used by several problems) */

export type Op =
    | { k: 'sec'; s: string }
    | { k: 'wait'; v: string }
    | { k: 'signal'; v: string }
    | { k: 'ld' }
    | { k: 'add'; n: number }
    | { k: 'st' };

/**
 * Try every interleaving of the processes (each op is atomic; wait blocks while the semaphore is 0).
 * Returns every order the named sections can run in, every final value of a shared counter, and whether
 * some interleaving gets stuck (deadlock).
 */
export function explore(
    procs: Op[][],
    init: Record<string, number>,
    counter = 0,
): { orders: Set<string>; finals: Set<number>; deadlock: string | null } {
    const orders = new Set<string>();
    const finals = new Set<number>();
    let deadlock: string | null = null;
    const seen = new Set<string>();
    const go = (pc: number[], sem: Record<string, number>, regs: number[], c: number, trace: string, held: string[][]) => {
        const key = `${pc}|${JSON.stringify(sem)}|${regs}|${c}|${trace}`;
        if (seen.has(key)) return;
        seen.add(key);
        if (pc.every((p, i) => p >= procs[i].length)) {
            orders.add(trace);
            finals.add(c);
            return;
        }
        let moved = false;
        procs.forEach((ops, i) => {
            if (pc[i] >= ops.length) return;
            const op = ops[pc[i]];
            if (op.k === 'wait' && (sem[op.v] ?? 0) <= 0) return;
            moved = true;
            const p2 = [...pc];
            p2[i]++;
            const s2 = { ...sem };
            const r2 = [...regs];
            const h2 = held.map((h) => [...h]);
            let c2 = c;
            let t2 = trace;
            if (op.k === 'wait') {
                s2[op.v]--;
                h2[i].push(op.v);
            } else if (op.k === 'signal') {
                s2[op.v] = (s2[op.v] ?? 0) + 1;
                h2[i] = h2[i].filter((v, j, a) => j !== a.indexOf(op.v));
            } else if (op.k === 'sec') t2 += op.s;
            else if (op.k === 'ld') r2[i] = c;
            else if (op.k === 'add') r2[i] += op.n;
            else c2 = r2[i];
            go(p2, s2, r2, c2, t2, h2);
        });
        if (!moved && !deadlock)
            deadlock = procs
                .map((ops, i) =>
                    pc[i] >= ops.length
                        ? ''
                        : `P${i + 1} holds ${held[i].length ? held[i].join(', ') : 'nothing'} and waits for ${(ops[pc[i]] as { v: string }).v}`,
                )
                .filter(Boolean)
                .join('; ');
    };
    go(
        procs.map(() => 0),
        { ...init },
        procs.map(() => 0),
        counter,
        '',
        procs.map(() => []),
    );
    return { orders, finals, deadlock };
}

const showOps = (ops: Op[]) =>
    ops
        .map((o) =>
            o.k === 'sec'
                ? o.s
                : o.k === 'wait'
                  ? `wait(${o.v})`
                  : o.k === 'signal'
                    ? `signal(${o.v})`
                    : o.k === 'ld'
                      ? 'LD'
                      : o.k === 'add'
                        ? 'ADD'
                        : 'ST',
        )
        .join('; ');
const W = (v: string): Op => ({ k: 'wait', v });
const SG = (v: string): Op => ({ k: 'signal', v });
const SEC = (s: string): Op => ({ k: 'sec', s });

/** Two processes LD / ADD / ST one shared counter: the professor's race-condition exercise style. */
export function counterFinal(order: string[], c: number, a: number, b: number): number {
    let x = c;
    const reg: Record<string, number> = {};
    for (const s of order) {
        const who = s[0];
        if (s[1] === '1') reg[who] = x + (who === 'A' ? a : b);
        else x = reg[who];
    }
    return x;
}
const ORDERINGS = [
    ['A1', 'B1', 'B2', 'A2'],
    ['B1', 'B2', 'A1', 'A2'],
    ['A1', 'B1', 'A2', 'B2'],
    ['B1', 'A1', 'A2', 'B2'],
    ['A1', 'A2', 'B1', 'B2'],
    ['B1', 'A1', 'B2', 'A2'],
];

function interleave(r: Rng, level: number): Problem {
    const c = int(r, 5, 20);
    const a = int(r, 1, 4);
    let b = int(r, 1, 4);
    if (b === a) b = a + 1;
    const asks = shuffled(r, ORDERINGS).slice(0, level <= 1 ? 3 : 4);
    const code = `Process A                 Process B\nA1: LD(counter, R0)       B1: LD(counter, R0)\n    ADDC(R0, ${a}, R0)          ADDC(R0, ${b}, R0)\nA2: ST(R0, counter)       B2: ST(R0, counter)`;
    const steps: Step[] = asks.map((o) => {
        const v = counterFinal(o, c, a, b);
        const serial = c + a + b;
        const last = [...o].reverse().find((s) => s[1] === '2')![0];
        const overlap = o.indexOf('A1') < o.indexOf('B2') && o.indexOf('B1') < o.indexOf('A2');
        return {
            ask: `Order ${o.join(' ')}: what is the final value of counter?`,
            kind: 'number',
            answer: String(v),
            hint: "Each LD copies counter into that process's own R0 (and the ADDC follows straight away). Each ST writes that R0 back. Track counter and both registers.",
            why: overlap
                ? `Both processes load ${c} before either stores, so each register only has its own change. ${last} stores last, so counter = ${c} + ${last === 'A' ? a : b} = ${v}. One update is lost.`
                : `One process finishes (LD and ST) before the other loads, so nothing is lost: ${c} + ${a} + ${b} = ${v}.`,
            traps: overlap
                ? { [String(serial)]: 'That would be right if they ran one after the other. Here both loaded the old value before either stored.' }
                : {
                      [String(c + (last === 'A' ? a : b))]:
                          'Here one process stored before the other loaded, so the second one saw the updated value.',
                  },
        };
    });
    const all = [...new Set(ORDERINGS.map((o) => counterFinal(o, c, a, b)))].sort((x, y) => x - y);
    steps.push({
        ask: 'Across all six orders, which final values are possible?',
        kind: 'choice',
        choices: shuffled(r, [all.join(', '), String(c + a + b), [c + a, c + b].sort((x, y) => x - y).join(', '), [c, c + a + b].join(', ')]),
        answer: all.join(', '),
        hint: 'Either one process finishes first (no update lost), or both load before either stores (one update lost).',
        why: `${c + a + b} when they do not overlap; ${c + a} or ${c + b} when both load first, depending on who stores last.`,
    });
    return {
        skill: 'interleave',
        title: 'Shared counter, two processes',
        setup: `counter starts at ${c}. A1/A2 and B1/B2 are the LD and ST instructions; inside each process, LD always comes before ST.`,
        code,
        steps,
    };
}

type Fix = { name: string; a: Op[]; b: Op[]; init: Record<string, number> };
function counterFix(r: Rng): Problem {
    const c = int(r, 5, 20);
    const a = int(r, 1, 3);
    let b = int(r, 1, 3);
    if (b === a) b = a + 1;
    const A: Op[] = [{ k: 'ld' }, { k: 'add', n: a }, { k: 'st' }];
    const B: Op[] = [{ k: 'ld' }, { k: 'add', n: b }, { k: 'st' }];
    const ins = (ops: Op[], at: Record<number, Op[]>) => ops.flatMap((o, i) => [...(at[i] ?? []), o]).concat(at[ops.length] ?? []);
    const fixes: Fix[] = [
        {
            name: 'X=0, Y=0. A: LD; ADD; wait(X); ST; signal(Y). B: LD; ADD; signal(X); wait(Y); ST',
            a: ins(A, { 2: [W('X')], 3: [SG('Y')] }),
            b: ins(B, { 2: [SG('X'), W('Y')] }),
            init: { X: 0, Y: 0 },
        },
        {
            name: 'X=0, Y=0. A: LD; ADD; signal(X); wait(Y); ST. B: LD; ADD; wait(X); ST; signal(Y)',
            a: ins(A, { 2: [SG('X'), W('Y')] }),
            b: ins(B, { 2: [W('X')], 3: [SG('Y')] }),
            init: { X: 0, Y: 0 },
        },
        {
            name: 'X=0, Y=0. A: LD; signal(X); ADD; wait(Y); ST. B: LD; signal(Y); ADD; wait(X); ST',
            a: ins(A, { 1: [SG('X')], 2: [W('Y')] }),
            b: ins(B, { 1: [SG('Y')], 2: [W('X')] }),
            init: { X: 0, Y: 0 },
        },
        {
            name: 'M=1. A: wait(M); LD; ADD; ST; signal(M). B: wait(M); LD; ADD; ST; signal(M)',
            a: ins(A, { 0: [W('M')], 3: [SG('M')] }),
            b: ins(B, { 0: [W('M')], 3: [SG('M')] }),
            init: { M: 1 },
        },
        {
            name: 'X=0, Y=0. A: wait(X); LD; ADD; ST; signal(Y). B: wait(Y); LD; ADD; ST; signal(X)',
            a: ins(A, { 0: [W('X')], 3: [SG('Y')] }),
            b: ins(B, { 0: [W('Y')], 3: [SG('X')] }),
            init: { X: 0, Y: 0 },
        },
        {
            name: 'M=2. A: wait(M); LD; ADD; ST; signal(M). B: wait(M); LD; ADD; ST; signal(M)',
            a: ins(A, { 0: [W('M')], 3: [SG('M')] }),
            b: ins(B, { 0: [W('M')], 3: [SG('M')] }),
            init: { M: 2 },
        },
    ];
    const res = fixes.map((f) => ({ f, ...explore([f.a, f.b], f.init, c) }));
    const fmt = (s: Set<number>) => [...s].sort((x, y) => x - y).join(' or ');
    const goals: { text: string; ok: (x: (typeof res)[number]) => boolean }[] = [
        { text: `always exactly ${c + b}`, ok: (x) => !x.deadlock && x.finals.size === 1 && x.finals.has(c + b) },
        { text: `always exactly ${c + a}`, ok: (x) => !x.deadlock && x.finals.size === 1 && x.finals.has(c + a) },
        { text: `never ${c + a + b} (and no deadlock)`, ok: (x) => !x.deadlock && x.finals.size > 0 && !x.finals.has(c + a + b) },
        { text: `always exactly ${c + a + b}`, ok: (x) => !x.deadlock && x.finals.size === 1 && x.finals.has(c + a + b) },
    ];
    const goal = pick(r, goals);
    const right = res.filter(goal.ok);
    const wrong = shuffled(
        r,
        res.filter((x) => !goal.ok(x)),
    ).slice(0, 3);
    const opts = shuffled(r, [right[0], ...wrong]);
    const traps: Record<string, string> = {};
    for (const x of wrong) traps[x.f.name] = x.deadlock ? `This can deadlock: ${x.deadlock}.` : `With this, counter can end up ${fmt(x.finals)}.`;
    return {
        skill: 'counter-fix',
        title: 'Add semaphores to force a result',
        setup: `counter starts at ${c}. Process A does LD; ADD ${a}; ST and process B does LD; ADD ${b}; ST on the shared counter. You want the final value to be ${goal.text}.`,
        rules: 'wait(S) blocks while S is 0, then subtracts 1. signal(S) adds 1.',
        codeChoices: true,
        steps: [
            {
                ask: 'Which version does that?',
                kind: 'choice',
                choices: opts.map((x) => x.f.name),
                answer: right[0].f.name,
                accept: right.slice(1).map((x) => x.f.name),
                hint: 'For each version ask: can both processes LD before either ST? Who must store last?',
                why: `This version always ends with ${fmt(right[0].finals)} and cannot deadlock. A signal right after a process's LD tells the other "I have loaded"; a wait before ST holds the store back until the other side is ready.`,
                traps,
            },
        ],
    };
}

type Prec = 'before' | 'mutex' | 'rendezvous';
const ALL_ORDERS = ['ABCD', 'ACBD', 'ACDB', 'CABD', 'CADB', 'CDAB'];
const IDEAL: Record<Prec, string[]> = {
    before: ['ABCD'],
    mutex: ['ABCD', 'CDAB'],
    rendezvous: ALL_ORDERS.filter((o) => o.indexOf('A') < o.indexOf('D') && o.indexOf('C') < o.indexOf('B')),
};
/** Check a proposed placement of wait/signal against a precedence goal: correct, too loose, too strict, or deadlock. */
export function judge(p1: Op[], p2: Op[], init: Record<string, number>, goal: Prec): { ok: boolean; why: string } {
    const { orders, deadlock } = explore([p1, p2], init);
    if (deadlock) return { ok: false, why: `It can deadlock: ${deadlock}.` };
    const bad = [...orders].filter((o) => !IDEAL[goal].includes(o));
    if (bad.length) return { ok: false, why: `It still allows the order ${bad[0].split('').join(' ')}, which breaks the rule.` };
    const lost = IDEAL[goal].filter((o) => !orders.has(o));
    if (lost.length)
        return { ok: false, why: `It also forbids ${lost[0].split('').join(' ')}, which is allowed. That is an unnecessary constraint.` };
    return { ok: true, why: 'It enforces the rule, adds nothing extra, and cannot deadlock.' };
}
function precedence(r: Rng): Problem {
    const goal = pick(r, ['before', 'mutex', 'rendezvous'] as const);
    const A = SEC('A');
    const B = SEC('B');
    const C = SEC('C');
    const D = SEC('D');
    const cands: Record<Prec, Fix[]> = {
        before: [
            { name: 'S=0. P1: A; B; signal(S). P2: wait(S); C; D', a: [A, B, SG('S')], b: [W('S'), C, D], init: { S: 0 } },
            { name: 'S=0. P1: A; signal(S); B. P2: wait(S); C; D', a: [A, SG('S'), B], b: [W('S'), C, D], init: { S: 0 } },
            { name: 'S=1. P1: A; B; signal(S). P2: wait(S); C; D', a: [A, B, SG('S')], b: [W('S'), C, D], init: { S: 1 } },
            { name: 'S=0. P1: A; B; signal(S). P2: C; wait(S); D', a: [A, B, SG('S')], b: [C, W('S'), D], init: { S: 0 } },
            { name: 'S=0. P1: wait(S); A; B. P2: C; D; signal(S)', a: [W('S'), A, B], b: [C, D, SG('S')], init: { S: 0 } },
        ],
        mutex: [
            {
                name: 'M=1. P1: wait(M); A; B; signal(M). P2: wait(M); C; D; signal(M)',
                a: [W('M'), A, B, SG('M')],
                b: [W('M'), C, D, SG('M')],
                init: { M: 1 },
            },
            {
                name: 'M=0. P1: wait(M); A; B; signal(M). P2: wait(M); C; D; signal(M)',
                a: [W('M'), A, B, SG('M')],
                b: [W('M'), C, D, SG('M')],
                init: { M: 0 },
            },
            {
                name: 'M=1. P1: wait(M); A; signal(M); B. P2: wait(M); C; D; signal(M)',
                a: [W('M'), A, SG('M'), B],
                b: [W('M'), C, D, SG('M')],
                init: { M: 1 },
            },
            { name: 'S=0. P1: A; B; signal(S). P2: wait(S); C; D', a: [A, B, SG('S')], b: [W('S'), C, D], init: { S: 0 } },
            {
                name: 'M=2. P1: wait(M); A; B; signal(M). P2: wait(M); C; D; signal(M)',
                a: [W('M'), A, B, SG('M')],
                b: [W('M'), C, D, SG('M')],
                init: { M: 2 },
            },
        ],
        rendezvous: [
            {
                name: 'S=0, T=0. P1: A; signal(S); wait(T); B. P2: C; signal(T); wait(S); D',
                a: [A, SG('S'), W('T'), B],
                b: [C, SG('T'), W('S'), D],
                init: { S: 0, T: 0 },
            },
            {
                name: 'S=0, T=0. P1: A; wait(T); signal(S); B. P2: C; wait(S); signal(T); D',
                a: [A, W('T'), SG('S'), B],
                b: [C, W('S'), SG('T'), D],
                init: { S: 0, T: 0 },
            },
            { name: 'S=0. P1: A; signal(S); B. P2: C; wait(S); D', a: [A, SG('S'), B], b: [C, W('S'), D], init: { S: 0 } },
            {
                name: 'S=1, T=1. P1: A; signal(S); wait(T); B. P2: C; signal(T); wait(S); D',
                a: [A, SG('S'), W('T'), B],
                b: [C, SG('T'), W('S'), D],
                init: { S: 1, T: 1 },
            },
            {
                name: 'S=0, T=0. P1: A; B; signal(S); wait(T). P2: C; signal(T); wait(S); D',
                a: [A, B, SG('S'), W('T')],
                b: [C, SG('T'), W('S'), D],
                init: { S: 0, T: 0 },
            },
        ],
    };
    const judged = cands[goal].map((f) => ({ f, ...judge(f.a, f.b, f.init, goal) }));
    const right = judged.filter((j) => j.ok);
    const opts = shuffled(r, [
        right[0],
        ...shuffled(
            r,
            judged.filter((j) => !j.ok),
        ).slice(0, 3),
    ]);
    const rule = {
        before: 'B ⪯ C: P1 finishes completely before P2 starts.',
        mutex: 'The two processes must not overlap (A B then C D, or C D then A B), in either order.',
        rendezvous: 'A ⪯ D and C ⪯ B: both first sections finish before either second section starts.',
    }[goal];
    return {
        skill: 'precedence',
        title: 'Place the semaphores',
        setup: `P1 runs section A then B. P2 runs section C then D. They run concurrently, once each. Rule: ${rule} Use as few semaphores as possible and add no unnecessary constraints.`,
        rules: 'wait(S) blocks while S is 0, then subtracts 1. signal(S) adds 1.',
        codeChoices: true,
        steps: [
            {
                ask: 'Which version is correct?',
                kind: 'choice',
                choices: opts.map((j) => j.f.name),
                answer: right[0].f.name,
                accept: right.slice(1).map((j) => j.f.name),
                hint:
                    goal === 'before'
                        ? 'One semaphore starting at 0: the side that must go second waits; the side that must finish first signals at its end.'
                        : goal === 'mutex'
                          ? 'Which semaphore value lets exactly one process in at a time?'
                          : 'Each process announces "my first part is done" before it waits for the other\'s announcement.',
                why: `${rule} This version: ${right[0].why}`,
                traps: Object.fromEntries(opts.filter((j) => !j.ok).map((j) => [j.f.name, j.why])),
            },
        ],
    };
}

function deadlockCheck(r: Rng, level: number): Problem {
    const sems = ['s1', 's2', 's3'];
    const steps: Step[] = [];
    const cases: { procs: Op[][]; init: Record<string, number>; text: string }[] = [];
    let guard = 0;
    while (cases.length < (level <= 1 ? 2 : 3) && guard++ < 500) {
        const init = Object.fromEntries(sems.map((s) => [s, level >= 2 && r() < 0.2 ? 2 : 1]));
        const procs = [0, 1, 2].map((i) => {
            const take = shuffled(r, sems).slice(0, i === 2 ? 3 : 2);
            return [...take.map(W), SEC(String(i + 1)), ...[...take].reverse().map(SG)];
        });
        const dead = !!explore(procs, init).deadlock;
        if (cases.some((c) => !!explore(c.procs, c.init).deadlock === dead) && cases.length === 1) continue; // one of each first
        const text = `Initial: ${sems.map((s) => `${s} = ${init[s]}`).join(', ')}\n${procs.map((p, i) => `P${i + 1}: ${showOps(p).replace(/(\d)(;|$)/, 'print("$1")$2')}`).join('\n')}`;
        cases.push({ procs, init, text });
    }
    cases.forEach((c, i) => {
        const d = explore(c.procs, c.init).deadlock;
        steps.push({
            ask: `Case ${i + 1}:\n${c.text}\n\nCan this deadlock?`,
            kind: 'choice',
            choices: ['Yes', 'No'],
            answer: d ? 'Yes' : 'No',
            hint: 'Look for two processes that take the same two semaphores in opposite orders, and check whether a semaphore starting at 2 lets both through.',
            why: d
                ? `Yes. One deadlock: ${d}. Each holds what the other needs.`
                : 'No. Every interleaving finishes: either all processes take the semaphores in one global order, or a semaphore starts high enough that the wait never blocks forever.',
        });
    });
    return {
        skill: 'deadlock',
        title: 'Can it deadlock?',
        setup: 'Three processes, each run once, concurrently. wait blocks while the semaphore is 0.',
        steps,
        codeAsks: true,
    };
}

function pipeline(r: Rng, level: number): Problem {
    const k = level <= 1 ? 1 : int(r, 1, 3);
    const names = pick(r, [
        ['reads a record from disk into Buffer 1', 'copies Buffer 1 into Buffer 2', 'prints from Buffer 2'],
        ['captures a frame into Buffer 1', 'compresses Buffer 1 into Buffer 2', 'uploads from Buffer 2'],
        ['downloads a chunk into Buffer 1', 'decrypts Buffer 1 into Buffer 2', 'saves from Buffer 2'],
    ]);
    const opts = ['wait(full1) and wait(empty2)', 'wait(empty1) and wait(full2)', 'wait(full1) only', 'wait(empty2) only'];
    const sigs = ['signal(empty1) and signal(full2)', 'signal(full1) and signal(empty2)', 'signal(full2) only', 'signal(empty1) only'];
    // Short trace: A runs n times, B m times (bounded by what is possible), C not at all.
    const nA = int(r, 1, k + 1);
    const nB = Math.min(int(r, 0, nA), k);
    const empty1 = Math.max(k - nA + nB, 0);
    const blockedA = nA - nB > k;
    return {
        skill: 'pipeline',
        title: 'Three processes, two buffers',
        setup: `Process A ${names[0]}, process B ${names[1]}, process C ${names[2]}. Each buffer holds ${k} record${k === 1 ? '' : 's'}. Semaphores: empty1, full1 for Buffer 1; empty2, full2 for Buffer 2.`,
        steps: [
            {
                ask: 'Initial value of empty1?',
                kind: 'number',
                answer: String(k),
                hint: 'empty counts free slots.',
                why: `Buffer 1 starts with ${k} free slot${k === 1 ? '' : 's'}, so empty1 = ${k}.`,
                traps: { '0': 'empty counts FREE slots, and the buffer starts empty, so all of them are free.' },
            },
            {
                ask: 'Initial value of full1?',
                kind: 'number',
                answer: '0',
                hint: 'full counts records waiting to be taken.',
                why: 'Nothing has been produced yet, so full1 = 0.',
                traps: { [String(k)]: 'full counts records waiting. At the start there are none.' },
            },
            {
                ask: 'Before copying, what must B do?',
                kind: 'choice',
                choices: opts,
                answer: opts[0],
                hint: 'B takes from Buffer 1 and puts into Buffer 2.',
                why: 'B needs a record in Buffer 1 (wait(full1)) and a free slot in Buffer 2 (wait(empty2)).',
                traps: { [opts[1]]: 'Those are the reverse: B consumes from Buffer 1 (needs full1) and produces into Buffer 2 (needs empty2).' },
            },
            {
                ask: 'After copying, what must B do?',
                kind: 'choice',
                choices: sigs,
                answer: sigs[0],
                hint: 'Tell A a slot freed up, and tell C a record is ready.',
                why: 'B freed a slot in Buffer 1 (signal(empty1)) and filled one in Buffer 2 (signal(full2)).',
            },
            {
                ask: `A tries ${nA} time${nA === 1 ? '' : 's'} and B copies ${nB} time${nB === 1 ? '' : 's'}; C has not run. ${blockedA ? 'Is A blocked now?' : 'What is empty1 now?'}`,
                kind: blockedA ? 'choice' : 'number',
                ...(blockedA ? { choices: ['Yes', 'No'], answer: 'Yes' } : { answer: String(empty1) }),
                hint: 'Each A run uses one empty1; each B copy gives one back.',
                why: blockedA
                    ? `Buffer 1 holds only ${k}; A has ${nA - nB} records in it waiting for B, so its last wait(empty1) blocks.`
                    : `${k} - ${nA} (A's records) + ${nB} (B's copies) = ${empty1}.`,
            },
        ],
    };
}

/* ------------------------------------------------------------------ fork: professor-style exercises */

function forkLoop(r: Rng, level: number): Problem {
    const n = int(r, 2, level <= 1 ? 3 : 5);
    const kind = pick(r, level <= 1 ? (['exec', 'exit'] as const) : (['exec', 'exit', 'none'] as const));
    const body = kind === 'exec' ? '        execl("/bin/ls", "/bin/ls", NULL);\n' : kind === 'exit' ? '        exit(0);\n' : '';
    const code = `int a = ${n};\nwhile (a > 0) {\n    int ret = fork();\n    if (ret == 0) {\n        a++;\n        printf("a=%d\\n", a);\n${body}    } else {\n        wait(NULL);\n        a--;\n    }\n}`;
    if (kind === 'none')
        return {
            skill: 'fork-loop',
            title: 'fork in a loop',
            setup: 'Assume every call succeeds.',
            code,
            steps: [
                {
                    ask: 'Does this program finish?',
                    kind: 'choice',
                    choices: ['Yes, after a few lines', `Yes, after printing a=${n + 1} down to a=2`, 'No: it keeps forking forever'],
                    answer: 'No: it keeps forking forever',
                    hint: 'Follow the CHILD after its printf. Where does it go next?',
                    why: `The child does not exit, so it goes back to the while loop with a bigger a (${n + 1}) and forks its own child with a = ${n + 2}, and so on. Each new child prints a larger number. It only stops when fork fails or the system runs out of resources.`,
                },
            ],
        };
    const lines = Array.from({ length: n }, (_, i) => `a=${n + 1 - i}`);
    return {
        skill: 'fork-loop',
        title: 'fork in a loop',
        setup: 'Assume every call succeeds.',
        code,
        steps: [
            {
                ask: 'How many "a=" lines are printed?',
                kind: 'number',
                answer: String(n),
                hint: 'The parent loops while a > 0, making one child per pass. Each child prints once and then stops.',
                why: `The parent goes round ${n} times (a = ${n} down to 1). Each pass creates one child that prints once and then ${kind === 'exec' ? 'becomes ls' : 'exits'}.`,
                traps: { '1': 'The parent keeps looping after each child ends.' },
            },
            {
                ask: 'What is the FIRST line printed?',
                kind: 'choice',
                choices: [...new Set([`a=${n + 1}`, `a=${n}`, `a=${n - 1}`, 'a=1'])],
                answer: `a=${n + 1}`,
                hint: 'The child adds 1 to its own copy before printing.',
                why: `The first child copies a = ${n}, adds 1, prints a=${n + 1}.`,
                traps: { [`a=${n}`]: 'The child does a++ before it prints.' },
            },
            {
                ask: 'What is the LAST "a=" line?',
                kind: 'choice',
                choices: ['a=1', 'a=2', 'a=0', `a=${n + 1}`],
                answer: 'a=2',
                hint: "What is the parent's a on its last pass, and what does the child add?",
                why: 'On the last pass the parent has a = 1. Its child prints 1 + 1 = 2. Then the parent makes a = 0 and the loop ends.',
                traps: { 'a=1': 'The child adds 1 before printing, so the last child prints 2.' },
            },
            ...(kind === 'exec'
                ? [
                      {
                          ask: 'How many times does ls run?',
                          kind: 'number' as const,
                          answer: String(n),
                          hint: 'One per child.',
                          why: `Each of the ${n} children replaces itself with ls right after printing. The output alternates: ${lines[0]}, ls output, ${lines[1]}, ls output, ... because the parent waits for each child.`,
                      },
                  ]
                : []),
        ],
    };
}

function forkCases(r: Rng): Problem {
    const w = shuffled(r, ['Hello', 'Done', 'Ready', 'Start']).slice(0, 1)[0];
    const [p1, p2, p3, p4] = [1, 2, 3, 4].map((i) => `${w}${i}`);
    const opts = (right: string) =>
        shuffled(r, [...new Set([right, `${p1}, ${p3}`, `${p1}, ${p2}, ${p3}`, p4, `${p1}, ${p2}`, `${p3}, ${p4}`])]).slice(0, 4);
    const make = (right: string) => {
        const o = opts(right);
        return o.includes(right) ? o : [right, ...o.slice(0, 3)];
    };
    return {
        skill: 'fork-cases',
        title: 'When system calls fail',
        setup: 'Ignore the output of "some_executable". Think about every case: calls succeeding and failing.',
        code: `int ret = fork();\nif (ret == 0) {\n    printf("${p1}\\n");\n    exec("some_executable");\n    printf("${p2}\\n");\n} else if (ret > 0) {\n    wait();\n    printf("${p3}\\n");\n} else {\n    printf("${p4}\\n");\n}`,
        steps: [
            {
                ask: 'fork and exec both succeed. What is printed?',
                kind: 'choice',
                choices: make(`${p1}, ${p3}`),
                answer: `${p1}, ${p3}`,
                hint: 'A successful exec never comes back.',
                why: `The child prints ${p1}, then exec replaces it, so ${p2} never runs. The parent waits, then prints ${p3}.`,
                traps: { [`${p1}, ${p2}, ${p3}`]: `exec only returns when it fails. On success the line after it (${p2}) no longer exists.` },
            },
            {
                ask: 'fork succeeds but exec fails. What is printed?',
                kind: 'choice',
                choices: make(`${p1}, ${p2}, ${p3}`),
                answer: `${p1}, ${p2}, ${p3}`,
                hint: 'A failed exec returns, so the child carries on.',
                why: `exec fails and returns -1, so the child continues and prints ${p2}. The parent prints ${p3} after the child ends.`,
            },
            {
                ask: 'fork fails. What is printed?',
                kind: 'choice',
                choices: make(p4),
                answer: p4,
                hint: 'What does fork return when it fails, and how many processes are there?',
                why: `fork returns -1 and no child is created. Only the original process runs, and it takes the else branch: ${p4}.`,
                traps: { [`${p1}, ${p3}`]: 'There is no child when fork fails, so the ret == 0 branch never runs.' },
            },
        ],
    };
}

function serialParallel(r: Rng): Problem {
    const serial = r() < 0.5;
    const [c1, c2] = shuffled(r, ['ls', 'grep', 'sort', 'wc', 'cat']).slice(0, 2);
    const code = serial
        ? `int rc1 = fork();\nif (rc1 == 0) {\n    exec(${c1});\n} else {\n    wait();\n    int rc2 = fork();\n    if (rc2 == 0) {\n        exec(${c2});\n    } else {\n        wait();\n    }\n}`
        : `int rc1 = fork();\nif (rc1 == 0) {\n    exec(${c1});\n} else {\n    int rc2 = fork();\n    if (rc2 == 0) {\n        exec(${c2});\n    } else {\n        wait();\n        wait();\n    }\n}`;
    const fixes = [
        'Move the first wait() to just before the second fork()',
        'Move the first wait() so both wait() calls come after the second fork()',
        'Delete both wait() calls',
        'Swap the two exec() calls',
    ];
    return {
        skill: 'serial-parallel',
        title: 'Serial or parallel?',
        setup: 'Part of a simple shell.',
        code,
        steps: [
            {
                ask: `Do ${c1} and ${c2} run serially (one after the other) or in parallel?`,
                kind: 'choice',
                choices: ['Serially', 'In parallel'],
                answer: serial ? 'Serially' : 'In parallel',
                hint: `Does the parent wait for the ${c1} child before it forks the ${c2} child?`,
                why: serial
                    ? `The parent waits for the ${c1} child to finish before it even creates the ${c2} child, so they run one after the other.`
                    : `The parent creates both children before calling wait(), so both commands are running at the same time.`,
            },
            {
                ask: 'How do you switch to the other mode?',
                kind: 'choice',
                choices: fixes,
                answer: serial ? fixes[1] : fixes[0],
                hint: 'Only the position of wait() matters.',
                why: serial
                    ? 'If both forks happen before any wait(), the two children run at the same time.'
                    : 'Waiting for the first child before the second fork makes them run one after the other.',
                traps: {
                    [fixes[2]]:
                        'Without wait() the parent no longer waits at all, but the commands still run in parallel, and the children can become zombies.',
                },
            },
        ],
    };
}

/* ------------------------------------------------------------------ memory: professor-style extras */

function pageTableSize(r: Rng): Problem {
    const v = int(r, 16, 32);
    const p = int(r, 8, 13);
    const m = int(r, Math.max(v - 4, p + 6), 34);
    const e = int(r, 0, 4);
    const entries = 2 ** (v - p);
    const bits = m - p + e;
    const bytes = Math.ceil(bits / 8);
    const kb = (n: number) => (n >= 1024 ? `${n / 1024} KB` : `${n} bytes`);
    const mem = m >= 30 ? `${2 ** (m - 30)} GB` : m >= 20 ? `${2 ** (m - 20)} MB` : `${2 ** (m - 10)} KB`;
    return {
        skill: 'pt-size',
        title: 'How big is the page table?',
        setup: `A ${v}-bit virtual address, a page size of ${kb(2 ** p)}, and at most ${mem} of physical memory. Each page-table entry holds the frame number plus ${e} extra bit${e === 1 ? '' : 's'} (valid, dirty...).`,
        steps: [
            {
                ask: 'How many bits is the offset?',
                kind: 'number',
                answer: String(p),
                hint: `Page size = 2^? bytes.`,
                why: `${kb(2 ** p)} = 2^${p} bytes, so ${p} offset bits.`,
            },
            {
                ask: 'How many entries does the page table have?',
                kind: 'number',
                answer: String(entries),
                hint: 'One entry per virtual page: 2^(virtual bits - offset bits).',
                why: `${v} - ${p} = ${v - p} bits of page number, so 2^${v - p} = ${entries.toLocaleString('en-US')} entries.`,
                traps: { [String(2 ** (m - p))]: 'That is the number of physical frames. The table has one entry per VIRTUAL page.' },
            },
            {
                ask: 'How many bits is each entry?',
                kind: 'number',
                answer: String(bits),
                hint: 'Frame-number bits (physical bits - offset bits) plus the extra bits.',
                why: `${mem} = 2^${m}, so ${m} - ${p} = ${m - p} frame bits, plus ${e} = ${bits} bits.`,
                traps: { [String(v - p + e)]: 'An entry stores a FRAME number, which depends on physical memory, not the page number.' },
            },
            {
                ask: 'Rounding each entry up to whole bytes, how many bytes is the table?',
                kind: 'number',
                answer: String(entries * bytes),
                hint: `Round ${bits} bits up to bytes, then multiply by the number of entries.`,
                why: `${bits} bits round up to ${bytes} byte${bytes === 1 ? '' : 's'}; ${entries.toLocaleString('en-US')} × ${bytes} = ${(entries * bytes).toLocaleString('en-US')} bytes.`,
            },
        ],
    };
}

/* ------------------------------------------------------------------ kernel memory: buddy and slab */

export type Block = { at: number; size: number; owner: string | null };
/**
 * Buddy system (professor's rules): pick one of the smallest free blocks that is large enough (lowest address first);
 * if it is admissible (size/2 < request ≤ size) assign it, otherwise split it in half and repeat. On free, merge with
 * the buddy (address XOR size) while the buddy is free and the same size.
 */
export function buddyAlloc(blocks: Block[], name: string, req: number): Block[] | null {
    let bs = blocks.map((b) => ({ ...b }));
    for (;;) {
        const free = bs.filter((b) => !b.owner && b.size >= req).sort((a, b) => a.size - b.size || a.at - b.at);
        if (!free.length) return null;
        const b = free[0];
        if (b.size / 2 < req) {
            b.owner = name;
            return bs.sort((x, y) => x.at - y.at);
        }
        bs = bs
            .filter((x) => x !== b)
            .concat([
                { at: b.at, size: b.size / 2, owner: null },
                { at: b.at + b.size / 2, size: b.size / 2, owner: null },
            ]);
    }
}
export function buddyFree(blocks: Block[], name: string): Block[] {
    let bs = blocks.map((b) => (b.owner === name ? { ...b, owner: null } : { ...b }));
    for (let merged = true; merged; ) {
        merged = false;
        for (const b of bs) {
            if (b.owner) continue;
            const mate = bs.find((x) => !x.owner && x.size === b.size && x.at === (b.at ^ b.size));
            if (mate) {
                bs = bs.filter((x) => x !== b && x !== mate).concat([{ at: Math.min(b.at, mate.at), size: b.size * 2, owner: null }]);
                merged = true;
                break;
            }
        }
    }
    return bs.sort((x, y) => x.at - y.at);
}
const showBlocks = (bs: Block[]): Cell[] => bs.map((b) => ({ t: `${b.size}K${b.owner ? ` ${b.owner}` : ''}`, tone: b.owner ? 'used' : 'free' }));

function buddy(r: Rng, level: number): Problem {
    for (;;) {
        const total = pick(r, [16, 32, 64]);
        const n = level <= 1 ? 3 : 4;
        const reqs = Array.from({ length: n }, (_, i) => ({ name: 'ABCDE'[i], size: Math.round((int(r, 5, total * 2.5) / 10) * 10) / 10 }));
        let bs: Block[] = [{ at: 0, size: total, owner: null }];
        const steps: Step[] = [];
        let ok = true;
        for (const q of reqs) {
            const next = buddyAlloc(bs, q.name, q.size);
            if (!next) {
                ok = false;
                break;
            }
            const got = next.find((b) => b.owner === q.name)!;
            const view: Row[] = [{ label: `Memory (${total}K), lowest address first`, cells: showBlocks(bs) }];
            const sizes = [...new Set([got.size, got.size * 2, got.size / 2, 2 ** Math.ceil(Math.log2(q.size)) * 2])]
                .filter((x) => x >= 0.5 && x <= total)
                .sort((a, b) => a - b);
            steps.push({
                ask: `Request ${q.name} for ${q.size}K. What size of block does it get (K)?`,
                kind: 'choice',
                choices: sizes.map((x) => `${x}K`),
                answer: `${got.size}K`,
                hint: 'Blocks only come in powers of two. Take the smallest power of two that is at least the request; split bigger free blocks in half until you get it.',
                why: `The smallest power of two ≥ ${q.size}K is ${got.size}K (${got.size / 2} < ${q.size} ≤ ${got.size}). ${bs.some((b) => !b.owner && b.size === got.size) ? 'A free block of that size already exists.' : 'No free block that size exists, so a larger free block is split in half, repeatedly, until one does.'}`,
                traps: {
                    [`${got.size * 2}K`]: `Halving ${got.size * 2}K gives ${got.size}K, which is still ≥ ${q.size}K, so the block is split again.`,
                },
                view,
                after: [{ label: 'Memory afterwards', cells: showBlocks(next) }],
            });
            bs = next;
        }
        if (!ok || steps.length < 2) continue;
        const wasted = Math.round(bs.filter((b) => b.owner).reduce((a, b) => a + b.size - reqs.find((q) => q.name === b.owner)!.size, 0) * 10) / 10;
        steps.push({
            ask: 'How much memory is lost to internal fragmentation right now (K)?',
            kind: 'number',
            answer: String(wasted),
            tol: 0.05,
            unit: 'K',
            hint: 'For each allocated block: block size minus what was asked for.',
            why: `${bs
                .filter((b) => b.owner)
                .map((b) => `${b.owner}: ${b.size} - ${reqs.find((q) => q.name === b.owner)!.size}`)
                .join(', ')}. Total ${wasted}K. Rounding up to powers of two wastes space inside blocks.`,
        });
        const gone = pick(r, reqs.slice(0, steps.length - 1)).name;
        const after = buddyFree(bs, gone);
        steps.push({
            ask: `${gone} finishes and its block is freed. How many FREE blocks are there afterwards?`,
            kind: 'number',
            answer: String(after.filter((b) => !b.owner).length),
            hint: 'A freed block merges with its buddy (the other half of the block it was split from) if the buddy is free, and the merged block may merge again.',
            why: `After freeing ${gone} and merging buddies: ${after.map((b) => `${b.size}K${b.owner ? ` ${b.owner}` : ' free'}`).join(' | ')}.`,
            view: [{ label: 'Memory now', cells: showBlocks(bs) }],
            after: [{ label: 'After freeing and merging', cells: showBlocks(after) }],
        });
        return {
            skill: 'buddy',
            title: 'Buddy system',
            setup: `The kernel starts with one free block of ${total}K. Requests arrive in order: ${reqs.map((q) => `${q.name} = ${q.size}K`).join(', ')}.`,
            steps,
        };
    }
}

function slab(r: Rng): Problem {
    const pages = pick(r, [1, 1, 2, 4]);
    const sz = pages * 4096;
    const obj = pick(r, [96, 160, 200, 300, 400, 600, 700, 1200, 1500]);
    const n = Math.floor(sz / obj);
    return {
        skill: 'slab',
        title: 'Slab allocation',
        setup: `A slab is ${pages} page${pages === 1 ? '' : 's'} of 4,096 bytes (${sz.toLocaleString('en-US')} bytes). The cache stores objects of ${obj} bytes.`,
        steps: [
            {
                ask: 'How many objects fit in one slab?',
                kind: 'number',
                answer: String(n),
                hint: 'Whole objects only: divide and round down.',
                why: `${sz} ÷ ${obj} = ${(sz / obj).toFixed(2)}, so ${n} whole objects.`,
                traps: { [String(n + 1)]: 'Round down: a partial object does not fit.' },
            },
            {
                ask: 'How many bytes are left over?',
                kind: 'number',
                answer: String(sz - n * obj),
                unit: 'bytes',
                hint: 'Slab size minus the space the objects use.',
                why: `${sz} - ${n} × ${obj} = ${sz - n * obj} bytes. For small objects part of this space holds the slab's own bookkeeping.`,
            },
        ],
    };
}

function frameAlloc(r: Rng): Problem {
    for (;;) {
        const m = int(r, 30, 120);
        const sizes = [int(r, 5, 40), int(r, 40, 200), ...(r() < 0.5 ? [int(r, 10, 120)] : [])];
        const sum = sizes.reduce((a, b) => a + b, 0);
        const exact = sizes.map((s) => (m * s) / sum);
        if (exact.some((x) => Math.abs(x - Math.round(x)) < 0.05 && x % 1 !== 0)) continue;
        const i = int(r, 0, sizes.length - 1);
        return {
            skill: 'frame-alloc',
            title: 'Proportional frame allocation',
            setup: `There are ${m} free frames and ${sizes.length} processes of sizes ${sizes.map((s, k) => `P${k + 1} = ${s}`).join(', ')} pages.`,
            rules: 'Proportional allocation: aᵢ = m × sᵢ / Σs. Rule used here: round down to whole frames.',
            steps: [
                {
                    ask: 'With EQUAL allocation, how many frames does each process get (rounded down)?',
                    kind: 'number',
                    answer: String(Math.floor(m / sizes.length)),
                    hint: 'm / n.',
                    why: `${m} ÷ ${sizes.length} = ${(m / sizes.length).toFixed(2)}, so ${Math.floor(m / sizes.length)} each.`,
                },
                {
                    ask: `With PROPORTIONAL allocation, how many frames does P${i + 1} get?`,
                    kind: 'number',
                    answer: String(Math.floor(exact[i])),
                    hint: `m × (P${i + 1}'s size) / (total size).`,
                    why: `${m} × ${sizes[i]} / ${sum} = ${exact[i].toFixed(2)}, so ${Math.floor(exact[i])} frames.`,
                    traps: { [String(Math.round(exact[i]))]: 'This rule rounds down, not to the nearest.' },
                },
            ],
        };
    }
}

function fixedPart(r: Rng): Problem {
    const part = pick(r, [4, 8, 16]);
    const procs = Array.from({ length: 3 }, () => Math.round(int(r, 10, part * 10 - 1)) / 10);
    const waste = Math.round(procs.reduce((a, p) => a + part - p, 0) * 10) / 10;
    const big = part + int(r, 1, 4);
    return {
        skill: 'fixed-part',
        title: 'Fixed partitions',
        setup: `Memory is cut into equal fixed partitions of ${part}M. Three processes of ${procs.map((p) => `${p}M`).join(', ')} are each placed in a partition.`,
        steps: [
            {
                ask: 'How much memory is wasted inside the partitions (M)?',
                kind: 'number',
                answer: String(waste),
                tol: 0.05,
                unit: 'M',
                hint: 'Partition size minus process size, for each.',
                why: `${procs.map((p) => `${part} - ${p}`).join(' + ')} = ${waste}M.`,
            },
            {
                ask: 'What is that waste called?',
                kind: 'choice',
                choices: ['Internal fragmentation', 'External fragmentation', 'Thrashing'],
                answer: 'Internal fragmentation',
                hint: 'Is the wasted space inside or outside an allocated block?',
                why: 'The waste is inside partitions that are already allocated: internal fragmentation. Fixed partitioning has no cure for it.',
                traps: {
                    'External fragmentation':
                        'External fragmentation is free space BETWEEN allocated blocks. This is unused space inside a partition.',
                },
            },
            {
                ask: `A ${big}M process arrives. What happens?`,
                kind: 'choice',
                choices: ['It is rejected: too large for any partition', 'It waits in the queue', 'It is split across two partitions'],
                answer: 'It is rejected: too large for any partition',
                hint: 'Compare with the partition size.',
                why: `No partition is ${big}M or bigger, so it can never fit: the request is rejected. (A process that fits but finds every partition busy is queued instead.)`,
            },
        ],
    };
}

/* ------------------------------------------------------------------ synchronization: print order (professor's "YOU ARE OK NOW" style) */

function printOrder(r: Rng): Problem {
    const sentence = pick(r, [
        ['WE', 'ARE', 'READY', 'TO', 'GO', 'NOW'],
        ['I', 'WILL', 'PASS', 'THIS', 'EXAM', 'TODAY'],
        ['SAFE', 'CODE', 'NEEDS', 'GOOD', 'LOCKS', 'ALWAYS'],
        ['THE', 'BUFFER', 'IS', 'NOW', 'FULL', 'AGAIN'],
    ]);
    // Three threads, two words each, interleaved round robin: T1 has words 0 and 3, T2 has 1 and 4, T3 has 2 and 5.
    const owner = (i: number) => (i % 3) + 1;
    const ops: Op[][] = [[], [], []];
    sentence.forEach((w, i) => {
        if (i > 0) ops[owner(i) - 1].push(W(`s_${w}`));
        ops[owner(i) - 1].push(SEC(String(i)));
        if (i + 1 < sentence.length) ops[owner(i) - 1].push(SG(`s_${sentence[i + 1]}`));
    });
    const init = Object.fromEntries(sentence.slice(1).map((w) => [`s_${w}`, 0]));
    const { orders, deadlock } = explore(ops, init);
    if (deadlock || orders.size !== 1 || [...orders][0] !== '012345') throw new Error('print-order solution is wrong');
    const t = (i: number) => `T${owner(i)}`;
    const k = int(r, 1, 5);
    const w = sentence[k];
    const threads = [1, 2, 3].map((n) => `T${n}: print(${sentence[n - 1]}); print(${sentence[n + 2]})`).join('\n');
    return {
        skill: 'print-order',
        title: 'Force the print order',
        setup: `Three threads run concurrently and must print "${sentence.join(' ')}". Use one semaphore per word (s_WORD, all starting at 0): before printing a word, wait on its semaphore; right after printing a word, signal the semaphore of the NEXT word.`,
        code: threads,
        steps: [
            {
                ask: `Initial value of s_${w}?`,
                kind: 'number',
                answer: '0',
                hint: 'Should anyone be able to print it before the word before it?',
                why: `0, so the thread blocks until the previous word has been printed.`,
                traps: { '1': `With 1, ${t(k)} could print ${w} straight away, out of order.` },
            },
            {
                ask: `Which thread signals s_${w}, and when?`,
                kind: 'choice',
                choices: [
                    ...new Set([
                        `${t(k - 1)}, right after printing ${sentence[k - 1]}`,
                        `${t(k)}, right after printing ${w}`,
                        `${t((k + 1) % 6)}, before printing ${sentence[(k + 1) % 6]}`,
                        `${t(k - 1)}, right before printing ${sentence[k - 1]}`,
                    ]),
                ],
                answer: `${t(k - 1)}, right after printing ${sentence[k - 1]}`,
                hint: 'Who knows that the previous word is done?',
                why: `${sentence[k - 1]} comes just before ${w}, and ${t(k - 1)} prints it. Signalling right after printing lets ${t(k)} go at exactly the right moment.`,
                traps: { [`${t(k - 1)}, right before printing ${sentence[k - 1]}`]: `Then ${w} could be printed before ${sentence[k - 1]}.` },
            },
            {
                ask: `Does ${t(0)} need to wait before printing "${sentence[0]}"?`,
                kind: 'choice',
                choices: ['No', 'Yes'],
                answer: 'No',
                hint: 'It is the first word.',
                why: "The first word has nothing before it, so it needs no semaphore. That is why the professor's solution has one semaphore fewer than the number of words.",
            },
        ],
    };
}

/* ------------------------------------------------------------------ the skill list */

const FIT_EXPLAIN =
    'Memory is a row of free holes between allocated blocks. First-fit takes the first hole that is big enough, best-fit takes the smallest hole that fits, worst-fit takes the largest hole. Whatever is left over stays behind as a smaller hole.';
const PAGE_EXPLAIN =
    'When a page is needed and it is not in a frame, that is a page fault. If every frame is full, one page must be evicted. The algorithms only differ in WHICH page they evict.';
const DISK_EXPLAIN =
    'The disk head moves between cylinders to serve requests. Moving is the slow part, so scheduling algorithms try to cut total head movement.';

/** A wrong-answer explanation must never sit on a value that is actually right (it can happen with small numbers). */
function tidy(p: Problem): Problem {
    for (const s of p.steps) if (s.traps) for (const k of Object.keys(s.traps)) if (check(s, k)) delete s.traps[k];
    return p;
}

const RAW: Skill[] = [
    {
        id: 'fork-count',
        topic: 'fork',
        name: 'Count processes',
        points: 4,
        make: forkCount,
        explain:
            "fork() makes a copy of the calling process. Both copies continue from the line after the fork. It returns 0 in the child and the child's process id (a positive number) in the parent. So every process that runs a fork() line becomes two.",
    },
    {
        id: 'fork-trace',
        topic: 'fork',
        name: 'Trace parent and child',
        points: 3,
        make: forkTrace,
        explain:
            'After fork() the parent and child have separate copies of every variable. wait() makes a parent sleep until a child ends. A successful exec() replaces the program, so code after it never runs.',
    },
    {
        id: 'sem-trace',
        topic: 'sync',
        name: 'Semaphore values',
        points: 3,
        make: semTrace,
        explain:
            'A semaphore is a counter with two operations. wait() (also called P or down) takes one; signal() (also called V or up) gives one back. A process that cannot take one goes to sleep in a queue.',
    },
    {
        id: 'race',
        topic: 'sync',
        name: 'Race conditions',
        points: 2,
        make: raceTrace,
        explain:
            "x = x + 1 is really three machine steps: load, add, store. If two threads interleave those steps, one can overwrite the other's result. That is a race condition; the code that touches x is the critical section.",
    },
    {
        id: 'buffer',
        topic: 'sync',
        name: 'Producer and consumer',
        points: 1,
        make: boundedBuffer,
        explain:
            'Producers add items to a fixed-size buffer and consumers remove them. A producer must wait when the buffer is full; a consumer must wait when it is empty. Two counting semaphores (empty, full) plus a mutex do this.',
    },
    { id: 'fit-first', topic: 'mem', name: 'First-fit', points: 2, make: fitProblem('first'), explain: FIT_EXPLAIN },
    { id: 'fit-best', topic: 'mem', name: 'Best-fit', points: 2, make: fitProblem('best'), explain: FIT_EXPLAIN },
    { id: 'fit-worst', topic: 'mem', name: 'Worst-fit', points: 1, make: fitProblem('worst'), explain: FIT_EXPLAIN },
    {
        id: 'translate',
        topic: 'mem',
        name: 'Paging: translate an address',
        points: 3,
        make: translate,
        explain:
            'Paging cuts logical memory into pages and physical memory into frames of the same size. An address is (page number, offset). The page table swaps the page number for a frame number; the offset stays the same.',
    },
    {
        id: 'addr-bits',
        topic: 'mem',
        name: 'Paging: address bits',
        points: 2,
        make: addressBits,
        explain:
            'An address is split into two bit fields. The low bits are the offset (enough bits to name every byte in a page). The remaining high bits are the page number (logical) or frame number (physical).',
    },
    {
        id: 'segment',
        topic: 'mem',
        name: 'Segmentation',
        points: 3,
        make: segmentation,
        explain:
            'Segmentation gives each logical unit (code, stack, heap) its own base and limit. An address is (segment, offset). If the offset is below the limit, physical address = base + offset. Otherwise the hardware traps.',
    },
    { id: 'page-fifo', topic: 'vm', name: 'FIFO replacement', points: 3, make: replacement('FIFO'), explain: PAGE_EXPLAIN },
    { id: 'page-lru', topic: 'vm', name: 'LRU replacement', points: 3, make: replacement('LRU'), explain: PAGE_EXPLAIN },
    { id: 'page-opt', topic: 'vm', name: 'Optimal replacement', points: 3, make: replacement('OPT'), explain: PAGE_EXPLAIN },
    {
        id: 'eat-tlb',
        topic: 'mem',
        name: 'Access time with a TLB',
        points: 2,
        make: tlbEat,
        explain:
            'The TLB is a small, fast cache of recent page-table entries. On a hit the frame number comes straight from the TLB. On a miss the page table in memory has to be read first, which costs one extra memory access.',
    },
    {
        id: 'eat-demand',
        topic: 'vm',
        name: 'Access time with page faults',
        points: 2,
        make: demandEat,
        explain:
            'With demand paging most accesses take normal memory time, but a page fault costs milliseconds of disk work. The effective access time is the weighted average of the two.',
    },
    {
        id: 'working-set',
        topic: 'vm',
        name: 'Working set',
        points: 2,
        make: workingSet,
        explain:
            'The working set is the set of pages a process used in its most recent Δ references. It estimates how many frames the process needs right now. If the total demand exceeds the frames available, the system thrashes.',
    },
    { id: 'disk-fcfs', topic: 'disk', name: 'FCFS', points: 2, make: diskProblem('FCFS'), explain: DISK_EXPLAIN },
    { id: 'disk-sstf', topic: 'disk', name: 'SSTF', points: 2, make: diskProblem('SSTF'), explain: DISK_EXPLAIN },
    { id: 'disk-scan', topic: 'disk', name: 'SCAN', points: 2, make: diskProblem('SCAN'), explain: DISK_EXPLAIN },
    { id: 'disk-c-scan', topic: 'disk', name: 'C-SCAN', points: 2, make: diskProblem('C-SCAN'), explain: DISK_EXPLAIN },
    { id: 'disk-look', topic: 'disk', name: 'LOOK', points: 2, make: diskProblem('LOOK'), explain: DISK_EXPLAIN },
    { id: 'disk-c-look', topic: 'disk', name: 'C-LOOK', points: 2, make: diskProblem('C-LOOK'), explain: DISK_EXPLAIN },
    {
        id: 'disk-time',
        topic: 'disk',
        name: 'Access time',
        points: 2,
        make: diskTime,
        explain:
            'Reading from a hard disk takes seek time (moving the head to the track) plus rotational latency (waiting for the sector to spin under the head) plus transfer time.',
    },
    {
        id: 'raid',
        topic: 'disk',
        name: 'RAID capacity',
        points: 1,
        make: raid,
        explain:
            'RAID combines disks. Striping (RAID 0) spreads data for speed. Mirroring (RAID 1) keeps a full copy. Parity (RAID 5 and 6) stores enough extra information to rebuild one or two lost disks.',
    },
    {
        id: 'bitmap',
        topic: 'fs',
        name: 'Free-space bitmap',
        points: 3,
        make: bitmap,
        explain:
            'A bit vector keeps one bit per disk block to say whether it is free. Finding free space means scanning for bits of the "free" value.',
    },
    {
        id: 'inode',
        topic: 'fs',
        name: 'Inode: largest file',
        points: 3,
        make: inode,
        explain:
            'An inode holds a few direct pointers to data blocks, plus indirect pointers. A single indirect pointer leads to a block full of pointers; a double indirect leads to a block of pointers to such blocks.',
    },
    {
        id: 'fat',
        topic: 'fs',
        name: 'FAT chain',
        points: 2,
        make: fat,
        explain:
            'FAT is linked allocation with the links pulled out into one table. The directory entry gives the first block; the table entry for each block gives the next one, until an end-of-file mark.',
    },
    {
        id: 'alloc-access',
        topic: 'fs',
        name: 'Reads per allocation method',
        points: 2,
        make: blockAccess,
        explain:
            'Contiguous allocation stores a file in neighbouring blocks, linked allocation chains blocks with pointers, and indexed allocation lists all the block addresses in an index block.',
    },
    {
        id: 'py-output',
        topic: 'py',
        name: 'What does it print?',
        points: 0,
        make: pyReflex,
        explain:
            'Timed coding tests punish small slips: off-by-one slices, integer division, lists that share memory. These are quick predict-the-output reps for those.',
    },
    {
        id: 'fork-loop',
        topic: 'fork',
        name: 'fork in a loop',
        points: 3,
        make: forkLoop,
        explain:
            'When fork() sits inside a loop, each child also continues the loop unless it exits or execs. wait() in the parent makes it handle one child at a time, so the output comes out in a fixed order.',
    },
    {
        id: 'fork-cases',
        topic: 'fork',
        name: 'When calls fail',
        points: 3,
        make: forkCases,
        explain:
            'fork() returns -1 when it fails (no child is made). exec() never returns when it succeeds, and returns -1 when it fails, so the code after exec only runs on failure.',
    },
    {
        id: 'serial-parallel',
        topic: 'fork',
        name: 'Serial or parallel',
        points: 2,
        make: serialParallel,
        explain:
            'A shell runs two commands in parallel when it creates both children before waiting, and serially when it waits for the first child before creating the second.',
    },
    {
        id: 'interleave',
        topic: 'sync',
        name: 'LD / ST interleavings',
        points: 3,
        make: interleave,
        explain:
            'counter = counter + n is LD (copy to a register), ADD, ST (copy back). If both processes LD before either ST, the second ST overwrites the first: one update is lost.',
    },
    {
        id: 'counter-fix',
        topic: 'sync',
        name: 'Semaphores to force a result',
        points: 2,
        make: counterFix,
        explain:
            'A semaphore starting at 0 works as a "wait for my signal" flag. Putting signal() and wait() between the LD and the ST of each process controls who loads before whom and who stores last.',
    },
    {
        id: 'precedence',
        topic: 'sync',
        name: 'Place the semaphores',
        points: 3,
        make: precedence,
        explain:
            'To make X happen before Y: a semaphore starting at 0, signal() right after X, wait() right before Y. For mutual exclusion: one semaphore starting at 1 around each critical part.',
    },
    {
        id: 'print-order',
        topic: 'sync',
        name: 'Force a print order',
        points: 2,
        make: printOrder,
        explain:
            'To force threads to print words in a fixed order, give each word after the first a semaphore starting at 0. The thread that prints the previous word signals it; the thread that prints this word waits on it.',
    },
    {
        id: 'deadlock',
        topic: 'sync',
        name: 'Can it deadlock?',
        points: 2,
        make: deadlockCheck,
        explain:
            'Deadlock needs a cycle: P1 holds s1 and waits for s2 while P3 holds s2 and waits for s1. Taking semaphores in one global order (always s1 before s2 before s3) makes such a cycle impossible.',
    },
    {
        id: 'pipeline',
        topic: 'sync',
        name: 'Two-buffer pipeline',
        points: 2,
        make: pipeline,
        explain:
            'A chain of producers and consumers: each buffer gets its own empty (free slots, starts at capacity) and full (items, starts at 0) semaphore. A middle process is a consumer of one buffer and a producer of the next.',
    },
    {
        id: 'fixed-part',
        topic: 'mem',
        name: 'Fixed partitions',
        points: 1,
        make: fixedPart,
        explain:
            'Static partitioning cuts memory into fixed partitions ahead of time. A process gets a whole partition, so the unused part inside it is wasted: internal fragmentation.',
    },
    {
        id: 'fit-next',
        topic: 'mem',
        name: 'Next-fit',
        points: 2,
        make: fitProblem('next'),
        explain:
            FIT_EXPLAIN +
            ' Next-fit is first-fit that starts where the previous search stopped (at the hole after it, as in your slides) and wraps around.',
    },
    {
        id: 'pt-size',
        topic: 'mem',
        name: 'Page-table size',
        points: 2,
        make: pageTableSize,
        explain:
            'A page table has one entry per virtual page. Each entry stores a frame number (physical bits minus offset bits) plus a few status bits.',
    },
    {
        id: 'page-sc',
        topic: 'vm',
        name: 'Second chance',
        points: 3,
        make: replacement('SC'),
        explain:
            PAGE_EXPLAIN +
            ' Second chance is FIFO plus a reference bit: a page at the front of the queue that was used recently gets its bit cleared and goes to the back instead of being evicted.',
    },
    {
        id: 'frame-alloc',
        topic: 'vm',
        name: 'Frame allocation',
        points: 1,
        make: frameAlloc,
        explain:
            'Equal allocation gives every process m/n frames. Proportional allocation gives bigger processes more: m × (its size) / (total size).',
    },
    {
        id: 'buddy',
        topic: 'vm',
        name: 'Buddy system',
        points: 2,
        make: buddy,
        explain:
            'The kernel hands out memory in power-of-two blocks. A big free block is split in half (two "buddies") until it is the right size; when both buddies are free again they merge back.',
    },
    {
        id: 'slab',
        topic: 'vm',
        name: 'Slab allocation',
        points: 1,
        make: slab,
        explain:
            'A slab is one or more pages cut into equal slots for one kind of kernel object, so allocating an object is fast and there is no fragmentation between objects. Leftover bytes at the end are unused.',
    },
];
/** Order inside each topic: the order skills are introduced. */
const ORDER = [
    'fork-count',
    'fork-trace',
    'fork-loop',
    'fork-cases',
    'serial-parallel',
    'race',
    'interleave',
    'sem-trace',
    'counter-fix',
    'precedence',
    'print-order',
    'deadlock',
    'buffer',
    'pipeline',
    'fixed-part',
    'fit-first',
    'fit-next',
    'fit-best',
    'fit-worst',
    'segment',
    'translate',
    'addr-bits',
    'pt-size',
    'eat-tlb',
    'eat-demand',
    'page-fifo',
    'page-opt',
    'page-lru',
    'page-sc',
    'frame-alloc',
    'working-set',
    'buddy',
    'slab',
    'disk-time',
    'disk-fcfs',
    'disk-sstf',
    'disk-scan',
    'disk-c-scan',
    'disk-look',
    'disk-c-look',
    'raid',
    'alloc-access',
    'fat',
    'inode',
    'bitmap',
    'py-output',
];
RAW.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
export const SKILLS: Skill[] = RAW.map((s) => ({ ...s, make: (r, level) => tidy(s.make(r, level)) }));
export const skillById = (id: string) => SKILLS.find((s) => s.id === id)!;

/* ------------------------------------------------------------------ progress, spacing, readiness */

export const DAY = 86400000;
/** Days until a skill comes back, by box (same Leitner gaps as the flashcards). */
export const GAPS = [0, 1, 3, 7, 16];

export type SkillState = { level: number; box: number; due: number; right: number; wrong: number; clean: number; seen: number };
export type Mistake = { at: number; skill: string; ask: string; yours: string; answer: string; why: string };
export type MockResult = { at: number; score: number; byTopic: Record<string, [number, number]>; seconds: number };
export type LabState = {
    skills: Record<string, SkillState>;
    mistakes: Mistake[];
    days: string[];
    mocks: MockResult[];
    grades?: Record<string, string>;
    pack?: { name: string; problems: PackProblem[] };
};
export const emptyLab = (): LabState => ({ skills: {}, mistakes: [], days: [], mocks: [] });

/* ------------------------------------------------------------------ course packs (private, loaded on the device) */

/**
 * A course pack is a JSON file the student keeps on their own device: their professor's exercises (with the
 * professor's answers) as fixed problems, plus flashcards. It is never part of this public repository.
 */
export type PackProblem = Problem & { id: string; topic: TopicId; name: string };
export type PackCard = { term: string; def: string; topic: string; source: string };
export type Pack = { kind: 'studyloop-pack'; version: 1; name: string; problems: PackProblem[]; cards: PackCard[] };

export function readPack(data: unknown): Pack {
    const p = data as Partial<Pack>;
    if (!p || p.kind !== 'studyloop-pack' || !Array.isArray(p.problems)) throw new Error('That file is not a StudyLoop course pack.');
    const topics = new Set(TOPICS.map((t) => t.id));
    for (const q of p.problems) {
        if (!q.id || !topics.has(q.topic) || !q.name || !Array.isArray(q.steps) || !q.steps.length)
            throw new Error(`Problem "${q.name ?? q.id}" is incomplete.`);
        for (const st of q.steps) {
            if (!st.ask || !st.answer || !st.why || (st.kind !== 'choice' && st.kind !== 'number'))
                throw new Error(`A step in "${q.name}" is incomplete.`);
            if (st.kind === 'choice' && !st.choices?.includes(st.answer)) throw new Error(`In "${q.name}", the answer is not one of the choices.`);
        }
    }
    const cards = (Array.isArray(p.cards) ? p.cards : []).filter((c) => c && typeof c.term === 'string' && typeof c.def === 'string');
    return { kind: 'studyloop-pack', version: 1, name: String(p.name ?? 'Course pack'), problems: p.problems, cards };
}

/** Make the pack's problems available as skills (placed at the end of their topic). Safe to call on every render. */
export function usePack(pack?: { problems: PackProblem[] }) {
    const want = (pack?.problems ?? []).map((q) => `pack:${q.id}`).join('|');
    const have = SKILLS.filter((s) => s.pack)
        .map((s) => s.id)
        .join('|');
    if (want === have) return;
    for (let i = SKILLS.length - 1; i >= 0; i--) if (SKILLS[i].pack) SKILLS.splice(i, 1);
    for (const q of pack?.problems ?? []) {
        const skill: Skill = {
            id: `pack:${q.id}`,
            topic: q.topic,
            name: q.name,
            points: 0,
            pack: true,
            explain: q.source ?? 'From your course pack.',
            make: (r) => ({
                ...q,
                skill: `pack:${q.id}`,
                steps: q.steps.map((st) => (st.choices && st.choices.length > 2 ? { ...st, choices: shuffled(r, st.choices) } : st)),
            }),
        };
        const lastOfTopic = SKILLS.map((s) => s.topic).lastIndexOf(q.topic);
        SKILLS.splice(lastOfTopic + 1, 0, skill);
    }
}

/** Update one skill after a finished problem. Two clean problems in a row raise the difficulty; a bad one lowers it. */
export function record(prev: SkillState | undefined, res: { correct: number; total: number; hints: number }, now: number): SkillState {
    const s = prev ?? { level: 1, box: 0, due: 0, right: 0, wrong: 0, clean: 0, seen: 0 };
    const ratio = res.total ? res.correct / res.total : 0;
    const clean = ratio === 1 && res.hints === 0;
    const bad = ratio < 0.6;
    const box = clean ? Math.min(4, s.box + 1) : bad ? 0 : s.box;
    const streak = clean ? s.clean + 1 : 0;
    const level = streak >= 2 ? Math.min(3, s.level + 1) : bad ? Math.max(1, s.level - 1) : s.level;
    return {
        level,
        box,
        due: now + GAPS[box] * DAY,
        right: s.right + res.correct,
        wrong: s.wrong + (res.total - res.correct),
        clean: streak >= 2 ? 0 : streak,
        seen: s.seen + 1,
    };
}

export const mastery = (s?: SkillState) => (s ? Math.round((s.box / 4) * 100) : 0);
const graded = (topic?: TopicId) => SKILLS.filter((s) => s.points > 0 && (!topic || s.topic === topic));
export function topicMastery(lab: LabState, topic: TopicId): number {
    const skills = topic === 'py' ? SKILLS.filter((s) => s.topic === 'py') : graded(topic);
    const weight = skills.reduce((a, s) => a + (s.points || 1), 0);
    return Math.round(skills.reduce((a, s) => a + (s.points || 1) * mastery(lab.skills[s.id]), 0) / weight);
}
/** 0-100: mastery of every exam skill, weighted by its points in the mock exam. */
export const readiness = (lab: LabState) =>
    Math.round(graded().reduce((a, s) => a + s.points * mastery(lab.skills[s.id]), 0) / graded().reduce((a, s) => a + s.points, 0));

/** What to practise next: things you got wrong come back first, then new skills in exam order, then the weakest. */
export function nextUp(lab: LabState, now: number, last?: string, topic?: TopicId): Skill {
    const pool = SKILLS.filter((s) => (topic ? s.topic === topic : s.points > 0 || s.pack));
    const usable = pool.length > 1 ? pool.filter((s) => s.id !== last) : pool;
    const rank = (s: Skill) => {
        const st = lab.skills[s.id];
        if (!st) return 1000 + pool.indexOf(s); // new: in exam order
        if (st.due > now) return 5000 + st.box * 100 + pool.indexOf(s); // not due yet: weakest first
        return st.box === 0 ? pool.indexOf(s) : 2000 + st.box * 100 + pool.indexOf(s); // struggling first, then due reviews
    };
    return [...usable].sort((a, b) => rank(a) - rank(b))[0];
}
export const dueCount = (lab: LabState, now: number) => graded().filter((s) => !lab.skills[s.id] || lab.skills[s.id].due <= now).length;

/** Days in a row with at least one finished problem, ending today or yesterday. */
export function streak(days: string[], today: string): number {
    const set = new Set(days);
    let d = new Date(today + 'T12:00:00Z').getTime();
    if (!set.has(today)) d -= DAY;
    let n = 0;
    while (set.has(new Date(d).toISOString().slice(0, 10))) {
        n++;
        d -= DAY;
    }
    return n;
}

/** A 100-point mock exam: one fresh problem per exam skill, at exam difficulty. */
export function buildMock(r: Rng): { problem: Problem; points: number; topic: TopicId }[] {
    return graded().map((s) => ({ problem: s.make(r, 2), points: s.points, topic: s.topic }));
}
export const MOCK_MINUTES = 75;
