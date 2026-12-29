'use strict';
/* =====================================================================
   ASSEMBLEIA MUNDIAL — jogo textual (1992 em diante)
   Site 100% estático (GitHub Pages) + Firebase Firestore como banco.
   Sem Firebase configurado, roda em modo local (apenas para testes).
   ===================================================================== */

/* ---------- Configuração do jogo ---------- */
const APP_VERSION = '18 (segurança: login com Firebase Authentication e regras do banco)';
const MAX_TURNS = 25;
const N_INTERNAS = 10;
const N_EXTERNAS = 5;
const MAX_CHARS = 2000;
const ADMIN_USERS = ['mosca', 'vini', 'lucas', 'mathlos', 'toko'];
/* Segurança: no Firebase, as senhas ficam com o Firebase Authentication (nunca no código).
   Cada usuário vira um e-mail interno: nome@adm... (ADM) ou nome@jogador... (player). */
const ADM_DOMAIN = '@adm.assembleia.app', PLAYER_DOMAIN = '@jogador.assembleia.app';

/* ---------- Países em 1º de janeiro de 1992 (código da bandeira|nome) ----------
   Para adicionar/remover um país basta editar esta lista.
   Códigos 'cs' e 'yu' têm bandeiras históricas desenhadas abaixo.            */
const COUNTRIES_RAW = `
af|Afeganistão
za|África do Sul
al|Albânia
de|Alemanha
ao|Angola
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
by|Bielorrússia
be|Bélgica
bz|Belize
bj|Benim
bt|Butão
bo|Bolívia
bw|Botsuana
br|Brasil
bn|Brunei
bg|Bulgária
bf|Burkina Faso
bi|Burundi
cv|Cabo Verde
cm|Camarões
km|Comores
kh|Camboja
ca|Canadá
qa|Catar
kz|Cazaquistão
td|Chade
cl|Chile
cn|China
cy|Chipre
co|Colômbia
cg|Congo
kp|Coreia do Norte
kr|Coreia do Sul
ci|Costa do Marfim
cr|Costa Rica
cu|Cuba
dk|Dinamarca
dj|Djibuti
dm|Dominica
eg|Egito
sv|El Salvador
ae|Emirados Árabes Unidos
ec|Equador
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
in|Índia
id|Indonésia
ir|Irã
iq|Iraque
ie|Irlanda
is|Islândia
il|Israel
it|Itália
yu|Iugoslávia
jm|Jamaica
jp|Japão
jo|Jordânia
kw|Kuwait
la|Laos
ls|Lesoto
lv|Letônia
lb|Líbano
lr|Libéria
ly|Líbia
lt|Lituânia
lu|Luxemburgo
mk|Macedônia
mg|Madagascar
my|Malásia
mw|Malawi
ml|Mali
ma|Marrocos
mu|Maurício
mr|Mauritânia
mx|México
mm|Mianmar
mz|Moçambique
md|Moldávia
mn|Mongólia
na|Namíbia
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
ua|Ucrânia
ug|Uganda
uy|Uruguai
uz|Uzbequistão
ve|Venezuela
vn|Vietnã
cd|Zaire
zm|Zâmbia
zw|Zimbábue
`;

/* Países que SAÍRAM da lista (não estão na planilha). Ficam guardados só para, quando o ADM criar um país
   com o mesmo nome (ex.: Croácia), reaproveitar o código e a bandeira. Não aparecem no site. */
const RESERVE_RAW = `
ad|Andorra
ag|Antígua e Barbuda
bb|Barbados
ba|Bósnia e Herzegovina
hr|Croácia
si|Eslovênia
gd|Granada
mh|Ilhas Marshall
sb|Ilhas Salomão
ki|Kiribati
li|Liechtenstein
mv|Maldivas
mt|Malta
fm|Micronésia
mc|Mônaco
nr|Nauru
ws|Samoa
sm|San Marino
lc|Santa Lúcia
kn|São Cristóvão e Névis
st|São Tomé e Príncipe
vc|São Vicente e Granadinas
tv|Tuvalu
vu|Vanuatu
va|Vaticano
`;

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base' });
const parseCountries = raw => raw.trim().split('\n')
  .map(l => { const [code, name] = l.split('|'); return { code: code.trim(), name: name.trim() }; });
const BASE_COUNTRIES = parseCountries(COUNTRIES_RAW).sort((a, b) => collator.compare(a.name, b.name));
const RESERVE_COUNTRIES = parseCountries(RESERVE_RAW);
/* COUNTRIES e BY_CODE são a lista ATIVA: o ADM pode criar/excluir países (ver rebuildCountries) */
const COUNTRIES = BASE_COUNTRIES.slice();
const BY_CODE = Object.fromEntries([...RESERVE_COUNTRIES, ...BASE_COUNTRIES].map(c => [c.code, c]));

/* Bandeiras históricas (SVG embutido) */
const svgUri = s => 'data:image/svg+xml;utf8,' + encodeURIComponent(s);
const FLAG_OVERRIDE = {
  cs: svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 60"><rect width="90" height="30" fill="#fff"/><rect y="30" width="90" height="30" fill="#d7141a"/><path d="M0 0L45 30L0 60z" fill="#11457e"/></svg>'),
  yu: svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 60"><rect width="90" height="20" fill="#0c4076"/><rect y="20" width="90" height="20" fill="#fff"/><rect y="40" width="90" height="20" fill="#c6363c"/></svg>')
};
const PLACEHOLDER_FLAG = svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 60"><rect width="90" height="60" fill="#E6EDF3"/><path d="M22 14v34" stroke="#8A9AAA" stroke-width="4"/><path d="M24 15h38l-8 9 8 9H24z" fill="#8A9AAA"/></svg>');
const hasOwnFlag = code => !!(S.flags[code] || FLAG_OVERRIDE[code] || code.startsWith('x-'));
/* ordem: bandeira enviada pelo ADM > bandeira histórica > cinza (país criado sem imagem) > flagcdn */
const flagSrc = (code, w = 80) => S.flags[code] || FLAG_OVERRIDE[code]
  || (code.startsWith('x-') ? PLACEHOLDER_FLAG : `https://flagcdn.com/w${w}/${code}.png`);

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
    srcset: hasOwnFlag(code) ? null : `${flagSrc(code, 160)} 2x`,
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
  const auth = firebase.auth();
  const authReady = new Promise(r => { const un = auth.onAuthStateChanged(u => { un(); r(u); }); });
  return {
    mode: 'firebase', auth, authReady,
    /* Cria uma conta de login sem desconectar quem está logado (usa um app secundário do Firebase) */
    async createAuthUser(email, pass) {
      let app; try { app = firebase.app('sec'); } catch { app = firebase.initializeApp(cfg, 'sec'); }
      const cred = await app.auth().createUserWithEmailAndPassword(email, pass);
      const uid = cred.user.uid; await app.auth().signOut(); return uid;
    },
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
  flags: {}, cmeta: null, refreshAdminCountries: null,
  refreshGrid: null, refreshTurnBar: null, refreshAdminPlayers: null, refreshAdminTurn: null
};

const myPlayer = () => S.session && S.session.role === 'player'
  ? S.players.find(p => p.countryId === S.session.countryId) : null;

function cleanupLive() { if (S.liveUnsub) { S.liveUnsub(); S.liveUnsub = null; } }
/* (cleanupCountry fica no bloco "Dados dos países") */
function persistSession() { localStorage.setItem('ag_session', JSON.stringify(S.session)); }
function logout() {
  if (S.mode === 'firebase' && S.auth) S.auth.signOut().catch(() => {});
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
  /* países criados/excluídos pelo ADM e bandeiras enviadas */
  let firstCountries; const readyC = new Promise(r => { firstCountries = r; });
  S.db.onDoc('meta', 'countries', d => {
    const sig = JSON.stringify(d || {});
    const changed = sig !== S.cmetaSig;       // no modo local qualquer gravação avisa todo mundo; só reagimos se mudou
    S.cmetaSig = sig; S.cmeta = d || {};
    if (changed) { rebuildCountries(); onCountriesChanged(); }
    firstCountries();
  });
  /* fórmulas/custos ajustados pelo ADM */
  S.db.onDoc('meta', 'formulas', d => {
    const sig = JSON.stringify((d && d.p) || {});
    if (sig === S.formSig) return;
    S.formSig = sig; applyFormulas(d && d.p);
    if (S.refreshFormulas) S.refreshFormulas();
  });
  S.db.onCol('flags', l => {
    S.flags = Object.fromEntries(l.filter(d => d.dataUrl).map(d => [d.id, d.dataUrl]));
    if (S.view === 'home' && S.refreshGrid) S.refreshGrid();
  });
  await Promise.race([Promise.all([ready, readyC]), new Promise(r => setTimeout(r, 8000))]);

  if (S.mode === 'firebase') {
    S.auth = S.db.auth;
    await Promise.race([S.db.authReady, new Promise(r => setTimeout(r, 8000))]);
    await resolveSession().catch(() => { S.session = null; });
    try { S.setupDone = !!(await S.db.getDoc('meta', 'setupdone')); } catch { S.setupDone = true; }
    S.auth.onAuthStateChanged(u => { if (!u && S.session) { S.session = null; localStorage.removeItem('ag_session'); go('home'); } });
  } else {
    try { S.session = JSON.parse(localStorage.getItem('ag_session')); } catch { S.session = null; }
  }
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
  S.refreshGrid = S.refreshTurnBar = S.refreshAdminPlayers = S.refreshAdminTurn = S.refreshAdminCountries = S.refreshFormulas = null;
  const views = { home: viewHome, login: viewLogin, register: viewRegister, game: viewGame, admin: viewAdmin, setup: viewSetup };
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
      S.mode === 'firebase' ? h('button', { class: 'ghost', onclick: passwordModal }, 'Senha') : null,
      h('button', { class: 'ghost', onclick: logout }, 'Sair'));
  } else if (S.session && S.session.role === 'player') {
    const me = myPlayer();
    chip.append(h('span', { class: 'who' }, me ? [flagImg(me.countryId, true), `${me.countryName} · ${me.playerName}`] : 'Jogador'),
      h('button', { class: 'ghost', onclick: () => { S.viewTurn = S.currentTurn; go('game'); } }, 'Jogo'),
      S.mode === 'firebase' ? h('button', { class: 'ghost', onclick: passwordModal }, 'Senha') : null,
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
    h('label', {}, S.mode === 'firebase' ? 'Nome do jogador ou usuário ADM' : 'E-mail, nome do jogador ou usuário ADM', id),
    h('label', {}, 'Senha', pw),
    err, btn,
    S.mode === 'firebase' && !S.setupDone ? h('p', { class: 'muted' }, h('a', { href: '#', onclick: e => { e.preventDefault(); go('setup'); } }, 'Primeira instalação: criar o grande ADM')) : null,
    h('p', { class: 'muted' }, 'Ainda não tem país? ', h('a', { href: '#', onclick: e => { e.preventDefault(); go('home'); } }, 'Escolha um na lista.')));
  return form;
}

const slugName = x => norm(String(x)).replace(/[^a-z0-9]/g, '');
/* Lê quem está logado no Firebase e descobre se é ADM ativo ou player */
async function resolveSession() {
  const u = S.auth && S.auth.currentUser;
  if (!u) { S.session = null; return; }
  const ad = await S.db.getDoc('admins', u.uid);
  if (ad && ad.active) { S.session = { role: 'admin', name: ad.name, uid: u.uid, super: !!ad.super }; return; }
  const us = await S.db.getDoc('users', u.uid);
  if (us && us.countryId) { S.session = { role: 'player', countryId: us.countryId, uid: u.uid }; return; }
  S.session = null; await S.auth.signOut();
}
async function doLogin(ident, pass) {
  if (!ident) throw new Error('Informe seu usuário.');
  if (S.mode === 'firebase') {
    const slug = slugName(ident);
    if (!slug) throw new Error('Informe seu nome de jogador ou usuário ADM.');
    let ok = false;
    for (const dom of [ADM_DOMAIN, PLAYER_DOMAIN]) {
      try { await S.auth.signInWithEmailAndPassword(slug + dom, pass); ok = true; break; }
      catch (e) { if (e.code === 'auth/too-many-requests') throw new Error('Muitas tentativas erradas. Espere alguns minutos e tente de novo.'); }
    }
    if (!ok) throw new Error('Usuário ou senha incorretos.');
    await resolveSession();
    if (!S.session) throw new Error('Esta conta não está liberada. Fale com o ADM.');
    persistSession();
    if (S.session.role === 'admin') go('admin'); else { S.viewTurn = S.currentTurn; go('game'); }
    return;
  }
  const low = ident.toLowerCase();
  if (ADMIN_USERS.includes(low)) {            // modo local de teste: sem senha real (nada é compartilhado)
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
  const pw = h('input', { type: 'password', required: true, minlength: S.mode === 'firebase' ? 6 : 4, autocomplete: 'new-password' });
  const pw2 = h('input', { type: 'password', required: true, minlength: S.mode === 'firebase' ? 6 : 4, autocomplete: 'new-password' });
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
        if (pw.value.length < (S.mode === 'firebase' ? 6 : 4)) throw new Error(`A senha precisa ter ao menos ${S.mode === 'firebase' ? 6 : 4} caracteres.`);
        if (pw.value !== pw2.value) throw new Error('As senhas não conferem.');
        if (ADMIN_USERS.includes(nameL)) throw new Error('Este nome é reservado.');
        if (S.mode === 'firebase') {
          const slug = slugName(nm); if (slug.length < 2) throw new Error('Use letras ou números no nome do jogador.');
          if ((await S.db.query('players', 'nameLower', nameL)).length) throw new Error('Este nome de jogador já está em uso.');
          const mail = slug + PLAYER_DOMAIN; let uid;
          try { uid = (await S.auth.createUserWithEmailAndPassword(mail, pw.value)).user.uid; }
          catch (e) {
            if (e.code === 'auth/email-already-in-use') {
              try { uid = (await S.auth.signInWithEmailAndPassword(mail, pw.value)).user.uid; } catch { throw new Error('Este nome de jogador já está em uso.'); }
            } else if (e.code === 'auth/weak-password') throw new Error('A senha precisa ter ao menos 6 caracteres.');
            else throw e;
          }
          const pdoc = { countryId: c.code, countryName: c.name, playerName: nm, nameLower: nameL, uid, createdAt: Date.now() };
          let created = false; try { created = await S.db.createIfAbsent('players', c.code, pdoc); } catch { created = false; }
          if (!created) { try { await S.auth.currentUser.delete(); } catch { /* ignore */ } throw new Error('Este país acabou de ser escolhido por outro jogador. Escolha outro.'); }
          await S.db.setDoc('users', uid, { role: 'player', countryId: c.code, email: em, createdAt: Date.now() });
          if (!S.players.some(p => p.countryId === c.code)) S.players.push({ id: c.code, ...pdoc });
          S.session = { role: 'player', countryId: c.code, uid }; persistSession();
          S.viewTurn = S.currentTurn; toast(`Bem-vindo(a)! Você assumiu ${c.name}.`); go('game');
          return;
        }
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
    h('p', { class: 'muted' }, 'Depois de criada, você entra com o seu nome de jogador e a senha (mínimo 6 caracteres).'));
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
    const items = [['acoes', '1 · Ações'], ['producoes', '2 · Produções'], ['projetos', '3 · Projetos'], ['negocios', '4 · Negócios'], ['noticias', '5 · Notícias'], ['guerras', '6 · Guerras']];
    tabs.replaceChildren(...items.map(([k, label]) => h('button', {
      type: 'button', class: S.section === k ? 'active' : '',
      onclick: () => { S.section = k; drawTabs(); drawContent(); }
    }, label)));
  }
  function drawContent() {
    cleanupLive();
    if (S.section === 'acoes') renderAcoes(content, me);
    else if (S.section === 'producoes') renderProducoes(content, me);
    else if (S.section === 'projetos') renderProjetos(content, me);
    else if (S.section === 'negocios') renderNegocios(content, me);
    else if (S.section === 'noticias') renderTexto(content, 'news', 'Notícias', 'Nenhuma notícia publicada neste turno ainda.');
    else renderGuerras(content);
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
      sheet(sent, true));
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
  const capUpdaters = [], fleetRedraw = [];
  let fleetMine = [], capInfo = null, sellerCtx = { v: {}, pend: {} };
  const saleRedraw = [];
  loadSellerCtx(me.countryId).then(c => { sellerCtx = c; saleRedraw.forEach(f => f()); }).catch(() => {});
  const refreshCaps = () => capUpdaters.forEach(f => f());
  const itemMeta = k => {
    if (k.startsWith('dz:')) { const f = fleetMine.find(x => x.id === k.slice(3)); return f ? { label: f.name, base: f.key } : { label: k, base: k }; }
    return { label: PROD_LABEL[k] || k, base: k };
  };
  const draftByCat = () => {
    const t = {};
    refs.internal.forEach(r => { const a = r.get(); if (a.kind === 'prod' && a.cat) (a.items || []).forEach(it => { t[a.cat] = (t[a.cat] || 0) + (Number(it.qty) || 0) * capPts(itemBase(it)); }); });
    return t;
  };
  const unF = S.db.onCol('fleet', l => { fleetMine = l; fleetRedraw.forEach(f => f()); saleRedraw.forEach(f => f()); }, 'countryId', me.countryId);
  S.liveUnsub = unF;
  capUsage(me.countryId).then(ci => { capInfo = ci; refreshCaps(); }).catch(() => {});
  const status = h('span', { class: 'status' }, 'Seu rascunho é salvo automaticamente neste navegador.');
  const msg = h('p', { class: 'error', role: 'alert' });
  let timer;

  const collect = () => ({
    internal: refs.internal.map(r => r.get()),
    external: refs.external.map(r => r.get())
  });
  const saveDraft = () => {
    refreshCaps();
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
    const bl = h('label', { class: 'budget-label' }, (kind === 'external' && d.kind === 'sale') ? 'VALOR DA VENDA (US$): ' : 'ORÇAMENTO: ', b);

    /* Só nas ações INTERNAS: "Ação normal" ou "Produção" (escolhe a categoria e marca os veículos) */
    let isProd = kind === 'internal' && d.kind === 'prod', cat = isProd ? (d.cat || '') : '', items = {};
    if (isProd) (d.items || []).forEach(it => { items[it.key] = it.qty; });
    /* Só nas ações EXTERNAS: "Ação normal" ou "Decretar venda" (comprador, equipamento do seu estoque, valor, parcelas) */
    let isSale = kind === 'external' && d.kind === 'sale';
    const sd = (isSale && d.sale) || {};
    const saleSel = kind === 'external' ? h('select', { 'aria-label': `Tipo da ação ${i + 1}`, class: 'typesel' },
      h('option', { value: 'normal' }, 'Ação normal'), h('option', { value: 'sale' }, 'Decretar venda')) : null;
    if (saleSel) saleSel.value = isSale ? 'sale' : 'normal';
    const buyerSel = h('select', { 'aria-label': 'País comprador' }, h('option', { value: '' }, '— país comprador —'),
      S.players.filter(p => p.countryId !== me.countryId).slice().sort((x, y) => collator.compare(x.countryName, y.countryName)).map(p => h('option', { value: p.countryId }, p.countryName)));
    buyerSel.value = sd.buyer || '';
    const scatSel = h('select', { 'aria-label': 'Tipo de equipamento a vender' }, h('option', { value: '' }, '— tipo de equipamento —'), PROD_CATS.map(([c, l]) => h('option', { value: c }, l)));
    scatSel.value = sd.cat || '';
    const picker = makeStockPicker(() => ({ fleet: fleetMine, ctx: sellerCtx }), () => saveDraft(), sd.cat || '', sd.items);
    const parInp = h('input', { type: 'number', min: 1, max: 12, step: 1, class: 'cell n', value: sd.parcelas || 1, oninput: saveDraft });
    const jurInp = h('input', { type: 'number', min: 0, step: 'any', class: 'cell n', value: sd.juros || 0, oninput: saveDraft });
    const saleBox = kind === 'external' ? h('div', { class: 'prodbox' }, buyerSel, scatSel, picker.el,
      h('div', { class: 'row', style: 'margin-top:.4rem;gap:.8rem;flex-wrap:wrap' }, h('label', {}, 'Parcelas (1 a 12): ', parInp), h('label', {}, 'Juros por parcela (%): ', jurInp)),
      h('p', { class: 'muted', style: 'font-size:.85rem' }, 'O valor da venda é o campo ORÇAMENTO logo abaixo. O comprador precisa aceitar e o ADM confirma. Só aparece o que você tem em Ativos e que ainda não foi oferecido.')) : null;
    if (saleBox) { saleBox.hidden = !isSale; saleRedraw.push(() => picker.draw()); }
    if (saleSel) saleSel.addEventListener('change', () => { isSale = saleSel.value === 'sale'; saleBox.hidden = !isSale; bl.firstChild.textContent = isSale ? 'VALOR DA VENDA (US$): ' : 'ORÇAMENTO: '; saveDraft(); });
    scatSel.addEventListener('change', () => { picker.setCat(scatSel.value); saveDraft(); });
    buyerSel.addEventListener('change', saveDraft);
    const typeSel = kind === 'internal' ? h('select', { 'aria-label': `Tipo da ação ${i + 1}`, class: 'typesel' },
      h('option', { value: 'normal' }, 'Ação normal'), h('option', { value: 'prod' }, 'Produção')) : null;
    if (typeSel) typeSel.value = isProd ? 'prod' : 'normal';
    const catSel = h('select', { 'aria-label': `Categoria da produção na ação ${i + 1}` },
      h('option', { value: '' }, '— escolha a categoria —'), PROD_CATS.map(([c, l]) => h('option', { value: c }, l)));
    catSel.value = cat;
    const list = h('div', { class: 'prodlist' });
    const capLine = h('p', { class: 'muted', style: 'margin:.4rem 0;font-size:.85rem' });
    const prodBox = kind === 'internal' ? h('div', { class: 'prodbox' }, catSel, list, capLine) : null;
    if (prodBox) prodBox.hidden = !isProd;
    function drawList() {
      const C = PROD_CATS.find(z => z[0] === cat);
      if (!C) { list.replaceChildren(); return; }
      const row = (k, l, extra) => {
        const chk = h('input', { type: 'checkbox', 'aria-label': l }); chk.checked = k in items;
        const q = h('input', { type: 'number', min: 1, step: 1, class: 'cell n', placeholder: 'Qtd', 'aria-label': `Quantidade de ${l}` });
        q.value = items[k] || ''; q.disabled = !chk.checked;
        chk.addEventListener('change', () => {
          if (chk.checked) { items[k] = items[k] || 1; q.value = items[k]; q.disabled = false; }
          else { delete items[k]; q.value = ''; q.disabled = true; }
          saveDraft();
        });
        q.addEventListener('input', () => { items[k] = Math.max(0, Math.floor(Number(q.value) || 0)); saveDraft(); });
        return h('label', { class: 'prodrow' }, chk, h('span', {}, l, extra ? h('small', { class: 'muted' }, ' ' + extra) : null), q);
      };
      const mine = fleetMine.filter(f => f.cat === cat).sort((x, y) => collator.compare(x.name, y.name));
      list.replaceChildren(
        C[2].length ? h('p', { class: 'muted', style: 'margin:.2rem 0' }, 'Marque o que está produzindo e a quantidade:') : null,
        C[2].map(([k, l]) => row(k, l)),
        mine.length ? h('p', { class: 'muted', style: 'margin:.5rem 0 .2rem' }, h('b', {}, 'Seus projetos (com nome e ficha):')) : null,
        mine.map(f => row('dz:' + f.id, '★ ' + f.name, `(${TYPE_LABEL[f.key] || f.key} · US$ ${FMT.n(f.cost)} por unidade)`)),
        !C[2].length && !mine.length ? h('p', { class: 'notice' }, 'Você ainda não tem esquadras de infantaria. Crie uma na aba "3 · Projetos".') : null);
      updCap();
    }
    const updCap = () => {
      if (!isProd || !cat) { capLine.textContent = ''; return; }
      if (cat === 'inf') { capLine.textContent = 'A infantaria não usa a capacidade de produção.'; return; }
      if (!capInfo) { capLine.textContent = 'Carregando capacidade de produção…'; return; }
      const cp = capInfo.cap[cat], used = capInfo.used[cat] || 0, mineQ = draftByCat()[cat] || 0, over = cp > 0 && used + mineQ > cp;
      capLine.textContent = cp > 0
        ? `Capacidade de produção (${PROD_CAT_LABEL[cat]}): total ${FMT.n(cp)} · em uso ${FMT.n(used)} · livre ${FMT.n(Math.max(0, cp - used))} · pedido neste turno (todas as ações): ${FMT.n(mineQ)}${over ? ' — ACIMA DO LIMITE' : ''}`
        : 'O ADM ainda não definiu a capacidade de produção desta categoria (sem limite).';
      capLine.style.color = over ? '#b00020' : '';
    };
    capUpdaters.push(updCap); fleetRedraw.push(drawList);
    drawList();
    if (typeSel) typeSel.addEventListener('change', () => { isProd = typeSel.value === 'prod'; prodBox.hidden = !isProd; saveDraft(); });
    catSel.addEventListener('change', () => { cat = catSel.value; items = {}; drawList(); saveDraft(); });

    refs[kind].push({
      get: () => {
        const base = { title: t.value.trim(), text: x.value.trim(), budget: b.value === '' ? null : Number(b.value) };
        if (isSale) return { ...base, kind: 'sale', sale: { buyer: buyerSel.value, buyerName: (buyerSel.selectedOptions[0] || {}).textContent || '', cat: picker.cat(), items: picker.get(), parcelas: Math.max(1, Math.min(12, Math.round(Number(parInp.value) || 1))), juros: Math.max(0, Number(jurInp.value) || 0) } };
        if (!isProd) return base;
        return { ...base, kind: 'prod', cat, items: cat ? Object.entries(items).map(([key, qty]) => { const m = itemMeta(key); return { key, base: m.base, label: m.label, qty: Number(qty) || 0 }; }) : [] };
      }
    });
    return h('div', { class: 'act-form' },
      h('div', { class: 'act-head' }, h('span', { class: 'num' }, `${i + 1}-`), t, typeSel || saleSel),
      prodBox, saleBox,
      x,
      h('div', { class: 'act-foot' }, cn, bl));
  }

  const btn = h('button', { type: 'button', class: 'big' }, 'Enviar turno');
  btn.addEventListener('click', async () => {
    msg.textContent = '';
    const data = collect();
    data.internal.forEach(a => {
      if (a.kind === 'prod') { a.items = a.items.filter(it => it.qty >= 1); if (!a.title && a.cat) a.title = `Produção de ${PROD_CAT_LABEL[a.cat]}`; }
    });
    const filled = [...data.internal, ...data.external].filter(a => a.title || a.text || a.budget != null || (a.kind === 'prod' && a.items.length) || a.kind === 'sale');
    const badProd = data.internal.findIndex(a => a.kind === 'prod' && !a.items.length);
    if (badProd >= 0) { msg.textContent = `Ação interna ${badProd + 1}: escolha a categoria e marque ao menos um veículo com quantidade (1 ou mais), ou mude para "Ação normal".`; return; }
    if (data.internal.some(a => a.kind === 'prod')) {
      try {
        const ci = await capUsage(me.countryId), t = draftByCat();
        for (const [c, qty] of Object.entries(t)) {
          const cp = ci.cap[c];
          if (cp > 0 && ci.used[c] + qty > cp) {
            msg.textContent = `Capacidade de produção insuficiente em ${PROD_CAT_LABEL[c]}: total ${FMT.n(cp)}, em uso ${FMT.n(ci.used[c])}, livre ${FMT.n(Math.max(0, cp - ci.used[c]))}, mas você pediu ${FMT.n(qty)}. Reduza as quantidades.`;
            return;
          }
        }
      } catch (e) { console.error(e); }
    }
    const saleIdx = data.external.map((a, i) => a.kind === 'sale' ? i : -1).filter(i => i >= 0);
    if (saleIdx.length) {
      for (const i of saleIdx) {
        const a = data.external[i], sl = a.sale;
        if (!sl.buyer) { msg.textContent = `Ação externa ${i + 1}: escolha o país comprador.`; return; }
        if (!sl.items.length) { msg.textContent = `Ação externa ${i + 1}: marque o que está vendendo e a quantidade.`; return; }
        if (!(a.budget > 0)) { msg.textContent = `Ação externa ${i + 1}: informe o valor da venda (campo acima do botão).`; return; }
        if (!a.title) a.title = `Venda para ${sl.buyerName}`;
      }
      try {
        const [ctx, fl] = await Promise.all([loadSellerCtx(me.countryId), S.db.query('fleet', 'countryId', me.countryId)]);
        const use = {};
        saleIdx.forEach(i => data.external[i].sale.items.forEach(it => { use[it.key] = (use[it.key] || 0) + it.qty; }));
        for (const [k, q] of Object.entries(use)) {
          const have = k.startsWith('dz:') ? Math.max(0, (Number((fl.find(f => f.id === k.slice(3)) || {}).a) || 0) - (ctx.pend[k] || 0)) : Math.max(0, stockOf(ctx.v, k) - (ctx.pend[k] || 0));
          if (q > have) { msg.textContent = `Você não tem estoque suficiente para vender: pediu ${FMT.n(q)} e só há ${FMT.n(have)} disponível (${k.startsWith('dz:') ? (fl.find(f => f.id === k.slice(3)) || {}).name : (PROD_LABEL[k] || k)}).`; return; }
        }
      } catch (e) { console.error(e); }
    }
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
      for (const i of saleIdx) {
        const a = data.external[i], sl = a.sale;
        await S.db.setDoc('sales', `${turn}_${me.countryId}_${i}`, {
          turn, sellerId: me.countryId, sellerName: me.countryName, buyerId: sl.buyer, buyerName: sl.buyerName, cat: sl.cat, items: sl.items,
          price: Number(a.budget) || 0, parcelas: sl.parcelas, juros: sl.juros, title: a.title, status: 'oferta', source: 'acao', createdAt: Date.now() });
      }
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
/* Itens de uma ação interna do tipo Produção (o jogador não vê durações; o ADM vê no julgamento) */
const prodItemsView = (a, showDur) => a && a.kind === 'prod' && (a.items || []).length
  ? h('div', { class: 'prodsum' }, h('b', {}, `Produção — ${PROD_CAT_LABEL[a.cat] || a.cat}: `),
    h('ul', { style: 'margin:.2rem 0' }, a.items.map(it => h('li', {}, `${FMT.n(it.qty)} × ${it.label || PROD_LABEL[it.key] || it.key}${showDur ? ` (${prodDur(itemBase(it))} turno${prodDur(itemBase(it)) > 1 ? 's' : ''})` : ''}`)))) : null;
function sheet(doc, withProd) {
  const part = (title, list) => {
    const items = (list || []).map((a, i) => ({ ...a, n: i + 1 }))
      .filter(a => a.title || a.text || (a.budget != null && a.budget !== '') || a.kind === 'prod' || a.kind === 'sale');
    return h('section', {},
      h('h4', { class: 'part-title' }, title),
      items.length ? items.map(a => h('article', { class: 'act' },
        h('h5', {}, `${a.n}- ${a.title || '(sem título)'}`),
        withProd ? prodItemsView(a, false) : null, saleView(a),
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
      .filter(a => a.title || a.text || (a.budget != null && a.budget !== '') || a.kind === 'prod' || a.kind === 'sale');
    return h('section', {},
      h('h4', { class: 'part-title' }, title),
      items.length ? items.map(a => h('article', { class: 'act' },
        h('h5', {}, `${a.n}- ${a.title || '(sem título)'}`),
        prodItemsView(a, false),
        h('p', { class: 'prewrap' }, a.text || ''),
        h('p', { class: 'budget' }, 'ORÇAMENTO: ', h('b', {}, a.budget == null || a.budget === '' ? '—' : fmtNum(a.budget))),
        h('div', { class: 'verdict' },
          h('p', {}, 'Dado: ', h('b', {}, a.j.dado == null ? '—' : a.j.dado)),
          a.kind === 'prod' && a.j.dado === 1 ? h('p', { class: 'neg' }, '⚠ Aconteceu um evento na produção. O ADM vai informar o que houve.') : null,
          a.kind === 'prod' && a.j.dado != null && a.j.dado > 1 && a.j.dado < 6 ? h('p', { class: 'neg' }, 'A produção deu errado: nada foi entregue.') : null,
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
    if (!d || !d.judgedAt || d.hidden) {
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

/* ---------- Imagens (notícias e guerras) ----------
   Cada imagem é reduzida no navegador (até 1280 px, JPEG) e guardada na coleção "media";
   notícias/eventos guardam só os códigos (images: [id, ...]). */
const MAX_IMGS = 6;
const newMediaId = () => `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(new Error('leitura'));
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('imagem'));
      img.onload = () => {
        let max = 1280, q = 0.82;
        for (let tries = 0; tries < 8; tries++) {
          const sc = Math.min(1, max / Math.max(img.width, img.height));
          const cv = document.createElement('canvas');
          cv.width = Math.max(1, Math.round(img.width * sc)); cv.height = Math.max(1, Math.round(img.height * sc));
          const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
          const out = cv.toDataURL('image/jpeg', q);
          if (out.length <= 650000) return resolve(out);
          max = Math.round(max * 0.8); q = Math.max(0.5, q - 0.06);
        }
        reject(new Error('grande'));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
const mediaCache = new Map();
function getMedia(id) {
  if (!mediaCache.has(id)) mediaCache.set(id, S.db.getDoc('media', id).then(d => (d && d.data) || null).catch(() => null));
  return mediaCache.get(id);
}
function openLightbox(src) {
  const ov = h('div', { class: 'lightbox', role: 'dialog', 'aria-label': 'Imagem ampliada', onclick: () => ov.remove() }, h('img', { src, alt: '' }));
  document.body.append(ov);
}
function mediaImg(id) {
  const im = h('img', { class: 'newsimg', alt: 'Imagem anexada', loading: 'lazy' });
  getMedia(id).then(d => {
    if (d) { im.src = d; im.addEventListener('click', () => openLightbox(d)); }
    else im.replaceWith(h('span', { class: 'muted' }, '(imagem indisponível)'));
  });
  return im;
}
const gallery = ids => (ids && ids.length) ? h('div', { class: 'gallery' }, ids.map(mediaImg)) : null;
/* Seletor de imagens do ADM: miniaturas com ✕. commit() grava as novas e apaga as removidas. */
function mediaPicker() {
  let imgs = [], removed = [];
  const strip = h('div', { class: 'thumbs' });
  const file = h('input', { type: 'file', accept: 'image/*', multiple: true, 'aria-label': 'Adicionar imagens' });
  const draw = () => strip.replaceChildren(...imgs.map((im, i) => h('div', { class: 'thumb' }, h('img', { src: im.data, alt: '' }),
    h('button', { type: 'button', class: 'x', title: 'Remover imagem', onclick: () => { if (!im.isNew) removed.push(im.id); imgs.splice(i, 1); draw(); } }, '✕'))));
  file.addEventListener('change', async () => {
    for (const f of Array.from(file.files)) {
      if (imgs.length >= MAX_IMGS) { toast(`No máximo ${MAX_IMGS} imagens.`); break; }
      try { imgs.push({ id: newMediaId(), data: await fileToDataURL(f), isNew: true }); } catch (e) { toast(`Não consegui usar a imagem ${f.name}.`); }
    }
    file.value = ''; draw();
  });
  return {
    el: h('div', { class: 'picker' }, h('label', { class: 'filebtn' }, `Imagens (até ${MAX_IMGS}): `, file), strip),
    async load(ids) { removed = []; imgs = (await Promise.all((ids || []).map(async id => ({ id, data: await getMedia(id), isNew: false })))).filter(i => i.data); draw(); },
    clear() { imgs = []; removed = []; draw(); },
    async commit() {
      for (const im of imgs) if (im.isNew) await S.db.setDoc('media', im.id, { data: im.data, createdAt: Date.now() });
      await Promise.all(removed.map(id => S.db.deleteDoc('media', id)));
      removed = []; imgs.forEach(i => { i.isNew = false; });
      return imgs.map(i => i.id);
    }
  };
}
const dropMedia = ids => Promise.all((ids || []).map(id => S.db.deleteDoc('media', id)));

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
      gallery(it.images),
      h('p', { class: 'muted', style: 'font-size:.8rem;margin:0' }, fmtDate(it.createdAt)))));
    container.replaceChildren(h('div', { class: 'card' },
      h('h3', {}, `${titulo} — ${turnLabel(turn)}`),
      entries.length ? entries : h('p', { class: 'muted' }, vazio)));
  };
  const u1 = S.db.onDoc(col, String(turn), d => { legacy = d; draw(); });
  const u2 = S.db.onCol(itemsCol, l => { items = l; draw(); }, 'turn', turn);
  S.liveUnsub = () => { u1(); u2(); };
}

/* --- Aba GUERRAS (player): cada guerra com seus eventos/batalhas até o turno que está sendo visto --- */
function renderGuerras(container) {
  const turn = S.viewTurn;
  container.replaceChildren(h('p', { class: 'muted' }, 'Carregando…'));
  let wars = [], items = [], legacy = null, ready = 0;
  const opened = renderGuerras.opened || (renderGuerras.opened = new Set());
  const evView = it => h('article', { class: 'act' },
    h('h5', {}, it.title || 'Evento', h('span', { class: 'badge off', style: 'margin-left:.5rem' }, `Turno ${it.turn}`)),
    h('p', { class: 'prewrap textpage' }, it.text || ''), gallery(it.images),
    h('p', { class: 'muted', style: 'font-size:.8rem;margin:0' }, fmtDate(it.createdAt)));
  const byTime = (a, b) => (a.turn || 0) - (b.turn || 0) || (a.createdAt || 0) - (b.createdAt || 0);
  const draw = () => {
    if (ready !== 3) return;
    const vis = items.filter(i => (i.turn || 0) <= turn);
    const list = wars.filter(w => (w.turn || 1) <= turn).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    const loose = vis.filter(i => !i.warId || !wars.some(w => w.id === i.warId)).sort(byTime);
    const cards = list.map(w => {
      const evs = vis.filter(i => i.warId === w.id).sort(byTime);
      const det = h('details', { class: 'sent war' }, h('summary', {}, h('strong', {}, w.name),
        h('span', { class: 'badge' + (w.status === 'encerrada' ? ' off' : ''), style: 'margin-left:.5rem' }, w.status === 'encerrada' ? 'Encerrada' : 'Em andamento'),
        h('span', { class: 'meta' }, `${evs.length} evento(s)`)),
        h('div', { class: 'inner' }, w.text ? h('p', { class: 'prewrap textpage' }, w.text) : null, gallery(w.images),
          evs.length ? evs.map(evView) : h('p', { class: 'muted' }, 'Nenhum evento registrado ainda.')));
      det.open = opened.has(w.id);
      det.addEventListener('toggle', () => { det.open ? opened.add(w.id) : opened.delete(w.id); });
      return det;
    });
    const oldBlock = (loose.length || (legacy && legacy.text)) ? h('div', {}, h('h4', { class: 'part-title' }, 'Outros registros'),
      legacy && legacy.text ? h('article', { class: 'act' }, h('p', { class: 'prewrap textpage' }, legacy.text)) : null, loose.map(evView)) : null;
    container.replaceChildren(h('div', { class: 'card' }, h('h3', {}, `Guerras — até o ${turnLabel(turn)}`),
      cards.length || oldBlock ? [cards, oldBlock] : h('p', { class: 'muted' }, 'Nenhuma guerra registrada ainda.')));
  };
  const u1 = S.db.onCol('war_list', l => { wars = l; ready |= 1; draw(); });
  const u2 = S.db.onCol('war_items', l => { items = l; ready |= 2; draw(); });
  const u3 = S.db.onDoc('wars', String(turn), d => { legacy = d; draw(); });
  S.liveUnsub = () => { u1(); u2(); u3(); };
}

/* ---------- PAINEL DO ADM (versão inicial) ----------
   Já inclui: troca de turno, edição de Notícias/Guerras e lista de jogadores.
   A aba "Turnos enviados" faz o julgamento (dados, resultados e tabelas).   */
function viewAdmin() {
  if (!S.session || S.session.role !== 'admin') return needLogin();
  startDerivedSync();
  S.adminTab = S.adminTab || 'painel';
  const tabs = h('div', { class: 'tabs' });
  const content = h('div');
  function draw() {
    cleanupLive();
    S.refreshAdminPlayers = S.refreshAdminTurn = S.refreshAdminCountries = null;
    tabs.replaceChildren(...[['painel', 'Painel'], ['julgar', 'Turnos enviados'], ['dados', 'Dados dos países'], ['criar', 'Criar país'], ['anexar', 'Anexar país'], ['bandeiras', 'Bandeiras'], ['producoes', 'Produções'], ['projetos', 'Projetos'], ['negocios', 'Negócios'], ['formulas', 'Fórmulas'], ['noticias', 'Notícias e Guerras'], ['contas', 'Contas'], ...(S.session.super && S.mode === 'firebase' ? [['equipe', 'Contas ADM']] : [])].map(([k, label]) => h('button', {
      type: 'button', class: S.adminTab === k ? 'active' : '',
      onclick: () => { S.adminTab = k; draw(); }
    }, label)));
    const pages = { julgar: adminJudge, dados: adminCountries, criar: adminCreate, anexar: adminAnnex, bandeiras: adminFlags, producoes: adminProductions, projetos: adminFleet, negocios: adminNegocios, equipe: adminTeam, formulas: adminFormulas, noticias: adminNews, contas: adminAccounts };
    content.replaceChildren(pages[S.adminTab] ? pages[S.adminTab]() : adminPanel());
    if (S.adminTab === 'dados') S.refreshAdminCountries = draw;   // a tabela é refeita quando a lista de países muda
  }
  draw();
  return h('div', {},
    h('div', { class: 'pagehead' }, h('h2', {}, 'Painel do ADM'),
      h('span', { class: 'badge' }, `Logado como ${cap(S.session.name)}`)),
    tabs, content);
}



/* ---------- ADM: aba Fórmulas (custos e percentuais editáveis) ---------- */
function adminFormulas() {
  const cur = { ...FORM };                     // cópia de trabalho
  const inputs = new Map();
  const msg = h('p', { class: 'muted' });
  const fmtOut = FMT.usd;
  function field(key, label, suffix) {
    const el = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', class: 'cell n', 'aria-label': label });
    el.value = fmtInp(cur[key]);
    el.addEventListener('input', () => { liveFormat(el); cur[key] = parseNum(el.value); updatePreview(); });
    inputs.set(key, el);
    return h('label', {}, label + (suffix ? ` (${suffix})` : ''), el);
  }
  const grid = (arr, suffix) => h('div', { class: 'fgrid' }, arr.map(([k, l]) => field('c_' + k, l, suffix)));
  const sal = h('input', { type: 'checkbox' }); sal.checked = !!cur.sal_duplo;
  sal.addEventListener('change', () => { cur.sal_duplo = sal.checked ? 1 : 0; updatePreview(); });

  const sel = h('select', { 'aria-label': 'País de exemplo' }, COUNTRIES.map(c => h('option', { value: c.code }, c.name)));
  sel.value = BY_CODE.us ? 'us' : COUNTRIES[0].code;
  const prev = h('div', { class: 'muted' });
  sel.addEventListener('change', () => updatePreview());
  function calcWith(p, v) { const old = FORM; FORM = { ...FORM_DEFAULTS, ...p }; try { return calcCountry(v); } finally { FORM = old; } }
  function updatePreview() {
    const v = seedV(sel.value) || zerosV();
    const a = calcWith(FORM, v), b = calcWith(cur, v);
    prev.replaceChildren(h('b', {}, 'Orçamento: '), `hoje ${fmtOut(a.orc)} → com os valores desta tela ${fmtOut(b.orc)}`,
      h('br'), `Manutenções (aero / veículos / arsenal / marinha): ${[b.ae_manut, b.vc_manut, b.as_manut, b.mr_custo].map(fmtOut).join(' / ')}`);
  }
  function refillAll() { inputs.forEach((el, k) => { el.value = fmtInp(cur[k]); }); sal.checked = !!cur.sal_duplo; updatePreview(); }

  const saveBtn = h('button', { type: 'button', class: 'big' }, 'Salvar fórmulas');
  saveBtn.addEventListener('click', async () => {
    try {
      await S.db.setDoc('meta', 'formulas', { p: { ...cur }, updatedAt: Date.now(), updatedBy: S.session.name });
      applyFormulas(cur);
      msg.textContent = 'Fórmulas salvas. Para os jogadores verem o orçamento novo, clique em "Reenviar todos os países com as fórmulas novas".';
      toast('Fórmulas salvas.'); updatePreview();
    } catch (e) { console.error(e); toast('Falha ao salvar as fórmulas.'); }
  });
  const resendBtn = h('button', { type: 'button', class: 'secondary' }, 'Reenviar todos os países com as fórmulas novas');
  resendBtn.addEventListener('click', async () => {
    if (!confirm('Recalcular e reenviar aos jogadores os dados já publicados de todos os países, usando as fórmulas salvas?\n\nSó os valores calculados (orçamento, manutenções) mudam. Os números que você digitou não são alterados.')) return;
    try {
      const list = await new Promise(res => { let un; un = S.db.onCol('cdata_pub', l => { res(l); setTimeout(() => un && un(), 0); }); });
      const ws = list.filter(d => d.v && BY_CODE[d.id]).map(d => S.db.setDoc('cdata_pub', d.id, { calc: calcCountry({ ...zerosV(), ...d.v }), recalcAt: Date.now() }));
      await Promise.all(ws);
      toast(`Reenviado: ${ws.length} país(es).`);
    } catch (e) { console.error(e); toast('Falha ao reenviar.'); }
  });
  const defBtn = h('button', { type: 'button', class: 'secondary' }, 'Voltar aos valores da planilha');
  defBtn.addEventListener('click', () => { Object.assign(cur, FORM_DEFAULTS); refillAll(); msg.textContent = 'Valores da planilha carregados na tela. Clique em "Salvar fórmulas" para valer.'; });
  const alignBtn = h('button', { type: 'button', class: 'secondary' }, 'Aeronáutica: usar custos alinhados');
  alignBtn.addEventListener('click', () => {
    U_AE.forEach(([k]) => { cur['c_' + k] = AE_COST_INTENDED[k] || 0; }); cur.ae_cap_c = 0; cur.ae_disc_c = 0; refillAll();
    msg.textContent = 'Custos alinhados com cada tipo de aeronave carregados na tela (e custo de Capacidade/Disciplina zerado). Clique em "Salvar fórmulas" para valer.';
  });

  const box = (title, ...kids) => h('div', { class: 'card' }, h('h3', {}, title), ...kids);
  setTimeout(updatePreview, 0);
  return h('div', {},
    box('Fórmulas e custos', h('p', { class: 'muted' }, 'Mude os números abaixo e clique em "Salvar fórmulas". Os orçamentos de todos os países se recalculam sozinhos. Os custos são em US$ por unidade (por ano). Valores começam iguais aos da planilha.'),
      h('div', { class: 'row' }, saveBtn, resendBtn, defBtn), msg),
    box('Ver o efeito antes de salvar', h('label', {}, 'País de exemplo ', sel), prev),
    box('Regras gerais',
      h('div', { class: 'fgrid' },
        field('orc_pct', 'Orçamento: % do PIB × Urbanização', '%'), field('rec_pct', 'População recrutável', '% da população'),
        field('sal_conscr', 'Salário Conscritos', '× per capita'), field('sal_reg', 'Salário Regulares', '× per capita'),
        field('sal_merc', 'Salário Mercenários', '× per capita'), field('sal_oper', 'Salário Operadores', '× per capita'),
        field('reserva_pct', 'Manutenção da Reserva', '% do custo do ativo'), field('estoque_pct', 'Manutenção do Estoque', '% do custo do ativo')),
      h('label', { class: 'row', style: 'margin-top:.6rem' }, sal, 'Subtrair o salário do Exército duas vezes no orçamento (como está na planilha)')),
    box('Marinha — custo por unidade', h('p', { class: 'muted' }, 'A planilha não tinha custos para a Marinha, então começam em zero. Somam-se ao campo "Manutenção" digitado.'), grid(U_MR)),
    box('Aeronáutica — custo por unidade',
      h('div', { class: 'fgrid' }, field('ae_cap_c', 'Capacidade de produção', 'US$ por ponto'), field('ae_disc_c', 'Disciplina', 'US$ por ponto')),
      grid(U_AE), h('div', { class: 'row', style: 'margin-top:.5rem' }, alignBtn)),
    box('Duração da produção (turnos)', h('p', { class: 'muted' }, 'Vale para pedidos NOVOS (os já julgados não mudam). Os do Arsenal Especial são sugestões minhas — ajuste como quiser.'),
      ...PROD_CATS.map(([c, l, U]) => h('div', {}, h('h4', { class: 'part-title' }, l), h('div', { class: 'fgrid' }, U.map(([k, lb]) => field('d_' + k, lb, 'turnos')))))),
    box('Veículos — custo por unidade', grid(U_VC)),
    box('Arsenal Especial — custo por unidade', h('p', { class: 'muted' }, 'O arsenal agora também tem reserva e estoque: a manutenção usa a mesma regra dos outros equipamentos (ativos + reserva × % + estoque × %, percentuais acima).'), grid(U_AS)));
}

/* ---------- ADM: Turnos enviados e julgamento ---------- */
function adminJudge() {
  const sel = h('select', { 'aria-label': 'Turno' },
    Array.from({ length: MAX_TURNS }, (_, i) => h('option', { value: i + 1 }, turnLabel(i + 1))));
  S.adminTurn = S.adminTurn || S.currentTurn;
  sel.value = S.adminTurn;
  const area = h('div');
  let sent = [], results = new Map(), current = null, loaded = false, orders = [];

  function drawList() {
    if (current) return; // formulário aberto: não redesenhar
    if (!loaded) { area.replaceChildren(h('p', { class: 'muted' }, 'Carregando…')); return; }
    const list = sent.slice().sort((a, b) => collator.compare(a.countryName || '', b.countryName || ''));
    const judged = list.filter(d => results.get(d.countryId) && results.get(d.countryId).judgedAt && !results.get(d.countryId).hidden).length;
    area.replaceChildren(
      h('p', { class: 'stats' }, `${list.length} de ${S.players.length} países enviaram · ${judged} julgados`),
      ...(list.length ? list.map(d => {
        const r = results.get(d.countryId);
        const undone = !!(r && r.judgedAt && r.hidden), done = !!(r && r.judgedAt) && !undone;
        const evt = orders.filter(o => o.countryId === d.countryId && o.status === 'evento');
        return h('div', { class: 'card judge-row' },
          flagImg(d.countryId, true),
          h('strong', {}, d.countryName),
          h('span', { class: 'muted' },
            `${d.playerName} · enviado em ${fmtDate(d.submittedAt)}`,
            done ? ` · julgado por ${judgeCredit(r)} em ${fmtDate(r.judgedAt)}` : ''),
          h('span', { class: 'badge' + (done ? '' : ' off') }, done ? 'Julgado' : (undone ? 'Desfeito — reenviar' : 'Pendente')),
          evt.length ? h('span', { class: 'badge off', style: 'background:#b3261e;color:#fff' }, `⚠ Evento de produção (${evt.length})`) : null,
          h('div', { class: 'row' },
            h('button', { type: 'button', onclick: () => openJudge(d) }, done ? 'Editar julgamento' : (undone ? 'Revisar e reenviar' : 'Julgar')),
            done ? h('button', { type: 'button', class: 'danger', onclick: () => delJudgment(d) }, 'Excluir julgamento') : null,
            h('button', { type: 'button', class: 'danger', onclick: () => delTurn(d) }, 'Excluir turno')));
      }) : [h('div', { class: 'notice' }, 'Nenhum país enviou ações neste turno ainda.')]));
  }

  async function delJudgment(d) {
    if (!confirm(`Excluir o JULGAMENTO de ${d.countryName} (${turnLabel(d.turn)})?\n\nO turno enviado pelo jogador continua guardado; só o julgamento (dados, resultados e tabelas) será apagado e o jogador deixa de vê-lo.`)) return;
    try {
      await S.db.deleteDoc('results', `${d.turn}_${d.countryId}`);
      await removeOrders(o => o.turn === d.turn && o.countryId === d.countryId);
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
      await removeOrders(o => o.turn === d.turn && o.countryId === d.countryId);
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
    const u3 = S.db.onCol('prod_orders', l => { orders = l; drawList(); }, 'turn', turn);
    S.liveUnsub = () => { u1(); u2(); u3(); };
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
    /* produção: mostra o cronograma que o dado escolhido gera (só o ADM vê) */
    const plan = h('div', { class: 'muted', style: 'font-size:.85rem' });
    const upd = () => {
      if (a.kind !== 'prod') return;
      const dv = dado.value === '' ? null : Number(dado.value);
      if (dv == null) { plan.replaceChildren('Escolha o dado para ver o cronograma da produção.'); return; }
      plan.replaceChildren((a.items || []).map(it => {
        const pl = prodPlan(a.cat, itemBase(it), dv, doc.turn, Math.floor(Number(it.qty) || 0));
        return h('p', { style: 'margin:.15rem 0' }, h('b', {}, `${it.qty} × ${it.label}: `), pl.status === 'evento' ? '⚠ EVENTO — nada é entregue; descreva o que houve no Resultado.' : pl.status === 'falhou' ? 'deu errado, nada é entregue.' : pl.entries.map(e => `T${e.turn}: +${e.qty}`).join(' · '));
      }));
    };
    dado.addEventListener('change', upd); upd();
    return h('article', { class: 'act' },
      h('h5', {}, `${i + 1}- ${a.title || '(sem título)'}`),
      prodItemsView(a, true), saleView(a),
      h('p', { class: 'prewrap' }, a.text || ''),
      h('p', { class: 'budget' }, 'ORÇAMENTO: ', h('b', {}, a.budget == null || a.budget === '' ? '—' : fmtNum(a.budget))),
      h('div', { class: 'judge-box' },
        h('label', { class: 'row' }, h('b', {}, 'Dado (1 a 12):'), dado),
        a.kind === 'prod' ? plan : null,
        h('label', {}, h('b', {}, 'Resultado:'), res),
        cn));
  }

  const part = (title, kind) => {
    const items = (doc[kind] || []).map((a, i) => ({ a, i }))
      .filter(({ a }) => a.title || a.text || (a.budget != null && a.budget !== '') || a.kind === 'prod');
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
        firstJudgedBy: (prev && (prev.firstJudgedBy || prev.judgedBy)) || S.session.name, hidden: false
      });
      await createOrders(doc, collect().actions.internal);
      try { localStorage.removeItem(key); } catch { /* ignore */ }
      toast(`Julgamento de ${doc.countryName} enviado!`);
      back();
    } catch (ex) { msg.textContent = ex.message || 'Falha ao enviar. Tente novamente.'; btn.disabled = false; }
  });

  return h('div', {},
    h('div', { class: 'row', style: 'margin-bottom:.8rem' },
      h('button', { type: 'button', class: 'secondary', onclick: back }, '← Voltar à lista'),
      h('span', { class: 'muted' }, `${turnLabel(doc.turn)} · jogador: ${doc.playerName}`)),
    prev && prev.judgedAt && prev.hidden
      ? h('div', { class: 'notice' }, 'Este julgamento foi DESFEITO ao voltar o turno. Seus textos e dados continuam aqui; revise e clique em "Enviar julgamentos" para os jogadores voltarem a ver (as produções são recriadas ao enviar).')
      : prev && prev.judgedAt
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
    const to = Number(sel.value), from = S.currentTurn;
    if (to === from) { toast('Esse já é o turno atual.'); return; }
    if (to > from && !confirm(`Avançar para ${turnLabel(to)}?\n\nAs produções em andamento progridem e o que vencer até esse turno entra nos Ativos dos países.`)) return;
    if (to < from && !confirm(`VOLTAR para ${turnLabel(to)}?\n\n• As entregas de produção feitas depois desse turno são desfeitas.\n• Os julgamentos de ${turnLabel(to)} em diante ficam "desfeitos": o que você escreveu continua salvo, mas os jogadores deixam de ver e você precisa clicar em "Enviar julgamentos" de novo (as produções desses turnos são recriadas ao reenviar).\n• As ações enviadas pelos jogadores não mudam.`)) return;
    saveTurn.disabled = true;
    try {
      let n = 0;
      if (to < from) n = await rewindTurn(to);
      await S.db.setDoc('meta', 'game', { currentTurn: to });
      await reconcileProduction(to);
      await recalcNegociosAll(to);
      toast(to < from ? `Voltou para ${turnLabel(to)}. ${n} julgamento(s) desfeito(s): reenvie em "Turnos enviados".` : `Turno atual: ${turnLabel(to)}`);
    } catch (e) { console.error(e); toast('Falha ao mudar o turno. Confira e tente de novo.'); }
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
  const pic = mediaPicker();
  const formTitle = h('h4', { style: 'margin-top:1rem' });
  const saveBtn = h('button', { type: 'button' });
  const cancelBtn = h('button', { type: 'button', class: 'secondary' }, 'Cancelar edição');
  const list = h('div');

  function resetForm() {
    editing = null; title.value = ''; text.value = ''; pic.clear();
    formTitle.textContent = `Adicionar ${cfg.one}`;
    saveBtn.textContent = `Adicionar ${cfg.one}`;
    cancelBtn.hidden = true;
  }

  saveBtn.addEventListener('click', async () => {
    const t = title.value.trim(), x = text.value.trim();
    if (!t && !x) { toast('Escreva um título ou um texto.'); return; }
    saveBtn.disabled = true;
    try {
      const images = await pic.commit();
      if (editing && !editing.legacy) {
        await S.db.setDoc(cfg.col, editing.id, { ...editing.raw, title: t, text: x, images, updatedAt: Date.now(), updatedBy: S.session.name });
        toast('Alterações salvas.');
      } else {
        const id = `${turn}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        await S.db.setDoc(cfg.col, id, { turn, title: t, text: x, images, createdAt: Date.now(), createdBy: S.session.name });
        if (editing && editing.legacy) await S.db.deleteDoc(kind, String(turn)); // converte o texto antigo
        toast(`${cap(cfg.one)} ${editing ? 'salva' : 'adicionada'}.`);
      }
      resetForm();
    } catch (e) { toast('Falha ao salvar.'); }
    saveBtn.disabled = false;
  });
  cancelBtn.addEventListener('click', resetForm);

  function startEdit(it) {
    editing = it.legacy ? it : { ...it, raw: Object.fromEntries(Object.entries(it).filter(([k]) => k !== 'id' && k !== 'raw')) };
    title.value = it.title || ''; text.value = it.text || ''; pic.load(it.legacy ? [] : it.images);
    formTitle.textContent = `Editando ${cfg.one}`;
    saveBtn.textContent = 'Salvar alterações';
    cancelBtn.hidden = false;
    title.focus();
  }

  async function del(it) {
    if (!confirm(`Excluir esta ${cfg.one}${it.title ? ` ("${it.title}")` : ''}?\n\nOs jogadores deixam de vê-la e isso não pode ser desfeito.`)) return;
    try {
      await S.db.deleteDoc(cfg.col, it.id);
      await dropMedia(it.images);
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
      h('p', { class: 'prewrap' }, it.text || ''), gallery(it.images),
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
    h('h3', {}, cfg.label), list, formTitle, h('div', { style: 'display:grid;gap:.6rem' }, title, text, pic.el,
      h('div', { class: 'row' }, saveBtn, cancelBtn)));
  return { el, subscribe, stop: () => unsubs.splice(0).forEach(u => u()) };
}

/* ---------- ADM: Guerras (guerra → vários eventos/batalhas, com imagens) ---------- */
function warsEditor() {
  let wars = [], items = [], editWar = null, editEv = null;
  const unsubs = [];
  // formulário da guerra
  const wName = h('input', { type: 'text', maxlength: 120, placeholder: 'Nome da guerra (ex.: Guerra X)', 'aria-label': 'Nome da guerra' });
  const wText = h('textarea', { rows: 3, maxlength: 4000, placeholder: 'Descrição / contexto (opcional)', 'aria-label': 'Descrição da guerra' });
  const wStatus = h('select', { 'aria-label': 'Situação da guerra' }, h('option', { value: 'andamento' }, 'Em andamento'), h('option', { value: 'encerrada' }, 'Encerrada'));
  const wPic = mediaPicker();
  const wTitle = h('h4', { style: 'margin-top:.2rem' });
  const wSave = h('button', { type: 'button' }), wCancel = h('button', { type: 'button', class: 'secondary' }, 'Cancelar edição');
  // formulário do evento
  const eWar = h('select', { 'aria-label': 'Guerra do evento' });
  const eTurn = h('select', { 'aria-label': 'Turno do evento' }, Array.from({ length: MAX_TURNS }, (_, i) => h('option', { value: i + 1 }, turnLabel(i + 1))));
  const eTitle = h('input', { type: 'text', maxlength: 120, placeholder: 'Título (ex.: Batalha 1)', 'aria-label': 'Título do evento' });
  const eText = h('textarea', { rows: 5, maxlength: 4000, placeholder: 'Texto do evento', 'aria-label': 'Texto do evento' });
  const ePic = mediaPicker();
  const eHead = h('h4', {});
  const eSave = h('button', { type: 'button' }), eCancel = h('button', { type: 'button', class: 'secondary' }, 'Cancelar edição');
  const list = h('div');

  function resetWar() { editWar = null; wName.value = ''; wText.value = ''; wStatus.value = 'andamento'; wPic.clear(); wTitle.textContent = 'Criar guerra'; wSave.textContent = 'Criar guerra'; wCancel.hidden = true; }
  function resetEv(keepWar) { editEv = null; eTitle.value = ''; eText.value = ''; ePic.clear(); eHead.textContent = 'Adicionar evento (batalha) a uma guerra'; eSave.textContent = 'Adicionar evento'; eCancel.hidden = true; if (!keepWar) eWar.value = (wars[0] || {}).id || ''; eTurn.value = String(S.newsTurn || S.currentTurn); }

  wSave.addEventListener('click', async () => {
    const name = wName.value.trim(); if (!name) { toast('Dê um nome à guerra.'); return; }
    wSave.disabled = true;
    try {
      const images = await wPic.commit();
      if (editWar) await S.db.setDoc('war_list', editWar.id, { ...editWar.raw, name, text: wText.value.trim(), status: wStatus.value, images, updatedAt: Date.now(), updatedBy: S.session.name });
      else await S.db.setDoc('war_list', `w_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, { name, text: wText.value.trim(), status: wStatus.value, images, turn: S.newsTurn || S.currentTurn, createdAt: Date.now(), createdBy: S.session.name });
      toast(editWar ? 'Guerra salva.' : 'Guerra criada.'); resetWar();
    } catch (e) { console.error(e); toast('Falha ao salvar a guerra.'); }
    wSave.disabled = false;
  });
  wCancel.addEventListener('click', resetWar);
  eSave.addEventListener('click', async () => {
    if (!eWar.value) { toast('Crie uma guerra primeiro e escolha a qual o evento pertence.'); return; }
    const t = eTitle.value.trim(), x = eText.value.trim(); if (!t && !x) { toast('Escreva um título ou um texto.'); return; }
    eSave.disabled = true;
    try {
      const images = await ePic.commit(), turn = Number(eTurn.value);
      if (editEv) await S.db.setDoc('war_items', editEv.id, { ...editEv.raw, warId: eWar.value, turn, title: t, text: x, images, updatedAt: Date.now(), updatedBy: S.session.name });
      else await S.db.setDoc('war_items', `${turn}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, { warId: eWar.value, turn, title: t, text: x, images, createdAt: Date.now(), createdBy: S.session.name });
      toast(editEv ? 'Evento salvo.' : 'Evento adicionado.'); const w = eWar.value; resetEv(true); eWar.value = w;
    } catch (e) { console.error(e); toast('Falha ao salvar o evento.'); }
    eSave.disabled = false;
  });
  eCancel.addEventListener('click', () => resetEv(true));

  const raw = o => Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'id'));
  function startWar(w) { editWar = { ...w, raw: raw(w) }; wName.value = w.name || ''; wText.value = w.text || ''; wStatus.value = w.status || 'andamento'; wPic.load(w.images); wTitle.textContent = 'Editando guerra'; wSave.textContent = 'Salvar guerra'; wCancel.hidden = false; wName.focus(); }
  function startEv(it) { editEv = { ...it, raw: raw(it) }; eWar.value = it.warId || ''; eTurn.value = String(it.turn || 1); eTitle.value = it.title || ''; eText.value = it.text || ''; ePic.load(it.images); eHead.textContent = 'Editando evento'; eSave.textContent = 'Salvar evento'; eCancel.hidden = false; eTitle.focus(); }
  async function delWar(w) {
    const evs = items.filter(i => i.warId === w.id);
    if (!confirm(`Excluir a guerra "${w.name}" e seus ${evs.length} evento(s)?\n\nOs jogadores deixam de vê-los e isso não pode ser desfeito.`)) return;
    try {
      await Promise.all(evs.map(async e => { await S.db.deleteDoc('war_items', e.id); await dropMedia(e.images); }));
      await dropMedia(w.images); await S.db.deleteDoc('war_list', w.id);
      if (editWar && editWar.id === w.id) resetWar();
      toast('Guerra excluída.');
    } catch (e) { toast('Falha ao excluir.'); }
  }
  async function delEv(it) {
    if (!confirm(`Excluir o evento "${it.title || '(sem título)'}"?`)) return;
    try { await S.db.deleteDoc('war_items', it.id); await dropMedia(it.images); if (editEv && editEv.id === it.id) resetEv(true); toast('Evento excluído.'); } catch (e) { toast('Falha ao excluir.'); }
  }
  const byTime = (a, b) => (a.turn || 0) - (b.turn || 0) || (a.createdAt || 0) - (b.createdAt || 0);
  const evRow = it => h('article', { class: 'act' },
    h('h5', {}, it.title || '(sem título)', h('span', { class: 'badge off', style: 'margin-left:.5rem' }, `Turno ${it.turn}`)),
    h('p', { class: 'prewrap' }, it.text || ''), gallery(it.images),
    h('p', { class: 'muted', style: 'font-size:.8rem;margin:.2rem 0' }, `Por ${cap(it.createdBy || 'ADM')} em ${fmtDate(it.createdAt)}${it.updatedAt ? ` · editado por ${cap(it.updatedBy || 'ADM')} em ${fmtDate(it.updatedAt)}` : ''}`),
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'secondary', onclick: () => startEv(it) }, 'Editar'), h('button', { type: 'button', class: 'danger', onclick: () => delEv(it) }, 'Excluir')));

  function drawList() {
    const sel = eWar.value;
    eWar.replaceChildren(...wars.map(w => h('option', { value: w.id }, w.name)));
    eWar.value = wars.some(w => w.id === sel) ? sel : ((wars[0] || {}).id || '');
    const sorted = wars.slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    const loose = items.filter(i => !i.warId || !wars.some(w => w.id === i.warId)).sort(byTime);
    list.replaceChildren(
      sorted.length ? sorted.map(w => {
        const evs = items.filter(i => i.warId === w.id).sort(byTime);
        return h('div', { class: 'card', style: 'margin-top:.6rem' },
          h('h4', { style: 'margin:0' }, w.name, h('span', { class: 'badge' + (w.status === 'encerrada' ? ' off' : ''), style: 'margin-left:.5rem' }, w.status === 'encerrada' ? 'Encerrada' : 'Em andamento')),
          w.text ? h('p', { class: 'prewrap' }, w.text) : null, gallery(w.images),
          h('div', { class: 'row' },
            h('button', { type: 'button', onclick: () => { eWar.value = w.id; resetEv(true); eWar.value = w.id; eTitle.focus(); eTitle.scrollIntoView({ block: 'center' }); } }, '+ Adicionar evento'),
            h('button', { type: 'button', class: 'secondary', onclick: () => startWar(w) }, 'Editar guerra'),
            h('button', { type: 'button', class: 'danger', onclick: () => delWar(w) }, 'Excluir guerra')),
          evs.length ? evs.map(evRow) : h('p', { class: 'muted' }, 'Nenhum evento ainda.'));
      }) : h('p', { class: 'muted' }, 'Nenhuma guerra criada ainda.'),
      loose.length ? h('div', { class: 'card', style: 'margin-top:.6rem' }, h('h4', { style: 'margin:0' }, 'Registros antigos (sem guerra)'),
        h('p', { class: 'muted' }, 'Itens do formato anterior. Você pode movê-los para uma guerra.'),
        loose.map(it => h('article', { class: 'act' }, h('h5', {}, it.title || '(sem título)', h('span', { class: 'badge off', style: 'margin-left:.5rem' }, `Turno ${it.turn}`)),
          h('p', { class: 'prewrap' }, it.text || ''),
          h('div', { class: 'row' },
            wars.length ? h('select', { 'aria-label': 'Mover para a guerra', onchange: async e => { if (!e.target.value) return; try { await S.db.setDoc('war_items', it.id, { ...raw(it), warId: e.target.value }); toast('Movido para a guerra.'); } catch (x) { toast('Falha ao mover.'); } } },
              h('option', { value: '' }, 'Mover para a guerra…'), wars.map(w => h('option', { value: w.id }, w.name))) : null,
            h('button', { type: 'button', class: 'danger', onclick: () => delEv(it) }, 'Excluir'))))) : null);
  }

  resetWar(); resetEv();
  unsubs.push(S.db.onCol('war_list', l => { wars = l; drawList(); }));
  unsubs.push(S.db.onCol('war_items', l => { items = l; drawList(); }));
  const el = h('div', { class: 'card' }, h('h3', {}, 'Guerras'),
    h('div', { class: 'card' }, wTitle, h('div', { style: 'display:grid;gap:.6rem' }, wName, wText, h('label', { class: 'row' }, 'Situação: ', wStatus), wPic.el, h('div', { class: 'row' }, wSave, wCancel))),
    h('div', { class: 'card', style: 'margin-top:.6rem' }, eHead, h('div', { style: 'display:grid;gap:.6rem' },
      h('div', { class: 'row' }, h('label', {}, 'Guerra: ', eWar), h('label', {}, 'Turno: ', eTurn)), eTitle, eText, ePic.el, h('div', { class: 'row' }, eSave, eCancel))),
    list);
  return { el, stop: () => unsubs.splice(0).forEach(u => u()) };
}

function adminNews() {
  S.newsTurn = S.newsTurn || S.currentTurn;
  const sel = h('select', { 'aria-label': 'Turno' },
    Array.from({ length: MAX_TURNS }, (_, i) => h('option', { value: i + 1 }, turnLabel(i + 1))));
  sel.value = S.newsTurn;
  const ne = itemsEditor('news'), we = warsEditor();
  const reload = () => { S.newsTurn = Number(sel.value); ne.subscribe(S.newsTurn); };
  sel.addEventListener('change', reload);
  reload();
  S.liveUnsub = () => { ne.stop(); we.stop(); };
  return h('div', {},
    h('div', { class: 'card' }, h('label', { class: 'row' }, 'Turno das notícias: ', sel),
      h('p', { class: 'muted', style: 'margin:.5rem 0 0' }, 'Notícias são por turno. Guerras ficam fora do turno: crie a guerra e vá adicionando eventos (batalhas) a ela, cada um com o seu turno. Notícias e eventos aceitam imagens.')),
    ne.el, we.el);
}

/* ---------- ADM: Contas dos jogadores (excluir) ---------- */
function adminAccounts() {
  const tbody = h('tbody');
  const info = h('p', { class: 'stats' });
  const search = h('input', { type: 'search', class: 'search', placeholder: 'Buscar país, jogador ou e-mail…', 'aria-label': 'Buscar conta', oninput: () => draw() });
  const emails = {};
  if (S.mode === 'firebase') S.liveUnsub = S.db.onCol('users', l => { l.forEach(u => { emails[u.countryId] = u.email; }); draw(); });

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
        await removeOrders(o => o.countryId === p.countryId);
      }
      await S.db.deleteDoc('players', p.countryId);
      if (p.uid) await S.db.deleteDoc('users', p.uid);
      toast(`Conta de ${p.playerName} excluída. ${p.countryName} está disponível novamente.`);
    } catch (e) { toast('Falha ao excluir a conta.'); }
  }

  function draw() {
    const q = norm(search.value.trim());
    const list = S.players.slice()
      .sort((a, b) => collator.compare(a.countryName, b.countryName))
      .filter(p => !q || norm(`${p.countryName} ${p.playerName} ${emails[p.countryId] || p.email || ''}`).includes(q));
    info.textContent = `${S.players.length} de ${COUNTRIES.length} países com jogador.`;
    tbody.replaceChildren(list.length ? list.map(p => h('tr', {},
      h('td', {}, h('span', { class: 'row' }, flagImg(p.countryId, true), p.countryName)),
      h('td', {}, p.playerName),
      h('td', {}, emails[p.countryId] || p.email || '—'),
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
  ['ex_merc', 'Mercenários', 'n'], ['ex_oper', 'Operadores', 'n'], ['ex_equip', 'Equipamentos (custo)', 'usd'],
  ['dz_ex', 'Equipamento das esquadras próprias (automático)', 'usd']];
/* Números com separador de milhar nas caixas de edição (1.000.000 — decimal com vírgula) */
const fmtInp = x => (Number(x) || 0).toLocaleString('pt-BR', { maximumFractionDigits: 6, useGrouping: true });
const parseNum = str => {
  const t = String(str).replace(/\./g, '').replace(',', '.').replace(/[^0-9.\-]/g, '');
  const n = Number(t); return isFinite(n) ? n : 0;
};
function liveFormat(el) {
  const raw = el.value, pos = el.selectionStart == null ? raw.length : el.selectionStart;
  const sig = s => s.replace(/[^0-9,\-]/g, '').length;          // caracteres que contam (sem os pontos)
  const before = sig(raw.slice(0, pos));
  const neg = raw.trim().startsWith('-') ? '-' : '';
  const body = raw.replace(/[^0-9,]/g, '');
  const i = body.indexOf(',');
  const intPart = (i < 0 ? body : body.slice(0, i)).replace(/^0+(?=\d)/, '');
  const dec = i < 0 ? null : body.slice(i + 1).replace(/,/g, '');
  const out = neg + intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (dec === null ? '' : ',' + dec);
  if (out === raw) return;
  el.value = out;
  let count = 0, np = 0;
  while (np < out.length && count < before) { if (/[0-9,\-]/.test(out[np])) count++; np++; }
  try { el.setSelectionRange(np, np); } catch (e) { /* ignora */ }
}

/* Unidades com 3 estados: Ativos (chave original), Reserva (chave_r) e Estoque (chave_e) */
const U_MR = [['mr_pa', 'Porta-aviões'], ['mr_cr', 'Cruzador'], ['mr_dd', 'Destróier'], ['mr_fg', 'Fragata'], ['mr_cv', 'Corveta'],
  ['mr_sn', 'Submarino nuclear'], ['mr_sc', 'Submarino convencional'], ['mr_ph', 'Porta-helicópteros/drone'],
  ['mr_an', 'Navios de assalto anfíbio'], ['mr_tr', 'Transporte']];
const U_AE = [['ae_sup', 'Caça de superioridade aérea'], ['ae_mul', 'Caça multifunção'], ['ae_int', 'Interceptador'], ['ae_cas', 'CAS'],
  ['ae_bt', 'Bombardeiro tático'], ['ae_be', 'Bombardeiro estratégico'], ['ae_ha', 'Helicópteros de ataque'],
  ['ae_ht', 'Helicópteros de transporte'], ['ae_awacs', 'AWACS'], ['ae_reab', 'Reabastecimento aéreo'], ['ae_tr', 'Avião de transporte'],
  ['ae_rec', 'Reconhecimento'], ['ae_da', 'Drone de ataque'], ['ae_dr', 'Drone de reconhecimento']];
const U_VC = [['vc_mbt', 'MBT'], ['vc_tl', 'Tanque leve'], ['vc_ifv', 'IFV'], ['vc_apc', 'APC'], ['vc_spg', 'SPG/SPA'],
  ['vc_mlrs', 'MLRS'], ['vc_art', 'Artilharia'], ['vc_aa', 'Antiaérea'], ['vc_up', 'Utilitário pesado'], ['vc_ul', 'Utilitário leve'],
  ['vc_tr', 'Transporte'], ['vc_sam', 'SAM']];
const tri = U => U.flatMap(([k, l]) => [[k, `${l} (ativos)`, 'n'], [k + '_r', `${l} (reserva)`, 'n'], [k + '_e', `${l} (estoque)`, 'n']]);
const F_MR = [['mr_cap', 'Capacidade de produção', 'n'], ['mr_disc', 'Disciplina', 'n'], ...tri(U_MR), ['mr_manut', 'Manutenção', 'usd'], ['dz_mr', 'Manutenção dos projetos próprios (automático)', 'usd']];
const F_AE = [['ae_cap', 'Capacidade de produção', 'n'], ['ae_disc', 'Disciplina', 'n'], ...tri(U_AE), ['dz_ae', 'Manutenção dos projetos próprios (automático)', 'usd']];
const F_VC = [...tri(U_VC), ['vc_cap', 'Capacidade de produção', 'n'], ['dz_vc', 'Manutenção dos projetos próprios (automático)', 'usd']];
const U_AS = [['as_irbm', 'IRBM'], ['as_icbm', 'ICBM'], ['as_termo', 'Termobárica'], ['as_quim', 'Arma química'],
  ['as_n1', 'Nuke (até 1 Mt)'], ['as_n10', 'Nuke (até 10 Mt)'], ['as_n50', 'Nuke (até 50 Mt)'],
  ['as_h', 'Bomba de hidrogênio'], ['as_pem', 'PEM'], ['as_esp', 'Estação espacial armada']];
const F_AS = [...tri(U_AS), ['as_cap', 'Capacidade de produção', 'n']];

/* Regras de manutenção por estado: custo = coef × (ativos + reserva × 25% + estoque × 10%) */
/* Valores PADRÃO (os da planilha). Na tela do ADM, aba "Fórmulas", dá para mudar todos sem mexer em código. */
const VC_COST = { vc_mbt: 1250000, vc_tl: 600000, vc_ifv: 500000, vc_apc: 225000, vc_spg: 1000000, vc_mlrs: 750000,
  vc_art: 125000, vc_aa: 400000, vc_up: 60000, vc_ul: 12500, vc_tr: 90000, vc_sam: 750000 };
const AS_COST = { as_irbm: 300000, as_icbm: 15e6, as_termo: 400000, as_quim: 100000, as_n1: 2e6, as_n10: 4e6, as_n50: 10e6,
  as_h: 25e6, as_pem: 700000, as_esp: 8000e6 };
/* Aeronáutica: a fórmula da planilha (coluna R) está deslocada duas colunas. O padrão copia a planilha;
   o botão "Usar custos alinhados" na aba Fórmulas preenche os valores AE_COST_INTENDED. */
const AE_COST_SHEET = { ae_sup: 17.5e6, ae_mul: 9e6, ae_int: 22.5e6, ae_cas: 110e6, ae_bt: 5.5e6, ae_be: 3e6, ae_ha: 50e6,
  ae_ht: 22.5e6, ae_awacs: 16e6, ae_reab: 15e6, ae_tr: 2.5e6, ae_rec: 0.5e6, ae_da: 0, ae_dr: 0 };
const AE_COST_INTENDED = { ae_sup: 17.5e6, ae_mul: 7.5e6, ae_int: 17.5e6, ae_cas: 9e6, ae_bt: 22.5e6, ae_be: 110e6, ae_ha: 5.5e6,
  ae_ht: 3e6, ae_awacs: 50e6, ae_reab: 22.5e6, ae_tr: 16e6, ae_rec: 15e6, ae_da: 2.5e6, ae_dr: 0.5e6 };
/* Duração de produção (em turnos). Aeronáutica, terrestres e navios vieram do pedido do ADM;
   os do Arsenal Especial são SUGESTÕES (ajuste na aba Fórmulas). */
const PROD_DUR = {
  ae_sup: 4, ae_mul: 4, ae_int: 4, ae_cas: 3, ae_bt: 4, ae_be: 5, ae_ha: 2, ae_ht: 2, ae_awacs: 5, ae_reab: 1, ae_tr: 1, ae_rec: 2, ae_da: 1, ae_dr: 1,
  vc_mbt: 2, vc_tl: 2, vc_ifv: 2, vc_apc: 2, vc_spg: 2, vc_mlrs: 2, vc_art: 1, vc_aa: 2, vc_up: 1, vc_ul: 1, vc_tr: 1, vc_sam: 2,
  mr_pa: 4, mr_cr: 3, mr_dd: 3, mr_fg: 3, mr_cv: 2, mr_sn: 4, mr_sc: 3, mr_ph: 4, mr_an: 4, mr_tr: 2,
  as_irbm: 3, as_icbm: 4, as_termo: 1, as_quim: 1, as_n1: 4, as_n10: 5, as_n50: 6, as_h: 6, as_pem: 3, as_esp: 8,
  ex_conscr: 1, ex_reg: 1, ex_merc: 1, ex_oper: 1 };
const FORM_DEFAULTS = (() => {
  const d = { orc_pct: 30, sal_duplo: 1, rec_pct: 2, sal_conscr: 3, sal_reg: 5, sal_merc: 10, sal_oper: 8,
    reserva_pct: 25, estoque_pct: 10, ae_cap_c: 17.5e6, ae_disc_c: 7.5e6 };
  const put = (U, t) => U.forEach(([k]) => { d['c_' + k] = t[k] || 0; });
  put(U_MR, {}); put(U_AE, AE_COST_SHEET); put(U_VC, VC_COST); put(U_AS, AS_COST);
  Object.entries(PROD_DUR).forEach(([k, n]) => { d['d_' + k] = n; });
  return d;
})();
let FORM = { ...FORM_DEFAULTS };
const applyFormulas = p => { FORM = { ...FORM_DEFAULTS, ...(p || {}) }; };
const effUnits = (v, k) => (Number(v[k]) || 0) + (Number(v[k + '_r']) || 0) * FORM.reserva_pct / 100 + (Number(v[k + '_e']) || 0) * FORM.estoque_pct / 100;
const costOf = (v, U) => U.reduce((t, [k]) => t + (Number(FORM['c_' + k]) || 0) * effUnits(v, k), 0);

/* Redistribui as quantidades de um tipo mantendo o total (ativos + reserva + estoque) fixo.
   which: 'a' (ativos), 'r' (reserva) ou 'e' (estoque); x = novo valor digitado. */
function rebalance(v, k, which, x) {
  const a = Number(v[k]) || 0, r = Number(v[k + '_r']) || 0, e = Number(v[k + '_e']) || 0, T = a + r + e;
  x = Math.max(0, Math.min(T, Math.round(Number(x) || 0)));
  if (which === 'r') { const e2 = Math.min(e, T - x); v[k + '_r'] = x; v[k + '_e'] = e2; v[k] = T - x - e2; }
  else if (which === 'e') { const r2 = Math.min(r, T - x); v[k + '_e'] = x; v[k + '_r'] = r2; v[k] = T - x - r2; }
  else { const e2 = Math.min(e, T - x); v[k] = x; v[k + '_e'] = e2; v[k + '_r'] = T - x - e2; }
}
/* Muda o total do tipo (ex.: comprou/perdeu unidades): ajusta primeiro os ativos; se faltar, tira do estoque e da reserva. */
function setTotal(v, k, total) {
  total = Math.max(0, Math.round(Number(total) || 0));
  let r = Number(v[k + '_r']) || 0, e = Number(v[k + '_e']) || 0;
  if (total < r + e) { e = Math.min(e, total); r = Math.min(r, total - e); }
  v[k + '_r'] = r; v[k + '_e'] = e; v[k] = total - r - e;
}
const unitTotal = (v, k) => (Number(v[k]) || 0) + (Number(v[k + '_r']) || 0) + (Number(v[k + '_e']) || 0);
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
  ae_manut: { label: 'Manutenção da Aeronáutica', kind: 'usd', formula: 'soma de (ativos + reserva×25% + estoque×10%) × custo de cada tipo (fórmula da planilha)' },
  mr_custo: { label: 'Manutenção calculada da Marinha', kind: 'usd', formula: 'soma de (ativos + reserva e estoque proporcionais) × custo de cada tipo (aba Fórmulas; começa em zero) — é somada à "Manutenção" digitada' },
  vc_manut: { label: 'Manutenção dos Veículos', kind: 'usd', formula: 'soma de (ativos + reserva×25% + estoque×10%) × custo de cada tipo' },
  as_manut: { label: 'Manutenção do Arsenal Especial', kind: 'usd', formula: 'soma de (ativos + reserva×25% + estoque×10%) × custo de cada tipo' },
  orc: { label: 'Orçamento', kind: 'usd', formula: 'PIB × % do orçamento × Urbanização − manutenções (Exército, Marinha, Aeronáutica, Veículos, Arsenal) − Salário do Exército' }
};

const DETAIL_SECTIONS = [
  { id: 'geral', title: 'Níveis e orçamento', inputs: [...F_NIV, ['neg_ent', 'Recebido em vendas neste turno (automático)', 'usd'], ['neg_sai', 'Pago em compras neste turno (automático)', 'usd']], calcs: ['orc'] },
  { id: 'ex', title: 'Exército', inputs: F_EX, calcs: ['ex_recrut', 'ex_total', 'ex_sal', 'ex_manut'] },
  { id: 'mr', title: 'Marinha', inputs: F_MR, units: U_MR, calcs: ['mr_custo'] },
  { id: 'ae', title: 'Aeronáutica', inputs: F_AE, units: U_AE, calcs: ['ae_manut'] },
  { id: 'vc', title: 'Veículos', inputs: F_VC, units: U_VC, calcs: ['vc_manut'] },
  { id: 'as', title: 'Arsenal Especial', inputs: F_AS, units: U_AS, calcs: ['as_manut'] }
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
  c.ex_recrut = n('pop') * FORM.rec_pct / 100;                                 // Exército!C
  c.ex_total = n('ex_conscr') + n('ex_reg') + n('ex_merc') + n('ex_oper');     // Exército!H
  c.ex_sal = c.pc * (n('ex_conscr') * FORM.sal_conscr + n('ex_reg') * FORM.sal_reg   // Exército!I (salário)
    + n('ex_merc') * FORM.sal_merc + n('ex_oper') * FORM.sal_oper);
  c.ex_manut = c.ex_sal + n('ex_equip') + n('dz_ex');                                       // Exército!K
  c.mr_custo = costOf(v, U_MR) + n('dz_mr');                                                // Marinha (custos por tipo; padrão 0)
  c.ae_manut = costOf(v, U_AE) + n('dz_ae') + n('ae_cap') * FORM.ae_cap_c + n('ae_disc') * FORM.ae_disc_c;   // Aeronáutica!R
  c.vc_manut = costOf(v, U_VC) + n('dz_vc');                                                // Veículos!N
  c.as_manut = costOf(v, U_AS);   // Arsenal: ativos + reserva×% + estoque×% (igual aos outros equipamentos)
  /* Geral!L (Orçamento). Igual à planilha, o salário do Exército é subtraído duas vezes
     (uma dentro da manutenção do Exército e outra no final). Na aba Fórmulas dá para desligar isso. */
  c.orc = n('pib') * FORM.orc_pct / 100 * (n('urb') / 100)
    - c.ex_manut - n('mr_manut') - c.mr_custo - c.ae_manut - c.vc_manut - c.as_manut - (FORM.sal_duplo ? c.ex_sal : 0) + n('neg_ent') - n('neg_sai');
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

  const code = me.countryId;
  const openSecs = new Set();      // seções que o jogador deixou abertas (não fecham ao atualizar)
  const pending = {};              // alterações ainda não enviadas ao ADM: chave -> {a, r, e, t(total)}
  let pubDoc = null, reqDoc = null;

  const UNIT_LABEL = Object.fromEntries([...U_MR, ...U_AE, ...U_VC, ...U_AS].map(([k, l]) => [k, l]));
  const triple = (v, k) => [Number(v[k]) || 0, Number(v[k + '_r']) || 0, Number(v[k + '_e']) || 0];

  async function sendToAdmin(vPub) {
    const keys = Object.keys(pending); if (!keys.length) return;
    if (reqDoc && reqDoc.status === 'pendente' && !confirm('Você já tem um pedido aguardando o ADM. Enviar de novo SUBSTITUI o pedido anterior. Continuar?')) return;
    const units = {}, changes = [];
    keys.forEach(k => {
      const p = pending[k]; units[k] = p.a; units[k + '_r'] = p.r; units[k + '_e'] = p.e;
      changes.push({ label: UNIT_LABEL[k] || k, before: triple(vPub, k), after: [p.a, p.r, p.e] });
    });
    try {
      await S.db.setDoc('unit_requests', code, {
        code, countryName: me.countryName, playerName: me.playerName || '', status: 'pendente',
        units, changes, createdAt: Date.now(), decidedAt: 0
      });
      keys.forEach(k => delete pending[k]);
      toast('Pedido enviado ao ADM.');
      render();
    } catch (e) { console.error(e); toast('Falha ao enviar o pedido ao ADM. Tente de novo.'); }
  }

  const render = () => draw(pubDoc);
  function draw(d) {
    if (!d || !d.v) {
      stamp.textContent = '';
      body.replaceChildren(h('div', { class: 'notice' }, 'Os dados do seu país ainda não foram publicados pelos ADM.'));
      return;
    }
    const vPub = { ...zerosV(), ...d.v };
    for (const k of Object.keys(pending)) if (unitTotal(vPub, k) !== pending[k].t) delete pending[k];   // o ADM mudou o total: descarta
    const v = { ...vPub };
    for (const [k, p] of Object.entries(pending)) { v[k] = p.a; v[k + '_r'] = p.r; v[k + '_e'] = p.e; }
    const c = calcCountry(v), cPub = calcCountry(vPub), nPend = Object.keys(pending).length;
    stamp.textContent = d.publishedAt ? `· atualizado em ${fmtDate(d.publishedAt)}` : '';

    const move = (k, which, val) => {
      const w = { ...v }; rebalance(w, k, which, val === '' ? 0 : val);
      const t = triple(w, k), orig = triple(vPub, k);
      if (t.every((x, i) => x === orig[i])) delete pending[k]; else pending[k] = { a: t[0], r: t[1], e: t[2], t: unitTotal(vPub, k) };
      render();
    };
    const unitEditor = (k, l) => {
      const mk = (which, key, label) => {
        const el = h('input', { type: 'number', step: '1', min: '0', class: 'cell n' + (pending[k] ? ' pend' : ''), 'aria-label': `${l} — ${label}` });
        el.value = Number(v[key]) || 0;
        el.addEventListener('change', () => move(k, which, el.value));
        return h('label', {}, label, el);
      };
      return h('div', { class: 'unitcard' }, h('strong', {}, `${l} — total ${FMT.n(unitTotal(v, k))}`),
        h('div', { class: 'fgrid' }, mk('a', k, 'Ativos'), mk('r', k + '_r', 'Reserva'), mk('e', k + '_e', 'Estoque')));
    };
    const withWas = (key, kind) => c[key] !== cPub[key] ? `${FMT[kind](c[key])}  (hoje: ${FMT[kind](cPub[key])})` : FMT[kind](c[key]);
    const sec = (title, inputs, calcs, all, units) => {
      const pairs = [], uk = new Set((units || []).flatMap(([k]) => [k, k + '_r', k + '_e']));
      inputs.forEach(([k, l, t]) => { if (!uk.has(k) && (all || Number(v[k]))) pairs.push([l, FMT[t](v[k])]); });
      calcs.forEach(k => pairs.push([CALC_DEFS[k].label, withWas(k, CALC_DEFS[k].kind), c[k] < 0 ? 'neg' : null]));
      const owned = (units || []).filter(([k]) => unitTotal(v, k) > 0);
      const editors = owned.length ? h('div', {},
        h('p', { class: 'muted', style: 'font-size:.8rem;margin:.5rem 0 .2rem' },
          `Mova unidades entre Ativos, Reserva e Estoque (o total não muda). Reserva custa ${FORM.reserva_pct}% e estoque ${FORM.estoque_pct}% da manutenção de um ativo. Depois clique em "Enviar para ADM".`),
        h('div', { class: 'unitgrid' }, owned.map(([k, l]) => unitEditor(k, l)))) : null;
      const det = h('details', { class: 'sent' }, h('summary', {}, h('strong', {}, title)),
        h('div', { class: 'inner' }, pairs.length ? statList(pairs) : (editors ? null : h('p', { class: 'muted' }, 'Nada registrado.')), editors));
      det.open = openSecs.has(title);
      det.addEventListener('toggle', () => { if (det.open) openSecs.add(title); else openSecs.delete(title); });
      return det;
    };

    let banner = null;
    if (nPend) {
      banner = h('div', { class: 'notice' },
        h('b', {}, `Você tem ${nPend} alteração(ões) ainda NÃO enviada(s). `),
        `O orçamento passaria de ${FMT.usd(cPub.orc)} para ${FMT.usd(c.orc)}. O ADM precisa confirmar.`,
        h('div', { class: 'row', style: 'margin-top:.5rem' },
          h('button', { type: 'button', onclick: () => sendToAdmin(vPub) }, 'Enviar para ADM'),
          h('button', { type: 'button', class: 'secondary', onclick: () => { Object.keys(pending).forEach(k => delete pending[k]); render(); } }, 'Descartar')));
    } else if (reqDoc && reqDoc.status === 'pendente') {
      banner = h('div', { class: 'notice' }, `Pedido de movimentação enviado ao ADM em ${fmtDate(reqDoc.createdAt)}. Aguardando confirmação.`);
    } else if (reqDoc && (reqDoc.status === 'aceito' || reqDoc.status === 'recusado')) {
      banner = h('p', { class: 'muted', style: 'font-size:.85rem' }, `Seu último pedido de movimentação foi ${reqDoc.status} pelo ADM${reqDoc.decidedAt ? ` em ${fmtDate(reqDoc.decidedAt)}` : ''}.`);
    }

    body.replaceChildren(
      banner,
      statList([
        ['PIB', FMT.usd(v.pib)], ['População', FMT.n(v.pop)], ['PIB per capita', FMT.usd2(c.pc)],
        ['Urbanização', FMT.pct(v.urb)], ['Estabilidade', FMT.pct(v.est)], ['Burocracia', FMT.pct(v.bur)],
        ['Tecnologia', FMT.n(v.tec)], ['Orçamento', withWas('orc', 'usd'), c.orc < 0 ? 'neg' : null]]),
      sec('Níveis', F_NIV, [], true),
      sec('Exército', F_EX, ['ex_recrut', 'ex_total', 'ex_sal', 'ex_manut'], true),
      sec('Marinha', F_MR, ['mr_custo'], false, U_MR),
      sec('Aeronáutica', F_AE, ['ae_manut'], false, U_AE),
      sec('Veículos', F_VC, ['vc_manut'], false, U_VC),
      sec('Arsenal Especial', F_AS, ['as_manut'], false, U_AS));
  }
  cleanupCountry();
  const u1 = S.db.onDoc('cdata_pub', code, d => { pubDoc = d; render(); });
  const u2 = S.db.onDoc('unit_requests', code, d => { const sig = JSON.stringify(d || {}); if (sig === box._rsig) return; box._rsig = sig; reqDoc = d; render(); });
  S.countryUnsub = () => { u1(); u2(); };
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
    getV(code)[key] = parseNum(el.value);
    refresh(code); updateTop();
  }

  function mkInput(r, c, key, kind) {
    const el = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', class: `cell ${kind}`, 'aria-label': `${FIELD_LABEL[key]} — ${c.name}` });
    el.addEventListener('input', () => { liveFormat(el); onInput(c.code, key, el); });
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

  function mkUnitInput(r, c, k, which, key) {
    const el = h('input', { type: 'number', step: '1', min: '0', class: 'cell n', 'aria-label': `${FIELD_LABEL[key]} — ${c.name}` });
    el.addEventListener('change', () => {
      const v = getV(c.code);
      touched.add(c.code); unsaved.add(c.code);
      rebalance(v, k, which, el.value === '' ? 0 : el.value);
      refresh(c.code); updateTop(); commit(c.code);
    });
    r.inputs.set(key, el);
    return el;
  }
  function mkTotalInput(r, c, k, l) {
    const el = h('input', { type: 'number', step: '1', min: '0', class: 'cell n', 'aria-label': `Total de ${l} — ${c.name}` });
    el.addEventListener('change', () => {
      touched.add(c.code); unsaved.add(c.code);
      setTotal(getV(c.code), k, el.value === '' ? 0 : el.value);
      refresh(c.code); updateTop(); commit(c.code);
    });
    r.totals.set(k, el);
    return el;
  }
  function unitCards(c, r, U) {
    return U.map(([k, l]) => h('div', { class: 'unitcard' }, h('strong', {}, l),
      h('div', { class: 'fgrid' },
        h('label', {}, 'Ativos', mkUnitInput(r, c, k, 'a', k)),
        h('label', {}, 'Reserva', mkUnitInput(r, c, k, 'r', k + '_r')),
        h('label', {}, 'Estoque', mkUnitInput(r, c, k, 'e', k + '_e')),
        h('label', {}, 'Total', mkTotalInput(r, c, k, l)))));
  }

  function detailContent(c, r) {
    return h('div', { class: 'detailbox' },
      DETAIL_SECTIONS.map(s => {
        const uk = new Set((s.units || []).flatMap(([k]) => [k, k + '_r', k + '_e']));
        return h('section', {},
          h('h4', { class: 'part-title' }, s.title),
          s.units ? h('p', { class: 'muted', style: 'font-size:.8rem' }, 'Ao aumentar Reserva ou Estoque, os Ativos diminuem sozinhos (o total se mantém). Para comprar/perder unidades, mude o Total.') : null,
          h('div', { class: 'fgrid' },
            s.inputs.filter(([k]) => !uk.has(k)).map(([k, l, t]) => h('label', {}, l, mkInput(r, c, k, t)))),
          s.units ? h('div', { class: 'unitgrid' }, unitCards(c, r, s.units)) : null,
          h('div', { class: 'fgrid' },
            s.calcs.map(k => h('div', { class: 'calcf' },
              h('span', {}, CALC_DEFS[k].label), mkCalc(r, k, 'b'), h('small', { class: 'muted' }, `Fórmula: ${CALC_DEFS[k].formula}`)))));
      }),
      h('div', { class: 'row', style: 'margin-top:.8rem' },
        h('button', { type: 'button', class: 'secondary', onclick: () => discard(c.code) }, 'Descartar alterações pendentes'),
        h('button', { type: 'button', class: 'secondary', onclick: () => reloadSeed([c.code]) }, 'Recarregar da planilha'),
        h('button', { type: 'button', onclick: () => sendCodes([c.code]) }, 'Enviar este país')));
  }

  function buildRow(c) {
    const r = { inputs: new Map(), calcs: new Map(), totals: new Map(), open: false };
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
      if (document.activeElement !== el) el.value = fmtInp(v[k] == null ? 0 : v[k]);
      el.classList.toggle('pend', !!pv && (Number(v[k]) || 0) !== (Number(pv[k]) || 0));
    }
    for (const [k, el] of r.totals) {
      if (document.activeElement !== el) el.value = unitTotal(v, k);
      el.classList.toggle('pend', !!pv && unitTotal(v, k) !== unitTotal(pv, k));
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
  /* Recarrega os valores da planilha (dados-iniciais.js) como rascunho. Substitui o que o ADM digitou. */
  async function reloadSeed(codes) {
    codes = codes.filter(cd => seedV(cd));
    if (!codes.length) { toast('Nenhum desses países tem dados na planilha.'); return; }
    const alvo = codes.length === 1 ? BY_CODE[codes[0]].name : `${codes.length} países`;
    if (!confirm(`Recarregar da planilha: ${alvo}?\n\nOs valores que você digitou no site para esse(s) país(es) serão SUBSTITUÍDOS pelos da planilha. Eles ficam "Pendentes" até você clicar em "Confirmar envio da atualização".\n\nPaíses criados/divididos ou anexados aqui podem perder essas mudanças.`)) return;
    try {
      const now = Date.now();
      await Promise.all(codes.map(cd => S.db.setDoc('cdata_draft', cd, { code: cd, v: seedV(cd), updatedAt: now, updatedBy: S.session.name })));
      codes.forEach(cd => { touched.delete(cd); unsaved.delete(cd); delete local[cd]; });
      resync();
      toast(`Dados da planilha carregados (${codes.length}).`);
    } catch (e) { console.error(e); toast('Falha ao recarregar da planilha.'); }
  }
  const reloadBtn = h('button', { type: 'button', class: 'secondary', onclick: () => reloadSeed(COUNTRIES.map(c => c.code)) }, 'Recarregar todos da planilha');
  pubBtn.addEventListener('click', () => {
    const codes = COUNTRIES.filter(c => isPend(c.code)).map(c => c.code);
    if (codes.length) sendCodes(codes);
  });

  /* Pedidos de movimentação (ativos/reserva/estoque) enviados pelos jogadores */
  let reqs = [];
  const reqBox = h('div', { class: 'card', hidden: true });
  const fmtT = t => `ativos ${t[0]} · reserva ${t[1]} · estoque ${t[2]}`;
  async function decide(req, accept) {
    const code = req.id, nome = BY_CODE[code] ? BY_CODE[code].name : code;
    try {
      if (accept) {
        const [dr, pu] = await Promise.all([S.db.getDoc('cdata_draft', code), S.db.getDoc('cdata_pub', code)]);
        const cur = pu && pu.v ? { ...zerosV(), ...pu.v } : (dr && dr.v ? { ...zerosV(), ...dr.v } : (seedV(code) || zerosV()));
        const stale = Object.keys(req.units).filter(k => !/_[re]$/.test(k)).some(k => unitTotal(cur, k) !== (Number(req.units[k]) || 0) + (Number(req.units[k + '_r']) || 0) + (Number(req.units[k + '_e']) || 0));
        if (stale && !confirm(`Os totais de ${nome} mudaram desde o pedido do jogador. Aplicar mesmo assim?`)) return;
        const baseDraft = dr && dr.v ? { ...zerosV(), ...dr.v } : { ...cur };
        const by = S.session.name || 'adm';
        await S.db.setDoc('cdata_draft', code, { code, v: { ...baseDraft, ...req.units }, updatedAt: Date.now(), updatedBy: by });
        if (pu && pu.v) {
          const nv = { ...cur, ...req.units };
          await S.db.setDoc('cdata_pub', code, { code, v: nv, calc: calcCountry(nv), publishedAt: pu.publishedAt || Date.now(), publishedBy: pu.publishedBy || by });
        }
      }
      const { id: _omit, ...rest } = req;
      await S.db.setDoc('unit_requests', code, { ...rest, status: accept ? 'aceito' : 'recusado', decidedAt: Date.now() });
      delete local[code];
      toast(accept ? `Movimentação de ${nome} aceita.` : `Pedido de ${nome} recusado.`);
    } catch (e) { console.error(e); toast('Falha ao responder o pedido.'); }
  }
  function drawReqs() {
    const list = reqs.filter(r => r.status === 'pendente');
    reqBox.hidden = !list.length;
    reqBox.replaceChildren(h('h3', {}, `Pedidos de movimentação dos jogadores (${list.length})`),
      h('p', { class: 'muted' }, 'Ao aceitar, as unidades são movidas e o jogador já vê o resultado. Recusar não muda nada.'),
      list.map(r => h('div', { class: 'unitcard', style: 'margin:.4rem 0' },
        h('strong', {}, `${r.countryName}${r.playerName ? ` — ${r.playerName}` : ''}`), h('small', { class: 'muted' }, ` ${fmtDate(r.createdAt)}`),
        h('ul', {}, (r.changes || []).map(ch => h('li', {}, `${ch.label}: ${fmtT(ch.before)}  →  ${fmtT(ch.after)}`))),
        h('div', { class: 'row' },
          h('button', { type: 'button', onclick: () => decide(r, true) }, 'Aceitar'),
          h('button', { type: 'button', class: 'secondary', onclick: () => decide(r, false) }, 'Recusar')))));
  }
  const u3 = S.db.onCol('unit_requests', l => { reqs = l; drawReqs(); });

  COUNTRIES.forEach(c => tbody.append(buildRow(c).tr));
  COUNTRIES.forEach(c => refresh(c.code));
  updateTop();
  S.refreshFormulas = () => { COUNTRIES.forEach(c => refresh(c.code)); updateTop(); };

  const u1 = S.db.onCol('cdata_draft', l => { draft = new Map(l.map(d => [d.id, d])); resync(); });
  const u2 = S.db.onCol('cdata_pub', l => { pub = new Map(l.map(d => [d.id, d])); resync(); });
  S.liveUnsub = () => { u1(); u2(); u3(); };

  const th = t => h('th', {}, t);
  return h('div', {},
    h('div', { class: 'card' },
      h('h3', {}, 'Dados dos países'),
      h('p', { class: 'muted' }, 'Edite os valores nas caixinhas. As colunas cinzas (PIB per capita e Orçamento) são calculadas pelas fórmulas e mudam sozinhas. Tudo o que você altera fica ', h('b', {}, 'Pendente'),
        ' (amarelo) e só chega aos jogadores e à página pública depois de clicar em "Confirmar envio da atualização". Clique em "Detalhes" para editar Exército, Marinha, Aeronáutica, Veículos e Arsenal.')),
    reqBox,
    h('div', { class: 'pubbar' }, pubBtn, info, reloadBtn),
    h('div', { class: 'toolbar' },
      h('label', { class: 'row' }, onlyPend, 'Mostrar só os pendentes'), search),
    h('div', { class: 'tablewrap' },
      h('table', { class: 'list dados' },
        h('thead', {}, h('tr', {}, th('País'), th('PIB (US$)'), th('População'), th('PIB per capita'), th('Urbanização %'),
          th('Estabilidade %'), th('Burocracia %'), th('Tecnologia'), th('Orçamento'), th('Situação'), th('Ações'))), tbody)));
}

/* =====================================================================
   LISTA DE PAÍSES DINÂMICA, CRIAR PAÍS (dividir um país) E BANDEIRAS
   ---------------------------------------------------------------------
   - meta/countries ... { custom: [países criados], removed: [códigos excluídos] }
   - flags/{código} ... { dataUrl } bandeira enviada pelo ADM
   ===================================================================== */

const customList = () => (S.cmeta && S.cmeta.custom) || [];
const removedList = () => (S.cmeta && S.cmeta.removed) || [];

/* Monta a lista ativa: países da planilha + criados − excluídos */
function rebuildCountries() {
  const removed = new Set(removedList());
  const all = [...BASE_COUNTRIES, ...customList().map(c => ({ code: c.code, name: c.name, custom: true }))];
  const active = all.filter(c => !removed.has(c.code)).sort((a, b) => collator.compare(a.name, b.name));
  COUNTRIES.length = 0;
  COUNTRIES.push(...active);
  for (const k of Object.keys(BY_CODE)) delete BY_CODE[k];
  [...RESERVE_COUNTRIES, ...all].forEach(c => { BY_CODE[c.code] = c; });
}
function onCountriesChanged() {
  if (S.view === 'home' && S.refreshGrid) S.refreshGrid();
  if (S.view === 'admin') {
    if (S.refreshAdminCountries) S.refreshAdminCountries();
    if (S.refreshAdminPlayers) S.refreshAdminPlayers();
  }
}

/* ---------- Divisão de recursos ---------- */
const unitKeys = f => f.map(x => x[0]).filter(k => !/_(disc|manut|cap|equip)$/.test(k));
const SPLIT_GROUPS = [   // [id, rótulo, campos que são repartidos por porcentagem]
  ['pop', 'População', ['pop']],
  ['pib', 'PIB', ['pib']],
  ['ex', 'Exército', F_EX.map(f => f[0]).filter(k => k !== 'ex_disc')],
  ['mr', 'Marinha', F_MR.map(f => f[0]).filter(k => k !== 'mr_disc')],
  ['ae', 'Aeronáutica', F_AE.map(f => f[0]).filter(k => k !== 'ae_disc')],
  ['vc', 'Veículos', F_VC.map(f => f[0])],
  ['as', 'Arsenal Especial', F_AS.map(f => f[0])]
];
/* Campos que o ADM define na mão em cada país novo */
const MANUAL_FIELDS = [['tec', 'Tecnologia (civil)', 'n'], ['niv_ex', 'Nível militar (Exército)', 'n'],
  ['niv_ae', 'Nível da Aeronáutica', 'n'], ['niv_mr', 'Nível naval (Marinha)', 'n'],
  ['est', 'Estabilidade (%)', 'pct'], ['bur', 'Burocracia (%)', 'pct'], ['urb', 'Urbanização (%)', 'pct']];

/* Arredonda PARA CIMA (o toFixed evita 7,000000000000001 virar 8) */
const ceilSafe = x => Math.ceil(Number(x.toFixed(6)));

/* Divide `src` entre os países novos. Cada porcentagem vale sobre o valor ORIGINAL da origem.
   O que o novo país recebe é arredondado para cima e sai da origem (nunca deixa negativo). */
function splitCountry(src, plans) {
  const novos = plans.map(p => ({ ...src, ...p.manual }));
  const origem = { ...src };
  for (const [gid, , keys] of SPLIT_GROUPS) {
    for (const k of keys) {
      const orig = Number(src[k]) || 0;
      let resto = orig;
      plans.forEach((p, i) => {
        const take = Math.min(ceilSafe(orig * p.pct[gid] / 100), resto);
        novos[i][k] = take;
        resto -= take;
      });
      origem[k] = resto;
    }
  }
  return { novos, origem };
}

/* Escolhe o código do país novo: se o nome é de um país que saiu da lista (ex.: Croácia), reaproveita
   o código dele (e a bandeira); senão cria "x-nome". */
function allocCode(name, taken) {
  const n = norm(name);
  const r = RESERVE_COUNTRIES.find(c => norm(c.name) === n && !taken.has(c.code));
  if (r) return r.code;
  const slug = 'x-' + (n.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'pais');
  let code = slug, i = 2;
  while (taken.has(code)) code = `${slug}-${i++}`;
  return code;
}

/* Lê uma imagem escolhida e devolve um data URL pequeno (até 240 px de largura) */
function readFlagFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) return reject(new Error('Escolha um arquivo de imagem (PNG, JPG, SVG...).'));
    if (file.size > 5 * 1024 * 1024) return reject(new Error('A imagem é grande demais (máximo 5 MB).'));
    const fr = new FileReader();
    fr.onerror = () => reject(new Error('Não consegui ler o arquivo.'));
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Não consegui abrir essa imagem.'));
      img.onload = () => {
        const w0 = img.naturalWidth || 300, h0 = img.naturalHeight || 200;
        const scale = Math.min(1, 240 / w0);
        const cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(w0 * scale));
        cv.height = Math.max(1, Math.round(h0 * scale));
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        let out = cv.toDataURL('image/png');
        if (out.length > 300000) out = cv.toDataURL('image/jpeg', 0.85);
        resolve(out);
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

/* Apaga o que sobrou de um país criado (rascunho, publicado, bandeira e linha da vitrine pública) */
async function purgeCountryData(code) {
  await Promise.all([S.db.deleteDoc('cdata_draft', code), S.db.deleteDoc('cdata_pub', code), S.db.deleteDoc('flags', code)]);
  if (S.pubAll && S.pubAll[code]) await S.db.setDoc('cdata_public', 'all', { countries: { ...S.pubAll, [code]: null }, updatedAt: Date.now() });
}

/* ---------- ADM: aba "Criar país" ---------- */
function adminCreate() {
  const GROUP_IDS = SPLIT_GROUPS.map(g => g[0]);
  let srcV = null;
  const blocks = [];
  const srcSel = h('select', { 'aria-label': 'País de origem', onchange: () => loadSource(true) });
  const nInput = h('input', { type: 'number', min: 1, max: 10, step: 1, value: 1, 'aria-label': 'Quantos países novos', oninput: () => syncBlocks() });
  const delSrc = h('input', { type: 'checkbox', onchange: () => updatePreview() });
  const blocksBox = h('div');
  const previewBox = h('div');
  const msg = h('p', { class: 'error' });
  const mgr = h('div');
  const createBtn = h('button', { type: 'button', class: 'big', onclick: () => create() }, 'Criar país(es)');

  function fillSources() {
    const keep = srcSel.value || 'yu';
    srcSel.replaceChildren(...COUNTRIES.map(c => h('option', { value: c.code }, c.name)));
    if (COUNTRIES.some(c => c.code === keep)) srcSel.value = keep;
  }

  async function loadSource(resetManual) {
    const code = srcSel.value;
    if (!code) return;
    let d = null;
    try { d = await S.db.getDoc('cdata_draft', code); } catch (e) { /* usa a planilha */ }
    if (srcSel.value !== code) return;
    srcV = d && d.v ? { ...zerosV(), ...d.v } : (seedV(code) || zerosV());
    if (resetManual) blocks.forEach(fillManual);
    updatePreview();
  }
  const fillManual = b => { if (srcV) MANUAL_FIELDS.forEach(([k]) => { b.manual[k].value = srcV[k] == null ? 0 : srcV[k]; }); };

  function makeBlock(i) {
    const b = { groups: {}, manual: {}, flagData: null };
    b.name = h('input', { type: 'text', maxlength: 60, placeholder: 'Ex.: Croácia', 'aria-label': `Nome do novo país ${i + 1}`, oninput: () => updatePreview() });
    b.thumb = h('img', { class: 'flag', alt: '', hidden: true });
    b.file = h('input', { type: 'file', accept: 'image/*', 'aria-label': `Bandeira do novo país ${i + 1}` });
    b.file.addEventListener('change', async () => {
      b.flagData = null; b.thumb.hidden = true; msg.textContent = '';
      if (!b.file.files[0]) return;
      try { b.flagData = await readFlagFile(b.file.files[0]); b.thumb.src = b.flagData; b.thumb.hidden = false; }
      catch (e) { msg.textContent = e.message; b.file.value = ''; }
    });
    b.general = h('input', { type: 'number', min: 0, max: 100, step: 'any', value: 10, class: 'cell pct', 'aria-label': `Porcentagem geral do novo país ${i + 1}`, oninput: () => updatePreview() });
    SPLIT_GROUPS.forEach(([gid, label]) => {
      b.groups[gid] = h('input', { type: 'number', min: 0, max: 100, step: 'any', class: 'cell pct', placeholder: '= geral', 'aria-label': `${label} (%) do novo país ${i + 1}`, oninput: () => updatePreview() });
    });
    MANUAL_FIELDS.forEach(([k, l, t]) => {
      b.manual[k] = h('input', { type: 'number', step: 'any', class: `cell ${t}`, 'aria-label': `${l} do novo país ${i + 1}`, oninput: () => updatePreview() });
    });
    b.el = h('div', { class: 'card newc' },
      h('h4', {}, `Novo país ${i + 1}`),
      h('div', { class: 'fgrid' },
        h('label', {}, 'Nome do país', b.name),
        h('label', {}, 'Bandeira (opcional)', b.file, b.thumb),
        h('label', {}, '% do país de origem (vale para todos os recursos)', b.general)),
      h('details', { style: 'margin:.6rem 0' }, h('summary', {}, 'Usar uma porcentagem diferente para algum recurso (opcional)'),
        h('p', { class: 'muted' }, 'Campo vazio = usa a porcentagem geral acima.'),
        h('div', { class: 'fgrid' }, SPLIT_GROUPS.map(([gid, label]) => h('label', {}, `${label} (%)`, b.groups[gid])))),
      h('h5', { style: 'margin-top:.6rem' }, 'Dados definidos por você (já começam iguais aos do país de origem)'),
      h('div', { class: 'fgrid' }, MANUAL_FIELDS.map(([k, l]) => h('label', {}, l, b.manual[k]))));
    fillManual(b);
    return b;
  }

  function syncBlocks() {
    const n = Math.max(1, Math.min(10, Math.floor(Number(nInput.value) || 1)));
    while (blocks.length < n) blocks.push(makeBlock(blocks.length));
    while (blocks.length > n) blocks.pop();
    blocksBox.replaceChildren(...blocks.map(b => b.el));
    updatePreview();
  }

  function readPlans() {
    return blocks.map(b => {
      const general = Number(b.general.value) || 0;
      const pct = {};
      GROUP_IDS.forEach(g => { const t = b.groups[g].value; pct[g] = t === '' ? general : (Number(t) || 0); });
      const manual = {};
      MANUAL_FIELDS.forEach(([k]) => { manual[k] = Number(b.manual[k].value) || 0; });
      return { name: b.name.value.trim(), pct, manual, flagData: b.flagData };
    });
  }
  function pctError(plans) {
    for (const [i, p] of plans.entries()) {
      for (const [g, label] of SPLIT_GROUPS) if (p.pct[g] < 0 || p.pct[g] > 100) return `A porcentagem de ${label} do novo país ${i + 1} precisa ficar entre 0 e 100.`;
    }
    for (const [g, label] of SPLIT_GROUPS) {
      const total = plans.reduce((a, p) => a + p.pct[g], 0);
      if (total > 100 + 1e-9) return `As porcentagens de ${label} somam ${total.toLocaleString('pt-BR')}% (o máximo é 100%).`;
    }
    return '';
  }
  function nameError(plans) {
    const exist = new Set(COUNTRIES.map(c => norm(c.name)));
    const seen = new Set();
    for (const [i, p] of plans.entries()) {
      if (!p.name) return `Dê um nome ao novo país ${i + 1}.`;
      const n = norm(p.name);
      if (exist.has(n)) return `Já existe um país chamado "${p.name}".`;
      if (seen.has(n)) return `O nome "${p.name}" está repetido.`;
      seen.add(n);
    }
    return '';
  }

  const total = (v, f) => unitKeys(f).reduce((a, k) => a + (Number(v[k]) || 0), 0);
  const PREVIEW_ROWS = [
    ['População', v => FMT.n(v.pop)], ['PIB', v => FMT.usd(v.pib)],
    ['Tropas do Exército', v => FMT.n(total(v, F_EX))], ['Navios', v => FMT.n(total(v, F_MR))],
    ['Aeronaves', v => FMT.n(total(v, F_AE))], ['Veículos', v => FMT.n(total(v, F_VC))],
    ['Armas especiais', v => FMT.n(total(v, F_AS))], ['Orçamento', v => FMT.usd(calcCountry(v).orc)]
  ];
  function updatePreview() {
    msg.textContent = '';
    if (!srcV || !blocks.length) { previewBox.replaceChildren(); return; }
    const plans = readPlans();
    const bad = pctError(plans);
    if (bad) { previewBox.replaceChildren(h('div', { class: 'notice err' }, bad)); return; }
    const { novos, origem } = splitCountry(srcV, plans);
    const srcName = (BY_CODE[srcSel.value] || {}).name || '';
    const cols = [[`${srcName} (antes)`, srcV], [delSrc.checked ? `${srcName} (será excluído)` : `${srcName} (depois)`, origem],
      ...novos.map((v, i) => [plans[i].name || `Novo país ${i + 1}`, v])];
    const notes = [];
    if (delSrc.checked) {
      const sobra = SPLIT_GROUPS.map(([g, label]) => [label, 100 - plans.reduce((a, p) => a + p.pct[g], 0)]).filter(([, r]) => r > 1e-9);
      if (sobra.length) notes.push(h('div', { class: 'notice err' }, `Atenção: como ${srcName} será excluído, o que sobrar dele se perde — ${sobra.map(([l, r]) => `${l} ${r.toLocaleString('pt-BR')}%`).join(', ')}.`));
    }
    previewBox.replaceChildren(
      h('h4', {}, 'Prévia do resultado'),
      h('div', { class: 'tablewrap' }, h('table', { class: 'list dados pub' },
        h('thead', {}, h('tr', {}, h('th', {}, ''), ...cols.map(([t]) => h('th', {}, t)))),
        h('tbody', {}, PREVIEW_ROWS.map(([label, f]) => h('tr', {}, h('td', {}, label), ...cols.map(([, v]) => h('td', { class: 'num' }, f(v)))))))),
      ...notes);
  }

  async function create() {
    msg.textContent = '';
    const plans = readPlans();
    const err = pctError(plans) || nameError(plans);
    if (err) { msg.textContent = err; return; }
    const src = srcSel.value, srcName = BY_CODE[src].name, del = delSrc.checked;
    if (del && S.players.some(p => p.countryId === src)) {
      msg.textContent = `${srcName} já tem um jogador. Exclua a conta dele na aba Contas antes de excluir o país.`; return;
    }
    if (!confirm(`Criar ${plans.length} país(es) a partir de ${srcName}?\n\n${plans.map(p => `• ${p.name}`).join('\n')}\n\n${del ? `${srcName} será EXCLUÍDO do site.` : `${srcName} perde os recursos repassados.`}\n\nOs valores novos ficam PENDENTES até você clicar em "Confirmar envio da atualização" na aba Dados dos países.`)) return;
    createBtn.disabled = true;
    try {
      const d = await S.db.getDoc('cdata_draft', src);
      const base = d && d.v ? { ...zerosV(), ...d.v } : (seedV(src) || zerosV());
      const { novos, origem } = splitCountry(base, plans);
      const now = Date.now(), by = S.session.name;
      const taken = new Set([...BASE_COUNTRIES.map(c => c.code), ...customList().map(c => c.code)]);
      const codes = plans.map(p => { const c = allocCode(p.name, taken); taken.add(c); return c; });
      for (let i = 0; i < plans.length; i++) {
        await S.db.setDoc('cdata_draft', codes[i], { code: codes[i], v: novos[i], updatedAt: now, updatedBy: by });
        if (plans[i].flagData) await S.db.setDoc('flags', codes[i], { code: codes[i], dataUrl: plans[i].flagData, updatedAt: now, updatedBy: by });
      }
      if (!del) await S.db.setDoc('cdata_draft', src, { code: src, v: origem, updatedAt: now, updatedBy: by });
      const custom = [...customList(), ...plans.map((p, i) => ({ code: codes[i], name: p.name, origin: src, createdAt: now, createdBy: by }))];
      const removed = del ? [...new Set([...removedList(), src])] : removedList();
      await S.db.setDoc('meta', 'countries', { custom, removed, updatedAt: now });
      toast(`${plans.length} país(es) criado(s). Falta confirmar o envio na aba Dados dos países.`);
      nInput.value = 1; delSrc.checked = false; blocks.length = 0;
      fillSources(); syncBlocks(); await loadSource(true);
    } catch (e) { console.error(e); msg.textContent = 'Não foi possível criar os países. Tente de novo.'; }
    createBtn.disabled = false;
  }

  /* Países criados (podem ser excluídos) e países excluídos (podem voltar) */
  function drawMgr() {
    const removed = removedList();
    const criados = customList().filter(c => !removed.includes(c.code));
    mgr.replaceChildren(
      h('div', { class: 'card' }, h('h3', {}, 'Países criados por você'),
        criados.length ? h('table', { class: 'list' }, h('tbody', {}, criados.map(c => h('tr', {},
          h('td', {}, h('span', { class: 'row' }, flagImg(c.code, true), c.name)),
          h('td', { class: 'muted' }, `a partir de ${(BY_CODE[c.origin] || {}).name || c.origin}`),
          h('td', {}, h('button', { type: 'button', class: 'danger', onclick: () => deleteCustom(c) }, 'Excluir')))))) : h('p', { class: 'muted' }, 'Nenhum ainda.')),
      h('div', { class: 'card' }, h('h3', {}, 'Países excluídos do site'),
        removed.length ? h('table', { class: 'list' }, h('tbody', {}, removed.map(code => h('tr', {},
          h('td', {}, (BY_CODE[code] || { name: code }).name),
          h('td', {}, h('button', { type: 'button', class: 'secondary', onclick: () => restore(code) }, 'Restaurar')))))) : h('p', { class: 'muted' }, 'Nenhum.')));
  }
  async function deleteCustom(c) {
    if (S.players.some(p => p.countryId === c.code)) { toast(`${c.name} já tem um jogador. Exclua a conta dele na aba Contas primeiro.`); return; }
    if (!confirm(`Excluir o país criado "${c.name}"?\n\nOs dados dele são apagados e NÃO voltam para o país de origem.`)) return;
    try {
      await S.db.setDoc('meta', 'countries', { custom: customList().filter(x => x.code !== c.code), removed: removedList().filter(x => x !== c.code), updatedAt: Date.now() });
      await purgeCountryData(c.code);
      toast(`${c.name} excluído.`);
    } catch (e) { console.error(e); toast('Falha ao excluir.'); }
  }
  async function restore(code) {
    const name = (BY_CODE[code] || {}).name || code;
    if (COUNTRIES.some(c => norm(c.name) === norm(name))) { toast(`Já existe outro país chamado "${name}".`); return; }
    try {
      await S.db.setDoc('meta', 'countries', { custom: customList(), removed: removedList().filter(x => x !== code), updatedAt: Date.now() });
      toast(`${name} voltou para o site. Confira os dados na aba Dados dos países.`);
    } catch (e) { toast('Falha ao restaurar.'); }
  }

  S.refreshAdminCountries = () => { fillSources(); loadSource(false); drawMgr(); };
  fillSources(); syncBlocks(); loadSource(true); drawMgr();
  return h('div', {},
    h('div', { class: 'card' },
      h('h3', {}, 'Criar país a partir de outro'),
      h('p', { class: 'muted' }, 'Escolha o país de origem e quantos países novos nascem dele. Cada país novo recebe uma porcentagem dos recursos da origem (população, PIB, tropas, navios, aeronaves, veículos e armas), sempre arredondada para cima, e esse valor sai da origem. Tecnologia, níveis, estabilidade e burocracia você define na mão. Exemplo: com 25%, a Croácia recebe 25 de cada 100 habitantes e a Iugoslávia fica com 75.'),
      h('div', { class: 'fgrid' },
        h('label', {}, 'País de origem', srcSel),
        h('label', {}, 'Quantos países novos? (1 a 10)', nInput),
        h('label', { class: 'row', style: 'align-self:end' }, delSrc, 'Excluir o país de origem depois de criar')),
      blocksBox, previewBox, msg,
      h('div', { class: 'row', style: 'margin-top:1rem' }, createBtn)),
    mgr);
}

/* ---------- ADM: aba "Bandeiras" ---------- */
function adminFlags() {
  let pending = null;
  const sel = h('select', { 'aria-label': 'País', onchange: () => drawPrev() }, COUNTRIES.map(c => h('option', { value: c.code }, c.name)));
  const file = h('input', { type: 'file', accept: 'image/*', 'aria-label': 'Imagem da bandeira' });
  const prev = h('div', { class: 'row flagprev' });
  const msg = h('p', { class: 'error' });
  const saveBtn = h('button', { type: 'button', disabled: true, onclick: () => save() }, 'Salvar bandeira');
  const rmBtn = h('button', { type: 'button', class: 'secondary', onclick: () => remove() }, 'Voltar à bandeira padrão');
  const big = src => h('img', { class: 'flagbig', src, alt: '' });

  function drawPrev() {
    pending = null; file.value = ''; saveBtn.disabled = true; msg.textContent = '';
    const code = sel.value;
    if (!code) { prev.replaceChildren(); return; }
    rmBtn.hidden = !S.flags[code];
    prev.replaceChildren(h('div', {}, h('p', { class: 'muted' }, 'Bandeira atual'), big(flagSrc(code, 320))));
  }
  file.addEventListener('change', async () => {
    msg.textContent = ''; pending = null; saveBtn.disabled = true;
    if (!file.files[0]) return;
    try {
      pending = await readFlagFile(file.files[0]);
      saveBtn.disabled = false;
      prev.replaceChildren(h('div', {}, h('p', { class: 'muted' }, 'Bandeira atual'), big(flagSrc(sel.value, 320))),
        h('div', {}, h('p', { class: 'muted' }, 'Nova bandeira'), big(pending)));
    } catch (e) { msg.textContent = e.message; file.value = ''; }
  });
  async function save() {
    const code = sel.value, data = pending;
    if (!data) return;
    try {
      await S.db.setDoc('flags', code, { code, dataUrl: data, updatedAt: Date.now(), updatedBy: S.session.name });
      S.flags[code] = data;
      toast(`Bandeira de ${BY_CODE[code].name} salva.`);
      drawPrev();
    } catch (e) { console.error(e); msg.textContent = 'Não foi possível salvar a bandeira.'; }
  }
  async function remove() {
    const code = sel.value;
    if (!confirm(`Voltar à bandeira padrão de ${BY_CODE[code].name}?`)) return;
    try { await S.db.deleteDoc('flags', code); delete S.flags[code]; toast('Bandeira padrão restaurada.'); drawPrev(); }
    catch (e) { msg.textContent = 'Não foi possível remover.'; }
  }
  S.refreshAdminCountries = () => { const keep = sel.value; sel.replaceChildren(...COUNTRIES.map(c => h('option', { value: c.code }, c.name))); if (COUNTRIES.some(c => c.code === keep)) sel.value = keep; if (sel.value !== keep) drawPrev(); };
  drawPrev();
  return h('div', { class: 'card' },
    h('h3', {}, 'Bandeiras'),
    h('p', { class: 'muted' }, 'Escolha um país, selecione uma imagem do seu computador e clique em Salvar. A imagem é reduzida automaticamente. Funciona para países novos e para os que já existem.'),
    h('div', { class: 'fgrid' }, h('label', {}, 'País', sel), h('label', {}, 'Imagem da bandeira', file)),
    prev, msg,
    h('div', { class: 'row', style: 'margin-top:.8rem' }, saveBtn, rmBtn));
}

/* =====================================================================
   ANEXAR PAÍS: o vencedor recebe uma parcela dos recursos do anexado
   ===================================================================== */
const TOTAL_ANNEX_PCT = 70;   // "anexação total" leva 70% de tudo (o resto se perde); mude aqui se quiser

/* Passa `pct[grupo]`% dos recursos do anexado para o vencedor (arredondado para cima, nunca passa do que existe).
   Estabilidade, burocracia, tecnologia, níveis, urbanização e disciplina de cada país não mudam. */
function annexCountry(win, ann, pct) {
  const vencedor = { ...win }, anexado = { ...ann };
  for (const [gid, , keys] of SPLIT_GROUPS) {
    for (const k of keys) {
      const orig = Number(ann[k]) || 0;
      const take = Math.min(ceilSafe(orig * pct[gid] / 100), orig);
      vencedor[k] = (Number(win[k]) || 0) + take;
      anexado[k] = orig - take;
    }
  }
  return { vencedor, anexado };
}

async function loadDraftV(code) {
  let d = null;
  try { d = await S.db.getDoc('cdata_draft', code); } catch (e) { /* usa a planilha */ }
  return d && d.v ? { ...zerosV(), ...d.v } : (seedV(code) || zerosV());
}

/* ---------- ADM: aba "Anexar país" ---------- */
function adminAnnex() {
  const GROUP_IDS = SPLIT_GROUPS.map(g => g[0]);
  let winV = null, annV = null;
  const mkSel = label => h('select', { 'aria-label': label, onchange: () => load() });
  const winSel = mkSel('Vencedor'), annSel = mkSel('Anexado');
  const general = h('input', { type: 'number', min: 0, max: 100, step: 'any', value: 30, class: 'cell pct', 'aria-label': 'Porcentagem geral', oninput: () => updatePreview() });
  const groups = {};
  SPLIT_GROUPS.forEach(([gid, label]) => {
    groups[gid] = h('input', { type: 'number', min: 0, max: 100, step: 'any', class: 'cell pct', placeholder: '= geral', 'aria-label': `${label} (%)`, oninput: () => updatePreview() });
  });
  const delAnn = h('input', { type: 'checkbox', onchange: () => updatePreview() });
  const previewBox = h('div');
  const msg = h('p', { class: 'error' });
  const btnPartial = h('button', { type: 'button', class: 'big', onclick: () => run(false) }, 'Anexar');
  const btnTotal = h('button', { type: 'button', class: 'big danger', onclick: () => run(true) }, `Anexação total (${TOTAL_ANNEX_PCT}%)`);

  function fillSelects() {
    const kw = winSel.value, ka = annSel.value;
    for (const sel of [winSel, annSel]) sel.replaceChildren(...COUNTRIES.map(c => h('option', { value: c.code }, c.name)));
    winSel.value = COUNTRIES.some(c => c.code === kw) ? kw : COUNTRIES[0].code;
    annSel.value = COUNTRIES.some(c => c.code === ka) ? ka : (COUNTRIES.find(c => c.code !== winSel.value) || COUNTRIES[0]).code;
  }
  async function load() {
    const w = winSel.value, a = annSel.value;
    const [wv, av] = await Promise.all([loadDraftV(w), loadDraftV(a)]);
    if (winSel.value !== w || annSel.value !== a) return;
    winV = wv; annV = av;
    updatePreview();
  }

  function readPct(total) {
    const g = total ? TOTAL_ANNEX_PCT : (Number(general.value) || 0);
    const pct = {};
    GROUP_IDS.forEach(id => { const t = groups[id].value; pct[id] = total || t === '' ? g : (Number(t) || 0); });
    return pct;
  }
  function pctError(pct) {
    for (const [g, label] of SPLIT_GROUPS) if (pct[g] < 0 || pct[g] > 100) return `A porcentagem de ${label} precisa ficar entre 0 e 100.`;
    return '';
  }

  const total = (v, f) => unitKeys(f).reduce((a, k) => a + (Number(v[k]) || 0), 0);
  const ROWS = [
    ['População', v => FMT.n(v.pop)], ['PIB', v => FMT.usd(v.pib)],
    ['Tropas do Exército', v => FMT.n(total(v, F_EX))], ['Navios', v => FMT.n(total(v, F_MR))],
    ['Aeronaves', v => FMT.n(total(v, F_AE))], ['Veículos', v => FMT.n(total(v, F_VC))],
    ['Armas especiais', v => FMT.n(total(v, F_AS))], ['Orçamento', v => FMT.usd(calcCountry(v).orc)]
  ];
  function updatePreview(totalMode) {
    msg.textContent = '';
    if (!winV || !annV) { previewBox.replaceChildren(); return; }
    if (winSel.value === annSel.value) { previewBox.replaceChildren(h('div', { class: 'notice err' }, 'Escolha dois países diferentes.')); return; }
    const pct = readPct(!!totalMode);
    const bad = pctError(pct);
    if (bad) { previewBox.replaceChildren(h('div', { class: 'notice err' }, bad)); return; }
    const { vencedor, anexado } = annexCountry(winV, annV, pct);
    const wn = BY_CODE[winSel.value].name, an = BY_CODE[annSel.value].name;
    const cols = [[`${wn} (antes)`, winV], [`${wn} (depois)`, vencedor], [`${an} (antes)`, annV],
      [delAnn.checked ? `${an} (será excluído)` : `${an} (depois)`, anexado]];
    const notes = [];
    if (delAnn.checked) {
      const sobra = SPLIT_GROUPS.map(([g, label]) => [label, 100 - pct[g]]).filter(([, r]) => r > 1e-9);
      if (sobra.length) notes.push(h('div', { class: 'notice err' }, `Atenção: como ${an} será excluído, o que sobrar dele se perde — ${sobra.map(([l, r]) => `${l} ${r.toLocaleString('pt-BR')}%`).join(', ')}.`));
    }
    previewBox.replaceChildren(
      h('h4', {}, 'Prévia do resultado'),
      h('div', { class: 'tablewrap' }, h('table', { class: 'list dados pub' },
        h('thead', {}, h('tr', {}, h('th', {}, ''), ...cols.map(([t]) => h('th', {}, t)))),
        h('tbody', {}, ROWS.map(([label, f]) => h('tr', {}, h('td', {}, label), ...cols.map(([, v]) => h('td', { class: 'num' }, f(v)))))))),
      ...notes);
  }

  async function run(totalMode) {
    msg.textContent = '';
    const w = winSel.value, a = annSel.value;
    if (!w || !a || w === a) { msg.textContent = 'Escolha dois países diferentes.'; return; }
    if (totalMode) { delAnn.checked = true; }          // anexação total: o país deixa de existir
    const pct = readPct(totalMode);
    const bad = pctError(pct);
    if (bad) { msg.textContent = bad; return; }
    updatePreview(totalMode);
    const wn = BY_CODE[w].name, an = BY_CODE[a].name, del = delAnn.checked;
    if (del && S.players.some(p => p.countryId === a)) {
      msg.textContent = `${an} já tem um jogador. Exclua a conta dele na aba Contas antes de excluir o país.`; return;
    }
    const desc = totalMode ? `ANEXAÇÃO TOTAL: ${wn} fica com ${TOTAL_ANNEX_PCT}% de tudo de ${an}, e ${an} é EXCLUÍDO do site (o restante se perde).`
      : `${wn} recebe ${general.value || 0}% dos recursos de ${an}${del ? `, e ${an} é EXCLUÍDO do site (o restante se perde)` : ''}.`;
    if (!confirm(`${desc}\n\nOs valores novos ficam PENDENTES até você clicar em "Confirmar envio da atualização" na aba Dados dos países.\n\nContinuar?`)) return;
    btnPartial.disabled = btnTotal.disabled = true;
    try {
      const [wv, av] = await Promise.all([loadDraftV(w), loadDraftV(a)]);
      const { vencedor, anexado } = annexCountry(wv, av, pct);
      const now = Date.now(), by = S.session.name;
      await S.db.setDoc('cdata_draft', w, { code: w, v: vencedor, updatedAt: now, updatedBy: by });
      if (del) await S.db.setDoc('meta', 'countries', { custom: customList(), removed: [...new Set([...removedList(), a])], updatedAt: now });
      else await S.db.setDoc('cdata_draft', a, { code: a, v: anexado, updatedAt: now, updatedBy: by });
      toast(`${an} anexado por ${wn}. Falta confirmar o envio na aba Dados dos países.`);
      delAnn.checked = false;
      fillSelects(); await load();
    } catch (e) { console.error(e); msg.textContent = 'Não foi possível anexar. Tente de novo.'; }
    btnPartial.disabled = btnTotal.disabled = false;
  }

  S.refreshAdminCountries = () => { fillSelects(); load(); };
  fillSelects(); load();
  return h('div', { class: 'card' },
    h('h3', {}, 'Anexar país'),
    h('p', { class: 'muted' }, `O Vencedor recebe uma porcentagem dos recursos do Anexado (população, PIB, tropas, navios, aeronaves, veículos, armas, manutenções e capacidades de produção), sempre arredondada para cima; o Anexado perde o mesmo tanto. Tecnologia, níveis, estabilidade, burocracia e urbanização de cada um não mudam (ajuste na aba Dados dos países). "Anexação total" leva ${TOTAL_ANNEX_PCT}% de tudo e exclui o Anexado do site.`),
    h('div', { class: 'fgrid' },
      h('label', {}, 'Vencedor', winSel),
      h('label', {}, 'Anexado', annSel),
      h('label', {}, '% dos recursos do Anexado que passam ao Vencedor', general),
      h('label', { class: 'row', style: 'align-self:end' }, delAnn, 'Excluir o país anexado depois')),
    h('details', { style: 'margin:.6rem 0' }, h('summary', {}, 'Usar uma porcentagem diferente para algum recurso (opcional)'),
      h('p', { class: 'muted' }, 'Campo vazio = usa a porcentagem geral acima.'),
      h('div', { class: 'fgrid' }, SPLIT_GROUPS.map(([gid, label]) => h('label', {}, `${label} (%)`, groups[gid])))),
    previewBox, msg,
    h('div', { class: 'row', style: 'margin-top:1rem' }, btnPartial, btnTotal));
}


/* =====================================================================
   PRODUÇÃO: pedidos dos jogadores, regras do dado, entregas por turno
   ===================================================================== */
const N_PROD = 5;
const PROD_CATS = [['aero', 'Aeronaves', U_AE], ['terr', 'Terrestres', U_VC], ['navio', 'Navios', U_MR], ['arsenal', 'Arsenal Especial', U_AS], ['inf', 'Infantaria (esquadras próprias)', []]];
const PROD_LABEL = Object.fromEntries(PROD_CATS.flatMap(c => c[2]).map(([k, l]) => [k, l]));
const PROD_CAT_LABEL = Object.fromEntries(PROD_CATS.map(([c, l]) => [c, l]));
const itemBase = it => it.base || it.key;
const prodDur = k => Math.max(1, Math.round(Number(FORM['d_' + k]) || 1));
const readCol = c => new Promise(res => {
  let un = null, done = false;
  un = S.db.onCol(c, l => { if (done) return; done = true; res(l); setTimeout(() => un && un(), 0); });
});

/* Regras (do pedido do ADM). Devolve o plano: status + entregas [{turn, qty}] em turnos absolutos.
   - Aeronáutica com 2+ turnos (regra longa): 12 = 20% no mesmo turno + 10%/turno; 10–11 = 10% agora + 10%/turno;
     8–9 = 10%/turno a partir do próximo; 6–7 = 5%/turno a partir do próximo.
   - Tempo de 1 turno (aeronáutica) e TERRESTRES (tabela curta): 12 = tudo; 10–11 = 50% agora + 50% no próximo;
     8–9 = 30% agora + 35% + 35%; 6–7 = 25% por turno nos 4 turnos seguintes.
     (Terrestres de 2 turnos: mesma tabela, atrasada em 1 turno.)
   - Navios (e Arsenal Especial): entrega tudo ao concluir. 12 = metade do tempo; 10–11 = tempo normal; 8–9 = +1; 6–7 = +2.
   - Dado 1 = evento (nada entregue, ADM resolve); dado 2–5 = deu errado (nada acontece). */
function prodPlan(cat, key, dado, turn, qty) {
  const D = prodDur(key);
  if (dado === 1) return { status: 'evento', entries: [], rule: 'Dado 1 — aconteceu um evento; nada é entregue até o ADM resolver' };
  if (!(dado >= 6)) return { status: 'falhou', entries: [], rule: `Dado ${dado} — a produção deu errado` };
  const band = dado === 12 ? '12' : dado >= 10 ? '10-11' : dado >= 8 ? '8-9' : '6-7';
  let steps, rule;                       // steps: [offset em turnos, % do pedido]
  if (cat === 'navio' || cat === 'arsenal') {
    const t = Math.max(1, band === '12' ? Math.ceil(D / 2) : band === '10-11' ? D : band === '8-9' ? D + 1 : D + 2);
    steps = [[t, 100]];
    rule = `Dado ${dado}: entrega tudo em ${t} turno(s) (tempo normal: ${D})`;
  } else if (cat === 'aero' && D >= 2) {
    const rep = (from, n, pct) => Array.from({ length: n }, (_, i) => [from + i, pct]);
    steps = band === '12' ? [[0, 20], ...rep(1, 8, 10)] : band === '10-11' ? [[0, 10], ...rep(1, 9, 10)]
      : band === '8-9' ? rep(1, 10, 10) : rep(1, 20, 5);
    rule = `Dado ${dado}: ` + ({ '12': '20% agora + 10% por turno', '10-11': '10% agora + 10% por turno', '8-9': '10% por turno a partir do próximo', '6-7': '5% por turno a partir do próximo' })[band];
  } else {
    const shift = cat === 'terr' ? D - 1 : 0;
    const t = { '12': [[0, 100]], '10-11': [[0, 50], [1, 50]], '8-9': [[0, 30], [1, 35], [2, 35]], '6-7': [[1, 25], [2, 25], [3, 25], [4, 25]] }[band];
    steps = t.map(([o, p]) => [o + shift, p]);
    rule = `Dado ${dado}: ` + ({ '12': 'tudo', '10-11': '50% agora e 50% no próximo', '8-9': '30% agora, 35% e 35% nos dois seguintes', '6-7': '25% por turno nos 4 seguintes' })[band] + (shift ? ` (+${shift} turno de atraso)` : '');
  }
  const entries = []; let cum = 0, given = 0;
  steps.forEach(([off, pct], i) => {
    cum += pct;
    const target = i === steps.length - 1 ? qty : Math.min(qty, Math.round(qty * cum / 100));
    const q = target - given; given = target;
    if (q > 0) { const tt = turn + off, last = entries[entries.length - 1]; if (last && last.turn === tt) last.qty += q; else entries.push({ turn: tt, qty: q }); }
  });
  return { status: 'andamento', entries, rule };
}

const delivered = o => (o.entries || []).filter(e => (o.applied || []).includes(e.turn)).reduce((t, e) => t + e.qty, 0);
const totalQty = o => (o.entries || []).reduce((t, e) => t + e.qty, 0);

/* Soma/subtrai unidades de um país (publicado e rascunho). Nunca deixa ficar negativo. */
async function patchCountryV(code, fn) {
  const [dr, pu] = await Promise.all([S.db.getDoc('cdata_draft', code), S.db.getDoc('cdata_pub', code)]);
  const base = pu && pu.v ? { ...zerosV(), ...pu.v } : (dr && dr.v ? { ...zerosV(), ...dr.v } : (seedV(code) || zerosV()));
  const bd = dr && dr.v ? { ...zerosV(), ...dr.v } : { ...base };
  const b0 = JSON.stringify(base), d0 = JSON.stringify(bd);
  fn(base); fn(bd);
  if (JSON.stringify(base) === b0 && JSON.stringify(bd) === d0 && dr && dr.v) return;   // nada mudou: não grava
  const by = (S.session && S.session.name) || 'sistema';
  await S.db.setDoc('cdata_draft', code, { code, v: bd, updatedAt: Date.now(), updatedBy: by });
  if (pu && pu.v) await S.db.setDoc('cdata_pub', code, { code, v: base, calc: calcCountry(base), publishedAt: pu.publishedAt || Date.now(), publishedBy: pu.publishedBy || by });
}
async function applyUnitDeltas(code, deltas) {
  const entries = Object.entries(deltas).filter(([, d]) => d);
  if (!entries.length) return;
  const gen = {}; let touched = false;
  for (const [k, d] of entries) {
    if (!k.startsWith('dz:')) { gen[k] = (gen[k] || 0) + d; continue; }
    const f = await S.db.getDoc('fleet', k.slice(3)); if (!f) continue;
    await S.db.setDoc('fleet', k.slice(3), { a: Math.max(0, (Number(f.a) || 0) + d) });
    touched = true;
    if (f.cat === 'inf' && f.key) gen[f.key] = (gen[f.key] || 0) + d;      // esquadra entregue: soma nos soldados
  }
  const add = (v, k, d) => setTotal(v, k, unitTotal(v, k) + d);
  if (Object.keys(gen).length) await patchCountryV(code, v => Object.entries(gen).forEach(([k, d]) => add(v, k, d)));
  if (touched) await recalcDesignMaint(code);
}
async function applyDeltaMap(map) { for (const [code, d] of map) await applyUnitDeltas(code, d); }
function addDelta(map, code, key, d) { const m = map.get(code) || {}; m[key] = (m[key] || 0) + d; map.set(code, m); }

/* Deixa cada pedido com as entregas certas para o turno atual (serve para avançar E para voltar). */
async function reconcileProduction(turn) {
  const orders = await readCol('prod_orders'), deltas = new Map();
  const jobs = [];
  orders.forEach(o => {
    const want = (o.entries || []).filter(e => e.turn <= turn).map(e => e.turn), had = o.applied || [];
    const plus = (o.entries || []).filter(e => want.includes(e.turn) && !had.includes(e.turn)).reduce((t, e) => t + e.qty, 0);
    const minus = (o.entries || []).filter(e => had.includes(e.turn) && !want.includes(e.turn)).reduce((t, e) => t + e.qty, 0);
    if (plus - minus) addDelta(deltas, o.countryId, o.key, plus - minus);
    const status = (o.status === 'andamento' || o.status === 'concluido') ? (want.length === (o.entries || []).length ? 'concluido' : 'andamento') : o.status;
    if (plus || minus || status !== o.status || want.length !== had.length) {
      const { id, ...rest } = o; jobs.push(S.db.setDoc('prod_orders', id, { ...rest, applied: want, status }));
    }
  });
  await applyDeltaMap(deltas);
  await Promise.all(jobs);
}

/* Apaga pedidos (desfazendo o que já foi entregue deles). */
async function removeOrders(pred) {
  const sel = (await readCol('prod_orders')).filter(pred), deltas = new Map();
  sel.forEach(o => { const t = delivered(o); if (t) addDelta(deltas, o.countryId, o.key, -t); });
  await applyDeltaMap(deltas);
  await Promise.all(sel.map(o => S.db.deleteDoc('prod_orders', o.id)));
}

/* Cria os pedidos a partir do turno enviado + dados do julgamento, e entrega o que já vence neste turno. */
async function createOrders(doc, verdicts) {
  await removeOrders(o => o.turn === doc.turn && o.countryId === doc.countryId);
  const jobs = [];
  (doc.internal || []).forEach((p, i) => {
    if (!p || p.kind !== 'prod' || !p.cat) return;
    const v = (verdicts || [])[i] || {};
    (p.items || []).forEach(it => {
      const qty = Math.floor(Number(it.qty) || 0); if (qty < 1) return;
      const plan = prodPlan(p.cat, itemBase(it), Number(v.dado), doc.turn, qty);
      jobs.push(S.db.setDoc('prod_orders', `${doc.turn}_${doc.countryId}_${i}_${it.key}`, {
        turn: doc.turn, countryId: doc.countryId, countryName: doc.countryName, cat: p.cat, key: it.key, base: itemBase(it),
        label: it.label || PROD_LABEL[it.key] || it.key, qty, dado: Number(v.dado) || 0, status: plan.status, rule: plan.rule,
        duration: prodDur(itemBase(it)), entries: plan.entries, applied: [], createdAt: Date.now()
      }));
    });
  });
  await Promise.all(jobs);
  await reconcileProduction(S.currentTurn);
}

/* Voltar o turno: os julgamentos de `to` em diante ficam "desfeitos" (textos mantidos), as produções
   desses turnos são recriadas ao reenviar, e as entregas de turnos posteriores são desfeitas. */
async function rewindTurn(to) {
  const results = (await readCol('results')).filter(r => r.turn >= to && r.judgedAt && !r.hidden);
  await Promise.all(results.map(r => { const { id, ...rest } = r; return S.db.setDoc('results', id, { ...rest, hidden: true, hiddenAt: Date.now() }); }));
  await removeOrders(o => o.turn >= to);
  return results.length;
}

/* ---------- JOGADOR: aba Produções ---------- */
function renderProducoes(container, me) {
  container.replaceChildren(h('p', { class: 'muted' }, 'Carregando…'));
  let orders = [], acts = [], results = [], ready = 0;
  const draw = () => {
    if (ready !== 7) return;
    const judged = new Set(results.filter(r => r.judgedAt && !r.hidden).map(r => r.turn));
    const prodOf = a => (a.internal || []).filter(p => p && p.kind === 'prod' && p.cat);
    const waiting = acts.filter(a => !judged.has(a.turn) && prodOf(a).length).sort((a, b) => a.turn - b.turn);
    const act = orders.filter(o => o.status === 'andamento' || o.status === 'evento'), fin = orders.filter(o => !(o.status === 'andamento' || o.status === 'evento'));
    const byTurn = (a, b) => b.turn - a.turn || collator.compare(a.label, b.label);
    const card = o => {
      const got = delivered(o), tot = totalQty(o), pct = tot ? Math.round(100 * got / tot) : 0;
      const stTxt = { andamento: 'Em andamento', concluido: 'Concluída', falhou: 'Deu errado', evento: '⚠ Evento — aguarde o ADM' }[o.status] || o.status;
      return h('article', { class: 'act prodcard' + (o.status === 'evento' ? ' evt' : '') },
        h('h5', {}, `${FMT.n(o.qty)} × ${o.label}`, h('span', { class: 'badge' + (o.status === 'concluido' ? '' : ' off'), style: 'margin-left:.5rem' }, stTxt)),
        h('p', { class: 'muted', style: 'margin:.1rem 0' }, `${PROD_CAT_LABEL[o.cat] || ''} · pedido no ${turnLabel(o.turn)} · dado ${o.dado}`),
        o.status === 'falhou' ? h('p', { style: 'margin:.1rem 0' }, 'A produção deu errado: nada será entregue.') : null,
        tot ? h('div', { class: 'progress', title: `${pct}%` }, h('div', { style: `width:${pct}%` })) : null,
        tot ? h('p', { style: 'margin:.2rem 0' }, `Entregue: ${FMT.n(got)} de ${FMT.n(tot)} (${pct}%)`) : null,
        (o.applied || []).length ? h('div', { class: 'chips' }, (o.entries || []).filter(e => (o.applied || []).includes(e.turn)).map(e => h('span', { class: 'chip done' }, `T${e.turn}: +${FMT.n(e.qty)}`))) : null);
    };
    container.replaceChildren(h('div', { class: 'card' },
      h('h3', {}, 'Produções'),
      h('p', { class: 'muted' }, 'Pedidos feitos nas ações internas do tipo "Produção". Quando o ADM passa o turno, a produção avança e o que ficar pronto entra direto nos Ativos do seu país.'),
      waiting.length ? h('div', {}, h('h4', { class: 'part-title' }, 'Aguardando julgamento do ADM'),
        waiting.map(a => h('article', { class: 'act' }, h('h5', {}, `Pedido do ${turnLabel(a.turn)} · enviado em ${fmtDate(a.submittedAt)}`),
          prodOf(a).map(p => h('p', {}, h('b', {}, `${PROD_CAT_LABEL[p.cat]}: `), (p.items || []).map(it => `${it.qty} × ${it.label}`).join(', ')))))) : null,
      h('h4', { class: 'part-title' }, 'Em andamento'),
      act.length ? act.sort(byTurn).map(card) : h('p', { class: 'muted' }, 'Nenhuma produção em andamento.'),
      fin.length ? h('div', {}, h('h4', { class: 'part-title' }, 'Concluídas / sem entrega'), fin.sort(byTurn).map(card)) : null));
  };
  const u1 = S.db.onCol('prod_orders', l => { orders = l; ready |= 1; draw(); }, 'countryId', me.countryId);
  const u2 = S.db.onCol('actions', l => { acts = l; ready |= 2; draw(); }, 'countryId', me.countryId);
  const u3 = S.db.onCol('results', l => { results = l; ready |= 4; draw(); }, 'countryId', me.countryId);
  S.liveUnsub = () => { u1(); u2(); u3(); };
}

/* ---------- ADM: aba Produções (visão geral) ---------- */
function adminProductions() {
  const area = h('div');
  let orders = [];
  const draw = () => {
    const list = orders.slice().sort((a, b) => (a.status === 'evento' ? -1 : 0) - (b.status === 'evento' ? -1 : 0) || collator.compare(a.countryName, b.countryName) || a.turn - b.turn);
    const ev = list.filter(o => o.status === 'evento').length;
    area.replaceChildren(
      h('p', { class: 'stats' }, `${list.length} pedido(s) de produção${ev ? ` · ⚠ ${ev} com evento (dado 1)` : ''}. Turno atual: ${turnLabel(S.currentTurn)}.`),
      list.length ? h('table', { class: 'pub' },
        h('thead', {}, h('tr', {}, ['País', 'Pedido', 'Item', 'Qtd', 'Dado', 'Situação', 'Entregue', 'Cronograma', ''].map(t => h('th', {}, t)))),
        h('tbody', {}, list.map(o => h('tr', { class: o.status === 'evento' ? 'evt' : '' },
          h('td', {}, o.countryName), h('td', {}, `T${o.turn}`), h('td', {}, `${o.label} (${PROD_CAT_LABEL[o.cat] || ''})`), h('td', {}, FMT.n(o.qty)), h('td', {}, o.dado),
          h('td', {}, { andamento: 'Em andamento', concluido: 'Concluída', falhou: 'Deu errado', evento: '⚠ EVENTO' }[o.status] || o.status),
          h('td', {}, `${FMT.n(delivered(o))}/${FMT.n(totalQty(o))}`),
          h('td', {}, (o.entries || []).map(e => `T${e.turn}:+${e.qty}${(o.applied || []).includes(e.turn) ? '✓' : ''}`).join(' ') || '—'),
          h('td', {}, h('button', { type: 'button', class: 'danger', onclick: async () => {
            if (!confirm(`Excluir o pedido "${o.qty} × ${o.label}" de ${o.countryName}?\n\nO que já foi entregue dele será retirado dos Ativos.`)) return;
            try { await removeOrders(x => x.id === o.id); toast('Pedido excluído.'); } catch (e) { toast('Falha ao excluir.'); }
          } }, 'Excluir')))))) : h('div', { class: 'notice' }, 'Nenhuma produção registrada ainda. Elas nascem quando você envia o julgamento de uma ação de produção.'),
      h('p', { class: 'muted' }, 'Para corrigir um dado (ou resolver um evento), edite o julgamento em "Turnos enviados" e envie de novo: os pedidos daquele país/turno são refeitos.'));
  };
  const u = S.db.onCol('prod_orders', l => { orders = l; draw(); });
  S.liveUnsub = u;
  return h('div', { class: 'card' }, h('h3', {}, 'Produções em andamento'), area);
}


/* =====================================================================
   PROJETOS PRÓPRIOS (construtores incorporados), FROTA COM NOME E FICHA,
   MANUTENÇÃO PELO PREÇO DO PROJETO E TRAVA DE CAPACIDADE DE PRODUÇÃO
   Coleção 'fleet': um documento por projeto de cada país
     { countryId, countryName, creatorId, creatorName, name, cat (aero|terr|navio|inf), key (tipo do jogo),
       modelo, cost (preço por unidade), tec, ficha, extra, a, r, e (ativos/reserva/estoque), createdAt }
   ===================================================================== */
const TYPE_LABEL = Object.fromEntries([...U_MR, ...U_AE, ...U_VC, ['ex_conscr', 'Conscritos'], ['ex_reg', 'Regulares'], ['ex_merc', 'Mercenários'], ['ex_oper', 'Operadores']]);
const CAP_KEY = { aero: 'ae_cap', terr: 'vc_cap', navio: 'mr_cap', arsenal: 'as_cap' };
const DZ_FIELD = { aero: 'dz_ae', terr: 'dz_vc', navio: 'dz_mr', inf: 'dz_ex' };
/* Pontos de capacidade que cada unidade ocupa (padrão 1). Para mudar um tipo: FORM['p_' + tipo]. */
const capPts = k => { const p = Number(FORM['p_' + k]); return p > 0 ? p : 1; };

/* Capacidade total, em uso e livre de cada categoria do país. Em uso = o que ainda não foi entregue + pedidos aguardando julgamento. */
async function capUsage(code) {
  const [pub, orders, acts, results] = await Promise.all([
    S.db.getDoc('cdata_pub', code), S.db.query('prod_orders', 'countryId', code),
    S.db.query('actions', 'countryId', code), S.db.query('results', 'countryId', code)]);
  const cap = {}, used = {};
  Object.entries(CAP_KEY).forEach(([c, k]) => { cap[c] = pub && pub.v ? Number(pub.v[k]) || 0 : 0; used[c] = 0; });
  orders.forEach(o => {
    if (!CAP_KEY[o.cat]) return;
    const rem = o.status === 'evento' ? o.qty : o.status === 'andamento' ? totalQty(o) - delivered(o) : 0;
    used[o.cat] += Math.max(0, rem) * capPts(itemBase(o));
  });
  const judged = new Set(results.filter(r => r.judgedAt && !r.hidden).map(r => r.turn));
  acts.filter(a => !judged.has(a.turn)).forEach(a => (a.internal || []).forEach(p => {
    if (p && p.kind === 'prod' && CAP_KEY[p.cat]) (p.items || []).forEach(it => { used[p.cat] += (Number(it.qty) || 0) * capPts(itemBase(it)); });
  }));
  return { cap, used };
}

/* Manutenção dos projetos: preço do projeto × (ativos + reserva×% + estoque×%). Grava nos campos automáticos dz_* do país. */
async function recalcDesignMaint(code) {
  const list = await S.db.query('fleet', 'countryId', code);
  const tot = { dz_ae: 0, dz_vc: 0, dz_mr: 0, dz_ex: 0 };
  list.forEach(f => {
    const k = DZ_FIELD[f.cat]; if (!k) return;
    tot[k] += (Number(f.cost) || 0) * ((Number(f.a) || 0) + (Number(f.r) || 0) * FORM.reserva_pct / 100 + (Number(f.e) || 0) * FORM.estoque_pct / 100);
  });
  await patchCountryV(code, v => Object.entries(tot).forEach(([k, x]) => { v[k] = Math.round(x); }));
}

async function saveProject(me, m) {
  if (!['aero', 'terr', 'navio', 'inf'].includes(m.cat) || !TYPE_LABEL[m.key]) throw new Error('projeto inválido');
  const f = m.ficha || {};
  const ficha = {
    head: f.head || {},
    stats: (f.stats || []).map(x => Array.isArray(x) ? { v: String(x[0]), l: String(x[1]) } : x),
    sections: (f.sections || []).map(sec => ({ t: sec.t || '', rows: (sec.rows || []).map(r => Array.isArray(r) ? { k: String(r[0]), v: String(r[1]) } : r), items: sec.items || [] }))
  };
  const designId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, id = `${me.countryId}_${designId}`;
  await S.db.setDoc('fleet', id, {
    designId, countryId: me.countryId, countryName: me.countryName, creatorId: me.countryId, creatorName: me.countryName,
    name: String(m.nome).slice(0, 80), cat: m.cat, key: m.key, modelo: m.modelo || '', cost: Number(m.custo) || 0,
    tec: Number(m.tec) || 0, ficha, extra: m.extra || {}, a: 0, r: 0, e: 0, createdAt: Date.now()
  });
}

const BUILDERS = [
  ['Aeronave (caça, bombardeiro, AWACS…)', 'aeronaves.html', 'niv_ae'], ['Helicóptero', 'helicopteros.html', 'niv_ae'],
  ['Drone', 'drones.html', 'niv_ae'], ['Veículo terrestre', 'terra.html', 'niv_ex'],
  ['Navio / submarino', 'mar.html', 'niv_mr'], ['Infantaria (modelo de esquadra)', 'infantaria.html', 'niv_ex']];

function openBuilder(me, page, level) {
  const iframe = h('iframe', { src: `${page}?embed=1&tec=${level}`, title: 'Construtor de projetos' });
  const close = () => { window.removeEventListener('message', onMsg); modal.remove(); };
  const onMsg = async e => {
    if (e.source !== iframe.contentWindow || !e.data || e.data.type !== 'projeto') return;
    try { await saveProject(me, e.data); toast('Projeto salvo! Ele já aparece na lista e na hora de produzir.'); }
    catch (err) { console.error(err); toast('Falha ao salvar o projeto.'); }
  };
  const modal = h('div', { class: 'dz-modal' },
    h('div', { class: 'bar' }, h('strong', {}, `Novo projeto — nível tecnológico ${level} (o do seu país)`), h('button', { type: 'button', onclick: close }, 'Fechar')), iframe);
  window.addEventListener('message', onMsg);
  document.body.appendChild(modal);
}

function fichaView(f) {
  const fi = f.ficha || {};
  return h('div', { class: 'fichamini' },
    fi.head && fi.head.sub ? h('p', { class: 'muted' }, fi.head.sub) : null,
    (fi.stats || []).length ? h('div', { class: 'fm-stats' }, fi.stats.map(s => h('div', {}, h('strong', {}, s.v), h('small', {}, s.l)))) : null,
    (fi.sections || []).map(sec => (sec.rows || []).length || (sec.items || []).length ? h('div', { class: 'fm-sec' }, h('h5', {}, sec.t),
      (sec.rows || []).length ? statList(sec.rows.map(r => [r.k, r.v])) : null,
      (sec.items || []).length ? h('ul', {}, sec.items.map(x => h('li', {}, x))) : null) : null));
}

function fleetCard(f, me, extraActions) {
  const tot = (Number(f.a) || 0) + (Number(f.r) || 0) + (Number(f.e) || 0);
  const foreign = f.creatorId && f.creatorId !== f.countryId;
  const det = h('details', { class: 'sent fleetcard' },
    h('summary', {}, h('strong', {}, '★ ' + f.name), h('span', { class: 'muted' }, ` — ${TYPE_LABEL[f.key] || f.key}${foreign ? ` · projeto de ${f.creatorName}` : ''} · total ${FMT.n(tot)}`)),
    h('div', { class: 'inner' },
      statList([['Tipo', TYPE_LABEL[f.key] || f.key], ['Modelo base', f.modelo || '—'], ['Preço do projeto (por unidade)', FMT.usd(f.cost)],
        ['Ativos', FMT.n(f.a || 0)], ['Reserva', FMT.n(f.r || 0)], ['Estoque', FMT.n(f.e || 0)],
        ['Manutenção atual deste projeto', FMT.usd((Number(f.cost) || 0) * ((Number(f.a) || 0) + (Number(f.r) || 0) * FORM.reserva_pct / 100 + (Number(f.e) || 0) * FORM.estoque_pct / 100))]]),
      fichaView(f), extraActions ? extraActions(f, tot) : null));
  return det;
}

function renderProjetos(container, me) {
  const sel = h('select', { 'aria-label': 'Tipo de projeto' }, BUILDERS.map(([l], i) => h('option', { value: i }, l)));
  const area = h('div');
  const start = h('button', { type: 'button', onclick: async () => {
    const [, page, nivKey] = BUILDERS[Number(sel.value)];
    let level = 40;
    try { const pub = await S.db.getDoc('cdata_pub', me.countryId); const v = pub && pub.v; if (v) level = Number(v[nivKey]) || Number(v.tec) || 40; } catch { /* usa 40 */ }
    openBuilder(me, page, Math.max(10, Math.min(100, Math.round(level))));
  } }, 'Criar novo projeto');
  container.replaceChildren(h('div', { class: 'card' },
    h('h3', {}, 'Projetos'),
    h('p', { class: 'muted' }, 'Aqui você cria equipamentos próprios (com nome e ficha) nos construtores. O nível tecnológico é o do seu país. Depois de salvar, o projeto aparece ao produzir (ação interna → Produção). Ao ser entregue, ele entra na lista abaixo com Ativos, Reserva e Estoque, e a manutenção usa o preço do projeto.'),
    h('div', { class: 'row' }, sel, start), area));
  const draw = list => {
    const rows = list.slice().sort((x, y) => collator.compare(x.name, y.name));
    area.replaceChildren(rows.length ? rows.map(f => fleetCard(f, me, (ff, tot) => tot > 0 ? moveBox(ff) : tot === 0
      ? h('div', { class: 'row', style: 'margin-top:.5rem' }, h('button', { type: 'button', class: 'danger', onclick: async () => {
          if (!confirm(`Excluir o projeto "${ff.name}"?`)) return;
          try { await S.db.deleteDoc('fleet', ff.id); toast('Projeto excluído.'); } catch { toast('Falha ao excluir.'); }
        } }, 'Excluir projeto')) : null))
      : h('p', { class: 'muted' }, 'Você ainda não criou nenhum projeto.'));
  };
  S.liveUnsub = S.db.onCol('fleet', draw, 'countryId', me.countryId);
}

/* ---------- ADM: aba Projetos (todos os projetos de todos os países) ---------- */
function adminFleet() {
  const area = h('div');
  const draw = list => {
    const rows = list.slice().sort((x, y) => collator.compare(x.countryName || '', y.countryName || '') || collator.compare(x.name, y.name));
    area.replaceChildren(
      h('p', { class: 'stats' }, `${rows.length} projeto(s). Edite Ativos / Reserva / Estoque e clique em Salvar: a manutenção do país é recalculada com o preço do projeto.`),
      rows.length ? h('table', { class: 'pub' },
        h('thead', {}, h('tr', {}, ['País dono', 'Projeto', 'Tipo', 'Criador', 'Preço / un.', 'Ativos', 'Reserva', 'Estoque', ''].map(t => h('th', {}, t)))),
        h('tbody', {}, rows.map(f => {
          const inp = v => { const i = h('input', { type: 'number', min: 0, step: 1, class: 'cell n' }); i.value = Number(v) || 0; return i; };
          const a = inp(f.a), r = inp(f.r), e = inp(f.e);
          return h('tr', {}, h('td', {}, f.countryName), h('td', {}, f.name), h('td', {}, TYPE_LABEL[f.key] || f.key), h('td', {}, f.creatorName),
            h('td', {}, FMT.usd(f.cost)), h('td', {}, a), h('td', {}, r), h('td', {}, e),
            h('td', {},
              h('button', { type: 'button', onclick: async () => {
                try {
                  await S.db.setDoc('fleet', f.id, { a: Math.max(0, Math.round(+a.value || 0)), r: Math.max(0, Math.round(+r.value || 0)), e: Math.max(0, Math.round(+e.value || 0)) });
                  await recalcDesignMaint(f.countryId); toast('Salvo.');
                } catch (x) { console.error(x); toast('Falha ao salvar.'); }
              } }, 'Salvar'), ' ',
              h('button', { type: 'button', class: 'danger', onclick: async () => {
                if (!confirm(`Excluir o projeto "${f.name}" de ${f.countryName}?`)) return;
                try { await S.db.deleteDoc('fleet', f.id); await recalcDesignMaint(f.countryId); toast('Excluído.'); } catch { toast('Falha ao excluir.'); }
              } }, 'Excluir')));
        }))) : h('div', { class: 'notice' }, 'Nenhum projeto criado ainda.'));
  };
  S.liveUnsub = S.db.onCol('fleet', draw);
  return h('div', { class: 'card' }, h('h3', {}, 'Projetos dos países'), area);
}

/* =====================================================================
   NEGÓCIOS: vendas entre países, parcelas com juros, calote e licitações
   Coleções: 'sales' (vendas), 'tenders' (licitações), 'bids' (ofertas de licitação)
   Venda: oferta → (comprador) aceita/recusa → (ADM) confirma/nega → parcelas (comprador paga ou dá calote)
   Parcela n vale  preço/N × (1 + juros% × (n−1))  e vence no turno da confirmação + (n−1).
   Pagamento confirmado move o orçamento daquele turno (campos automáticos neg_ent / neg_sai) e zera na virada do turno.
   ===================================================================== */
const stockOf = (v, k) => unitTotal(v, k);
async function loadSellerCtx(code) {
  const [pub, sales] = await Promise.all([S.db.getDoc('cdata_pub', code), S.db.query('sales', 'sellerId', code)]);
  const pend = {};
  sales.filter(s => s.status === 'oferta' || s.status === 'aceita').forEach(s => (s.items || []).forEach(it => { pend[it.key] = (pend[it.key] || 0) + (Number(it.qty) || 0); }));
  return { v: (pub && pub.v) || {}, pend };
}
const mkInstallments = (price, N, j, start) => Array.from({ length: N }, (_, i) => ({ n: i + 1, due: start + i, valor: Math.round(price / N * (1 + (j || 0) / 100 * i)), status: 'pendente' }));
const instTotal = s => (s.installments && s.installments.length ? s.installments : mkInstallments(Number(s.price) || 0, Number(s.parcelas) || 1, Number(s.juros) || 0, 0)).reduce((t, i) => t + i.valor, 0);

/* Seletor do que está no estoque do vendedor (genéricos + projetos), por categoria */
function makeStockPicker(getData, onChange, cat0, items0) {
  let cat = cat0 || '';
  const qtys = {};
  (items0 || []).forEach(it => { qtys[it.key] = it.qty; });
  const el = h('div', { class: 'prodlist' });
  const avail = key => {
    const { fleet, ctx } = getData(), pend = (ctx && ctx.pend) || {};
    if (key.startsWith('dz:')) { const f = fleet.find(x => x.id === key.slice(3)); return Math.max(0, (f ? Number(f.a) || 0 : 0) - (pend[key] || 0)); }
    return Math.max(0, stockOf((ctx && ctx.v) || {}, key) - (pend[key] || 0));
  };
  const allRows = () => {
    const C = PROD_CATS.find(z => z[0] === cat); if (!C) return [];
    const { fleet } = getData();
    return [...C[2].map(([k, l]) => ({ key: k, base: k, label: l })),
      ...fleet.filter(f => f.cat === cat).map(f => ({ key: 'dz:' + f.id, base: f.key, label: '★ ' + f.name }))];
  };
  const draw = () => {
    const rows = allRows().map(r => ({ ...r, max: avail(r.key) })).filter(r => r.max > 0);
    el.replaceChildren(!cat ? h('p', { class: 'muted' }, 'Escolha o tipo de equipamento.')
      : rows.length ? [h('p', { class: 'muted', style: 'margin:.2rem 0' }, 'Marque o que quer vender (disponível nos Ativos):'), rows.map(r => {
        const chk = h('input', { type: 'checkbox', 'aria-label': r.label }); chk.checked = r.key in qtys;
        const q = h('input', { type: 'number', min: 1, max: r.max, step: 1, class: 'cell n', placeholder: 'Qtd' });
        q.value = qtys[r.key] || ''; q.disabled = !chk.checked;
        chk.addEventListener('change', () => { if (chk.checked) { qtys[r.key] = 1; q.value = 1; q.disabled = false; } else { delete qtys[r.key]; q.value = ''; q.disabled = true; } onChange(); });
        q.addEventListener('input', () => { qtys[r.key] = Math.max(0, Math.min(r.max, Math.floor(Number(q.value) || 0))); onChange(); });
        return h('label', { class: 'prodrow' }, chk, h('span', {}, r.label, h('small', { class: 'muted' }, ` (disponível: ${FMT.n(r.max)})`)), q);
      })]
        : h('p', { class: 'notice' }, 'Você não tem nada disponível nessa categoria (só entram os Ativos que ainda não foram oferecidos).'));
  };
  draw();
  return {
    el, draw, cat: () => cat,
    setCat(c) { cat = c; Object.keys(qtys).forEach(k => delete qtys[k]); draw(); },
    get() { const all = Object.fromEntries(allRows().map(r => [r.key, r])); return Object.entries(qtys).filter(([k, q]) => q > 0 && all[k]).map(([k, q]) => ({ key: k, base: all[k].base, label: all[k].label, qty: Number(q) })); }
  };
}

const saleView = a => a && a.kind === 'sale' && a.sale
  ? h('div', { class: 'prodsum' }, h('b', {}, `Venda para ${a.sale.buyerName || a.sale.buyer} — ${PROD_CAT_LABEL[a.sale.cat] || a.sale.cat}: `),
    h('ul', { style: 'margin:.2rem 0' }, (a.sale.items || []).map(it => h('li', {}, `${FMT.n(it.qty)} × ${it.label}`))),
    h('p', { style: 'margin:.1rem 0' }, `Valor: ${FMT.usd(Number(a.budget) || 0)} · ${a.sale.parcelas}x · juros ${a.sale.juros || 0}% por parcela`))
  : null;

/* Mover Ativos / Reserva / Estoque de um projeto próprio */
function moveBox(f) {
  const mk = v => { const i = h('input', { type: 'number', min: 0, step: 1, class: 'cell n' }); i.value = Number(v) || 0; return i; };
  const a = mk(f.a), r = mk(f.r), e = mk(f.e), tot = (Number(f.a) || 0) + (Number(f.r) || 0) + (Number(f.e) || 0);
  const msg = h('span', { class: 'muted' });
  return h('div', { style: 'margin-top:.6rem' }, h('b', {}, 'Redistribuir entre Ativos, Reserva e Estoque'),
    h('div', { class: 'row', style: 'gap:.6rem;flex-wrap:wrap;margin:.3rem 0' }, h('label', {}, 'Ativos ', a), h('label', {}, 'Reserva ', r), h('label', {}, 'Estoque ', e),
      h('button', { type: 'button', onclick: async () => {
        const na = Math.round(+a.value || 0), nr = Math.round(+r.value || 0), ne = Math.round(+e.value || 0);
        if (na < 0 || nr < 0 || ne < 0 || na + nr + ne !== tot) { msg.textContent = `A soma precisa continuar ${FMT.n(tot)}.`; return; }
        try { await S.db.setDoc('fleet', f.id, { a: na, r: nr, e: ne }); toast('Atualizado. A manutenção é recalculada pelo ADM em instantes.'); } catch { toast('Falha ao salvar.'); }
      } }, 'Aplicar'), msg));
}

/* ---- caixa de negócios ---- */
async function recalcNegocios(code, turn) {
  const [as, bs] = await Promise.all([S.db.query('sales', 'sellerId', code), S.db.query('sales', 'buyerId', code)]);
  let ent = 0, sai = 0;
  const val = (s, i) => (mkInstallments(Number(s.price) || 0, Math.max(1, Math.min(12, Number(s.parcelas) || 1)), Number(s.juros) || 0, 0)[i.n - 1] || { valor: 0 }).valor;
  as.filter(s => s.status === 'confirmada').forEach(s => (s.installments || []).forEach(i => { if (i.status === 'paga' && i.paidTurn === turn) ent += val(s, i); }));
  bs.filter(s => s.status === 'confirmada').forEach(s => (s.installments || []).forEach(i => { if (i.status === 'paga' && i.paidTurn === turn) sai += val(s, i); }));
  await patchCountryV(code, v => { v.neg_ent = ent; v.neg_sai = sai; });
}
async function recalcNegociosAll(turn) {
  const ids = new Set();
  (await S.db.query('sales', 'status', 'confirmada')).forEach(s => { ids.add(s.sellerId); ids.add(s.buyerId); });
  for (const id of ids) await recalcNegocios(id, turn);
}
async function payInstallment(sale, n, result) {
  const inst = (sale.installments || []).map(x => x.n === n ? { ...x, status: result, paidTurn: S.currentTurn, paidAt: Date.now() } : x);
  await S.db.setDoc('sales', sale.id, { installments: inst });
}

/* ADM confirma: confere o estoque, transfere o equipamento e cria as parcelas */
async function confirmSale(sale) {
  const [spub, seller] = await Promise.all([S.db.getDoc('cdata_pub', sale.sellerId), S.db.query('fleet', 'countryId', sale.sellerId)]);
  const sv = (spub && spub.v) || {}, sd = {}, bd = {}, copies = [];
  for (const it of sale.items || []) {
    const q = Number(it.qty) || 0;
    if (it.key.startsWith('dz:')) {
      const f = seller.find(x => x.id === it.key.slice(3));
      if (!f || (Number(f.a) || 0) < q) throw new Error(`${sale.sellerName} não tem mais ${q} × ${it.label} nos Ativos.`);
      const did = f.designId || f.id.slice(String(f.countryId).length + 1), copyId = `${sale.buyerId}_${did}`;
      copies.push([copyId, f]);
      sd[it.key] = -q; bd['dz:' + copyId] = q;
    } else {
      if (stockOf(sv, it.key) < q) throw new Error(`${sale.sellerName} não tem mais ${q} × ${it.label}.`);
      sd[it.key] = -q; bd[it.key] = q;
    }
  }
  for (const [copyId, f] of copies) {
    if (!(await S.db.getDoc('fleet', copyId))) {
      const c = { ...f }; delete c.id;
      await S.db.setDoc('fleet', copyId, { ...c, designId: f.designId || copyId.slice(sale.buyerId.length + 1), countryId: sale.buyerId, countryName: sale.buyerName, a: 0, r: 0, e: 0 });
    }
  }
  await applyUnitDeltas(sale.sellerId, sd);
  await applyUnitDeltas(sale.buyerId, bd);
  const N = Math.max(1, Math.min(12, Number(sale.parcelas) || 1));
  await S.db.setDoc('sales', sale.id, { status: 'confirmada', confirmedTurn: S.currentTurn, confirmedAt: Date.now(), installments: mkInstallments(Number(sale.price) || 0, N, Number(sale.juros) || 0, S.currentTurn) });
}

const SALE_STATUS = { oferta: 'Aguardando o comprador', aceita: 'Aguardando confirmação do ADM', recusada: 'Recusada pelo comprador', negada: 'Negada pelo ADM', cancelada: 'Cancelada pelo vendedor', confirmada: 'Confirmada' };
const INST_STATUS = { pendente: 'a pagar', paga: 'paga', calote: 'CALOTE' };
const saleItems = s => h('ul', { style: 'margin:.2rem 0' }, (s.items || []).map(it => h('li', {}, `${FMT.n(it.qty)} × ${it.label}`)));
const saleTerms = s => `Valor ${FMT.usd(s.price)} · ${s.parcelas}x · juros ${s.juros || 0}% por parcela · total a pagar ${FMT.usd(instTotal(s))}`;
const instLine = (s, i) => `Parcela ${i.n}/${s.installments.length} — ${FMT.usd(i.valor)} — vence no ${turnLabel(i.due)} — ${INST_STATUS[i.status] || i.status}`;

function renderNegocios(container, me) {
  let sales = [], tenders = [], bids = [], fleet = [], ctx = { v: {}, pend: {} };
  const got = new Set();
  const un = [];
  const wrap = (name, col, setter, ...q) => un.push(S.db.onCol(col, l => { setter(l); got.add(name); if (got.size >= 4) draw(); }, ...q));
  wrap('s', 'sales', l => { sales = l; });
  wrap('t', 'tenders', l => { tenders = l; });
  wrap('b', 'bids', l => { bids = l; });
  wrap('f', 'fleet', l => { fleet = l; }, 'countryId', me.countryId);
  S.liveUnsub = () => un.forEach(u => u && u());
  const reload = () => loadSellerCtx(me.countryId).then(c => { ctx = c; if (got.size >= 4) draw(); }).catch(() => {});
  reload();
  container.replaceChildren(h('p', { class: 'muted' }, 'Carregando…'));

  const act = fn => async () => { try { await fn(); } catch (e) { console.error(e); toast(e.message || 'Falha. Tente de novo.'); } };
  const btn = (label, fn, cls) => h('button', { type: 'button', class: cls || '', onclick: act(fn) }, label);

  function tenderForm() {
    const title = h('input', { type: 'text', maxlength: 120, placeholder: 'O que você quer comprar? (título)' });
    const cat = h('select', {}, h('option', { value: '' }, '— tipo de equipamento —'), PROD_CATS.map(([c, l]) => h('option', { value: c }, l)));
    const qty = h('input', { type: 'number', min: 1, step: 1, placeholder: 'Quantidade desejada' });
    const max = h('input', { type: 'number', min: 0, step: 'any', placeholder: 'Orçamento máximo (US$, opcional)' });
    const txt = h('textarea', { rows: 3, maxlength: 1500, placeholder: 'Requisitos, prazo, condições…' });
    const msg = h('p', { class: 'error' });
    return h('div', {}, title, cat, qty, max, txt, msg, btn('Publicar licitação', async () => {
      if (!title.value.trim() || !cat.value || !(Number(qty.value) >= 1)) { msg.textContent = 'Preencha título, tipo e quantidade.'; return; }
      await S.db.setDoc('tenders', `${me.countryId}_${Date.now().toString(36)}`, { buyerId: me.countryId, buyerName: me.countryName, title: title.value.trim(), cat: cat.value,
        qty: Math.floor(Number(qty.value)), maxPrice: max.value === '' ? null : Number(max.value), text: txt.value.trim(), status: 'aberta', createdAt: Date.now() });
      toast('Licitação publicada.');
    }));
  }
  function bidForm(t) {
    const picker = makeStockPicker(() => ({ fleet, ctx }), () => {}, t.cat, []);
    const price = h('input', { type: 'number', min: 0, step: 'any', placeholder: 'Valor total da oferta (US$)' });
    const par = h('input', { type: 'number', min: 1, max: 12, step: 1, value: 1, class: 'cell n' });
    const jur = h('input', { type: 'number', min: 0, step: 'any', value: 0, class: 'cell n' });
    const txt = h('textarea', { rows: 3, maxlength: 1500, placeholder: 'Descreva o que você oferece e por que é uma boa escolha…' });
    const msg = h('p', { class: 'error' });
    return h('details', { class: 'sent' }, h('summary', {}, 'Fazer uma oferta'), h('div', { class: 'inner' }, picker.el, price,
      h('div', { class: 'row', style: 'gap:.8rem;flex-wrap:wrap;margin:.4rem 0' }, h('label', {}, 'Parcelas: ', par), h('label', {}, 'Juros por parcela (%): ', jur)), txt, msg,
      btn('Enviar oferta', async () => {
        const items = picker.get();
        if (!items.length || !(Number(price.value) > 0)) { msg.textContent = 'Marque o que oferece e informe o valor.'; return; }
        await S.db.setDoc('bids', `${t.id}_${me.countryId}_${Date.now().toString(36)}`, { tenderId: t.id, sellerId: me.countryId, sellerName: me.countryName, items,
          price: Number(price.value), parcelas: Math.max(1, Math.min(12, Math.round(+par.value || 1))), juros: Math.max(0, +jur.value || 0), text: txt.value.trim(), status: 'ativa', createdAt: Date.now() });
        toast('Oferta enviada.');
      })));
  }

  function draw() {
    const cur = S.currentTurn;
    const incoming = sales.filter(s => s.buyerId === me.countryId && s.status === 'oferta');
    const toPay = sales.filter(s => s.buyerId === me.countryId && s.status === 'confirmada');
    const mine = sales.filter(s => s.sellerId === me.countryId).sort((a, b) => b.createdAt - a.createdAt);
    const openT = tenders.filter(t => t.status === 'aberta' && t.buyerId !== me.countryId);
    const myT = tenders.filter(t => t.buyerId === me.countryId).sort((a, b) => b.createdAt - a.createdAt);
    container.replaceChildren(h('div', { class: 'card' },
      h('h3', {}, 'Negócios'),
      h('p', { class: 'muted' }, 'Vendas entre países e licitações. Para decretar uma venda, use uma ação externa do tipo "Decretar venda". O comprador aceita aqui, o ADM confirma e o equipamento muda de dono. O valor sai do orçamento do comprador e vai para o do vendedor quando cada parcela é paga.'),
      h('h4', { class: 'part-title' }, 'Ofertas de compra para você'),
      incoming.length ? incoming.map(s => h('article', { class: 'act' }, h('h5', {}, `${s.sellerName} quer vender para você`), saleItems(s), h('p', {}, saleTerms(s)),
        h('div', { class: 'row', style: 'gap:.5rem' }, btn('Aceitar', async () => { await S.db.setDoc('sales', s.id, { status: 'aceita', decidedAt: Date.now() }); toast('Aceita. Agora o ADM precisa confirmar.'); }),
          btn('Recusar', async () => { await S.db.setDoc('sales', s.id, { status: 'recusada', decidedAt: Date.now() }); }, 'danger'))))
        : h('p', { class: 'muted' }, 'Nenhuma oferta pendente.'),
      h('h4', { class: 'part-title' }, 'Parcelas que você deve pagar'),
      toPay.length ? toPay.map(s => h('article', { class: 'act' }, h('h5', {}, `Compra de ${s.sellerName}`), saleItems(s),
        (s.installments || []).map(i => h('div', { style: 'margin:.2rem 0' }, instLine(s, i), ' ',
          i.status === 'pendente' && i.due <= cur ? [btn('Pagar', async () => { await payInstallment(s, i.n, 'paga'); toast('Pagamento confirmado. O orçamento é atualizado pelo ADM em instantes.'); }), ' ',
            btn('Calotar', async () => { if (confirm('Dar calote nesta parcela? O vendedor e o ADM serão avisados.')) await payInstallment(s, i.n, 'calote'); }, 'danger')] : null))))
        : h('p', { class: 'muted' }, 'Nenhuma compra com parcelas.'),
      h('h4', { class: 'part-title' }, 'Suas vendas'),
      mine.length ? mine.map(s => h('article', { class: 'act' }, h('h5', {}, `Para ${s.buyerName} — ${SALE_STATUS[s.status] || s.status}`), saleItems(s), h('p', {}, saleTerms(s)),
        s.status === 'confirmada' ? (s.installments || []).map(i => h('div', { style: 'margin:.15rem 0' }, instLine(s, i))) : null,
        s.status === 'oferta' ? btn('Cancelar oferta', async () => { await S.db.setDoc('sales', s.id, { status: 'cancelada' }); reload(); }, 'danger') : null))
        : h('p', { class: 'muted' }, 'Você ainda não decretou nenhuma venda.'),
      h('h4', { class: 'part-title' }, 'Licitações abertas por outros países'),
      openT.length ? openT.map(t => h('article', { class: 'act' }, h('h5', {}, `${t.title} — ${t.buyerName}`),
        h('p', { class: 'muted' }, `${PROD_CAT_LABEL[t.cat]} · ${FMT.n(t.qty)} unidade(s)${t.maxPrice != null ? ` · orçamento máximo ${FMT.usd(t.maxPrice)}` : ''}`), h('p', { class: 'prewrap' }, t.text || ''), bidForm(t)))
        : h('p', { class: 'muted' }, 'Nenhuma licitação aberta.'),
      h('h4', { class: 'part-title' }, 'Suas licitações'),
      myT.map(t => {
        const tb = bids.filter(b => b.tenderId === t.id);
        return h('article', { class: 'act' }, h('h5', {}, `${t.title} — ${t.status === 'aberta' ? 'aberta' : 'encerrada'}`),
          h('p', { class: 'muted' }, `${PROD_CAT_LABEL[t.cat]} · ${FMT.n(t.qty)} unidade(s)`),
          tb.length ? tb.map(b => h('div', { class: 'unid-bid', style: 'border-top:1px dashed #9bb0c4;padding:.4rem 0' }, h('b', {}, `Oferta de ${b.sellerName}`), saleItems(b),
            h('p', {}, saleTerms(b)), b.text ? h('p', { class: 'prewrap' }, b.text) : null,
            t.status === 'aberta' && b.status === 'ativa' ? btn('Aceitar esta oferta', async () => {
              await S.db.setDoc('sales', `lic_${t.id}_${b.id}`, { turn: cur, sellerId: b.sellerId, sellerName: b.sellerName, buyerId: t.buyerId, buyerName: t.buyerName, cat: t.cat, items: b.items,
                price: b.price, parcelas: b.parcelas, juros: b.juros, title: `Licitação: ${t.title}`, status: 'aceita', source: 'licitacao', tenderId: t.id, createdAt: Date.now() });
              for (const o of tb) await S.db.setDoc('bids', o.id, { status: o.id === b.id ? 'aceita' : 'recusada' });
              await S.db.setDoc('tenders', t.id, { status: 'fechada' });
              toast('Oferta aceita. O ADM vai confirmar a venda.');
            }) : h('span', { class: 'muted' }, b.status === 'aceita' ? 'Aceita' : b.status === 'recusada' ? 'Recusada' : '')))
            : h('p', { class: 'muted' }, 'Ainda sem ofertas.'),
          t.status === 'aberta' ? btn('Encerrar licitação', async () => { await S.db.setDoc('tenders', t.id, { status: 'fechada' }); }, 'danger') : null);
      }),
      h('details', { class: 'sent' }, h('summary', {}, 'Abrir uma licitação'), h('div', { class: 'inner' }, tenderForm()))));
  }
}

/* ---------- ADM: aba Negócios ---------- */
function adminNegocios() {
  const area = h('div'); const un = [];
  let sales = [], tenders = [];
  const act = fn => async () => { try { await fn(); } catch (e) { console.error(e); toast(e.message || 'Falha.'); } };
  const draw = () => {
    const order = { aceita: 0, confirmada: 1, oferta: 2 };
    const list = sales.slice().sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9) || b.createdAt - a.createdAt);
    const waiting = list.filter(s => s.status === 'aceita').length, calotes = list.reduce((t, s) => t + (s.installments || []).filter(i => i.status === 'calote').length, 0);
    area.replaceChildren(
      h('p', { class: 'stats' }, `${list.length} venda(s) · ${waiting} aguardando sua confirmação${calotes ? ` · ⚠ ${calotes} calote(s)` : ''} · ${tenders.filter(t => t.status === 'aberta').length} licitação(ões) aberta(s). Turno atual: ${turnLabel(S.currentTurn)}.`),
      list.length ? list.map(s => h('article', { class: 'act' + ((s.installments || []).some(i => i.status === 'calote') ? ' evt' : '') },
        h('h5', {}, `${s.sellerName} → ${s.buyerName} — ${SALE_STATUS[s.status] || s.status}${s.source === 'licitacao' ? ' (licitação)' : ''}`),
        saleItems(s), h('p', {}, saleTerms(s)),
        s.status === 'confirmada' ? (s.installments || []).map(i => h('div', { style: 'margin:.15rem 0' }, instLine(s, i))) : null,
        s.status === 'aceita' ? h('div', { class: 'row', style: 'gap:.5rem' },
          h('button', { type: 'button', onclick: act(async () => { await confirmSale(s); toast('Venda confirmada: equipamento transferido e parcelas criadas.'); }) }, 'Confirmar venda'),
          h('button', { type: 'button', class: 'danger', onclick: act(async () => { await S.db.setDoc('sales', s.id, { status: 'negada', decidedAt: Date.now() }); }) }, 'Negar')) : null))
        : h('div', { class: 'notice' }, 'Nenhuma venda registrada ainda.'));
  };
  un.push(S.db.onCol('sales', l => { sales = l; draw(); }));
  un.push(S.db.onCol('tenders', l => { tenders = l; draw(); }));
  S.liveUnsub = () => un.forEach(u => u && u());
  return h('div', { class: 'card' }, h('h3', {}, 'Negócios entre países'), area);
}

/* =====================================================================
   SEGURANÇA: instalação do grande ADM, contas de ADM, troca de senha e sincronização
   ===================================================================== */
function passwordModal() {
  const cur = h('input', { type: 'password', required: true, autocomplete: 'current-password' });
  const n1 = h('input', { type: 'password', required: true, minlength: 6, autocomplete: 'new-password' });
  const n2 = h('input', { type: 'password', required: true, minlength: 6, autocomplete: 'new-password' });
  const msg = h('p', { class: 'error', role: 'alert' });
  const close = () => m.remove();
  const m = h('div', { class: 'dz-modal', style: 'align-items:center;justify-content:center' },
    h('form', { class: 'card form', style: 'max-width:380px;width:100%', onsubmit: async e => {
      e.preventDefault(); msg.textContent = '';
      if (n1.value.length < 6) { msg.textContent = 'A nova senha precisa ter ao menos 6 caracteres.'; return; }
      if (n1.value !== n2.value) { msg.textContent = 'As senhas novas não conferem.'; return; }
      try {
        const u = S.auth.currentUser;
        await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, cur.value));
        await u.updatePassword(n1.value);
        toast('Senha alterada.'); close();
      } catch (ex) { msg.textContent = /wrong-password|invalid-credential/.test(ex.code || '') ? 'A senha atual está incorreta.' : 'Não foi possível trocar a senha. Tente de novo.'; }
    } },
      h('h2', {}, 'Trocar minha senha'),
      h('label', {}, 'Senha atual', cur), h('label', {}, 'Nova senha (mínimo 6 caracteres)', n1), h('label', {}, 'Repita a nova senha', n2),
      msg, h('button', { type: 'submit' }, 'Trocar senha'), h('button', { type: 'button', class: 'secondary', onclick: close }, 'Cancelar')));
  document.body.appendChild(m);
}

/* Primeira instalação: cria a conta do grande ADM (Mathlos). Só funciona uma vez e com o código das regras. */
function viewSetup() {
  if (S.mode !== 'firebase') { setTimeout(() => go('home'), 0); return h('div'); }
  const code = h('input', { type: 'text', required: true, autocomplete: 'off' });
  const pw = h('input', { type: 'password', required: true, minlength: 6, autocomplete: 'new-password' });
  const pw2 = h('input', { type: 'password', required: true, minlength: 6, autocomplete: 'new-password' });
  const err = h('p', { class: 'error', role: 'alert' });
  const btn = h('button', { type: 'submit' }, 'Criar o grande ADM');
  return h('form', { class: 'card form', onsubmit: async e => {
    e.preventDefault(); err.textContent = ''; btn.disabled = true;
    try {
      if (pw.value.length < 6) throw new Error('A senha precisa ter ao menos 6 caracteres.');
      if (pw.value !== pw2.value) throw new Error('As senhas não conferem.');
      let uid;
      try { uid = (await S.auth.createUserWithEmailAndPassword('mathlos' + ADM_DOMAIN, pw.value)).user.uid; }
      catch (ex) { throw new Error(ex.code === 'auth/email-already-in-use' ? 'A conta do grande ADM já existe. Volte e entre com o usuário "mathlos".' : 'Não foi possível criar a conta: ' + (ex.message || ex.code)); }
      try {
        await S.db.setDoc('admins', uid, { name: 'mathlos', super: true, active: true, setupCode: code.value.trim(), createdAt: Date.now() });
        await S.db.setDoc('meta', 'setupdone', { at: Date.now(), by: 'mathlos' });
      } catch (ex) {
        try { await S.auth.currentUser.delete(); } catch { /* ignore */ }
        throw new Error('Código de instalação incorreto, ou a instalação já foi feita.');
      }
      S.setupDone = true; await resolveSession(); persistSession(); toast('Grande ADM criado. Bem-vindo, Mathlos!'); go('admin');
    } catch (ex) { err.textContent = ex.message || 'Erro.'; btn.disabled = false; }
  } },
    h('h2', {}, 'Primeira instalação'),
    h('p', { class: 'muted' }, 'Crie a conta do grande ADM (usuário "mathlos"). Use o código de instalação que você colocou nas regras do Firebase.'),
    h('label', {}, 'Código de instalação', code), h('label', {}, 'Senha (mínimo 6 caracteres)', pw), h('label', {}, 'Repita a senha', pw2), err, btn,
    h('button', { type: 'button', class: 'secondary', onclick: () => go('login') }, 'Voltar'));
}

/* ---------- ADM: aba Contas ADM (só o grande ADM) ---------- */
function adminTeam() {
  const area = h('div'); let list = [];
  const user = h('input', { type: 'text', maxlength: 30, placeholder: 'Usuário do novo ADM (ex.: vini)', autocomplete: 'off' });
  const pw = h('input', { type: 'text', placeholder: 'Senha (mínimo 6 caracteres)', autocomplete: 'off' });
  const msg = h('p', { class: 'error', role: 'alert' });
  const create = h('button', { type: 'button', onclick: async () => {
    msg.textContent = '';
    const slug = slugName(user.value);
    if (slug.length < 2) { msg.textContent = 'Use letras ou números no usuário.'; return; }
    if (pw.value.length < 6) { msg.textContent = 'A senha precisa ter ao menos 6 caracteres.'; return; }
    create.disabled = true;
    try {
      const uid = await S.db.createAuthUser(slug + ADM_DOMAIN, pw.value);
      await S.db.setDoc('admins', uid, { name: slug, super: false, active: true, createdAt: Date.now(), createdBy: S.session.name });
      toast(`ADM "${slug}" criado. Passe o usuário e a senha para a pessoa.`); user.value = ''; pw.value = '';
    } catch (ex) { msg.textContent = ex.code === 'auth/email-already-in-use' ? 'Esse usuário já existe. Escolha outro nome.' : (ex.code === 'auth/weak-password' ? 'Senha fraca: use ao menos 6 caracteres.' : 'Não foi possível criar: ' + (ex.message || ex.code)); }
    create.disabled = false;
  } }, 'Criar ADM');
  const draw = () => {
    const rows = list.slice().sort((a, b) => (b.super ? 1 : 0) - (a.super ? 1 : 0) || collator.compare(a.name, b.name));
    area.replaceChildren(h('table', { class: 'list' }, h('thead', {}, h('tr', {}, ['Usuário', 'Tipo', 'Situação', ''].map(t => h('th', {}, t)))),
      h('tbody', {}, rows.map(a => h('tr', {}, h('td', {}, cap(a.name)), h('td', {}, a.super ? 'Grande ADM' : 'ADM'), h('td', {}, a.active ? 'Ativo' : 'Desativado'),
        h('td', {}, a.super ? '' : h('button', { type: 'button', class: a.active ? 'danger' : '', onclick: async () => {
          if (a.active && !confirm(`Desativar o ADM "${cap(a.name)}"? Ele perde o acesso na hora.`)) return;
          try { await S.db.setDoc('admins', a.id, { active: !a.active }); } catch { toast('Falha.'); }
        } }, a.active ? 'Desativar' : 'Reativar')))))));
  };
  S.liveUnsub = S.db.onCol('admins', l => { list = l; draw(); });
  return h('div', { class: 'card' }, h('h3', {}, 'Contas de ADM'),
    h('p', { class: 'muted' }, 'Só você (grande ADM) vê esta aba. Crie o usuário e a senha, e passe para a pessoa. Cada ADM pode trocar a própria senha no botão "Senha" do topo. Para dar uma senha nova a quem esqueceu, desative a conta e crie outra com outro nome.'),
    h('div', { class: 'row', style: 'gap:.5rem;flex-wrap:wrap' }, user, pw, create), msg, area);
}

/* O ADM mantém atualizados os valores que dependem de projetos e pagamentos (os jogadores não gravam nos dados dos países) */
const listAll = c => new Promise(res => { let un; un = S.db.onCol(c, l => { res(l); setTimeout(() => un && un(), 0); }); });
async function syncDerived() {
  if (!S.session || S.session.role !== 'admin') return;
  const [fleet, sales] = await Promise.all([listAll('fleet'), listAll('sales')]);
  const fl = new Set(fleet.map(f => f.countryId)), ng = new Set();
  sales.filter(s => s.status === 'confirmada').forEach(s => { ng.add(s.sellerId); ng.add(s.buyerId); });
  for (const id of fl) await recalcDesignMaint(id);
  for (const id of ng) await recalcNegocios(id, S.currentTurn);
}
function startDerivedSync() {
  if (S.syncTimer) return;
  syncDerived().catch(e => console.error(e));
  S.syncTimer = setInterval(() => { if (S.view === 'admin' && document.visibilityState === 'visible') syncDerived().catch(e => console.error(e)); }, 180000);
}

/* ---------- Início ---------- */
boot();
