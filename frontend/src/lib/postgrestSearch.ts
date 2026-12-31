/**
 * Makes a free-text search term safe to embed in a PostgREST `.or()` filter.
 *
 * `.or('a.ilike.%term%,b.ilike.%term%')` is parsed by PostgREST: commas split
 * conditions, parentheses group them, double quotes and backslashes quote and
 * escape. A raw term containing any of these could add conditions of its own
 * or break the expression (a 500). They carry no meaning in a name, email or
 * credential search, so they are replaced with spaces.
 *
 * Returns '' when nothing searchable is left; callers skip the filter then.
 */
export function sanitizeOrFilterTerm(term: string): string {
    return term.replace(/[,()\\"]/g, ' ').replace(/\s+/g, ' ').trim();
}
