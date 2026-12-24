{
const OWNER = 'minimick50';
const API = 'https://api.github.com';
const RAW = 'https://raw.githubusercontent.com/' + OWNER + '/';
const HUB = 'https://github.com/' + OWNER + '/';
const SITE = 'https://' + OWNER + '.github.io/';
const STORE = 'minimick50-games-list-1';
const FRESH = 5 * 60 * 1000;

// Shown straight away, and kept if GitHub can't be reached. After that the page works from what GitHub says.
// branch: where the build is kept. file: the zip on that branch, or null when the branch itself is the download.
const START = {
  'R-C': {name: 'Cosmic Courier', win: {branch: 'windows-build', file: 'CosmicCourier_Windows.zip', run: 'run CosmicCourier.exe'}},
  'dirge-of-the-living': {name: 'Dirge of the Living', win: {branch: 'windows-build', file: null, run: 'run DirgeOfTheLiving.exe'}},
  'Zel-Sailing': {name: 'Gale Isles', win: {branch: 'downloads', file: 'GaleIsles-Windows.zip', run: 'run GaleIsles.exe'}, linux: {branch: 'downloads', file: 'GaleIsles-Linux.zip', run: 'run GaleIsles.x86_64'}},
  'hearthmoor': {name: 'Hearthmoor', win: {branch: 'downloads', file: 'hearthmoor-windows.zip', run: 'run Hearthmoor.exe'}, linux: {branch: 'downloads', file: 'hearthmoor-linux.zip', run: 'run Hearthmoor.x86_64'}, web: true},
  'movement-game': {name: 'Movement Playground', win: {branch: 'windows-build', file: 'MovementPlayground-Windows.zip', run: 'run MovementPlayground.exe'}},
  'send-it': {name: 'Send It', win: {branch: 'downloads', file: 'SendIt-v3.3-Windows.zip', run: 'run SendIt.exe'}},
  'Terrashell': {name: 'Terrashell', win: {branch: 'play', file: null, run: 'run PLAY.bat'}},
  'Tidelight': {name: 'Tidelight', win: {branch: 'main', file: null, run: 'open the PLAY folder and run Tidelight.exe'}}
};

// Names that stay as they are, whatever the README says.
const NAMES = {'movement-game': 'Movement Playground'};

const BUILD_BRANCH = /^[^/]*(download|build|release|play|dist|windows|linux)[^/]*$/i;
const BUILD_FOLDER = /^(play|builds?|downloads?|release|dist|windows|linux)$/i;
const WINDOWS = /windows|(^|[^a-z])win(32|64)?([^a-z]|$)/i;
const LINUX = /linux/i;
const VERSIONED = /\d+[._]\d+/;

const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const path = s => s.split('/').map(encodeURIComponent).join('/');
const up = s => s[0].toUpperCase() + s.slice(1);

async function api(p) {
  const r = await fetch(API + p, {headers: {Accept: 'application/vnd.github+json'}});
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

// The branch as one zip. Its address stays the same whatever the files inside are called.
const branchZip = (repo, d) => ({
  url: HUB + repo + '/archive/refs/heads/' + path(d.branch) + '.zip',
  file: repo + '-' + d.branch.replace(/\//g, '-') + '.zip',
  run: d.file ? 'unzip the zip inside it too, then ' + d.run : d.run
});
const direct = (repo, d) => d.file
  ? {url: RAW + repo + '/' + path(d.branch) + '/' + path(d.file), file: d.file.split('/').pop(), run: d.run}
  : branchZip(repo, d);
// For links that have to go on working after the next build.
const lasting = (repo, d) => d.file && VERSIONED.test(d.file) ? branchZip(repo, d) : direct(repo, d);

const stem = f => f.replace(/v?\d+([._]\d+)+/gi, '').toLowerCase();

function findBuilds(tree, branch, folder, old) {
  const files = tree.filter(t => t.type === 'blob').map(t => t.path)
    .sort((a, b) => a.localeCompare(b, 'en', {numeric: true}));
  const inside = folder ? folder + '/' : '';
  const zip = (test, was, usual) => {
    const f = files.filter(n => /\.zip$/i.test(n) && test.test(n)).pop();
    if (!f) return null;
    const same = was && was.file && stem(was.file) === stem(inside + f);
    return {branch, file: inside + f, run: same ? was.run : usual};
  };
  const loose = test => {
    const f = files.find(n => test.test(n) && !/console|uninstall/i.test(n));
    return f ? {branch, file: null, run: (folder ? 'open the ' + folder + ' folder and ' : '') + 'run ' + f} : null;
  };
  return {
    win: zip(WINDOWS, old.win, 'run the .exe') || loose(/\.exe$/i) || loose(/^(play|run|start|launch).*\.bat$/i),
    linux: zip(LINUX, old.linux, 'run the .x86_64 file') || loose(/\.x86_64$/i)
  };
}

async function readName(repo, branch, old) {
  const r = await fetch(RAW + repo + '/' + path(branch) + '/README.md');
  if (!r.ok) return old || repo;
  const h = (await r.text()).match(/^#\s+(.+)$/m);
  return h && h[1].replace(/[*_`]/g, '').split(/\s+[—–-]\s+|\s*[(:|]/)[0].trim() || old || repo;
}

async function plays(info, old) {
  if (!info.has_pages) return false;
  try {
    const r = await fetch(SITE + info.name + '/', {method: 'HEAD', cache: 'no-cache'});
    return r.ok ? true : r.status === 404 ? false : !!old.web;
  } catch { return !!old.web; }
}

async function readGame(info, old) {
  const repo = info.name, web = await plays(info, old);
  if (old.pushed === info.pushed_at) return {...old, web};
  const base = '/repos/' + OWNER + '/' + repo, main = info.default_branch;
  const [branches, name] = await Promise.all([api(base + '/branches?per_page=100'), readName(repo, main, old.name)]);
  const builds = branches.filter(b => b.name !== main && b.name !== 'gh-pages' && BUILD_BRANCH.test(b.name));
  const found = {win: null, linux: null};
  const add = f => { found.win = found.win || f.win; found.linux = found.linux || f.linux; };
  const seen = builds.map(b => b.name + ' ' + b.commit.sha).join();
  if (seen && seen === old.seen) add(old);
  else for (const b of builds) add(findBuilds((await api(base + '/git/trees/' + encodeURIComponent(b.name))).tree, b.name, '', old));
  if (!found.win && !found.linux) {
    const top = (await api(base + '/git/trees/' + encodeURIComponent(main))).tree;
    add(findBuilds(top, main, '', old));
    for (const t of top) if (!found.win && !found.linux && t.type === 'tree' && BUILD_FOLDER.test(t.path))
      add(findBuilds((await api(base + '/git/trees/' + t.sha)).tree, main, t.path, old));
  }
  return {name, web, ...found, seen, pushed: info.pushed_at};
}

async function check(games) {
  const repos = (await api('/users/' + OWNER + '/repos?per_page=100'))
    .filter(r => !r.fork && r.name.toLowerCase() !== (OWNER + '.github.io').toLowerCase());
  const next = {}, missed = [];
  await Promise.all(repos.map(async r => {
    try { next[r.name] = await readGame(r, games[r.name] || {}); }
    catch { if (games[r.name]) { next[r.name] = games[r.name]; missed.push(games[r.name].name); } else missed.push(r.name); }
  }));
  return {next, missed};
}

const wrap = s => esc(s).replace(/(\/\/|[_/](?=\w))/g, '$1<wbr>').replace('.github', '<wbr>.github');
const cell = (d, label) => `<td data-l="${label}">${d ? `<a href="${esc(d.url)}">${wrap(d.file || d.url)}</a>${d.run ? `<small>${esc(up(d.run))}</small>` : ''}` : ''}</td>`;
const picture = (repo, name) => { const src = 'images/' + encodeURIComponent(repo) + '.webp';
  return `<td class="pic"><a href="${src}"><img src="${src}" width="960" height="540" loading="lazy" alt="${esc(name)} main screen" data-spare="${esc(RAW + repo + '/HEAD/screenshots/title.jpg')}"></a></td>`; };
const rows = document.getElementById('rows'), list = document.getElementById('list'), status = document.getElementById('status');

function show(games, sure) {
  const all = Object.entries(games).filter(([, g]) => g.win || g.linux || g.web)
    .map(([repo, g]) => [repo, {...g, name: NAMES[repo] || g.name}])
    .sort((a, b) => a[1].name.localeCompare(b[1].name, 'en'));
  const link = sure ? direct : lasting;
  const page = repo => SITE + repo + '/';
  rows.innerHTML = all.map(([repo, g]) => `<tr>${picture(repo, g.name)}<th scope="row"><a href="${esc(HUB + repo)}">${esc(g.name)}</a></th>`
    + cell(g.win && link(repo, g.win), 'Windows') + cell(g.linux && link(repo, g.linux), 'Linux')
    + cell(g.web && {url: page(repo)}, 'Browser') + '</tr>').join('');
  const line = (label, repo, d) => { const l = lasting(repo, d); return `${label} (${l.run}): ${l.url}`; };
  list.textContent = 'Newest list: ' + SITE + '\n\n' + all.map(([repo, g]) => [g.name,
    g.web && 'Play in your browser: ' + page(repo),
    g.win && line('Windows', repo, g.win),
    g.linux && line('Linux', repo, g.linux)].filter(Boolean).join('\n')).join('\n\n')
    + '\n\nUnzip a download before you run it. If Windows warns about an unknown publisher, choose More info, then Run anyway.';
}

// No picture here: try the one in the game's own repository, then leave the space empty.
rows.addEventListener('error', e => {
  const img = e.target, spare = img.dataset.spare;
  if (!spare) return img.closest('.pic').replaceChildren();
  delete img.dataset.spare;
  img.src = img.parentElement.href = spare;
}, true);

const button = document.getElementById('copy');
button.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(list.textContent); button.textContent = 'Copied'; }
  catch { getSelection().selectAllChildren(list); button.textContent = 'Selected, now press Ctrl+C'; }
  setTimeout(() => button.textContent = 'Copy list', 2500);
});

let saved = null;
try { saved = JSON.parse(localStorage.getItem(STORE)); } catch {}
if (!saved || !saved.games || !saved.at) saved = null;
const when = t => new Date(t).toLocaleString([], {day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'});
const games = saved ? saved.games : START;

if (saved && Date.now() - saved.at < FRESH) {
  show(games, true);
  status.textContent = 'Checked against GitHub on ' + when(saved.at) + '.';
} else {
  show(games, false);
  check(games).then(({next, missed}) => {
    show(next, !missed.length);
    status.textContent = missed.length
      ? 'Checked against GitHub just now, but couldn’t read ' + missed.join(', ') + '. Try again in an hour.'
      : 'Checked against GitHub just now.';
    try { localStorage.setItem(STORE, JSON.stringify({at: missed.length ? 1 : Date.now(), games: next})); } catch {}
  }).catch(() => {
    status.textContent = 'Couldn’t reach GitHub just now, so this is the last list this page had. The links should still work.';
  });
}
}
