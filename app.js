/* ==========================================================
   ACHADOS E PERDIDOS • IF Baiano
   Site de página única (SPA) com armazenamento no navegador
   (localStorage). Entidades: usuarios, objetos, encontrados,
   devolucoes (+ historico).
   Conta de administrador inicial:
     e-mail: admin@ifbaiano.edu.br   senha: admin123
   ========================================================== */
(() => {
'use strict';

/* ---------- Constantes ---------- */
const CATEGORIAS = {
  'Eletrônicos':'📱','Documentos e cartões':'🪪','Material escolar':'✏️','Roupas e agasalhos':'👕',
  'Garrafas e lancheiras':'🥤','Chaves':'🔑','Óculos e acessórios':'👓','Mochilas e bolsas':'🎒','Outros':'📦'
};
const CORES = ['Preto','Branco','Cinza','Azul','Vermelho','Verde','Amarelo','Rosa','Roxo','Laranja','Marrom','Bege','Prata','Dourado','Colorido'];
const LOCAIS = ['Biblioteca','Cantina / Refeitório','Pátio','Quadra poliesportiva','Laboratório de Informática','Laboratórios','Sala de aula','Banheiro','Estacionamento','Auditório','Secretaria','Ginásio','Ônibus escolar','Outro'];
const STATUS = {pendente:'Aguardando aprovação',procurando:'Procurando',disponivel:'Disponível',em_devolucao:'Em processo de devolução',devolvido:'Devolvido'};
const STATUS_DEV = {solicitada:'Em análise',aprovada:'Aprovada',recusada:'Recusada',concluida:'Concluída'};
const TIPOS_USUARIO = {estudante:'Estudante',professor:'Professor',funcionario:'Funcionário',admin:'Administrador'};

/* ---------- Utilitários ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const isoLocal = d => { d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const hoje = () => isoLocal(new Date());
const diasAtras = n => { const d = new Date(); d.setDate(d.getDate() - n); return isoLocal(d); };
const fmtData = iso => { if (!iso) return '—'; const [y, m, d] = iso.slice(0, 10).split('-'); return `${d}/${m}/${y}`; };
const fmtDH = iso => new Date(iso).toLocaleString('pt-BR', {dateStyle: 'short', timeStyle: 'short'});
const byRecent = (a, b) => b.criadoEm.localeCompare(a.criadoEm);
const app = $('#app');

const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('ap_' + k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('ap_' + k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { localStorage.removeItem('ap_' + k); }
};

async function hash(s) {
  const txt = 'ifbaiano:' + s;
  if (window.crypto && crypto.subtle) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  let h = 5381; for (const c of txt) h = ((h << 5) + h + c.charCodeAt(0)) | 0;
  return 'f' + h;
}

/* ---------- Banco de dados (localStorage) ---------- */
let db = {
  usuarios: store.get('usuarios', []),
  objetos: store.get('objetos', []),
  encontrados: store.get('encontrados', []),
  devolucoes: store.get('devolucoes', []),
  historico: store.get('historico', [])
};
function persist() {
  const ok = Object.keys(db).every(k => store.set(k, db[k]));
  if (!ok) toast('Não foi possível salvar: o armazenamento do navegador está cheio. Tente usar fotos menores.', 'erro');
  return ok;
}
const usuario = () => db.usuarios.find(u => u.id === store.get('sessao'));
const ehAdmin = () => usuario()?.tipo === 'admin';
function log(acao, o, extra = '') {
  db.historico.unshift({id: uid(), em: new Date().toISOString(), acao, objetoId: o?.id || null, objeto: o?.nome || '', por: usuario()?.nome || 'Sistema', extra});
  db.historico = db.historico.slice(0, 500);
}

async function seed() {
  if (!db.usuarios.length) {
    db.usuarios.push({id: 'admin', nome: 'Secretaria / Coordenação', email: 'admin@ifbaiano.edu.br', senha: await hash('admin123'), tipo: 'admin', criadoEm: new Date().toISOString()});
  }
  if (!store.get('seed', false)) {
    const ex = [
      ['encontrado','Garrafa térmica azul','Garrafas e lancheiras','Azul','Stanley','Tem adesivo de estrela na tampa e um amassado na base.','Cantina / Refeitório',2],
      ['encontrado','Chave com chaveiro de borracha','Chaves','Preto','','Duas chaves pequenas e uma grande presas a um chaveiro de borracha.','Biblioteca',4],
      ['encontrado','Casaco de moletom cinza','Roupas e agasalhos','Cinza','','Tamanho M, com capuz e bolso canguru.','Quadra poliesportiva',6],
      ['encontrado','Calculadora científica','Material escolar','Preto','Casio','Modelo fx-82, com o nome riscado na parte de trás.','Sala de aula',1],
      ['perdido','Fone de ouvido sem fio','Eletrônicos','Branco','','Estojo de carregamento com capa de silicone rosa.','Laboratório de Informática',3]
    ];
    ex.forEach(([tipo, nome, categoria, cor, marca, caracteristicas, local, d]) => {
      const o = {id: uid(), tipo, nome, categoria, cor, marca, caracteristicas, local, data: diasAtras(d), foto: '', info: '',
        status: tipo === 'perdido' ? 'procurando' : 'disponivel', usuarioId: 'admin', criadoEm: diasAtras(d) + 'T10:00:00'};
      db.objetos.push(o);
      if (tipo === 'encontrado') db.encontrados.push({id: uid(), objetoId: o.id, usuarioId: 'admin', guarda: 'secretaria', data: o.data, criadoEm: o.criadoEm});
    });
    store.set('seed', true);
  }
  persist();
}

/* ---------- Componentes de UI ---------- */
function toast(msg, tipo = 'ok') {
  const t = document.createElement('div');
  t.className = 'toast ' + tipo; t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.remove(), 4800);
}
function modal(titulo, corpo, mount) {
  const d = document.createElement('dialog');
  d.className = 'modal';
  d.setAttribute('aria-label', titulo);
  d.innerHTML = `<div class="modal-head"><h2>${titulo}</h2><button type="button" class="icon-btn" data-close aria-label="Fechar">✕</button></div><div class="modal-body">${corpo}</div>`;
  document.body.appendChild(d);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  d.showModal();
  mount && mount(d);
  return d;
}
const go = h => { if (location.hash === h) router(); else location.hash = h; };

const field = ({id, label, req, html, hint}) =>
  `<div class="field"><label for="${id}">${label}${req ? '<span class="req" aria-hidden="true">*</span>' : ''}</label>${html}${hint ? `<small class="hint">${hint}</small>` : ''}<small class="err" role="alert"></small></div>`;
const options = (arr, sel = '', ph = 'Selecione...') => `<option value="">${ph}</option>` + arr.map(x => `<option ${x === sel ? 'selected' : ''}>${esc(x)}</option>`).join('');

function check(form) {
  let ok = true, first = null;
  $$('.field', form).forEach(f => {
    const c = $('input,select,textarea', f); if (!c) return;
    const e = $('.err', f); if (e && c.id) e.id = 'err-' + c.id;
    const v = c.type === 'password' ? c.value : c.value.trim();
    let msg = '';
    if (c.type === 'checkbox') { if (c.required && !c.checked) msg = 'É necessário confirmar para continuar.'; }
    else if (c.type === 'file') { if (c.required && !c.files.length) msg = 'Selecione uma fotografia.'; }
    else if (c.required && !v) msg = 'Preencha este campo.';
    else if (v && c.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) msg = 'Informe um e-mail válido.';
    else if (v && c.dataset.min && v.length < +c.dataset.min) msg = `Use pelo menos ${c.dataset.min} caracteres.`;
    else if (v && c.dataset.match && v !== $(c.dataset.match, form).value) msg = 'As senhas não coincidem.';
    else if (v && c.type === 'date' && c.max && v > c.max) msg = 'A data não pode ser futura.';
    if (e) e.textContent = msg;
    c.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (msg) { c.setAttribute('aria-describedby', e.id); ok = false; first = first || c; }
  });
  if (first) first.focus();
  return ok;
}

function lerImagem(file) {
  return new Promise((res, rej) => {
    if (!file || !file.type.startsWith('image/')) return rej(new Error('Arquivo inválido'));
    const r = new FileReader();
    r.onerror = () => rej(new Error('Falha ao ler o arquivo'));
    r.onload = () => {
      const img = new Image();
      img.onerror = () => rej(new Error('Imagem inválida'));
      img.onload = () => {
        const s = Math.min(1, 720 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', 0.72));
      };
      img.src = r.result;
    };
    r.readAsDataURL(file);
  });
}
function bindFotoPreview(form) {
  const inp = $('input[type=file]', form); if (!inp) return;
  inp.addEventListener('change', async () => {
    $('.photo-prev', form)?.remove();
    if (!inp.files[0]) return;
    try {
      const src = await lerImagem(inp.files[0]);
      inp.insertAdjacentHTML('afterend', `<img class="photo-prev" src="${src}" alt="Pré-visualização da fotografia escolhida">`);
    } catch { toast('Escolha um arquivo de imagem válido.', 'erro'); inp.value = ''; }
  });
}

const statusBadge = o => `<span class="badge st-${o.status}">${STATUS[o.status]}</span>`;
const tipoTag = o => `<span class="tag ${o.tipo}">${o.tipo === 'perdido' ? 'Perdido' : 'Encontrado'}</span>`;
const emoji = o => CATEGORIAS[o.categoria] || '📦';
const foto = (o, alt = true) => o.foto ? `<img src="${o.foto}" alt="${alt ? 'Foto de ' + esc(o.nome) : ''}" loading="lazy">` : `<div class="ph" aria-hidden="true">${emoji(o)}</div>`;
const visiveis = () => db.objetos.filter(o => o.status !== 'pendente');

function cardObjeto(o) {
  return `<a class="obj-card" href="#/objeto/${o.id}">
    <div class="thumb">${foto(o)}${tipoTag(o)}</div>
    <div class="body">
      ${statusBadge(o)}
      <h3>${esc(o.nome)}</h3>
      <p class="desc">${esc(o.caracteristicas || o.info || o.categoria)}</p>
      <div class="meta">📍 ${esc(o.local)} · ${fmtData(o.data)}</div>
    </div></a>`;
}

/* ---------- Navegação ---------- */
function abrirRegistrar() {
  modal('O que você quer registrar?', `<div class="list">
    <a class="row sheet-opt" href="#/perdi" data-close><div class="main"><h3>🔍 Perdi um objeto</h3><div class="small">Avise a secretaria o que você perdeu.</div></div></a>
    <a class="row sheet-opt" href="#/encontrei" data-close><div class="main"><h3>🎒 Encontrei um objeto</h3><div class="small">Ajude o dono a recuperar o que perdeu.</div></div></a>
  </div>`);
}
function renderNav() {
  const u = usuario();
  const cur = '#' + (location.hash.slice(1).split('?')[0] || '/');
  const itens = [['#/', '🏠', 'Início'], ['#/pesquisa', '🔎', 'Buscar'], ['registrar', '➕', 'Registrar']];
  if (u?.tipo === 'admin') itens.push(['#/admin', '🛠️', 'Admin']);
  itens.push(u ? ['#/minhas', '👤', 'Conta'] : ['#/login', '👤', 'Entrar']);
  const ativo = h => cur === h || (h !== '#/' && cur.startsWith(h + '/')) ||
    (h === '#/login' && cur === '#/cadastro') || (h === '#/pesquisa' && cur.startsWith('#/objeto'));
  $('#bottom-nav').innerHTML = itens.map(([h, ic, t]) => h === 'registrar'
    ? `<button type="button" class="bn bn-add" id="bn-registrar"><span class="ic" aria-hidden="true">${ic}</span><span>${t}</span></button>`
    : `<a class="bn" href="${h}" ${ativo(h) ? 'aria-current="page"' : ''}><span class="ic" aria-hidden="true">${ic}</span><span>${t}</span></a>`).join('');
  $('#bn-registrar').addEventListener('click', abrirRegistrar);
}

/* ---------- Página inicial ---------- */
function pgHome() {
  document.title = 'Achados e Perdidos • IF Baiano';
  const rec = visiveis().filter(o => o.tipo === 'encontrado').sort(byRecent).slice(0, 6);
  const nEnc = db.objetos.filter(o => o.tipo === 'encontrado' && o.status !== 'pendente').length;
  const nDev = db.objetos.filter(o => o.status === 'devolvido').length;
  const nDisp = db.objetos.filter(o => o.status === 'disponivel').length;
  app.innerHTML = `
  <section class="hero"><div class="container hero-in">
    <div>
      <span class="eyebrow">🎓 Comunidade IF Baiano</span>
      <h1>Perdeu algo no campus? Vamos ajudar você a reencontrar.</h1>
      <p class="lead">O <strong>Achados e Perdidos</strong> reúne estudantes, professores e funcionários para registrar, localizar e devolver objetos perdidos dentro da instituição, com segurança e organização.</p>
      <div class="cta">
        <a class="btn btn-lg" href="#/perdi">🔍 Perdi um objeto</a>
        <a class="btn btn-lg btn-outline" href="#/encontrei">🎒 Encontrei um objeto</a>
      </div>
      <form class="search-bar" id="home-search" role="search">
        <label for="hq" class="sr" style="position:absolute;left:-999px">Pesquisar objetos</label>
        <input id="hq" type="search" placeholder="Ex.: garrafa azul, chave, calculadora..." autocomplete="off">
        <button class="btn" type="submit">Pesquisar</button>
      </form>
      <div class="stats">
        <div class="stat"><b>${nDisp}</b><span>objetos disponíveis</span></div>
        <div class="stat"><b>${nEnc}</b><span>já encontrados</span></div>
        <div class="stat"><b>${nDev}</b><span>devolvidos</span></div>
      </div>
    </div>
    <div class="hero-art" aria-hidden="true">
      <div class="tile">🎒</div><div class="tile main">🔎</div><div class="tile">📱</div>
      <div class="tile">🔑</div><div class="tile">📚</div><div class="tile">👓</div>
    </div>
  </div></section>

  <section class="section"><div class="container">
    <div class="section-head">
      <div><h2>Encontrados recentemente</h2><p>Veja se o seu objeto já foi encontrado por alguém.</p></div>
      <a class="btn btn-outline btn-sm" href="#/pesquisa">Ver todos</a>
    </div>
    ${rec.length ? `<div class="grid">${rec.map(cardObjeto).join('')}</div>` : `<div class="empty"><div class="big">📭</div><p>Ainda não há objetos encontrados registrados.</p></div>`}
  </div></section>

  <section class="section alt" id="como"><div class="container">
    <div class="section-head"><div><h2>Como recuperar um pertence</h2><p>Quatro passos simples para o seu objeto voltar para você.</p></div></div>
    <ol class="steps">
      <li><h3>Pesquise</h3><p>Use a busca ou os filtros para ver se alguém já registrou o objeto que você perdeu.</p></li>
      <li><h3>Solicite a recuperação</h3><p>Abra a página do objeto e informe características que só o dono saberia, como marcas, riscos ou conteúdo.</p></li>
      <li><h3>Aguarde a conferência</h3><p>A secretaria ou coordenação analisa as informações para garantir que o objeto é mesmo seu.</p></li>
      <li><h3>Retire na secretaria</h3><p>Leve um documento com foto ou matrícula para retirar o objeto e finalizar a devolução.</p></li>
    </ol>
    <p class="privacy" style="margin-top:1.2rem">🔒 Seus dados pessoais nunca aparecem publicamente: somente a secretaria e a coordenação têm acesso.</p>
  </div></section>`;
  $('#home-search').addEventListener('submit', e => {
    e.preventDefault();
    const q = $('#hq').value.trim();
    go('#/pesquisa' + (q ? '?q=' + encodeURIComponent(q) : ''));
  });
}

/* ---------- Login e cadastro ---------- */
function pgLogin(q) {
  document.title = 'Entrar • Achados e Perdidos';
  if (usuario()) return go('#/');
  const next = q.get('next');
  app.innerHTML = `<section class="container auth"><div class="auth-card">
    <div class="center"><h1>Entrar</h1><p class="sub">Acesse sua conta para registrar e solicitar objetos.</p></div>
    ${next ? '<div class="notice">Faça login para continuar.</div>' : ''}
    <div id="form-err" role="alert"></div>
    <form id="f" novalidate>
      ${field({id: 'email', label: 'E-mail', req: 1, html: '<input id="email" name="email" type="email" required autocomplete="email">'})}
      ${field({id: 'senha', label: 'Senha', req: 1, html: '<input id="senha" name="senha" type="password" required autocomplete="current-password">'})}
      <button class="btn" style="width:100%" type="submit">Entrar</button>
    </form>
    <p class="auth-alt">Ainda não tem conta? <a href="#/cadastro${next ? '?next=' + encodeURIComponent(next) : ''}">Cadastre-se</a></p>
  </div></section>`;
  const f = $('#f');
  f.addEventListener('submit', async e => {
    e.preventDefault();
    if (!check(f)) return;
    const email = norm(f.email.value.trim());
    const u = db.usuarios.find(x => norm(x.email) === email);
    if (!u || u.senha !== await hash(f.senha.value)) {
      $('#form-err').innerHTML = '<div class="notice err">E-mail ou senha incorretos.</div>'; return;
    }
    store.set('sessao', u.id);
    toast(`Bem-vindo(a), ${u.nome.split(' ')[0]}!`);
    go(next && next.startsWith('/') ? '#' + next : '#/');
  });
}

function pgCadastro(q) {
  document.title = 'Cadastro • Achados e Perdidos';
  if (usuario()) return go('#/');
  const next = q.get('next');
  app.innerHTML = `<section class="container auth"><div class="auth-card">
    <div class="center"><h1>Criar conta</h1><p class="sub">Leva menos de um minuto.</p></div>
    <div id="form-err" role="alert"></div>
    <form id="f" novalidate>
      ${field({id: 'nome', label: 'Nome completo', req: 1, html: '<input id="nome" name="nome" required autocomplete="name" data-min="5">'})}
      ${field({id: 'email', label: 'E-mail institucional ou pessoal', req: 1, html: '<input id="email" name="email" type="email" required autocomplete="email">'})}
      ${field({id: 'tipo', label: 'Tipo de usuário', req: 1, html: `<select id="tipo" name="tipo" required><option value="">Selecione...</option><option value="estudante">Estudante</option><option value="professor">Professor</option><option value="funcionario">Funcionário</option></select>`})}
      ${field({id: 'senha', label: 'Senha', req: 1, hint: 'Mínimo de 6 caracteres.', html: '<input id="senha" name="senha" type="password" required autocomplete="new-password" data-min="6">'})}
      ${field({id: 'conf', label: 'Confirmação de senha', req: 1, html: '<input id="conf" name="conf" type="password" required autocomplete="new-password" data-match="#senha">'})}
      <button class="btn" style="width:100%" type="submit">Cadastrar</button>
    </form>
    <p class="auth-alt">Já tem conta? <a href="#/login${next ? '?next=' + encodeURIComponent(next) : ''}">Entrar</a></p>
  </div></section>`;
  const f = $('#f');
  f.addEventListener('submit', async e => {
    e.preventDefault();
    if (!check(f)) return;
    const email = f.email.value.trim();
    if (db.usuarios.some(u => norm(u.email) === norm(email))) {
      $('#form-err').innerHTML = '<div class="notice err">Já existe uma conta com este e-mail.</div>'; return;
    }
    const u = {id: uid(), nome: f.nome.value.trim(), email, senha: await hash(f.senha.value), tipo: f.tipo.value, criadoEm: new Date().toISOString()};
    db.usuarios.push(u); persist();
    store.set('sessao', u.id);
    toast('Cadastro realizado com sucesso!');
    go(next && next.startsWith('/') ? '#' + next : '#/');
  });
}

/* ---------- Registrar objeto (perdido / encontrado) ---------- */
function pgObjeto(tipo) {
  const perdi = tipo === 'perdido';
  document.title = (perdi ? 'Perdi um objeto' : 'Encontrei um objeto') + ' • Achados e Perdidos';
  app.innerHTML = `<section class="page"><div class="container">
    <h1>${perdi ? '🔍 Perdi um objeto' : '🎒 Encontrei um objeto'}</h1>
    <p class="sub">${perdi ? 'Descreva o que você perdeu com o máximo de detalhes. Assim fica mais fácil encontrar o seu objeto.' : 'Obrigado por ajudar! Descreva o objeto, mas guarde detalhes que só o dono saberia (como o conteúdo) para a conferência.'}</p>
    <div class="notice">Seu registro será analisado pela secretaria antes de aparecer na plataforma.</div>
    <form class="panel" id="f" novalidate>
      <div class="form-grid">
        ${field({id: 'nome', label: perdi ? 'Nome do objeto' : 'Nome ou descrição do objeto', req: 1, html: '<input id="nome" name="nome" required maxlength="80" placeholder="Ex.: Mochila preta">'})}
        ${field({id: 'categoria', label: 'Categoria', req: 1, html: `<select id="categoria" name="categoria" required>${options(Object.keys(CATEGORIAS))}</select>`})}
        ${field({id: 'cor', label: 'Cor', req: 1, html: `<select id="cor" name="cor" required>${options(CORES)}</select>`})}
        ${field({id: 'marca', label: perdi ? 'Marca' : 'Marca (se identificável)', html: '<input id="marca" name="marca" maxlength="60">'})}
        ${field({id: 'caracteristicas', label: perdi ? 'Características específicas' : 'Características', req: 1, html: '<textarea id="caracteristicas" name="caracteristicas" required maxlength="500" placeholder="Tamanho, riscos, adesivos, detalhes..."></textarea>'}).replace('class="field"', 'class="field full"')}
        ${field({id: 'local', label: perdi ? 'Local onde acredita ter perdido' : 'Local onde foi encontrado', req: 1, html: `<input id="local" name="local" list="locais" required maxlength="80" placeholder="Escolha ou digite"><datalist id="locais">${LOCAIS.map(l => `<option value="${l}">`).join('')}</datalist>`})}
        ${field({id: 'data', label: perdi ? 'Data aproximada da perda' : 'Data em que foi encontrado', req: 1, html: `<input id="data" name="data" type="date" required max="${hoje()}" value="${hoje()}">`})}
        ${perdi ? '' : field({id: 'guarda', label: 'Onde o objeto está agora?', req: 1, html: `<select id="guarda" name="guarda" required><option value="secretaria">Entreguei na secretaria</option><option value="comigo">Estou com o objeto</option></select>`})}
        ${field({id: 'foto', label: perdi ? 'Fotografia do objeto (opcional)' : 'Fotografia do objeto', req: !perdi, hint: 'Imagem JPG ou PNG. Ela será reduzida automaticamente.', html: `<input id="foto" name="foto" type="file" accept="image/*" ${perdi ? '' : 'required'}>`})}
        ${field({id: 'info', label: 'Informações adicionais', html: '<textarea id="info" name="info" maxlength="500"></textarea>'}).replace('class="field"', 'class="field full"')}
      </div>
      <div class="form-actions">
        <button class="btn" type="submit">Enviar registro</button>
        <a class="btn btn-outline" href="#/">Cancelar</a>
      </div>
    </form>
  </div></section>`;
  const f = $('#f'); bindFotoPreview(f);
  f.addEventListener('submit', async e => {
    e.preventDefault();
    if (!check(f)) return;
    const u = usuario(); const btn = $('button[type=submit]', f); btn.disabled = true;
    let img = '';
    try { if (f.foto.files[0]) img = await lerImagem(f.foto.files[0]); }
    catch { toast('Não foi possível usar a imagem escolhida.', 'erro'); btn.disabled = false; return; }
    const adm = u.tipo === 'admin';
    const o = {id: uid(), tipo, nome: f.nome.value.trim(), categoria: f.categoria.value, cor: f.cor.value, marca: f.marca.value.trim(),
      caracteristicas: f.caracteristicas.value.trim(), local: f.local.value.trim(), data: f.data.value, foto: img, info: f.info.value.trim(),
      status: adm ? (perdi ? 'procurando' : 'disponivel') : 'pendente', usuarioId: u.id, criadoEm: new Date().toISOString()};
    db.objetos.push(o);
    if (!perdi) db.encontrados.push({id: uid(), objetoId: o.id, usuarioId: u.id, guarda: f.guarda.value, data: o.data, criadoEm: o.criadoEm});
    log('Registro criado (' + tipo + ')', o);
    if (!persist()) { db.objetos.pop(); if (!perdi) db.encontrados.pop(); db.historico.shift(); btn.disabled = false; return; }
    toast(adm ? 'Registro publicado!' : 'Registro enviado! Ele aparecerá após a aprovação da secretaria.');
    go(adm ? '#/objeto/' + o.id : '#/minhas');
  });
}

/* ---------- Pesquisa ---------- */
function filtrar(f) {
  const q = norm(f.q).split(/\s+/).filter(Boolean);
  return visiveis().filter(o => {
    if (f.tipo && o.tipo !== f.tipo) return false;
    if (f.categoria && o.categoria !== f.categoria) return false;
    if (f.cor && o.cor !== f.cor) return false;
    if (f.status && o.status !== f.status) return false;
    if (f.local && !norm(o.local).includes(norm(f.local))) return false;
    if (f.de && o.data < f.de) return false;
    if (f.ate && o.data > f.ate) return false;
    if (q.length) { const h = norm([o.nome, o.categoria, o.cor, o.marca, o.caracteristicas, o.local, o.info].join(' ')); if (!q.every(t => h.includes(t))) return false; }
    return true;
  }).sort(byRecent);
}
function pgPesquisa(params) {
  document.title = 'Pesquisar • Achados e Perdidos';
  app.innerHTML = `<section class="page"><div class="container">
    <h1>🔎 Pesquisar objetos</h1>
    <p class="sub">Combine os filtros para encontrar o que procura.</p>
    <form class="panel filters" id="f" role="search" novalidate>
      ${field({id: 'q', label: 'Nome ou descrição', html: `<input id="q" type="search" value="${esc(params.get('q') || '')}" placeholder="Ex.: garrafa azul">`})}
      ${field({id: 'tipo', label: 'Situação', html: `<select id="tipo"><option value="">Perdidos e encontrados</option><option value="encontrado">Encontrados</option><option value="perdido">Perdidos</option></select>`})}
      ${field({id: 'categoria', label: 'Categoria', html: `<select id="categoria">${options(Object.keys(CATEGORIAS), '', 'Todas')}</select>`})}
      ${field({id: 'cor', label: 'Cor', html: `<select id="cor">${options(CORES, '', 'Todas')}</select>`})}
      ${field({id: 'local', label: 'Local', html: `<input id="local" list="locais" placeholder="Qualquer local"><datalist id="locais">${LOCAIS.map(l => `<option value="${l}">`).join('')}</datalist>`})}
      ${field({id: 'de', label: 'Data a partir de', html: '<input id="de" type="date">'})}
      ${field({id: 'ate', label: 'Data até', html: '<input id="ate" type="date">'})}
      ${field({id: 'status', label: 'Status', html: `<select id="status"><option value="">Todos</option>${['disponivel', 'procurando', 'em_devolucao', 'devolvido'].map(s => `<option value="${s}">${STATUS[s]}</option>`).join('')}</select>`})}
      <div class="field"><button class="btn btn-outline" type="button" id="limpar">Limpar filtros</button></div>
    </form>
    <p class="result-count" id="count" aria-live="polite"></p>
    <div id="results"></div>
  </div></section>`;
  const f = $('#f');
  const ler = () => ({q: $('#q').value, tipo: $('#tipo').value, categoria: $('#categoria').value, cor: $('#cor').value, local: $('#local').value, de: $('#de').value, ate: $('#ate').value, status: $('#status').value});
  const render = () => {
    const r = filtrar(ler());
    $('#count').textContent = r.length === 1 ? '1 objeto encontrado' : `${r.length} objetos encontrados`;
    $('#results').innerHTML = r.length ? `<div class="grid">${r.map(cardObjeto).join('')}</div>`
      : `<div class="empty"><div class="big">🤔</div><p><strong>Nada encontrado com esses filtros.</strong></p><p>Tente palavras diferentes ou <a href="#/perdi">registre o que você perdeu</a> para ser avisado pela secretaria.</p></div>`;
  };
  f.addEventListener('input', render); f.addEventListener('change', render);
  f.addEventListener('submit', e => e.preventDefault());
  $('#limpar').addEventListener('click', () => { f.reset(); $('#q').value = ''; render(); });
  render();
}

/* ---------- Detalhes do objeto ---------- */
function pg404(msg = 'Página não encontrada.') {
  document.title = 'Não encontrado • Achados e Perdidos';
  app.innerHTML = `<section class="container page"><div class="empty"><div class="big">🧭</div><h1>Ops!</h1><p>${esc(msg)}</p><a class="btn" href="#/">Voltar ao início</a></div></section>`;
}
function pgDetalhe(id) {
  const o = db.objetos.find(x => x.id === id), u = usuario();
  if (!o || (o.status === 'pendente' && !(u && (u.tipo === 'admin' || u.id === o.usuarioId)))) return pg404('Objeto não encontrado ou ainda não aprovado.');
  document.title = o.nome + ' • Achados e Perdidos';
  const enc = db.encontrados.find(e => e.objetoId === o.id);
  const minha = u && db.devolucoes.find(d => d.objetoId === o.id && d.solicitanteId === u.id && ['solicitada', 'aprovada'].includes(d.status));
  const aberto = ['disponivel', 'procurando'].includes(o.status);
  const perdido = o.tipo === 'perdido';
  let acao = '';
  if (o.status === 'pendente') acao = '<div class="notice warn">Este registro está aguardando aprovação da secretaria.</div>';
  else if (minha) acao = `<div class="notice">Você já enviou uma solicitação para este objeto (${STATUS_DEV[minha.status].toLowerCase()}). Acompanhe em <a href="#/minhas">Minha área</a>.</div>`;
  else if (aberto) acao = `<button class="btn btn-lg" id="btn-sol">${perdido ? '🙋 Tenho informações / encontrei este objeto' : '✋ Solicitar identificação / recuperação'}</button>`;
  else if (o.status === 'em_devolucao') acao = '<div class="notice">Este objeto já está em processo de devolução.</div>';
  else acao = '<div class="notice">Este objeto já foi devolvido ao dono. 🎉</div>';
  const guarda = enc ? (enc.guarda === 'secretaria' ? 'Na secretaria do campus' : 'Com quem encontrou (a secretaria fará o contato)') : '';

  app.innerHTML = `<section class="page"><div class="container">
    <p class="crumbs"><a href="#/">Início</a> › <a href="#/pesquisa">Pesquisar</a> › ${esc(o.nome)}</p>
    <div class="detail">
      <div class="photo">${foto(o)}</div>
      <div>
        <div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-bottom:.6rem">${tipoTag(o)}${statusBadge(o)}</div>
        <h1>${esc(o.nome)}</h1>
        <ul class="info-list">
          <li><b>Categoria</b><span>${emoji(o)} ${esc(o.categoria)}</span></li>
          <li><b>Cor</b><span>${esc(o.cor)}</span></li>
          ${o.marca ? `<li><b>Marca</b><span>${esc(o.marca)}</span></li>` : ''}
          <li><b>Características</b><span>${esc(o.caracteristicas)}</span></li>
          <li><b>${perdido ? 'Perdido em' : 'Encontrado em'}</b><span>${esc(o.local)}</span></li>
          <li><b>Data</b><span>${fmtData(o.data)}</span></li>
          ${guarda ? `<li><b>Onde está</b><span>${guarda}</span></li>` : ''}
          ${o.info ? `<li><b>Informações</b><span>${esc(o.info)}</span></li>` : ''}
          <li><b>Status</b><span>${STATUS[o.status]}</span></li>
        </ul>
        ${acao}
        <p class="privacy">🔒 Dados pessoais não são exibidos publicamente. A secretaria confere a identidade antes de qualquer entrega.</p>
        ${u?.tipo === 'admin' ? '<p><a href="#/admin">Gerenciar na área administrativa →</a></p>' : ''}
      </div>
    </div></div></section>`;

  $('#btn-sol')?.addEventListener('click', () => {
    if (!u) return go('#/login?next=' + encodeURIComponent('/objeto/' + o.id));
    modal(perdido ? 'Informar sobre este objeto' : 'Solicitar recuperação', `
      <p>${perdido ? 'Conte como você encontrou ou tem informações sobre este objeto.' : 'Para garantir que o objeto é seu, descreva detalhes que só o dono saberia.'}</p>
      <form id="fs" novalidate>
        ${field({id: 'desc', label: perdido ? 'Informações' : 'Como você comprova que é o dono?', req: 1, hint: perdido ? '' : 'Ex.: conteúdo, marcas, riscos, fotos antigas, número de série.', html: '<textarea id="desc" name="desc" required data-min="20" maxlength="700"></textarea>'})}
        ${field({id: 'contato', label: 'Contato (telefone ou e-mail)', req: 1, hint: 'Visível apenas para a secretaria.', html: `<input id="contato" name="contato" required maxlength="80" value="${esc(u.email)}">`})}
        ${field({id: 'ok', label: '', req: 1, html: '<label class="check"><input type="checkbox" id="ok" required> Declaro que as informações são verdadeiras.</label>'})}
        <div class="form-actions"><button class="btn" type="submit">Enviar solicitação</button><button class="btn btn-outline" type="button" data-close>Cancelar</button></div>
      </form>`, d => {
      const fs = $('#fs', d);
      fs.addEventListener('submit', e => {
        e.preventDefault(); if (!check(fs)) return;
        const dev = {id: uid(), objetoId: o.id, solicitanteId: u.id, descricao: fs.desc.value.trim(), contato: fs.contato.value.trim(), status: 'solicitada', criadoEm: new Date().toISOString()};
        db.devolucoes.push(dev); log('Solicitação de recuperação criada', o); persist();
        d.close(); toast('Solicitação enviada! A secretaria fará a conferência.'); pgDetalhe(id);
      });
    });
  });
}

/* ---------- Minha área ---------- */
function pgMinhas() {
  document.title = 'Minha área • Achados e Perdidos';
  const u = usuario();
  const meus = db.objetos.filter(o => o.usuarioId === u.id).sort(byRecent);
  const sols = db.devolucoes.filter(d => d.solicitanteId === u.id).sort(byRecent);
  app.innerHTML = `<section class="page"><div class="container">
    <h1>Minha área</h1>
    <p class="sub">${esc(u.nome)} · ${TIPOS_USUARIO[u.tipo]} · ${esc(u.email)}</p>
    <button class="btn btn-outline btn-sm" id="btn-sair" type="button">Sair da conta</button>
    <h2 style="margin-top:1.8rem">Meus registros</h2>
    <div class="list">${meus.length ? meus.map(o => `
      <div class="row"><div class="main"><h3><a href="#/objeto/${o.id}">${esc(o.nome)}</a></h3>
        <div class="small">${o.tipo === 'perdido' ? 'Perdido' : 'Encontrado'} · ${esc(o.local)} · ${fmtData(o.data)}</div></div>
        <div class="actions">${statusBadge(o)}${o.status === 'pendente' ? `<button class="btn btn-outline btn-sm" data-cancel="${o.id}">Cancelar registro</button>` : ''}</div></div>`).join('')
      : '<div class="empty">Você ainda não fez nenhum registro. <a href="#/perdi">Registrar objeto perdido</a> ou <a href="#/encontrei">objeto encontrado</a>.</div>'}</div>
    <h2 style="margin-top:2rem">Minhas solicitações de recuperação</h2>
    <div class="list">${sols.length ? sols.map(d => {
      const o = db.objetos.find(x => x.id === d.objetoId);
      return `<div class="row"><div class="main"><h3>${o ? `<a href="#/objeto/${o.id}">${esc(o.nome)}</a>` : 'Objeto removido'}</h3>
        <div class="small">Enviada em ${fmtDH(d.criadoEm)}</div>
        ${d.status === 'aprovada' ? '<div class="small"><strong>Aprovada!</strong> Compareça à secretaria com documento com foto ou matrícula para retirar.</div>' : ''}
        ${d.status === 'recusada' && d.motivo ? `<div class="small">Motivo: ${esc(d.motivo)}</div>` : ''}</div>
        <span class="badge st-${d.status}">${STATUS_DEV[d.status]}</span></div>`;
    }).join('') : '<div class="empty">Nenhuma solicitação por aqui.</div>'}</div>
  </div></section>`;
  $('#btn-sair').addEventListener('click', () => { store.del('sessao'); toast('Você saiu da sua conta.'); go('#/'); });
  $$('[data-cancel]').forEach(b => b.addEventListener('click', () => {
    if (!confirm('Cancelar este registro?')) return;
    const id = b.dataset.cancel; const o = db.objetos.find(x => x.id === id);
    db.objetos = db.objetos.filter(x => x.id !== id); db.encontrados = db.encontrados.filter(x => x.objetoId !== id);
    log('Registro cancelado pelo usuário', o); persist(); toast('Registro cancelado.'); pgMinhas();
  }));
}

/* ---------- Administração ---------- */
let adminTab = 'objetos';
const adminFiltro = {q: '', status: ''};

function tabelaObjetos() {
  const q = norm(adminFiltro.q);
  const lista = db.objetos.filter(o => (!adminFiltro.status || o.status === adminFiltro.status) &&
    (!q || norm([o.nome, o.categoria, o.local, o.cor].join(' ')).includes(q))).sort(byRecent);
  if (!lista.length) return '<div class="empty">Nenhum objeto encontrado.</div>';
  return `<div class="table-wrap"><table><thead><tr><th></th><th>Objeto</th><th>Tipo</th><th>Local / data</th><th>Registrado por</th><th>Status</th><th>Ações</th></tr></thead><tbody>
  ${lista.map(o => {
    const r = db.usuarios.find(u => u.id === o.usuarioId);
    const enc = db.encontrados.find(e => e.objetoId === o.id);
    return `<tr><td>${o.foto ? `<img class="mini" src="${o.foto}" alt="">` : `<div class="mini" aria-hidden="true">${emoji(o)}</div>`}</td>
      <td><a href="#/objeto/${o.id}"><strong>${esc(o.nome)}</strong></a><br><small>${esc(o.categoria)} · ${esc(o.cor)}</small></td>
      <td>${o.tipo === 'perdido' ? 'Perdido' : 'Encontrado'}${enc ? `<br><small>${enc.guarda === 'secretaria' ? 'Na secretaria' : 'Com o achador'}</small>` : ''}</td>
      <td>${esc(o.local)}<br><small>${fmtData(o.data)}</small></td>
      <td>${esc(r?.nome || 'Sistema')}</td>
      <td><label class="sr" for="st-${o.id}" style="position:absolute;left:-999px">Status de ${esc(o.nome)}</label>
        <select id="st-${o.id}" data-status="${o.id}">${Object.keys(STATUS).filter(s => o.tipo === 'perdido' ? s !== 'disponivel' : s !== 'procurando').map(s => `<option value="${s}" ${s === o.status ? 'selected' : ''}>${STATUS[s]}</option>`).join('')}</select></td>
      <td><div class="actions">
        ${o.status === 'pendente' ? `<button class="btn btn-sm" data-aprovar="${o.id}">Aprovar</button>` : ''}
        <button class="btn btn-outline btn-sm" data-editar="${o.id}">Editar</button>
        <button class="btn btn-danger btn-sm" data-remover="${o.id}">Remover</button></div></td></tr>`;
  }).join('')}</tbody></table></div>`;
}

function listaSolicitacoes() {
  const ordem = {solicitada: 0, aprovada: 1, recusada: 2, concluida: 3};
  const lista = [...db.devolucoes].sort((a, b) => ordem[a.status] - ordem[b.status] || b.criadoEm.localeCompare(a.criadoEm));
  if (!lista.length) return '<div class="empty">Nenhuma solicitação de recuperação até o momento.</div>';
  return `<div class="list">${lista.map(d => {
    const o = db.objetos.find(x => x.id === d.objetoId), s = db.usuarios.find(x => x.id === d.solicitanteId);
    return `<div class="row"><div class="main">
      <h3>${o ? `<a href="#/objeto/${o.id}">${esc(o.nome)}</a>` : 'Objeto removido'} <span class="badge st-${d.status}">${STATUS_DEV[d.status]}</span></h3>
      <div class="small">Solicitante: <strong>${esc(s?.nome || '—')}</strong> (${TIPOS_USUARIO[s?.tipo] || '—'}) · ${esc(s?.email || '')} · Contato: ${esc(d.contato)}</div>
      <div class="small">Enviada em ${fmtDH(d.criadoEm)}</div>
      <p style="margin:.5rem 0 0"><strong>Comprovação:</strong> ${esc(d.descricao)}</p>
      ${o ? `<div class="small">Dados do registro: ${esc(o.caracteristicas)}</div>` : ''}
      ${d.motivo ? `<div class="small">Motivo da recusa: ${esc(d.motivo)}</div>` : ''}
      ${d.entrega ? `<div class="small">Entregue a <strong>${esc(d.entrega.por)}</strong> (doc.: ${esc(d.entrega.doc)}) em ${fmtDH(d.entrega.em)} · Atendente: ${esc(d.entrega.atendente)}${d.entrega.obs ? ' · ' + esc(d.entrega.obs) : ''}</div>` : ''}
    </div><div class="actions">
      ${d.status === 'solicitada' ? `<button class="btn btn-sm" data-dev-aprovar="${d.id}">Aprovar</button><button class="btn btn-outline btn-sm" data-dev-recusar="${d.id}">Recusar</button>` : ''}
      ${d.status === 'aprovada' ? `<button class="btn btn-sm" data-dev-concluir="${d.id}">Registrar devolução</button>` : ''}
    </div></div>`;
  }).join('')}</div>`;
}

function listaHistorico() {
  if (!db.historico.length) return '<div class="empty">Nenhum evento registrado ainda.</div>';
  return `<ul class="log">${db.historico.map(h => `<li><time datetime="${h.em}">${fmtDH(h.em)}</time><span><strong>${esc(h.acao)}</strong>${h.objeto ? ' — ' + esc(h.objeto) : ''}${h.extra ? ` <small>(${esc(h.extra)})</small>` : ''}<br><small>por ${esc(h.por)}</small></span></li>`).join('')}</ul>`;
}

function listaUsuarios() {
  const me = usuario();
  return `<div class="table-wrap"><table><thead><tr><th>Nome</th><th>E-mail</th><th>Tipo</th><th>Cadastro</th><th>Ação</th></tr></thead><tbody>
  ${db.usuarios.map(u => `<tr><td>${esc(u.nome)}</td><td>${esc(u.email)}</td><td>${TIPOS_USUARIO[u.tipo]}</td><td>${fmtData(u.criadoEm)}</td>
    <td>${u.id === me.id ? '<small>Você</small>' : `<button class="btn btn-outline btn-sm" data-papel="${u.id}">${u.tipo === 'admin' ? 'Remover administrador' : 'Tornar administrador'}</button>`}</td></tr>`).join('')}</tbody></table></div>`;
}

function pgAdmin() {
  document.title = 'Administração • Achados e Perdidos';
  const pend = db.objetos.filter(o => o.status === 'pendente').length;
  const sol = db.devolucoes.filter(d => d.status === 'solicitada').length;
  const tabs = [['objetos', 'Objetos', pend], ['solicitacoes', 'Solicitações', sol], ['historico', 'Histórico', 0], ['usuarios', 'Usuários', 0]];
  const corpo = {
    objetos: () => `<div class="bar">
      <div><label for="adm-q" class="sr" style="position:absolute;left:-999px">Buscar</label><input id="adm-q" type="search" placeholder="Buscar objeto..." value="${esc(adminFiltro.q)}"></div>
      <div><label for="adm-st" class="sr" style="position:absolute;left:-999px">Filtrar por status</label><select id="adm-st"><option value="">Todos os status</option>${Object.keys(STATUS).map(s => `<option value="${s}" ${adminFiltro.status === s ? 'selected' : ''}>${STATUS[s]}</option>`).join('')}</select></div></div>
      <div id="adm-list">${tabelaObjetos()}</div>`,
    solicitacoes: listaSolicitacoes, historico: listaHistorico, usuarios: listaUsuarios
  };
  app.innerHTML = `<section class="page"><div class="container" id="admin-root">
    <h1>🛠️ Área administrativa</h1>
    <p class="sub">Aprove registros, confira solicitações e registre as devoluções.</p>
    <div class="tabs" role="tablist">${tabs.map(([k, t, n]) => `<button class="tab" role="tab" aria-selected="${adminTab === k}" data-tab="${k}">${t}${n ? `<span class="pill">${n}</span>` : ''}</button>`).join('')}</div>
    <div role="tabpanel">${corpo[adminTab]()}</div>
  </div></section>`;
  const root = $('#admin-root');

  $$('[data-tab]', root).forEach(b => b.addEventListener('click', () => { adminTab = b.dataset.tab; pgAdmin(); }));
  $('#adm-q')?.addEventListener('input', e => { adminFiltro.q = e.target.value; $('#adm-list').innerHTML = tabelaObjetos(); });
  $('#adm-st')?.addEventListener('change', e => { adminFiltro.status = e.target.value; $('#adm-list').innerHTML = tabelaObjetos(); });

  root.addEventListener('change', e => {
    const s = e.target.closest('[data-status]'); if (!s) return;
    const o = db.objetos.find(x => x.id === s.dataset.status); const ant = o.status; o.status = s.value;
    log('Status alterado', o, `${STATUS[ant]} → ${STATUS[o.status]}`); persist(); toast('Status atualizado.'); pgAdmin();
  });
  root.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    const d = t.dataset;
    if (d.aprovar) {
      const o = db.objetos.find(x => x.id === d.aprovar); o.status = o.tipo === 'perdido' ? 'procurando' : 'disponivel';
      log('Registro aprovado', o); persist(); toast('Registro aprovado e publicado.'); pgAdmin();
    } else if (d.editar) editarObjeto(d.editar);
    else if (d.remover) {
      const o = db.objetos.find(x => x.id === d.remover);
      if (!confirm(`Remover "${o.nome}"? Solicitações ligadas a ele também serão removidas.`)) return;
      db.objetos = db.objetos.filter(x => x.id !== o.id); db.encontrados = db.encontrados.filter(x => x.objetoId !== o.id); db.devolucoes = db.devolucoes.filter(x => x.objetoId !== o.id);
      log('Registro removido', o); persist(); toast('Registro removido.'); pgAdmin();
    } else if (d.devAprovar) {
      const dv = db.devolucoes.find(x => x.id === d.devAprovar), o = db.objetos.find(x => x.id === dv.objetoId);
      dv.status = 'aprovada'; if (o) o.status = 'em_devolucao';
      log('Solicitação aprovada', o); persist(); toast('Solicitação aprovada. Objeto em processo de devolução.'); pgAdmin();
    } else if (d.devRecusar) {
      const dv = db.devolucoes.find(x => x.id === d.devRecusar);
      modal('Recusar solicitação', `<form id="fr" novalidate>${field({id: 'motivo', label: 'Motivo da recusa', req: 1, html: '<textarea id="motivo" required></textarea>'})}
        <div class="form-actions"><button class="btn btn-danger" type="submit">Recusar</button><button class="btn btn-outline" type="button" data-close>Cancelar</button></div></form>`, m => {
        const fr = $('#fr', m);
        fr.addEventListener('submit', ev => {
          ev.preventDefault(); if (!check(fr)) return;
          const o = db.objetos.find(x => x.id === dv.objetoId);
          dv.status = 'recusada'; dv.motivo = fr.motivo.value.trim();
          if (o && o.status === 'em_devolucao' && !db.devolucoes.some(x => x.objetoId === o.id && x.status === 'aprovada')) o.status = o.tipo === 'perdido' ? 'procurando' : 'disponivel';
          log('Solicitação recusada', o, dv.motivo); persist(); m.close(); toast('Solicitação recusada.'); pgAdmin();
        });
      });
    } else if (d.devConcluir) {
      const dv = db.devolucoes.find(x => x.id === d.devConcluir), o = db.objetos.find(x => x.id === dv.objetoId), s = db.usuarios.find(x => x.id === dv.solicitanteId);
      modal('Registrar devolução', `<p>Confira o documento com foto ou a matrícula antes de entregar.</p>
        <form id="fd" novalidate>
          ${field({id: 'por', label: 'Nome de quem retirou', req: 1, html: `<input id="por" required value="${esc(s?.nome || '')}">`})}
          ${field({id: 'doc', label: 'Documento / matrícula conferida', req: 1, html: '<input id="doc" required>'})}
          ${field({id: 'obs', label: 'Observações', html: '<textarea id="obs"></textarea>'})}
          <div class="form-actions"><button class="btn" type="submit">Confirmar devolução</button><button class="btn btn-outline" type="button" data-close>Cancelar</button></div></form>`, m => {
        const fd = $('#fd', m);
        fd.addEventListener('submit', ev => {
          ev.preventDefault(); if (!check(fd)) return;
          dv.status = 'concluida'; dv.entrega = {por: fd.por.value.trim(), doc: fd.doc.value.trim(), obs: fd.obs.value.trim(), em: new Date().toISOString(), atendente: usuario().nome};
          if (o) {
            o.status = 'devolvido';
            db.devolucoes.filter(x => x.objetoId === o.id && ['solicitada', 'aprovada'].includes(x.status) && x.id !== dv.id).forEach(x => { x.status = 'recusada'; x.motivo = 'O objeto foi devolvido a outro solicitante.'; });
          }
          log('Devolução registrada', o, 'Entregue a ' + dv.entrega.por); persist(); m.close(); toast('Devolução registrada com sucesso!'); pgAdmin();
        });
      });
    } else if (d.papel) {
      const us = db.usuarios.find(x => x.id === d.papel);
      us.tipo = us.tipo === 'admin' ? 'funcionario' : 'admin';
      log('Perfil de usuário alterado', null, `${us.nome} → ${TIPOS_USUARIO[us.tipo]}`); persist(); toast('Perfil atualizado.'); pgAdmin();
    }
  });
}

function editarObjeto(id) {
  const o = db.objetos.find(x => x.id === id);
  modal('Editar registro', `<form id="fe" novalidate><div class="form-grid">
    ${field({id: 'nome', label: 'Nome', req: 1, html: `<input id="nome" required value="${esc(o.nome)}">`})}
    ${field({id: 'categoria', label: 'Categoria', req: 1, html: `<select id="categoria" required>${options(Object.keys(CATEGORIAS), o.categoria)}</select>`})}
    ${field({id: 'cor', label: 'Cor', req: 1, html: `<select id="cor" required>${options(CORES, o.cor)}</select>`})}
    ${field({id: 'marca', label: 'Marca', html: `<input id="marca" value="${esc(o.marca)}">`})}
    ${field({id: 'local', label: 'Local', req: 1, html: `<input id="local" required value="${esc(o.local)}">`})}
    ${field({id: 'data', label: 'Data', req: 1, html: `<input id="data" type="date" required max="${hoje()}" value="${o.data}">`})}
    ${field({id: 'caracteristicas', label: 'Características', req: 1, html: `<textarea id="caracteristicas" required>${esc(o.caracteristicas)}</textarea>`}).replace('class="field"', 'class="field full"')}
    ${field({id: 'info', label: 'Informações adicionais', html: `<textarea id="info">${esc(o.info)}</textarea>`}).replace('class="field"', 'class="field full"')}
    </div><div class="form-actions"><button class="btn" type="submit">Salvar alterações</button><button class="btn btn-outline" type="button" data-close>Cancelar</button></div></form>`, m => {
    const fe = $('#fe', m);
    fe.addEventListener('submit', ev => {
      ev.preventDefault(); if (!check(fe)) return;
      Object.assign(o, {nome: fe.nome.value.trim(), categoria: fe.categoria.value, cor: fe.cor.value, marca: fe.marca.value.trim(), local: fe.local.value.trim(), data: fe.data.value, caracteristicas: fe.caracteristicas.value.trim(), info: fe.info.value.trim()});
      log('Registro editado', o); persist(); m.close(); toast('Registro atualizado.'); pgAdmin();
    });
  });
}

/* ---------- Roteador ---------- */
function router() {
  const raw = location.hash.slice(1) || '/';
  const [path, qs] = raw.split('?');
  const q = new URLSearchParams(qs || '');
  const seg = path.split('/').filter(Boolean);
  renderNav();
  const exigir = admin => {
    if (!usuario()) { go('#/login?next=' + encodeURIComponent(raw)); return false; }
    if (admin && !ehAdmin()) { toast('Acesso restrito à administração.', 'erro'); go('#/'); return false; }
    return true;
  };
  switch (seg[0] || '') {
    case '': pgHome(); break;
    case 'login': pgLogin(q); break;
    case 'cadastro': pgCadastro(q); break;
    case 'perdi': if (exigir()) pgObjeto('perdido'); break;
    case 'encontrei': if (exigir()) pgObjeto('encontrado'); break;
    case 'pesquisa': pgPesquisa(q); break;
    case 'objeto': pgDetalhe(seg[1]); break;
    case 'minhas': if (exigir()) pgMinhas(); break;
    case 'admin': if (exigir(true)) pgAdmin(); break;
    default: pg404();
  }
  window.scrollTo(0, 0);
}

/* ---------- Inicialização ---------- */
/* PWA / Android */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
let promptInstalar = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptInstalar = e; const b = $('#btn-instalar'); if (b) b.hidden = false; });
window.addEventListener('appinstalled', () => { const b = $('#btn-instalar'); if (b) b.hidden = true; });
$('#btn-instalar')?.addEventListener('click', async () => {
  if (!promptInstalar) return;
  promptInstalar.prompt(); await promptInstalar.userChoice; promptInstalar = null; $('#btn-instalar').hidden = true;
});
window.addEventListener('hashchange', router);
seed().then(router);
})();
