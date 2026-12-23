export const DEFAULT_AUTH_REDIRECT = '/dashboard';

export const ALLOWED_AUTH_REDIRECT_PREFIXES = [
    '/dashboard',
    '/admin',
    '/claim',
    '/credentials/',
    '/verify',
] as const;

export type PasswordRequirement = {
    id: string;
    label: string;
    isMet: boolean;
};

export type RegisterValidationInput = {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
};

export function normalizeEmail(email: string) {
    return email.trim().toLowerCase();
}

export function isValidEmail(email: string) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
}

export function getPasswordRequirements(password: string): PasswordRequirement[] {
    return [
        {
            id: 'length',
            label: 'At least 8 characters',
            isMet: password.length >= 8,
        },
        {
            id: 'uppercase',
            label: 'One uppercase letter',
            isMet: /[A-Z]/.test(password),
        },
        {
            id: 'lowercase',
            label: 'One lowercase letter',
            isMet: /[a-z]/.test(password),
        },
        {
            id: 'number',
            label: 'One number',
            isMet: /\d/.test(password),
        },
    ];
}

export function getPasswordValidationError(password: string) {
    const missingRequirement = getPasswordRequirements(password).find(
        (requirement) => !requirement.isMet
    );

    return missingRequirement ? `Password must include ${missingRequirement.label.toLowerCase()}.` : '';
}

export function validateRegistrationInput(input: RegisterValidationInput) {
    if (!input.name.trim()) {
        return 'Please enter your name.';
    }

    if (!isValidEmail(input.email)) {
        return 'Please enter a valid email address.';
    }

    const passwordError = getPasswordValidationError(input.password);
    if (passwordError) {
        return passwordError;
    }

    if (input.password !== input.confirmPassword) {
        return 'Passwords do not match.';
    }

    return '';
}

export function isEmailConfirmationError(message: string) {
    const normalizedMessage = message.toLowerCase();
    return (
        normalizedMessage.includes('email not confirmed') ||
        normalizedMessage.includes('confirm your email') ||
        normalizedMessage.includes('email confirmation')
    );
}

export function isEmailRateLimitError(message: string) {
    const normalizedMessage = message.toLowerCase();
    return (
        normalizedMessage.includes('rate limit') ||
        normalizedMessage.includes('over_email_send_rate_limit') ||
        normalizedMessage.includes('too many requests') ||
        normalizedMessage.includes('hourly limit') ||
        normalizedMessage.includes('sending limit') ||
        normalizedMessage.includes('quota')
    );
}

export function getFriendlyPasswordResetError(error: unknown) {
    const raw = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
    if (isEmailRateLimitError(raw)) {
        return 'Email delivery is currently throttled or rate-limited. Please wait a few minutes before trying again, or contact your institution administrator to obtain a direct single-use recovery link.';
    }
    return raw || 'Unable to send password reset email. Please try again later.';
}

export function getErrorMessage(error: unknown, fallbackMessage: string) {
    return error instanceof Error ? error.message : fallbackMessage;
}

function hasControlChars(value: string) {
    for (let i = 0; i < value.length; i += 1) {
        const code = value.charCodeAt(i);
        if (code <= 0x1f || code === 0x7f) {
            return true;
        }
    }
    return false;
}

function isAllowedAuthRedirectPath(pathname: string) {
    return ALLOWED_AUTH_REDIRECT_PREFIXES.some((prefix) =>
        prefix.endsWith('/')
            ? pathname.startsWith(prefix)
            : pathname === prefix || pathname.startsWith(`${prefix}/`),
    );
}

export function sanitizeAuthRedirect(next: string | null | undefined, allowPasswordSetup = false) {
    if (!next) {
        return DEFAULT_AUTH_REDIRECT;
    }

    let decodedNext = next.trim();

    try {
        decodedNext = decodeURIComponent(decodedNext).trim();
    } catch {
        return DEFAULT_AUTH_REDIRECT;
    }

    if (
        !decodedNext.startsWith('/') ||
        decodedNext.startsWith('//') ||
        decodedNext.includes('\\') ||
        hasControlChars(decodedNext)
    ) {
        return DEFAULT_AUTH_REDIRECT;
    }

    let parsed: URL;
    try {
        parsed = new URL(decodedNext, 'https://acredia.invalid');
    } catch {
        return DEFAULT_AUTH_REDIRECT;
    }

    if (
        parsed.origin !== 'https://acredia.invalid' ||
        (!isAllowedAuthRedirectPath(parsed.pathname) &&
            !(allowPasswordSetup && ['/auth/accept-invite', '/auth/reset-password'].includes(parsed.pathname)))
    ) {
        return DEFAULT_AUTH_REDIRECT;
    }

    return decodedNext;
}

export function buildAuthRedirect(pathname: string, search = '') {
    const intendedPath = `${pathname}${search}`;
    return `/auth/login?next=${encodeURIComponent(intendedPath)}`;
}

export function buildAuthCallbackUrl(path: string, next?: string | null) {
    if (typeof window === 'undefined') {
        return undefined;
    }

    const url = new URL(path, window.location.origin);
    const safeNext = sanitizeAuthRedirect(next, path === '/auth/confirm');

    if (safeNext !== DEFAULT_AUTH_REDIRECT) {
        url.searchParams.set('next', safeNext);
    }

    return url.toString();
}

/** Admin generateLink returns an action_link that would consume the OTP before our callback. */
export function buildConfirmationLink(
    redirectTo: string,
    type: 'invite' | 'recovery',
    tokenHash?: string,
) {
    if (!tokenHash) return null;
    const url = new URL(redirectTo);
    url.searchParams.set('token_hash', tokenHash);
    url.searchParams.set('type', type);
    return url.toString();
}
