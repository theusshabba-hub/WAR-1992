'use strict';
/* =====================================================================
   ASSEMBLEIA MUNDIAL — jogo textual (1992 em diante)
   Site 100% estático (GitHub Pages) + Firebase Firestore como banco.
   Sem Firebase configurado, roda em modo local (apenas para testes).
   ===================================================================== */

/* ---------- Configuração do jogo ---------- */
const APP_VERSION = '6 (dados dos países)';
const MAX_TURNS = 25;
const N_INTERNAS = 10;
const N_EXTERNAS = 5;
const MAX_CHARS = 2000;
const ADMIN_USERS = ['mosca', 'vini', 'lucas', 'mathlos', 'toko'];
const ADMIN_PASS = '1234';

/* ---------- Países em 1º de janeiro de 1992 (código da bandeira|nome) ----------
   Para adicionar/remover um país basta editar esta lista.
   Códigos 'cs' e 'yu' têm bandeiras históricas desenhadas abaixo.            */
const COUNTRIES_RAW = `
af|Afeganistão
za|África do Sul
al|Albânia
de|Alemanha
ad|Andorra
ao|Angola
ag|Antígua e Barbuda
sa|Arábia Saudita
dz|Argélia
ar|Argentina
am|Armênia
au|Austrália
at|Áustria
az|Azerbaijão
bs|Bahamas
bh|Bahrein
bd|Bangladesh
bb|Barbados
by|Bielorrússia
be|Bélgica
bz|Belize
bj|Benim
bt|Butão
bo|Bolívia
ba|Bósnia e Herzegovina
bw|Botsuana
br|Brasil
bn|Brunei
bg|Bulgária
bf|Burkina Faso
bi|Burundi
cv|Cabo Verde
cm|Camarões
kh|Camboja
ca|Canadá
qa|Catar
kz|Cazaquistão
td|Chade
cl|Chile
cn|China
cy|Chipre
co|Colômbia
km|Comores
cg|Congo
kp|Coreia do Norte
kr|Coreia do Sul
ci|Costa do Marfim
cr|Costa Rica
hr|Croácia
cu|Cuba
dk|Dinamarca
dj|Djibuti
dm|Dominica
eg|Egito
sv|El Salvador
ae|Emirados Árabes Unidos
ec|Equador
si|Eslovênia
es|Espanha
us|Estados Unidos
ee|Estônia
et|Etiópia
fj|Fiji
ph|Filipinas
fi|Finlândia
fr|França
ga|Gabão
gm|Gâmbia
gh|Gana
ge|Geórgia
gd|Granada
gr|Grécia
gt|Guatemala
gy|Guiana
gn|Guiné
gq|Guiné Equatorial
gw|Guiné-Bissau
ht|Haiti
hn|Honduras
hu|Hungria
ye|Iêmen
mh|Ilhas Marshall
sb|Ilhas Salomão
in|Índia
id|Indonésia
ir|Irã
iq|Iraque
ie|Irlanda
is|Islândia
il|Israel
it|Itália
yu|Iugoslávia (Sérvia e Montenegro)
jm|Jamaica
jp|Japão
jo|Jordânia
ki|Kiribati
kw|Kuwait
la|Laos
ls|Lesoto
lv|Letônia
lb|Líbano
lr|Libéria
ly|Líbia
li|Liechtenstein
lt|Lituânia
lu|Luxemburgo
mk|Macedônia
mg|Madagascar
my|Malásia
mw|Malawi
mv|Maldivas
ml|Mali
mt|Malta
ma|Marrocos
mu|Maurício
mr|Mauritânia
mx|México
mm|Mianmar
fm|Micronésia
mz|Moçambique
md|Moldávia
mc|Mônaco
mn|Mongólia
na|Namíbia
nr|Nauru
np|Nepal
ni|Nicarágua
ne|Níger
ng|Nigéria
no|Noruega
nz|Nova Zelândia
om|Omã
nl|Países Baixos
ps|Palestina
pa|Panamá
pg|Papua-Nova Guiné
pk|Paquistão
py|Paraguai
pe|Peru
pl|Polônia
pt|Portugal
ke|Quênia
kg|Quirguistão
gb|Reino Unido
cf|República Centro-Africana
do|República Dominicana
ro|Romênia
rw|Ruanda
ru|Rússia
ws|Samoa
sm|San Marino
lc|Santa Lúcia
kn|São Cristóvão e Névis
st|São Tomé e Príncipe
vc|São Vicente e Granadinas
sc|Seicheles
sn|Senegal
sl|Serra Leoa
sg|Singapura
sy|Síria
so|Somália
lk|Sri Lanka
sz|Suazilândia
sd|Sudão
se|Suécia
ch|Suíça
sr|Suriname
tj|Tadjiquistão
th|Tailândia
tw|Taiwan
tz|Tanzânia
cs|Tchecoslováquia
tg|Togo
to|Tonga
tt|Trinidad e Tobago
tn|Tunísia
tm|Turcomenistão
tr|Turquia
tv|Tuvalu
ua|Ucrânia
ug|Uganda
uy|Uruguai
uz|Uzbequistão
vu|Vanuatu
va|Vaticano
ve|Venezuela
vn|Vietnã
cd|Zaire
zm|Zâmbia
zw|Zimbábue
`;

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base' });
const COUNTRIES = COUNTRIES_RAW.trim().split('\n')
  .map(l => { const [code, name] = l.split('|'); return { code: code.trim(), name: name.trim() }; })
  .sort((a, b) => collator.compare(a.name, b.name));
const BY_CODE = Object.fromEntries(COUNTRIES.map(c => [c.code, c]));

/* Bandeiras históricas (SVG embutido) */
const svgUri = s => 'data:image/svg+xml;utf8,' + encodeURIComponent(s);
const FLAG_OVERRIDE = {
  cs: svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 60"><rect width="90" height="30" fill="#fff"/><rect y="30" width="90" height="30" fill="#d7141a"/><path d="M0 0L45 30L0 60z" fill="#11457e"/></svg>'),
  yu: svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 60"><rect width="90" height="20" fill="#0c4076"/><rect y="20" width="90" height="20" fill="#fff"/><rect y="40" width="90" height="20" fill="#c6363c"/></svg>')
};
const flagSrc = (code, w = 80) => FLAG_OVERRIDE[code] || `https://flagcdn.com/w${w}/${code}.png`;

/* ---------- Utilidades ---------- */
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else e.setAttribute(k, v);
  }
  kids.flat(Infinity).forEach(c => {
    if (c == null || c === false) return;
    e.append(c.nodeType ? c : document.createTextNode(String(c)));
  });
  return e;
}
/* replaceChildren nativo não "achata" listas nem ignora null; aqui ele passa a aceitar os dois,
   igual ao h(). (Corrige o "[object HTMLDivElement]" nas listas.) */
const _nativeReplaceChildren = Element.prototype.replaceChildren;
Element.prototype.replaceChildren = function (...kids) {
  return _nativeReplaceChildren.apply(this, kids.flat(Infinity).filter(c => c != null && c !== false));
};

const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const fmtDate = ts => new Date(ts).toLocaleString('pt-BR');
const fmtNum = n => Number(n).toLocaleString('pt-BR');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const turnYears = n => [1992 + 2 * (n - 1), 1993 + 2 * (n - 1)];
const turnLabel = n => { const [a, b] = turnYears(n); return `Turno ${n} - ${a}/${b}`; };

function flagImg(code, small) {
  const c = BY_CODE[code];
  return h('img', {
    class: 'flag' + (small ? ' sm' : ''),
    src: flagSrc(code, 80),
    srcset: FLAG_OVERRIDE[code] ? null : `${flagSrc(code, 160)} 2x`,
    alt: c ? `Bandeira: ${c.name}` : '',
    loading: 'lazy',
    onerror: e => { e.target.style.visibility = 'hidden'; }
  });
}

function toast(msg) {
  const t = h('div', { class: 'toast', role: 'status' }, msg);
  document.body.append(t);
  setTimeout(() => t.remove(), 3500);
}

async function hashPass(pass, salt) {
  const str = `${salt}::${pass}`;
  if (window.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  // Plano B (página aberta fora de https/localhost)
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 'f' + (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

/* ---------- Camada de dados ---------- */
function makeFirebaseAdapter(cfg) {
  firebase.initializeApp(cfg);
  const fs = firebase.firestore();
  return {
    mode: 'firebase',
    async getDoc(c, id) { const s = await fs.collection(c).doc(id).get(); return s.exists ? s.data() : null; },
    async setDoc(c, id, d) { await fs.collection(c).doc(id).set(d, { merge: true }); },
    async deleteDoc(c, id) { await fs.collection(c).doc(id).delete(); },
    async query(c, f, v) {
      const s = await fs.collection(c).where(f, '==', v).get();
      return s.docs.map(d => ({ id: d.id, ...d.data() }));
    },
    onDoc(c, id, cb) { return fs.collection(c).doc(id).onSnapshot(s => cb(s.exists ? s.data() : null)); },
    onCol(c, cb, f, v) {
      let q = fs.collection(c);
      if (f) q = q.where(f, '==', v);
      return q.onSnapshot(s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))));
    },
    createIfAbsent(c, id, d) {
      return fs.runTransaction(async t => {
        const ref = fs.collection(c).doc(id);
        const s = await t.get(ref);
        if (s.exists) return false;
        t.set(ref, d);
        return true;
      });
    }
  };
}

function makeLocalAdapter() {
  const KEY = 'ag_localdb';
  const subs = new Set();
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const notify = () => subs.forEach(f => f());
  const save = d => { localStorage.setItem(KEY, JSON.stringify(d)); notify(); };
  window.addEventListener('storage', e => { if (e.key === KEY) notify(); });
  const list = (c, f, v) => Object.entries(load()[c] || {})
    .map(([id, d]) => ({ id, ...d })).filter(d => !f || d[f] === v);
  return {
    mode: 'local',
    async getDoc(c, id) { return (load()[c] || {})[id] || null; },
    async setDoc(c, id, d) {
      const db = load(); db[c] = db[c] || {};
      db[c][id] = { ...(db[c][id] || {}), ...d }; save(db);
    },
    async deleteDoc(c, id) { const db = load(); if (db[c]) delete db[c][id]; save(db); },
    async query(c, f, v) { return list(c, f, v); },
    onDoc(c, id, cb) {
      const f = () => cb((load()[c] || {})[id] || null);
      subs.add(f); setTimeout(f, 0); return () => subs.delete(f);
    },
    onCol(c, cb, f, v) {
      const fn = () => cb(list(c, f, v));
      subs.add(fn); setTimeout(fn, 0); return () => subs.delete(fn);
    },
    async createIfAbsent(c, id, d) {
      const db = load(); db[c] = db[c] || {};
      if (db[c][id]) return false;
      db[c][id] = d; save(db); return true;
    }
  };
}

/* ---------- Estado ---------- */
const S = {
  db: null, mode: 'local',
  session: null,            // {role:'admin',name} | {role:'player',countryId}
  players: [],
  currentTurn: 1,
  view: 'home',
  selCountry: null,
  viewTurn: 1,
  section: 'acoes',
  sub: 'meu',
  liveUnsub: null, countryUnsub: null, pubAll: {}, homeMode: 'cards', homeSort: null,
  refreshGrid: null, refreshTurnBar: null, refreshAdminPlayers: null, refreshAdminTurn: null
};

const myPlayer = () => S.session && S.session.role === 'player'
  ? S.players.find(p => p.countryId === S.session.countryId) : null;

function cleanupLive() { if (S.liveUnsub) { S.liveUnsub(); S.liveUnsub = null; } }
/* (cleanupCountry fica no bloco "Dados dos países") */
function persistSession() { localStorage.setItem('ag_session', JSON.stringify(S.session)); }
function logout() {
  S.session = null; localStorage.removeItem('ag_session'); go('home');
}
function go(view) { S.view = view; render(); }

/* ---------- Boot ---------- */
async function boot() {
  const cfg = window.FIREBASE_CONFIG;
  if (cfg && typeof firebase !== 'undefined') {
    try { S.db = makeFirebaseAdapter(cfg); S.mode = 'firebase'; }
    catch (e) { console.error(e); S.db = makeLocalAdapter(); S.mode = 'local'; }
  } else {
    S.db = makeLocalAdapter(); S.mode = 'local';
  }

  let firstPlayers; const ready = new Promise(r => { firstPlayers = r; });
  S.db.onCol('players', list => { S.players = list; onPlayersChanged(); firstPlayers(); });
  S.db.onDoc('meta', 'game', d => { S.currentTurn = (d && d.currentTurn) || 1; onTurnChanged(); });
  /* dados públicos (já arredondados) dos países, publicados pelos ADM */
  S.db.onDoc('cdata_public', 'all', d => { S.pubAll = (d && d.countries) || {}; if (S.view === 'home' && S.refreshGrid) S.refreshGrid(); });
  await Promise.race([ready, new Promise(r => setTimeout(r, 8000))]);

  try { S.session = JSON.parse(localStorage.getItem('ag_session')); } catch { S.session = null; }
  if (S.session && S.session.role === 'admin') S.view = 'admin';
  else if (S.session && S.session.role === 'player') { S.view = 'game'; S.viewTurn = S.currentTurn; }
  render();
}

function onPlayersChanged() {
  if (S.session && S.session.role === 'player' && S.players.length && !myPlayer()) {
    toast('Sua conta não foi encontrada. Faça login novamente.');
    logout(); return;
  }
  if (S.view === 'home' && S.refreshGrid) S.refreshGrid();
  if (S.view === 'admin' && S.refreshAdminPlayers) S.refreshAdminPlayers();
}

function onTurnChanged() {
  if (S.view === 'game') {
    if (S.viewTurn > S.currentTurn) { S.viewTurn = S.currentTurn; render(); }
    else if (S.refreshTurnBar) S.refreshTurnBar();
  }
  if (S.view === 'admin' && S.refreshAdminTurn) S.refreshAdminTurn();
}

/* ---------- Render raiz ---------- */
function render() {
  cleanupLive();
  cleanupCountry();
  S.refreshGrid = S.refreshTurnBar = S.refreshAdminPlayers = S.refreshAdminTurn = null;
  const views = { home: viewHome, login: viewLogin, register: viewRegister, game: viewGame, admin: viewAdmin };
  const app = document.getElementById('app');
  app.replaceChildren(
    header(),
    ...(S.mode === 'local' ? [h('div', { class: 'banner' },
      'Modo local de teste: os dados ficam só neste navegador. Configure o Firebase (veja o README) para jogar com outras pessoas.')] : []),
    h('main', { class: 'wrap' }, (views[S.view] || viewHome)()),
    h('footer', { style: 'text-align:center;color:#8A9AAA;font-size:.75rem;padding:1rem' }, `versão ${APP_VERSION}`)
  );
  window.scrollTo(0, 0);
}

function header() {
  const logo = h('span', { class: 'logo' });
  logo.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="none" stroke="#fff" stroke-width="2"/><ellipse cx="20" cy="20" rx="7" ry="17" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M3 20h34M6 11h28M6 29h28" stroke="#fff" stroke-width="1.6" fill="none"/></svg>';
  const chip = h('div', { class: 'userchip' });
  if (S.session && S.session.role === 'admin') {
    chip.append(h('span', { class: 'who' }, `ADM · ${cap(S.session.name)}`),
      h('button', { class: 'ghost', onclick: () => go('admin') }, 'Painel'),
      h('button', { class: 'ghost', onclick: logout }, 'Sair'));
  } else if (S.session && S.session.role === 'player') {
    const me = myPlayer();
    chip.append(h('span', { class: 'who' }, me ? [flagImg(me.countryId, true), `${me.countryName} · ${me.playerName}`] : 'Jogador'),
      h('button', { class: 'ghost', onclick: () => { S.viewTurn = S.currentTurn; go('game'); } }, 'Jogo'),
      h('button', { class: 'ghost', onclick: logout }, 'Sair'));
  } else {
    chip.append(h('button', { class: 'ghost', onclick: () => go('login') }, 'Entrar'));
  }
  return h('header', { class: 'top' },
    h('div', { class: 'brand', onclick: () => go('home') },
      logo,
      h('div', {}, h('strong', {}, 'Assembleia Mundial'), h('small', {}, 'Jogo textual · 1º de janeiro de 1992'))),
    chip);
}

function needLogin() {
  return h('div', { class: 'card' },
    h('p', {}, 'Você precisa entrar para ver esta página.'),
    h('button', { onclick: () => go('login') }, 'Ir para o login'));
}

/* ---------- HOME: lista de países ---------- */
function viewHome() {
  const stats = h('p', { class: 'stats' });
  const holder = h('div');
  const search = h('input', { type: 'search', class: 'search', placeholder: 'Buscar país…', 'aria-label': 'Buscar país', oninput: fill });
  const modes = h('div', { class: 'row' });
  S.homeMode = S.homeMode || 'cards';
  S.homeSort = S.homeSort || { key: 'name', dir: 1 };

  function pick(c, p, mine) {
    if (mine) { S.viewTurn = S.currentTurn; go('game'); return; }
    if (S.session) { toast('Você já está conectado. Saia da conta para escolher outro país.'); return; }
    S.selCountry = c.code; go('register');
  }

  function drawModes() {
    modes.replaceChildren(...[['cards', 'Cartões'], ['table', 'Tabela com dados']].map(([k, label]) => h('button', {
      type: 'button', class: S.homeMode === k ? '' : 'secondary',
      onclick: () => { S.homeMode = k; drawModes(); fill(); }
    }, label)));
  }

  function fill() {
    const q = norm(search.value.trim());
    const claimed = new Map(S.players.map(p => [p.countryId, p]));
    stats.textContent = `${claimed.size} de ${COUNTRIES.length} países já escolhidos`;
    const list = COUNTRIES.filter(c => !q || norm(c.name).includes(q));
    if (S.homeMode === 'table') { holder.replaceChildren(homeTable(list, claimed, pick, fill)); return; }
    holder.replaceChildren(h('div', { class: 'grid' }, list.map(c => {
      const p = claimed.get(c.code);
      const mine = S.session && S.session.role === 'player' && S.session.countryId === c.code;
      const line = pubLine(c.code);
      return h('button', {
        type: 'button',
        class: 'country' + (p ? ' taken' : '') + (mine ? ' mine' : ''),
        disabled: !!p && !mine,
        onclick: () => pick(c, p, mine)
      },
        flagImg(c.code),
        h('span', { class: 'info' },
          h('strong', {}, c.name),
          h('span', {}, p ? `Escolhido por ${p.playerName}` : 'Disponível'),
          line ? h('small', { class: 'cstats' }, line) : null));
    })));
  }
  S.refreshGrid = fill;
  drawModes();
  fill();

  const actions = h('div', { class: 'actions' });
  if (!S.session) {
    actions.append(h('button', { class: 'big secondary', onclick: () => go('login') }, 'Entrar'),
      h('span', { style: 'align-self:center' }, 'ou escolha um país disponível abaixo para criar sua conta.'));
  } else if (S.session.role === 'player') {
    actions.append(h('button', { class: 'big secondary', onclick: () => { S.viewTurn = S.currentTurn; go('game'); } }, 'Ir para o meu jogo'));
  } else {
    actions.append(h('button', { class: 'big secondary', onclick: () => go('admin') }, 'Abrir painel do ADM'));
  }

  return h('div', {},
    h('section', { class: 'hero' },
      h('h1', {}, 'O mundo em 1º de janeiro de 1992'),
      h('p', {}, 'A União Soviética foi dissolvida e uma nova ordem mundial começa. Escolha uma nação, escreva as ações do seu governo e dispute o rumo da história — turno a turno, de 1992 a 2041.'),
      actions),
    h('div', { class: 'toolbar' }, stats, modes, search),
    holder);
}

/* ---------- LOGIN ---------- */
function viewLogin() {
  const err = h('p', { class: 'error', role: 'alert' });
  const id = h('input', { type: 'text', required: true, autocomplete: 'username', placeholder: 'E-mail ou nome de usuário' });
  const pw = h('input', { type: 'password', required: true, autocomplete: 'current-password' });
  const btn = h('button', { type: 'submit' }, 'Entrar');
  const form = h('form', {
    class: 'card form',
    onsubmit: async e => {
      e.preventDefault(); err.textContent = ''; btn.disabled = true;
      try { await doLogin(id.value.trim(), pw.value); }
      catch (ex) { err.textContent = ex.message || 'Erro ao entrar.'; btn.disabled = false; }
    }
  },
    h('h2', {}, 'Entrar'),
    h('label', {}, 'E-mail, nome do jogador ou usuário ADM', id),
    h('label', {}, 'Senha', pw),
    err, btn,
    h('p', { class: 'muted' }, 'Ainda não tem país? ', h('a', { href: '#', onclick: e => { e.preventDefault(); go('home'); } }, 'Escolha um na lista.')));
  return form;
}

async function doLogin(ident, pass) {
  if (!ident) throw new Error('Informe seu e-mail ou usuário.');
  const low = ident.toLowerCase();
  if (ADMIN_USERS.includes(low)) {
    if (pass !== ADMIN_PASS) throw new Error('Senha incorreta.');
    S.session = { role: 'admin', name: low }; persistSession(); go('admin'); return;
  }
  const found = (await S.db.query('players', 'emailLower', low))[0]
    || (await S.db.query('players', 'nameLower', low))[0];
  if (!found) throw new Error('Jogador não encontrado.');
  const hash = await hashPass(pass, found.emailLower);
  if (hash !== found.passHash) throw new Error('Senha incorreta.');
  S.session = { role: 'player', countryId: found.countryId }; persistSession();
  S.viewTurn = S.currentTurn; go('game');
}

/* ---------- CADASTRO DE PLAYER ---------- */
function viewRegister() {
  const c = BY_CODE[S.selCountry];
  if (!c) { setTimeout(() => go('home'), 0); return h('div'); }
  const err = h('p', { class: 'error', role: 'alert' });
  const name = h('input', { type: 'text', required: true, maxlength: 40, autocomplete: 'nickname' });
  const email = h('input', { type: 'email', required: true, autocomplete: 'email' });
  const pw = h('input', { type: 'password', required: true, minlength: 4, autocomplete: 'new-password' });
  const pw2 = h('input', { type: 'password', required: true, minlength: 4, autocomplete: 'new-password' });
  const btn = h('button', { type: 'submit' }, 'Criar conta e assumir o país');

  const form = h('form', {
    class: 'card form',
    onsubmit: async e => {
      e.preventDefault(); err.textContent = ''; btn.disabled = true;
      try {
        const nm = name.value.trim(), em = email.value.trim();
        const nameL = nm.toLowerCase(), emailL = em.toLowerCase();
        if (nm.length < 2) throw new Error('Informe o nome do jogador.');
        if (!/^\S+@\S+\.\S+$/.test(em)) throw new Error('E-mail inválido.');
        if (pw.value.length < 4) throw new Error('A senha precisa ter ao menos 4 caracteres.');
        if (pw.value !== pw2.value) throw new Error('As senhas não conferem.');
        if (ADMIN_USERS.includes(nameL)) throw new Error('Este nome é reservado.');
        const [byEmail, byName] = await Promise.all([
          S.db.query('players', 'emailLower', emailL), S.db.query('players', 'nameLower', nameL)]);
        if (byEmail.length) throw new Error('Este e-mail já está sendo usado por outro país.');
        if (byName.length) throw new Error('Este nome de jogador já está em uso.');
        const doc = {
          countryId: c.code, countryName: c.name,
          playerName: nm, nameLower: nameL, email: em, emailLower: emailL,
          passHash: await hashPass(pw.value, emailL), createdAt: Date.now()
        };
        const ok = await S.db.createIfAbsent('players', c.code, doc);
        if (!ok) throw new Error('Este país acabou de ser escolhido por outro jogador. Escolha outro.');
        if (!S.players.some(p => p.countryId === c.code)) S.players.push({ id: c.code, ...doc });
        S.session = { role: 'player', countryId: c.code }; persistSession();
        S.viewTurn = S.currentTurn; toast(`Bem-vindo(a)! Você assumiu ${c.name}.`); go('game');
      } catch (ex) { err.textContent = ex.message || 'Erro ao criar a conta.'; btn.disabled = false; }
    }
  },
    h('h2', {}, 'Assumir país'),
    h('div', { class: 'country', style: 'cursor:default' }, flagImg(c.code),
      h('span', { class: 'info' }, h('strong', {}, c.name), h('span', {}, 'País selecionado'))),
    h('button', { type: 'button', class: 'secondary', onclick: () => go('home') }, 'Trocar de país'),
    h('label', {}, 'Nome do jogador', name),
    h('label', {}, 'E-mail', email),
    h('label', {}, 'Senha', pw),
    h('label', {}, 'Repita a senha', pw2),
    err, btn,
    h('p', { class: 'muted' }, 'Depois de criada, somente este e-mail/nome poderá entrar com este país.'));
  return form;
}

/* ---------- JOGO (PLAYER) ---------- */
function viewGame() {
  if (!S.session || S.session.role !== 'player') return needLogin();
  const me = myPlayer();
  if (!me) return h('p', { class: 'boot' }, 'Carregando…');
  if (!S.viewTurn || S.viewTurn > S.currentTurn) S.viewTurn = S.currentTurn;

  const turnBar = h('div', { class: 'turnbar', role: 'tablist', 'aria-label': 'Turnos' });
  const head = h('div', { class: 'pagehead' });
  const tabs = h('div', { class: 'tabs' });
  const content = h('div', { class: 'content' });

  function drawBar() {
    turnBar.replaceChildren(...Array.from({ length: MAX_TURNS }, (_, i) => i + 1).map(n => {
      const [a, b] = turnYears(n);
      return h('button', {
        type: 'button',
        class: 'turn' + (n === S.viewTurn ? ' active' : '') + (n === S.currentTurn ? ' now' : ''),
        disabled: n > S.currentTurn,
        title: n > S.currentTurn ? 'Turno ainda não liberado pelo ADM' : turnLabel(n),
        onclick: () => { S.viewTurn = n; S.sub = 'meu'; drawBar(); drawHead(); drawContent(); }
      }, h('span', {}, `Turno ${n}`), h('small', {}, `${a}/${b}`));
    }));
    const act = turnBar.querySelector('.active');
    if (act) act.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  function drawHead() {
    head.replaceChildren(
      h('h2', {}, turnLabel(S.viewTurn)),
      S.viewTurn === S.currentTurn ? h('span', { class: 'badge' }, 'Turno atual') : h('span', { class: 'badge off' }, 'Turno encerrado'));
  }
  function drawTabs() {
    const items = [['acoes', '1 · Ações'], ['noticias', '2 · Notícias'], ['guerras', '3 · Guerras']];
    tabs.replaceChildren(...items.map(([k, label]) => h('button', {
      type: 'button', class: S.section === k ? 'active' : '',
      onclick: () => { S.section = k; drawTabs(); drawContent(); }
    }, label)));
  }
  function drawContent() {
    cleanupLive();
    if (S.section === 'acoes') renderAcoes(content, me);
    else if (S.section === 'noticias') renderTexto(content, 'news', 'Notícias', 'Nenhuma notícia publicada neste turno ainda.');
    else renderTexto(content, 'wars', 'Guerras', 'Nenhuma guerra registrada neste turno ainda.');
  }

  S.refreshTurnBar = () => { drawBar(); drawHead(); };
  drawBar(); drawHead(); drawTabs(); drawContent();
  return h('div', {}, countryBox(me), turnBar, head, tabs, content);
}

/* --- Aba AÇÕES --- */
function renderAcoes(container, me) {
  const subs = [['meu', 'Meu turno'], ['enviadas', 'Ações enviadas'], ['resultado', 'Resultado']];
  const subbar = h('div', { class: 'tabs sub' });
  const body = h('div');
  container.replaceChildren(subbar, body);

  function drawSub() {
    cleanupLive();
    subbar.replaceChildren(...subs.map(([k, label]) => h('button', {
      type: 'button', class: S.sub === k ? 'active' : '',
      onclick: () => { S.sub = k; drawSub(); }
    }, label)));
    if (S.sub === 'meu') meuTurno(body, me, drawSub);
    else if (S.sub === 'enviadas') listaEnviadas(body);
    else resultado(body, me);
  }
  drawSub();
}

async function meuTurno(body, me, redraw) {
  body.replaceChildren(h('p', { class: 'muted' }, 'Carregando…'));
  const turn = S.viewTurn;
  const sent = await S.db.getDoc('actions', `${turn}_${me.countryId}`);
  if (turn !== S.viewTurn || S.sub !== 'meu') return; // usuário navegou enquanto carregava
  if (sent) {
    body.replaceChildren(
      h('div', { class: 'notice ok' }, `Turno enviado em ${fmtDate(sent.submittedAt)}. As ações já estão visíveis para os outros jogadores na aba "Ações enviadas".`),
      sheet(sent));
    return;
  }
  if (turn !== S.currentTurn) {
    body.replaceChildren(h('div', { class: 'notice' }, 'Você não enviou ações neste turno.'));
    return;
  }
  body.replaceChildren(buildForm(me, turn, redraw));
}

function buildForm(me, turn, redraw) {
  const key = `ag_draft_${turn}_${me.countryId}`;
  let draft = {};
  try { draft = JSON.parse(localStorage.getItem(key)) || {}; } catch { draft = {}; }
  const refs = { internal: [], external: [] };
  const status = h('span', { class: 'status' }, 'Seu rascunho é salvo automaticamente neste navegador.');
  const msg = h('p', { class: 'error', role: 'alert' });
  let timer;

  const collect = () => ({
    internal: refs.internal.map(r => r.get()),
    external: refs.external.map(r => r.get())
  });
  const saveDraft = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try { localStorage.setItem(key, JSON.stringify(collect())); status.textContent = 'Rascunho salvo neste navegador.'; } catch { /* sem espaço */ }
    }, 400);
  };

  function block(kind, i) {
    const d = (draft[kind] || [])[i] || {};
    const t = h('input', { type: 'text', maxlength: 120, placeholder: 'Título da ação', 'aria-label': `Título da ação ${i + 1}`, oninput: saveDraft });
    t.value = d.title || '';
    const cn = h('span', { class: 'count' });
    const x = h('textarea', {
      maxlength: MAX_CHARS, rows: 6, 'aria-label': `Texto da ação ${i + 1}`,
      placeholder: `Descreva a ação (até ${MAX_CHARS} caracteres)`,
      oninput: () => { cnt(); saveDraft(); }
    });
    x.value = d.text || '';
    const cnt = () => {
      cn.textContent = `${x.value.length}/${MAX_CHARS}`;
      cn.classList.toggle('warn', x.value.length > MAX_CHARS - 100);
    };
    cnt();
    const b = h('input', { type: 'number', min: 0, step: 'any', inputmode: 'decimal', placeholder: '0', 'aria-label': `Orçamento da ação ${i + 1}`, oninput: saveDraft });
    b.value = d.budget == null ? '' : d.budget;
    refs[kind].push({
      get: () => ({ title: t.value.trim(), text: x.value.trim(), budget: b.value === '' ? null : Number(b.value) })
    });
    return h('div', { class: 'act-form' },
      h('div', { class: 'act-head' }, h('span', { class: 'num' }, `${i + 1}-`), t),
      x,
      h('div', { class: 'act-foot' }, cn, h('label', { class: 'budget-label' }, 'ORÇAMENTO: ', b)));
  }

  const btn = h('button', { type: 'button', class: 'big' }, 'Enviar turno');
  btn.addEventListener('click', async () => {
    msg.textContent = '';
    const data = collect();
    const filled = [...data.internal, ...data.external].filter(a => a.title || a.text || a.budget != null);
    if (!filled.length) { msg.textContent = 'Preencha ao menos uma ação antes de enviar.'; return; }
    if (filled.some(a => !a.title)) { msg.textContent = 'Toda ação preenchida precisa de um título.'; return; }
    if (filled.some(a => a.budget != null && (!isFinite(a.budget) || a.budget < 0))) {
      msg.textContent = 'O orçamento precisa ser um número maior ou igual a zero.'; return;
    }
    if (turn !== S.currentTurn) { msg.textContent = 'O ADM já avançou o turno; não é mais possível enviar este.'; return; }
    if (!confirm('Enviar o turno?\n\nDepois de enviado ele não poderá mais ser editado e ficará visível para os outros jogadores.')) return;
    btn.disabled = true;
    try {
      const id = `${turn}_${me.countryId}`;
      if (await S.db.getDoc('actions', id)) throw new Error('Este turno já foi enviado.');
      await S.db.setDoc('actions', id, {
        turn, countryId: me.countryId, countryName: me.countryName, playerName: me.playerName,
        internal: data.internal, external: data.external, submittedAt: Date.now()
      });
      try { localStorage.removeItem(key); } catch { /* ignore */ }
      toast('Turno enviado com sucesso!');
      redraw();
    } catch (ex) { msg.textContent = ex.message || 'Falha ao enviar. Tente novamente.'; btn.disabled = false; }
  });

  return h('div', {},
    h('div', { class: 'sheet-head' }, flagImg(me.countryId), h('h3', {}, me.countryName)),
    h('div', { class: 'section-bar' }, 'AÇÕES INTERNAS'),
    Array.from({ length: N_INTERNAS }, (_, i) => block('internal', i)),
    h('div', { class: 'section-bar' }, 'AÇÕES EXTERNAS'),
    Array.from({ length: N_EXTERNAS }, (_, i) => block('external', i)),
    h('div', { class: 'submitbar' }, btn, status),
    msg);
}

/* Leitura de um turno enviado */
function sheet(doc) {
  const part = (title, list) => {
    const items = (list || []).map((a, i) => ({ ...a, n: i + 1 }))
      .filter(a => a.title || a.text || (a.budget != null && a.budget !== ''));
    return h('section', {},
      h('h4', { class: 'part-title' }, title),
      items.length ? items.map(a => h('article', { class: 'act' },
        h('h5', {}, `${a.n}- ${a.title || '(sem título)'}`),
        h('p', { class: 'prewrap' }, a.text || ''),
        h('p', { class: 'budget' }, 'ORÇAMENTO: ', h('b', {}, a.budget == null || a.budget === '' ? '—' : fmtNum(a.budget)))))
        : h('p', { class: 'muted' }, 'Nenhuma ação.'));
  };
  return h('div', { class: 'sheet' },
    h('h3', { class: 'sheet-country' }, flagImg(doc.countryId), doc.countryName),
    part('AÇÕES INTERNAS', doc.internal),
    part('AÇÕES EXTERNAS', doc.external));
}

function listaEnviadas(body) {
  const turn = S.viewTurn;
  const opened = new Set();
  body.replaceChildren(h('p', { class: 'muted' }, 'Carregando…'));
  S.liveUnsub = S.db.onCol('actions', list => {
    list = list.slice().sort((a, b) => collator.compare(a.countryName || '', b.countryName || ''));
    body.replaceChildren(
      h('p', { class: 'stats' }, `${list.length} de ${S.players.length} países já enviaram o turno.`),
      ...(list.length ? list.map(d => {
        const det =h('details', { class: 'sent', open: opened.has(d.countryId) },
          h('summary', {}, flagImg(d.countryId, true), h('strong', {}, d.countryName),
            h('span', { class: 'meta' }, `${d.playerName} · ${fmtDate(d.submittedAt)}`)),
          h('div', { class: 'inner' }, sheet(d)));
        det.addEventListener('toggle', () => { det.open ? opened.add(d.countryId) : opened.delete(d.countryId); });
        return det;
      }) : [h('div', { class: 'notice' }, 'Nenhum país enviou ações neste turno ainda.')]));
  }, 'turn', turn);
}

/* Campos das tabelas preenchidas pelo ADM (chave interna, rótulo) */
const STAT_FIELDS = [
  ['pib', 'PIB'], ['tecnologia', 'TECNOLOGIA'], ['estabilidade', 'ESTABILIDADE'],
  ['tec_veiculos', 'TECNOLOGIA DE VEÍCULOS'], ['tec_militar', 'TECNOLOGIA MILITAR'],
  ['tec_aeronautica', 'TECNOLOGIA AERONÁUTICA'], ['tec_naval', 'TECNOLOGIA NAVAL'],
  ['burocracia', 'BUROCRACIA'], ['urbanizacao', 'URBANIZAÇÃO'], ['populacao', 'POPULAÇÃO']
];
const PROD_FIELDS = [
  ['exercito', 'Exército'], ['veiculos', 'Veículos'], ['marinha', 'Marinha'],
  ['aeronautica', 'Aeronáutica'], ['arsenal', 'Arsenal especial']
];
const MAX_RESULT_CHARS = 300;

/* Quem julgou: o primeiro ADM e, se outro editou depois, o autor da última edição */
function judgeCredit(r) {
  const by = r.judgedBy ? cap(r.judgedBy) : 'ADM';
  const first = r.firstJudgedBy ? cap(r.firstJudgedBy) : by;
  return first !== by ? `${first} (editado por ${by})` : by;
}

function dataTable(title, fields, values) {
  return h('section', {},
    h('h4', { class: 'part-title' }, title),
    h('dl', { class: 'stats-list' }, fields.map(([k, label]) => [
      h('dt', {}, `${label}:`),
      h('dd', { class: 'prewrap' }, (values && values[k]) || '—')
    ])));
}

/* Turno enviado + julgamento do ADM (visão do player) */
function resultSheet(res, act) {
  act = act || { internal: [], external: [] };
  const part = (title, list, key) => {
    const verdicts = (res.actions || {})[key] || [];
    const items = (list || []).map((a, i) => ({ ...a, n: i + 1, j: verdicts[i] || {} }))
      .filter(a => a.title || a.text || (a.budget != null && a.budget !== ''));
    return h('section', {},
      h('h4', { class: 'part-title' }, title),
      items.length ? items.map(a => h('article', { class: 'act' },
        h('h5', {}, `${a.n}- ${a.title || '(sem título)'}`),
        h('p', { class: 'prewrap' }, a.text || ''),
        h('p', { class: 'budget' }, 'ORÇAMENTO: ', h('b', {}, a.budget == null || a.budget === '' ? '—' : fmtNum(a.budget))),
        h('div', { class: 'verdict' },
          h('p', {}, 'Dado: ', h('b', {}, a.j.dado == null ? '—' : a.j.dado)),
          h('p', { class: 'prewrap' }, 'Resultado: ', a.j.resultado || '—'))))
        : h('p', { class: 'muted' }, 'Nenhuma ação.'));
  };
  return h('div', { class: 'sheet' },
    h('h3', { class: 'sheet-country' }, flagImg(res.countryId), res.countryName),
    part('AÇÕES INTERNAS', act.internal, 'internal'),
    part('AÇÕES EXTERNAS', act.external, 'external'),
    dataTable('RESULTADOS DE ESTATÍSTICA DO PAÍS', STAT_FIELDS, res.stats),
    dataTable('RESULTADOS DE PRODUÇÕES', PROD_FIELDS, res.prod));
}

function resultado(body, me) {
  const turn = S.viewTurn;
  const id = `${turn}_${me.countryId}`;
  body.replaceChildren(h('p', { class: 'muted' }, 'Carregando…'));
  S.liveUnsub = S.db.onDoc('results', id, d => {
    if (!d || !d.judgedAt) {
      body.replaceChildren(h('div', { class: 'card' },
        h('h3', {}, `Resultado — ${turnLabel(turn)}`),
        h('p', { class: 'muted' }, 'Aguardando o julgamento do ADM. Somente você pode ver o resultado do seu país.')));
      return;
    }
    S.db.getDoc('actions', id).then(act => {
      if (turn !== S.viewTurn || S.sub !== 'resultado') return; // usuário já navegou
      body.replaceChildren(
        h('div', { class: 'notice ok' }, `Julgado por ${judgeCredit(d)} em ${fmtDate(d.judgedAt)}.`),
        resultSheet(d, act));
    });
  });
}

/* --- Abas NOTÍCIAS e GUERRAS (somente leitura para o player) --- */
function renderTexto(container, col, titulo, vazio) {
  const turn = S.viewTurn;
  const itemsCol = col === 'news' ? 'news_items' : 'war_items';
  container.replaceChildren(h('p', { class: 'muted' }, 'Carregando…'));
  let legacy = null, items = [];
  const draw = () => {
    const sorted = items.slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    const entries = [];
    if (legacy && legacy.text) entries.push(h('article', { class: 'act' }, h('p', { class: 'prewrap textpage' }, legacy.text)));
    sorted.forEach(it => entries.push(h('article', { class: 'act' },
      h('h5', {}, it.title || titulo),
      h('p', { class: 'prewrap textpage' }, it.text || ''),
      h('p', { class: 'muted', style: 'font-size:.8rem;margin:0' }, fmtDate(it.createdAt)))));
    container.replaceChildren(h('div', { class: 'card' },
      h('h3', {}, `${titulo} — ${turnLabel(turn)}`),
      entries.length ? entries : h('p', { class: 'muted' }, vazio)));
  };
  const u1 = S.db.onDoc(col, String(turn), d => { legacy = d; draw(); });
  const u2 = S.db.onCol(itemsCol, l => { items = l; draw(); }, 'turn', turn);
  S.liveUnsub = () => { u1(); u2(); };
}

/* ---------- PAINEL DO ADM (versão inicial) ----------
   Já inclui: troca de turno, edição de Notícias/Guerras e lista de jogadores.
   A aba "Turnos enviados" faz o julgamento (dados, resultados e tabelas).   */
function viewAdmin() {
  if (!S.session || S.session.role !== 'admin') return needLogin();
  S.adminTab = S.adminTab || 'painel';
  const tabs = h('div', { class: 'tabs' });
  const content = h('div');
  function draw() {
    cleanupLive();
    S.refreshAdminPlayers = S.refreshAdminTurn = null;
    tabs.replaceChildren(...[['painel', 'Painel'], ['julgar', 'Turnos enviados'], ['dados', 'Dados dos países'], ['noticias', 'Notícias e Guerras'], ['contas', 'Contas']].map(([k, label]) => h('button', {
      type: 'button', class: S.adminTab === k ? 'active' : '',
      onclick: () => { S.adminTab = k; draw(); }
    }, label)));
    const pages = { julgar: adminJudge, dados: adminCountries, noticias: adminNews, contas: adminAccounts };
    content.replaceChildren(pages[S.adminTab] ? pages[S.adminTab]() : adminPanel());
  }
  draw();
  return h('div', {},
    h('div', { class: 'pagehead' }, h('h2', {}, 'Painel do ADM'),
      h('span', { class: 'badge' }, `Logado como ${cap(S.session.name)}`)),
    tabs, content);
}

/* ---------- ADM: Turnos enviados e julgamento ---------- */
function adminJudge() {
  const sel = h('select', { 'aria-label': 'Turno' },
    Array.from({ length: MAX_TURNS }, (_, i) => h('option', { value: i + 1 }, turnLabel(i + 1))));
  S.adminTurn = S.adminTurn || S.currentTurn;
  sel.value = S.adminTurn;
  const area = h('div');
  let sent = [], results = new Map(), current = null, loaded = false;

  function drawList() {
    if (current) return; // formulário aberto: não redesenhar
    if (!loaded) { area.replaceChildren(h('p', { class: 'muted' }, 'Carregando…')); return; }
    const list = sent.slice().sort((a, b) => collator.compare(a.countryName || '', b.countryName || ''));
    const judged = list.filter(d => results.get(d.countryId) && results.get(d.countryId).judgedAt).length;
    area.replaceChildren(
      h('p', { class: 'stats' }, `${list.length} de ${S.players.length} países enviaram · ${judged} julgados`),
      ...(list.length ? list.map(d => {
        const r = results.get(d.countryId);
        const done = !!(r && r.judgedAt);
        return h('div', { class: 'card judge-row' },
          flagImg(d.countryId, true),
          h('strong', {}, d.countryName),
          h('span', { class: 'muted' },
            `${d.playerName} · enviado em ${fmtDate(d.submittedAt)}`,
            done ? ` · julgado por ${judgeCredit(r)} em ${fmtDate(r.judgedAt)}` : ''),
          h('span', { class: 'badge' + (done ? '' : ' off') }, done ? 'Julgado' : 'Pendente'),
          h('div', { class: 'row' },
            h('button', { type: 'button', onclick: () => openJudge(d) }, done ? 'Editar julgamento' : 'Julgar'),
            done ? h('button', { type: 'button', class: 'danger', onclick: () => delJudgment(d) }, 'Excluir julgamento') : null,
            h('button', { type: 'button', class: 'danger', onclick: () => delTurn(d) }, 'Excluir turno')));
      }) : [h('div', { class: 'notice' }, 'Nenhum país enviou ações neste turno ainda.')]));
  }

  async function delJudgment(d) {
    if (!confirm(`Excluir o JULGAMENTO de ${d.countryName} (${turnLabel(d.turn)})?\n\nO turno enviado pelo jogador continua guardado; só o julgamento (dados, resultados e tabelas) será apagado e o jogador deixa de vê-lo.`)) return;
    try {
      await S.db.deleteDoc('results', `${d.turn}_${d.countryId}`);
      try { localStorage.removeItem(`ag_jdraft_${d.turn}_${d.countryId}`); } catch { /* ignore */ }
      toast('Julgamento excluído.');
    } catch (e) { toast('Falha ao excluir o julgamento.'); }
  }

  async function delTurn(d) {
    const aviso = d.turn !== S.currentTurn
      ? `\n\nAtenção: este não é o turno atual (${turnLabel(S.currentTurn)}). O jogador só conseguirá enviar de novo se você voltar o turno atual para ${turnLabel(d.turn)}.`
      : '\n\nO jogador poderá escrever e enviar o turno novamente.';
    if (!confirm(`Excluir o TURNO de ${d.countryName} (${turnLabel(d.turn)})?\n\nAs ações enviadas e o julgamento deste país neste turno serão apagados. Isso não pode ser desfeito.${aviso}`)) return;
    try {
      await S.db.deleteDoc('actions', `${d.turn}_${d.countryId}`);
      await S.db.deleteDoc('results', `${d.turn}_${d.countryId}`);
      try { localStorage.removeItem(`ag_jdraft_${d.turn}_${d.countryId}`); } catch { /* ignore */ }
      toast('Turno excluído.');
    } catch (e) { toast('Falha ao excluir o turno.'); }
  }

  function openJudge(d) {
    current = d;
    area.replaceChildren(judgeForm(d, results.get(d.countryId) || null, () => { current = null; drawList(); }));
    window.scrollTo(0, 0);
  }

  function subscribe() {
    cleanupLive();
    sent = []; results = new Map(); current = null; loaded = false;
    const turn = Number(sel.value);
    const u1 = S.db.onCol('actions', l => { sent = l; loaded = true; drawList(); }, 'turn', turn);
    const u2 = S.db.onCol('results', l => { results = new Map(l.map(r => [r.countryId, r])); drawList(); }, 'turn', turn);
    S.liveUnsub = () => { u1(); u2(); };
    drawList();
  }
  sel.addEventListener('change', () => { S.adminTurn = Number(sel.value); subscribe(); });
  subscribe();

  return h('div', {},
    h('div', { class: 'card' }, h('label', { class: 'row' }, 'Turno: ', sel),
      h('p', { class: 'muted', style: 'margin:.5rem 0 0' }, 'Os jogadores só veem o resultado depois que você clicar em "Enviar julgamentos".')),
    area);
}

function judgeForm(doc, prev, back) {
  const key = `ag_jdraft_${doc.turn}_${doc.countryId}`;
  let init = prev || {}, usedDraft = false;
  try {
    const dr = JSON.parse(localStorage.getItem(key));
    if (dr) { init = dr; usedDraft = true; }
  } catch { /* sem rascunho */ }

  const refs = { internal: {}, external: {}, stats: {}, prod: {} };
  const status = h('span', { class: 'status' }, 'O rascunho é salvo automaticamente neste navegador.');
  const msg = h('p', { class: 'error', role: 'alert' });
  let timer;

  const build = (kind, n) => Array.from({ length: n }, (_, i) =>
    refs[kind][i] ? refs[kind][i].get() : { dado: null, resultado: '' });
  const collect = () => ({
    actions: { internal: build('internal', N_INTERNAS), external: build('external', N_EXTERNAS) },
    stats: Object.fromEntries(STAT_FIELDS.map(([k]) => [k, refs.stats[k].value.trim()])),
    prod: Object.fromEntries(PROD_FIELDS.map(([k]) => [k, refs.prod[k].value.trim()]))
  });
  const saveDraft = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try { localStorage.setItem(key, JSON.stringify(collect())); status.textContent = 'Rascunho salvo neste navegador.'; } catch { /* sem espaço */ }
    }, 400);
  };

  function block(kind, i, a) {
    const p = ((init.actions || {})[kind] || [])[i] || {};
    const dado = h('select', { 'aria-label': `Dado da ação ${i + 1}`, onchange: saveDraft },
      h('option', { value: '' }, '—'),
      Array.from({ length: 12 }, (_, k) => h('option', { value: k + 1 }, k + 1)));
    dado.value = p.dado == null ? '' : String(p.dado);
    const cn = h('span', { class: 'count' });
    const res = h('textarea', {
      maxlength: MAX_RESULT_CHARS, rows: 3, 'aria-label': `Resultado da ação ${i + 1}`,
      placeholder: `Breve descrição do resultado (até ${MAX_RESULT_CHARS} caracteres)`,
      oninput: () => { cnt(); saveDraft(); }
    });
    res.value = p.resultado || '';
    const cnt = () => {
      cn.textContent = `${res.value.length}/${MAX_RESULT_CHARS}`;
      cn.classList.toggle('warn', res.value.length > MAX_RESULT_CHARS - 30);
    };
    cnt();
    refs[kind][i] = {
      get: () => ({ dado: dado.value === '' ? null : Number(dado.value), resultado: res.value.trim() })
    };
    return h('article', { class: 'act' },
      h('h5', {}, `${i + 1}- ${a.title || '(sem título)'}`),
      h('p', { class: 'prewrap' }, a.text || ''),
      h('p', { class: 'budget' }, 'ORÇAMENTO: ', h('b', {}, a.budget == null || a.budget === '' ? '—' : fmtNum(a.budget))),
      h('div', { class: 'judge-box' },
        h('label', { class: 'row' }, h('b', {}, 'Dado (1 a 12):'), dado),
        h('label', {}, h('b', {}, 'Resultado:'), res),
        cn));
  }

  const part = (title, kind) => {
    const items = (doc[kind] || []).map((a, i) => ({ a, i }))
      .filter(({ a }) => a.title || a.text || (a.budget != null && a.budget !== ''));
    return h('section', {},
      h('h4', { class: 'part-title' }, title),
      items.length ? items.map(({ a, i }) => block(kind, i, a)) : h('p', { class: 'muted' }, 'Nenhuma ação.'));
  };

  const fieldsBlock = (title, fields, group, multiline) => h('section', {},
    h('h4', { class: 'part-title' }, title),
    h('div', { class: 'judge-fields' }, fields.map(([k, label]) => {
      const el = multiline
        ? h('textarea', { rows: 2, maxlength: 600, oninput: saveDraft })
        : h('input', { type: 'text', maxlength: 120, oninput: saveDraft });
      el.value = (init[group] || {})[k] || '';
      refs[group][k] = el;
      return h('label', {}, h('b', {}, `${label}:`), el);
    })));

  const btn = h('button', { type: 'button', class: 'big' }, 'Enviar julgamentos');
  btn.addEventListener('click', async () => {
    msg.textContent = '';
    const missing = ['internal', 'external'].some(kind => Object.values(refs[kind]).some(r => r.get().dado == null));
    if (missing) { msg.textContent = 'Escolha o dado (1 a 12) de todas as ações antes de enviar.'; return; }
    if (!confirm(`Enviar o julgamento de ${doc.countryName}?\n\nO jogador passará a ver o resultado na aba "Resultado". Você poderá editar e reenviar depois.`)) return;
    btn.disabled = true;
    try {
      await S.db.setDoc('results', `${doc.turn}_${doc.countryId}`, {
        turn: doc.turn, countryId: doc.countryId, countryName: doc.countryName, playerName: doc.playerName,
        ...collect(), judgedAt: Date.now(), judgedBy: S.session.name,
        firstJudgedBy: (prev && (prev.firstJudgedBy || prev.judgedBy)) || S.session.name
      });
      try { localStorage.removeItem(key); } catch { /* ignore */ }
      toast(`Julgamento de ${doc.countryName} enviado!`);
      back();
    } catch (ex) { msg.textContent = ex.message || 'Falha ao enviar. Tente novamente.'; btn.disabled = false; }
  });

  return h('div', {},
    h('div', { class: 'row', style: 'margin-bottom:.8rem' },
      h('button', { type: 'button', class: 'secondary', onclick: back }, '← Voltar à lista'),
      h('span', { class: 'muted' }, `${turnLabel(doc.turn)} · jogador: ${doc.playerName}`)),
    prev && prev.judgedAt
      ? h('div', { class: 'notice' }, `Julgado por ${judgeCredit(prev)} em ${fmtDate(prev.judgedAt)}. Ao reenviar, a última edição passa a constar em seu nome (${cap(S.session.name)}).`)
      : null,
    usedDraft ? h('div', { class: 'notice' }, 'Rascunho recuperado deste navegador.') : null,
    h('div', { class: 'sheet' },
      h('h3', { class: 'sheet-country' }, flagImg(doc.countryId), doc.countryName),
      part('AÇÕES INTERNAS', 'internal'),
      part('AÇÕES EXTERNAS', 'external'),
      fieldsBlock('RESULTADOS DE ESTATÍSTICA DO PAÍS', STAT_FIELDS, 'stats', false),
      fieldsBlock('RESULTADOS DE PRODUÇÕES', PROD_FIELDS, 'prod', true),
      h('div', { class: 'submitbar' }, btn, status),
      msg));
}

/* ---------- ADM: painel geral (turno atual) ---------- */
function adminPanel() {
  const sel = h('select', { 'aria-label': 'Turno atual' },
    Array.from({ length: MAX_TURNS }, (_, i) => h('option', { value: i + 1 }, turnLabel(i + 1))));
  sel.value = S.currentTurn;
  const turnMsg = h('p', { class: 'muted' });
  const saveTurn = h('button', { type: 'button' }, 'Definir turno atual');
  saveTurn.addEventListener('click', async () => {
    saveTurn.disabled = true;
    try {
      await S.db.setDoc('meta', 'game', { currentTurn: Number(sel.value) });
      toast(`Turno atual: ${turnLabel(Number(sel.value))}`);
    } catch (e) { toast('Falha ao salvar o turno.'); }
    saveTurn.disabled = false;
  });
  S.refreshAdminTurn = () => { sel.value = S.currentTurn; turnMsg.textContent = `Turno liberado para os jogadores: ${turnLabel(S.currentTurn)}`; };
  S.refreshAdminTurn();

  const count = h('p', { class: 'stats' });
  S.refreshAdminPlayers = () => { count.textContent = `${S.players.length} de ${COUNTRIES.length} países já têm jogador.`; };
  S.refreshAdminPlayers();

  return h('div', { class: 'cols' },
    h('div', { class: 'card' },
      h('h3', {}, 'Turno atual'),
      h('p', { class: 'muted' }, 'Os jogadores só enxergam os turnos até o atual.'),
      h('div', { class: 'row' }, sel, saveTurn), turnMsg),
    h('div', { class: 'card' },
      h('h3', {}, 'Resumo'), count,
      h('p', { class: 'muted' }, 'Use as abas acima para julgar turnos, publicar notícias e guerras ou gerenciar contas.')));
}

/* ---------- ADM: Notícias e Guerras (adicionar, editar, excluir) ---------- */
const KINDS = {
  news: { col: 'news_items', label: 'Notícias', one: 'notícia' },
  wars: { col: 'war_items', label: 'Guerras', one: 'guerra' }
};

function itemsEditor(kind) {
  const cfg = KINDS[kind];
  let items = [], legacy = null, editing = null, turn = null;
  const unsubs = [];

  const title = h('input', { type: 'text', maxlength: 120, placeholder: 'Título', 'aria-label': 'Título' });
  const text = h('textarea', { rows: 5, maxlength: 4000, placeholder: 'Texto', 'aria-label': 'Texto' });
  const formTitle = h('h4', { style: 'margin-top:1rem' });
  const saveBtn = h('button', { type: 'button' });
  const cancelBtn = h('button', { type: 'button', class: 'secondary' }, 'Cancelar edição');
  const list = h('div');

  function resetForm() {
    editing = null; title.value = ''; text.value = '';
    formTitle.textContent = `Adicionar ${cfg.one}`;
    saveBtn.textContent = `Adicionar ${cfg.one}`;
    cancelBtn.hidden = true;
  }

  saveBtn.addEventListener('click', async () => {
    const t = title.value.trim(), x = text.value.trim();
    if (!t && !x) { toast('Escreva um título ou um texto.'); return; }
    saveBtn.disabled = true;
    try {
      if (editing && !editing.legacy) {
        await S.db.setDoc(cfg.col, editing.id, { title: t, text: x, updatedAt: Date.now(), updatedBy: S.session.name });
        toast('Alterações salvas.');
      } else {
        const id = `${turn}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        await S.db.setDoc(cfg.col, id, { turn, title: t, text: x, createdAt: Date.now(), createdBy: S.session.name });
        if (editing && editing.legacy) await S.db.deleteDoc(kind, String(turn)); // converte o texto antigo
        toast(`${cap(cfg.one)} ${editing ? 'salva' : 'adicionada'}.`);
      }
      resetForm();
    } catch (e) { toast('Falha ao salvar.'); }
    saveBtn.disabled = false;
  });
  cancelBtn.addEventListener('click', resetForm);

  function startEdit(it) {
    editing = it; title.value = it.title || ''; text.value = it.text || '';
    formTitle.textContent = `Editando ${cfg.one}`;
    saveBtn.textContent = 'Salvar alterações';
    cancelBtn.hidden = false;
    title.focus();
  }

  async function del(it) {
    if (!confirm(`Excluir esta ${cfg.one}${it.title ? ` ("${it.title}")` : ''}?\n\nOs jogadores deixam de vê-la e isso não pode ser desfeito.`)) return;
    try {
      await S.db.deleteDoc(cfg.col, it.id);
      if (editing && editing.id === it.id) resetForm();
      toast(`${cap(cfg.one)} excluída.`);
    } catch (e) { toast('Falha ao excluir.'); }
  }

  async function delLegacy() {
    if (!confirm(`Excluir o texto antigo de ${cfg.label.toLowerCase()} deste turno?\n\nIsso não pode ser desfeito.`)) return;
    try { await S.db.deleteDoc(kind, String(turn)); toast('Texto antigo excluído.'); } catch (e) { toast('Falha ao excluir.'); }
  }

  const credit = it => `Criada por ${cap(it.createdBy || 'ADM')} em ${fmtDate(it.createdAt)}`
    + (it.updatedAt ? ` · editada por ${cap(it.updatedBy || 'ADM')} em ${fmtDate(it.updatedAt)}` : '');

  function drawList() {
    const sorted = items.slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    const kids = [];
    if (legacy && legacy.text) {
      kids.push(h('article', { class: 'act' },
        h('h5', {}, 'Texto antigo (formato anterior)'),
        h('p', { class: 'prewrap' }, legacy.text),
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'secondary', onclick: () => startEdit({ legacy: true, title: '', text: legacy.text }) }, 'Editar'),
          h('button', { type: 'button', class: 'danger', onclick: delLegacy }, 'Excluir'))));
    }
    sorted.forEach(it => kids.push(h('article', { class: 'act' },
      h('h5', {}, it.title || '(sem título)'),
      h('p', { class: 'prewrap' }, it.text || ''),
      h('p', { class: 'muted', style: 'font-size:.8rem;margin:.2rem 0' }, credit(it)),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'secondary', onclick: () => startEdit(it) }, 'Editar'),
        h('button', { type: 'button', class: 'danger', onclick: () => del(it) }, 'Excluir')))));
    list.replaceChildren(kids.length ? kids : h('p', { class: 'muted' }, `Nenhuma ${cfg.one} neste turno.`));
  }

  function subscribe(t) {
    unsubs.splice(0).forEach(u => u());
    turn = t; items = []; legacy = null;
    resetForm(); drawList();
    unsubs.push(S.db.onDoc(kind, String(t), d => { legacy = d; drawList(); }));
    unsubs.push(S.db.onCol(cfg.col, l => { items = l; drawList(); }, 'turn', t));
  }

  resetForm();
  const el = h('div', { class: 'card' },
    h('h3', {}, cfg.label), list, formTitle, h('div', { style: 'display:grid;gap:.6rem' }, title, text,
      h('div', { class: 'row' }, saveBtn, cancelBtn)));
  return { el, subscribe, stop: () => unsubs.splice(0).forEach(u => u()) };
}

function adminNews() {
  S.newsTurn = S.newsTurn || S.currentTurn;
  const sel = h('select', { 'aria-label': 'Turno' },
    Array.from({ length: MAX_TURNS }, (_, i) => h('option', { value: i + 1 }, turnLabel(i + 1))));
  sel.value = S.newsTurn;
  const ne = itemsEditor('news'), we = itemsEditor('wars');
  const reload = () => { S.newsTurn = Number(sel.value); ne.subscribe(S.newsTurn); we.subscribe(S.newsTurn); };
  sel.addEventListener('change', reload);
  reload();
  S.liveUnsub = () => { ne.stop(); we.stop(); };
  return h('div', {},
    h('div', { class: 'card' }, h('label', { class: 'row' }, 'Turno: ', sel),
      h('p', { class: 'muted', style: 'margin:.5rem 0 0' }, 'Cada notícia e cada guerra é uma entrada separada, que você pode editar ou excluir. Os jogadores só visualizam.')),
    h('div', { class: 'cols' }, ne.el, we.el));
}

/* ---------- ADM: Contas dos jogadores (excluir) ---------- */
function adminAccounts() {
  const tbody = h('tbody');
  const info = h('p', { class: 'stats' });
  const search = h('input', { type: 'search', class: 'search', placeholder: 'Buscar país, jogador ou e-mail…', 'aria-label': 'Buscar conta', oninput: () => draw() });

  async function delAccount(p) {
    if (!confirm(`Excluir a conta de ${p.playerName} (${p.countryName})?\n\nO país volta a ficar disponível para outro jogador escolher. Se ele estiver conectado, será desconectado.`)) return;
    const all = confirm(`Apagar TAMBÉM todas as ações enviadas e julgamentos de ${p.countryName} (todos os turnos)?\n\nOK = apagar tudo.\nCancelar = manter o histórico do país para o próximo jogador.`);
    try {
      if (all) {
        const jobs = [];
        for (let t = 1; t <= MAX_TURNS; t++) {
          jobs.push(S.db.deleteDoc('actions', `${t}_${p.countryId}`), S.db.deleteDoc('results', `${t}_${p.countryId}`));
        }
        await Promise.all(jobs);
      }
      await S.db.deleteDoc('players', p.countryId);
      toast(`Conta de ${p.playerName} excluída. ${p.countryName} está disponível novamente.`);
    } catch (e) { toast('Falha ao excluir a conta.'); }
  }

  function draw() {
    const q = norm(search.value.trim());
    const list = S.players.slice()
      .sort((a, b) => collator.compare(a.countryName, b.countryName))
      .filter(p => !q || norm(`${p.countryName} ${p.playerName} ${p.email}`).includes(q));
    info.textContent = `${S.players.length} de ${COUNTRIES.length} países com jogador.`;
    tbody.replaceChildren(list.length ? list.map(p => h('tr', {},
      h('td', {}, h('span', { class: 'row' }, flagImg(p.countryId, true), p.countryName)),
      h('td', {}, p.playerName),
      h('td', {}, p.email),
      h('td', {}, h('button', { type: 'button', class: 'danger', onclick: () => delAccount(p) }, 'Excluir conta'))))
      : h('tr', {}, h('td', { colspan: 4, class: 'muted' }, 'Nenhuma conta encontrada.')));
  }
  S.refreshAdminPlayers = draw;
  draw();

  return h('div', { class: 'card' },
    h('h3', {}, 'Contas dos jogadores'),
    h('div', { class: 'toolbar' }, info, search),
    h('div', { style: 'overflow-x:auto' },
      h('table', { class: 'list' },
        h('thead', {}, h('tr', {}, h('th', {}, 'País'), h('th', {}, 'Jogador'), h('th', {}, 'E-mail'), h('th', {}, 'Ação'))), tbody)));
}

/* =====================================================================
   DADOS DOS PAÍSES (tabela da planilha "War 1992")
   ---------------------------------------------------------------------
   - Rascunho do ADM ........ cdata_draft/{código}   (só o ADM mexe)
   - Publicado (detalhado) .. cdata_pub/{código}     (o player lê só o do próprio país)
   - Publicado (público) .... cdata_public/all       (valores já arredondados, para a home)
   Os números "calculados" (per capita, orçamento etc.) NÃO são digitados:
   saem das fórmulas em calcCountry(), logo abaixo.
   ===================================================================== */

/* Campos digitáveis: [chave, rótulo, tipo]  — tipos: n = número, pct = 0 a 100, usd = US$ */
const F_NIV = [['niv_ex', 'Nível do Exército', 'n'], ['niv_ae', 'Nível da Aeronáutica', 'n'], ['niv_mr', 'Nível da Marinha', 'n']];
const F_EX = [['ex_disc', 'Disciplina', 'n'], ['ex_conscr', 'Conscritos', 'n'], ['ex_reg', 'Regulares', 'n'],
  ['ex_merc', 'Mercenários', 'n'], ['ex_oper', 'Operadores', 'n'], ['ex_equip', 'Equipamentos (custo)', 'usd']];
const F_MR = [['mr_cap', 'Capacidade de produção', 'n'], ['mr_disc', 'Disciplina', 'n'], ['mr_pa', 'Porta-aviões', 'n'],
  ['mr_cr', 'Cruzador', 'n'], ['mr_dd', 'Destróier', 'n'], ['mr_fg', 'Fragata', 'n'], ['mr_cv', 'Corveta', 'n'],
  ['mr_sn', 'Submarino nuclear', 'n'], ['mr_sc', 'Submarino convencional', 'n'], ['mr_ph', 'Porta-helicópteros/drone', 'n'],
  ['mr_an', 'Navios de assalto anfíbio', 'n'], ['mr_tr', 'Transporte', 'n'], ['mr_manut', 'Manutenção', 'usd']];
const F_AE = [['ae_cap', 'Capacidade de produção', 'n'], ['ae_disc', 'Disciplina', 'n'],
  ['ae_sup', 'Caça de superioridade aérea', 'n'], ['ae_mul', 'Caça multifunção', 'n'], ['ae_int', 'Interceptador', 'n'],
  ['ae_cas', 'CAS', 'n'], ['ae_bt', 'Bombardeiro tático', 'n'], ['ae_be', 'Bombardeiro estratégico', 'n'],
  ['ae_ha', 'Helicópteros de ataque', 'n'], ['ae_ht', 'Helicópteros de transporte', 'n'], ['ae_awacs', 'AWACS', 'n'],
  ['ae_reab', 'Reabastecimento aéreo', 'n'], ['ae_tr', 'Avião de transporte', 'n'], ['ae_rec', 'Reconhecimento', 'n'],
  ['ae_da', 'Drone de ataque', 'n'], ['ae_dr', 'Drone de reconhecimento', 'n']];
const F_VC = [['vc_mbt', 'MBT', 'n'], ['vc_tl', 'Tanque leve', 'n'], ['vc_ifv', 'IFV', 'n'], ['vc_apc', 'APC', 'n'],
  ['vc_spg', 'SPG/SPA', 'n'], ['vc_mlrs', 'MLRS', 'n'], ['vc_art', 'Artilharia', 'n'], ['vc_aa', 'Antiaérea', 'n'],
  ['vc_up', 'Utilitário pesado', 'n'], ['vc_ul', 'Utilitário leve', 'n'], ['vc_tr', 'Transporte', 'n'], ['vc_sam', 'SAM', 'n'],
  ['vc_manut', 'Manutenção', 'usd'], ['vc_cap', 'Capacidade de produção', 'n']];
const F_AS = [['as_irbm', 'IRBM', 'n'], ['as_icbm', 'ICBM', 'n'], ['as_termo', 'Termobárica', 'n'], ['as_quim', 'Arma química', 'n'],
  ['as_n1', 'Nuke (até 1 Mt)', 'n'], ['as_n10', 'Nuke (até 10 Mt)', 'n'], ['as_n50', 'Nuke (até 50 Mt)', 'n'],
  ['as_h', 'Bomba de hidrogênio', 'n'], ['as_pem', 'PEM', 'n'], ['as_esp', 'Estação espacial armada', 'n'],
  ['as_manut', 'Manutenção', 'usd'], ['as_cap', 'Capacidade de produção', 'n']];
const F_MAIN = ['pib', 'pop', 'urb', 'est', 'bur', 'tec'];   // colunas da tabela principal
const MAIN_META = { pib: ['PIB', 'usd'], pop: ['População', 'n'], urb: ['Urbanização %', 'pct'], est: ['Estabilidade %', 'pct'],
  bur: ['Burocracia %', 'pct'], tec: ['Tecnologia', 'n'] };

/* Campos calculados: rótulo, tipo e a fórmula em palavras (aparece na tela do ADM) */
const CALC_DEFS = {
  pc: { label: 'PIB per capita', kind: 'usd2', formula: 'PIB ÷ População' },
  ex_recrut: { label: 'População recrutável', kind: 'n', formula: 'População × 2%' },
  ex_total: { label: 'Total do Exército', kind: 'n', formula: 'Conscritos + Regulares + Mercenários + Operadores' },
  ex_sal: { label: 'Salário do Exército', kind: 'usd', formula: 'per capita × (Conscritos×3 + Regulares×5 + Mercenários×10 + Operadores×8)' },
  ex_manut: { label: 'Manutenção do Exército', kind: 'usd', formula: 'Salário + Equipamentos' },
  ae_manut: { label: 'Manutenção da Aeronáutica', kind: 'usd', formula: 'soma das aeronaves × custo de cada tipo (como na planilha)' },
  orc: { label: 'Orçamento', kind: 'usd', formula: 'PIB × 30% × Urbanização − manutenções (Exército, Marinha, Aeronáutica, Veículos, Arsenal) − Salário do Exército' }
};

const DETAIL_SECTIONS = [
  { id: 'geral', title: 'Níveis e orçamento', inputs: F_NIV, calcs: ['orc'] },
  { id: 'ex', title: 'Exército', inputs: F_EX, calcs: ['ex_recrut', 'ex_total', 'ex_sal', 'ex_manut'] },
  { id: 'mr', title: 'Marinha', inputs: F_MR, calcs: [] },
  { id: 'ae', title: 'Aeronáutica', inputs: F_AE, calcs: ['ae_manut'] },
  { id: 'vc', title: 'Veículos', inputs: F_VC, calcs: [] },
  { id: 'as', title: 'Arsenal Especial', inputs: F_AS, calcs: [] }
];
const ALL_FIELDS = [...F_MAIN.map(k => [k, ...MAIN_META[k]]), ...DETAIL_SECTIONS.flatMap(s => s.inputs)];
const FIELD_LABEL = Object.fromEntries(ALL_FIELDS.map(([k, l]) => [k, l]));
const ALL_KEYS = ALL_FIELDS.map(f => f[0]);

/* ---------- FÓRMULAS (iguais às da planilha) ----------
   Para mudar uma regra do jogo, edite aqui. Tudo que depende dela se atualiza sozinho. */
function calcCountry(v) {
  const n = k => Number(v[k]) || 0;
  const c = {};
  c.pc = n('pop') ? n('pib') / n('pop') : 0;                                   // Geral!B  = PIB ÷ População
  c.ex_recrut = n('pop') * 0.02;                                               // Exército!C
  c.ex_total = n('ex_conscr') + n('ex_reg') + n('ex_merc') + n('ex_oper');     // Exército!H
  c.ex_sal = (n('ex_conscr') * c.pc) * 3 + (n('ex_reg') * c.pc) * 5            // Exército!I (salário)
    + (n('ex_merc') * c.pc) * 10 + (n('ex_oper') * c.pc) * 8;
  c.ex_manut = c.ex_sal + n('ex_equip');                                       // Exército!K
  c.ae_manut = n('ae_sup') * 5e6 + n('ae_mul') * 3e6 + n('ae_int') * 4e6       // Aeronáutica!R
    + n('ae_cas') * 2e6 + n('ae_bt') * 4e6 + n('ae_be') * 15e6 + n('ae_ha') * 1.5e6
    + n('ae_ht') * 1e6 + n('ae_awacs') * 10e6 + n('ae_reab') * 4e6 + n('ae_tr') * 3e6;
  /* Geral!L (Orçamento). ATENÇÃO: igual à planilha, o salário do Exército é subtraído duas vezes
     (uma dentro da manutenção do Exército e outra no final). Se for engano, apague o "- c.ex_sal". */
  c.orc = n('pib') * 0.30 * (n('urb') / 100)
    - c.ex_manut - n('mr_manut') - c.ae_manut - n('vc_manut') - n('as_manut') - c.ex_sal;
  /* CAPACIDADE DE PRODUÇÃO: a planilha não tem fórmula (os valores são digitados). Quando você
     definir uma, calcule aqui (ex.: c.mr_cap = ...) e troque o campo por calculado em F_MR/F_AE/F_VC/F_AS. */
  return c;
}

const zerosV = () => Object.fromEntries(ALL_KEYS.map(k => [k, 0]));
const seedV = code => {
  const s = window.INITIAL_DATA && window.INITIAL_DATA[code];
  return s ? { ...zerosV(), ...s } : null;
};
const sameInputs = (a, b) => ALL_KEYS.every(k => (Number(a[k]) || 0) === (Number(b[k]) || 0));

/* ---------- Formatação ---------- */
const FMT = {
  n: x => Number(x).toLocaleString('pt-BR', { maximumFractionDigits: 2 }),
  pct: x => `${Number(x).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`,
  usd: x => `${x < 0 ? '-' : ''}US$ ${Math.abs(Math.round(Number(x))).toLocaleString('pt-BR')}`,
  usd2: x => `US$ ${Number(x).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
};

/* Arredondamento para a vitrine pública: 2 algarismos significativos (6.520.000.000.000 -> 6,5 tri) */
function sig2(x) {
  x = Number(x) || 0;
  if (!x) return 0;
  const m = Math.pow(10, Math.floor(Math.log10(Math.abs(x))) - 1);
  return Math.round(x / m) * m;
}
function fmtShort(x, money) {
  if (x == null) return '—';
  const v = sig2(x), a = Math.abs(v);
  const f = k => k.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  let t;
  if (a >= 1e12) t = `${f(v / 1e12)} tri`;
  else if (a >= 1e9) t = `${f(v / 1e9)} bi`;
  else if (a >= 1e6) t = `${f(v / 1e6)} mi`;
  else if (a >= 1e3) t = `${f(v / 1e3)} mil`;
  else t = f(v);
  return (money ? 'US$ ' : '') + t;
}
/* Faixas de 10 em 10: 45 -> 40~50 (e 100 -> 90~100) */
const bandLo = x => { x = Number(x) || 0; return x >= 100 ? 90 : Math.max(0, Math.floor(x / 10) * 10); };
const bandLabel = lo => lo == null ? '—' : `${lo}~${lo + 10}`;
const publicView = (v, c) => ({ pib: sig2(v.pib), pop: sig2(v.pop), pc: sig2(c.pc), tec: bandLo(v.tec), est: bandLo(v.est) });
const pubLine = code => {
  const d = S.pubAll && S.pubAll[code];
  return d ? `PIB ≈ ${fmtShort(d.pib, true)} · Pop. ≈ ${fmtShort(d.pop)}` : null;
};

/* ---------- Home: tabela pública ---------- */
function homeTable(list, claimed, pick, redraw) {
  const cols = [['name', 'País'], ['pib', 'PIB'], ['pop', 'População'], ['pc', 'PIB per capita'], ['tec', 'Tecnologia'], ['est', 'Estabilidade']];
  const pubOf = c => S.pubAll && S.pubAll[c.code];
  const val = (c, k) => k === 'name' ? c.name : (pubOf(c) ? pubOf(c)[k] : null);
  const { key, dir } = S.homeSort;
  const sorted = list.slice().sort((a, b) => {
    const x = val(a, key), y = val(b, key);
    if (key === 'name') return collator.compare(x, y) * dir;
    if (x == null && y == null) return 0;
    if (x == null) return 1;
    if (y == null) return -1;
    return (x - y) * dir;
  });
  const head = h('tr', {}, ...cols.map(([k, label]) => h('th', {},
    h('button', { type: 'button', class: 'thbtn', onclick: () => { S.homeSort = { key: k, dir: k === key ? -dir : 1 }; redraw(); } },
      label, k === key ? (dir === 1 ? ' ▲' : ' ▼') : ''))), h('th', {}, 'Situação'));
  const rows = sorted.map(c => {
    const d = pubOf(c), p = claimed.get(c.code);
    const mine = S.session && S.session.role === 'player' && S.session.countryId === c.code;
    return h('tr', {},
      h('td', {}, h('span', { class: 'row' }, flagImg(c.code, true), c.name)),
      h('td', { class: 'num' }, d ? fmtShort(d.pib, true) : '—'),
      h('td', { class: 'num' }, d ? fmtShort(d.pop) : '—'),
      h('td', { class: 'num' }, d ? fmtShort(d.pc, true) : '—'),
      h('td', { class: 'num' }, d ? bandLabel(d.tec) : '—'),
      h('td', { class: 'num' }, d ? bandLabel(d.est) : '—'),
      h('td', {}, p
        ? (mine ? h('button', { type: 'button', class: 'secondary', onclick: () => pick(c, p, true) }, 'Meu país') : h('span', { class: 'muted' }, `Escolhido por ${p.playerName}`))
        : h('button', { type: 'button', onclick: () => pick(c, p, false) }, 'Escolher')));
  });
  return h('div', {},
    h('p', { class: 'muted', style: 'margin:.2rem 0 .6rem' }, 'Valores públicos aproximados (dados de 1992). PIB e população arredondados; tecnologia e estabilidade em faixas de 10 pontos.'),
    h('div', { class: 'tablewrap' }, h('table', { class: 'list dados pub' }, h('thead', {}, head), h('tbody', {}, rows.length ? rows : h('tr', {}, h('td', { colspan: 7, class: 'muted' }, 'Nenhum país encontrado.'))))));
}

/* ---------- Player: quadro com os dados detalhados do próprio país ---------- */
function cleanupCountry() { if (S.countryUnsub) { S.countryUnsub(); S.countryUnsub = null; } }

function statList(pairs) {
  return h('dl', { class: 'stats-list' }, pairs.map(([k, v, cls]) => [h('dt', {}, k), h('dd', { class: cls || null }, v)]));
}

function countryBox(me) {
  const body = h('div', {}, h('p', { class: 'muted' }, 'Carregando…'));
  const stamp = h('span', { class: 'muted', style: 'font-size:.8rem' });
  const box = h('details', { class: 'card countrybox', open: true },
    h('summary', {}, flagImg(me.countryId, true), h('strong', {}, `Dados de ${me.countryName}`), stamp), body);

  function draw(d) {
    if (!d || !d.v) {
      stamp.textContent = '';
      body.replaceChildren(h('div', { class: 'notice' }, 'Os dados do seu país ainda não foram publicados pelos ADM.'));
      return;
    }
    const v = { ...zerosV(), ...d.v }, c = d.calc || calcCountry(v);
    stamp.textContent = d.publishedAt ? `· atualizado em ${fmtDate(d.publishedAt)}` : '';
    const sec = (title, inputs, calcs, all) => {
      const pairs = [];
      inputs.forEach(([k, l, t]) => { if (all || Number(v[k])) pairs.push([l, FMT[t](v[k])]); });
      calcs.forEach(k => pairs.push([CALC_DEFS[k].label, FMT[CALC_DEFS[k].kind](c[k]), c[k] < 0 ? 'neg' : null]));
      return h('details', { class: 'sent' }, h('summary', {}, h('strong', {}, title)),
        h('div', { class: 'inner' }, pairs.length ? statList(pairs) : h('p', { class: 'muted' }, 'Nada registrado.')));
    };
    body.replaceChildren(
      statList([
        ['PIB', FMT.usd(v.pib)], ['População', FMT.n(v.pop)], ['PIB per capita', FMT.usd2(c.pc)],
        ['Urbanização', FMT.pct(v.urb)], ['Estabilidade', FMT.pct(v.est)], ['Burocracia', FMT.pct(v.bur)],
        ['Tecnologia', FMT.n(v.tec)], ['Orçamento', FMT.usd(c.orc), c.orc < 0 ? 'neg' : null]]),
      sec('Níveis', F_NIV, [], true),
      sec('Exército', F_EX, ['ex_recrut', 'ex_total', 'ex_sal', 'ex_manut'], true),
      sec('Marinha', F_MR, [], false),
      sec('Aeronáutica', F_AE, ['ae_manut'], false),
      sec('Veículos', F_VC, [], false),
      sec('Arsenal Especial', F_AS, [], false));
  }
  cleanupCountry();
  S.countryUnsub = S.db.onDoc('cdata_pub', me.countryId, draw);
  return box;
}

/* ---------- ADM: tabela editável com fórmulas e envio de atualização ---------- */
function adminCountries() {
  let draft = new Map(), pub = new Map();
  const local = {};              // cópia de trabalho de cada país (o que está na tela)
  const touched = new Set();     // países que o ADM já mexeu nesta sessão
  const unsaved = new Set();     // países com alteração ainda não gravada
  const reg = new Map();         // código -> elementos da linha
  let shown = false;

  const info = h('p', { class: 'stats' });
  const pubBtn = h('button', { type: 'button', class: 'big' }, 'Confirmar envio da atualização');
  const search = h('input', { type: 'search', class: 'search', placeholder: 'Buscar país…', 'aria-label': 'Buscar país', oninput: () => applyFilter() });
  const onlyPend = h('input', { type: 'checkbox', onchange: () => applyFilter() });
  const tbody = h('tbody');

  const effV = code => { const d = draft.get(code); return d && d.v ? { ...zerosV(), ...d.v } : seedV(code); };
  const getV = code => local[code] || (local[code] = effV(code) || zerosV());
  const pubV = code => { const d = pub.get(code); return d && d.v ? { ...zerosV(), ...d.v } : null; };
  const hasData = code => !!(draft.get(code) || seedV(code) || pub.get(code) || touched.has(code));
  function status(code) {
    const p = pubV(code);
    if (!p) return hasData(code) ? 'new' : 'none';
    return sameInputs(getV(code), p) ? 'ok' : 'pending';
  }
  const isPend = code => { const s = status(code); return s === 'pending' || s === 'new'; };

  async function commit(code) {
    const v = { ...getV(code) };
    try {
      await S.db.setDoc('cdata_draft', code, { code, v, updatedAt: Date.now(), updatedBy: S.session.name });
      unsaved.delete(code);
    } catch (e) { toast(`Falha ao salvar o rascunho de ${BY_CODE[code].name}.`); }
  }

  function onInput(code, key, el) {
    touched.add(code); unsaved.add(code);
    getV(code)[key] = el.value === '' ? 0 : Number(el.value);
    refresh(code); updateTop();
  }

  function mkInput(r, c, key, kind) {
    const el = h('input', { type: 'number', step: 'any', class: `cell ${kind}`, 'aria-label': `${FIELD_LABEL[key]} — ${c.name}` });
    el.addEventListener('input', () => onInput(c.code, key, el));
    el.addEventListener('change', () => commit(c.code));
    r.inputs.set(key, el);
    return el;
  }
  function mkCalc(r, key, tag) {
    const el = h(tag, { class: 'calcval' });
    if (!r.calcs.has(key)) r.calcs.set(key, []);
    r.calcs.get(key).push(el);
    return el;
  }

  function detailContent(c, r) {
    return h('div', { class: 'detailbox' },
      DETAIL_SECTIONS.map(s => h('section', {},
        h('h4', { class: 'part-title' }, s.title),
        h('div', { class: 'fgrid' },
          s.inputs.map(([k, l, t]) => h('label', {}, l, mkInput(r, c, k, t))),
          s.calcs.map(k => h('div', { class: 'calcf' },
            h('span', {}, CALC_DEFS[k].label), mkCalc(r, k, 'b'), h('small', { class: 'muted' }, `Fórmula: ${CALC_DEFS[k].formula}`)))))),
      h('div', { class: 'row', style: 'margin-top:.8rem' },
        h('button', { type: 'button', class: 'secondary', onclick: () => discard(c.code) }, 'Descartar alterações pendentes'),
        h('button', { type: 'button', onclick: () => sendCodes([c.code]) }, 'Enviar este país')));
  }

  function buildRow(c) {
    const r = { inputs: new Map(), calcs: new Map(), open: false };
    r.badge = h('span', { class: 'badge off' });
    r.sendBtn = h('button', { type: 'button', onclick: () => sendCodes([c.code]) }, 'Enviar');
    r.detBtn = h('button', { type: 'button', class: 'secondary' }, 'Detalhes');
    r.detBtn.addEventListener('click', () => {
      r.open = !r.open;
      if (r.open && !r.detail) {
        r.detail = h('tr', { class: 'detail' }, h('td', { colspan: 11 }, detailContent(c, r)));
        r.tr.after(r.detail);
      }
      if (r.detail) r.detail.hidden = !r.open;
      r.detBtn.textContent = r.open ? 'Fechar' : 'Detalhes';
      refresh(c.code);
    });
    r.tr = h('tr', {},
      h('td', {}, h('span', { class: 'row' }, flagImg(c.code, true), c.name)),
      h('td', {}, mkInput(r, c, 'pib', 'usd')), h('td', {}, mkInput(r, c, 'pop', 'n')),
      mkCalc(r, 'pc', 'td'),
      h('td', {}, mkInput(r, c, 'urb', 'pct')), h('td', {}, mkInput(r, c, 'est', 'pct')),
      h('td', {}, mkInput(r, c, 'bur', 'pct')), h('td', {}, mkInput(r, c, 'tec', 'n')),
      mkCalc(r, 'orc', 'td'),
      h('td', {}, r.badge),
      h('td', {}, h('div', { class: 'row' }, r.detBtn, r.sendBtn)));
    r.tr.querySelectorAll('td').forEach(td => { if (td.classList.contains('calcval')) td.classList.add('num'); });
    reg.set(c.code, r);
    return r;
  }

  function refresh(code) {
    const r = reg.get(code); if (!r) return;
    const v = getV(code), c = calcCountry(v), pv = pubV(code), pcalc = pv ? calcCountry(pv) : null, st = status(code);
    for (const [k, el] of r.inputs) {
      if (document.activeElement !== el) el.value = v[k] == null ? 0 : v[k];
      el.classList.toggle('pend', !!pv && (Number(v[k]) || 0) !== (Number(pv[k]) || 0));
    }
    for (const [k, els] of r.calcs) {
      const kind = CALC_DEFS[k].kind;
      els.forEach(el => {
        el.classList.toggle('neg', c[k] < 0);
        const changed = !!pcalc && Math.abs(c[k] - pcalc[k]) > 1e-6;
        el.replaceChildren(FMT[kind](c[k]), changed ? h('small', { class: 'was' }, `publicado: ${FMT[kind](pcalc[k])}`) : null);
      });
    }
    r.badge.className = 'badge' + (st === 'ok' ? '' : st === 'none' ? ' off' : ' warn');
    r.badge.textContent = { ok: 'Publicado', pending: 'Pendente', new: 'Novo', none: 'Sem dados' }[st];
    r.sendBtn.hidden = !(st === 'pending' || st === 'new');
    r.tr.classList.toggle('rowpend', st === 'pending' || st === 'new');
  }

  function updateTop() {
    const n = COUNTRIES.filter(c => isPend(c.code)).length;
    info.textContent = n ? `${n} país(es) com atualização pendente — os jogadores ainda NÃO veem esses valores.`
      : 'Nenhuma atualização pendente: tudo o que está aqui já foi enviado aos jogadores.';
    pubBtn.disabled = !n;
    pubBtn.textContent = n ? `Confirmar envio da atualização (${n})` : 'Confirmar envio da atualização';
  }

  function applyFilter() {
    const q = norm(search.value.trim());
    for (const c of COUNTRIES) {
      const r = reg.get(c.code);
      const vis = (!q || norm(c.name).includes(q)) && (!onlyPend.checked || isPend(c.code));
      r.tr.hidden = !vis;
      if (r.detail) r.detail.hidden = !vis || !r.open;
    }
  }

  function rowFocused(code) {
    const r = reg.get(code);
    return r && [...r.inputs.values()].includes(document.activeElement);
  }
  function resync() {
    for (const c of COUNTRIES) {
      if (!unsaved.has(c.code) && !rowFocused(c.code)) delete local[c.code];
      refresh(c.code);
    }
    updateTop();
    if (onlyPend.checked) applyFilter();
  }

  async function discard(code) {
    if (!confirm(`Descartar as alterações pendentes de ${BY_CODE[code].name} e voltar ao que está publicado?`)) return;
    const p = pubV(code);
    try {
      if (p) await S.db.setDoc('cdata_draft', code, { code, v: p, updatedAt: Date.now(), updatedBy: S.session.name });
      else await S.db.deleteDoc('cdata_draft', code);
      touched.delete(code); unsaved.delete(code); delete local[code]; draft.delete(code);
      refresh(code); updateTop();
      toast('Alterações descartadas.');
    } catch (e) { toast('Falha ao descartar.'); }
  }

  /* Envio: grava o detalhado (jogador) e a versão arredondada (público) */
  async function sendCodes(codes) {
    const names = codes.map(cd => BY_CODE[cd].name);
    const lista = names.length > 6 ? `${names.slice(0, 6).join(', ')} e mais ${names.length - 6}` : names.join(', ');
    if (!confirm(`Enviar a atualização de ${codes.length} país(es)?\n\n${lista}\n\nOs jogadores passarão a ver os novos valores no quadro do país e a página pública será atualizada.`)) return;
    pubBtn.disabled = true;
    const now = Date.now(), pubAll = {}, writes = [];
    try {
      for (const c of COUNTRIES) {
        let v = null;
        if (codes.includes(c.code)) {
          v = { ...getV(c.code) };
          writes.push(S.db.setDoc('cdata_pub', c.code, { code: c.code, v, calc: calcCountry(v), publishedAt: now, publishedBy: S.session.name }));
        } else if (pubV(c.code)) v = pubV(c.code);
        if (v) pubAll[c.code] = publicView(v, calcCountry(v));
      }
      await Promise.all(writes);
      await S.db.setDoc('cdata_public', 'all', { countries: pubAll, updatedAt: now });
      toast(`Atualização enviada (${codes.length} país(es)).`);
    } catch (e) { console.error(e); toast('Falha ao enviar a atualização. Tente novamente.'); }
    updateTop();
  }
  pubBtn.addEventListener('click', () => {
    const codes = COUNTRIES.filter(c => isPend(c.code)).map(c => c.code);
    if (codes.length) sendCodes(codes);
  });

  COUNTRIES.forEach(c => tbody.append(buildRow(c).tr));
  COUNTRIES.forEach(c => refresh(c.code));
  updateTop();

  const u1 = S.db.onCol('cdata_draft', l => { draft = new Map(l.map(d => [d.id, d])); resync(); });
  const u2 = S.db.onCol('cdata_pub', l => { pub = new Map(l.map(d => [d.id, d])); resync(); });
  S.liveUnsub = () => { u1(); u2(); };

  const th = t => h('th', {}, t);
  return h('div', {},
    h('div', { class: 'card' },
      h('h3', {}, 'Dados dos países'),
      h('p', { class: 'muted' }, 'Edite os valores nas caixinhas. As colunas cinzas (PIB per capita e Orçamento) são calculadas pelas fórmulas e mudam sozinhas. Tudo o que você altera fica ', h('b', {}, 'Pendente'),
        ' (amarelo) e só chega aos jogadores e à página pública depois de clicar em "Confirmar envio da atualização". Clique em "Detalhes" para editar Exército, Marinha, Aeronáutica, Veículos e Arsenal.')),
    h('div', { class: 'pubbar' }, pubBtn, info),
    h('div', { class: 'toolbar' },
      h('label', { class: 'row' }, onlyPend, 'Mostrar só os pendentes'), search),
    h('div', { class: 'tablewrap' },
      h('table', { class: 'list dados' },
        h('thead', {}, h('tr', {}, th('País'), th('PIB (US$)'), th('População'), th('PIB per capita'), th('Urbanização %'),
          th('Estabilidade %'), th('Burocracia %'), th('Tecnologia'), th('Orçamento'), th('Situação'), th('Ações'))), tbody)));
}

/* ---------- Início ---------- */
boot();
