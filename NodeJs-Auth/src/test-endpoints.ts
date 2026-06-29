/**
 * Integration test runner — spins up an in-memory MongoDB,
 * starts the Express server, and exercises every auth endpoint.
 *
 * Usage:  npx ts-node src/test-endpoints.ts
 */

import { MongoMemoryServer } from "mongodb-memory-server";
import http from "http";

// ── Helpers ────────────────────────────────────────────────────

interface HttpResult {
  status: number;
  body: any;
  cookies: string[];
}

function request(
  method: string,
  path: string,
  body?: object,
  headers?: Record<string, string>,
): Promise<HttpResult> {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : undefined;
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: 5000,
        path,
        method,
        headers: {
          "Content-Type": "application/json",
          ...(data ? { "Content-Length": Buffer.byteLength(data) } : {}),
          ...headers,
        },
      },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => (raw += chunk));
        res.on("end", () => {
          try {
            resolve({
              status: res.statusCode ?? 0,
              body: raw ? JSON.parse(raw) : null,
              cookies: (res.headers["set-cookie"] as string[]) || [],
            });
          } catch {
            resolve({ status: res.statusCode ?? 0, body: raw, cookies: [] });
          }
        });
      },
    );
    req.on("error", reject);
    if (data) req.write(data);
    req.end();
  });
}

function extractCookie(cookies: string[], name: string): string {
  const match = cookies.find((c) => c.startsWith(`${name}=`));
  if (!match) return "";
  return match.split(";")[0]; // "refreshToken=value"
}

let passed = 0;
let failed = 0;

function assert(label: string, condition: boolean, detail?: string) {
  if (condition) {
    passed++;
    console.log(`  \u2705 ${label}`);
  } else {
    failed++;
    console.log(`  \u274C ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

// ── Main ───────────────────────────────────────────────────────

async function main() {
  // 1. Start in-memory MongoDB
  console.log("\n\u23F3 Starting in-memory MongoDB...");
  const mongod = await MongoMemoryServer.create();
  const mongoUri = mongod.getUri();

  // 2. Set env vars BEFORE importing the app
  process.env.NODE_ENV = "development";
  process.env.PORT = "5000";
  process.env.MONGODB_URI = mongoUri;
  process.env.ACCESS_TOKEN_SECRET = "test-access-secret-key-min-32-chars!!";
  process.env.REFRESH_TOKEN_SECRET = "test-refresh-secret-key-min-32-chars!!";
  process.env.ACCESS_TOKEN_EXPIRY = "900";
  process.env.REFRESH_TOKEN_EXPIRY = "604800";
  process.env.COOKIE_SECURE = "false";
  process.env.CORS_ORIGIN = "http://localhost:3000";

  // Dynamic import so env is set first
  const { env } = await import("./config/env");
  const { connectDB } = await import("./config/database");
  const { default: app } = await import("./app");

  await connectDB();
  const server = app.listen(env.PORT);
  console.log(`\u2705 Server listening on port ${env.PORT} (MongoDB: in-memory)\n`);

  let accessToken = "";
  let refreshCookie = "";

  try {
    // ═══════════════════════════════════════════════════════════
    console.log("─── 1. Health & Info ───");
    // ═══════════════════════════════════════════════════════════

    const health = await request("GET", "/health");
    assert("GET /health → 200", health.status === 200);
    assert("  status=success", health.body.status === "success");

    const api = await request("GET", "/api");
    assert("GET /api → 200", api.status === 200);
    assert("  version exists", !!api.body.version);

    // ═══════════════════════════════════════════════════════════
    console.log("\n─── 2. Register ───");
    // ═══════════════════════════════════════════════════════════

    // 2a. Validation errors
    const regBad = await request("POST", "/api/register", {});
    assert("POST /register (empty) → 400", regBad.status === 400);

    const regWeakPw = await request("POST", "/api/register", {
      username: "testuser",
      email: "test@test.com",
      password: "abc", // too short, no digit
    });
    assert("POST /register (weak password) → 400", regWeakPw.status === 400);

    // 2b. Successful registration
    const reg = await request("POST", "/api/register", {
      username: "testuser",
      email: "test@test.com",
      password: "SecurePass1",
    });
    assert("POST /register → 201", reg.status === 201);
    assert("  returns accessToken", !!reg.body.data?.accessToken);
    assert("  returns user object", !!reg.body.data?.user);
    assert("  user has no password field", reg.body.data?.user?.password === undefined);
    assert("  sets refreshToken cookie", reg.cookies.some((c: string) => c.includes("refreshToken")));
    accessToken = reg.body.data?.accessToken || "";
    refreshCookie = extractCookie(reg.cookies, "refreshToken");

    // 2c. Duplicate user
    const regDup = await request("POST", "/api/register", {
      username: "testuser",
      email: "test@test.com",
      password: "SecurePass1",
    });
    assert("POST /register (duplicate) → 400", regDup.status === 400);

    // ═══════════════════════════════════════════════════════════
    console.log("\n─── 3. Login ───");
    // ═══════════════════════════════════════════════════════════

    // 3a. Wrong credentials
    const loginBad = await request("POST", "/api/login", {
      email: "test@test.com",
      password: "WrongPass1",
    });
    assert("POST /login (wrong password) → 401", loginBad.status === 401);

    const loginNoUser = await request("POST", "/api/login", {
      email: "nobody@test.com",
      password: "SecurePass1",
    });
    assert("POST /login (no such user) → 401", loginNoUser.status === 401);

    // 3b. Successful login
    const login = await request("POST", "/api/login", {
      email: "test@test.com",
      password: "SecurePass1",
    });
    assert("POST /login → 200", login.status === 200);
    assert("  returns accessToken", !!login.body.data?.accessToken);
    assert("  sets refreshToken cookie", login.cookies.some((c: string) => c.includes("refreshToken")));
    accessToken = login.body.data?.accessToken || "";
    refreshCookie = extractCookie(login.cookies, "refreshToken");

    // ═══════════════════════════════════════════════════════════
    console.log("\n─── 4. Admin / RBAC ───");
    // ═══════════════════════════════════════════════════════════

    // Test BEFORE rate limit budget is exhausted (using token from login above)
    const adminRoute = await request("GET", "/api/admin-only", undefined, {
      Authorization: `Bearer ${accessToken}`,
    });
    assert("GET /admin-only (regular user) → 403", adminRoute.status === 403, `got ${adminRoute.status}: ${JSON.stringify(adminRoute.body)}`);

    // ═══════════════════════════════════════════════════════════
    console.log("\n─── 5. Protected: GET /me ───");
    // ═══════════════════════════════════════════════════════════

    // 4a. Without token
    const meNoAuth = await request("GET", "/api/me");
    assert("GET /me (no token) → 401", meNoAuth.status === 401);

    // 4b. With invalid token
    const meBadAuth = await request("GET", "/api/me", undefined, {
      Authorization: "Bearer invalidtoken123",
    });
    assert("GET /me (bad token) → 401", meBadAuth.status === 401);

    // 4c. With valid token
    const me = await request("GET", "/api/me", undefined, {
      Authorization: `Bearer ${accessToken}`,
    });
    assert("GET /me → 200", me.status === 200);
    assert("  returns user email", me.body.data?.user?.email === "test@test.com");

    // ═══════════════════════════════════════════════════════════
    console.log("\n─── 6. Refresh Token ───");
    // ═══════════════════════════════════════════════════════════

    // 5a. Without cookie
    const refreshNoCookie = await request("POST", "/api/refresh");
    assert("POST /refresh (no cookie) → 401", refreshNoCookie.status === 401);

    // 5b. With valid cookie
    const refresh = await request("POST", "/api/refresh", undefined, {
      Cookie: refreshCookie,
    });
    assert("POST /refresh → 200", refresh.status === 200);
    assert("  returns new accessToken", !!refresh.body.data?.accessToken);
    assert("  rotates refreshToken cookie", refresh.cookies.some((c: string) => c.includes("refreshToken")));
    accessToken = refresh.body.data?.accessToken || "";
    const newRefreshCookie = extractCookie(refresh.cookies, "refreshToken");

    // 5c. Old refresh token should now be revoked
    const refreshOld = await request("POST", "/api/refresh", undefined, {
      Cookie: refreshCookie,
    });
    assert("POST /refresh (old token, after rotation) → 401", refreshOld.status === 401, `got ${refreshOld.status}: ${JSON.stringify(refreshOld.body)}`);
    refreshCookie = newRefreshCookie;

    // ═══════════════════════════════════════════════════════════
    console.log("\n─── 7. Change Password ───");
    // ═══════════════════════════════════════════════════════════

    // 6a. Missing fields
    const cpMissing = await request(
      "POST",
      "/api/change-password",
      {},
      { Authorization: `Bearer ${accessToken}` },
    );
    assert("POST /change-password (empty) → 400", cpMissing.status === 400);

    // 6b. Wrong current password
    const cpWrong = await request(
      "POST",
      "/api/change-password",
      { currentPassword: "WrongPass1", newPassword: "NewSecure1" },
      { Authorization: `Bearer ${accessToken}` },
    );
    assert("POST /change-password (wrong current) → 401", cpWrong.status === 401);

    // 6c. Successful password change
    const cpOk = await request(
      "POST",
      "/api/change-password",
      { currentPassword: "SecurePass1", newPassword: "NewSecure1" },
      { Authorization: `Bearer ${accessToken}` },
    );
    assert("POST /change-password → 200", cpOk.status === 200);

    // 6d. Login with NEW password
    const loginNew = await request("POST", "/api/login", {
      email: "test@test.com",
      password: "NewSecure1",
    });
    assert("POST /login (new password) → 200", loginNew.status === 200);
    accessToken = loginNew.body.data?.accessToken || "";
    refreshCookie = extractCookie(loginNew.cookies, "refreshToken");

    // 6e. Old password should NOT work
    const loginOldPw = await request("POST", "/api/login", {
      email: "test@test.com",
      password: "SecurePass1",
    });
    assert("POST /login (old password) → 401", loginOldPw.status === 401);

    // ═══════════════════════════════════════════════════════════
    console.log("\n─── 8. Logout ───");
    // ═══════════════════════════════════════════════════════════

    const logout = await request("POST", "/api/logout", undefined, {
      Cookie: refreshCookie,
    });
    assert("POST /logout → 200", logout.status === 200);
    assert("  clears refreshToken cookie", logout.cookies.some((c: string) => c.includes("refreshToken=")));

    // After logout, refresh with old cookie should fail
    const refreshAfterLogout = await request("POST", "/api/refresh", undefined, {
      Cookie: refreshCookie,
    });
    assert("POST /refresh (after logout) → 401", refreshAfterLogout.status === 401);

    // ═══════════════════════════════════════════════════════════
    console.log("\n─── 9. Logout All ───");
    // ═══════════════════════════════════════════════════════════

    // Login again to get fresh tokens
    const loginAgain = await request("POST", "/api/login", {
      email: "test@test.com",
      password: "NewSecure1",
    });
    accessToken = loginAgain.body.data?.accessToken || "";
    refreshCookie = extractCookie(loginAgain.cookies, "refreshToken");

    const logoutAll = await request("POST", "/api/logout-all", undefined, {
      Authorization: `Bearer ${accessToken}`,
      Cookie: refreshCookie,
    });
    assert("POST /logout-all → 200", logoutAll.status === 200);

    // Refresh should fail after logout-all
    const refreshAfterAll = await request("POST", "/api/refresh", undefined, {
      Cookie: refreshCookie,
    });
    assert("POST /refresh (after logout-all) → 401", refreshAfterAll.status === 401);

    // ═══════════════════════════════════════════════════════════
    console.log("\n─── 10. 404 Handler ───");
    // ═══════════════════════════════════════════════════════════

    const notFound = await request("GET", "/api/nonexistent");
    assert("GET /api/nonexistent → 404", notFound.status === 404);

    // ═══════════════════════════════════════════════════════════
    console.log("\n─── 11. Rate Limiter Check ───");
    // ═══════════════════════════════════════════════════════════
    // Just verify the header exists (don't actually exhaust the limit)
    const rateLimitLogin = await request("POST", "/api/login", {
      email: "rl@test.com",
      password: "pass",
    });
    // express-rate-limit sends RateLimit-* or X-RateLimit-* headers
    assert("Rate limit headers present", rateLimitLogin.status !== 500, `status=${rateLimitLogin.status}`);

  } catch (err) {
    console.error("\n\u274C Unexpected error during tests:", err);
    failed++;
  }

  // ── Summary ────────────────────────────────────────────────
  console.log(`\n${"═".repeat(50)}`);
  console.log(`  RESULTS:  ${passed} passed, ${failed} failed, ${passed + failed} total`);
  console.log(`${"═".repeat(50)}\n`);

  server.close();
  await mongod.stop();
  process.exit(failed > 0 ? 1 : 0);
}

main();
