import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  getBankById,
  getPaymentCompanyById,
} from '../src/data/entities.ts';
import {
  PORTAL_TO_ROLE,
  type AuthUserRecord,
  type OtpRecord,
  type PlatformRole,
  type PortalSlug,
  type ResetTokenRecord,
  type SafeStoreRegistration,
  type SafeUserProfile,
  type ServerSession,
  type StoreReviewNote,
} from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const AUTH_FILE = path.resolve(DATA_DIR, 'auth.json');

const SHORT_SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const PERSISTENT_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_MAX_ATTEMPTS = 5;
const OTP_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const OTP_RATE_LIMIT_MAX = 3;
const RESET_TOKEN_TTL_MS = 5 * 60 * 1000; // 5 minutes

export const SESSION_COOKIE_NAME = 'pb_session';
export const RESET_COOKIE_NAME = 'pb_reset';

interface SeedAccountDef {
  id: string;
  email: string;
  name: string;
  portal: PortalSlug;
  role: PlatformRole;
  envPasswordKey: string;
  storeId?: string;
  storeName?: string;
  storeCity?: string;
  paymentCompanyId?: string;
  desk?: string;
  bankId?: string;
  bankInstitution?: string;
}

const SEED_ACCOUNTS: SeedAccountDef[] = [
  {
    id: 'usr-store-mum-01',
    email: 'store.mumbai@paysorter.test',
    name: 'Ananya Sharma',
    portal: 'store',
    role: 'store_staff',
    envPasswordKey: 'STORE_TEST_PASSWORD',
    storeId: 'STR-MUM-01',
    storeName: 'Bandra West Flagship (#01)',
    storeCity: 'Mumbai',
    paymentCompanyId: 'PC-PAYSORTER-01',
  },
  {
    id: 'usr-store-blr-02',
    email: 'store.bengaluru@paysorter.test',
    name: 'Rohan Nair',
    portal: 'store',
    role: 'store_staff',
    envPasswordKey: 'STORE_TEST_PASSWORD',
    storeId: 'STR-BLR-02',
    storeName: 'Indiranagar Store (#02)',
    storeCity: 'Bengaluru',
    paymentCompanyId: 'PC-PAYSORTER-01',
  },
  {
    id: 'usr-store-del-03',
    email: 'store.delhi@paysorter.test',
    name: 'Priya Kapoor',
    portal: 'store',
    role: 'store_staff',
    envPasswordKey: 'STORE_TEST_PASSWORD',
    storeId: 'STR-DEL-03',
    storeName: 'Connaught Place (#03)',
    storeCity: 'New Delhi',
    paymentCompanyId: 'PC-PAYSORTER-01',
  },
  {
    id: 'usr-store-nexa-01',
    email: 'store@nexapay.test',
    name: 'Siddharth Kulkarni',
    portal: 'store',
    role: 'store_staff',
    envPasswordKey: 'STORE_TEST_PASSWORD',
    storeId: 'STR-NXP-01',
    storeName: 'NexaPay Demo Store (#01)',
    storeCity: 'Pune',
    paymentCompanyId: 'PC-NEXAPAY-02',
  },
  {
    id: 'usr-support-01',
    email: 'support@paysorter.test',
    name: 'Kavya Menon',
    portal: 'payment-company',
    role: 'support_agent',
    envPasswordKey: 'SUPPORT_TEST_PASSWORD',
    paymentCompanyId: 'PC-PAYSORTER-01',
    desk: 'PaySorter Verification Desk A',
  },
  {
    id: 'usr-support-nexa-02',
    email: 'support@nexapay.test',
    name: 'Arjun Malhotra',
    portal: 'payment-company',
    role: 'support_agent',
    envPasswordKey: 'SUPPORT_TEST_PASSWORD',
    paymentCompanyId: 'PC-NEXAPAY-02',
    desk: 'NexaPay Operations Desk',
  },
  {
    id: 'usr-bank-01',
    email: 'bankops@paysorter.test',
    name: 'Vikram Deshmukh',
    portal: 'bank',
    role: 'bank_ops',
    envPasswordKey: 'BANK_TEST_PASSWORD',
    bankId: 'BNK-AXIS-01',
    bankInstitution: 'Axis Settlement Bank (Test)',
  },
  {
    id: 'usr-bank-hdfc-02',
    email: 'bank.hdfc@paysorter.test',
    name: 'Neha Joshi',
    portal: 'bank',
    role: 'bank_ops',
    envPasswordKey: 'BANK_TEST_PASSWORD',
    bankId: 'BNK-HDFC-02',
    bankInstitution: 'HDFC Merchant Bank (Test)',
  },
  {
    id: 'usr-bank-icici-03',
    email: 'bank.icici@paysorter.test',
    name: 'Rahul Verma',
    portal: 'bank',
    role: 'bank_ops',
    envPasswordKey: 'BANK_TEST_PASSWORD',
    bankId: 'BNK-ICICI-03',
    bankInstitution: 'ICICI Clearing Bank (Test)',
  },
];

interface PersistedAuthData {
  users: AuthUserRecord[];
  sessions: ServerSession[];
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function assertSafePath(target: string): void {
  const resolved = path.resolve(target);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Unsafe storage path');
  }
}

export function hashSecret(secret: string, salt?: string): { salt: string; hash: string } {
  const usedSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, usedSalt, 64).toString('hex');
  return { salt: usedSalt, hash: derived };
}

export function verifySecret(secret: string, salt: string, expectedHash: string): boolean {
  if (!salt || !expectedHash) return false;
  const candidate = crypto.scryptSync(secret, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function hashOpaqueToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function toSafeProfile(user: AuthUserRecord): SafeUserProfile {
  const company = getPaymentCompanyById(user.paymentCompanyId);
  const bank = getBankById(user.bankId);
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    portal: user.portal,
    storeId: user.storeId,
    storeName: user.storeName,
    storeCity: user.storeCity,
    paymentCompanyId: user.paymentCompanyId,
    paymentCompanyName: company?.name,
    desk: user.desk,
    bankId: user.bankId,
    bankInstitution: bank?.name ?? user.bankInstitution,
  };
}

export function isStrongPassword(password: string): { valid: boolean; reason?: string } {
  if (password.length < 8) {
    return { valid: false, reason: 'Password must be at least 8 characters long.' };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, reason: 'Include at least one uppercase letter.' };
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, reason: 'Include at least one lowercase letter.' };
  }
  if (!/\d/.test(password)) {
    return { valid: false, reason: 'Include at least one number.' };
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return { valid: false, reason: 'Include at least one special character.' };
  }
  return { valid: true };
}

export function isEmailProviderConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim());
}

async function sendOtpEmailViaResend(
  toEmail: string,
  portalLabel: string,
  otpCode: string
): Promise<{ sent: boolean; status: 'sent' | 'pending_integration' | 'provider_error' }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!apiKey || !from) {
    return { sent: false, status: 'pending_integration' };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [toEmail],
        subject: `PaySorter ${portalLabel} — Password Reset Code`,
        text: `Your one-time password reset code is ${otpCode}. It expires in 10 minutes and can only be used once. If you did not request this reset, ignore this email.`,
      }),
    });

    if (!response.ok) {
      return { sent: false, status: 'provider_error' };
    }
    return { sent: true, status: 'sent' };
  } catch {
    return { sent: false, status: 'provider_error' };
  }
}

class AuthStore {
  private users: AuthUserRecord[] = [];
  private sessions: ServerSession[] = [];
  private otps: OtpRecord[] = [];
  private resetTokens: ResetTokenRecord[] = [];
  private otpRateLimits = new Map<string, number[]>();

  constructor() {
    this.load();
  }

  private load(): void {
    try {
      ensureDataDir();
      assertSafePath(AUTH_FILE);
      if (fs.existsSync(AUTH_FILE)) {
        const raw = fs.readFileSync(AUTH_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<PersistedAuthData>;
        if (Array.isArray(parsed.users)) {
          this.users = parsed.users;
        }
        if (Array.isArray(parsed.sessions)) {
          const now = Date.now();
          this.sessions = parsed.sessions.filter((s) => s.expiresAt > now);
        }
      }
    } catch {
      this.users = [];
      this.sessions = [];
    }

    // Ensure every seed user entry exists and hydrate missing relational IDs without overwriting passwords
    let changed = false;
    for (const def of SEED_ACCOUNTS) {
      const existing = this.users.find((u) => u.id === def.id);
      if (!existing) {
        this.users.push({
          id: def.id,
          email: def.email.toLowerCase(),
          name: def.name,
          portal: def.portal,
          role: def.role,
          storeId: def.storeId,
          storeName: def.storeName,
          storeCity: def.storeCity,
          paymentCompanyId: def.paymentCompanyId,
          registrationStatus: def.role === 'store_staff' ? 'approved' : undefined,
          registeredAt: def.role === 'store_staff' ? '2026-11-01T09:00:00Z' : undefined,
          desk: def.desk,
          bankId: def.bankId,
          bankInstitution: def.bankInstitution,
          passwordSalt: '',
          passwordHash: '',
          passwordUpdatedAt: '',
        });
        changed = true;
      } else {
        if (def.paymentCompanyId && !existing.paymentCompanyId) {
          existing.paymentCompanyId = def.paymentCompanyId;
          changed = true;
        }
        if (def.bankId && !existing.bankId) {
          existing.bankId = def.bankId;
          changed = true;
        }
        if (def.bankInstitution && existing.bankInstitution !== def.bankInstitution) {
          existing.bankInstitution = def.bankInstitution;
          changed = true;
        }
        if (def.desk && !existing.desk) {
          existing.desk = def.desk;
          changed = true;
        }
      }
    }

    // Backfill default paymentCompanyId on any previously self-registered stores
    for (const user of this.users) {
      if ((user.role === 'store_staff' || user.role === 'support_agent') && !user.paymentCompanyId) {
        user.paymentCompanyId = 'PC-PAYSORTER-01';
        changed = true;
      }
    }

    if (changed) {
      this.persist();
    }
  }

  private persist(): void {
    try {
      ensureDataDir();
      assertSafePath(AUTH_FILE);
      const payload: PersistedAuthData = {
        users: this.users,
        sessions: this.sessions.filter((s) => s.expiresAt > Date.now()),
      };
      fs.writeFileSync(AUTH_FILE, JSON.stringify(payload, null, 2), 'utf-8');
    } catch {
      // Fail gracefully if filesystem is temporarily unavailable
    }
  }

  getPortalEnvStatus(portal: PortalSlug): {
    requiresFirstRunSetup: boolean;
    envPasswordConfigured: boolean;
    emailProviderConfigured: boolean;
    sampleEmails: { email: string; label: string }[];
    unclaimedEmails: string[];
  } {
    const portalUsers = this.users.filter((u) => u.portal === portal);
    const seedIds = new Set(SEED_ACCOUNTS.map((s) => s.id));
    const seedUsers = portalUsers.filter((u) => seedIds.has(u.id));
    const seedDefs = SEED_ACCOUNTS.filter((d) => d.portal === portal);
    const envPasswordConfigured = seedDefs.some((d) => Boolean(process.env[d.envPasswordKey]?.trim()));
    const unclaimedEmails = envPasswordConfigured
      ? []
      : seedUsers.filter((u) => !u.passwordHash).map((u) => u.email);

    return {
      requiresFirstRunSetup: !envPasswordConfigured && unclaimedEmails.length > 0,
      envPasswordConfigured,
      emailProviderConfigured: isEmailProviderConfigured(),
      sampleEmails: seedUsers.map((u) => {
        if (u.role === 'store_staff') {
          const company = getPaymentCompanyById(u.paymentCompanyId);
          return {
            email: u.email,
            label: `${u.storeName ?? u.name} · ${company?.shortName ?? u.paymentCompanyId ?? ''}`,
          };
        }
        if (u.role === 'support_agent') {
          const company = getPaymentCompanyById(u.paymentCompanyId);
          return {
            email: u.email,
            label: `${company?.name ?? u.desk ?? u.name} (${u.paymentCompanyId ?? ''})`,
          };
        }
        const bank = getBankById(u.bankId);
        return {
          email: u.email,
          label: `${bank?.name ?? u.bankInstitution ?? u.name} (${u.bankId ?? ''})`,
        };
      }),
      unclaimedEmails,
    };
  }

  /**
   * One-time initial password setup for a specific prototype seed account ONLY when
   * no environment password is set and that specific account has no claimed password yet.
   * Locks permanently per account once set.
   */
  claimInitialPassword(
    portal: PortalSlug,
    emailInput: string,
    password: string
  ):
    | { ok: true; user: SafeUserProfile; rawToken: string; expiresAt: number }
    | { ok: false; status: number; message: string } {
    const email = emailInput.trim().toLowerCase();
    const envKey = SEED_ACCOUNTS.find((d) => d.portal === portal)?.envPasswordKey;
    if (envKey && process.env[envKey]?.trim()) {
      return {
        ok: false,
        status: 403,
        message: 'Initial setup is disabled because portal credentials are configured via environment secrets.',
      };
    }

    const seedDef = SEED_ACCOUNTS.find(
      (d) => d.portal === portal && d.email.toLowerCase() === email
    );
    if (!seedDef) {
      return {
        ok: false,
        status: 400,
        message: 'Use one of the registered test email addresses listed for this portal.',
      };
    }

    const target = this.users.find((u) => u.id === seedDef.id && u.portal === portal);
    if (!target) {
      return {
        ok: false,
        status: 400,
        message: 'Use one of the registered test email addresses listed for this portal.',
      };
    }

    if (target.passwordHash) {
      return {
        ok: false,
        status: 409,
        message: 'This account has already been configured. Please sign in or use Forgot Password.',
      };
    }

    const strength = isStrongPassword(password);
    if (!strength.valid) {
      return { ok: false, status: 400, message: strength.reason ?? 'Password is too weak.' };
    }

    const { salt, hash } = hashSecret(password);
    const nowIso = new Date().toISOString();
    target.passwordSalt = salt;
    target.passwordHash = hash;
    target.passwordUpdatedAt = nowIso;

    const { rawToken, expiresAt } = this.createSession(target, true);
    this.persist();

    return { ok: true, user: toSafeProfile(target), rawToken, expiresAt };
  }

  authenticate(
    portal: PortalSlug,
    emailInput: string,
    password: string,
    keepLoggedIn: boolean
  ):
    | { ok: true; user: SafeUserProfile; rawToken: string; expiresAt: number }
    | { ok: false; status?: number; message: string } {
    const email = emailInput.trim().toLowerCase();
    const expectedRole = PORTAL_TO_ROLE[portal];
    const user = this.users.find(
      (u) => u.email === email && u.portal === portal && u.role === expectedRole
    );

    if (!user || !password) {
      // Constant-work dummy hash check to avoid obvious timing leaks
      hashSecret(password || 'placeholder', '00112233445566778899aabbccddeeff');
      return {
        ok: false,
        status: 401,
        message: 'Invalid email address or password for this portal.',
      };
    }

    const seedDef = SEED_ACCOUNTS.find((d) => d.id === user.id);
    const envPassword = seedDef ? process.env[seedDef.envPasswordKey]?.trim() : undefined;

    let valid = false;
    if (envPassword) {
      const candidateBuf = Buffer.from(password);
      const envBuf = Buffer.from(envPassword);
      valid =
        candidateBuf.length === envBuf.length &&
        crypto.timingSafeEqual(candidateBuf, envBuf);
    } else if (user.passwordHash && user.passwordSalt) {
      valid = verifySecret(password, user.passwordSalt, user.passwordHash);
    }

    if (!valid) {
      return {
        ok: false,
        status: 401,
        message: 'Invalid email address or password for this portal.',
      };
    }

    // Enforce store registration approval strictly on the backend after credential check
    if (user.role === 'store_staff') {
      const regStatus = user.registrationStatus ?? 'approved';
      if (regStatus === 'pending_verification') {
        return {
          ok: false,
          status: 403,
          message:
            'Your store registration is pending verification by PaySorter Support. You cannot access the Store Dashboard until approved.',
        };
      }
      if (regStatus === 'rejected') {
        return {
          ok: false,
          status: 403,
          message: user.rejectionReason
            ? `Your store registration was rejected. Reason: ${user.rejectionReason}`
            : 'Your store registration was rejected and cannot access the Store Dashboard.',
        };
      }
    }

    const { rawToken, expiresAt } = this.createSession(user, keepLoggedIn);
    this.persist();

    return { ok: true, user: toSafeProfile(user), rawToken, expiresAt };
  }

  private toSafeRegistration(user: AuthUserRecord): SafeStoreRegistration {
    const seedIds = new Set(SEED_ACCOUNTS.map((s) => s.id));
    return {
      userId: user.id,
      storeId: user.storeId ?? '',
      storeName: user.storeName ?? user.name,
      paymentCompanyId: user.paymentCompanyId ?? 'PC-PAYSORTER-01',
      businessEmail: user.email,
      contactPerson: user.name,
      phoneNumber: user.phoneNumber ?? '—',
      registeredAt: user.registeredAt ?? user.passwordUpdatedAt ?? '2026-11-01T09:00:00Z',
      registrationStatus: user.registrationStatus ?? 'approved',
      reviewedAt: user.reviewedAt,
      reviewedBy: user.reviewedBy,
      rejectionReason: user.rejectionReason,
      internalReviewNotes: user.internalReviewNotes ?? [],
      isPreApprovedSeed: seedIds.has(user.id),
    };
  }

  registerStore(input: {
    storeName: string;
    paymentCompanyId: string;
    businessEmail: string;
    contactPerson: string;
    phoneNumber: string;
    password: string;
    confirmPassword: string;
  }):
    | { ok: true; registration: SafeStoreRegistration }
    | { ok: false; status: number; message: string } {
    const storeName = input.storeName.trim();
    const paymentCompanyId = input.paymentCompanyId.trim();
    const businessEmail = input.businessEmail.trim().toLowerCase();
    const contactPerson = input.contactPerson.trim();
    const phoneNumber = input.phoneNumber.trim();
    const password = input.password;
    const confirmPassword = input.confirmPassword;

    if (
      !storeName ||
      !paymentCompanyId ||
      !businessEmail ||
      !contactPerson ||
      !phoneNumber ||
      !password ||
      !confirmPassword
    ) {
      return {
        ok: false,
        status: 400,
        message: 'All registration fields are required.',
      };
    }

    if (!getPaymentCompanyById(paymentCompanyId)) {
      return {
        ok: false,
        status: 400,
        message: 'Select a valid associated Payment Company.',
      };
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(businessEmail)) {
      return {
        ok: false,
        status: 400,
        message: 'Enter a valid business email address.',
      };
    }

    const digitsOnly = phoneNumber.replace(/\D/g, '');
    if (digitsOnly.length < 10 || digitsOnly.length > 15) {
      return {
        ok: false,
        status: 400,
        message: 'Enter a valid phone number containing 10 to 15 digits.',
      };
    }

    if (password !== confirmPassword) {
      return {
        ok: false,
        status: 400,
        message: 'Password and confirm password do not match.',
      };
    }

    const strength = isStrongPassword(password);
    if (!strength.valid) {
      return {
        ok: false,
        status: 400,
        message: strength.reason ?? 'Password does not meet security requirements.',
      };
    }

    if (this.users.some((u) => u.email === businessEmail)) {
      return {
        ok: false,
        status: 409,
        message: 'A store or account with this business email is already registered.',
      };
    }

    // Generate unique sequential Store ID avoiding collisions
    const existingRegNumbers = this.users
      .map((u) => u.storeId ?? '')
      .map((id) => {
        const match = /^STR-REG-(\d+)$/.exec(id);
        return match ? Number.parseInt(match[1], 10) : 0;
      });
    const nextNum = Math.max(100, ...existingRegNumbers) + 1;
    const storeId = `STR-REG-${nextNum}`;
    const now = new Date().toISOString();
    const { salt, hash } = hashSecret(password);

    const newUser: AuthUserRecord = {
      id: `usr-store-${crypto.randomUUID().slice(0, 8)}`,
      email: businessEmail,
      name: contactPerson.slice(0, 100),
      role: 'store_staff',
      portal: 'store',
      storeId,
      storeName: storeName.slice(0, 120),
      storeCity: 'Registered Store',
      paymentCompanyId,
      phoneNumber: phoneNumber.slice(0, 24),
      registrationStatus: 'pending_verification',
      registeredAt: now,
      internalReviewNotes: [],
      passwordSalt: salt,
      passwordHash: hash,
      passwordUpdatedAt: now,
    };

    this.users.push(newUser);
    this.persist();

    return { ok: true, registration: this.toSafeRegistration(newUser) };
  }

  listStoreRegistrations(paymentCompanyId: string): SafeStoreRegistration[] {
    if (!paymentCompanyId) return [];
    return this.users
      .filter(
        (u) =>
          u.role === 'store_staff' &&
          (u.paymentCompanyId ?? 'PC-PAYSORTER-01') === paymentCompanyId
      )
      .map((u) => this.toSafeRegistration(u))
      .sort((a, b) => {
        if (a.registrationStatus === 'pending_verification' && b.registrationStatus !== 'pending_verification') {
          return -1;
        }
        if (a.registrationStatus !== 'pending_verification' && b.registrationStatus === 'pending_verification') {
          return 1;
        }
        return new Date(b.registeredAt).getTime() - new Date(a.registeredAt).getTime();
      });
  }

  approveStoreRegistration(
    userId: string,
    reviewerName: string,
    paymentCompanyId: string
  ): { ok: true; registration: SafeStoreRegistration } | { ok: false; status: number; message: string } {
    const user = this.users.find((u) => u.id === userId && u.role === 'store_staff');
    if (!user) {
      return { ok: false, status: 404, message: 'Store registration record not found.' };
    }
    if ((user.paymentCompanyId ?? 'PC-PAYSORTER-01') !== paymentCompanyId) {
      return {
        ok: false,
        status: 403,
        message: 'You can only review store registrations associated with your Payment Company.',
      };
    }

    const companyName = getPaymentCompanyById(paymentCompanyId)?.shortName ?? paymentCompanyId;
    const now = new Date().toISOString();
    user.registrationStatus = 'approved';
    user.reviewedAt = now;
    user.reviewedBy = reviewerName;
    user.rejectionReason = undefined;
    user.internalReviewNotes = [
      ...(user.internalReviewNotes ?? []),
      {
        id: `snote-${Date.now().toString(36)}`,
        createdAt: now,
        authorName: reviewerName,
        content: `Registration approved by ${companyName} and store account activated.`,
      },
    ];

    this.persist();
    return { ok: true, registration: this.toSafeRegistration(user) };
  }

  rejectStoreRegistration(
    userId: string,
    reviewerName: string,
    reasonInput: string,
    paymentCompanyId: string
  ): { ok: true; registration: SafeStoreRegistration } | { ok: false; status: number; message: string } {
    const reason = reasonInput.trim();
    if (!reason) {
      return { ok: false, status: 400, message: 'A rejection reason is required.' };
    }

    const user = this.users.find((u) => u.id === userId && u.role === 'store_staff');
    if (!user) {
      return { ok: false, status: 404, message: 'Store registration record not found.' };
    }
    if ((user.paymentCompanyId ?? 'PC-PAYSORTER-01') !== paymentCompanyId) {
      return {
        ok: false,
        status: 403,
        message: 'You can only review store registrations associated with your Payment Company.',
      };
    }

    const now = new Date().toISOString();
    user.registrationStatus = 'rejected';
    user.reviewedAt = now;
    user.reviewedBy = reviewerName;
    user.rejectionReason = reason.slice(0, 500);
    user.internalReviewNotes = [
      ...(user.internalReviewNotes ?? []),
      {
        id: `snote-${Date.now().toString(36)}`,
        createdAt: now,
        authorName: reviewerName,
        content: `Registration rejected: ${reason.slice(0, 500)}`,
      },
    ];

    // Revoke any active sessions immediately on rejection
    this.sessions = this.sessions.filter((s) => s.userId !== user.id);
    this.persist();
    return { ok: true, registration: this.toSafeRegistration(user) };
  }

  addStoreRegistrationNote(
    userId: string,
    authorName: string,
    contentInput: string,
    paymentCompanyId: string
  ): { ok: true; registration: SafeStoreRegistration } | { ok: false; status: number; message: string } {
    const content = contentInput.trim();
    if (!content) {
      return { ok: false, status: 400, message: 'Enter a review note before saving.' };
    }
    if (/\b(?:\d[ -]*?){13,19}\b/.test(content) || /\bcvv\b/i.test(content)) {
      return { ok: false, status: 400, message: 'Do not include card numbers or CVVs in review notes.' };
    }

    const user = this.users.find((u) => u.id === userId && u.role === 'store_staff');
    if (!user) {
      return { ok: false, status: 404, message: 'Store registration record not found.' };
    }
    if ((user.paymentCompanyId ?? 'PC-PAYSORTER-01') !== paymentCompanyId) {
      return {
        ok: false,
        status: 403,
        message: 'You can only add review notes for stores associated with your Payment Company.',
      };
    }

    const note: StoreReviewNote = {
      id: `snote-${Date.now().toString(36)}`,
      createdAt: new Date().toISOString(),
      authorName,
      content: content.slice(0, 600),
    };
    user.internalReviewNotes = [...(user.internalReviewNotes ?? []), note];
    this.persist();
    return { ok: true, registration: this.toSafeRegistration(user) };
  }

  private createSession(
    user: AuthUserRecord,
    keepLoggedIn: boolean
  ): { rawToken: string; expiresAt: number } {
    const rawToken = generateOpaqueToken();
    const now = Date.now();
    const ttl = keepLoggedIn ? PERSISTENT_SESSION_TTL_MS : SHORT_SESSION_TTL_MS;
    const expiresAt = now + ttl;

    // Prune expired sessions
    this.sessions = this.sessions.filter((s) => s.expiresAt > now);
    this.sessions.push({
      tokenHash: hashOpaqueToken(rawToken),
      userId: user.id,
      role: user.role,
      portal: user.portal,
      keepLoggedIn,
      createdAt: now,
      expiresAt,
    });

    return { rawToken, expiresAt };
  }

  getSession(rawToken: string | undefined): {
    session: ServerSession;
    user: SafeUserProfile;
  } | null {
    if (!rawToken) return null;
    const tokenHash = hashOpaqueToken(rawToken);
    const now = Date.now();
    const session = this.sessions.find((s) => s.tokenHash === tokenHash);
    if (!session || session.expiresAt <= now) {
      if (session) {
        this.sessions = this.sessions.filter((s) => s.tokenHash !== tokenHash);
        this.persist();
      }
      return null;
    }

    if (session.isDemo) {
      const profile = this.buildDemoProfile(session.portal, {
        storeId: session.activeStoreId,
        paymentCompanyId: session.activePaymentCompanyId,
        bankId: session.activeBankId,
        paymentCompanyRole: session.paymentCompanyRole,
        officerId: session.officerId,
        officerName: session.officerName,
      });
      if (!profile) return null;
      return { session, user: profile };
    }

    const user = this.users.find((u) => u.id === session.userId);
    if (!user) return null;
    if (user.role === 'store_staff' && (user.registrationStatus ?? 'approved') !== 'approved') {
      return null;
    }

    const profile = toSafeProfile(user);
    if (session.paymentCompanyRole) {
      profile.paymentCompanyRole = session.paymentCompanyRole;
    }
    if (session.officerId) {
      profile.officerId = session.officerId;
    }
    if (session.officerName) {
      profile.officerName = session.officerName;
    }

    return { session, user: profile };
  }

  destroySession(rawToken: string | undefined): void {
    if (!rawToken) return;
    const tokenHash = hashOpaqueToken(rawToken);
    const before = this.sessions.length;
    this.sessions = this.sessions.filter((s) => s.tokenHash !== tokenHash);
    if (this.sessions.length !== before) {
      this.persist();
    }
  }

  private checkRateLimit(key: string): { allowed: boolean; retryAfterSec?: number } {
    const now = Date.now();
    const timestamps = (this.otpRateLimits.get(key) ?? []).filter(
      (t) => now - t < OTP_RATE_LIMIT_WINDOW_MS
    );
    if (timestamps.length >= OTP_RATE_LIMIT_MAX) {
      const oldest = Math.min(...timestamps);
      return {
        allowed: false,
        retryAfterSec: Math.ceil((OTP_RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000),
      };
    }
    timestamps.push(now);
    this.otpRateLimits.set(key, timestamps);
    return { allowed: true };
  }

  async requestPasswordResetOtp(
    portal: PortalSlug,
    emailInput: string,
    clientIp: string
  ): Promise<{
    ok: boolean;
    status: number;
    message: string;
    emailDeliveryStatus: 'sent' | 'pending_integration' | 'provider_error' | 'rate_limited';
  }> {
    const email = emailInput.trim().toLowerCase();
    const emailLimit = this.checkRateLimit(`otp:${portal}:${email}`);
    const ipLimit = this.checkRateLimit(`otp-ip:${clientIp}`);

    if (!emailLimit.allowed || !ipLimit.allowed) {
      return {
        ok: false,
        status: 429,
        emailDeliveryStatus: 'rate_limited',
        message: 'Too many reset code requests. Please wait before trying again.',
      };
    }

    const portalLabel =
      portal === 'store'
        ? 'Store Staff Portal'
        : portal === 'payment-company'
          ? 'Payment Company Portal'
          : 'Bank Operations Portal';

    // Always generate a secure OTP path for registered users without revealing existence
    const user = this.users.find((u) => u.email === email && u.portal === portal);
    const providerConfigured = isEmailProviderConfigured();

    let deliveryStatus: 'sent' | 'pending_integration' | 'provider_error' = providerConfigured
      ? 'sent'
      : 'pending_integration';

    if (user) {
      const otpCode = String(crypto.randomInt(100000, 1000000));
      const { salt, hash } = hashSecret(otpCode);
      const now = Date.now();

      // Invalidate any previous unused OTPs for this email+portal
      this.otps = this.otps.map((record) =>
        record.email === email && record.portal === portal
          ? { ...record, used: true }
          : record
      );

      this.otps.push({
        id: crypto.randomUUID(),
        email,
        portal,
        codeSalt: salt,
        codeHash: hash,
        createdAt: now,
        expiresAt: now + OTP_TTL_MS,
        attempts: 0,
        maxAttempts: OTP_MAX_ATTEMPTS,
        used: false,
      });

      if (providerConfigured) {
        const result = await sendOtpEmailViaResend(email, portalLabel, otpCode);
        deliveryStatus = result.status;
      }
    }

    // Uniform message so attackers cannot enumerate registered emails
    const uniformMessage = providerConfigured
      ? 'If that email address is registered for this portal, a 6-digit verification code has been dispatched. It expires in 10 minutes.'
      : 'Email delivery is pending integration (no SMTP/Resend provider is connected in this environment). Your request was logged securely without sending an email.';

    return {
      ok: true,
      status: 200,
      emailDeliveryStatus: deliveryStatus,
      message: uniformMessage,
    };
  }

  verifyPasswordResetOtp(
    portal: PortalSlug,
    emailInput: string,
    codeInput: string
  ):
    | { ok: true; rawResetToken: string; expiresAt: number }
    | { ok: false; status: number; message: string } {
    const email = emailInput.trim().toLowerCase();
    const code = codeInput.trim();
    if (!/^\d{6}$/.test(code)) {
      return {
        ok: false,
        status: 400,
        message: 'Enter a valid 6-digit verification code.',
      };
    }

    const now = Date.now();
    const otp = [...this.otps]
      .reverse()
      .find((r) => r.email === email && r.portal === portal && !r.used);

    if (!otp || otp.expiresAt <= now) {
      return {
        ok: false,
        status: 400,
        message: 'The verification code is invalid or has expired.',
      };
    }

    if (otp.attempts >= otp.maxAttempts) {
      otp.used = true;
      return {
        ok: false,
        status: 429,
        message: 'Maximum verification attempts reached. Please request a new code.',
      };
    }

    otp.attempts += 1;
    const valid = verifySecret(code, otp.codeSalt, otp.codeHash);
    if (!valid) {
      const remaining = Math.max(0, otp.maxAttempts - otp.attempts);
      if (remaining === 0) otp.used = true;
      return {
        ok: false,
        status: 400,
        message:
          remaining > 0
            ? `The verification code is invalid or has expired. (${remaining} attempts remaining)`
            : 'Maximum verification attempts reached. Please request a new code.',
      };
    }

    const user = this.users.find((u) => u.email === email && u.portal === portal);
    if (!user) {
      otp.used = true;
      return {
        ok: false,
        status: 400,
        message: 'The verification code is invalid or has expired.',
      };
    }

    // Single-use OTP consumed immediately upon success
    otp.used = true;

    const rawResetToken = generateOpaqueToken();
    const expiresAt = now + RESET_TOKEN_TTL_MS;
    this.resetTokens.push({
      tokenHash: hashOpaqueToken(rawResetToken),
      userId: user.id,
      email: user.email,
      portal,
      createdAt: now,
      expiresAt,
      used: false,
    });

    return { ok: true, rawResetToken, expiresAt };
  }

  completePasswordReset(
    portal: PortalSlug,
    rawResetToken: string | undefined,
    newPassword: string,
    confirmPassword: string
  ): { ok: true; message: string } | { ok: false; status: number; message: string } {
    if (!rawResetToken) {
      return {
        ok: false,
        status: 401,
        message: 'Your reset session is missing or expired. Please restart password recovery.',
      };
    }

    if (newPassword !== confirmPassword) {
      return { ok: false, status: 400, message: 'New password and confirmation do not match.' };
    }

    const strength = isStrongPassword(newPassword);
    if (!strength.valid) {
      return { ok: false, status: 400, message: strength.reason ?? 'Password is too weak.' };
    }

    const tokenHash = hashOpaqueToken(rawResetToken);
    const now = Date.now();
    const resetRecord = this.resetTokens.find(
      (r) => r.tokenHash === tokenHash && r.portal === portal && !r.used
    );

    if (!resetRecord || resetRecord.expiresAt <= now) {
      return {
        ok: false,
        status: 401,
        message: 'Your reset session has expired. Please request a new verification code.',
      };
    }

    const user = this.users.find((u) => u.id === resetRecord.userId);
    if (!user) {
      return { ok: false, status: 400, message: 'Unable to complete password reset.' };
    }

    const { salt, hash } = hashSecret(newPassword);
    user.passwordSalt = salt;
    user.passwordHash = hash;
    user.passwordUpdatedAt = new Date().toISOString();
    resetRecord.used = true;

    // Invalidate ALL active sessions for this user on password reset
    this.sessions = this.sessions.filter((s) => s.userId !== user.id);
    this.persist();

    return {
      ok: true,
      message: 'Password updated successfully. All previous sessions have been signed out.',
    };
  }

  /**
   * Temporary Developer Preview helpers (ONLY called by server.ts when
   * NODE_ENV !== 'production' && ENABLE_DEV_PREVIEW !== 'false').
   * Never exposes password hashes, salts, or personal contact fields.
   */
  getDevPreviewOptions(): {
    stores: {
      storeId: string;
      storeName: string;
      storeCity: string;
      paymentCompanyId: string;
      paymentCompanyName: string;
    }[];
    paymentCompanies: { id: string; name: string; shortName: string }[];
    banks: { id: string; name: string; shortName: string }[];
  } {
    const stores = this.users
      .filter(
        (u) =>
          u.role === 'store_staff' &&
          (u.registrationStatus ?? 'approved') === 'approved' &&
          Boolean(u.storeId)
      )
      .map((u) => {
        const companyId = u.paymentCompanyId ?? 'PC-PAYSORTER-01';
        const company = getPaymentCompanyById(companyId);
        return {
          storeId: u.storeId!,
          storeName: u.storeName ?? u.name,
          storeCity: u.storeCity ?? 'India',
          paymentCompanyId: companyId,
          paymentCompanyName: company?.shortName ?? company?.name ?? companyId,
        };
      });

    const paymentCompanies = this.users
      .filter((u) => u.role === 'support_agent' && Boolean(u.paymentCompanyId))
      .reduce<{ id: string; name: string; shortName: string }[]>((acc, u) => {
        const id = u.paymentCompanyId!;
        if (acc.some((item) => item.id === id)) return acc;
        const company = getPaymentCompanyById(id);
        acc.push({
          id,
          name: company?.name ?? u.desk ?? id,
          shortName: company?.shortName ?? id,
        });
        return acc;
      }, []);

    const banks = this.users
      .filter((u) => u.role === 'bank_ops' && Boolean(u.bankId))
      .reduce<{ id: string; name: string; shortName: string }[]>((acc, u) => {
        const id = u.bankId!;
        if (acc.some((item) => item.id === id)) return acc;
        const bank = getBankById(id);
        acc.push({
          id,
          name: bank?.name ?? u.bankInstitution ?? id,
          shortName: bank?.shortName ?? id,
        });
        return acc;
      }, []);

    return { stores, paymentCompanies, banks };
  }

  createDevPreviewSession(input: {
    portal: PortalSlug;
    storeId?: string;
    paymentCompanyId?: string;
    bankId?: string;
    paymentCompanyRole?: 'manager' | 'officer';
    officerId?: string;
    officerName?: string;
  }):
    | { ok: true; user: SafeUserProfile; rawToken: string; expiresAt: number }
    | { ok: false; status: number; message: string } {
    const expectedRole = PORTAL_TO_ROLE[input.portal];
    const candidates = this.users.filter((u) => {
      if (u.portal !== input.portal || u.role !== expectedRole) return false;
      if (u.role === 'store_staff' && (u.registrationStatus ?? 'approved') !== 'approved') {
        return false;
      }
      return true;
    });

    if (candidates.length === 0) {
      return {
        ok: false,
        status: 404,
        message: 'No active preview account is available for this portal.',
      };
    }

    let selected: AuthUserRecord | undefined;
    if (input.portal === 'store' && input.storeId) {
      selected = candidates.find((u) => u.storeId === input.storeId);
    } else if (input.portal === 'payment-company' && input.paymentCompanyId) {
      selected = candidates.find((u) => u.paymentCompanyId === input.paymentCompanyId);
    } else if (input.portal === 'bank' && input.bankId) {
      selected = candidates.find((u) => u.bankId === input.bankId);
    }

    const target = selected ?? candidates[0];
    const { rawToken, expiresAt } = this.createSession(target, false);
    const createdSession = this.sessions[this.sessions.length - 1];
    const profile = toSafeProfile(target);

    if (input.portal === 'payment-company' && input.paymentCompanyRole && createdSession) {
      createdSession.paymentCompanyRole = input.paymentCompanyRole;
      profile.paymentCompanyRole = input.paymentCompanyRole;
      if (input.paymentCompanyRole === 'officer' && input.officerId) {
        createdSession.officerId = input.officerId;
        profile.officerId = input.officerId;
        if (input.officerName) {
          createdSession.officerName = input.officerName;
          profile.officerName = input.officerName;
        }
      }
    }
    this.persist();

    return {
      ok: true,
      user: profile,
      rawToken,
      expiresAt,
    };
  }

  /**
   * Public Interactive Demo Mode helpers.
   * Built strictly from static SEED_ACCOUNTS metadata (never exposes real
   * self-registered users, password hashes, or personal emails).
   */
  private buildDemoProfile(
    portal: PortalSlug,
    selection: {
      storeId?: string;
      paymentCompanyId?: string;
      bankId?: string;
      paymentCompanyRole?: 'manager' | 'officer';
      officerId?: string;
      officerName?: string;
    }
  ): SafeUserProfile | null {
    const expectedRole = PORTAL_TO_ROLE[portal];
    const candidates = SEED_ACCOUNTS.filter(
      (a) => a.portal === portal && a.role === expectedRole
    );
    if (candidates.length === 0) return null;

    let selected: SeedAccountDef | undefined;
    if (portal === 'store' && selection.storeId) {
      selected = candidates.find((a) => a.storeId === selection.storeId);
    } else if (portal === 'payment-company' && selection.paymentCompanyId) {
      selected = candidates.find((a) => a.paymentCompanyId === selection.paymentCompanyId);
    } else if (portal === 'bank' && selection.bankId) {
      selected = candidates.find((a) => a.bankId === selection.bankId);
    }

    const target = selected ?? candidates[0];
    const company = getPaymentCompanyById(target.paymentCompanyId);
    const bank = getBankById(target.bankId);
    const demoSlug = target.id.replace(/^usr-/, '');

    const profile: SafeUserProfile = {
      id: `demo-${demoSlug}`,
      email: `demo.${demoSlug}@demo.paysorter.local`,
      name: target.name,
      role: target.role,
      portal: target.portal,
      storeId: target.storeId,
      storeName: target.storeName,
      storeCity: target.storeCity,
      paymentCompanyId: target.paymentCompanyId,
      paymentCompanyName: company?.name,
      desk: target.desk,
      bankId: target.bankId,
      bankInstitution: bank?.name ?? target.bankInstitution,
      isDemo: true,
    };

    if (portal === 'payment-company') {
      const subRole = selection.paymentCompanyRole ?? 'manager';
      profile.paymentCompanyRole = subRole;
      if (subRole === 'officer' && selection.officerId) {
        profile.officerId = selection.officerId;
        if (selection.officerName) {
          profile.officerName = selection.officerName;
        }
      }
    }

    return profile;
  }

  getDemoOptions(): {
    stores: {
      storeId: string;
      storeName: string;
      storeCity: string;
      paymentCompanyId: string;
      paymentCompanyName: string;
    }[];
    paymentCompanies: { id: string; name: string; shortName: string }[];
    banks: { id: string; name: string; shortName: string }[];
  } {
    const stores = SEED_ACCOUNTS.filter(
      (a) => a.role === 'store_staff' && Boolean(a.storeId)
    ).map((a) => {
      const companyId = a.paymentCompanyId ?? 'PC-PAYSORTER-01';
      const company = getPaymentCompanyById(companyId);
      return {
        storeId: a.storeId!,
        storeName: a.storeName ?? a.name,
        storeCity: a.storeCity ?? 'India',
        paymentCompanyId: companyId,
        paymentCompanyName: company?.shortName ?? company?.name ?? companyId,
      };
    });

    const paymentCompanies = SEED_ACCOUNTS.filter(
      (a) => a.role === 'support_agent' && Boolean(a.paymentCompanyId)
    ).reduce<{ id: string; name: string; shortName: string }[]>((acc, a) => {
      const id = a.paymentCompanyId!;
      if (acc.some((item) => item.id === id)) return acc;
      const company = getPaymentCompanyById(id);
      acc.push({
        id,
        name: company?.name ?? a.desk ?? id,
        shortName: company?.shortName ?? id,
      });
      return acc;
    }, []);

    const banks = SEED_ACCOUNTS.filter(
      (a) => a.role === 'bank_ops' && Boolean(a.bankId)
    ).reduce<{ id: string; name: string; shortName: string }[]>((acc, a) => {
      const id = a.bankId!;
      if (acc.some((item) => item.id === id)) return acc;
      const bank = getBankById(id);
      acc.push({
        id,
        name: bank?.name ?? a.bankInstitution ?? id,
        shortName: bank?.shortName ?? id,
      });
      return acc;
    }, []);

    return { stores, paymentCompanies, banks };
  }

  createDemoSession(input: {
    portal: PortalSlug;
    storeId?: string;
    paymentCompanyId?: string;
    bankId?: string;
    paymentCompanyRole?: 'manager' | 'officer';
    officerId?: string;
    officerName?: string;
  }):
    | { ok: true; user: SafeUserProfile; rawToken: string; expiresAt: number }
    | { ok: false; status: number; message: string } {
    const profile = this.buildDemoProfile(input.portal, input);
    if (!profile) {
      return {
        ok: false,
        status: 404,
        message: 'No demo workspace is available for this portal.',
      };
    }

    const rawToken = generateOpaqueToken();
    const now = Date.now();
    const expiresAt = now + PERSISTENT_SESSION_TTL_MS;

    this.sessions = this.sessions.filter((s) => s.expiresAt > now);
    this.sessions.push({
      tokenHash: hashOpaqueToken(rawToken),
      userId: profile.id,
      role: profile.role,
      portal: profile.portal,
      keepLoggedIn: true,
      createdAt: now,
      expiresAt,
      activeStoreId: profile.storeId,
      activePaymentCompanyId: profile.paymentCompanyId,
      activeBankId: profile.bankId,
      paymentCompanyRole: profile.paymentCompanyRole,
      officerId: profile.officerId,
      officerName: profile.officerName,
      isDemo: true,
    });
    this.persist();

    return {
      ok: true,
      user: profile,
      rawToken,
      expiresAt,
    };
  }
}

export const authStore = new AuthStore();
