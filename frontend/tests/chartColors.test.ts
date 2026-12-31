import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The theme variables are hex colours, so `hsl(var(--x))` is an invalid colour
// and SVG falls back to black: the analytics bars rendered solid black.
function files(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? files(path) : /\.(tsx?|css)$/.test(name) ? [path] : [];
    });
}

describe('theme colour usage', () => {
    it('never wraps a theme variable in hsl()', () => {
        const offenders = files(join(__dirname, '../src')).filter((f) => readFileSync(f, 'utf8').includes('hsl(var(--'));
        expect(offenders).toEqual([]);
    });
});
