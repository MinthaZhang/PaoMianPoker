// 一键发布到 GitHub Pages（gh-pages 分支）。
// 用法：GH_TOKEN=<你的个人访问令牌> npm run deploy
// 之所以走 REST API 而不是 git push，是为了在 github.com 端口受限的网络环境下也能发布。
import fs from 'node:fs';
import path from 'node:path';

const OWNER = 'MinthaZhang';
const REPO = 'PaoMianPoker';
const BRANCH = 'gh-pages';
const DIST = 'dist';
const TOKEN = process.env.GH_TOKEN;
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;

if (!TOKEN) {
  console.error('缺少环境变量 GH_TOKEN，例如：GH_TOKEN=ghp_xxx npm run deploy');
  process.exit(1);
}

const H = {
  Authorization: `Bearer ${TOKEN}`,
  Accept: 'application/vnd.github+json',
  'Content-Type': 'application/json',
};

async function req(method, url, body) {
  const r = await fetch(url, { method, headers: H, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  if (!r.ok) throw new Error(`${method} ${url} -> ${r.status} ${t.slice(0, 300)}`);
  return t ? JSON.parse(t) : null;
}

function walk(dir) {
  const out = [];
  for (const n of fs.readdirSync(dir)) {
    const full = path.join(dir, n);
    if (fs.statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

const files = walk(DIST).map((f) => path.relative(DIST, f).replace(/\\/g, '/'));
console.log('上传文件：', files);

const entries = [];
for (const f of files) {
  const buf = fs.readFileSync(path.join(DIST, f));
  const blob = await req('POST', `${API}/git/blobs`, { content: buf.toString('base64'), encoding: 'base64' });
  entries.push({ path: f, mode: '100644', type: 'blob', sha: blob.sha });
}

const tree = await req('POST', `${API}/git/trees`, { tree: entries });
const commit = await req('POST', `${API}/git/commits`, {
  message: `deploy: ${new Date().toISOString()}`,
  tree: tree.sha,
  parents: [],
});

let exists = true;
try {
  await req('GET', `${API}/git/ref/heads/${BRANCH}`);
} catch {
  exists = false;
}
if (exists) await req('PATCH', `${API}/git/refs/heads/${BRANCH}`, { sha: commit.sha, force: true });
else await req('POST', `${API}/git/refs`, { ref: `refs/heads/${BRANCH}`, sha: commit.sha });

console.log(`已发布：https://${OWNER.toLowerCase()}.github.io/${REPO}/`);
