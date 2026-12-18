import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { E2E_SESSION_COOKIE } from '../tests/fixtures/e2eSessionCookie';

const serverDir = process.argv[2] ?? '.next/server';
const modules = readdirSync(serverDir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.[cm]?js$/.test(entry.name));

if (modules.length === 0) {
    throw new Error(`No server modules found in ${serverDir}. Run a production build first.`);
}

const matches = modules
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((path) => readFileSync(path, 'utf8').includes(E2E_SESSION_COOKIE));

if (matches.length > 0) {
    throw new Error(`Production server files contain the E2E session cookie name.\n${matches.join('\n')}`);
}

process.stdout.write(`Checked ${modules.length} production server modules for the E2E session cookie.\n`);
