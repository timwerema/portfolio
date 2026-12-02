// Runs every Python snippet in the StudyLoop practice lab with real Python and checks the output the page claims.
import { execFileSync } from 'node:child_process';
import { expect, it } from 'vitest';
import { PY } from '../resources/js/lib/oslab';
it('python outputs', () => {
    for (const s of PY) {
        const out = execFileSync('python3', ['-I', '-c', s.code]).toString().replace(/\n$/, '');
        expect(out, s.code).toBe(s.out);
    }
});
