import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { sanitizeOrFilterTerm } from '../src/lib/postgrestSearch';

describe('sanitizeOrFilterTerm', () => {
    it('keeps ordinary search text', () => {
        expect(sanitizeOrFilterTerm('  Ada Lovelace ')).toBe('Ada Lovelace');
        expect(sanitizeOrFilterTerm('ada@uni.edu')).toBe('ada@uni.edu');
        expect(sanitizeOrFilterTerm('B.Sc. Computer Science')).toBe('B.Sc. Computer Science');
        expect(sanitizeOrFilterTerm('12345')).toBe('12345');
    });

    it('removes characters that structure a PostgREST or() expression', () => {
        // A term that would otherwise append its own condition.
        expect(sanitizeOrFilterTerm('x%,revoked.eq.true')).toBe('x% revoked.eq.true');
        expect(sanitizeOrFilterTerm('a),and(b.eq.1')).toBe('a and b.eq.1');
        expect(sanitizeOrFilterTerm('"quoted"\\x')).toBe('quoted x');
    });

    it('returns an empty string when nothing searchable remains', () => {
        expect(sanitizeOrFilterTerm(',,()')).toBe('');
        expect(sanitizeOrFilterTerm('   ')).toBe('');
    });
});

describe('search routes', () => {
    // Every .or() built from a search term must go through the sanitizer.
    it.each([
        'src/app/api/institution/credentials/route.ts',
        'src/app/api/student/credentials/route.ts',
        'src/app/api/institution/students/route.ts',
    ])('%s sanitizes its search term', (relPath) => {
        const source = readFileSync(join(process.cwd(), relPath), 'utf8');
        expect(source).toContain('sanitizeOrFilterTerm(');
        expect(source).not.toMatch(/const term = (filters\.)?search\??\.trim\(\)/);
    });
});
