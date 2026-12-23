// 文章 03、04、05 里示例代码的可运行版本。运行：node .maintenance/auth-series/verify-examples.mjs
import assert from 'node:assert/strict';
import { createHash, createPublicKey, generateKeyPairSync, randomBytes, sign, verify } from 'node:crypto';

// —— 03：PKCE ——
const challengeOf = verifier => createHash('sha256').update(verifier, 'ascii').digest('base64url');
assert.equal(challengeOf('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'), 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
const verifier = randomBytes(32).toString('base64url');
assert.equal(verifier.length, 43);
console.log('PKCE：RFC 7636 附录 B 示例一致，32 字节随机数得到 43 个字符');

// —— 04、05：校验 JWT ——
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwks = { keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' }] };
const issue = (payload, header = { alg: 'RS256', kid: 'k1', typ: 'JWT' }) => {
  const body = `${encode(header)}.${encode(payload)}`;
  return `${body}.${header.alg === 'none' ? '' : sign('sha256', Buffer.from(body), privateKey).toString('base64url')}`;
};

function verifyIdToken(token, { issuer, clientId, nonce, jwks, now = Date.now() / 1000, skew = 60 }) {
  const [h, p, s, extra] = token.split('.');
  if (!h || !p || !s || extra !== undefined) throw new Error('格式不对');
  const header = JSON.parse(Buffer.from(h, 'base64url'));
  if (header.alg !== 'RS256') throw new Error('算法不在允许范围');
  const jwk = jwks.keys.find(key => key.kid === header.kid);
  if (!jwk) throw new Error('找不到公钥');
  const key = createPublicKey({ key: jwk, format: 'jwk' });
  if (!verify('sha256', Buffer.from(`${h}.${p}`), key, Buffer.from(s, 'base64url'))) throw new Error('签名不对');
  const claims = JSON.parse(Buffer.from(p, 'base64url'));
  if (claims.iss !== issuer) throw new Error('签发者不对');
  const audience = [claims.aud].flat();
  if (!audience.includes(clientId)) throw new Error('不是发给本应用的');
  if (audience.length > 1 && claims.azp !== clientId) throw new Error('azp 不对');
  if (typeof claims.exp !== 'number' || now >= claims.exp + skew) throw new Error('已过期');
  if (claims.nonce !== nonce) throw new Error('nonce 不一致');
  return claims;
}

const now = Math.floor(Date.now() / 1000);
const good = { iss: 'https://id.shiguang.example', aud: 'kuaiyin', sub: 'u_7f3a', iat: now, exp: now + 600, nonce: 'n-1' };
const expected = { issuer: good.iss, clientId: 'kuaiyin', nonce: 'n-1', jwks };
assert.equal(verifyIdToken(issue(good), expected).sub, 'u_7f3a');
const tampered = issue(good).split('.');
tampered[1] = encode({ ...good, sub: 'u_admin' });
const cases = [
  ['改掉 sub', tampered.join('.'), '签名不对'],
  ['alg 改成 none', issue(good, { alg: 'none', kid: 'k1' }) + 'x', '算法不在允许范围'],
  ['发给别的应用', issue({ ...good, aud: 'other-app' }), '不是发给本应用的'],
  ['过期 2 分钟', issue({ ...good, exp: now - 120 }), '已过期'],
  ['重放旧的登录结果', issue({ ...good, nonce: 'n-0' }), 'nonce 不一致'],
  ['另一家签发', issue({ ...good, iss: 'https://evil.example' }), '签发者不对'],
];
for (const [name, token, reason] of cases) {
  assert.throws(() => verifyIdToken(token, expected), { message: reason });
  console.log(`ID Token：${name} → 拒绝（${reason}）`);
}

// —— 05：停用账号后的空窗 ——
function lastUsable({ ttl, renewEvery, disabledAt, checkAccount }) {
  let issuedAt = 0;
  for (let t = renewEvery; t <= 600; t += renewEvery) {
    if (t >= disabledAt && checkAccount) return issuedAt + ttl;
    issuedAt = t;
  }
  return Infinity;
}
const windowOf = o => lastUsable(o) - o.disabledAt;
console.log('空窗（分钟）：10 分钟令牌，刚续完就停用 →', windowOf({ ttl: 10, renewEvery: 10, disabledAt: 20.01, checkAccount: true }).toFixed(1));
console.log('空窗（分钟）：10 分钟令牌，快到期时停用 →', windowOf({ ttl: 10, renewEvery: 10, disabledAt: 29, checkAccount: true }));
console.log('空窗（分钟）：续期不查账号 →', windowOf({ ttl: 10, renewEvery: 10, disabledAt: 29, checkAccount: false }));
