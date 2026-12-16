import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NextRequest } from 'next/server';
import { Address, Keypair, StrKey, nativeToScVal, xdr } from '@stellar/stellar-sdk';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildAcrediaVerifiableCredential } from '../src/lib/verifiableCredential';
import {
    CREDENTIAL_HASH_ALGORITHM,
    CREDENTIAL_METADATA_SCHEMA_VERSION,
    generateCanonicalCredentialHash,
} from '../src/lib/credentialHash';

const {
    mockRequireInstitutionRequest,
    mockGetServiceRoleClient,
    mockGetTransaction,
    mockContractAddress,
} = vi.hoisted(() => ({
    mockRequireInstitutionRequest: vi.fn(),
    mockGetServiceRoleClient: vi.fn(),
    mockGetTransaction: vi.fn(),
    mockContractAddress: vi.fn(),
}));

vi.mock('../src/lib/serverAuth', () => ({
    requireInstitutionRequest: mockRequireInstitutionRequest,
    getServiceRoleClient: mockGetServiceRoleClient,
}));

vi.mock('../src/lib/rateLimit', () => ({
    enforceRateLimit: vi.fn(async () => null),
}));

vi.mock('../src/lib/sorobanServer', () => ({
    sorobanServer: {
        getTransaction: mockGetTransaction,
    },
}));

vi.mock('../src/lib/stellar', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../src/lib/stellar')>();
    return {
        ...actual,
        getContractAddress: mockContractAddress,
    };
});

import { POST } from '../src/app/api/institution/credentials/confirm/route';
import { extractCredentialIssuedEvents } from '../src/lib/credentialConfirmation';

const CONTRACT_ID = 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC';
const INSTITUTION_ID = 'aaaaaaaa-0000-4000-8000-000000000001';
const ISSUER_WALLET = Keypair.random().publicKey();
const OTHER_WALLET = Keypair.random().publicKey();
const STUDENT_WALLET = Keypair.random().publicKey();
const TX_HASH = 'a'.repeat(64);

type Row = Record<string, unknown>;

function buildContractIssuedXdr(args: {
    tokenId: bigint;
    student: string;
    issuer: string;
    credentialHashHex: string;
    expiresAt?: bigint | null;
}): xdr.ContractEvent {

    const dataMap = xdr.ScVal.scvMap([
        new xdr.ScMapEntry({
            key: xdr.ScVal.scvSymbol('credential_hash'),
            val: xdr.ScVal.scvBytes(Buffer.from(args.credentialHashHex, 'hex')),
        }),
        new xdr.ScMapEntry({
            key: xdr.ScVal.scvSymbol('expires_at'),
            val:
                args.expiresAt == null
                    ? xdr.ScVal.scvVoid()
                    : nativeToScVal(args.expiresAt, { type: 'u64' }),
        }),
        new xdr.ScMapEntry({
            key: xdr.ScVal.scvSymbol('issuer'),
            val: new Address(args.issuer).toScVal(),
        }),
        new xdr.ScMapEntry({
            key: xdr.ScVal.scvSymbol('student'),
            val: new Address(args.student).toScVal(),
        }),
    ]);

    return new xdr.ContractEvent({
        ext: xdr.ExtensionPoint.v0(),
        contractId: new xdr.ContractId(StrKey.decodeContract(CONTRACT_ID)),
        type: xdr.ContractEventType.contract,
        body: xdr.ContractEventBody.v0(
            new xdr.ContractEventV0({
                topics: [
                    xdr.ScVal.scvSymbol('credential_issued'),
                    nativeToScVal(args.tokenId, { type: 'u64' }),
                ],
                data: dataMap,
            }),
        ),
    });
}

function createFakeConfirmDb(seed: {
    institutions?: Row[];
    students?: Row[];
    credentials?: Row[];
}) {
    const tables: Record<string, Row[]> = {
        institutions: seed.institutions ?? [],
        students: seed.students ?? [],
        credentials: seed.credentials ?? [],
    };
    const upsertCalls: unknown[] = [];

    const from = (table: string) => {
        const filters: Array<(row: Row) => boolean> = [];

        const builder: Record<string, unknown> = {
            select: () => builder,
            eq: (col: string, val: unknown) => {
                filters.push((row) => row[col] === val);
                return builder;
            },
            in: (col: string, values: unknown[]) => {
                filters.push((row) => values.includes(row[col]));
                return builder;
            },
            maybeSingle: async () => {
                const matched = (tables[table] ?? []).filter((r) => filters.every((f) => f(r)));
                return { data: matched[0] ?? null, error: null };
            },
            upsert: async (rows: Row | Row[]) => {
                const list = Array.isArray(rows) ? rows : [rows];
                upsertCalls.push(list);
                for (const row of list) {
                    const existingIdx = tables[table].findIndex(
                        (existing) => existing.token_id === row.token_id,
                    );
                    if (existingIdx >= 0) {
                        tables[table][existingIdx] = {
                            ...tables[table][existingIdx],
                            ...row,
                        };
                    } else {
                        tables[table].push({ ...row });
                    }
                }
                return { error: null };
            },
            then: (resolve: (val: unknown) => void) => {
                const matched = (tables[table] ?? []).filter((r) => filters.every((f) => f(r)));
                resolve({ data: matched, error: null });
            },
        };

        return builder;
    };

    return { client: { from }, tables, upsertCalls };
}

function makeMetadata(studentName = 'Alice Smith', studentWallet = STUDENT_WALLET) {
    return buildAcrediaVerifiableCredential(
        {
            studentName,
            studentWallet,
            degree: 'Bachelor of Science',
            issueDate: '2026-05-31',
            credentialType: 'diploma',
            institutionName: 'Acredia Academy',
            institutionWallet: ISSUER_WALLET,
        },
        'https://stellar.expert/explorer/testnet',
    );
}

function confirmRequest(body: unknown): NextRequest {
    return new NextRequest('https://acredia.test/api/institution/credentials/confirm', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer token',
            Origin: 'https://acredia.test',
        },
        body: JSON.stringify(body),
    });
}

describe('POST /api/institution/credentials/confirm', () => {
    let db: ReturnType<typeof createFakeConfirmDb>;

    beforeEach(() => {
        vi.clearAllMocks();
        mockContractAddress.mockReturnValue(CONTRACT_ID);
        mockRequireInstitutionRequest.mockResolvedValue({
            ok: true,
            userId: 'issuer-user-1',
            institutionId: INSTITUTION_ID,
            memberRole: 'issuer',
        });
        db = createFakeConfirmDb({
            institutions: [{ id: INSTITUTION_ID, wallet_address: ISSUER_WALLET }],
            students: [{ id: 'stu-1', institution_id: INSTITUTION_ID, wallet_address: STUDENT_WALLET }],
            credentials: [],
        });
        mockGetServiceRoleClient.mockReturnValue(db.client);
    });

    it('rejects a transaction that does not exist on RPC', async () => {
        const metadata = makeMetadata();
        mockGetTransaction.mockResolvedValue({ status: 'NOT_FOUND' });

        const response = await POST(
            confirmRequest({
                transactionHash: TX_HASH,
                credentials: [{ tokenId: '1', metadata }],
            }),
        );

        expect(response.status).toBe(404);
        expect(await response.json()).toMatchObject({ success: false, code: 'not-found' });
        expect(db.tables.credentials).toHaveLength(0);
    });

    it("rejects a transaction emitted by another institution's wallet", async () => {
        const metadata = makeMetadata();
        const hash = await generateCanonicalCredentialHash(
            metadata,
            CREDENTIAL_METADATA_SCHEMA_VERSION,
        );

        mockGetTransaction.mockResolvedValue({
            status: 'SUCCESS',
            ledgerCloseTime: 1780000000,
            events: {
                contractEventsXdr: [
                    {
                        contractId: CONTRACT_ID,
                        topics: ['credential_issued', '1'],
                        data: {
                            student: STUDENT_WALLET,
                            issuer: OTHER_WALLET,
                            credential_hash: hash,
                            expires_at: null,
                        },
                    },
                ],
            },
        });

        const response = await POST(
            confirmRequest({
                transactionHash: TX_HASH,
                credentials: [{ tokenId: '1', metadata }],
            }),
        );

        expect(response.status).toBe(403);
        expect(await response.json()).toMatchObject({ success: false, code: 'wrong-wallet' });
        expect(db.tables.credentials).toHaveLength(0);
    });

    it('rejects content whose canonical hash does not match the on-chain event', async () => {
        const issuedMetadata = makeMetadata('Alice Smith');
        const tamperedMetadata = makeMetadata('Tampered Name');
        const realHash = await generateCanonicalCredentialHash(
            issuedMetadata,
            CREDENTIAL_METADATA_SCHEMA_VERSION,
        );

        mockGetTransaction.mockResolvedValue({
            status: 'SUCCESS',
            ledgerCloseTime: 1780000000,
            events: {
                contractEventsXdr: [
                    {
                        contractId: CONTRACT_ID,
                        topics: ['credential_issued', '1'],
                        data: {
                            student: STUDENT_WALLET,
                            issuer: ISSUER_WALLET,
                            credential_hash: realHash,
                            expires_at: null,
                        },
                    },
                ],
            },
        });

        const response = await POST(
            confirmRequest({
                transactionHash: TX_HASH,
                credentials: [{ tokenId: '1', metadata: tamperedMetadata }],
            }),
        );

        expect(response.status).toBe(422);
        expect(await response.json()).toMatchObject({ success: false, code: 'hash-mismatch' });
        expect(db.tables.credentials).toHaveLength(0);
    });

    it('rejects a caller without an institution', async () => {
        mockRequireInstitutionRequest.mockResolvedValue({
            ok: true,
            userId: 'unlinked-user',
            institutionId: null,
            memberRole: null,
        });

        const response = await POST(
            confirmRequest({
                transactionHash: TX_HASH,
                credentials: [{ tokenId: '1', metadata: makeMetadata() }],
            }),
        );

        expect(response.status).toBe(403);
        expect(await response.json()).toMatchObject({ success: false });
        expect(mockGetTransaction).not.toHaveBeenCalled();
    });

    it('writes the verified row on first confirm and changes nothing when repeated', async () => {
        const metadata = makeMetadata();
        const hash = await generateCanonicalCredentialHash(
            metadata,
            CREDENTIAL_METADATA_SCHEMA_VERSION,
        );

        mockGetTransaction.mockResolvedValue({
            status: 'SUCCESS',
            ledgerCloseTime: 1780000000,
            events: {
                contractEventsXdr: [
                    {
                        contractId: CONTRACT_ID,
                        topics: ['credential_issued', '42'],
                        data: {
                            student: STUDENT_WALLET,
                            issuer: ISSUER_WALLET,
                            credential_hash: hash,
                            expires_at: 2100000000,
                        },
                    },
                ],
            },
        });

        const body = {
            transactionHash: TX_HASH,
            credentials: [
                {
                    tokenId: '42',
                    metadata,
                    documentPath: `${INSTITUTION_ID}/diploma.pdf`,
                    documentSha256: 'd'.repeat(64),
                },
            ],
        };

        const firstResponse = await POST(confirmRequest(body));
        expect(firstResponse.status).toBe(200);
        expect(await firstResponse.json()).toEqual({
            success: true,
            confirmedTokenIds: ['42'],
            alreadyConfirmed: false,
        });
        expect(db.upsertCalls).toHaveLength(1);
        expect(db.tables.credentials).toHaveLength(1);
        expect(db.tables.credentials[0]).toMatchObject({
            token_id: '42',
            student_id: 'stu-1',
            institution_id: INSTITUTION_ID,
            issuer_wallet_address: ISSUER_WALLET,
            student_wallet_address: STUDENT_WALLET,
            blockchain_hash: TX_HASH,
            document_path: `${INSTITUTION_ID}/diploma.pdf`,
            document_sha256: 'd'.repeat(64),
            metadata: JSON.parse(JSON.stringify(metadata)),
            metadata_schema_version: CREDENTIAL_METADATA_SCHEMA_VERSION,
            hash_algorithm: CREDENTIAL_HASH_ALGORITHM,
            revoked: false,
        });

        const snapshotAfterFirst = structuredClone(db.tables.credentials);

        const secondResponse = await POST(confirmRequest(body));
        expect(secondResponse.status).toBe(200);
        expect(await secondResponse.json()).toEqual({
            success: true,
            confirmedTokenIds: ['42'],
            alreadyConfirmed: true,
        });
        // Repeating confirm performs no second write and mutates nothing.
        expect(db.upsertCalls).toHaveLength(1);
        expect(db.tables.credentials).toEqual(snapshotAfterFirst);
    });

    it('completes a status-only row inserted earlier by the indexer', async () => {
        const metadata = makeMetadata();
        const hash = await generateCanonicalCredentialHash(
            metadata,
            CREDENTIAL_METADATA_SCHEMA_VERSION,
        );

        db.tables.credentials.push({
            token_id: '99',
            blockchain_hash: TX_HASH,
            metadata: {},
            revoked: false,
        });

        mockGetTransaction.mockResolvedValue({
            status: 'SUCCESS',
            ledgerCloseTime: 1780000000,
            events: {
                contractEventsXdr: [
                    {
                        contractId: CONTRACT_ID,
                        topics: ['credential_issued', '99'],
                        data: {
                            student: STUDENT_WALLET,
                            issuer: ISSUER_WALLET,
                            credential_hash: hash,
                            expires_at: null,
                        },
                    },
                ],
            },
        });

        const response = await POST(
            confirmRequest({
                transactionHash: TX_HASH,
                credentials: [{ tokenId: '99', metadata }],
            }),
        );

        expect(response.status).toBe(200);
        expect(await response.json()).toMatchObject({
            success: true,
            alreadyConfirmed: false,
        });
        expect(db.tables.credentials).toHaveLength(1);
        expect(db.tables.credentials[0].metadata).toEqual(JSON.parse(JSON.stringify(metadata)));
    });

    it('decodes Soroban ContractEvent XDR payloads including BytesN<32> hashes', async () => {
        const metadata = makeMetadata();
        const hash = await generateCanonicalCredentialHash(
            metadata,
            CREDENTIAL_METADATA_SCHEMA_VERSION,
        );

        const rawEvent = buildContractIssuedXdr({
            tokenId: 7n,
            student: STUDENT_WALLET,
            issuer: ISSUER_WALLET,
            credentialHashHex: hash,
            expiresAt: 1900000000n,
        });

        const decoded = extractCredentialIssuedEvents(
            { events: { contractEventsXdr: [[rawEvent]] } },
            CONTRACT_ID,
        );

        expect(decoded).toEqual([
            {
                tokenId: '7',
                student: STUDENT_WALLET,
                issuer: ISSUER_WALLET,
                credentialHash: hash,
                expiresAt: 1900000000,
            },
        ]);
    });

    it('ensures browser issuance services no longer upsert to credentials directly', () => {
        const credentialServiceSource = readFileSync(
            join(process.cwd(), 'src', 'lib', 'credentialService.ts'),
            'utf8',
        );
        const batchServiceSource = readFileSync(
            join(process.cwd(), 'src', 'lib', 'batchCredentialService.ts'),
            'utf8',
        );

        expect(credentialServiceSource).not.toMatch(/from\(['"]credentials['"]\)[\s\S]*?\.(upsert|insert)\(/);
        expect(batchServiceSource).not.toMatch(/from\(['"]credentials['"]\)/);
        expect(credentialServiceSource).toContain('confirmIssuedCredentials');
        expect(batchServiceSource).toContain('confirmIssuedCredentials');
    });
});
