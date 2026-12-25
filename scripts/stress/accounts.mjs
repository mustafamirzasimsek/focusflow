// A pretend account server. Requests are answered inside the browser session and never reach the network.
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export function fakeAccounts({ delay = {}, expires = 3600 } = {}) {
  const users = { 'a@butino.test': { id: uuid(1), password: 'parola-a-123' }, 'b@butino.test': { id: uuid(2), password: 'parola-b-123' } };
  const profiles = {
    [uuid(1)]: { id: uuid(1), username: 'ayse', display_name: 'Ayşe Hesap', avatar_preset: 'crystal', bio: null, daily_goal_sessions: 4 },
    [uuid(2)]: { id: uuid(2), username: 'bora', display_name: 'Bora Hesap', avatar_preset: 'crystal', bio: null, daily_goal_sessions: 6 },
  };
  let tokens = 0;
  const state = { log: [], mode: 'ok', only: null, slow: { ...delay }, profiles, bodies: [] };
  const session = (id) => {
    const now = Math.floor(Date.now() / 1000), email = Object.keys(users).find((e) => users[e].id === id);
    return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: id, exp: now + expires, iat: now, role: 'authenticated', email, session_id: uuid(90 + ++tokens) })}.c2ln`,
      token_type: 'bearer', expires_in: expires, expires_at: now + expires, refresh_token: `${id}|${tokens}`,
      user: { id, aud: 'authenticated', role: 'authenticated', email, app_metadata: {}, user_metadata: {}, created_at: '2026-12-01T00:00:00Z' } };
  };
  const owner = (request) => { try { return JSON.parse(Buffer.from((request.headers.Authorization ?? request.headers.authorization).split('.')[1], 'base64url')).sub; } catch { return null; } };
  state.handle = async ({ requestId, request }, cdp) => {
    const url = new URL(request.url), path = url.pathname, body = request.postData ?? '';
    const reply = (code, value, extra = []) => cdp('Fetch.fulfillRequest', { requestId, responseCode: code, responseHeaders: [
      { name: 'access-control-allow-origin', value: '*' }, { name: 'access-control-allow-headers', value: '*, authorization, apikey, content-type, prefer, accept-profile, content-profile, x-client-info, x-supabase-api-version' },
      { name: 'access-control-allow-methods', value: 'GET,POST,PATCH,PUT,DELETE,OPTIONS' }, { name: 'content-type', value: 'application/json' }, ...extra],
      body: value === undefined ? '' : Buffer.from(JSON.stringify(value)).toString('base64') });
    if (request.method === 'OPTIONS') return reply(200);
    state.log.push(`${request.method} ${path}${url.search.slice(0, 60)}`); if (body) state.bodies.push(body.slice(0, 400));
    const slow = Object.entries(state.slow).find(([k]) => (path + url.search).includes(k)); if (slow) await new Promise((r) => setTimeout(r, slow[1]));
    const affected = !state.only || new RegExp(state.only).test(path);
    if (affected && state.mode === 'offline') return cdp('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' });
    if (affected && state.mode === '500') return reply(500, { message: 'boom' });
    if (affected && state.mode === 'garbage') return cdp('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'access-control-allow-origin', value: '*' }, { name: 'content-type', value: 'text/html' }], body: Buffer.from('<html>captive portal</html>').toString('base64') });
    if (path === '/auth/v1/token') {
      const data = JSON.parse(body || '{}');
      if (url.searchParams.get('grant_type') === 'password') {
        const u = users[data.email]; return u?.password === data.password ? reply(200, session(u.id)) : reply(400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
      }
      const id = String(data.refresh_token ?? '').split('|')[0]; return profiles[id] ? reply(200, session(id)) : reply(400, { error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' });
    }
    if (path === '/auth/v1/logout') return reply(204);
    if (path === '/auth/v1/user') return reply(200, session(owner(request)).user);
    if (path === '/rest/v1/rpc/delete_own_account') { delete profiles[owner(request)]; return reply(204); }
    if (path === '/rest/v1/profiles') {
      const single = String(request.headers.Accept ?? request.headers.accept ?? '').includes('pgrst.object');
      if (request.method === 'GET') { const row = profiles[url.searchParams.get('id')?.replace('eq.', '')]; return reply(200, single ? row : row ? [row] : []); }
      const patch = [].concat(JSON.parse(body))[0];
      if (patch.username === 'dolu') return reply(409, { code: '23505', message: 'duplicate key value violates unique constraint' });
      profiles[patch.id] = { ...profiles[patch.id], ...patch }; return reply(201, single ? profiles[patch.id] : [profiles[patch.id]]);
    }
    return reply(404, { message: 'unknown ' + path });
  };
  return state;
}
