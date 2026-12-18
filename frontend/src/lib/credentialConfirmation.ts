import { StrKey, rpc, scValToNative, xdr } from '@stellar/stellar-sdk';
import { getContractAddress } from './stellar';
import { sorobanServer } from './sorobanServer';
import {
    CREDENTIAL_HASH_ALGORITHM,
    CREDENTIAL_METADATA_SCHEMA_VERSION,
    generateCanonicalCredentialHash,
} from './credentialHash';
import { normalizeTransactionHash } from './adminAuthorizationVerification';
import { validateVerifiableCredential } from './schemas';
import type { AcrediaVerifiableCredential } from './verifiableCredential';

const CREDENTIAL_ISSUED_EVENT = 'credential_issued';

export type CredentialConfirmationFailureCode =
    | 'invalid-transaction-hash'
    | 'missing-contract'
    | 'invalid-contract'
    | 'not-found'
    | 'failed'
    | 'pending'
    | 'rpc-unavailable'
    | 'missing-event'
    | 'wrong-wallet'
    | 'token-mismatch'
    | 'invalid-metadata'
    | 'hash-mismatch';

export interface DecodedCredentialIssuedEvent {
    tokenId: string;
    student: string;
    issuer: string;
    credentialHash: string;
    expiresAt: number | null;
}

export interface ConfirmCredentialItem {
    tokenId: string;
    metadata: AcrediaVerifiableCredential;
    documentPath?: string | null;
    documentSha256?: string | null;
}

export interface VerifiedCredentialRow {
    tokenId: string;
    studentWalletAddress: string;
    issuerWalletAddress: string;
    expiresAtIso: string | null;
    issuedAtIso: string;
    metadata: AcrediaVerifiableCredential;
    documentPath: string | null;
    documentSha256: string | null;
    metadataSchemaVersion: number;
    hashAlgorithm: string;
}

export type CredentialConfirmationResult =
    | {
          ok: true;
          transactionHash: string;
          contractId: string;
          rows: VerifiedCredentialRow[];
      }
    | {
          ok: false;
          code: CredentialConfirmationFailureCode;
          message: string;
          status: number;
      };

type StellarRpcLike = Pick<rpc.Server, 'getTransaction'>;

export interface CredentialConfirmationDeps {
    server?: StellarRpcLike;
    contractId?: string;
}

const defaultServer = sorobanServer;

function failure(
    code: CredentialConfirmationFailureCode,
    message: string,
    status: number,
): CredentialConfirmationResult {
    return { ok: false, code, message, status };
}

function readMember(source: unknown, key: string): unknown {
    if (!source || typeof source !== 'object') {
        return undefined;
    }

    const member = (source as Record<string, unknown>)[key];
    return typeof member === 'function' ? (member as () => unknown).call(source) : member;
}

function encodeContractAddress(contractAddress: unknown): string | null {
    if (!contractAddress) {
        return null;
    }

    if (typeof contractAddress === 'string') {
        return StrKey.isValidContract(contractAddress) ? contractAddress : null;
    }

    if (contractAddress instanceof Uint8Array || Array.isArray(contractAddress)) {
        return contractAddress.length === 32
            ? StrKey.encodeContract(Buffer.from(contractAddress))
            : null;
    }

    try {
        const contractId = readMember(contractAddress, 'contractId');
        if (contractId) {
            return encodeContractAddress(contractId);
        }

        const value = readMember(contractAddress, 'value');
        if (value) {
            return encodeContractAddress(value);
        }
    } catch {
        return null;
    }

    return null;
}

function scValToComparableString(value: unknown): string | null {
    if (value == null) {
        return null;
    }

    if (typeof value === 'string') {
        return value;
    }

    if (typeof value === 'number' || typeof value === 'bigint') {
        return String(value);
    }

    try {
        const native = scValToNative(value as xdr.ScVal);
        return native == null ? null : String(native);
    } catch {
        return null;
    }
}

function getEventBodyV0(event: unknown): unknown {
    const body = readMember(event, 'body');
    if (!body) {
        return null;
    }

    return readMember(body, 'v0') ?? body;
}

function readEventContractId(event: unknown): string | null {
    const direct = readMember(event, 'contractId');
    if (typeof direct === 'string') {
        return direct;
    }

    return encodeContractAddress(direct);
}

function readEventTopics(event: unknown): string[] {
    const plainTopics = (event as { topics?: unknown }).topics;
    if (Array.isArray(plainTopics)) {
        return plainTopics
            .map((topic) => scValToComparableString(topic) ?? String(topic))
            .filter(Boolean);
    }

    const topics = readMember(getEventBodyV0(event), 'topics');
    return Array.isArray(topics)
        ? topics
              .map((topic) => scValToComparableString(topic))
              .filter((topic): topic is string => Boolean(topic))
        : [];
}

function readEventData(event: unknown): Record<string, unknown> {
    const plainData = (event as { data?: unknown }).data;
    if (plainData && typeof plainData === 'object' && !Array.isArray(plainData)) {
        return plainData as Record<string, unknown>;
    }

    const rawData =
        readMember(getEventBodyV0(event), 'data') ?? (event as { value?: unknown }).value;
    if (!rawData) {
        return {};
    }

    if (typeof rawData === 'object' && !(rawData instanceof xdr.ScVal) && !('switch' in rawData)) {
        return rawData as Record<string, unknown>;
    }

    try {
        const native = scValToNative(rawData as xdr.ScVal);
        return native && typeof native === 'object' && !Array.isArray(native)
            ? (native as Record<string, unknown>)
            : {};
    } catch {
        return {};
    }
}

function getContractEvents(transaction: unknown): unknown[] {
    const events = (transaction as { events?: { contractEventsXdr?: unknown } })?.events
        ?.contractEventsXdr;
    if (!Array.isArray(events)) {
        return [];
    }

    return events
        .flatMap((operationEvents) =>
            Array.isArray(operationEvents) ? operationEvents : [operationEvents],
        )
        .map((event) => {
            if (typeof event !== 'string') {
                return event;
            }

            try {
                return xdr.ContractEvent.fromXDR(event, 'base64');
            } catch {
                return event;
            }
        });
}

function decodeCredentialHash(raw: unknown): string | null {
    if (typeof raw === 'string') {
        const trimmed = raw.trim().toLowerCase();
        return /^[a-f0-9]{64}$/.test(trimmed) ? trimmed : null;
    }

    if (ArrayBuffer.isView(raw)) {
        const buf = Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength);
        return buf.length === 32 ? buf.toString('hex').toLowerCase() : null;
    }

    if (Array.isArray(raw) && raw.length === 32) {
        return Buffer.from(raw).toString('hex').toLowerCase();
    }

    return null;
}

function decodeOptionalU64(raw: unknown): number | null {
    if (raw === undefined || raw === null) {
        return null;
    }

    const numeric = typeof raw === 'bigint' ? Number(raw) : Number(raw);
    return Number.isFinite(numeric) && numeric >= 0 ? numeric : null;
}

export function extractCredentialIssuedEvents(
    transaction: unknown,
    contractId: string,
): DecodedCredentialIssuedEvent[] {
    const decoded: DecodedCredentialIssuedEvent[] = [];

    for (const event of getContractEvents(transaction)) {
        const topics = readEventTopics(event);
        if (topics[0] !== CREDENTIAL_ISSUED_EVENT) {
            continue;
        }

        const eventContractId = readEventContractId(event);
        if (eventContractId !== contractId) {
            continue;
        }

        const tokenId = topics[1];
        if (!tokenId) {
            continue;
        }

        const data = readEventData(event);
        const student = scValToComparableString(data.student)?.trim() ?? '';
        const issuer = scValToComparableString(data.issuer)?.trim() ?? '';
        const credentialHash = decodeCredentialHash(data.credential_hash);
        const expiresAt = decodeOptionalU64(data.expires_at);

        if (!student || !issuer || !credentialHash) {
            continue;
        }

        decoded.push({
            tokenId,
            student,
            issuer,
            credentialHash,
            expiresAt,
        });
    }

    return decoded;
}

export function hasCredentialRevocationEvent(
    transaction: rpc.Api.GetSuccessfulTransactionResponse,
    contractId: string,
    tokenId: string,
    issuer: string,
): boolean {
    return getContractEvents(transaction).some((event) => {
        const [name, eventTokenId] = readEventTopics(event);
        return (
            name === 'credential_revoked' &&
            eventTokenId === tokenId &&
            readEventContractId(event) === contractId &&
            scValToComparableString(readEventData(event).issuer) === issuer
        );
    });
}

export async function verifyIssuedCredentialsTransaction(
    args: {
        transactionHash: unknown;
        institutionWallet: string;
        credentials: ConfirmCredentialItem[];
    },
    deps: CredentialConfirmationDeps = {},
): Promise<CredentialConfirmationResult> {
    const transactionHash = normalizeTransactionHash(args.transactionHash);
    if (!transactionHash) {
        return failure(
            'invalid-transaction-hash',
            'Transaction hash must be a 64-character hexadecimal Stellar transaction hash.',
            400,
        );
    }

    const contractId = deps.contractId ?? getContractAddress('CREDENTIAL_NFT');
    if (!contractId) {
        return failure('missing-contract', 'Credential contract is not configured on the server.', 500);
    }

    if (!StrKey.isValidContract(contractId)) {
        return failure('invalid-contract', 'Configured credential contract ID is invalid.', 500);
    }

    const server = deps.server ?? defaultServer;

    let transaction: rpc.Api.GetTransactionResponse;
    try {
        transaction = await server.getTransaction(transactionHash);
    } catch {
        return failure(
            'rpc-unavailable',
            'Unable to fetch issuance transaction from Stellar RPC.',
            503,
        );
    }

    if (transaction.status === 'NOT_FOUND') {
        return failure(
            'not-found',
            'Transaction was not found on the configured Stellar network.',
            404,
        );
    }

    if (transaction.status === 'FAILED') {
        return failure('failed', 'Issuance transaction failed on Stellar.', 422);
    }

    if (transaction.status !== 'SUCCESS') {
        return failure('pending', 'Issuance transaction has not succeeded yet.', 409);
    }

    const events = extractCredentialIssuedEvents(transaction, contractId);
    if (events.length === 0) {
        return failure(
            'missing-event',
            'Transaction does not contain any credential_issued events for the configured contract.',
            422,
        );
    }

    const expectedIssuer = args.institutionWallet.trim().toUpperCase();
    for (const event of events) {
        if (event.issuer.trim().toUpperCase() !== expectedIssuer) {
            return failure(
                'wrong-wallet',
                'Transaction was issued by a different institution wallet.',
                403,
            );
        }
    }

    const eventsByTokenId = new Map<string, DecodedCredentialIssuedEvent>();
    for (const event of events) {
        eventsByTokenId.set(event.tokenId, event);
    }

    const issuedAtIso = new Date(transaction.createdAt * 1000).toISOString();
    const verifiedRows: VerifiedCredentialRow[] = [];

    for (const item of args.credentials) {
        const event = eventsByTokenId.get(item.tokenId);
        if (!event) {
            return failure(
                'token-mismatch',
                `Token ${item.tokenId} was not issued in transaction ${transactionHash}.`,
                422,
            );
        }

        try {
            validateVerifiableCredential(item.metadata);
        } catch (err) {
            return failure(
                'invalid-metadata',
                err instanceof Error ? err.message : 'Invalid credential metadata.',
                400,
            );
        }

        const computedHash = await generateCanonicalCredentialHash(
            item.metadata,
            CREDENTIAL_METADATA_SCHEMA_VERSION,
        );
        if (computedHash.toLowerCase() !== event.credentialHash.toLowerCase()) {
            return failure(
                'hash-mismatch',
                `Credential content hash for token ${item.tokenId} does not match the on-chain event.`,
                422,
            );
        }

        verifiedRows.push({
            tokenId: event.tokenId,
            studentWalletAddress: event.student,
            issuerWalletAddress: event.issuer,
            expiresAtIso:
                event.expiresAt === null ? null : new Date(event.expiresAt * 1000).toISOString(),
            issuedAtIso,
            metadata: item.metadata,
            documentPath: item.documentPath ?? null,
            documentSha256: item.documentSha256 ?? null,
            metadataSchemaVersion: CREDENTIAL_METADATA_SCHEMA_VERSION,
            hashAlgorithm: CREDENTIAL_HASH_ALGORITHM,
        });
    }

    return {
        ok: true,
        transactionHash,
        contractId,
        rows: verifiedRows,
    };
}
