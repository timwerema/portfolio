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
export type Problem = { skill: string; title: string; setup: string; code?: string; rules?: string; steps: Step[] };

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

export type Fit = 'first' | 'best' | 'worst';
/** Index of the hole a request goes to, or -1 if none is big enough. */
export function chooseHole(holes: number[], req: number, fit: Fit): number {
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
            for (const req of reqs) {
                const at = chooseHole(holes, req, fit);
                const fits = holes.filter((h) => h >= req);
                if (fit !== 'first' && at >= 0 && fits.filter((h) => h === holes[at]).length > 1) tie = true;
                const view: Row[] = [
                    { label: 'Free holes, in address order', cells: holes.map((h, i) => ({ t: opt(i, holes), tone: h >= req ? 'free' : 'dim' })) },
                ];
                const traps: Record<string, string> = {};
                (['first', 'best', 'worst'] as Fit[])
                    .filter((f) => f !== fit)
                    .forEach((f) => {
                        const other = chooseHole(holes, req, f);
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
                            : fit === 'best'
                              ? 'Look at every hole that is big enough and take the smallest of them.'
                              : 'Take the largest hole (if it is big enough).',
                    why:
                        at < 0
                            ? `No hole is ${req}K or larger, so the request cannot be placed right now.`
                            : `${fit === 'first' ? `${name(at)} is the first hole in address order with at least ${req}K` : fit === 'best' ? `Of the holes that fit, ${name(at)} is the smallest (${before}K), leaving the least leftover` : `${name(at)} is the largest hole (${before}K)`}. It shrinks to ${before - req}K.`,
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
                setup: `Memory has these free holes, listed in address order: ${start.map((h, i) => `${name(i)} = ${h}K`).join(', ')}. Requests arrive one at a time. A hole that is used shrinks; the leftover stays where it was.`,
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

export type Replace = 'FIFO' | 'LRU' | 'OPT';
export type PageEvent = {
    ref: number;
    hit: boolean;
    victim: number | null;
    ties: number[];
    before: (number | null)[];
    frames: (number | null)[];
    fifoVictim: number | null;
    lruVictim: number | null;
};

/** Page-replacement simulator. Frames keep their slot; a replaced page is swapped in place. */
export function simulatePaging(refs: number[], n: number, algo: Replace): { events: PageEvent[]; faults: number } {
    const frames: (number | null)[] = Array(n).fill(null);
    const loaded: number[] = []; // load order, oldest first
    const lastUse = new Map<number, number>();
    const events: PageEvent[] = [];
    let faults = 0;
    refs.forEach((ref, i) => {
        const before = [...frames];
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
                if (algo === 'FIFO') victim = fifoVictim;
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
        events.push({ ref, hit, victim, ties, before, frames: [...frames], fifoVictim, lruVictim });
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
                        if (algo !== 'FIFO' && e.fifoVictim !== e.victim && !e.ties.includes(e.fifoVictim!))
                            traps[evict(e.fifoVictim!)] =
                                `That is the page that was loaded first, which is FIFO. ${algo === 'LRU' ? 'LRU looks at when each page was last USED, not when it was loaded.' : 'OPT looks forward: which page is needed furthest in the future?'}`;
                        if (algo !== 'LRU' && e.lruVictim !== e.victim && !e.ties.includes(e.lruVictim!))
                            traps[evict(e.lruVictim!)] =
                                `That is the least recently used page, which is LRU. ${algo === 'FIFO' ? 'FIFO ignores use: it evicts the page that has been in memory longest.' : 'OPT looks forward, not backward.'}`;
                    }
                }
                let why: string;
                if (e.hit)
                    why = `Page ${e.ref} is already in memory: a hit. Frames do not change${algo === 'LRU' ? ', but it becomes the most recently used page' : algo === 'FIFO' ? ' (and a hit does not change the FIFO order)' : ''}.`;
                else if (e.victim === null)
                    why = `Page ${e.ref} is not in memory: a fault. A frame is still free, so it is loaded there with no eviction.`;
                else if (algo === 'FIFO')
                    why = `Fault. Page ${e.victim} has been in memory the longest (it was loaded before the others), so FIFO evicts it.`;
                else if (algo === 'LRU') why = `Fault. Looking back through the string, page ${e.victim} was used longest ago, so LRU evicts it.`;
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
                            : algo === 'LRU'
                              ? 'First check if the page is already in a frame. If you must evict, scan the string backwards: which page in memory was used longest ago?'
                              : 'First check if the page is already in a frame. If you must evict, scan the string forwards: which page in memory is used last, or never again?',
                    why,
                    traps,
                    view: [strip(i), { label: 'Frames now', cells: cells(e.before) }],
                    after: [strip(i), { label: 'Frames afterwards', cells: cells(e.frames, e.ref) }],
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
                title: `${algo} page replacement`,
                setup: `${n} frames, all empty at the start. Reference string: ${refs.join(' ')}.`,
                rules:
                    algo === 'FIFO'
                        ? 'FIFO: evict the page that has been in memory longest.'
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
export function diskOrder(head: number, queue: number[], algo: DiskAlgo, up = true, max = 199): { order: number[]; path: number[]; total: number } {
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
        path = [...first, ...edges, ...second];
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
    SCAN: 'SCAN (elevator): keep moving in the current direction serving requests, go all the way to the last cylinder, then reverse.',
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
            const up = r() < 0.5;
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
    const level = pick(r, [0, 1, 5, 6, 10] as const);
    const n = level === 1 ? 2 : level === 10 ? pick(r, [4, 6, 8]) : level === 6 ? int(r, 4, 8) : level === 5 ? int(r, 3, 8) : int(r, 2, 6);
    const size = pick(r, [1, 2, 4, 8]);
    const usable = level === 0 ? n : level === 1 || level === 10 ? n / 2 : level === 5 ? n - 1 : n - 2;
    const tolerate = level === 0 ? 0 : level === 6 ? 2 : 1;
    const how = {
        0: 'RAID 0 only stripes: no redundancy at all, so all the space is usable and any single failure loses data.',
        1: 'RAID 1 mirrors: every block is stored twice, so half the space is usable.',
        5: "RAID 5 stripes with one disk's worth of parity spread across all disks, so one disk of space is lost.",
        6: 'RAID 6 keeps two independent parity blocks per stripe, so two disks of space are lost.',
        10: 'RAID 10 (1+0) stripes across mirrored pairs, so half the space is usable.',
    }[level];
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
                ask: 'How many disk failures is it GUARANTEED to survive?',
                kind: 'choice',
                choices: ['0', '1', '2', String(n / 2 === Math.floor(n / 2) && n / 2 > 2 ? n / 2 : 3)],
                answer: String(tolerate),
                hint: 'Think of the worst case: which disks would have to fail together to lose data?',
                why:
                    level === 0
                        ? 'None. With striping and no redundancy, one failed disk destroys the array.'
                        : level === 6
                          ? 'Two. Double parity can rebuild any two missing disks.'
                          : level === 10
                            ? 'One. It may survive more if the failures hit different mirrored pairs, but two failures in the same pair lose data, so only one is guaranteed.'
                            : level === 5
                              ? 'One. Single parity can rebuild exactly one missing disk.'
                              : 'One. The mirror copy survives.',
            },
        ],
    };
}

/* ------------------------------------------------------------------ file systems */

function bitmap(r: Rng, level: number): Problem {
    for (;;) {
        const len = level <= 1 ? 12 : 16;
        const oneFree = r() < 0.5;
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
            rules: 'The meaning of 1 differs between textbooks and systems, so always read which way round it is.',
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
            ],
        };
    }
}

function inode(r: Rng, level: number): Problem {
    const B = pick(r, [1024, 2048, 4096]);
    const direct = pick(r, [10, 12]);
    const ptrs = B / 4;
    const total = direct + ptrs + (level >= 2 ? ptrs * ptrs : 0);
    const steps: Step[] = [
        {
            ask: 'How many block pointers fit in one index block?',
            kind: 'number',
            answer: String(ptrs),
            hint: 'Block size ÷ pointer size.',
            why: `${B} bytes ÷ 4 bytes = ${ptrs} pointers.`,
        },
        {
            ask: 'How many data blocks can the single indirect pointer reach?',
            kind: 'number',
            answer: String(ptrs),
            hint: 'It points to one index block full of pointers to data blocks.',
            why: `One index block holds ${ptrs} pointers, each to one data block: ${ptrs} blocks.`,
        },
    ];
    if (level >= 2)
        steps.push({
            ask: 'How many data blocks can the double indirect pointer reach?',
            kind: 'number',
            answer: String(ptrs * ptrs),
            hint: 'It points to an index block of pointers to index blocks.',
            why: `${ptrs} index blocks × ${ptrs} pointers each = ${(ptrs * ptrs).toLocaleString('en-US')} blocks.`,
            traps: { [String(2 * ptrs)]: 'The levels multiply, they do not add: each of the first-level pointers leads to a whole index block.' },
        });
    steps.push({
        ask: 'What is the largest file, counted in data blocks?',
        kind: 'number',
        answer: String(total),
        unit: 'blocks',
        hint: 'Add the direct blocks and everything each indirect pointer reaches.',
        why: `${direct} direct + ${ptrs} single indirect${level >= 2 ? ` + ${(ptrs * ptrs).toLocaleString('en-US')} double indirect` : ''} = ${total.toLocaleString('en-US')} blocks (× ${B} bytes each).`,
        traps: { [String(total - direct)]: 'Do not forget the direct pointers.' },
    });
    return {
        skill: 'inode',
        title: 'Largest file an inode can address',
        setup: `Blocks are ${B.toLocaleString('en-US')} bytes and a block pointer is 4 bytes. An inode has ${direct} direct pointers, 1 single indirect pointer${level >= 2 ? ' and 1 double indirect pointer' : ''}.`,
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
    chain.forEach((b, i) => (table[b] = i + 1 < len ? String(chain[i + 1]) : 'EOF'));
    other.forEach((b, i) => (table[b] = i + 1 < other.length ? String(other[i + 1]) : 'EOF'));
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
                    next === 'EOF' ? String(other[0]) : next,
                ]),
            ]
                .sort((a, c) => Number(a) - Number(c))
                .concat('End of file'),
            answer: next === 'EOF' ? 'End of file' : next,
            hint: `Look at the FAT entry at index ${b}. It holds the number of the next block.`,
            why:
                next === 'EOF'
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
        why: `The chain is ${chain.join(' → ')} → EOF: ${len} blocks.`,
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
        points: 8,
        make: forkCount,
        explain:
            "fork() makes a copy of the calling process. Both copies continue from the line after the fork. It returns 0 in the child and the child's process id (a positive number) in the parent. So every process that runs a fork() line becomes two.",
    },
    {
        id: 'fork-trace',
        topic: 'fork',
        name: 'Trace parent and child',
        points: 7,
        make: forkTrace,
        explain:
            'After fork() the parent and child have separate copies of every variable. wait() makes a parent sleep until a child ends. A successful exec() replaces the program, so code after it never runs.',
    },
    {
        id: 'sem-trace',
        topic: 'sync',
        name: 'Semaphore values',
        points: 7,
        make: semTrace,
        explain:
            'A semaphore is a counter with two operations. wait() (also called P or down) takes one; signal() (also called V or up) gives one back. A process that cannot take one goes to sleep in a queue.',
    },
    {
        id: 'race',
        topic: 'sync',
        name: 'Race conditions',
        points: 6,
        make: raceTrace,
        explain:
            "x = x + 1 is really three machine steps: load, add, store. If two threads interleave those steps, one can overwrite the other's result. That is a race condition; the code that touches x is the critical section.",
    },
    {
        id: 'buffer',
        topic: 'sync',
        name: 'Producer and consumer',
        points: 7,
        make: boundedBuffer,
        explain:
            'Producers add items to a fixed-size buffer and consumers remove them. A producer must wait when the buffer is full; a consumer must wait when it is empty. Two counting semaphores (empty, full) plus a mutex do this.',
    },
    { id: 'fit-first', topic: 'mem', name: 'First-fit', points: 3, make: fitProblem('first'), explain: FIT_EXPLAIN },
    { id: 'fit-best', topic: 'mem', name: 'Best-fit', points: 3, make: fitProblem('best'), explain: FIT_EXPLAIN },
    { id: 'fit-worst', topic: 'mem', name: 'Worst-fit', points: 2, make: fitProblem('worst'), explain: FIT_EXPLAIN },
    {
        id: 'translate',
        topic: 'mem',
        name: 'Paging: translate an address',
        points: 5,
        make: translate,
        explain:
            'Paging cuts logical memory into pages and physical memory into frames of the same size. An address is (page number, offset). The page table swaps the page number for a frame number; the offset stays the same.',
    },
    {
        id: 'addr-bits',
        topic: 'mem',
        name: 'Paging: address bits',
        points: 3,
        make: addressBits,
        explain:
            'An address is split into two bit fields. The low bits are the offset (enough bits to name every byte in a page). The remaining high bits are the page number (logical) or frame number (physical).',
    },
    {
        id: 'segment',
        topic: 'mem',
        name: 'Segmentation',
        points: 4,
        make: segmentation,
        explain:
            'Segmentation gives each logical unit (code, stack, heap) its own base and limit. An address is (segment, offset). If the offset is below the limit, physical address = base + offset. Otherwise the hardware traps.',
    },
    { id: 'page-fifo', topic: 'vm', name: 'FIFO replacement', points: 4, make: replacement('FIFO'), explain: PAGE_EXPLAIN },
    { id: 'page-lru', topic: 'vm', name: 'LRU replacement', points: 5, make: replacement('LRU'), explain: PAGE_EXPLAIN },
    { id: 'page-opt', topic: 'vm', name: 'Optimal replacement', points: 4, make: replacement('OPT'), explain: PAGE_EXPLAIN },
    {
        id: 'eat-tlb',
        topic: 'vm',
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
        points: 3,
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
        points: 2,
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
        points: 3,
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
];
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
};
export const emptyLab = (): LabState => ({ skills: {}, mistakes: [], days: [], mocks: [] });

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
    const pool = SKILLS.filter((s) => (topic ? s.topic === topic : s.points > 0));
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
