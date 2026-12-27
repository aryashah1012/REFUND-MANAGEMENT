import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import path from 'node:path';
import {
  RESET_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  authStore,
} from './server/authStore.ts';
import { demoRefundStore, refundStore } from './server/refundStore.ts';
import {
  ALLOWED_DOCUMENT_MIME_TYPES,
  MAX_DOCUMENT_SIZE_BYTES,
  demoDocumentStore,
  documentStore,
} from './server/documentStore.ts';
import type { PlatformRole, PortalSlug, SafeUserProfile } from './server/types.ts';

function getRefundStoreForUser(user: SafeUserProfile) {
  return user.isDemo ? demoRefundStore : refundStore;
}

function getDocumentStoreForUser(user: SafeUserProfile) {
  return user.isDemo ? demoDocumentStore : documentStore;
}

interface AuthedRequest extends Request {
  authUser?: SafeUserProfile;
  authSessionToken?: string;
  authKeepLoggedIn?: boolean;
  authExpiresAt?: number;
}

const VALID_PORTALS = new Set<PortalSlug>(['store', 'payment-company', 'bank']);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
// Temporary Developer Preview Mode: strictly disabled in production and can be turned off with ENABLE_DEV_PREVIEW=false
const DEV_PREVIEW_MODE = !IS_PROD && process.env.ENABLE_DEV_PREVIEW !== 'false';

function parsePortalSlug(raw: unknown): PortalSlug | null {
  if (typeof raw !== 'string') return null;
  return VALID_PORTALS.has(raw as PortalSlug) ? (raw as PortalSlug) : null;
}

function setAuthCookie(res: Response, rawToken: string, expiresAt: number, keepLoggedIn: boolean): void {
  const options: express.CookieOptions & { partitioned?: boolean } = {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
  };
  if (keepLoggedIn) {
    options.maxAge = Math.max(0, expiresAt - Date.now());
  }
  res.cookie(SESSION_COOKIE_NAME, rawToken, options);
}

function clearAuthCookie(res: Response): void {
  const options: express.CookieOptions & { partitioned?: boolean } = {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
    maxAge: 0,
  };
  res.clearCookie(SESSION_COOKIE_NAME, options);
}

function setResetCookie(res: Response, rawToken: string, expiresAt: number): void {
  const options: express.CookieOptions & { partitioned?: boolean } = {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/api/auth/forgot-password',
    maxAge: Math.max(0, expiresAt - Date.now()),
  };
  res.cookie(RESET_COOKIE_NAME, rawToken, options);
}

function clearResetCookie(res: Response): void {
  const options: express.CookieOptions & { partitioned?: boolean } = {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/api/auth/forgot-password',
    maxAge: 0,
  };
  res.clearCookie(RESET_COOKIE_NAME, options);
}

function verifyCsrf(req: Request, res: Response, next: NextFunction): void {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    next();
    return;
  }

  const customHeader = req.get('X-Requested-With');
  if (customHeader === 'PaySorter-Portal') {
    next();
    return;
  }

  const origin = req.get('Origin');
  const forwardedHost = req.get('X-Forwarded-Host') ?? req.get('Host');
  if (origin && forwardedHost) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === forwardedHost) {
        next();
        return;
      }
    } catch {
      // Invalid origin falls through to reject
    }
  }

  res.status(403).json({
    ok: false,
    code: 'FORBIDDEN',
    message: 'Request origin verification failed.',
  });
}

function attachSession(req: AuthedRequest): boolean {
  const token = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof token !== 'string' || !token) return false;
  const found = authStore.getSession(token);
  if (!found) return false;
  req.authUser = found.user;
  req.authSessionToken = token;
  req.authKeepLoggedIn = found.session.keepLoggedIn;
  req.authExpiresAt = found.session.expiresAt;
  return true;
}

function requireAuth(allowedRoles?: PlatformRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!attachSession(req) || !req.authUser) {
      res.status(401).json({
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Authentication required. Please sign in to your portal.',
      });
      return;
    }

    if (allowedRoles && !allowedRoles.includes(req.authUser.role)) {
      res.status(403).json({
        ok: false,
        code: 'FORBIDDEN',
        message: 'Your role does not have permission to access this resource or perform this action.',
      });
      return;
    }

    next();
  };
}

function sendRepoResult<T>(
  res: Response,
  result: { ok: true; data: T } | { ok: false; code: string; message: string }
): void {
  if (result.ok) {
    res.json(result);
    return;
  }
  const status =
    result.code === 'FORBIDDEN'
      ? 403
      : result.code === 'DUPLICATE_TRANSACTION' || result.code === 'DUPLICATE_SUBMISSION'
        ? 409
        : 400;
  res.status(status).json(result);
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  // Protect all state-changing API routes against CSRF
  app.use('/api', verifyCsrf);

  // ---- AUTH ENVIRONMENT STATUS ----
  app.get('/api/auth/env-status/:portal', (req: Request, res: Response) => {
    const portal = parsePortalSlug(req.params.portal);
    if (!portal) {
      res.status(400).json({ ok: false, message: 'Invalid portal identifier.' });
      return;
    }
    res.json({
      ok: true,
      environment: 'test',
      ...authStore.getPortalEnvStatus(portal),
    });
  });

  // ---- TEMPORARY DEVELOPER PREVIEW MODE (DEV ONLY — STRICTLY DISABLED IN PROD) ----
  app.get('/api/dev-preview/status', (_req: Request, res: Response) => {
    if (!DEV_PREVIEW_MODE) {
      res.json({ ok: true, enabled: false });
      return;
    }
    res.json({
      ok: true,
      enabled: true,
      mode: 'DEVELOPMENT / DEMO',
      options: authStore.getDevPreviewOptions(),
    });
  });

  app.post('/api/dev-preview/enter', (req: Request, res: Response) => {
    if (!DEV_PREVIEW_MODE) {
      res.status(404).json({ ok: false, message: 'Developer preview mode is disabled.' });
      return;
    }
    const portal = parsePortalSlug(req.body?.portal);
    if (!portal) {
      res.status(400).json({ ok: false, message: 'Invalid portal identifier.' });
      return;
    }
    const rawSubRole = req.body?.paymentCompanyRole;
    const paymentCompanyRole: 'manager' | 'officer' | undefined =
      rawSubRole === 'manager' || rawSubRole === 'officer' ? rawSubRole : undefined;
    const result = authStore.createDevPreviewSession({
      portal,
      storeId: typeof req.body?.storeId === 'string' ? req.body.storeId : undefined,
      paymentCompanyId:
        typeof req.body?.paymentCompanyId === 'string' ? req.body.paymentCompanyId : undefined,
      bankId: typeof req.body?.bankId === 'string' ? req.body.bankId : undefined,
      paymentCompanyRole,
      officerId: typeof req.body?.officerId === 'string' ? req.body.officerId : undefined,
      officerName: typeof req.body?.officerName === 'string' ? req.body.officerName : undefined,
    });
    if (!result.ok) {
      res.status(result.status).json({ ok: false, message: result.message });
      return;
    }
    setAuthCookie(res, result.rawToken, result.expiresAt, false);
    res.json({
      ok: true,
      user: result.user,
      keepLoggedIn: false,
      expiresAt: result.expiresAt,
      mode: 'DEVELOPMENT / DEMO',
    });
  });

  // ---- INTERACTIVE DEMO MODE (AVAILABLE IN DEV & PROD — STRICTLY ISOLATED) ----
  app.get('/api/demo/options', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      mode: 'DEMO',
      options: authStore.getDemoOptions(),
    });
  });

  app.post('/api/demo/enter', (req: Request, res: Response) => {
    const portal = parsePortalSlug(req.body?.portal);
    if (!portal) {
      res.status(400).json({ ok: false, message: 'Invalid portal identifier.' });
      return;
    }
    const rawSubRole = req.body?.paymentCompanyRole;
    const paymentCompanyRole: 'manager' | 'officer' | undefined =
      rawSubRole === 'manager' || rawSubRole === 'officer' ? rawSubRole : undefined;
    const result = authStore.createDemoSession({
      portal,
      storeId: typeof req.body?.storeId === 'string' ? req.body.storeId : undefined,
      paymentCompanyId:
        typeof req.body?.paymentCompanyId === 'string' ? req.body.paymentCompanyId : undefined,
      bankId: typeof req.body?.bankId === 'string' ? req.body.bankId : undefined,
      paymentCompanyRole,
      officerId: typeof req.body?.officerId === 'string' ? req.body.officerId : undefined,
      officerName: typeof req.body?.officerName === 'string' ? req.body.officerName : undefined,
    });
    if (!result.ok) {
      res.status(result.status).json({ ok: false, message: result.message });
      return;
    }
    setAuthCookie(res, result.rawToken, result.expiresAt, true);
    res.json({
      ok: true,
      user: result.user,
      keepLoggedIn: true,
      expiresAt: result.expiresAt,
      mode: 'DEMO',
    });
  });

  app.post('/api/demo/reset', (req: AuthedRequest, res: Response) => {
    if (!attachSession(req) || !req.authUser || !req.authUser.isDemo) {
      res.status(403).json({
        ok: false,
        code: 'FORBIDDEN',
        message: 'Demo data reset is only allowed from an active Demo Mode session.',
      });
      return;
    }
    demoRefundStore.reset();
    res.json({
      ok: true,
      message: 'Demo sandbox records and documents have been reset to defaults.',
      data: demoRefundStore.listForUser(req.authUser),
    });
  });

  // ---- CURRENT SESSION ----
  app.get('/api/auth/me', (req: AuthedRequest, res: Response) => {
    if (!attachSession(req) || !req.authUser) {
      res.status(401).json({ ok: false, authenticated: false });
      return;
    }
    res.json({
      ok: true,
      authenticated: true,
      user: req.authUser,
      keepLoggedIn: req.authKeepLoggedIn,
      expiresAt: req.authExpiresAt,
    });
  });

  // ---- ONE-TIME PROTOTYPE ACCOUNT SETUP (locks once configured or when env var set) ----
  app.post('/api/auth/setup/:portal', (req: Request, res: Response) => {
    const portal = parsePortalSlug(req.params.portal);
    if (!portal) {
      res.status(400).json({ ok: false, message: 'Invalid portal identifier.' });
      return;
    }
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmPassword = typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';
    if (password !== confirmPassword) {
      res.status(400).json({ ok: false, message: 'Passwords do not match.' });
      return;
    }

    const result = authStore.claimInitialPassword(portal, email, password);
    if (!result.ok) {
      res.status(result.status).json({ ok: false, message: result.message });
      return;
    }

    setAuthCookie(res, result.rawToken, result.expiresAt, true);
    res.json({ ok: true, user: result.user, expiresAt: result.expiresAt, keepLoggedIn: true });
  });

  // ---- THREE SEPARATE PORTAL LOGIN ENDPOINTS ----
  const registerPortalLogin = (portal: PortalSlug) => {
    app.post(`/api/auth/login/${portal}`, (req: Request, res: Response) => {
      const email = typeof req.body?.email === 'string' ? req.body.email : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const keepLoggedIn = Boolean(req.body?.keepLoggedIn);

      if (!email.trim() || !password) {
        res.status(400).json({
          ok: false,
          message: 'Enter both your email address and password.',
        });
        return;
      }

      const authResult = authStore.authenticate(portal, email, password, keepLoggedIn);
      if (!authResult.ok) {
        res.status(authResult.status ?? 401).json({ ok: false, message: authResult.message });
        return;
      }

      setAuthCookie(res, authResult.rawToken, authResult.expiresAt, keepLoggedIn);
      res.json({
        ok: true,
        user: authResult.user,
        keepLoggedIn,
        expiresAt: authResult.expiresAt,
      });
    });
  };

  registerPortalLogin('store');
  registerPortalLogin('payment-company');
  registerPortalLogin('bank');

  // ---- STORE SELF-REGISTRATION (PENDING VERIFICATION) ----
  app.post('/api/auth/register/store', (req: Request, res: Response) => {
    const result = authStore.registerStore({
      storeName: typeof req.body?.storeName === 'string' ? req.body.storeName : '',
      paymentCompanyId:
        typeof req.body?.paymentCompanyId === 'string' ? req.body.paymentCompanyId : '',
      businessEmail: typeof req.body?.businessEmail === 'string' ? req.body.businessEmail : '',
      contactPerson: typeof req.body?.contactPerson === 'string' ? req.body.contactPerson : '',
      phoneNumber: typeof req.body?.phoneNumber === 'string' ? req.body.phoneNumber : '',
      password: typeof req.body?.password === 'string' ? req.body.password : '',
      confirmPassword: typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '',
    });

    if (!result.ok) {
      res.status(result.status).json({ ok: false, message: result.message });
      return;
    }

    res.status(201).json({
      ok: true,
      registration: result.registration,
      message:
        'Registration submitted and awaiting verification by your selected Payment Company.',
    });
  });

  // ---- LOGOUT ----
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    if (typeof token === 'string') {
      authStore.destroySession(token);
    }
    clearAuthCookie(res);
    res.json({ ok: true });
  });

  // ---- FORGOT PASSWORD OTP FLOW ----
  app.post('/api/auth/forgot-password/request-otp', async (req: AuthedRequest, res: Response) => {
    const portal = parsePortalSlug(req.body?.portal);
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    if (!portal || !email.trim() || !email.includes('@')) {
      res.status(400).json({
        ok: false,
        message: 'Enter a valid email address for the selected portal.',
      });
      return;
    }

    attachSession(req);
    if (req.authUser?.isDemo || email.trim().toLowerCase().endsWith('@demo.paysorter.local')) {
      res.status(200).json({
        ok: true,
        status: 200,
        emailDeliveryStatus: 'pending_integration',
        message: 'Demo Mode does not send real emails or OTP codes.',
      });
      return;
    }

    const clientIp = req.ip || 'unknown';
    const result = await authStore.requestPasswordResetOtp(portal, email, clientIp);
    res.status(result.status).json(result);
  });

  app.post('/api/auth/forgot-password/verify-otp', (req: Request, res: Response) => {
    const portal = parsePortalSlug(req.body?.portal);
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    if (!portal || !email.trim() || !code.trim()) {
      res.status(400).json({
        ok: false,
        message: 'Enter your email address and the 6-digit verification code.',
      });
      return;
    }

    const result = authStore.verifyPasswordResetOtp(portal, email, code);
    if (!result.ok) {
      res.status(result.status).json({ ok: false, message: result.message });
      return;
    }

    setResetCookie(res, result.rawResetToken, result.expiresAt);
    res.json({ ok: true, message: 'Code verified. You may now set a new password.' });
  });

  app.post('/api/auth/forgot-password/reset-password', (req: Request, res: Response) => {
    const portal = parsePortalSlug(req.body?.portal);
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const confirmPassword = typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';
    const resetToken = req.cookies?.[RESET_COOKIE_NAME];

    if (!portal) {
      res.status(400).json({ ok: false, message: 'Invalid portal identifier.' });
      return;
    }

    const result = authStore.completePasswordReset(
      portal,
      typeof resetToken === 'string' ? resetToken : undefined,
      newPassword,
      confirmPassword
    );
    if (!result.ok) {
      res.status(result.status).json({ ok: false, message: result.message });
      return;
    }

    clearResetCookie(res);
    clearAuthCookie(res);
    res.json({ ok: true, message: result.message });
  });

  // ---- SHARED REFUND API (STRICT SERVER-SIDE RBAC + DEMO ISOLATION) ----
  app.get(
    '/api/refunds',
    requireAuth(['store_staff', 'support_agent', 'bank_ops']),
    (req: AuthedRequest, res: Response) => {
      res.json({
        ok: true,
        data: getRefundStoreForUser(req.authUser!).listForUser(req.authUser!),
      });
    }
  );

  app.get(
    '/api/refunds/check-transaction',
    requireAuth(['store_staff']),
    (req: AuthedRequest, res: Response) => {
      const txnId = typeof req.query.txnId === 'string' ? req.query.txnId : '';
      const existing = getRefundStoreForUser(req.authUser!).findByTransactionId(txnId);
      if (!existing) {
        res.json({ ok: true, exists: false });
        return;
      }
      const sameTenant =
        existing.storeBranchId === req.authUser!.storeId &&
        existing.paymentCompanyId === req.authUser!.paymentCompanyId;
      res.json({
        ok: true,
        exists: true,
        caseId: sameTenant ? existing.caseId : undefined,
        sameStore: sameTenant,
      });
    }
  );

  // ---- PERSISTENT SHARED DOCUMENT STORAGE ROUTES ----
  app.post(
    '/api/documents/upload',
    requireAuth(['store_staff']),
    express.raw({
      type: [...ALLOWED_DOCUMENT_MIME_TYPES],
      limit: MAX_DOCUMENT_SIZE_BYTES,
    }),
    (req: AuthedRequest, res: Response) => {
      const user = req.authUser!;
      if (!user.storeId || !user.paymentCompanyId) {
        res.status(403).json({ ok: false, message: 'Store assignment is required to upload documents.' });
        return;
      }

      const rawCaseId = req.get('X-Case-Id')?.trim() || '';
      const activeRefundStore = getRefundStoreForUser(user);
      if (rawCaseId && !activeRefundStore.canStoreAccessCase(user, rawCaseId)) {
        res.status(403).json({
          ok: false,
          message: 'You can only upload documents to refund cases belonging to your store.',
        });
        return;
      }

      const encodedName = req.get('X-File-Name') ?? '';
      let originalFileName = '';
      try {
        originalFileName = decodeURIComponent(encodedName);
      } catch {
        originalFileName = encodedName;
      }
      if (!originalFileName.trim()) {
        res.status(400).json({ ok: false, message: 'Missing original filename header.' });
        return;
      }

      const contentType = (req.get('Content-Type') ?? '').split(';')[0].trim().toLowerCase();
      const category = req.get('X-Doc-Category')?.trim() || 'additional_supporting_document';
      const staffHeader = req.get('X-Uploaded-By')?.trim() || '';
      let uploadedByStaffName = user.name;
      if (staffHeader) {
        try {
          uploadedByStaffName = decodeURIComponent(staffHeader).trim().slice(0, 100) || user.name;
        } catch {
          uploadedByStaffName = staffHeader.slice(0, 100) || user.name;
        }
      }

      const bodyBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const saved = getDocumentStoreForUser(user).saveUploadedDocument({
        buffer: bodyBuffer,
        originalFileName,
        mimeType: contentType,
        category,
        storeId: user.storeId,
        paymentCompanyId: user.paymentCompanyId,
        caseId: rawCaseId || null,
        uploadedByRole: 'store_staff',
        uploadedByStaffName,
      });

      if (!saved.ok) {
        res.status(saved.status).json({ ok: false, message: saved.message });
        return;
      }

      res.status(201).json({
        ok: true,
        document: saved.docRef,
      });
    }
  );

  app.delete(
    '/api/documents/:docId',
    requireAuth(['store_staff']),
    (req: AuthedRequest, res: Response) => {
      const user = req.authUser!;
      if (!user.storeId || !user.paymentCompanyId) {
        res.status(403).json({ ok: false, message: 'Store assignment required.' });
        return;
      }
      const result = getDocumentStoreForUser(user).deleteStagedDocument(
        String(req.params.docId),
        user.storeId,
        user.paymentCompanyId
      );
      if (!result.ok) {
        res.status(result.status).json({ ok: false, message: result.message });
        return;
      }
      res.json({ ok: true });
    }
  );

  app.get(
    '/api/refunds/:caseId/documents/:docId',
    requireAuth(['store_staff', 'support_agent', 'bank_ops']),
    (req: AuthedRequest, res: Response) => {
      const caseId = String(req.params.caseId);
      const docId = String(req.params.docId);
      const auth = getRefundStoreForUser(req.authUser!).authorizeDocumentRead(
        req.authUser!,
        caseId,
        docId
      );
      if (!auth.ok) {
        res.status(auth.status).json({ ok: false, message: auth.message });
        return;
      }

      const fileRes = getDocumentStoreForUser(req.authUser!).readDocumentBytes(docId);
      if (!fileRes.ok) {
        res.status(fileRes.status).json({
          ok: false,
          code: fileRes.status === 404 ? 'FILE_NOT_AVAILABLE' : 'DOCUMENT_ERROR',
          message: fileRes.message,
        });
        return;
      }

      const isDownload = req.query.download === '1' || req.query.download === 'true';
      const disposition = isDownload ? 'attachment' : 'inline';
      const encodedDisplayName = encodeURIComponent(fileRes.meta.originalFileName).replace(
        /['()*]/g,
        (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
      );

      res.setHeader('Content-Type', fileRes.meta.mimeType);
      res.setHeader('Content-Length', String(fileRes.buffer.length));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader(
        'Content-Disposition',
        `${disposition}; filename="${fileRes.meta.safeFileName}"; filename*=UTF-8''${encodedDisplayName}`
      );
      res.send(fileRes.buffer);
    }
  );

  // Store Staff endpoints
  app.post(
    '/api/refunds',
    requireAuth(['store_staff']),
    (req: AuthedRequest, res: Response) => {
      sendRepoResult(res, getRefundStoreForUser(req.authUser!).submitRefund(req.authUser!, req.body ?? {}));
    }
  );

  app.post(
    '/api/refunds/:caseId/info-response',
    requireAuth(['store_staff']),
    (req: AuthedRequest, res: Response) => {
      sendRepoResult(
        res,
        getRefundStoreForUser(req.authUser!).submitInfoResponse(
          req.authUser!,
          String(req.params.caseId),
          req.body ?? {}
        )
      );
    }
  );

  // PaySorter Support / Manager & Officer endpoints
  app.post(
    '/api/refunds/:caseId/assign',
    requireAuth(['support_agent']),
    (req: AuthedRequest, res: Response) => {
      const officerName = typeof req.body?.officerName === 'string' ? req.body.officerName : '';
      const officerId = typeof req.body?.officerId === 'string' ? req.body.officerId : undefined;
      sendRepoResult(
        res,
        getRefundStoreForUser(req.authUser!).assignOfficer(
          req.authUser!,
          String(req.params.caseId),
          officerName,
          officerId
        )
      );
    }
  );

  app.post(
    '/api/refunds/:caseId/internal-notes',
    requireAuth(['support_agent']),
    (req: AuthedRequest, res: Response) => {
      const content = typeof req.body?.content === 'string' ? req.body.content : '';
      sendRepoResult(
        res,
        getRefundStoreForUser(req.authUser!).addInternalNote(
          req.authUser!,
          String(req.params.caseId),
          content
        )
      );
    }
  );

  app.post(
    '/api/refunds/:caseId/flag',
    requireAuth(['support_agent']),
    (req: AuthedRequest, res: Response) => {
      const flagged = Boolean(req.body?.flagged);
      const reason = typeof req.body?.reason === 'string' ? req.body.reason : '';
      sendRepoResult(
        res,
        getRefundStoreForUser(req.authUser!).toggleFlag(
          req.authUser!,
          String(req.params.caseId),
          flagged,
          reason
        )
      );
    }
  );

  app.post(
    '/api/refunds/:caseId/request-info',
    requireAuth(['support_agent']),
    (req: AuthedRequest, res: Response) => {
      const message = typeof req.body?.message === 'string' ? req.body.message : '';
      sendRepoResult(
        res,
        getRefundStoreForUser(req.authUser!).requestStoreInfo(
          req.authUser!,
          String(req.params.caseId),
          message
        )
      );
    }
  );

  app.post(
    '/api/refunds/:caseId/documents/:docId/verify',
    requireAuth(['support_agent']),
    (req: AuthedRequest, res: Response) => {
      const verified = Boolean(req.body?.verified);
      const verificationStatus =
        typeof req.body?.verificationStatus === 'string'
          ? (req.body.verificationStatus as
              | 'pending'
              | 'verified'
              | 'missing'
              | 'unclear'
              | 'inconsistent')
          : undefined;
      const verificationNote =
        typeof req.body?.verificationNote === 'string' ? req.body.verificationNote : undefined;
      sendRepoResult(
        res,
        getRefundStoreForUser(req.authUser!).verifyDocument(
          req.authUser!,
          String(req.params.caseId),
          String(req.params.docId),
          verified,
          verificationStatus,
          verificationNote
        )
      );
    }
  );

  app.post(
    '/api/refunds/:caseId/forward-to-bank',
    requireAuth(['support_agent']),
    (req: AuthedRequest, res: Response) => {
      const docIds = Array.isArray(req.body?.docIds) ? req.body.docIds : [];
      const bankId = typeof req.body?.bankId === 'string' ? req.body.bankId : undefined;
      sendRepoResult(
        res,
        getRefundStoreForUser(req.authUser!).forwardToBank(
          req.authUser!,
          String(req.params.caseId),
          docIds,
          bankId
        )
      );
    }
  );

  app.post(
    '/api/refunds/:caseId/officer/tracking-note',
    requireAuth(['support_agent']),
    (req: AuthedRequest, res: Response) => {
      const note = typeof req.body?.note === 'string' ? req.body.note : '';
      sendRepoResult(
        res,
        getRefundStoreForUser(req.authUser!).addOfficerTrackingNote(
          req.authUser!,
          String(req.params.caseId),
          note
        )
      );
    }
  );

  app.post(
    '/api/refunds/:caseId/officer/submit-verification',
    requireAuth(['support_agent']),
    (req: AuthedRequest, res: Response) => {
      const summaryOfWork =
        typeof req.body?.summaryOfWork === 'string' ? req.body.summaryOfWork : '';
      sendRepoResult(
        res,
        getRefundStoreForUser(req.authUser!).submitForManagerVerification(
          req.authUser!,
          String(req.params.caseId),
          summaryOfWork
        )
      );
    }
  );

  app.post(
    '/api/refunds/:caseId/manager/verify',
    requireAuth(['support_agent']),
    (req: AuthedRequest, res: Response) => {
      const outcome = req.body?.outcome;
      const notes = typeof req.body?.notes === 'string' ? req.body.notes : '';
      sendRepoResult(
        res,
        getRefundStoreForUser(req.authUser!).managerVerifyOutcome(
          req.authUser!,
          String(req.params.caseId),
          outcome,
          notes
        )
      );
    }
  );

  app.post(
    '/api/refunds/:caseId/manager/communicate-final',
    requireAuth(['support_agent']),
    (req: AuthedRequest, res: Response) => {
      const outcomeStatus = req.body?.outcomeStatus;
      const message = typeof req.body?.message === 'string' ? req.body.message : '';
      sendRepoResult(
        res,
        getRefundStoreForUser(req.authUser!).managerCommunicateFinal(
          req.authUser!,
          String(req.params.caseId),
          outcomeStatus,
          message
        )
      );
    }
  );

  app.post(
    '/api/refunds/:caseId/communicate-decision',
    requireAuth(['support_agent']),
    (req: AuthedRequest, res: Response) => {
      const message = typeof req.body?.message === 'string' ? req.body.message : '';
      sendRepoResult(
        res,
        getRefundStoreForUser(req.authUser!).communicateDecision(
          req.authUser!,
          String(req.params.caseId),
          message
        )
      );
    }
  );

  // Bank Operations endpoints
  app.post(
    '/api/refunds/:caseId/bank/acknowledge',
    requireAuth(['bank_ops']),
    (req: AuthedRequest, res: Response) => {
      sendRepoResult(
        res,
        getRefundStoreForUser(req.authUser!).bankAcknowledge(
          req.authUser!,
          String(req.params.caseId)
        )
      );
    }
  );

  app.post(
    '/api/refunds/:caseId/bank/request-info',
    requireAuth(['bank_ops']),
    (req: AuthedRequest, res: Response) => {
      const message = typeof req.body?.message === 'string' ? req.body.message : '';
      sendRepoResult(
        res,
        getRefundStoreForUser(req.authUser!).bankRequestInfo(
          req.authUser!,
          String(req.params.caseId),
          message
        )
      );
    }
  );

  app.post(
    '/api/refunds/:caseId/bank/decision',
    requireAuth(['bank_ops']),
    (req: AuthedRequest, res: Response) => {
      const decision = req.body?.decision === 'rejected' ? 'rejected' : 'approved';
      const reason = typeof req.body?.reason === 'string' ? req.body.reason : '';
      const responseCode = typeof req.body?.responseCode === 'string' ? req.body.responseCode : '';
      sendRepoResult(
        res,
        getRefundStoreForUser(req.authUser!).bankDecision(
          req.authUser!,
          String(req.params.caseId),
          decision,
          reason,
          responseCode
        )
      );
    }
  );

  app.post(
    '/api/refunds/:caseId/bank/initiate',
    requireAuth(['bank_ops']),
    (req: AuthedRequest, res: Response) => {
      const ref =
        typeof req.body?.refundTransactionReference === 'string'
          ? req.body.refundTransactionReference
          : '';
      sendRepoResult(
        res,
        getRefundStoreForUser(req.authUser!).bankInitiateRefund(
          req.authUser!,
          String(req.params.caseId),
          ref
        )
      );
    }
  );

  app.post(
    '/api/refunds/:caseId/bank/credit-status',
    requireAuth(['bank_ops']),
    (req: AuthedRequest, res: Response) => {
      const rawStatus = req.body?.status;
      if (
        rawStatus !== 'awaiting_credit_confirmation' &&
        rawStatus !== 'credited' &&
        rawStatus !== 'credit_failed'
      ) {
        res.status(400).json({ ok: false, code: 'VALIDATION_ERROR', message: 'Invalid credit status.' });
        return;
      }
      const confirmationRef =
        typeof req.body?.confirmationRef === 'string' ? req.body.confirmationRef : '';
      const note = typeof req.body?.note === 'string' ? req.body.note : '';
      sendRepoResult(
        res,
        getRefundStoreForUser(req.authUser!).bankUpdateCreditStatus(
          req.authUser!,
          String(req.params.caseId),
          rawStatus,
          confirmationRef,
          note
        )
      );
    }
  );

  // ---- STORE REGISTRATION REVIEW (PAYMENT COMPANY / SUPPORT ONLY — ISOLATED FROM DEMO) ----
  app.get(
    '/api/store-registrations',
    requireAuth(['support_agent']),
    (req: AuthedRequest, res: Response) => {
      if (req.authUser?.isDemo) {
        res.json({ ok: true, data: [] });
        return;
      }
      const paymentCompanyId = req.authUser?.paymentCompanyId ?? '';
      if (!paymentCompanyId) {
        res.status(403).json({
          ok: false,
          message: 'Payment Company assignment is missing for this account.',
        });
        return;
      }
      res.json({
        ok: true,
        data: authStore.listStoreRegistrations(paymentCompanyId),
      });
    }
  );

  app.post(
    '/api/store-registrations/:userId/approve',
    requireAuth(['support_agent']),
    (req: AuthedRequest, res: Response) => {
      if (req.authUser?.isDemo) {
        res.status(403).json({
          ok: false,
          code: 'FORBIDDEN',
          message: 'Store registration approvals are disabled in Demo Mode to protect real records.',
        });
        return;
      }
      const paymentCompanyId = req.authUser?.paymentCompanyId ?? '';
      if (!paymentCompanyId) {
        res.status(403).json({ ok: false, message: 'Payment Company assignment required.' });
        return;
      }
      const result = authStore.approveStoreRegistration(
        String(req.params.userId),
        req.authUser!.name,
        paymentCompanyId
      );
      if (!result.ok) {
        res.status(result.status).json({ ok: false, message: result.message });
        return;
      }
      res.json({ ok: true, data: result.registration });
    }
  );

  app.post(
    '/api/store-registrations/:userId/reject',
    requireAuth(['support_agent']),
    (req: AuthedRequest, res: Response) => {
      if (req.authUser?.isDemo) {
        res.status(403).json({
          ok: false,
          code: 'FORBIDDEN',
          message: 'Store registration actions are disabled in Demo Mode to protect real records.',
        });
        return;
      }
      const paymentCompanyId = req.authUser?.paymentCompanyId ?? '';
      if (!paymentCompanyId) {
        res.status(403).json({ ok: false, message: 'Payment Company assignment required.' });
        return;
      }
      const reason = typeof req.body?.reason === 'string' ? req.body.reason : '';
      const result = authStore.rejectStoreRegistration(
        String(req.params.userId),
        req.authUser!.name,
        reason,
        paymentCompanyId
      );
      if (!result.ok) {
        res.status(result.status).json({ ok: false, message: result.message });
        return;
      }
      res.json({ ok: true, data: result.registration });
    }
  );

  app.post(
    '/api/store-registrations/:userId/notes',
    requireAuth(['support_agent']),
    (req: AuthedRequest, res: Response) => {
      if (req.authUser?.isDemo) {
        res.status(403).json({
          ok: false,
          code: 'FORBIDDEN',
          message: 'Store registration notes are disabled in Demo Mode to protect real records.',
        });
        return;
      }
      const paymentCompanyId = req.authUser?.paymentCompanyId ?? '';
      if (!paymentCompanyId) {
        res.status(403).json({ ok: false, message: 'Payment Company assignment required.' });
        return;
      }
      const content = typeof req.body?.content === 'string' ? req.body.content : '';
      const result = authStore.addStoreRegistrationNote(
        String(req.params.userId),
        req.authUser!.name,
        content,
        paymentCompanyId
      );
      if (!result.ok) {
        res.status(result.status).json({ ok: false, message: result.message });
        return;
      }
      res.json({ ok: true, data: result.registration });
    }
  );

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ ok: false, message: 'API route not found.' });
  });

  // Frontend mounting: Vite middleware in dev, built static dist/ in prod
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `PaySorter multi-portal server listening on http://localhost:${PORT}${
        DEV_PREVIEW_MODE ? ' [DEVELOPER PREVIEW MODE ACTIVE]' : ''
      }`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start PaySorter server:', err);
  process.exit(1);
});
