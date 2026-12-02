import { describe, expect, it } from 'vitest';
import { lineToCard, notesToCards, slidesToCards, tidySlides, type Slide } from '../slides';

describe('lineToCard', () => {
    it('reads "Term: definition"', () => {
        expect(lineToCard('Mutex: a lock only one thread can hold at a time.')).toEqual({
            term: 'Mutex',
            def: 'a lock only one thread can hold at a time',
        });
    });

    it('reads "Term - definition" and strips the bullet', () => {
        expect(lineToCard('- Semaphore - a counter that controls access to a resource')).toEqual({
            term: 'Semaphore',
            def: 'a counter that controls access to a resource',
        });
    });

    it('reads "A term is a ..." and drops the article', () => {
        expect(lineToCard('A deadlock is a state where processes wait on each other forever')).toEqual({
            term: 'Deadlock',
            def: 'state where processes wait on each other forever',
        });
    });

    it('flips "... is called a term"', () => {
        expect(lineToCard('The maximal contiguous block of free memory is called a hole.')).toEqual({
            term: 'Hole',
            def: 'The maximal contiguous block of free memory',
        });
    });

    it('ignores plain sentences and over-long terms', () => {
        expect(lineToCard('Memory is partitioned into fixed blocks')).toBeNull();
        expect(lineToCard('Remember to read chapter nine')).toBeNull();
        expect(lineToCard('one two three four five six seven: this term has too many words')).toBeNull();
    });
});

describe('notesToCards', () => {
    it('uses headings as topics and skips lines that are not definitions', () => {
        const cards = notesToCards(
            '# Scheduling\nRound robin: each process gets a fixed time slice\njust a stray note\n\n## Memory\nPaging: memory split into fixed-size frames',
            'My notes',
        );
        expect(cards).toEqual([
            { term: 'Round robin', def: 'each process gets a fixed time slice', topic: 'Scheduling', source: 'My notes' },
            { term: 'Paging', def: 'memory split into fixed-size frames', topic: 'Memory', source: 'My notes' },
        ]);
    });

    it('files cards under "General" when there is no heading, and handles Windows line endings', () => {
        const cards = notesToCards('Thread: a unit of execution inside a process\r\nKernel: the core of the operating system', 'n');
        expect(cards.map((c) => [c.term, c.topic])).toEqual([
            ['Thread', 'General'],
            ['Kernel', 'General'],
        ]);
    });
});

const slide = (n: number, title: string, lines: string[]): Slide => ({ n, title, lines });

describe('tidySlides', () => {
    it('keeps only the fullest version of a slide that builds up bullet by bullet', () => {
        const a = 'Processes hold one resource while waiting';
        const b = 'No process can be forced to give up';
        const out = tidySlides([slide(1, 'Deadlock conditions', [a]), slide(2, 'Deadlock conditions', [a, b])]);
        expect(out).toHaveLength(1);
        expect(out[0].lines).toEqual([a, b]);
    });

    it('drops page-number footers and diagram-only slides', () => {
        const out = tidySlides([
            slide(1, 'Paging', ['Memory is split into fixed-size frames', '3 / 40']),
            slide(2, 'Figure', ['P1', 'frame 2', '4KB']),
        ]);
        expect(out).toHaveLength(1);
        expect(out[0].lines).toEqual(['Memory is split into fixed-size frames']);
    });

    it('drops "Last updated ... 12 / 121" footers, author lines and table-of-contents slides', () => {
        const out = tidySlides([
            slide(1, 'Table of Contents', ['Race Conditions An Illustration of the problem', 'Locks and semaphores and monitors in detail']),
            slide(2, 'Semaphores', [
                'A semaphore is an integer with two atomic operations',
                'Last updated: June 3, 2024 12 / 121',
                'Jane Smith (UT Dallas)',
            ]),
        ]);
        expect(slidesToCards(out, 'L').map((c) => c.term)).not.toContain('Table of Contents');
        expect(out.flatMap((s) => s.lines).join(' ')).not.toMatch(/Last updated|UT Dallas/);
    });

    it('strips a header that repeats on most slides', () => {
        const raw = Array.from({ length: 8 }, (_, i) =>
            slide(i + 1, 'CS 4348 Operating Systems', [`Topic ${i}`, `This slide explains idea number ${i} in detail`]),
        );
        for (const s of tidySlides(raw)) {
            expect(s.title).not.toBe('CS 4348 Operating Systems');
            expect(s.lines).not.toContain('CS 4348 Operating Systems');
        }
    });
});

describe('slidesToCards', () => {
    it('makes a card per definition line and records the slide it came from', () => {
        const cards = slidesToCards(
            [slide(1, 'Intro', ['a', 'b', 'c']), slide(4, 'Synchronization', ['Mutex: a lock only one thread can hold'])],
            'Lecture 5',
        );
        expect(cards).toContainEqual({
            term: 'Mutex',
            def: 'a lock only one thread can hold',
            topic: 'Synchronization',
            source: 'Lecture 5 · slide 4',
        });
    });

    it('turns a slide with no definitions into one "explain this slide" card', () => {
        const cards = slidesToCards(
            [slide(3, 'Why paging wins', ['It removes external fragmentation entirely', 'Allocation becomes a simple free list'])],
            'L',
        );
        expect(cards).toEqual([
            {
                term: 'Why paging wins',
                def: 'It removes external fragmentation entirely • Allocation becomes a simple free list',
                topic: 'Why paging wins',
                source: 'L · slide 3',
            },
        ]);
    });

    it('skips agenda slides and generic labels like "Example:"', () => {
        const cards = slidesToCards(
            [
                slide(2, 'Outline', ['Scheduling: how the system picks the next process']),
                slide(3, 'FIFO', ['Example: three jobs arrive at time zero']),
            ],
            'L',
        );
        expect(cards.map((c) => c.term)).not.toContain('Scheduling');
        expect(cards.map((c) => c.term)).not.toContain('Example');
    });

    it('keeps the fuller card when the same term appears twice', () => {
        const cards = slidesToCards(
            [slide(2, 'A', ['Mutex: a lock for threads']), slide(3, 'B', ['Mutex: a lock only one thread can hold at a time'])],
            'L',
        );
        expect(cards.filter((c) => c.term === 'Mutex').map((c) => c.def)).toEqual(['a lock only one thread can hold at a time']);
    });
});
