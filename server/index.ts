import path from 'node:path';
import {
  buildClearedSessionCookie,
  buildSessionCookie,
  checkRateLimit,
  clearFailures,
  createSession,
  getSession,
  recordFailure,
  revokeSession,
  securityHeaders,
  verifyPassword,
} from './auth';
import {
  adjustPartStock,
  advanceTaxStatus,
  createCompliance,
  createPart,
  createPayment,
  createPersonnel,
  createShipment,
  createTaxSgk,
  createVehicle,
  deleteCompliance,
  deletePart,
  deletePartRequest,
  deletePayment,
  deletePersonnel,
  deleteShipment,
  deleteTaxSgk,
  deleteVehicle,
  getDashboardSnapshot,
  issuePart,
  markPaymentPaid,
  setWarningDays,
  toggleComplianceRenewal,
  updateCompanyProfile,
  updateCompliance,
  updatePart,
  updatePartRequestStatus,
  updatePayment,
  updatePersonnel,
  updateShipment,
  updateShipmentStatus,
  updateTaxSgk,
  updateVehicle,
} from './data';
import { PartRequestStatus, ShipmentStatus } from '../src/types';

const ROOT_DIR = path.resolve(import.meta.dir, '..');
const DIST_LOGIN_DIR = path.join(ROOT_DIR, 'dist-login');
const DIST_APP_DIR = path.join(ROOT_DIR, 'dist-app');
const ASSETS_DIR = path.join(ROOT_DIR, 'server', 'assets');

const ALLOWED_ASSETS = new Set(['fleet-ops.jpg', 'parts-warehouse.jpg']);

function mimeTypeFor(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.html') return 'text/html; charset=utf-8';
  if (ext === '.js') return 'application/javascript; charset=utf-8';
  if (ext === '.css') return 'text/css; charset=utf-8';
  if (ext === '.svg') return 'image/svg+xml';
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.json') return 'application/json; charset=utf-8';
  return 'application/octet-stream';
}

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...securityHeaders(),
      ...extraHeaders,
    },
  });
}

async function serveFile(
  absPath: string,
  contentType?: string,
  extraHeaders: Record<string, string> = {}
): Promise<Response> {
  const file = Bun.file(absPath);
  if (!(await file.exists())) {
    return new Response('Not Found', { status: 404, headers: securityHeaders() });
  }
  return new Response(file, {
    status: 200,
    headers: {
      'Content-Type': contentType || mimeTypeFor(absPath),
      ...securityHeaders(),
      ...extraHeaders,
    },
  });
}

function isSameOriginCsrfSafe(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try {
    const reqUrl = new URL(req.url);
    return origin === reqUrl.origin;
  } catch {
    return false;
  }
}

const port = Number(process.env.PORT || 5173);

Bun.serve({
  hostname: '127.0.0.1',
  port,
  async fetch(req, server) {
    const url = new URL(req.url);
    const pathname = url.pathname;
    const method = req.method.toUpperCase();
    const clientIp = server.requestIP(req)?.address || '127.0.0.1';

    // 1. Auth Endpoints
    if (pathname === '/api/auth/session' && method === 'GET') {
      const session = getSession(req);
      return jsonResponse({ authenticated: Boolean(session) });
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      if (!isSameOriginCsrfSafe(req)) {
        return jsonResponse({ error: 'Invalid origin' }, 403);
      }
      if (!checkRateLimit(clientIp)) {
        return jsonResponse({ error: 'Too many failed attempts. Please wait.' }, 429);
      }

      let body: { password?: unknown } = {};
      try {
        body = (await req.json()) as { password?: unknown };
      } catch {
        return jsonResponse({ error: 'Invalid credentials' }, 401);
      }

      if (!verifyPassword(body.password)) {
        recordFailure(clientIp);
        return jsonResponse({ error: 'Invalid credentials' }, 401);
      }

      clearFailures(clientIp);
      const session = createSession();
      return jsonResponse(
        { authenticated: true },
        200,
        { 'Set-Cookie': buildSessionCookie(session.id, req) }
      );
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      if (!isSameOriginCsrfSafe(req)) {
        return jsonResponse({ error: 'Invalid origin' }, 403);
      }
      revokeSession(req);
      return jsonResponse(
        { authenticated: false },
        200,
        { 'Set-Cookie': buildClearedSessionCookie(req) }
      );
    }

    // 2. Public Login Assets (strictly from dist-login/login-assets/)
    if (pathname.startsWith('/login-assets/') && method === 'GET') {
      const rel = pathname.slice('/login-assets/'.length);
      if (!rel || rel.includes('/') || rel.includes('\\') || rel.includes('..')) {
        return new Response('Forbidden', { status: 403, headers: securityHeaders() });
      }
      const target = path.join(DIST_LOGIN_DIR, 'login-assets', rel);
      return serveFile(target);
    }

    // 3. Strict Authentication Gate for everything else
    const session = getSession(req);
    if (!session) {
      if (pathname.startsWith('/api/')) {
        return jsonResponse({ error: 'Authentication required' }, 401);
      }
      if (pathname.startsWith('/app/')) {
        return new Response('Unauthorized', { status: 401, headers: securityHeaders() });
      }
      if (pathname === '/' && method === 'GET') {
        return serveFile(path.join(DIST_LOGIN_DIR, 'login.html'), 'text/html; charset=utf-8');
      }
      return new Response(null, {
        status: 302,
        headers: {
          Location: '/',
          ...securityHeaders(),
        },
      });
    }

    // 4. CSRF check on authenticated mutating API calls
    if (pathname.startsWith('/api/') && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      if (!isSameOriginCsrfSafe(req)) {
        return jsonResponse({ error: 'Invalid origin' }, 403);
      }
    }

    // 5. Authenticated Protected Asset Endpoint
    if (pathname.startsWith('/api/assets/') && method === 'GET') {
      const filename = pathname.slice('/api/assets/'.length);
      if (!ALLOWED_ASSETS.has(filename)) {
        return new Response('Not Found', { status: 404, headers: securityHeaders() });
      }
      return serveFile(path.join(ASSETS_DIR, filename), 'image/jpeg');
    }

    // 6. Authenticated Dashboard Data & Mutation APIs
    if (pathname === '/api/dashboard' && method === 'GET') {
      return jsonResponse(getDashboardSnapshot());
    }

    if (pathname === '/api/shipments' && method === 'POST') {
      try {
        const body = (await req.json()) as {
          plate: string;
          origin: string;
          destination: string;
          cargo: string;
          weightTons: number;
        };
        const created = createShipment(body);
        return jsonResponse({ shipment: created, snapshot: getDashboardSnapshot() }, 201);
      } catch {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }

    const shipStatusMatch = pathname.match(/^\/api\/shipments\/([^/]+)\/status$/);
    if (shipStatusMatch && method === 'PATCH') {
      try {
        const body = (await req.json()) as { status: ShipmentStatus };
        const updated = updateShipmentStatus(decodeURIComponent(shipStatusMatch[1]), body.status);
        if (!updated) return jsonResponse({ error: 'Not found' }, 404);
        return jsonResponse({ shipment: updated, snapshot: getDashboardSnapshot() });
      } catch {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }

    const payMatch = pathname.match(/^\/api\/payments\/([^/]+)\/pay$/);
    if (payMatch && method === 'POST') {
      const updated = markPaymentPaid(decodeURIComponent(payMatch[1]));
      if (!updated) return jsonResponse({ error: 'Not found' }, 404);
      return jsonResponse({ payment: updated, snapshot: getDashboardSnapshot() });
    }

    const compMatch = pathname.match(/^\/api\/compliance\/([^/]+)\/toggle-renewal$/);
    if (compMatch && method === 'POST') {
      const updated = toggleComplianceRenewal(decodeURIComponent(compMatch[1]));
      if (!updated) return jsonResponse({ error: 'Not found' }, 404);
      return jsonResponse({ compliance: updated, snapshot: getDashboardSnapshot() });
    }

    const taxMatch = pathname.match(/^\/api\/tax-sgk\/([^/]+)\/advance$/);
    if (taxMatch && method === 'POST') {
      const updated = advanceTaxStatus(decodeURIComponent(taxMatch[1]));
      if (!updated) return jsonResponse({ error: 'Not found' }, 404);
      return jsonResponse({ taxItem: updated, snapshot: getDashboardSnapshot() });
    }

    const partAdjustMatch = pathname.match(/^\/api\/parts\/([^/]+)\/adjust$/);
    if (partAdjustMatch && method === 'POST') {
      try {
        const body = (await req.json()) as { delta: number };
        const updated = adjustPartStock(decodeURIComponent(partAdjustMatch[1]), Number(body.delta));
        if (!updated) return jsonResponse({ error: 'Not found' }, 404);
        return jsonResponse({ part: updated, snapshot: getDashboardSnapshot() });
      } catch {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }

    if (pathname === '/api/parts/issue' && method === 'POST') {
      try {
        const body = (await req.json()) as {
          sku: string;
          plate: string;
          qty: number;
          mechanic: string;
        };
        const result = issuePart(body);
        if (!result) return jsonResponse({ error: 'Part not found' }, 404);
        return jsonResponse({ ...result, snapshot: getDashboardSnapshot() }, 201);
      } catch {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }

    if (pathname === '/api/settings/warning-days' && method === 'PUT') {
      try {
        const body = (await req.json()) as { days: number };
        const days = setWarningDays(Number(body.days));
        return jsonResponse({ warningDaysThreshold: days, snapshot: getDashboardSnapshot() });
      } catch {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }

    if (pathname === '/api/company-profile' && method === 'PUT') {
      try {
        const body = (await req.json()) as Record<string, unknown>;
        const updated = updateCompanyProfile(body);
        return jsonResponse({ companyProfile: updated, snapshot: getDashboardSnapshot() });
      } catch {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }

    // --- Additional Full CRUD Routes ---
    const shipMatch = pathname.match(/^\/api\/shipments\/([^/]+)$/);
    if (shipMatch && method === 'PUT') {
      try {
        const body = (await req.json()) as Record<string, unknown>;
        const updated = updateShipment(decodeURIComponent(shipMatch[1]), body);
        if (!updated) return jsonResponse({ error: 'Not found' }, 404);
        return jsonResponse({ shipment: updated, snapshot: getDashboardSnapshot() });
      } catch {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }
    if (shipMatch && method === 'DELETE') {
      const ok = deleteShipment(decodeURIComponent(shipMatch[1]));
      if (!ok) return jsonResponse({ error: 'Not found' }, 404);
      return jsonResponse({ snapshot: getDashboardSnapshot() });
    }

    if (pathname === '/api/vehicles' && method === 'POST') {
      try {
        const body = (await req.json()) as Parameters<typeof createVehicle>[0];
        const created = createVehicle(body);
        return jsonResponse({ vehicle: created, snapshot: getDashboardSnapshot() }, 201);
      } catch {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }
    const vehMatch = pathname.match(/^\/api\/vehicles\/([^/]+)$/);
    if (vehMatch && method === 'PUT') {
      try {
        const body = (await req.json()) as Record<string, unknown>;
        const updated = updateVehicle(decodeURIComponent(vehMatch[1]), body);
        if (!updated) return jsonResponse({ error: 'Not found' }, 404);
        return jsonResponse({ vehicle: updated, snapshot: getDashboardSnapshot() });
      } catch {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }
    if (vehMatch && method === 'DELETE') {
      const ok = deleteVehicle(decodeURIComponent(vehMatch[1]));
      if (!ok) return jsonResponse({ error: 'Not found' }, 404);
      return jsonResponse({ snapshot: getDashboardSnapshot() });
    }

    if (pathname === '/api/payments' && method === 'POST') {
      try {
        const body = (await req.json()) as Parameters<typeof createPayment>[0];
        const created = createPayment(body);
        return jsonResponse({ payment: created, snapshot: getDashboardSnapshot() }, 201);
      } catch {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }
    const payItemMatch = pathname.match(/^\/api\/payments\/([^/]+)$/);
    if (payItemMatch && method === 'PUT') {
      try {
        const body = (await req.json()) as Record<string, unknown>;
        const updated = updatePayment(decodeURIComponent(payItemMatch[1]), body);
        if (!updated) return jsonResponse({ error: 'Not found' }, 404);
        return jsonResponse({ payment: updated, snapshot: getDashboardSnapshot() });
      } catch {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }
    if (payItemMatch && method === 'DELETE') {
      const ok = deletePayment(decodeURIComponent(payItemMatch[1]));
      if (!ok) return jsonResponse({ error: 'Not found' }, 404);
      return jsonResponse({ snapshot: getDashboardSnapshot() });
    }

    if (pathname === '/api/personnel' && method === 'POST') {
      try {
        const body = (await req.json()) as Parameters<typeof createPersonnel>[0];
        const created = createPersonnel(body);
        return jsonResponse({ person: created, snapshot: getDashboardSnapshot() }, 201);
      } catch {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }
    const persMatch = pathname.match(/^\/api\/personnel\/([^/]+)$/);
    if (persMatch && method === 'PUT') {
      try {
        const body = (await req.json()) as Record<string, unknown>;
        const updated = updatePersonnel(decodeURIComponent(persMatch[1]), body);
        if (!updated) return jsonResponse({ error: 'Not found' }, 404);
        return jsonResponse({ person: updated, snapshot: getDashboardSnapshot() });
      } catch {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }
    if (persMatch && method === 'DELETE') {
      const ok = deletePersonnel(decodeURIComponent(persMatch[1]));
      if (!ok) return jsonResponse({ error: 'Not found' }, 404);
      return jsonResponse({ snapshot: getDashboardSnapshot() });
    }

    if (pathname === '/api/compliance' && method === 'POST') {
      try {
        const body = (await req.json()) as Parameters<typeof createCompliance>[0];
        const created = createCompliance(body);
        return jsonResponse({ compliance: created, snapshot: getDashboardSnapshot() }, 201);
      } catch {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }
    const compItemMatch = pathname.match(/^\/api\/compliance\/([^/]+)$/);
    if (compItemMatch && method === 'PUT') {
      try {
        const body = (await req.json()) as Record<string, unknown>;
        const updated = updateCompliance(decodeURIComponent(compItemMatch[1]), body);
        if (!updated) return jsonResponse({ error: 'Not found' }, 404);
        return jsonResponse({ compliance: updated, snapshot: getDashboardSnapshot() });
      } catch {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }
    if (compItemMatch && method === 'DELETE') {
      const ok = deleteCompliance(decodeURIComponent(compItemMatch[1]));
      if (!ok) return jsonResponse({ error: 'Not found' }, 404);
      return jsonResponse({ snapshot: getDashboardSnapshot() });
    }

    if (pathname === '/api/tax-sgk' && method === 'POST') {
      try {
        const body = (await req.json()) as Parameters<typeof createTaxSgk>[0];
        const created = createTaxSgk(body);
        return jsonResponse({ taxItem: created, snapshot: getDashboardSnapshot() }, 201);
      } catch {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }
    const taxItemMatch = pathname.match(/^\/api\/tax-sgk\/([^/]+)$/);
    if (taxItemMatch && method === 'PUT') {
      try {
        const body = (await req.json()) as Record<string, unknown>;
        const updated = updateTaxSgk(decodeURIComponent(taxItemMatch[1]), body);
        if (!updated) return jsonResponse({ error: 'Not found' }, 404);
        return jsonResponse({ taxItem: updated, snapshot: getDashboardSnapshot() });
      } catch {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }
    if (taxItemMatch && method === 'DELETE') {
      const ok = deleteTaxSgk(decodeURIComponent(taxItemMatch[1]));
      if (!ok) return jsonResponse({ error: 'Not found' }, 404);
      return jsonResponse({ snapshot: getDashboardSnapshot() });
    }

    if (pathname === '/api/parts' && method === 'POST') {
      try {
        const body = (await req.json()) as Parameters<typeof createPart>[0];
        const created = createPart(body);
        return jsonResponse({ part: created, snapshot: getDashboardSnapshot() }, 201);
      } catch {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }
    const partItemMatch = pathname.match(/^\/api\/parts\/([^/]+)$/);
    if (partItemMatch && method === 'PUT') {
      try {
        const body = (await req.json()) as Record<string, unknown>;
        const updated = updatePart(decodeURIComponent(partItemMatch[1]), body);
        if (!updated) return jsonResponse({ error: 'Not found' }, 404);
        return jsonResponse({ part: updated, snapshot: getDashboardSnapshot() });
      } catch {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }
    if (partItemMatch && method === 'DELETE') {
      const ok = deletePart(decodeURIComponent(partItemMatch[1]));
      if (!ok) return jsonResponse({ error: 'Not found' }, 404);
      return jsonResponse({ snapshot: getDashboardSnapshot() });
    }

    const reqMatch = pathname.match(/^\/api\/part-requests\/([^/]+)$/);
    if (reqMatch && method === 'PATCH') {
      try {
        const body = (await req.json()) as { status: PartRequestStatus };
        const updated = updatePartRequestStatus(decodeURIComponent(reqMatch[1]), body.status);
        if (!updated) return jsonResponse({ error: 'Not found' }, 404);
        return jsonResponse({ request: updated, snapshot: getDashboardSnapshot() });
      } catch {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }
    if (reqMatch && method === 'DELETE') {
      const ok = deletePartRequest(decodeURIComponent(reqMatch[1]));
      if (!ok) return jsonResponse({ error: 'Not found' }, 404);
      return jsonResponse({ snapshot: getDashboardSnapshot() });
    }

    if (pathname.startsWith('/api/')) {
      return jsonResponse({ error: 'Endpoint not found' }, 404);
    }

    // 7. Authenticated Protected App Assets (/app/*)
    if (pathname.startsWith('/app/') && method === 'GET') {
      const rel = pathname.slice('/app/'.length);
      const resolved = path.resolve(DIST_APP_DIR, rel);
      if (!resolved.startsWith(DIST_APP_DIR + path.sep)) {
        return new Response('Forbidden', { status: 403, headers: securityHeaders() });
      }
      return serveFile(resolved);
    }

    // 8. Authenticated Protected App Shell
    if (method === 'GET') {
      return serveFile(path.join(DIST_APP_DIR, 'index.html'), 'text/html; charset=utf-8');
    }

    return new Response('Method Not Allowed', { status: 405, headers: securityHeaders() });
  },
});

console.log(`Secure portal server listening on http://127.0.0.1:${port}`);
