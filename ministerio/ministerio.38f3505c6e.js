document.body.insertAdjacentHTML('afterbegin',"\n<a class=\"b-pular\" href=\"#conteudo\">Pular para o conteúdo</a>\n<div id=\"central\" class=\"b-app\">\n  <header class=\"b-topo\">\n    <a class=\"b-marca\" href=\"#inicio\" aria-label=\"Central do Ministério, ir para o início\">\n      <img src=\"https://instrutores-rcc.github.io/forum-assets/ministerio/design/assets/ins-ministerio.gif\" alt=\"\" width=\"39\" height=\"39\">\n      <span class=\"b-marca-nome\" aria-hidden=\"true\">Central do<br>Ministério</span>\n    </a>\n    <nav id=\"menu\" class=\"b-menu\" aria-label=\"Menu da Central\"></nav>\n    <div id=\"quem\" class=\"b-quem\" hidden>\n      <span class=\"b-quem-avatar\" id=\"quem-avatar\" aria-hidden=\"true\"></span>\n      <span class=\"b-quem-texto\"><span class=\"b-quem-nick\" id=\"quem-nick\"></span><span class=\"b-quem-cargo\" id=\"quem-cargo\"></span></span>\n    </div>\n  </header>\n  <dialog id=\"folha\" class=\"b-folha\" aria-labelledby=\"folha-titulo\">\n    <form method=\"dialog\">\n      <h2 id=\"folha-titulo\">Ministérios</h2>\n      <ul id=\"folha-lista\"></ul>\n      <button class=\"b-botao-sec\">Fechar</button>\n    </form>\n  </dialog>\n  <div class=\"b-corpo\">\n    <aside id=\"aviso-exemplo\" class=\"b-aviso\" aria-label=\"Aviso da prévia\" hidden>Prévia com dados de exemplo e nicks inventados.</aside>\n    <nav id=\"trilha\" class=\"b-trilha\" aria-label=\"Voltar\" hidden></nav>\n    <main id=\"conteudo\" tabindex=\"-1\"><p class=\"b-vazio\">Carregando a Central.</p></main>\n  </div>\n</div>\n");/* Todo o JS da página roda dentro desta função: base.js abre, render.js fecha (mesmo padrão da Central do SRC). */
(function () {
  'use strict';
  var estado = { dados: null, usuario: null, navegou: false };

  function el(tag, classe, texto) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto != null) e.textContent = texto;
    return e;
  }

  /* Movimento (escolha do Lucas no quadro de 18/12, "1 Vivo e contido"): os blocos da tela entram em cascata e os números
     grandes contam até o valor. Com "reduzir movimento" nada disso roda e a tela já nasce inteira. Barra de passos e barra
     de baixo da consulta ficam paradas: mudam a cada passo e não devem pular junto. */
  var SEM_MOVIMENTO = !window.matchMedia || matchMedia('(prefers-reduced-motion: reduce)').matches;
  function movimento(raiz) {
    if (SEM_MOVIMENTO || !raiz) return;
    var i = 0, blocos = [];
    /* A ferramenta da consulta é só um invólucro: quem entra em cascata são os blocos dela. */
    Array.prototype.forEach.call(raiz.children, function (c) { blocos.push.apply(blocos, c.matches('.b-ferramenta') ? c.children : [c]); });
    blocos.forEach(function (c) {
      if (c.matches('.b-etapas, .b-etapa-barra, [hidden]')) return;
      c.style.setProperty('--i', Math.min(i++, 8));
      c.classList.add('b-entra');
      c.addEventListener('animationend', function fim() { c.classList.remove('b-entra'); c.removeEventListener('animationend', fim); });
    });
    raiz.querySelectorAll('.b-totais .b-num').forEach(contar);
  }
  function contar(n) {
    var alvo = n.textContent, fim = /^\d+$/.test(alvo) ? Number(alvo) : 0, t0 = null;
    /* Aba escondida não desenha quadro: o número ficaria em 0 até a pessoa voltar. Lá, ele já nasce no valor. */
    if (fim < 2 || !window.requestAnimationFrame || document.hidden) return;
    function passo(t) {
      if (t0 === null) t0 = t;
      var p = Math.min((t - t0) / 900, 1);
      n.textContent = p < 1 ? String(Math.round(fim * (1 - Math.pow(1 - p, 3)))) : alvo;
      if (p < 1) requestAnimationFrame(passo);
    }
    n.textContent = '0';
    requestAnimationFrame(passo);
  }

  function dataBr(iso) { return iso.substring(8, 10) + '/' + iso.substring(5, 7) + '/' + iso.substring(0, 4); }

  var PREVIA = /[?&]previa\b/.test(location.search), CHAVE_MEMORIA = 'cm-chave';

  /* Arquivo da Central (emblema, catálogo). No fórum, a casca põe em CM_BASE o endereço do forum-assets
     (ferramentas/monta_forum.py); aqui na prévia, o caminho fica relativo à página. */
  function ativo(caminho) { return (window.CM_BASE || '') + caminho; }

  /* Quem abriu: nick e id da sessão do fórum (window._userdata), como na Central do SRC. Fora do fórum, ninguém. */
  function quemEntrou() {
    if (PREVIA) return Promise.resolve({ nick: 'Ministro_Teste', id: '1', logado: true });
    var u = window._userdata, ok = function (nick, id, logado) { return !!(logado && Number(id) > 0 && nick && String(nick).toLowerCase() !== 'anonymous'); };
    if (u && ok(u.username, u.user_id, String(u.session_logged_in) === '1')) return Promise.resolve({ nick: String(u.username), id: String(u.user_id), logado: true });
    if (!/(^|\.)policiarcc\.com$/.test(location.hostname)) return Promise.resolve({ nick: '', id: '', logado: false });
    return fetch('/forum', { credentials: 'same-origin' }).then(function (r) { return r.text(); }).then(function (html) {
      var nick = (html.match(/_userdata\["username"\]\s*=\s*"([^"]*)"/) || [])[1] || '';
      var id = (html.match(/_userdata\["user_id"\]\s*=\s*"?(-?\d+)"?/) || [])[1] || '';
      var logado = ok(nick, id, (html.match(/_userdata\["session_logged_in"\]\s*=\s*"?(\d)"?/) || [])[1] === '1');
      return { nick: logado ? nick : '', id: logado ? id : '', logado: logado };
    }).catch(function () { return { nick: '', id: '', logado: false }; });
  }

  /* Chave pessoal: 32 dígitos hexadecimais, gerada pelo JokesD (ferramentas/gera_chave.py). Fica só neste navegador e
     só vale para quem a guardou: outro nick no mesmo navegador não manda a chave alheia. Vai no corpo do POST, nunca no endereço. */
  function normalizarChave(t) { var s = String(t || '').toLowerCase().replace(/[\s-]/g, ''); return /^[0-9a-f]{32}$/.test(s) ? s : ''; }
  function quemChave(q) { return q && q.logado ? String(q.nick).toLowerCase() + '|' + q.id : ''; }
  function chaveGuardada(q) {
    var m = null;
    try { m = JSON.parse(localStorage.getItem(CHAVE_MEMORIA) || 'null'); } catch (e) { return ''; }
    return m && m.quem && m.quem === quemChave(q) ? normalizarChave(m.chave) : '';
  }
  function guardarChave(q, chave) {
    var c = normalizarChave(chave);
    if (!c || !quemChave(q)) return false;
    try { localStorage.setItem(CHAVE_MEMORIA, JSON.stringify({ v: 1, quem: quemChave(q), chave: c })); return true; } catch (e) { return false; }
  }
  function esquecerChave() { try { localStorage.removeItem(CHAVE_MEMORIA); } catch (e) {} }

  /** Prévia: lê dados/exemplo.json (?semchave mostra o pedido da chave). Com servidor: POST com nick e id (e a chave, se guardada), só leitura. */
  /* Resposta que não é JSON (página de erro do Google, cota estourada, arquivo que não existe) vira uma frase que diz o que houve. */
  function lerJson(r) {
    return r.text().then(function (t) {
      try { return JSON.parse(t); } catch (e) {
        throw new Error('O servidor respondeu ' + (r.ok ? 'algo que não é a consulta' : 'com erro ' + r.status) + '. Pode ser a cota diária do Google ou o servidor fora do ar');
      }
    });
  }

  function carregar() {
    /* No fórum, a URL do servidor vem da casca (CM_API); o JS público no forum-assets não a tem. */
    var api = window.CM_API || (document.querySelector('meta[name="api"]') || {}).content || '', q = new URLSearchParams(location.search);
    return quemEntrou().then(function (quem) {
      estado.quem = quem;
      if (PREVIA) {
        if (q.has('semchave') && !chaveGuardada(quem)) return { precisaChave: true };
        return fetch('dados/exemplo.json').then(lerJson).then(function (d) {
          /* Prévia: ?papel=lideranca|ministro|estagiario e ?ministerio=<id> trocam quem está vendo. */
          var papel = q.get('papel');
          if (papel && d.usuarios && d.usuarios[papel]) d.usuario = d.usuarios[papel];
          if (q.get('ministerio') && d.usuario.papel !== 'lideranca') d.usuario.ministerios = [q.get('ministerio')];
          return d;
        });
      }
      if (!api) throw new Error('A Central ainda não está ligada ao servidor. Use ?previa para ver o exemplo.');
      if (!quem.logado) return { erro: 'Entre no fórum para abrir a Central.' };
      /* A leitura abre pela listagem dos INS e pela escala, sem chave (Lucas, 20/12). A chave só vai se estiver guardada:
         a escrita (rascunho), quando ligar, continua pedindo. */
      var chave = chaveGuardada(quem);
      var corpo = { nick: quem.nick, id: quem.id };
      if (chave) corpo.chave = chave;
      ['semana', 'saiu', 'banco', 'quinzena'].forEach(function (k) { if (q.has(k)) corpo[k] = q.get(k); });
      if (estado.desde) corpo.desde = estado.desde; /* Administração: desde que dia conferir os erros */
      if (estado.pendentes) corpo.pendentes = estado.pendentes; /* Administração: CFC pendentes colados do favorito do System */
      /* Corpo em texto puro: o navegador não faz a consulta prévia de CORS, que o Apps Script não responde. */
      return fetch(api, { method: 'POST', body: JSON.stringify(corpo) }).then(lerJson).catch(function (e) {
        /* Rede fora: o navegador rejeita com TypeError e um texto em inglês ("Failed to fetch"). */
        throw e instanceof TypeError ? new Error('Sem conexão com o servidor. Confira a internet e tente de novo.') : e;
      }).then(function (d) {
        /* Só diz "recusada" se havia chave guardada: sem chave, o servidor pedir uma não é recusa. Resposta atrasada
           não apaga uma chave que a pessoa trocou depois do pedido. */
        if (d.precisaChave && chave) { if (chaveGuardada(quem) === chave) esquecerChave(); d.chaveRecusada = true; }
        return d;
      });
    });
  }
  /* Ícones de traço (24x24, cor do texto), desenhados aqui para não depender de pacote de ícones.
     Mesmo papel dos ícones do System do SSI: um por item de menu, por cabeçalho e por estado vazio. */
  var ICONES = {
    inicio: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    ministerio: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    lista: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9zM9 11h6M9 15h6"/>',
    confere: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9zM9 13.5l2 2 4-4"/>',
    mais: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    estrela: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9 13v2M15 13v2"/>',
    pessoas: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
    registro: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>',
    manual: '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20v-3"/>',
    atualizar: '<path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v5h-5"/>',
    calendario: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    aviso: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
    calculadora: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>',
    moeda: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9.2c-.6-.8-1.5-1.2-2.5-1.2-1.4 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1.1 0-2-.4-2.5-1.2M12 6.5V8M12 16v1.5"/>',
    engrenagem: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
    escudo: '<path d="M12 3l7.5 3v5.5c0 4.6-3.1 8-7.5 9.5-4.4-1.5-7.5-4.9-7.5-9.5V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>',
    seta: '<path d="M9 6l6 6-6 6"/>',
    voltar: '<path d="M15 6l-6 6 6 6"/>',
    certo: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    fora: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
    pessoa: '<circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>',
    relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    balanca: '<path d="M12 4v16M7 20h10M5 7h14M5 7l-3 7a3.5 3.5 0 0 0 6 0zM19 7l-3 7a3.5 3.5 0 0 0 6 0z"/>',
    enviar: '<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>',
    baixar: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    colar: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9zM12 10v7M9 14l3 3 3-3"/>',
    olho: '<path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    /* Moldura (24/12): Início, Consultas e Ministérios. */
    casa: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
    tabela: '<path d="M4 5h16v14H4zM4 10h16M10 10v9"/>',
    ministerios: '<path d="M3 9l9-5 9 5zM6 11v6M12 11v6M18 11v6M3 20h18"/>',
    /* Um desenho por verbo, na linha do Início. */
    conferir: '<path d="M10 6h10M10 12h10M10 18h10M3 6l1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>',
    distribuir: '<path d="M4 12h5M9 12c4 0 3-6 7-6h3M9 12c4 0 3 6 7 6h3M16 3l3 3-3 3M16 15l3 3-3 3"/>',
    postar: '<path d="M12 15V4M7 9l5-5 5 5M4 15v5h16v-5"/>',
    montar: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM16.5 13v7M13 16.5h7"/>',
    buscar: '<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>',
    corrigir: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
    implementar: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M12 11v6M9 14h6"/>',
    lampada: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    mensagem: '<path d="M4 5h16v11H9l-5 4z"/>',
    presente: '<rect x="4" y="9" width="16" height="12" rx="1.5"/><path d="M3 9h18M12 9v12M12 9c-1.5-3-5-4-5-1.5S10 9 12 9zM12 9c1.5-3 5-4 5-1.5S14 9 12 9z"/>'
  };

  function icone(nome, classe) {
    var s = el('span', 'b-ic' + (classe ? ' ' + classe : ''));
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('data-ic', nome); /* o movimento de cada ícone no toque mora no CSS (seta anda, atualizar gira) */
    s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (ICONES[nome] || ICONES.info) + '</svg>';
    return s;
  }

  /* Selo de estado: o ícone diz o estado junto com a cor (regra 4), para não depender só dela. Sem tipo, é informação. */
  var ICONE_DO_SELO = { hoje: 'certo', obra: 'relogio', erro: 'aviso' };
  function selo(texto, tipo, nomeIcone) {
    var s = el('span', 'b-selo' + (tipo ? ' b-selo-' + tipo : ''));
    var n = nomeIcone || ICONE_DO_SELO[tipo];
    if (n) s.appendChild(icone(n));
    s.appendChild(document.createTextNode(texto));
    return s;
  }

  /* Resumo de um sl-details (o que abre e fecha) com o ícone da seção, no lugar do atributo summary, que só leva texto. */
  function resumo(d, texto, nomeIcone) {
    var s = el('span', 'b-resumo');
    s.setAttribute('slot', 'summary');
    s.appendChild(icone(nomeIcone));
    s.appendChild(el('span', null, texto));
    d.appendChild(s);
  }

  /* Título de seção com o ícone dela (regra de 18/12: um ícone por seção). */
  function tituloSecao(texto, nomeIcone, classe, tag) {
    var h = el(tag || 'h2', 'b-cartao-titulo' + (classe ? ' ' + classe : ''));
    h.appendChild(icone(nomeIcone));
    h.appendChild(el('span', null, texto));
    return h;
  }

  /* Ação que abre outro lugar: botão de vidro com ícone, nunca texto com cara de link. Fora da Central, a seta de
     "abre em outra aba" vai no fim e o leitor de tela ouve o aviso. */
  function botaoLink(href, texto, nomeIcone, classe) {
    var a = el('a', classe || 'b-botao-sec');
    a.href = href;
    if (nomeIcone) a.appendChild(icone(nomeIcone));
    a.appendChild(el('span', null, texto));
    if (/^https?:/.test(href)) {
      a.target = '_blank';
      a.rel = 'noopener';
      a.appendChild(icone('externo', 'b-ic-fim'));
      a.appendChild(el('span', 'b-so-leitor', ' (abre em outra aba)'));
    }
    return a;
  }

  /* Cabeçalho de página do SSI: ícone em ladrilho, título, selo opcional e ações à direita. */
  function cabecalho(raiz, titulo, nomeIcone, seloEl, acoes, nivel) {
    var cab = el('div', 'b-cab' + (nivel ? ' b-cab-' + nivel : ''));
    var esq = el('div', 'b-cab-titulo');
    if (nomeIcone) esq.appendChild(icone(nomeIcone, 'b-ladrilho'));
    var h = el(nivel || 'h1', null, titulo);
    if (seloEl) { h.appendChild(document.createTextNode(' ')); h.appendChild(seloEl); }
    esq.appendChild(h);
    cab.appendChild(esq);
    if (acoes && acoes.length) {
      var dir = el('div', 'b-cab-acoes');
      acoes.forEach(function (a) { dir.appendChild(a); });
      cab.appendChild(dir);
    }
    raiz.appendChild(cab);
    return cab;
  }

  /* Estado vazio do SSI: ícone no círculo, uma frase de título e uma de explicação. */
  function vazio(nomeIcone, titulo, texto, extra) {
    var c = el('section', 'b-cartao b-vazio-cartao');
    c.appendChild(icone(nomeIcone, 'b-vazio-ic'));
    c.appendChild(el('h2', null, titulo));
    c.appendChild(el('p', 'b-vazio', texto));
    if (extra) c.appendChild(extra);
    return c;
  }
/* Ministério rh: nome, cor/ícone, manual e funções. Só este arquivo muda quando a frente dele muda. */
  var MINISTERIO_RH = {
    id: 'rh', nome: 'Recursos Humanos', curto: 'RH', sigla: 'RH', icone: 'pessoas', manual: 't36792', funcoes: [
      { id: 'promovidos', nome: 'Promovidos e subfóruns', verbo: 'Conferir', acao: 'promovidos e subfóruns', faz: 'Confere as metas dos promovidos e lista o que dar a cada cargo', quando: 'Domingo', dias: { semana: [0] }, tela: 'promovidos', icone: 'pessoas' },
      { id: 'ranking', nome: 'Pontos do Ranking', verbo: 'Enviar', acao: 'pontos do Ranking', faz: 'Lista nick e categoria, um por vez, para o formulário', quando: 'Segunda', dias: { semana: [1] }, tela: 'ranking', icone: 'estrela', aba: 'ranking', curto: 'Ranking' },
      { id: 'negativos', nome: 'Fiscalização dos negativos', verbo: 'Fiscalizar', acao: 'os negativos', faz: 'Mostra os negativos e quem repete em 30 dias', quando: 'Terça', dias: { semana: [2] }, tela: 'negativos', icone: 'aviso', aba: 'negativos', curto: 'Negativos' },
      { id: 'destaque-mensal', nome: 'Destaque mensal e Ranking zerado', verbo: 'Conferir', acao: 'destaque mensal e Ranking zerado', faz: 'Mostra o 1º do Ranking do mês e o que fica com você no dia 03', quando: 'Dia 03', dias: { mes: [3] }, tela: 'destaque-mensal', icone: 'calendario' }
    ]
  };
/* Ministério documentacao: nome, cor/ícone, manual e funções. Só este arquivo muda quando a frente dele muda. */
  var MINISTERIO_DOCUMENTACAO = {
    id: 'documentacao', nome: 'Documentação', curto: 'Documentação', sigla: 'DOC', icone: 'registro', manual: 't36793', funcoes: [
      { id: 'vereditos', nome: 'Vereditos e pontos dos projetos', verbo: 'Postar', acao: 'vereditos e pontos dos projetos', faz: 'Monta o carimbo de cada post e os pontos do Ranking a partir da lista de registros', quando: 'Domingo', dias: { semana: [0] }, tela: 'vereditos', icone: 'confere' },
      { id: 'retificacao', nome: 'Retificação de erros', verbo: 'Corrigir', acao: 'erros dos documentos', faz: 'Leva à Central de Retificações e lembra o caminho', quando: 'Terça e sexta', dias: { semana: [2, 5] }, tela: 'retificacao', icone: 'registro' },
      { id: 'implementacao', nome: 'Implementação dos projetos', verbo: 'Implementar', acao: 'projetos aprovados', faz: 'Localiza o trecho nos documentos oficiais e prepara a mudança para você conferir', quando: 'Quarta', dias: { semana: [3] }, tela: 'implementacao', icone: 'engrenagem' },
      { id: 'ouvidoria', nome: 'Fiscalização da Ouvidoria', verbo: 'Fiscalizar', acao: 'a Ouvidoria', faz: 'Confere a numeração da Ouvidoria e monta o aviso com o próximo número', quando: 'Quinta', dias: { semana: [4] }, tela: 'ouvidoria', icone: 'info' }
    ]
  };
/* Ministério contabilidade: nome, cor/ícone, manual e funções. Só este arquivo muda quando a frente dele muda. */
  var MINISTERIO_CONTABILIDADE = {
    id: 'contabilidade', nome: 'Contabilidade', curto: 'Contabilidade', sigla: 'CONT', icone: 'calculadora', manual: 't36794', funcoes: [
      { id: 'consulta-ins', nome: 'Consulta dos Instrutores', verbo: 'Conferir', acao: 'consulta dos Instrutores', faz: 'Soma os pontos da semana e monta o post', quando: 'Segunda', dias: { semana: [1] }, tela: 'ins', icone: 'lista', aba: 'consultas', curto: 'Instrutores' },
      { id: 'consulta-av', nome: 'Consulta dos Avaliadores', verbo: 'Conferir', acao: 'consulta dos Avaliadores', faz: 'Soma os pontos dos Avaliadores e monta o post', quando: 'Segunda', dias: { semana: [1] }, tela: 'av', icone: 'confere', aba: 'consultas', curto: 'Avaliadores' },
      { id: 'pontos-negativos', nome: 'Pontos extras aos negativos', verbo: 'Distribuir', acao: 'pontos extras aos negativos', faz: 'Mostra quem recebe os extras e quanto sobra no banco', quando: 'Segunda', nota: 'antes da consulta', dias: { semana: [1] }, tela: 'extras', icone: 'mais', aba: 'consultas', curto: 'Extras' },
      { id: 'destaques-dc', nome: 'Destaques no DC', verbo: 'Postar', acao: 'destaques no DC', faz: 'Entrega os campos prontos para copiar no formulário', quando: 'Segunda', dias: { semana: [1] }, tela: 'destaques', icone: 'estrela', aba: 'destaques', curto: 'No DC' },
      { id: 'bots', nome: 'Bots dos destaques', verbo: 'Vestir', acao: 'os bots dos destaques', faz: 'Lê o visual dos destaques e mostra peça por peça', quando: 'Terça', dias: { semana: [2] }, tela: 'bots', icone: 'bot', aba: 'bots', curto: 'Bots' },
      { id: 'capacitadores', nome: 'Consulta dos Capacitadores', verbo: 'Consultar', acao: 'os Capacitadores', faz: 'Soma capacitações e CFSd da quinzena e monta o post', quando: 'Dias 01 e 16', dias: { mes: [1, 16] }, tela: 'capacitadores', icone: 'pessoas', aba: 'consultas', curto: 'Capacitadores' },
      { id: 'registro', nome: 'Registro de Funções', verbo: 'Registrar', acao: 'a função feita', faz: 'Dá o texto e a prova de cada função feita', quando: 'Depois de cada função', tela: 'registro', icone: 'registro', aba: 'registro', curto: 'Registro' }
    ]
  };
/* Ministério administracao: nome, cor/ícone, manual e funções. Só este arquivo muda quando a frente dele muda. */
  var MINISTERIO_ADMINISTRACAO = {
    id: 'administracao', nome: 'Administração', curto: 'Administração', sigla: 'ADM', icone: 'engrenagem', manual: 't36795', funcoes: [
      { id: 'system', nome: 'Atualização do System e erros', verbo: 'Atualizar', acao: 'o System e os erros', faz: 'Acha os erros do Relatório de Aulas e monta o resumo da MP', quando: 'Todo dia', nota: 'dia par ou ímpar', dias: { todo: true }, tela: 'system', icone: 'atualizar' }
    ]
  };
/* Ministério atualizacao: nome, cor/ícone, manual e funções. Só este arquivo muda quando a frente dele muda. */
  var MINISTERIO_ATUALIZACAO = {
    id: 'atualizacao', nome: 'Atualização', curto: 'Atualização', sigla: 'ATT', icone: 'atualizar', manual: 't36796', funcoes: [
      { id: 'listagem', nome: 'Listagem e quadro de advertências', verbo: 'Atualizar', acao: 'listagem e advertências', faz: 'Compara os requerimentos novos com a listagem e aponta o que falta aplicar', quando: 'Todo dia', nota: 'dia par ou ímpar, pela escala', dias: { todo: true }, tela: 'listagem', icone: 'lista' }
    ]
  };
/* Ministério seguranca: nome, cor/ícone, manual e funções. Só este arquivo muda quando a frente dele muda. */
  var MINISTERIO_SEGURANCA = {
    id: 'seguranca', nome: 'Segurança', curto: 'Segurança', sigla: 'SEG', icone: 'escudo', manual: 't37796', funcoes: [
      { id: 'fiscalizacao', nome: 'Fiscalização da listagem, subfórum e grupos', verbo: 'Fiscalizar', acao: 'listagem, subfórum e grupos', faz: 'Siga o manual e a Ferramenta de Fiscalização', quando: 'Domingo, segunda, quarta e sexta', dias: { semana: [0, 1, 3, 5] }, tela: 'fiscalizacao', icone: 'escudo' }
    ]
  };
/* Ministério financas: nome, cor/ícone, manual e funções. Só este arquivo muda quando a frente dele muda. */
  var MINISTERIO_FINANCAS = {
    id: 'financas', nome: 'Finanças', curto: 'Finanças', sigla: 'FIN', icone: 'moeda', manual: 't38429', funcoes: [
      { id: 'saidas', nome: 'Saídas precoces', verbo: 'Postar', acao: 'saídas precoces', faz: 'Separa as saídas precoces (-50) das demais', quando: 'Segunda e quinta', dias: { semana: [1, 4] }, tela: 'saidas', icone: 'seta' },
      { id: 'medalhas-projetos', nome: 'Medalhas de projetos', verbo: 'Postar', acao: 'medalhas de projetos', faz: 'Lista os projetos aprovados com +20, prontos para o RCCSystem', quando: 'Segunda', dias: { semana: [1] }, tela: 'medalhas-projetos', icone: 'registro', aba: 'medalhas', curto: 'Projetos' },
      { id: 'medalhas-ins-av', nome: 'Medalhas dos Instrutores e Avaliadores', verbo: 'Postar', acao: 'medalhas de INS e AV', faz: 'Lista nick e medalhas da consulta, prontos para o Cofre', quando: 'Terça', dias: { semana: [2] }, tela: 'medalhas', icone: 'moeda', aba: 'medalhas', curto: 'INS e AV' },
      { id: 'medalhas-ministerio', nome: 'Medalhas do Ministério', verbo: 'Postar', acao: 'medalhas do Ministério', faz: 'Lista quem está escalado, com +15; você marca quem não cumpriu', quando: 'Terça', dias: { semana: [2] }, tela: 'medalhas-min', icone: 'estrela', aba: 'medalhas', curto: 'Ministério' },
      { id: 'medalhas-lideranca', nome: 'Medalhas da Liderança e subgrupos', verbo: 'Calcular', acao: 'medalhas da Liderança', faz: 'Faz a regra de 3 da Liderança; subgrupos pela planilha', quando: 'Dia 02', dias: { mes: [2] }, tela: 'lideranca', icone: 'mais', aba: 'medalhas', curto: 'Liderança' },
      { id: 'conferencia', nome: 'Conferência da semana', verbo: 'Conferir', acao: 'as medalhas da semana', faz: 'Soma as medalhas da consulta por nick e avisa quem está em duas listas', quando: 'Terça', dias: { semana: [2] }, tela: 'conferencia', icone: 'registro', aba: 'medalhas', curto: 'Conferência' },
      { id: 'medalhas-cap', nome: 'Medalhas dos Capacitadores', verbo: 'Postar', acao: 'medalhas dos Capacitadores', faz: 'Lista nick e medalhas da quinzena, prontos para o Cofre', quando: 'Dias 02 e 17', dias: { mes: [2, 17] }, tela: 'medalhas-cap', icone: 'pessoas', aba: 'medalhas', curto: 'Capacitadores' }
    ]
  };
  /* Os sete ministérios, o manual de cada um (subfórum f827) e as funções da escala de dezembro de 2026 (aba "Escala de
     Membros" da "[INS] Escala do Ministério", conferida em 07/12/2026).
     Função com `tela` abre uma página própria; sem `tela`, aparece como "em construção" e o manual vale.
     Cada função tem `verbo` (o que a pessoa faz), `acao` (o objeto curto da linha do Início), `faz` (o que a Central faz por ela, em uma linha), `quando` (o texto
     do dia) e `dias`, que a trilha usa: { semana: [0..6] } (0 = domingo), { mes: [dias do mês] }, { todo: true }, ou
     nada para "depois de cada função". `nota` vai ao lado do nome na trilha.
     Cada ministério tem a sua cor de área (`--area-<id>` no css/base.css) e um ícone. */
  var FORUM = 'https://www.policiarcc.com/';
  var MANUAL = 'Em construção: siga o manual';
  var MINISTERIOS = [MINISTERIO_RH, MINISTERIO_DOCUMENTACAO, MINISTERIO_CONTABILIDADE, MINISTERIO_ADMINISTRACAO, MINISTERIO_ATUALIZACAO, MINISTERIO_SEGURANCA, MINISTERIO_FINANCAS];

  function ministerio(id) { return MINISTERIOS.filter(function (m) { return m.id === id; })[0] || null; }

  /* Só para mostrar ou esconder na tela. Quem decide o acesso de verdade é o servidor (spec ministerios-abas-e-acesso). */
  function ministeriosDe(usuario) {
    if (!usuario || !usuario.reconhecido) return [];
    if (usuario.papel === 'lideranca') return MINISTERIOS.slice();
    return MINISTERIOS.filter(function (m) { return (usuario.ministerios || []).indexOf(m.id) >= 0; });
  }

  /* A liderança vê os sete na lateral: a linha só aparece para quem tem um lugar neste ministério. */
  var PAPEL = { ministro: 'Você gere este ministério', estagiario: 'Você está escalado neste mês' };

  var DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  var DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

  /* "Hoje" da tela. Na prévia, ?hoje=AAAA-MM-DD troca a data para conferir os outros dias da semana. */
  function agoraRef() {
    var m = /[?&]previa\b/.test(location.search) && /[?&]hoje=(\d{4})-(\d{2})-(\d{2})/.exec(location.search);
    return m ? new Date(+m[1], +m[2] - 1, +m[3], 12, 0, 0) : new Date();
  }

  function doisDigitos(n) { return (n < 10 ? '0' : '') + n; }
  function ddmm(d) { return doisDigitos(d.getDate()) + '/' + doisDigitos(d.getMonth() + 1); }

  /* A função cai neste dia (Date)? Pelos `dias` da função; sem `dias` ("depois de cada função"), nunca. */
  function caiEm(f, d) {
    var x = f.dias;
    if (!x) return false;
    if (x.todo) return true;
    if (x.semana) return x.semana.indexOf(d.getDay()) >= 0;
    if (x.mes) return x.mes.indexOf(d.getDate()) >= 0;
    return false;
  }

  /* A próxima vez que a função cai, a contar de hoje: { dias, data }. Sem `dias`, sem data (dias null). */
  function proximaVez(f, ref) {
    var base = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate(), 12);
    if (!f.dias) return { dias: null, data: null };
    for (var i = 0; i < 62; i++) {
      var d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i, 12);
      if (caiEm(f, d)) return { dias: i, data: d };
    }
    return { dias: null, data: null };
  }

  /* A função cai hoje? */
  function caiHoje(f, hoje) { return proximaVez(f, hoje).dias === 0; }

  /* Quantas funções do ministério caem hoje: o número da doca. */
  function hojeDoMinisterio(m, ref) { return m.funcoes.filter(function (f) { return caiHoje(f, ref); }).length; }

  /* "Hoje", "Amanhã" ou "Terça, 08/12": o prazo em palavras para a linha. */
  function textoDia(v) {
    if (v.dias === null) return 'Depois de cada função';
    if (v.dias === 0) return 'Hoje';
    if (v.dias === 1) return 'Amanhã';
    return DIAS[v.data.getDay()] + ', ' + ddmm(v.data);
  }

  /* Situação da função com os dados da semana: quantos casos faltam, se as contas batem, se está pronta.
     A conta é a mesma da tela (consultaComDecisoes + decisões deste navegador). Sem dados, nada. */
  function situacao(f) {
    try {
      var tipo = f.tela === 'destaques' ? 'ins' : f.tela;
      if (tipo !== 'ins' && tipo !== 'av') return null;
      var base = estado.dados && estado.dados[tipo];
      if (!base || !base.entrada) return null;
      var T = tipo.toUpperCase(), c = consultaComDecisoes(T, base.entrada, leDecisoes(T, base.entrada.inicio));
      if (f.tela === 'destaques') return c.pendentes ? ['Espera a consulta', ''] : ['Pronto para copiar', 'hoje'];
      if (!c.conferencia.ok) return ['Contas não batem', 'erro'];
      if (c.pendentes) return [c.pendentes + (c.pendentes === 1 ? ' caso para decidir' : ' casos para decidir'), 'obra', c.pendentes];
      return ['Pronto para postar', 'hoje'];
    } catch (e) { return null; }
  }

  /* Linha de lista do SSI: ícone, título, subtítulo, selo e seta. Sem href vira linha apagada (em construção). */
  function linhaLink(href, nomeIcone, titulo, sub, seloEl) {
    var li = el('li');
    var a = el(href ? 'a' : 'div', 'b-linha' + (href ? '' : ' b-linha-off'));
    if (href) a.href = href;
    a.appendChild(icone(nomeIcone, 'b-ladrilho'));
    var txt = el('span', 'b-linha-texto');
    txt.appendChild(el('span', 'b-linha-titulo', titulo));
    if (sub) txt.appendChild(el('span', 'b-linha-sub', sub));
    a.appendChild(txt);
    if (seloEl) a.appendChild(seloEl);
    if (href) a.appendChild(icone('seta', 'b-seta'));
    li.appendChild(a);
    return li;
  }

  function tarefasDe(lista, ref) {
    var itens = [];
    lista.forEach(function (m) { m.funcoes.forEach(function (f) { itens.push({ m: m, f: f, v: proximaVez(f, ref) }); }); });
    return itens;
  }

  /* Hoje: o que é "antes da consulta" vem primeiro, depois a ordem do ministério. */
  function ordemHoje(a, b) { return (/antes/.test(a.f.nota || '') ? 0 : 1) - (/antes/.test(b.f.nota || '') ? 0 : 1); }

  /* De quem é a função naquele dia. A aba Escala da planilha diz o responsável de cada função e data; sem ela (ou sem a
     linha do dia), a Central não sabe e devolve null. Pedido de um ministro em 20/12: "Só não diferencia quem é que faz a
     função. Pq hj no caso é função do [estagiário]. Só que tá falando que sou eu." */
  function semAcento(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
  function isoDoDia(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function quemFaz(x) {
    var e = estado.dados && estado.dados.escalaFuncoes, g = e && e.ministerios ? e.ministerios.filter(function (k) { return k.id === x.m.id; })[0] : null;
    if (!g || !x.v.data) return null;
    var iso = isoDoDia(x.v.data), nome = semAcento(x.f.nome);
    var doDia = g.funcoes.filter(function (k) { return k.data === iso; });
    var achou = doDia.filter(function (k) { var n = semAcento(k.funcao); return n && (n.indexOf(nome) >= 0 || nome.indexOf(n) >= 0); })[0] || (doDia.length === 1 ? doDia[0] : null);
    if (!achou) return null;
    return (achou.status === 'Coberto' && achou.feitoPor ? achou.feitoPor : achou.responsavel) || null;
  }
  /* Quem está escalado no ministério neste mês (aba Contador). */
  function escaladosNo(m) {
    var e = estado.dados && estado.dados.escala, g = e && e.ministerios ? e.ministerios.filter(function (k) { return k.id === m.id; })[0] : null;
    return g ? g.pessoas.map(function (p) { return p.nick; }) : [];
  }
  /* Os outros, sem quem está vendo. */
  function colegasNoMinisterio(m) {
    var eu = semAcento(estado.usuario && estado.usuario.nick);
    return escaladosNo(m).filter(function (n) { return semAcento(n) !== eu; });
  }
  /* Marca cada item com x.de (quem faz, pela aba Escala) e x.outro (é de outra pessoa). Sem a aba e com colegas no
     ministério, o item diz "você ou <colega>" em vez de dar a função como sua. */
  function marcaQuemFaz(itens) {
    var eu = semAcento(estado.usuario && estado.usuario.nick);
    itens.forEach(function (x) {
      x.de = quemFaz(x);
      x.outro = !!(x.de && semAcento(x.de) !== eu);
      var colegas = x.de ? [] : colegasNoMinisterio(x.m);
      x.quem = x.outro ? 'é de ' + x.de : colegas.length ? 'você ou ' + colegas.join(' ou ') : '';
    });
    return itens;
  }

  /* O mesmo verbo leva o mesmo desenho em qualquer ministério. */
  var ICONE_DO_VERBO = { Atualizar: 'atualizar', Calcular: 'calculadora', Conferir: 'conferir', Consultar: 'buscar', Corrigir: 'corrigir',
    Distribuir: 'distribuir', Enviar: 'enviar', Fiscalizar: 'olho', Implementar: 'implementar', Postar: 'postar', Registrar: 'registro', Vestir: 'montar' };

  /* Quem faz, só quando muda algo (regra 22): o nick de outra pessoa; nada quando é sabidamente sua; sem a aba Escala,
     "você ou" o colega. Com dois colegas ou mais nada aparece na linha (Lucas, 24/12): os nomes ficam no title e para quem ouve. */
  function nomesEscalados(x) { return !x.de && colegasNoMinisterio(x.m).length > 1 ? 'escalados: ' + escaladosNo(x.m).join(', ') : ''; }
  function tituloDaLinha(x) { var nomes = nomesEscalados(x); return x.f.nome + (nomes ? ', ' + nomes : ''); }
  function quemNaLinha(x) {
    if (x.de) {
      if (!x.outro) return null;
      var outro = el('span');
      outro.appendChild(el('span', 'b-so-leitor', 'é de '));
      outro.appendChild(document.createTextNode(x.de));
      return outro;
    }
    var nomes = nomesEscalados(x);
    if (nomes) return el('span', 'b-so-leitor', nomes);
    return colegasNoMinisterio(x.m).length ? el('span', null, x.quem) : null;
  }

  /* Quem faz, a situação da semana no dia dela e os casos pendentes (regra 21). */
  function sinaisDe(x) {
    var quem = quemNaLinha(x), s = x.v.dias === 0 ? situacao(x.f) : null, sinais = quem ? [quem] : [];
    if (!x.f.tela) sinais.push(selo('Em construção', 'obra'));
    else if (s && s[2]) {
      var casos = el('span', 'b-funcao-casos', s[2] + (s[2] === 1 ? ' caso' : ' casos'));
      casos.appendChild(el('span', 'b-so-leitor', ' para decidir'));
      sinais.push(casos);
    } else if (s) sinais.push(selo(s[0], s[1]));
    return sinais;
  }

  function linkFuncao(x) { return x.f.tela ? '#' + x.m.id + '/' + x.f.id : FORUM + x.m.manual + '-'; }

  function linhaInicio(href, nomeIcone, verbo, resto, sinais, faz) {
    var li = el('li'), a = el('a', 'b-funcao'), nome = el('span', 'b-funcao-nome');
    a.href = href;
    a.appendChild(icone(nomeIcone, 'b-funcao-ic'));
    if (verbo) nome.appendChild(el('b', null, verbo + ' '));
    nome.appendChild(document.createTextNode(resto));
    if (faz) nome.appendChild(el('span', 'b-funcao-faz', faz));
    a.appendChild(nome);
    if (sinais.length) {
      var meta = el('span', 'b-funcao-meta');
      sinais.forEach(function (s) { meta.appendChild(s); });
      a.appendChild(meta);
    }
    li.appendChild(a);
    return li;
  }

  function linhaDaFuncao(x, varios) {
    var sinais = sinaisDe(x);
    if (x.v.dias !== 0) sinais.push(el('span', null, textoDia(x.v)));
    if (varios) sinais.push(el('span', 'b-funcao-min', x.m.nome));
    return linhaComLink(x, sinais);
  }

  function linhaComLink(x, sinais, faz) {
    var li = linhaInicio(linkFuncao(x), ICONE_DO_VERBO[x.f.verbo], x.f.verbo, x.f.acao, sinais, faz), a = li.firstChild;
    a.title = tituloDaLinha(x);
    if (!x.f.tela) { a.target = '_blank'; a.rel = 'noopener'; }
    return li;
  }

  /* A próxima função com tela: o título da página e um botão só, o primeiro passo do dia sem precisar ler a lista. */
  function destaqueProxima(x) {
    var s = el('section', 'b-proxima'), tx = el('div', 'b-proxima-texto');
    s.setAttribute('aria-label', 'Próxima função');
    tx.appendChild(el('h1', null, x.f.verbo + ' ' + x.f.acao));
    var guia = typeof GUIA !== 'undefined' && GUIA[x.f.id], minuscula = function (t) { return t.charAt(0).toLowerCase() + t.slice(1); };
    tx.appendChild(el('p', 'b-proxima-faz', x.m.nome + (x.v.dias ? ', ' + textoDia(x.v).toLowerCase() : '') + ': ' + minuscula(x.f.faz) +
      (guia ? '; seu passo é ' + minuscula(guia.acao) : '') + '.'));
    var sinais = sinaisDe(x);
    if (sinais.length) {
      var p = el('p', 'b-proxima-sinais');
      sinais.forEach(function (n) { p.appendChild(n); });
      tx.appendChild(p);
    }
    var ir = el('a', 'b-botao b-proxima-ir', 'Começar');
    ir.href = linkFuncao(x);
    ir.title = tituloDaLinha(x);
    ir.setAttribute('aria-label', 'Começar: ' + x.f.nome);
    ir.appendChild(icone('seta'));
    tx.appendChild(ir);
    s.appendChild(tx);
    var machado = el('img', 'b-machado');
    machado.src = ativo('design/assets/instrutores-40.png');
    machado.alt = '';
    machado.width = 120;
    machado.height = 120;
    s.appendChild(machado);
    return s;
  }

  /* `conta` troca o número de linhas por outro texto (as funções do mês dizem quantas faltam). */
  function grupoInicio(id, titulo, linhas, nota, conta) {
    var s = el('section', 'b-grupo'), h = el('h2', null, titulo + ' ');
    h.id = 'grupo-' + id;
    s.setAttribute('aria-labelledby', h.id);
    s.appendChild(h);
    if (linhas.length || conta) h.appendChild(el('span', 'b-grupo-conta', conta || String(linhas.length)));
    if (linhas.length) {
      var ul = el('ul');
      linhas.forEach(function (l) { ul.appendChild(l); });
      s.appendChild(ul);
    } else if (nota) s.appendChild(el('p', 'b-grupo-nota', nota));
    return s;
  }

  /* Início (versão 1 do Lucas, 24/12): a próxima função, a busca e um painel só, com linhas em quatro grupos. */
  function telaInicio(raiz) {
    var u = estado.usuario, lista = ministeriosDe(u), agora = agoraRef();
    if (!u || !u.reconhecido) {
      cabecalho(raiz, 'Conta não reconhecida', 'aviso');
      raiz.appendChild(vazio('aviso', 'A Central não achou esta conta na listagem dos INS',
        'Confira se entrou no fórum com a sua conta. Se estiver certa, peça a chave ao JokesD.'));
      return;
    }
    if (!lista.length) {
      cabecalho(raiz, 'Seu nick não está na escala', 'calendario');
      var fora = el('section', 'b-cartao');
      fora.appendChild(el('p', null, 'Seu nick não está na escala do Ministério dos INS deste mês. Se isso estiver errado, fale com a liderança.'));
      fora.appendChild(botaoLink('#escala', 'Ver a escala do mês', 'lista'));
      raiz.appendChild(fora);
      return;
    }
    var itens = marcaQuemFaz(tarefasDe(lista, agora)), varios = lista.length > 1;
    var doDia = itens.filter(function (x) { return x.v.dias === 0; }).sort(ordemHoje);
    /* Hoje só traz o que é seu (ou o que a escala não diz de quem é); o que é de outra pessoa vai para o grupo dela. */
    var hoje = doDia.filter(function (x) { return !x.outro; }), deOutros = doDia.filter(function (x) { return x.outro; });
    var depois = itens.filter(function (x) { return x.v.dias > 0; }).sort(function (a, b) { return a.v.dias - b.v.dias; });
    var comTela = function (x) { return x.f.tela && !x.outro; };
    var prox = hoje.filter(comTela)[0] || depois.filter(comTela)[0];
    /* Capacitadores e o Registro ficam sempre no último grupo (regra 22); no dia deles, os Capacitadores sobem para Hoje. */
    var capacitadores = function (x) { return x.f.id === 'capacitadores'; };
    var semana = depois.filter(function (x) { return x.v.dias <= 6 && !capacitadores(x); });
    var adiante = depois.filter(function (x) { return x.v.dias > 6 && !capacitadores(x); });
    var sempre = depois.filter(capacitadores).concat(itens.filter(function (x) { return x.v.dias === null && x.f.tela; }));

    if (prox) raiz.appendChild(destaqueProxima(prox));
    else {
      var nada = el('section', 'b-proxima');
      nada.appendChild(el('h1', null, 'Nada para hoje'));
      raiz.appendChild(nada);
    }

    var busca = el('div', 'b-busca'), rotulo = el('label'), campo = el('input'), tecla = el('kbd', null, '/');
    rotulo.appendChild(icone('buscar'));
    rotulo.appendChild(el('span', 'b-so-leitor', 'Buscar função'));
    campo.id = 'busca';
    campo.type = 'search';
    campo.placeholder = 'Buscar função';
    campo.autocomplete = 'off';
    campo.setAttribute('aria-keyshortcuts', '/');
    rotulo.appendChild(campo);
    busca.appendChild(rotulo);
    tecla.setAttribute('aria-hidden', 'true');
    busca.appendChild(tecla);
    raiz.appendChild(busca);
    var painel = el('div', 'b-painel'), total = el('p', 'b-so-leitor');
    total.setAttribute('role', 'status');
    raiz.appendChild(painel);
    raiz.appendChild(total);

    function desenha() {
      var termos = semAcento(campo.value).split(/\s+/).filter(Boolean), buscando = !!termos.length, n = 0;
      var tem = function (texto) { var onde = semAcento(texto); return termos.every(function (t) { return onde.indexOf(t) >= 0; }); };
      var linhas = function (xs) {
        return xs.filter(function (x) { return tem([x.f.verbo, x.f.acao, x.f.nome, x.m.nome].join(' ')); })
          .map(function (x) { return linhaDaFuncao(x, varios); });
      };
      var grupo = function (id, titulo, ls, nota) {
        n += ls.length;
        if (ls.length || nota) painel.appendChild(grupoInicio(id, titulo, ls, nota));
      };
      painel.textContent = '';
      /* A função do alto não se repete em Hoje, a não ser quando a busca a encontra. */
      grupo('hoje', 'Hoje, ' + DIAS_CURTOS[agora.getDay()] + ' ' + ddmm(agora), linhas(hoje.filter(function (x) { return buscando || x !== prox; })),
        buscando ? '' : hoje.length ? 'Só a função do alto.' : 'Nada pedindo você hoje.');
      grupo('outra', 'Com outra pessoa', linhas(deOutros));
      grupo('semana', 'Esta semana', linhas(semana));
      /* Além de sete dias só aparece quando a pessoa procura. */
      if (buscando) grupo('adiante', 'Mais adiante', linhas(adiante));
      var fim = linhas(sempre), e = estado.dados && estado.dados.escala;
      if (e) {
        var titulo = 'Escala de ' + nomeDoMes(e.mes), k = pessoasNaEscala(e);
        if (tem(titulo)) fim.push(linhaInicio('#escala', 'calendario', '', titulo,
          [el('span', null, k ? (k === 1 ? '1 pessoa escalada' : k + ' pessoas escaladas') + ' nos sete ministérios' : 'A escala deste mês ainda está sem nomes.')]));
      }
      grupo('sempre', 'Registro e escala', fim);
      total.textContent = buscando ? (n === 1 ? '1 resultado' : n + ' resultados') : '';
      if (!painel.firstChild) {
        var vazia = el('div', 'b-sem-resultado'), todas = botaoComIcone('b-botao-sec', 'voltar', 'Ver todas as funções');
        vazia.appendChild(el('p', null, 'Nada encontrado. Tente o verbo (postar, conferir) ou o ministério.'));
        todas.type = 'button';
        todas.addEventListener('click', function () { campo.value = ''; desenha(); campo.focus(); });
        vazia.appendChild(todas);
        painel.appendChild(vazia);
      }
    }
    campo.addEventListener('input', desenha);
    desenha();
  }

  /* Escala do mês (18/12, pedido do Lucas: "Faz uma pagina pra ver a escala mensal"). Só o mês de hoje ("só o mes atual"),
     lida da aba Contador da escala, que diz o ministério de cada um e não a função: por isso a tela agrupa por ministério.
     Só leitura. O nick de quem está vendo ganha o selo "Você". */
  function nomeDoMes(mes) {
    var p = /^(\d{4})-(\d{2})$/.exec(mes || ''), d = p ? new Date(Number(p[1]), Number(p[2]) - 1, 15) : agoraRef();
    return d.toLocaleDateString('pt-BR', { month: 'long' });
  }
  function pessoasNaEscala(e) {
    return e && e.ministerios ? e.ministerios.reduce(function (s, g) { return s + g.pessoas.length; }, 0) : 0;
  }
  function avatarEscala(nick) {
    var u = estado.usuario || {}, eu = u.nick && u.nick.toLowerCase() === nick.toLowerCase();
    var av = el('span', 'b-escala-avatar', nick.charAt(0).toUpperCase());
    av.setAttribute('aria-hidden', 'true');
    /* Na prévia os nicks são inventados: só quem está vendo tem visual; os outros ficam na inicial. */
    var figura = eu && u.figura, exemplo = estado.dados && estado.dados.exemplo;
    if (figura || !exemplo) {
      var img = el('img');
      img.alt = '';
      img.loading = 'lazy';
      img.src = 'https://www.habbo.com.br/habbo-imaging/avatarimage?' + (figura ? 'figure=' + encodeURIComponent(figura) : 'user=' + encodeURIComponent(nick)) + '&headonly=1&direction=2&head_direction=3&size=m';
      img.onerror = function () { img.remove(); };
      av.appendChild(img);
    }
    return { av: av, eu: eu };
  }
  function telaEscala(raiz) {
    var e = estado.dados && estado.dados.escala;
    cabecalho(raiz, 'Escala de ' + nomeDoMes(e && e.mes), 'lista');
    if (!e || !e.ministerios) {
      raiz.appendChild(vazio('aviso', 'Sem a escala do mês', 'O servidor não mandou a escala. Recarregue a página; se continuar, a escala do Ministério pode estar fora do ar.'));
      return;
    }
    var n = pessoasNaEscala(e);
    raiz.appendChild(el('p', 'b-escala-nota', 'Quem está em cada ministério neste mês, pela Escala do Ministério. A função de cada dia fica na tela do ministério.'));
    if (!n) {
      raiz.appendChild(vazio('calendario', 'Ninguém escalado neste mês', 'A Escala do Ministério ainda não tem nomes para este mês. Quem monta a escala é a liderança.'));
      return;
    }
    var grade = el('div', 'b-escala');
    e.ministerios.forEach(function (g) {
      var m = ministerio(g.id);
      if (!m) return;
      var c = el('section', 'b-cartao b-escala-min'), cab = el('div', 'b-agora-cab'), k = g.pessoas.length;
      cab.appendChild(tituloSecao(m.nome, m.icone));
      cab.appendChild(el('span', 'b-agora-conta', k === 1 ? '1 pessoa' : k + ' pessoas'));
      c.appendChild(cab);
      if (!k) c.appendChild(el('p', 'b-vazio', 'Ninguém escalado.'));
      else {
        var ul = el('ul', 'b-escala-lista');
        g.pessoas.forEach(function (p) {
          var li = el('li', 'b-escala-pessoa'), a = avatarEscala(p.nick), txt = el('span', 'b-escala-texto');
          li.appendChild(a.av);
          txt.appendChild(el('span', 'b-escala-nick', p.nick));
          txt.appendChild(el('span', 'b-escala-cargo', p.cargo || 'Fora da listagem'));
          li.appendChild(txt);
          if (a.eu) { li.classList.add('b-escala-eu'); li.appendChild(selo('Você', 'hoje', 'pessoa')); }
          ul.appendChild(li);
        });
        c.appendChild(ul);
      }
      grade.appendChild(c);
    });
    raiz.appendChild(grade);
  }

  /* Trilha da semana: os próximos sete dias a partir de hoje, um grupo por dia com as funções que caem nele (as do mês
     também, no dia em que caem). "Todo dia" vem num grupo só, no topo; depois dos sete dias, "Mais adiante" com a data
     das funções do mês que ainda não caíram; por fim, "Depois de cada função". */
  function gruposPorDia(m, ref) {
    var grupos = [], base = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate(), 12), vistas = [];
    var todo = m.funcoes.filter(function (f) { return f.dias && f.dias.todo; });
    if (todo.length) grupos.push({ chave: 'Todo dia', v: { dias: 0, data: base }, itens: todo.map(function (f) { vistas.push(f); return { f: f, v: { dias: 0, data: base } }; }) });
    for (var i = 0; i < 7; i++) {
      var d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i, 12), v = { dias: i, data: d };
      var fs = m.funcoes.filter(function (f) { return !(f.dias && f.dias.todo) && caiEm(f, d); });
      if (!fs.length) continue;
      fs.forEach(function (f) { if (vistas.indexOf(f) < 0) vistas.push(f); });
      grupos.push({ chave: i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : DIAS[d.getDay()] + ', ' + ddmm(d), v: v, itens: fs.map(function (f) { return { f: f, v: v }; }) });
    }
    var adiante = m.funcoes.filter(function (f) { return f.dias && vistas.indexOf(f) < 0; }).map(function (f) { return { f: f, v: proximaVez(f, ref) }; })
      .sort(function (a, b) { return a.v.dias - b.v.dias; });
    if (adiante.length) grupos.push({ chave: 'Mais adiante', v: { dias: 99, data: null }, itens: adiante, adiante: true });
    var depois = m.funcoes.filter(function (f) { return !f.dias; });
    if (depois.length) grupos.push({ chave: 'Depois de cada função', v: { dias: null, data: null }, itens: depois.map(function (f) { return { f: f, v: { dias: null, data: null } }; }) });
    return grupos;
  }

  /* Grupos de telas irmãs: dão o nome do segmento da tela de função. A página do ministério não tem mais abas (24/12):
     cada uma levava a uma função que já está na lista. */
  var ABAS = [
    { id: 'consultas', nome: 'Consultas', icone: 'lista' },
    { id: 'destaques', nome: 'Destaques', icone: 'estrela' },
    { id: 'bots', nome: 'Bots', icone: 'bot' },
    { id: 'registro', nome: 'Registro', icone: 'registro' },
    { id: 'ranking', nome: 'Ranking', icone: 'estrela' },
    { id: 'negativos', nome: 'Negativos', icone: 'aviso' },
    { id: 'medalhas', nome: 'Medalhas', icone: 'moeda' }
  ];

  /* Dentro de uma aba com mais de uma tela (Consultas): botões de segmento. Em construção abre o manual. */
  function subAbas(m, fAtual) {
    var fs = m.funcoes.filter(function (f) { return f.aba === fAtual.aba; });
    if (fs.length < 2 || !fAtual.aba) return null;
    /* Até quatro telas cabem em uma linha no celular; com mais, a barra rola de lado. */
    var nav = el('nav', 'b-subabas' + (fs.length <= 4 ? ' b-subabas-linha' : ''));
    nav.setAttribute('aria-label', 'Telas de ' + (ABAS.filter(function (a) { return a.id === fAtual.aba; })[0] || {}).nome);
    fs.forEach(function (f) {
      var a = el('a', 'b-subaba' + (f.tela ? '' : ' b-subaba-obra'));
      a.href = f.tela ? '#' + m.id + '/' + f.id : FORUM + m.manual + '-';
      if (!f.tela) { a.target = '_blank'; a.rel = 'noopener'; }
      a.title = f.nome;
      a.appendChild(icone(f.icone || 'lista'));
      a.appendChild(el('span', null, f.curto || f.nome));
      if (!f.tela) a.appendChild(el('span', 'b-subaba-nota', 'manual'));
      if (f === fAtual) a.setAttribute('aria-current', 'page');
      nav.appendChild(a);
    });
    return nav;
  }

  /* Escala de funções do mês (aba Escala da planilha): data, função, responsável e status de cada dia deste ministério.
     Só leitura; o status já vem calculado na planilha. Sem a aba, o bloco não aparece. */
  var SELO_STATUS = { 'Realizado': 'hoje', 'Coberto': 'hoje', 'Não realizado': 'erro', 'Sem responsável': 'erro', 'Pendente': 'obra' };
  function dataDoDia(iso) {
    var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''), d = p ? new Date(+p[1], +p[2] - 1, +p[3], 12) : null;
    return d ? DIAS_CURTOS[d.getDay()] + ', ' + ddmm(d) : iso;
  }
  function funcoesDoMes(m) {
    var e = estado.dados && estado.dados.escalaFuncoes, g = e && e.ministerios ? e.ministerios.filter(function (x) { return x.id === m.id; })[0] : null;
    if (!g || !g.funcoes.length) return null;
    var eu = semAcento(estado.usuario && estado.usuario.nick), abertas = g.funcoes.filter(function (f) { return f.status === 'Pendente'; }).length;
    return grupoInicio('mes', 'Funções de ' + nomeDoMes(e.mes), g.funcoes.map(function (f) {
      var li = el('li', 'b-mes' + (eu && semAcento(f.responsavel) === eu ? ' b-mes-eu' : ''));
      li.appendChild(el('span', 'b-mes-dia', dataDoDia(f.data)));
      li.appendChild(el('span', 'b-mes-nome', f.funcao));
      li.appendChild(el('span', 'b-mes-quem', (f.responsavel || (f.status === 'Sem responsável' ? '' : 'Sem responsável')) + (f.status === 'Coberto' && f.feitoPor ? ' (feito por ' + f.feitoPor + ')' : '')));
      if (f.status) li.appendChild(selo(f.status, SELO_STATUS[f.status]));
      return li;
    }), '', abertas + ' por vir');
  }

  /* As funções do ministério, uma por linha: quem cai de novo na mesma semana guarda os outros dias em `vezes`. */
  function funcoesDaPagina(m, ref) {
    var itens = [];
    gruposPorDia(m, ref).forEach(function (g) {
      g.itens.forEach(function (i) {
        var ja = itens.filter(function (x) { return x.f === i.f; })[0];
        if (ja) ja.vezes.push(i.v);
        else itens.push({ m: m, f: i.f, v: i.v, vezes: [i.v] });
      });
    });
    return marcaQuemFaz(itens);
  }

  function juntaComE(xs) { return xs.length > 1 ? xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1] : xs.join(''); }

  /* Os dias da linha. Quando a escala muda de pessoa de um dia para o outro, o nome vai ao lado do dia dele. */
  function diasDaLinha(x) {
    if (x.f.dias && x.f.dias.todo) return 'todo dia';
    if (x.v.dias === null) return '';
    if (x.v.dias > 6) return textoDia(x.v) + (x.vezes.length === 1 && x.f.dias.mes && x.f.dias.mes.length > 1 ? ' (' + x.f.quando.toLowerCase() + ')' : '');
    var eu = semAcento(estado.usuario && estado.usuario.nick);
    var dias = x.vezes.map(function (v, i) {
      var de = x.muda ? quemFaz({ m: x.m, f: x.f, v: v }) : null;
      return (v.dias === 1 ? (i ? 'amanhã' : 'Amanhã') : DIAS_CURTOS[v.data.getDay()] + ' ' + ddmm(v.data)) + (de ? ' (' + (semAcento(de) === eu ? 'você' : de) + ')' : '');
    });
    if (x.v.dias === 0) return dias.length > 1 ? 'também ' + juntaComE(dias.slice(1)) : '';
    return dias.length > 1 || x.muda ? juntaComE(dias) : textoDia(x.v);
  }

  /* Linha da página do ministério: a do Início mais o que a Central faz, em uma segunda linha (regra 26). */
  function linhaDoMinisterio(x) {
    var nomes = x.vezes.map(function (v) { return semAcento(quemFaz({ m: x.m, f: x.f, v: v })); });
    x.muda = nomes.some(function (n) { return n !== nomes[0]; });
    /* Fora de hoje, com gente diferente em cada dia, o nome já está ao lado do dia. */
    var sinais = sinaisDe(x), dias = diasDaLinha(x);
    if (x.muda && x.v.dias && quemNaLinha(x)) sinais.shift();
    if (x.f.nota) sinais.push(el('span', null, x.f.nota));
    if (dias) sinais.push(el('span', null, dias));
    return linhaComLink(x, sinais, x.f.faz);
  }

  /* Página do ministério (24/12, item 4 de telas-mais-leves): o nome e um painel só, com a linha do Início. */
  function telaMinisterio(raiz, m) {
    var agora = agoraRef(), cab = cabecalho(raiz, m.nome), papel = PAPEL[estado.usuario.papel];
    cab.classList.add('b-cab-funcao');
    if (papel) cab.appendChild(el('p', 'b-cab-sub', papel));
    if (!m.funcoes.length) {
      raiz.appendChild(vazio('manual', 'Ainda sem função na Central', 'Por enquanto, siga o manual do ministério.'));
      return;
    }
    var itens = funcoesDaPagina(m, agora), painel = el('div', 'b-painel');
    var grupo = function (id, titulo, cabe, nota) {
      var doGrupo = itens.filter(function (x) { return cabe(x.v.dias); });
      var linhas = (id === 'hoje' ? doGrupo.sort(ordemHoje) : doGrupo).map(linhaDoMinisterio);
      if (linhas.length || nota) painel.appendChild(grupoInicio(id, titulo, linhas, nota));
    };
    grupo('hoje', 'Hoje, ' + DIAS_CURTOS[agora.getDay()] + ' ' + ddmm(agora), function (d) { return d === 0; }, 'Nada para hoje.');
    grupo('semana', 'Esta semana', function (d) { return d > 0 && d <= 6; });
    grupo('adiante', 'Mais adiante', function (d) { return d > 6; });
    grupo('depois', 'Depois de cada função', function (d) { return d === null; });
    [funcoesDoMes(m), grupoExportar(m)].forEach(function (g) { if (g) painel.appendChild(g); });
    raiz.appendChild(painel);
  }
  /* Vestiário dos bots: do visual do destaque (figureString) e do catálogo oficial (dados/figuredata.json, de
     ferramentas/gera_figuredata.py) sai onde fica cada peça e cada cor no editor do jogo.
     Regras calibradas no jogo em 07/12/2026 (memória reference_visual_do_habbo_peca_por_peca):
     PEÇA: sets do gênero ou U, selecionáveis e não comprados; HC primeiro, depois grátis; id maior primeiro;
           6 por fileira; o X de tirar ocupa a 1ª casa quando a peça não é obrigatória (mand_<g>_<hc> = 0).
     COR: cores selecionáveis da paleta em ordem de index, 20 por fileira. */
  var PECAS = [
    { tipo: 'hd', nome: 'Rosto e pele', aba: 'Corpo', icone: 0 },
    { tipo: 'hr', nome: 'Cabelo', aba: 'Cabeça', icone: 1 },
    { tipo: 'ha', nome: 'Chapéu', aba: 'Cabeça', icone: 2 },
    { tipo: 'he', nome: 'Acessório de cabeça', aba: 'Cabeça', icone: 3 },
    { tipo: 'ea', nome: 'Óculos', aba: 'Cabeça', icone: 4 },
    { tipo: 'fa', nome: 'Acessório de rosto', aba: 'Cabeça', icone: 5 },
    { tipo: 'ch', nome: 'Camisa', aba: 'Tronco', icone: 1 },
    { tipo: 'cp', nome: 'Estampa', aba: 'Tronco', icone: 2 },
    { tipo: 'cc', nome: 'Casaco', aba: 'Tronco', icone: 3 },
    { tipo: 'ca', nome: 'Acessório de peito', aba: 'Tronco', icone: 4 },
    { tipo: 'lg', nome: 'Calça', aba: 'Pernas', icone: 1 },
    { tipo: 'sh', nome: 'Sapato', aba: 'Pernas', icone: 2 },
    { tipo: 'wa', nome: 'Cinto', aba: 'Pernas', icone: 3 }
  ];
  var POR_FILEIRA_PECA = 6, POR_FILEIRA_COR = 20;

  /* "hr-828-61.hd-180-1" vira [{tipo:'hr', set:828, cores:[61]}, ...]. */
  function lerFigura(figura) {
    return String(figura || '').split('.').map(function (p) {
      var x = p.split('-');
      return { tipo: x[0], set: parseInt(x[1], 10), cores: x.slice(2).filter(Boolean).map(function (c) { return parseInt(c, 10); }) };
    }).filter(function (p) { return p.tipo && !isNaN(p.set); });
  }

  function casaEm(n, porFileira) { return { casa: n, fileira: Math.ceil(n / porFileira), coluna: (n - 1) % porFileira + 1 }; }

  function setDe(catalogo, tipo, id) {
    var t = catalogo.tipos[tipo];
    return t ? t.sets.filter(function (s) { return s[0] === id; })[0] || null : null;
  }

  /* O gênero vem do rosto (hd), que é M ou F no catálogo. */
  function generoDe(catalogo, partes) {
    var hd = partes.filter(function (p) { return p.tipo === 'hd'; })[0];
    var s = hd && setDe(catalogo, 'hd', hd.set);
    return s && s[1] !== 'U' ? s[1] : 'M';
  }

  function posicaoPeca(catalogo, tipo, id, genero, hc) {
    var t = catalogo.tipos[tipo], s = setDe(catalogo, tipo, id);
    if (!t || !s) return { situacao: 'fora' };
    if (s[3]) return { situacao: 'comprada', hc: !!s[2] };
    var lista = t.sets.filter(function (x) { return (x[1] === genero || x[1] === 'U') && !x[3]; });
    lista.sort(function (a, b) { return ((a[2] ? 0 : 1) - (b[2] ? 0 : 1)) || (b[0] - a[0]); });
    var i = lista.map(function (x) { return x[0]; }).indexOf(id);
    if (i < 0) return { situacao: 'fora' };
    var comX = !t.mand[genero.toLowerCase() + (hc ? '1' : '0')];
    var p = casaEm(i + 1 + (comX ? 1 : 0), POR_FILEIRA_PECA);
    p.situacao = 'grade';
    p.comX = comX;
    p.hc = !!s[2];
    return p;
  }

  function posicaoCor(catalogo, tipo, idCor) {
    var t = catalogo.tipos[tipo], paleta = t && catalogo.paletas[t.paleta];
    if (!paleta) return null;
    var i = paleta.map(function (c) { return c[0]; }).indexOf(idCor);
    if (i < 0) return { situacao: 'fora' };
    var p = casaEm(i + 1, POR_FILEIRA_COR);
    p.situacao = 'paleta';
    p.hex = '#' + paleta[i][3];
    p.hc = !!paleta[i][2];
    return p;
  }

  /* Cor pela posição corrida na paleta de um tipo (para a cor do brevê que o Regimento manda). */
  function corNaCasa(catalogo, tipo, casa) {
    var t = catalogo.tipos[tipo], c = t && catalogo.paletas[t.paleta][casa - 1];
    if (!c) return null;
    var p = casaEm(casa, POR_FILEIRA_COR);
    p.hex = '#' + c[3];
    p.hc = !!c[2];
    return p;
  }

  /* Lista das peças na ordem das abas do editor, com peça, cores e avisos de HC e de loja. */
  function vestiario(figura, catalogo, hc) {
    var partes = lerFigura(figura), genero = generoDe(catalogo, partes);
    var pecas = [];
    PECAS.forEach(function (ref) {
      var p = partes.filter(function (x) { return x.tipo === ref.tipo; })[0];
      if (!p) return;
      pecas.push({
        tipo: ref.tipo, nome: ref.nome, aba: ref.aba, icone: ref.icone, set: p.set, figura: [p.tipo, p.set].concat(p.cores).join('-'),
        peca: posicaoPeca(catalogo, p.tipo, p.set, genero, hc),
        cores: p.cores.map(function (c) { return posicaoCor(catalogo, p.tipo, c); })
      });
    });
    return { genero: genero, pecas: pecas };
  }

  /* Passo a passo do bot em texto, para copiar e mandar a quem veste (ou guardar no Registro).
     Uma linha por peça e por cor, na ordem das abas do editor. */
  function textoVestiario(bot, v, fala) {
    var l = ['Bot ' + bot.bot + ': ' + bot.nick + ' (' + bot.lugar + ')', ''];
    v.pecas.forEach(function (p) {
      var s = p.peca, onde;
      if (s.situacao === 'grade') onde = 'fileira ' + s.fileira + ', coluna ' + s.coluna + (s.comX ? ' (contando o X)' : '');
      else if (s.situacao === 'comprada') onde = 'no fim da grade, peça comprada, com o cabide';
      else onde = 'fora do editor, confira no jogo';
      var linha = p.nome + ' (aba ' + p.aba + (p.icone ? ', ' + p.icone + 'º ícone' : '') + '): ' + onde + (s.hc ? ' [HC]' : '');
      p.cores.forEach(function (c, i) {
        var cor = c && c.situacao === 'paleta' ? 'fileira ' + c.fileira + ', coluna ' + c.coluna + (c.hc ? ' [HC]' : '') : 'fora da paleta';
        linha += ' | ' + (i ? '2ª cor' : 'cor') + ': ' + cor;
      });
      l.push('- ' + linha);
    });
    if (fala) l.push('', 'Fala: ' + fala);
    return l.join('\n');
  }
  /* Bots dos destaques: a Central lê o visual de cada destaque e diz onde está cada peça e cada cor no editor.
     Quem configura veste igual e usa "Copiar os meus visuais" no wired; a fala sai pronta para colar. */
  var IMAGER = 'https://www.habbo.com.br/habbo-imaging/avatarimage?figure=';
  var CATALOGO_VELHO_DIAS = 7;

  function carregarCatalogo() {
    if (estado.catalogo) return Promise.resolve(estado.catalogo);
    var url = (document.querySelector('meta[name="catalogo"]') || {}).content || ativo('dados/figuredata.json');
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('catálogo de roupas não abriu (' + r.status + ')');
      return r.json();
    }).then(function (c) { estado.catalogo = c; return c; });
  }

  /* Prévia: visual de mentira do exemplo. No fórum: API pública do Habbo BR, que aceita o policiarcc.com. */
  function buscarFigura(nick) {
    if (estado.dados.figuras) {
      var f = estado.dados.figuras[nick];
      return f ? Promise.resolve(f) : Promise.reject(new Error('sem visual de exemplo para ' + nick));
    }
    return fetch('https://www.habbo.com.br/api/public/users?name=' + encodeURIComponent(nick)).then(function (r) {
      if (r.status === 404) throw new Error(nick + ' não foi achado no Habbo BR');
      if (!r.ok) throw new Error('o Habbo não respondeu (' + r.status + ')');
      return r.json();
    }).then(function (u) {
      if (!u.figureString) throw new Error('o perfil de ' + nick + ' está fechado');
      return u.figureString;
    });
  }

  function amostra(hex, classe) {
    var s = el('span', classe || 'b-amostra');
    s.style.background = hex;
    s.setAttribute('aria-hidden', 'true');
    return s;
  }

  function ordinal(n) { return n + 'º'; }

  /* Foto da peça: o imager do Habbo veste só o rosto da pessoa e a peça, e a moldura mostra a parte do corpo dela. */
  var REGIAO = { hd: 'cabeca', hr: 'cabeca', ha: 'cabeca', he: 'cabeca', ea: 'cabeca', fa: 'cabeca', ch: 'tronco', cp: 'tronco', cc: 'tronco', ca: 'tronco', lg: 'pernas', sh: 'pes', wa: 'pernas' };
  function fotoPeca(p, rosto, grande) {
    var regiao = REGIAO[p.tipo] || 'tronco', cabeca = regiao === 'cabeca';
    var partes = p.tipo === 'hd' ? [p.figura] : [rosto, p.figura].filter(Boolean);
    var caixa = el('span', 'b-peca-foto b-peca-' + regiao + (grande ? ' b-peca-grande' : ''));
    var img = el('img');
    img.alt = '';
    img.loading = 'lazy';
    img.src = IMAGER + encodeURIComponent(partes.join('.')) + (cabeca ? '&headonly=1' : '') + '&size=' + (grande ? 'l' : 'm') + '&direction=2&head_direction=2';
    img.onerror = function () { caixa.classList.add('b-peca-sem'); img.remove(); };
    caixa.appendChild(img);
    return caixa;
  }

  /* Mapa da grade de peças do editor (6 por fileira), com a casa certa acesa e o X quando a peça pode sair. */
  function mapaPeca(pos) {
    var m = el('span', 'b-mapa b-mapa-peca');
    m.setAttribute('aria-hidden', 'true');
    var total = pos.fileira * 6;
    for (var i = 1; i <= total; i++) {
      var c = el('i', i === pos.casa ? 'b-mapa-alvo' : (pos.comX && i === 1 ? 'b-mapa-x' : null));
      m.appendChild(c);
    }
    return m;
  }

  /* A paleta inteira do tipo (20 por fileira), com as cores de verdade e a escolhida marcada. */
  function mapaCor(paleta, pos) {
    var m = el('span', 'b-mapa b-mapa-cor');
    m.setAttribute('aria-hidden', 'true');
    paleta.forEach(function (c, i) {
      var q = el('i', i + 1 === pos.casa ? 'b-mapa-alvo' : null);
      q.style.background = '#' + c[3];
      m.appendChild(q);
    });
    return m;
  }

  function ondePeca(p) {
    if (p.situacao === 'grade') return 'fileira ' + p.fileira + ', coluna ' + p.coluna;
    return p.situacao === 'comprada' ? 'no fim da grade, com o cabide' : 'fora do editor, confira no jogo';
  }
  function ondeCor(c) { return c && c.situacao === 'paleta' ? 'fileira ' + c.fileira + ', coluna ' + c.coluna : 'fora da paleta'; }

  function posicao(rotulo, valor, hex, nota) {
    var d = el('span', 'b-vest-pos'), r = el('span', 'b-vest-rotulo', rotulo + ' '), v = el('span', 'b-vest-valor', valor);
    if (hex) r.appendChild(amostra(hex, 'b-amostra-mini'));
    d.appendChild(r);
    d.appendChild(v);
    if (nota) d.appendChild(el('span', 'b-vest-aviso', ' ' + nota));
    return d;
  }

  /* Uma linha por peça (DESIGN.md, regra 33): a foto, o nome e a posição escrita uma vez. O desenho da grade e o da paleta,
     com a casa corrida, só aparecem para quem abre a linha. */
  function linhaPeca(p, cat, rosto) {
    var li = el('li'), d = el('details', 'b-vest-linha'), cab = el('summary');
    var t = cat.tipos[p.tipo], paleta = t && cat.paletas[t.paleta];
    cab.appendChild(fotoPeca(p, rosto));
    var nome = el('span', 'b-vest-nome');
    nome.appendChild(el('span', 'b-linha-titulo', p.nome));
    nome.appendChild(el('span', 'b-linha-sub', ' aba ' + p.aba + (p.icone ? ', ' + ordinal(p.icone) + ' ícone' : '') + ' '));
    var selos = el('span', 'b-vest-selos');
    if (p.peca.situacao === 'comprada') selos.appendChild(selo('Comprada', 'erro'));
    if (p.peca.hc) selos.appendChild(selo('Peça de HC', 'obra'));
    if (p.cores.some(function (c) { return c && c.hc; })) selos.appendChild(selo('Cor de HC', 'obra'));
    if (selos.childNodes.length) nome.appendChild(selos);
    cab.appendChild(nome);
    cab.appendChild(posicao('Peça', ondePeca(p.peca)));
    p.cores.forEach(function (c, i) {
      cab.appendChild(posicao(i ? '2ª cor' : 'Cor', ondeCor(c), c && c.hex, i && c && c.situacao === 'paleta' ? '(paleta da direita, a conferir)' : ''));
    });
    d.appendChild(cab);
    var aberto = el('div', 'b-vest-aberto');
    aberto.appendChild(fotoPeca(p, rosto, true));
    if (p.peca.situacao === 'grade') {
      var g = el('div');
      g.appendChild(el('p', 'b-linha-sub', 'Na grade: ' + p.peca.casa + 'ª casa' + (p.peca.comX ? ', contando o X' : '')));
      g.appendChild(mapaPeca(p.peca));
      aberto.appendChild(g);
    }
    if (paleta && p.cores[0] && p.cores[0].situacao === 'paleta') {
      var q = el('div');
      q.appendChild(el('p', 'b-linha-sub', 'Na paleta: ' + p.cores[0].casa + 'ª cor'));
      q.appendChild(mapaCor(paleta, p.cores[0]));
      aberto.appendChild(q);
    }
    d.appendChild(aberto);
    li.appendChild(d);
    return li;
  }

  function resumoDoVisual(v) {
    var s = el('span', 'b-vest-selos');
    var hc = v.pecas.filter(function (p) { return p.peca.hc || p.cores.some(function (x) { return x && x.hc; }); }).length;
    var loja = v.pecas.filter(function (p) { return p.peca.situacao === 'comprada'; }).length;
    if (hc) s.appendChild(selo(hc + ' com HC', 'obra'));
    if (loja) s.appendChild(selo(loja + (loja === 1 ? ' comprada' : ' compradas'), 'erro'));
    if (!hc && !loja) s.appendChild(selo('Tudo livre', 'hoje'));
    return s;
  }

  /* Um bot é um bloco do painel (regra 31). Devolve o bloco e o refaz(), que redesenha as peças sem buscar o visual de novo. */
  function blocoBot(b, cat, aberto) {
    var p = blocoQueAbre(b.nick, 'bot', { aberto: aberto }), titulo = p.bloco.firstChild, corpo = el('div', 'b-bloco-corpo');
    titulo.firstChild.appendChild(el('span', 'b-bot-qual', ' Bot ' + b.bot));
    var cab = el('div', 'b-bot-cab'), foto = el('span', 'b-bot-foto'), dados = el('div');
    dados.appendChild(el('p', null, b.lugar));
    var breve = corNaCasa(cat, 'he', b.cargo === 'Capacitador' ? 71 : 68);
    if (breve) {
      var pb = el('p');
      pb.appendChild(amostra(breve.hex, 'b-amostra-mini'));
      pb.appendChild(document.createTextNode(' Brevê na cor do cargo, não na da pessoa: fileira ' + breve.fileira + ', coluna ' + breve.coluna + '.'));
      dados.appendChild(pb);
    }
    cab.appendChild(foto);
    cab.appendChild(dados);
    var fala = 'Olá, sou o ' + b.cargo + ' ' + b.nick + ', destaque ' + (b.periodo || 'semanal') + ' da Companhia dos Instrutores!';
    var falas = el('ul', 'b-bot-fala');
    falas.appendChild(linhaCopiar('Fala do bot', fala));
    cab.appendChild(falas);
    corpo.appendChild(cab);
    var lugar = el('div');
    corpo.appendChild(lugar);
    p.bloco.appendChild(corpo);
    var figura = '', linhas = {};

    function desenha() {
      var v = vestiario(figura, cat, estado.vestirComHc !== false);
      var rosto = lerFigura(figura).filter(function (x) { return x.tipo === 'hd'; }).map(function (x) { return ['hd', x.set].concat(x.cores).join('-'); })[0];
      /* A peça que estava aberta continua aberta quando as posições mudam. */
      var antes = linhas;
      linhas = {};
      p.marca(resumoDoVisual(v));
      lugar.textContent = '';
      grupoPessoas(lugar, 'Peças', v.pecas.map(function (x) {
        var li = linhaPeca(x, cat, rosto), d = li.firstChild;
        d.open = !!(antes[x.tipo] && antes[x.tipo].open);
        linhas[x.tipo] = d;
        return li;
      }), {
        conta: true, larga: true, tag: 'h3',
        acao: botaoCopiar('o passo a passo do bot ' + b.nick, function () { return textoVestiario(b, v, fala); }, 'Copiar o passo a passo')
      });
    }

    function montar(colada) {
      p.marca(null);
      lugar.textContent = '';
      lugar.appendChild(el('p', 'b-painel-nota', 'Lendo o visual de ' + b.nick + '…'));
      return (colada ? Promise.resolve(colada) : buscarFigura(b.nick)).then(function (lida) {
        figura = lida;
        foto.textContent = '';
        var img = el('img');
        img.alt = 'Visual de ' + b.nick;
        img.src = IMAGER + encodeURIComponent(figura) + '&direction=2&head_direction=3&size=m';
        img.onerror = function () { foto.textContent = ''; };
        foto.appendChild(img);
        desenha();
      }).catch(function (e) {
        figura = '';
        p.marca(selo('Não li o visual', 'erro'));
        lugar.textContent = '';
        var caixa = el('div', 'b-painel-corpo');
        caixa.appendChild(el('p', 'b-erro', 'Não deu para ler o visual: ' + e.message + '.'));
        /* O botão sai da tela quando a leitura recomeça: o foco vai para a linha do bot. */
        var recomeca = function (f) { titulo.focus(); montar(f); };
        var b2 = botaoComIcone('b-botao-sec', 'atualizar', 'Tentar de novo');
        b2.type = 'button';
        b2.addEventListener('click', function () { recomeca(); });
        caixa.appendChild(b2);
        /* Perfil fechado ou nick não achado: cola o visual (figureString) e o bloco monta igual. */
        var rot = el('label', 'b-campo-texto'), campo = el('input');
        rot.appendChild(el('span', null, 'Ou cole o visual do bot (ex.: hr-828-61.hd-180-1.ch-3030-82)'));
        campo.type = 'text';
        rot.appendChild(campo);
        var b3 = botaoComIcone('b-botao-sec', 'certo', 'Usar este visual');
        b3.type = 'button';
        b3.addEventListener('click', function () {
          var f = campo.value.trim();
          if (!/^[a-z]{2}-\d+(-\d+)*(\.[a-z]{2}-\d+(-\d+)*)*$/.test(f)) { anuncia('Visual inválido. Cole só o texto com peças separadas por ponto.'); campo.setAttribute('aria-invalid', 'true'); return; }
          recomeca(f);
        });
        caixa.appendChild(rot);
        caixa.appendChild(b3);
        lugar.appendChild(caixa);
      });
    }
    montar();
    return { bloco: p.bloco, refaz: function () { if (figura) desenha(); } };
  }

  /* Por que não há bot novo do Capacitador, em uma frase. Vazio: há bot, ou há empate para o ministro marcar. */
  function semBotCap(b) {
    if (!b) return 'Capacitador destaque: a consulta da quinzena não veio agora. Abra a Consulta dos Capacitadores ou tente Atualizar.';
    if (b.mesmo) return 'Capacitador destaque: ' + b.nick + ' é o 1º de novo. O bot fica como está.';
    if (!b.nick && !b.empatados.length) return 'Capacitador destaque: ninguém cumpriu a meta na quinzena, então não há bot novo.';
    return '';
  }

  function empateCap(b, cap) {
    var d = leDecisoes('CAP', cap.entrada.inicio);
    var caso = el('section', 'b-cartao b-precisa');
    caso.appendChild(tituloSecao('Empate no 1º lugar dos Capacitadores', 'balanca'));
    caso.appendChild(el('p', 'b-nota', b.empatados.join(', ') + ' empataram em pontos e capacitações. A Central não desempata: marque quem vai para o bot.'));
    var acoes = el('div', 'b-caso-acoes');
    b.empatados.forEach(function (n) {
      acoes.appendChild(botaoCaso(n, 'vai para o bot do Capacitador', d.bot === n, function () { d.bot = n; guardaDecisoes('CAP', cap.entrada.inicio, d); navegar(); }));
    });
    caso.appendChild(acoes);
    return caso;
  }

  function telaBots(raiz) {
    var ins = estado.dados.ins.resultado.faixas.Destaques, av = estado.dados.av.resultado.faixas.Positivo;
    raiz.appendChild(semana(estado.dados.ins.resultado));
    regiaoAnuncio(raiz);
    var bots = [];
    if (ins[0]) bots.push({ bot: 'Destaque_INS', nick: ins[0].nick, cargo: 'Instrutor', lugar: '1º lugar dos Instrutores' });
    if (ins[1]) bots.push({ bot: 'Destaque_INS2', nick: ins[1].nick, cargo: 'Instrutor', lugar: '2º lugar dos Instrutores' });
    if (av[0]) bots.push({ bot: 'Destaque do AV', nick: av[0].nick, cargo: 'Avaliador', lugar: '1º lugar dos Avaliadores' });
    var cap = consultaCapSalva(), botCap = cap ? botCapacitador(cap.resultado, cap.entrada.quinzenas) : null;
    if (botCap) {
      var escolhido = botCap.nick || (botCap.empatados.indexOf(leDecisoes('CAP', cap.entrada.inicio).bot) >= 0 ? leDecisoes('CAP', cap.entrada.inicio).bot : '');
      var periodoCap = 'quinzena de ' + dataBr(cap.entrada.inicio).substring(0, 5) + ' a ' + dataBr(cap.entrada.fim).substring(0, 5);
      if (escolhido && !botCap.mesmo) bots.push({ bot: 'do Capacitador destaque', nick: escolhido, cargo: 'Capacitador', lugar: '1º lugar dos Capacitadores, ' + periodoCap, periodo: 'quinzenal' });
    }

    var area = el('div');
    raiz.appendChild(area);
    area.appendChild(el('p', 'b-vazio', 'Abrindo o catálogo de roupas do Habbo…'));
    carregarCatalogo().then(function (cat) {
      area.textContent = '';
      var empate = !!botCap && !botCap.mesmo && !botCap.nick && botCap.empatados.length > 0;
      if (empate) area.appendChild(empateCap(botCap, cap));
      var painel = el('section', 'b-cartao b-registros'), topo = el('div', 'b-pessoas-topo'), info = el('div', 'b-pessoas-resumo b-vest-info');
      var dias = Math.floor((Date.now() - new Date(cat.baixado + 'T12:00:00').getTime()) / 864e5);
      var blocos = bots.map(function (b, i) { return blocoBot(b, cat, i === 0); });
      var marca = el('label', 'b-marcar');
      var caixa = el('input');
      caixa.type = 'checkbox';
      caixa.checked = estado.vestirComHc !== false;
      caixa.addEventListener('change', function () { estado.vestirComHc = caixa.checked; blocos.forEach(function (b) { b.refaz(); }); });
      marca.appendChild(caixa);
      marca.appendChild(el('span', null, 'Quem veste o bot tem HC (muda o X da camisa e quais peças aparecem)'));
      info.appendChild(marca);
      info.appendChild(el('p', 'b-nota', 'Conte as casas da esquerda para a direita. O X da grade conta como uma casa.'));
      info.appendChild(el('p', 'b-nota', 'O visual é o do perfil de hoje. Se o destaque estiver sem farda, compare com a arte da semana antes de vestir.'));
      var velho = dias > CATALOGO_VELHO_DIAS;
      info.appendChild(el('p', velho ? 'b-nota b-vest-velho' : 'b-nota', 'Catálogo de roupas de ' + dataBr(cat.baixado) + (velho ? ', com ' + dias + ' dias: peça nova muda as posições.' : '.')));
      topo.appendChild(info);
      painel.appendChild(topo);
      var roteiro = dobra('Roteiro no corredor', 'mensagem');
      roteiro.appendChild(passos(['Digite :bot1.', 'Vista as peças do destaque e, no wired "Bot muda de roupa", clique em "Copiar os meus visuais" e em Pronto.', 'No wired "Bot fala a todos os usuários", cole a fala do bot.', 'No fim, digite :bot2.']));
      painel.appendChild(roteiro);
      blocos.forEach(function (b) { painel.appendChild(b.bloco); });
      if (!bots.length && !empate) painel.appendChild(el('p', 'b-painel-nota', 'Nenhum destaque para vestir nesta semana.'));
      var semCap = semBotCap(botCap);
      if (semCap) painel.appendChild(el('p', 'b-painel-nota', semCap));
      area.appendChild(painel);
      area.appendChild(cartaoRegistro('bots', registroDaSemana(), { passo: true }));
    }).catch(function (e) {
      area.textContent = '';
      area.appendChild(vazio('aviso', 'Catálogo de roupas não abriu', e.message + '. Tente Atualizar.'));
    });
  }
/**
 * Consulta.gs: as contas da consulta semanal dos INS (Instrutores) e dos AV (Avaliadores).
 * Só funções puras: recebem dados, devolvem dados. Não leem planilha, não usam rede, não gravam nada.
 * Quem lê a planilha é o Codigo.gs. Spec: docs/specs/2026-12-07-consulta-semanal-ins-av.
 * Datas são texto AAAA-MM-DD (comparação por texto basta). Regras: CONTEXT.md.
 */

var META_PONTOS = 6;
var PESOS_INS = { CFSd: 3, CFC1: 2, CFC2: 2 };
var PESOS_AV = { CFSd: 4, CFC1: 4, CFC2: 4, CDI: 2, CFSdAplicado: 1 };
var FAIXAS_INS = [
  { nome: 'Excelente', min: 16 },
  { nome: 'Bom', min: 10 },
  { nome: 'Positivo', min: META_PONTOS }
];
var MAX_EXTRA_POR_PESSOA = 3;
var QTD_DESTAQUES = 3;
var TAGS_CRUAS = ['div', 's', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'th', 'indent', 'noparse', 'hide', 'scroll', 'updown', 'rand', 'flipv', 'fliph', 'blur'];
var TAGS_ABERTAS = ['b', 'i', 'u', 'center', 'left', 'right', 'size', 'font', 'color', 'spoiler', 'url', 'table', 'tr', 'td', 'quote', 'strike', 'img'];

// ---------- nick ----------

/** True se a e b diferem por no máximo um erro: letra a mais, a menos, trocada ou duas vizinhas invertidas. */
function umErroDeDigitacao_(a, b) {
  if (a === b) return true;
  var la = a.length, lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  var i = 0;
  while (i < la && i < lb && a.charAt(i) === b.charAt(i)) i++;
  if (la === lb) {
    if (a.substring(i + 1) === b.substring(i + 1)) return true;
    return a.charAt(i) === b.charAt(i + 1) && a.charAt(i + 1) === b.charAt(i) && a.substring(i + 2) === b.substring(i + 2);
  }
  return la > lb ? a.substring(i + 1) === b.substring(i) : b.substring(i + 1) === a.substring(i);
}

/**
 * Descobre de quem é o nick escrito. Devolve { nick, como } com como = 'igual' | 'maiuscula' | 'digitacao'
 * | 'sem dono' | 'ambiguo'. Nick curto (menos de 5 letras) não aceita erro de digitação: só maiúscula.
 * Frase no lugar do nick ("o horario foi 00:15") não tem dono parecido e fica 'sem dono'.
 */
function normalizaNick(escrito, conhecidos) {
  var t = String(escrito == null ? '' : escrito).replace(/\s+/g, ' ').trim();
  if (conhecidos.indexOf(t) >= 0) return { nick: t, como: 'igual' };
  var baixo = t.toLowerCase();
  var iguais = conhecidos.filter(function (c) { return c.toLowerCase() === baixo; });
  if (iguais.length === 1) return { nick: iguais[0], como: 'maiuscula' };
  if (iguais.length > 1) return { nick: t, como: 'ambiguo', candidatos: iguais };
  if (t.length < 5) return { nick: t, como: 'sem dono' };
  var perto = conhecidos.filter(function (c) { return c.length >= 5 && umErroDeDigitacao_(c.toLowerCase(), baixo); });
  if (perto.length === 1) return { nick: perto[0], como: 'digitacao' };
  if (perto.length > 1) return { nick: t, como: 'ambiguo', candidatos: perto };
  return { nick: t, como: 'sem dono' };
}

// ---------- contagem ----------

function contaAprovados_(v) {
  if (typeof v === 'number') return v;
  return String(v == null ? '' : v).split('/').filter(function (p) { return p.trim() !== ''; }).length;
}

/** O que um registro do Instrutor vale: CFSd é 1 por curso, aprovados ou não; CFC é 1 por aprovado (Regimento, cap. IV, art. 2º, I). */
function unidadesIns_(tipo, aprovados) { return tipo === 'CFSd' ? 1 : contaAprovados_(aprovados); }

function tipoAula_(texto) {
  var t = String(texto || '').replace(/[\s-]/g, '').toUpperCase();
  if (t === 'CFSD') return 'CFSd';
  if (t === 'CFC1') return 'CFC1';
  if (t === 'CFC2') return 'CFC2';
  return '';
}

/** Aula acompanhada, como o formulário dos Avaliadores escreve: "Curso de Formação de Cabos II (CFC II)" vira CFC2. '' se não reconhece. */
function tipoAcompanhamento_(texto) {
  var t = String(texto || '').replace(/[\s-]/g, '').toUpperCase(), cfc = t.match(/CFC(II|I|2|1)(?![I\d])/);
  if (/CFSD/.test(t)) return 'CFSd';
  if (cfc) return cfc[1] === 'II' || cfc[1] === '2' ? 'CFC2' : 'CFC1';
  return '';
}

/**
 * Dono de um registro. `outros`: quem está nos INS com um cargo que não é o da consulta. O registro dele tem dono, mas não
 * entra nas faixas, nos totais nem nos casos (`como`: 'outro cargo'), igual à planilha, que só soma o cargo da consulta.
 */
function donoDoRegistro_(escrito, nomes, outros) {
  if (!outros || !outros.length) return normalizaNick(escrito, nomes);
  var dono = normalizaNick(escrito, nomes.concat(outros)), temDono = dono.como !== 'sem dono' && dono.como !== 'ambiguo';
  return temDono && outros.indexOf(dono.nick) >= 0 ? { nick: dono.nick, como: 'outro cargo' } : dono;
}

function dentro_(data, inicio, fim) { return data >= inicio && data <= fim; }

function ordena_(lista, chave) {
  return lista.slice().sort(function (a, b) {
    if (b[chave] !== a[chave]) return b[chave] - a[chave];
    return a.nick.toLowerCase() < b.nick.toLowerCase() ? -1 : 1;
  });
}

function licencaNaSemana_(membro, inicio, fim) {
  var l = membro.licenca;
  if (!l || !l.inicio) return null;
  var ate = l.fim || '9999-12-31';
  if (l.inicio > fim || ate < inicio) return null;
  return { entrou: dentro_(l.inicio, inicio, fim), saiu: !!l.fim && dentro_(l.fim, inicio, fim) };
}

/**
 * Consulta dos Instrutores.
 * entrada: { inicio, fim, registros: [{ data, nick, aula, aprovados }], membros: [{ nick, situacao, entrada, licenca }],
 *            bancoExtras, outros: [nick] }
 * outros: quem tem outro cargo (donoDoRegistro_); as aulas deles saem contadas em `outroCargo`, fora dos totais.
 * situacao: 'ativo' | 'entrada_recente' | 'justificou' | 'saiu'. Quem saiu continua em membros: as aulas dele contam.
 * licenca: { inicio, fim } (fim vazio = ainda em licença).
 */
function calculaIns(entrada) {
  var membros = entrada.membros;
  var nomes = membros.map(function (m) { return m.nick; });
  var por = {};
  membros.forEach(function (m) { por[m.nick] = { nick: m.nick, cfsd: 0, cfc1: 0, cfc2: 0, pontos: 0, extras: 0 }; });
  var ajustes = [], semDono = [], ignorados = 0, outroCargo = 0, tiposEstranhos = [];

  entrada.registros.forEach(function (r) {
    if (!dentro_(r.data, entrada.inicio, entrada.fim)) { ignorados++; return; }
    var tipo = tipoAula_(r.aula);
    if (!tipo) { ignorados++; if (textoLimpo_(r.aula)) tiposEstranhos.push(textoLimpo_(r.aula)); return; }
    var n = unidadesIns_(tipo, r.aprovados);
    var dono = donoDoRegistro_(r.nick, nomes, entrada.outros);
    if (dono.como === 'outro cargo') { outroCargo++; return; }
    if (dono.como === 'sem dono' || dono.como === 'ambiguo') {
      semDono.push({ escrito: String(r.nick), data: r.data, aula: tipo, unidades: n, como: dono.como, candidatos: dono.candidatos || [] });
      return;
    }
    if (dono.como !== 'igual') ajustes.push({ escrito: String(r.nick), nick: dono.nick, como: dono.como, aula: tipo, unidades: n });
    var p = por[dono.nick];
    if (tipo === 'CFSd') p.cfsd += n; else if (tipo === 'CFC1') p.cfc1 += n; else p.cfc2 += n;
  });

  var lista = membros.map(function (m) {
    var p = por[m.nick];
    p.pontos = p.cfsd * PESOS_INS.CFSd + p.cfc1 * PESOS_INS.CFC1 + p.cfc2 * PESOS_INS.CFC2;
    p.situacao = m.situacao || 'ativo';
    p.entrada = m.entrada || '';
    var lic = licencaNaSemana_(m, entrada.inicio, entrada.fim);
    if (lic && p.situacao !== 'saiu') p.situacao = 'licenca';
    p.licenca = lic;
    return p;
  });

  // Pontos extras: negativo ativo com 3 ou mais pontos, o mais perto da meta primeiro, depois o mais antigo.
  var banco = entrada.bancoExtras || 0;
  lista.filter(function (p) { return p.situacao === 'ativo' && p.pontos >= 3 && p.pontos < META_PONTOS; })
    .sort(function (a, b) { return b.pontos - a.pontos || (a.entrada < b.entrada ? -1 : a.entrada > b.entrada ? 1 : 0); })
    .forEach(function (p, i) {
      var dar = Math.min(MAX_EXTRA_POR_PESSOA, META_PONTOS - p.pontos, banco);
      p.filaExtra = i + 1;
      if (dar > 0) { p.extras = dar; banco -= dar; }
    });

  var faixas = { Destaques: [], Excelente: [], Bom: [], Positivo: [], Negativo: [], Casos: [] };
  var motivo = { licenca: 'Licença', entrada_recente: 'Entrada Recente', justificou: 'Meta justificada', saiu: 'Saída dos INS' };
  var aprovados = lista.filter(function (p) { return p.pontos + p.extras >= META_PONTOS; });
  ordena_(aprovados.map(function (p) { p.total = p.pontos + p.extras; return p; }), 'total').forEach(function (p, i) {
    if (i < QTD_DESTAQUES) { faixas.Destaques.push(p); return; }
    for (var k = 0; k < FAIXAS_INS.length; k++) if (p.total >= FAIXAS_INS[k].min) { faixas[FAIXAS_INS[k].nome].push(p); return; }
  });
  lista.filter(function (p) { return p.pontos + p.extras < META_PONTOS; }).forEach(function (p) {
    p.total = p.pontos + p.extras;
    if (p.situacao === 'ativo') faixas.Negativo.push(p);
    else { p.motivo = motivo[p.situacao]; faixas.Casos.push(p); }
  });
  faixas.Negativo = ordena_(faixas.Negativo, 'total');
  faixas.Casos = ordena_(faixas.Casos, 'total');

  var totais = { cfsd: 0, cfc1: 0, cfc2: 0, cursos: 0, extras: 0 };
  lista.forEach(function (p) { totais.cfsd += p.cfsd; totais.cfc1 += p.cfc1; totais.cfc2 += p.cfc2; totais.extras += p.extras; });
  totais.cursos = totais.cfsd + totais.cfc1 + totais.cfc2;

  var licencas = lista.filter(function (p) { return p.licenca && (p.licenca.entrou || p.licenca.saiu); })
    .map(function (p) { return { nick: p.nick, entrou: p.licenca.entrou, saiu: p.licenca.saiu }; });
  return {
    tipo: 'INS', inicio: entrada.inicio, fim: entrada.fim, faixas: faixas, totais: totais,
    ajustes: ajustes, semDono: semDono, ignorados: ignorados, mudouLicenca: licencas,
    outroCargo: outroCargo, tiposEstranhos: tiposEstranhos, extrasSobrando: banco
  };
}

/**
 * Dono de um registro na consulta dos Avaliadores. Com a lista de outros cargos em mãos, CFSd aplicado sem dono não é caso
 * daqui: a mesma aula já aparece sem dono na consulta dos Instrutores.
 */
function donoAv_(r, nomes, outros) {
  var dono = donoDoRegistro_(r.nick, nomes, outros);
  if (outros && r.tipo === 'CFSdAplicado' && dono.como === 'sem dono') return { nick: textoLimpo_(r.nick), como: 'outro cargo' };
  return dono;
}

/**
 * Consulta dos Avaliadores.
 * entrada: { inicio, fim, registros: [{ data, nick, tipo }], membros: [{ nick, situacao, licenca }] }
 * tipo: 'CFSd' | 'CFC1' | 'CFC2' (acompanhamento, 4 pontos), 'CDI' (2), 'CFSdAplicado' (1).
 * situacao: 'ativo' | 'promocao_recente' | 'entrada_recente' | 'justificou' | 'saiu'.
 * outros: quem não é Avaliador (a aba CFSd traz todo mundo que aplicou). Sai em `outros`, só para o banco de extras.
 */
function calculaAv(entrada) {
  var nomes = entrada.membros.map(function (m) { return m.nick; });
  var por = {};
  entrada.membros.forEach(function (m) { por[m.nick] = { nick: m.nick, CFSd: 0, CFC1: 0, CFC2: 0, CDI: 0, CFSdAplicado: 0, pontos: 0 }; });
  var ajustes = [], semDono = [], ignorados = 0, outroCargo = 0, tiposEstranhos = [], outros = {};
  entrada.registros.forEach(function (r) {
    if (!dentro_(r.data, entrada.inicio, entrada.fim)) { ignorados++; return; }
    if (!PESOS_AV.hasOwnProperty(r.tipo)) { ignorados++; if (textoLimpo_(r.tipo)) tiposEstranhos.push(textoLimpo_(r.tipo)); return; }
    var dono = donoAv_(r, nomes, entrada.outros);
    if (dono.como === 'outro cargo') {
      outroCargo++;
      var o = outros[dono.nick] || (outros[dono.nick] = { nick: dono.nick, CFSd: 0, CFC1: 0, CFC2: 0, CDI: 0, CFSdAplicado: 0 });
      o[r.tipo] += 1;
      return;
    }
    if (dono.como === 'sem dono' || dono.como === 'ambiguo') {
      semDono.push({ escrito: String(r.nick), data: r.data, aula: r.tipo, unidades: 1, como: dono.como, candidatos: dono.candidatos || [] });
      return;
    }
    if (dono.como !== 'igual') ajustes.push({ escrito: String(r.nick), nick: dono.nick, como: dono.como, aula: r.tipo, unidades: 1 });
    por[dono.nick][r.tipo] += 1;
  });
  var faixas = { Positivo: [], Negativo: [], Casos: [] };
  var motivo = { licenca: 'Licença', promocao_recente: 'Promoção recente', entrada_recente: 'Entrada Recente', justificou: 'Meta justificada', saiu: 'Saída dos INS' };
  var totais = { cfsd: 0, cfc1: 0, cfc2: 0, cdi: 0, cfsdAplicado: 0 };
  var licencas = [];
  entrada.membros.forEach(function (m) {
    var p = por[m.nick];
    p.pontos = p.CFSd * PESOS_AV.CFSd + p.CFC1 * PESOS_AV.CFC1 + p.CFC2 * PESOS_AV.CFC2 + p.CDI * PESOS_AV.CDI + p.CFSdAplicado * PESOS_AV.CFSdAplicado;
    p.total = p.pontos;
    totais.cfsd += p.CFSd; totais.cfc1 += p.CFC1; totais.cfc2 += p.CFC2; totais.cdi += p.CDI; totais.cfsdAplicado += p.CFSdAplicado;
    var situacao = m.situacao || 'ativo';
    var lic = licencaNaSemana_(m, entrada.inicio, entrada.fim);
    if (lic && situacao !== 'saiu') { situacao = 'licenca'; if (lic.entrou || lic.saiu) licencas.push({ nick: m.nick, entrou: lic.entrou, saiu: lic.saiu }); }
    if (p.pontos >= META_PONTOS) faixas.Positivo.push(p);
    else if (situacao === 'ativo') faixas.Negativo.push(p);
    else { p.motivo = motivo[situacao]; faixas.Casos.push(p); }
  });
  faixas.Positivo = ordena_(faixas.Positivo, 'total');
  faixas.Negativo = ordena_(faixas.Negativo, 'total');
  faixas.Casos = ordena_(faixas.Casos, 'total');
  return { tipo: 'AV', inicio: entrada.inicio, fim: entrada.fim, faixas: faixas, totais: totais, ajustes: ajustes, semDono: semDono, ignorados: ignorados, mudouLicenca: licencas,
    outroCargo: outroCargo, tiposEstranhos: tiposEstranhos, outros: Object.keys(outros).map(function (k) { return outros[k]; }) };
}

// ---------- listagem dos INS: saída e data da licença (spec consulta, tarefa 6) ----------
// Fonte do formato: listagem da h458 (nó /listagem/atual/data), analises/2026-11-26-ins-listagem-h458-engenharia-inversa.md
// do rcc-brain. Só nick e data entram aqui: WhatsApp e o resto da listagem não passam desta função (Regras de Sigilo).

var MESES_PT_ = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 };

/** Primeira data do texto, em AAAA-MM-DD, ou '' se não achar uma data de verdade. Lê "05 JAN 2025", "10 OUT. 2026", "02/12/2026" e "2026-12-02". */
function dataPt_(texto) {
  var t = String(texto == null ? '' : texto).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  var d, m, a, achou = t.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (achou) { a = +achou[1]; m = +achou[2]; d = +achou[3]; }
  else if ((achou = t.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/))) { d = +achou[1]; m = +achou[2]; a = +achou[3]; }
  else if ((achou = t.match(/(\d{1,2})\s*(?:de\s+)?([a-z]{3})[a-z]*\.?\s*(?:de\s+)?(\d{4})/)) && MESES_PT_[achou[2]]) { d = +achou[1]; m = MESES_PT_[achou[2]]; a = +achou[3]; }
  else return '';
  var conf = new Date(Date.UTC(a, m - 1, d));
  if (conf.getUTCFullYear() !== a || conf.getUTCMonth() !== m - 1 || conf.getUTCDate() !== d) return '';
  return conf.toISOString().substring(0, 10);
}

function listaDoGrupo_(v) { return Array.isArray(v) ? v : v && typeof v === 'object' ? Object.keys(v).map(function (k) { return v[k]; }) : []; }
function chaveDoNick_(n) { return String(n == null ? '' : n).replace(/\(\s*reserva\s*\)/i, '').replace(/\s+/g, ' ').trim().toLowerCase(); }

/**
 * Cruza os membros da cópia da semana com a listagem dos INS de hoje.
 *  - Quem não está em nenhum grupo da listagem saiu dos INS (as aulas dele continuam contando).
 *  - A licença ganha o início e o retorno da listagem (licenseSpoiler). Licença sem data legível fica como estava
 *    (o [L] da cópia, a semana inteira) e vem em `licencaSemData` para o ministro conferir.
 * Listagem que não abriu ou veio sem Instrutores não muda ninguém: `lida` é false.
 * Devolve { membros, lida, saidas: [nick], licencaSemData: [nick] }; não altera a lista recebida.
 */
function aplicaListagem(membros, listagem) {
  var copia = JSON.parse(JSON.stringify(membros || []));
  var instrutores = listaDoGrupo_(listagem && listagem.instrutores).filter(function (m) { return m && !m.vacant && m.name; });
  if (!instrutores.length) return { membros: copia, lida: false, saidas: [], licencaSemData: [] };
  var presentes = {}, licencas = {};
  ['lider', 'viceLideres', 'ministros', 'estagiarios', 'capacitadores', 'avaliadores', 'instrutores'].forEach(function (g) {
    listaDoGrupo_(listagem[g]).forEach(function (m) { if (m && !m.vacant && m.name) presentes[chaveDoNick_(m.name)] = true; });
  });
  var spoiler = (listagem && listagem.licenseSpoiler) || {};
  Object.keys(spoiler).forEach(function (cargo) {
    listaDoGrupo_(spoiler[cargo]).forEach(function (l) {
      var ini = dataPt_(l && l.startDate);
      if (l && l.name && ini) licencas[chaveDoNick_(l.name)] = { inicio: ini, fim: dataPt_(l.returnDate) };
    });
  });
  var saidas = [], semData = [];
  copia.forEach(function (m) {
    var k = chaveDoNick_(m.nick);
    if (m.situacao !== 'saiu' && !presentes[k]) { m.situacao = 'saiu'; saidas.push(m.nick); }
    /* A data que a cópia da semana já traz vale mais que a listagem de hoje. */
    if (m.licenca && m.licenca.inicio > '0000-01-01') return;
    if (licencas[k]) m.licenca = licencas[k];
    else if (m.licenca && m.situacao !== 'saiu') semData.push(m.nick);
  });
  return { membros: copia, lida: true, saidas: saidas, licencaSemData: semData };
}

// ---------- BBCode ----------

function dataBr_(iso) { return iso.substring(8, 10) + '/' + iso.substring(5, 7) + '/' + iso.substring(0, 4); }

var MESES_EXTENSO_ = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
/** "06 dezembro 2026", como os posts de desempenho do t37489 e do t37491 escrevem. */
function dataExtenso_(iso) { return iso.substring(8, 10) + ' ' + MESES_EXTENSO_[Number(iso.substring(5, 7)) - 1] + ' ' + iso.substring(0, 4); }
function pontosTexto_(n) { return n + (n === 1 ? ' ponto' : ' pontos'); }

/** Uma linha do post de desempenho: "• Nick - [b]57 pontos[/b] (7 CFSd | 9 CFC1 | 9 CFC2)". */
function linhaDesempenho_(p, cor, detalhe) {
  return '[color=' + cor + '][b]•[/b][/color] ' + p.nick + ' - [b]' + pontosTexto_(p.total) + '[/b] (' + detalhe + ')';
}
function cursosIns_(p) { return p.cfsd + ' CFSd | ' + p.cfc1 + ' CFC1 | ' + p.cfc2 + ' CFC2'; }
function cursosAv_(p) { return p.CFSd + ' CFSd | ' + p.CFC1 + ' CFC1 | ' + p.CFC2 + ' CFC2 | ' + p.CDI + ' CDI | ' + p.CFSdAplicado + ' CFSd Aplic.'; }
/** Caso especial: só o motivo quando não aplicou nada; com os cursos quando aplicou (como no post de 14/12). */
function detalheCaso_(p, av) {
  if (av) return p.motivo;
  return p.cfsd + p.cfc1 + p.cfc2 > 0 ? p.motivo + ': ' + cursosIns_(p) : p.motivo;
}
function linhaTotal_(rotulo, n) {
  return '[size=13][b][color=#00529e]➥[/color][/b] [b]' + rotulo + '[/b] [' + n + '][/size]';
}

/**
 * Post de desempenho semanal dos INS (t37489) ou dos AV (t37491), no modelo dos posts reais de 14/12/2026:
 * as mesmas caixas, cores e textos, em BBCode que o confereBbcode aceita. A legenda usa os pesos da Central.
 */
function montaBbcode(res) {
  var av = res.tipo === 'AV', f = res.faixas, cargo = av ? 'AVALIADORES' : 'INSTRUTORES';
  var azul = '#0000ff', vermelho = '#ff0000', cinza = '#808080', corpo = [];
  if (av) {
    corpo.push(blocoCap_('AVALIADORES POSITIVOS:', f.Positivo.map(function (p) { return linhaDesempenho_(p, azul, cursosAv_(p)); })));
  } else {
    [['Destaques', 'INSTRUTORES DESTAQUES:'], ['Excelente', 'INSTRUTORES EXCELENTES:'], ['Bom', 'INSTRUTORES BONS:']].forEach(function (b) {
      corpo.push(blocoCap_(b[1], f[b[0]].map(function (p) { return linhaDesempenho_(p, azul, cursosIns_(p)); })));
    });
    corpo.push(blocoCap_('INSTRUTORES POSITIVOS:', f.Positivo.map(function (p) {
      return linhaDesempenho_(p, azul, cursosIns_(p) + ' | ' + (p.extras || 0) + ' pontos extras');
    })));
  }
  corpo.push(blocoCap_(cargo + ' NEGATIVOS:', f.Negativo.map(function (p) { return linhaDesempenho_(p, vermelho, av ? cursosAv_(p) : cursosIns_(p)); })));
  if (f.Casos.length) corpo.push(blocoCap_('CASOS ESPECIAIS:', f.Casos.map(function (p) { return linhaDesempenho_(p, cinza, detalheCaso_(p, av)); })));
  var x = res.totais, totais = av
    ? [['Total de CFSD:', x.cfsd], ['Total de CFC1:', x.cfc1], ['Total de CFC2:', x.cfc2], ['Total de CDI:', x.cdi], ['Total de CFSd Aplicado:', x.cfsdAplicado]]
    : [['Total de Curso de Formação de Soldados aplicados:', x.cfsd], ['Total de Curso de Formação de Cabos 1 aplicados:', x.cfc1],
       ['Total de Curso de Formação de Cabos 2 aplicados:', x.cfc2], ['Total de Cursos Aplicados durante a semana:', x.cursos],
       ['Total de Pontos Extras distribuídos:', x.extras]];
  var bola = function (cor) { return '[color=' + cor + '][b]•[/b][/color] '; };
  var legenda = av
    ? [bola(azul) + 'Consideram-se avaliadores positivos aqueles que estejam com ' + doisDigitos_(META_PONTOS) + ' pontos;',
       bola(vermelho) + 'Consideram-se avaliadores negativos aqueles que não atingiram a meta de ' + doisDigitos_(META_PONTOS) + ' pontos;',
       bola(cinza) + 'Consideram-se avaliadores em casos especiais aqueles que se encontram de licença/reserva.']
    : ['[b]CFSd:[/b] Curso de Formação de Soldados, equivale a ' + pontosTexto_(PESOS_INS.CFSd) + ' da meta semanal;',
       '[b]CFC1:[/b] Curso de Formação de Cabos 1, equivale a ' + pontosTexto_(PESOS_INS.CFC1) + ' da meta semanal;',
       '[b]CFC2:[/b] Curso de Formação de Cabos 2, equivale a ' + pontosTexto_(PESOS_INS.CFC2) + ' da meta semanal.', '',
       bola(azul) + 'Consideram-se instrutores excelentes aqueles que estejam com 16+ pontos em aplicações, recebendo quinze medalhas efetivas positivas;',
       bola(azul) + 'Consideram-se instrutores bons aqueles que estejam com 10 à 15 pontos em aplicações, recebendo dez medalhas efetivas positivas;',
       bola(azul) + 'Consideram-se instrutores positivos aqueles que estejam com ' + doisDigitos_(META_PONTOS) + ' à 09 pontos em aplicações, recebendo cinco medalhas efetivas positivas;',
       bola(azul) + 'Os pontos extras serão atribuídos exclusivamente aos Instrutores (INS) que atenderem aos critérios estabelecidos no Regimento Interno;',
       bola(vermelho) + 'Consideram-se instrutores negativos aqueles que não atingiram a meta de ' + doisDigitos_(META_PONTOS) + ' pontos em aplicações, recebendo dez medalhas efetivas negativas e, em caso de reincidência, expulsão;',
       bola(cinza) + 'Consideram-se instrutores em casos especiais aqueles que se encontram de licença/reserva de serviço, ou retorno recente, ou em período de adaptação, ou que justificaram a meta.'];
  return '[table bgcolor="00529e" style="border-radius: 23px; overflow: hidden; width: 100%; box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);"][tr][td][img]https://2img.net/i.imgur.com/n3Y0d1g.gif[/img]\n' +
    '[center][table bgcolor="#f8f8ff" style="border-radius: 16px; overflow: hidden; width: 100%; box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);"][tr][td][font=Poppins]' +
    '[center][table bgcolor="00529e" style="border-radius: 14px 5px; overflow: hidden; width: 100%; box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);"][tr][td][color=#f8f8ff][size=18][b]DESEMPENHO SEMANAL - ' + cargo + '[/b][/size][/color][/td][/tr][/table][/center]\n' +
    '[center]Este é o balanço semanal dos [color=#0000ff][b]' + (av ? 'Avaliadores' : 'Instrutores') + '[/b][/color] no período de [b]' + dataExtenso_(res.inicio) + ' à ' + dataExtenso_(res.fim) + ':[/b][/center]\n\n' +
    corpo.join('\n') +
    '\n[table bgcolor="9fc6ea" style="border-radius: 14px; overflow: hidden; width: 100%; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);"][tr][td style="padding: 7px;"][left]' +
    totais.map(function (t) { return linhaTotal_(t[0], t[1]); }).join('\n') + '[/left][/td][/tr][/table]\n\n' +
    '[spoiler="Legenda:"]' + blocoCap_('Legenda:', [legenda.join('\n')]) + '[/spoiler][/font][/td][/tr][/table][/center]\n\n' +
    '[size=12][color=#f8f8ff][b][img(10px,10px)]https://2img.net/i.imgur.com/GoqL8ud.png[/img] Reservam-se os direitos à Companhia dos Instrutores[/b][/color][/size][/td][/tr][/table]';
}

/**
 * Confere o aninhamento das tags com uma pilha. Devolve { ok, erros }.
 * Também acusa tag que o servidor do fórum deixa crua, cor fora de #hex6 e atributo de [table] sem aspas.
 */
function confereBbcode(texto) {
  var erros = [], pilha = [], re = /\[(\/?)([a-zA-Z0-9]+)((?:[= (][^\]]*)?)\]/g, m;
  while ((m = re.exec(texto)) !== null) {
    var fecha = m[1] === '/', nome = m[2].toLowerCase(), resto = m[3] || '';
    if (TAGS_CRUAS.indexOf(nome) >= 0) { erros.push('tag que o fórum deixa crua: [' + m[1] + nome + ']'); continue; }
    if (TAGS_ABERTAS.indexOf(nome) < 0) continue;
    if (!fecha && resto.charAt(0) === '(' && nome !== 'img') erros.push('só [img] aceita medida entre parênteses: [' + nome + resto + ']');
    if (fecha) {
      var topo = pilha.pop();
      if (topo !== nome) { erros.push('fechou [/' + nome + '] mas o aberto era ' + (topo ? '[' + topo + ']' : 'nenhum')); if (topo && pilha.indexOf(nome) < 0) pilha.push(topo); }
    } else {
      pilha.push(nome);
      if (nome === 'color' && !/^=#[0-9a-fA-F]{6}$/.test(resto)) erros.push('[color] precisa de # e 6 dígitos: [color' + resto + ']');
      if (nome === 'table' && /[= ][a-z]+=[^"\s\]]/.test(resto)) erros.push('atributo de [table] sem aspas: [table' + resto + ']');
      if (nome === 'b' && resto) erros.push('[b] não aceita atributo: [b' + resto + ']');
    }
  }
  pilha.forEach(function (n) { erros.push('[' + n + '] ficou sem fechar'); });
  return { ok: erros.length === 0, erros: erros };
}

/** Resultado completo da semana: contas, texto do post e conferência do aninhamento. */
function consultaCompleta(res) {
  var bbcode = montaBbcode(res);
  return { resultado: res, bbcode: bbcode, aninhamento: confereBbcode(bbcode) };
}

// ---------- decisões do ministro, conferência e explicações (ferramentas da Central) ----------
// A Central embute este mesmo arquivo na página: a conta existe só aqui, o navegador só a chama.

var FAIXAS_DA_TELA = { INS: ['Destaques', 'Excelente', 'Bom', 'Positivo', 'Negativo', 'Casos'], AV: ['Positivo', 'Negativo', 'Casos'] };

function textoLimpo_(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }

function todasAsPessoas_(res) {
  var lista = [];
  FAIXAS_DA_TELA[res.tipo].forEach(function (k) { lista = lista.concat(res.faixas[k]); });
  return lista;
}

/** Registro lido pela conta: { aula, unidades, dono } ou null se cai fora da semana ou não é aula contada. */
function classificaRegistro_(tipo, entrada, r, nomes) {
  var aula = tipo === 'AV' ? (PESOS_AV.hasOwnProperty(r.tipo) ? r.tipo : '') : tipoAula_(r.aula);
  if (!aula || !dentro_(r.data, entrada.inicio, entrada.fim)) return null;
  return { aula: aula, unidades: tipo === 'AV' ? 1 : unidadesIns_(aula, r.aprovados), dono: tipo === 'AV' ? donoAv_(r, nomes, entrada.outros) : donoDoRegistro_(r.nick, nomes, entrada.outros) };
}

/** Registro que não vira caso: nick igual ao do membro, ou de quem tem outro cargo. */
function semDuvida_(c) { return c.dono.como === 'igual' || c.dono.como === 'outro cargo'; }

function nomesDosMembros_(entrada) { return entrada.membros.map(function (m) { return m.nick; }); }

/** Casos que o ministro confere, um por nick escrito: nick corrigido ('ajuste') e registro sem dono ('semdono'). */
function casosDosRegistros_(tipo, entrada) {
  var nomes = nomesDosMembros_(entrada), grupos = {}, ordem = [];
  entrada.registros.forEach(function (r) {
    var c = classificaRegistro_(tipo, entrada, r, nomes);
    if (!c || semDuvida_(c)) return;
    var semDono = c.dono.como === 'sem dono' || c.dono.como === 'ambiguo';
    var escrito = textoLimpo_(r.nick), chave = (semDono ? 'semdono:' : 'ajuste:') + escrito;
    if (!grupos.hasOwnProperty(chave)) {
      grupos[chave] = { chave: chave, tipo: semDono ? 'semdono' : 'ajuste', escrito: escrito, nick: semDono ? '' : c.dono.nick,
        como: c.dono.como, candidatos: c.dono.candidatos || [], unidades: 0, aulas: {}, datas: [] };
      ordem.push(chave);
    }
    var g = grupos[chave];
    g.unidades += c.unidades;
    g.aulas[c.aula] = (g.aulas[c.aula] || 0) + c.unidades;
    if (g.datas.indexOf(r.data) < 0) g.datas.push(r.data);
  });
  return ordem.map(function (k) { return grupos[k]; });
}

function decisaoValida_(itens, chave, nomes) {
  if (!itens || !itens.hasOwnProperty(chave) || !itens[chave] || typeof itens[chave].acao !== 'string') return null;
  var d = itens[chave];
  if (d.acao === 'dono') return nomes.indexOf(d.nick) >= 0 ? { acao: 'dono', nick: d.nick } : null;
  if (['dele', 'nao', 'fora', 'visto'].indexOf(d.acao) < 0) return null;
  return { acao: d.acao };
}

/**
 * Consulta com as decisões do ministro aplicadas. tipo: 'INS' ou 'AV' (aceita minúscula).
 * decisoes: { itens: { chave: { acao: 'dele' | 'nao' | 'fora' | 'dono' (com nick) | 'visto' } }, banco: número opcional }.
 * Sem decisão, o caso aparece como pendente e a conta usa a sugestão da Central (nick corrigido conta, sem dono fica fora).
 * Devolve { resultado, bbcode, aninhamento, itens, pendentes, conferencia, bloqueios, podePostar, entrada }.
 */
function consultaComDecisoes(tipo, entrada, decisoes) {
  tipo = String(tipo).toUpperCase() === 'AV' ? 'AV' : 'INS';
  var itensDec = (decisoes && decisoes.itens) || {}, nomes = nomesDosMembros_(entrada);
  var casos = casosDosRegistros_(tipo, entrada), registros = [];
  entrada.registros.forEach(function (r) {
    var c = classificaRegistro_(tipo, entrada, r, nomes);
    if (!c || semDuvida_(c)) { registros.push(r); return; }
    var semDono = c.dono.como === 'sem dono' || c.dono.como === 'ambiguo';
    var d = decisaoValida_(itensDec, (semDono ? 'semdono:' : 'ajuste:') + textoLimpo_(r.nick), nomes);
    if (d && (d.acao === 'nao' || d.acao === 'fora')) return;
    if (d && d.acao === 'dono') { var copia = JSON.parse(JSON.stringify(r)); copia.nick = d.nick; registros.push(copia); return; }
    registros.push(r);
  });
  var efetiva = { inicio: entrada.inicio, fim: entrada.fim, registros: registros, membros: entrada.membros, bancoExtras: entrada.bancoExtras || 0 };
  if (entrada.outros) efetiva.outros = entrada.outros;
  if (tipo === 'INS' && decisoes && typeof decisoes.banco === 'number' && decisoes.banco >= 0) efetiva.bancoExtras = Math.floor(decisoes.banco);
  var res = tipo === 'AV' ? calculaAv(efetiva) : calculaIns(efetiva);
  var completa = consultaCompleta(res);

  var itens = casos.slice().sort(function (a, b) { return (a.tipo === 'semdono' ? 0 : 1) - (b.tipo === 'semdono' ? 0 : 1); });
  res.mudouLicenca.forEach(function (l) { itens.push({ chave: 'licenca:' + l.nick, tipo: 'licenca', nick: l.nick, entrou: l.entrou, saiu: l.saiu }); });
  if (tipo === 'INS') {
    res.faixas.Casos.filter(function (p) { return p.situacao === 'saiu' && p.cfsd + p.cfc1 + p.cfc2 > 0; }).forEach(function (p) {
      itens.push({ chave: 'saida:' + p.nick, tipo: 'saida', nick: p.nick, total: p.total, cfsd: p.cfsd, cfc1: p.cfc1, cfc2: p.cfc2 });
    });
  }
  itens.forEach(function (i) { i.decisao = decisaoValida_(itensDec, i.chave, nomes); });
  var pendentes = itens.filter(function (i) { return !i.decisao; }).length;
  var conferencia = confereContas(tipo, efetiva, res);
  var bloqueios = [];
  if (pendentes) bloqueios.push('Falta decidir ' + pendentes + (pendentes === 1 ? ' caso.' : ' casos.'));
  if (!conferencia.ok) bloqueios.push('As contas não batem. Não poste antes de achar a diferença.');
  if (!completa.aninhamento.ok) bloqueios.push('O texto tem tag com problema.');
  return { tipo: tipo, entrada: efetiva, resultado: res, bbcode: completa.bbcode, aninhamento: completa.aninhamento, itens: itens,
    pendentes: pendentes, conferencia: conferencia, bloqueios: bloqueios, podePostar: bloqueios.length === 0 };
}

/**
 * Confere o total de duas formas: somando as pessoas e somando os registros. Mais três checagens de bom senso.
 * Devolve { ok, contas: [{ rotulo, a, b, ok }] }; a e b são as duas contas de cada linha.
 */
function confereContas(tipo, entrada, res) {
  var nomes = nomesDosMembros_(entrada), pessoas = todasAsPessoas_(res), peso = tipo === 'AV' ? PESOS_AV : PESOS_INS;
  var pontosReg = 0, acoesReg = 0, contados = 0;
  entrada.registros.forEach(function (r) {
    var c = classificaRegistro_(tipo, entrada, r, nomes);
    if (!c || c.dono.como === 'sem dono' || c.dono.como === 'ambiguo' || c.dono.como === 'outro cargo') return;
    contados++;
    pontosReg += peso[c.aula] * c.unidades;
    acoesReg += c.unidades;
  });
  var pontosPessoas = 0;
  pessoas.forEach(function (p) { pontosPessoas += p.pontos; });
  var t = res.totais, acoesTotais = tipo === 'AV' ? t.cfsd + t.cfc1 + t.cfc2 + t.cdi + t.cfsdAplicado : t.cursos;
  var contas = [
    { rotulo: 'Pontos: soma das pessoas e soma dos registros', a: pontosPessoas, b: pontosReg },
    { rotulo: tipo === 'AV' ? 'Ações: totais e registros' : 'Cursos: totais e registros', a: acoesTotais, b: acoesReg },
    { rotulo: 'Registros: lidos e com destino (contados, sem dono, de outro cargo ou fora da semana)', a: entrada.registros.length, b: contados + res.semDono.length + res.outroCargo + res.ignorados },
    { rotulo: 'Pessoas: nas faixas e na lista de membros', a: pessoas.length, b: entrada.membros.length }
  ];
  if (res.tiposEstranhos.length) contas.push({ rotulo: 'Registros com aula que a Central não reconhece: ' + res.tiposEstranhos.filter(function (x, i, l) { return l.indexOf(x) === i; }).join(', '), a: res.tiposEstranhos.length, b: 0 });
  if (tipo === 'INS') contas.push({ rotulo: 'Extras: distribuídos mais o que sobrou e o banco', a: t.extras + res.extrasSobrando, b: entrada.bancoExtras || 0 });
  contas.forEach(function (c) { c.ok = c.a === c.b; });
  return { ok: contas.every(function (c) { return c.ok; }), contas: contas };
}

/**
 * Pontos extras explicados: quem recebeu e por quê, quem não recebeu e por quê. res vem do calculaIns.
 * Ordem da fila: mais perto da meta, depois mais tempo na companhia (a conta está em calculaIns; aqui só se conta o resultado).
 */
function explicaExtras(res, banco) {
  var todas = todasAsPessoas_(res), receberam = [], naoReceberam = [];
  todas.forEach(function (p) {
    if (p.extras > 0) {
      var cabia = Math.min(MAX_EXTRA_POR_PESSOA, META_PONTOS - p.pontos);
      receberam.push({ nick: p.nick, pontos: p.pontos, extras: p.extras, total: p.total, fila: p.filaExtra, entrada: p.entrada,
        motivo: p.filaExtra + 'º da fila: tinha ' + p.pontos + ' de ' + META_PONTOS + ' pontos' + (p.entrada ? ', na companhia desde ' + dataBr_(p.entrada) : ''),
        parcial: p.extras < cabia ? 'Recebeu só ' + p.extras + ' de ' + cabia + ': o banco acabou.' : '' });
      return;
    }
    if (p.pontos >= META_PONTOS) return;
    var motivo;
    if (p.situacao === 'saiu') motivo = 'Saiu dos INS: quem saiu não recebe.';
    else if (p.situacao === 'licenca') motivo = 'Em licença.';
    else if (p.situacao === 'entrada_recente') motivo = 'Entrada recente.';
    else if (p.situacao === 'justificou') motivo = 'Justificou a meta.';
    else if (p.pontos < 3) motivo = 'Tem ' + p.pontos + ' ponto' + (p.pontos === 1 ? '' : 's') + ': precisa de 3 ou mais.';
    else motivo = 'O banco acabou antes (era o ' + p.filaExtra + 'º da fila).';
    naoReceberam.push({ nick: p.nick, pontos: p.pontos, fila: p.filaExtra || 0, motivo: motivo, acabouBanco: p.situacao === 'ativo' && p.pontos >= 3 });
  });
  receberam.sort(function (a, b) { return a.fila - b.fila; });
  naoReceberam.sort(function (a, b) { return (b.acabouBanco ? 1 : 0) - (a.acabouBanco ? 1 : 0) || b.pontos - a.pontos || (a.nick.toLowerCase() < b.nick.toLowerCase() ? -1 : 1); });
  var dado = 0;
  receberam.forEach(function (r) { dado += r.extras; });
  return { banco: banco || 0, distribuidos: dado, sobrou: res.extrasSobrando, receberam: receberam, naoReceberam: naoReceberam };
}

// ---------- banco de pontos extras (spec consulta, tarefa 7) ----------
// Regra do manual de funções da Contabilidade (t36794, relido em 07/12/2026): Avaliador+ ganha 1 ponto por CFSd aplicado e os
// outros 2 vão para o banco; Avaliador só gera com 2 acompanhamentos; o CFSd de Capacitador só é distribuído no fechamento da quinzena.

var PONTOS_NO_BANCO_POR_CFSD = 2;
var ACOMPANHAMENTOS_DO_AVALIADOR = 2;

/**
 * Banco da semana a partir da consulta dos Avaliadores (resAv, de calculaAv).
 * papeis: { nickEmMinuscula: 'avaliador' | 'superior' | 'capacitador' }; 'superior' é quem está acima de Avaliador na listagem
 * (Estagiário, Ministro, Vice-Líder, Líder). 'instrutor' não gera banco nem ganha linha. Quem não está no mapa não conta e a linha diz por quê.
 * Devolve { banco, linhas: [{ nick, papel, aplicados, acompanhamentos, gera, banco, motivo }] }, uma linha por quem aplicou CFSd.
 */
function bancoDosAvaliadores(resAv, papeis) {
  var linhas = [], banco = 0;
  todasAsPessoas_(resAv).concat(resAv.outros || []).forEach(function (p) {
    var papel = (papeis || {})[String(p.nick).toLowerCase()] || '';
    if (!p.CFSdAplicado || papel === 'instrutor') return;
    var acomp = p.CFSd + p.CFC1 + p.CFC2;
    var gera = false, motivo;
    if (papel === 'superior') { gera = true; motivo = 'Acima de Avaliador: todo CFSd aplicado gera banco.'; }
    else if (papel === 'avaliador') {
      gera = acomp >= ACOMPANHAMENTOS_DO_AVALIADOR;
      motivo = gera ? 'Avaliador com ' + acomp + ' acompanhamentos.' : 'Avaliador só gera banco com ' + ACOMPANHAMENTOS_DO_AVALIADOR + ' acompanhamentos (tem ' + acomp + ').';
    } else if (papel === 'capacitador') motivo = 'CFSd de Capacitador só é distribuído no fechamento da quinzena.';
    else motivo = 'Não achei na listagem como Avaliador ou acima: não conta.';
    var b = gera ? p.CFSdAplicado * PONTOS_NO_BANCO_POR_CFSD : 0;
    banco += b;
    linhas.push({ nick: p.nick, papel: papel, aplicados: p.CFSdAplicado, acompanhamentos: acomp, gera: gera, banco: b, motivo: motivo });
  });
  return { banco: banco, linhas: linhas };
}

/** Os dois nomes do formulário do DC. A conta é a mesma dos Destaques da consulta.
 * Empate no corte (mais gente com os pontos do 2º do que vagas) vira caso: a Central não escolhe;
 * `escolha` (lista de nicks do grupo empatado, do tamanho das vagas) é a decisão do ministro. */
function destaquesParaDC(res, escolha) {
  var d = res.faixas.Destaques || [];
  var corte = d.length > 1 ? d[1].total : null;
  var acima = d.filter(function (p) { return corte !== null && p.total > corte; });
  var grupo = d.filter(function (p) { return p.total === corte; }).map(function (p) { return p.nick; });
  var vagas = 2 - acima.length;
  var empate = corte !== null && grupo.length > vagas;
  var valida = empate && escolha && escolha.length === vagas && escolha.every(function (n) { return grupo.indexOf(n) >= 0; });
  var nicks = acima.map(function (p) { return p.nick; }).concat(empate ? (valida ? escolha.slice() : []) : (d.length > 1 ? grupo.slice(0, vagas) : d.map(function (p) { return p.nick; })));
  return {
    inicio: res.inicio, fim: res.fim, nicks: nicks,
    totais: d.slice(0, 3).map(function (p) { return p.total; }),
    empate: empate ? { grupo: grupo, vagas: vagas, pontos: corte, decidido: !!valida } : null,
    empateNoTopo: d.length > 1 && d[0].total === d[1].total && !empate
  };
}

/** True se algum dia do mês em `dias` cai entre inicio e fim (AAAA-MM-DD), por exemplo [1, 16] para os Capacitadores. */
function semanaTemDia(inicio, fim, dias) {
  var d = new Date(inicio + 'T12:00:00Z'), f = new Date(fim + 'T12:00:00Z');
  while (d <= f) {
    if (dias.indexOf(d.getUTCDate()) >= 0) return true;
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return false;
}

// ---------- exportação em CSV (spec ministerios, tarefa 8) ----------
// Decisão 8 de 13/12/2026 (DECISIONS.md): a lista da semana de cada ministério em CSV, pronta para colar no formulário ou no
// Cofre, sem o mapa do mês. Só junta o que as telas já mostram; nada é gravado e nada sai do navegador.

/** Uma célula de CSV. Texto que a planilha leria como fórmula (começa com = + - @ ou tab) ganha um apóstrofo; número não. */
function celulaCsv_(v) {
  if (typeof v === 'number') return String(v);
  var t = String(v == null ? '' : v).replace(/[\r\n]+/g, ' ');
  if (/^[=+\-@\t]/.test(t)) t = "'" + t;
  return /[",;]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}

/**
 * CSV da semana do ministério: { arquivo, csv, linhas } ou null se o ministério não tem lista da semana.
 * Contabilidade: as duas consultas por faixa. RH: o Ranking (nick e categoria). Finanças: nick e medalhas da semana.
 * resIns e resAv vêm de calculaIns e calculaAv (ou do `resultado` de consultaComDecisoes).
 */
function csvDaSemana(ministerioId, resIns, resAv) {
  var base = resIns || resAv, cab, linhas = [];
  if (!base) return null;
  if (ministerioId === 'contabilidade') {
    cab = ['Lista', 'Faixa', 'Nick', 'Pontos', 'Extras', 'CFSd', 'CFC1', 'CFC2', 'CDI', 'CFSd aplicado', 'Motivo'];
    var nome = { Destaques: 'Destaques', Excelente: 'Excelente', Bom: 'Bom', Positivo: 'Positivo', Negativo: 'Negativo', Casos: 'Casos especiais' };
    if (resIns) FAIXAS_DA_TELA.INS.forEach(function (f) {
      (resIns.faixas[f] || []).forEach(function (p) { linhas.push(['Instrutores', nome[f], p.nick, p.total, p.extras || 0, p.cfsd, p.cfc1, p.cfc2, '', '', p.motivo || '']); });
    });
    if (resAv) FAIXAS_DA_TELA.AV.forEach(function (f) {
      (resAv.faixas[f] || []).forEach(function (p) { linhas.push(['Avaliadores', nome[f], p.nick, p.total, '', p.CFSd, p.CFC1, p.CFC2, p.CDI, p.CFSdAplicado, p.motivo || '']); });
    });
  } else if (ministerioId === 'rh') {
    cab = ['Nick', 'Categoria', 'Modalidade'];
    rankingDaSemana(resIns, resAv).forEach(function (l) { linhas.push([l.nick, l.categoria, l.modalidade]); });
  } else if (ministerioId === 'financas') {
    cab = ['Nick', 'Cargo', 'Faixa', 'Pontos', 'Medalhas'];
    medalhasDaSemana(resIns, resAv).forEach(function (m) { linhas.push([m.nick, m.cargo, m.faixa, m.total, m.medalhas]); });
  } else return null;
  var texto = [cab].concat(linhas).map(function (l) { return l.map(celulaCsv_).join(','); }).join('\r\n') + '\r\n';
  return { arquivo: ['central', ministerioId, base.inicio, 'a', base.fim].join('_') + '.csv', csv: texto, linhas: linhas.length };
}

// ---------- Finanças e RH: o que sai da mesma consulta (spec funcoes-dos-ministerios) ----------
// Regras dos manuais t38429 (Finanças) e t36792 (RH) e das legendas dos posts t37489 e t37491, conferidas em 07/12/2026.

var MEDALHAS_INS = { Excelente: 15, Bom: 10, Positivo: 5, Negativo: -10 };
var MEDALHAS_AV = { Positivo: 15, Negativo: -15 };
var MEDALHAS_LIDERANCA = 65;
var DIAS_REINCIDENCIA = 28; /* "últimos 30 dias": as quatro semanas antes da conferida */

/* Faixa pela pontuação, para os Destaques (que recebem pela pontuação, como os outros). */
function faixaPelaPontuacao_(total) {
  for (var k = 0; k < FAIXAS_INS.length; k++) if (total >= FAIXAS_INS[k].min) return FAIXAS_INS[k].nome;
  return 'Negativo';
}

/**
 * Medalhas efetivas da semana para o Cofre: [{ nick, cargo, faixa, medalhas }]. Casos especiais não recebem nada.
 * resIns e resAv vêm de calculaIns e calculaAv (ou do `resultado` de consultaComDecisoes).
 */
function medalhasDaSemana(resIns, resAv) {
  var lista = [];
  if (resIns) ['Destaques', 'Excelente', 'Bom', 'Positivo', 'Negativo'].forEach(function (f) {
    (resIns.faixas[f] || []).forEach(function (p) {
      var faixa = f === 'Destaques' ? faixaPelaPontuacao_(p.total) : f;
      lista.push({ nick: p.nick, cargo: 'Instrutor', faixa: f === 'Destaques' ? 'Destaque' : f, total: p.total, medalhas: MEDALHAS_INS[faixa] });
    });
  });
  if (resAv) ['Positivo', 'Negativo'].forEach(function (f) {
    (resAv.faixas[f] || []).forEach(function (p) { lista.push({ nick: p.nick, cargo: 'Avaliador', faixa: f, total: p.total, medalhas: MEDALHAS_AV[f] }); });
  });
  return lista;
}

/**
 * Pontos do Ranking dos Instrutores (RH): uma linha por nick e categoria do formulário, na ordem em que se envia.
 * Instrutor destaque: os Destaques da consulta. Avaliador destaque: o positivo de maior pontuação (empatados, todos).
 */
function rankingDaSemana(resIns, resAv) {
  var linhas = [];
  function poe(nick, categoria, negativa) { linhas.push({ nick: nick, categoria: categoria, modalidade: negativa ? 'Pontuações negativas' : 'Pontuações por mérito' }); }
  if (resIns) {
    ['Destaques', 'Excelente', 'Bom', 'Positivo'].forEach(function (f) { (resIns.faixas[f] || []).forEach(function (p) { poe(p.nick, 'Meta de Instrutor'); }); });
    (resIns.faixas.Destaques || []).forEach(function (p) { poe(p.nick, 'Instrutor destaque'); });
    (resIns.faixas.Negativo || []).forEach(function (p) { poe(p.nick, 'Meta negativa de Instrutor', true); });
  }
  if (resAv) {
    var pos = resAv.faixas.Positivo || [], topo = pos.length ? Math.max.apply(null, pos.map(function (p) { return p.total; })) : null;
    pos.forEach(function (p) { poe(p.nick, 'Meta de Avaliador'); });
    pos.filter(function (p) { return p.total === topo; }).forEach(function (p) { poe(p.nick, 'Avaliador destaque'); });
    (resAv.faixas.Negativo || []).forEach(function (p) { poe(p.nick, 'Meta negativa de Avaliador', true); });
  }
  return linhas;
}

/** Liderança: 65 medalhas por mês; com licença, regra de 3 pelos dias ativos. O manual não diz o arredondamento. */
function medalhasLideranca(diasLicenca, diasDoMes) {
  var mes = Math.max(1, Math.floor(Number(diasDoMes) || 30)), lic = Math.min(mes, Math.max(0, Math.floor(Number(diasLicenca) || 0)));
  var ativos = mes - lic, exato = MEDALHAS_LIDERANCA * ativos / mes;
  return { ativos: ativos, diasDoMes: mes, exato: Math.round(exato * 100) / 100, medalhas: Math.round(exato) };
}

/** Medalhas efetivas do Ministério na semana (Regimento, cap. IV, art. 3º, IV e V: +15; art. 2º, §2º: o descumprimento
    vale o mesmo valor, negativo). `naoCumpriram`: nicks que o ministro marcou. Devolve [{ nick, cargo, medalhas }]. */
function medalhasMinisterio(equipe, naoCumpriram) {
  var fora = {};
  (naoCumpriram || []).forEach(function (n) { fora[String(n).trim().toLowerCase()] = true; });
  return (equipe || []).map(function (p) {
    return { nick: p.nick, cargo: p.cargo, medalhas: fora[String(p.nick).trim().toLowerCase()] ? -15 : 15 };
  });
}

var MESES_PT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** "29 novembro 2026", "23 Jun 2024" ou "29/11/2026" para AAAA-MM-DD; '' se não entender. */
function dataDoPost_(texto) {
  var t = String(texto || ''), m = t.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  m = t.match(/(\d{1,2})\s+(?:de\s+)?([A-Za-zçÇ]{3,})\.?\s+(?:de\s+)?(\d{4})/);
  if (!m) return '';
  var mes = MESES_PT.indexOf(m[2].substring(0, 3).toLowerCase());
  return mes < 0 ? '' : m[3] + '-' + ('0' + (mes + 1)).slice(-2) + '-' + ('0' + m[1]).slice(-2);
}

/**
 * Lê o texto de um post de desempenho (t37489 ou t37491) e devolve { inicio, negativos: [nicks] }, ou null se não
 * for um post de desempenho. Os negativos são as linhas "• nick - N pontos" entre "NEGATIVOS" e os casos especiais.
 */
function negativosDoPost(texto) {
  var t = String(texto || ''), p = t.search(/per[ií]odo de/i);
  if (p < 0) return null;
  var inicio = dataDoPost_(t.substring(p, p + 60));
  if (!inicio) return null;
  var a = t.search(/NEGATIVOS/);
  if (a < 0) return { inicio: inicio, negativos: [] };
  var resto = t.substring(a + 9), fim = resto.search(/CASOS ESPECIAIS|Total de|Legenda/);
  var trecho = fim < 0 ? resto : resto.substring(0, fim), nicks = [], re = /•\s*(.+?)\s+-\s+\d+\s+pontos?/g, m;
  while ((m = re.exec(trecho))) nicks.push(textoLimpo_(m[1]));
  return { inicio: inicio, negativos: nicks };
}

/** Vários posts (o texto de uma página do tópico) para [{ inicio, negativos }], um por semana, sem repetir. */
function postsDeDesempenho(texto) {
  var vistos = {}, lista = [];
  String(texto || '').split(/DESEMPENHO SEMANAL/i).forEach(function (pedaco) {
    var r = negativosDoPost(pedaco);
    if (r && !vistos[r.inicio]) { vistos[r.inicio] = true; lista.push(r); }
  });
  return lista;
}

var ACAO_NEGATIVO = {
  primeira: 'MP de meta negativa e advertência interna por Abandono de Dever/Negligência',
  Instrutor: 'Expulsão por Inadimplência: Requerimentos, Registro de Saídas e Expulsões e 100 medalhas efetivas negativas',
  Avaliador: 'Rebaixamento por Abandono de Dever/Negligência'
};

/**
 * Fiscalização dos negativos (RH): os negativos da semana conferida e, para cada um, as semanas das quatro anteriores
 * em que também ficou negativo, lidas nos posts. postsIns e postsAv: [{ inicio, negativos }] (postsDeDesempenho).
 * Devolve { pessoas: [{ nick, cargo, total, antes: [inicios], reincidente, acao }], semanas, faltam: { INS, AV } }:
 * `faltam` são as semanas anteriores que não apareceram nos posts lidos (aí a reincidência pode estar escondida).
 */
function fiscalizacaoNegativos(resIns, resAv, postsIns, postsAv) {
  var base = (resIns || resAv).inicio, semanas = [];
  for (var i = 1; i * 7 <= DIAS_REINCIDENCIA; i++) {
    var d = new Date(base + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() - 7 * i);
    semanas.push(d.toISOString().substring(0, 10));
  }
  function faltam(posts) { var tem = (posts || []).map(function (p) { return p.inicio; }); return semanas.filter(function (s) { return tem.indexOf(s) < 0; }); }
  function antes(nick, posts) {
    var alvo = nick.toLowerCase();
    return (posts || []).filter(function (p) { return semanas.indexOf(p.inicio) >= 0 && p.negativos.some(function (n) { return n.toLowerCase() === alvo; }); })
      .map(function (p) { return p.inicio; }).sort();
  }
  var pessoas = [];
  [[resIns, 'Instrutor', postsIns], [resAv, 'Avaliador', postsAv]].forEach(function (x) {
    if (!x[0]) return;
    (x[0].faixas.Negativo || []).forEach(function (p) {
      var a = antes(p.nick, x[2]);
      pessoas.push({ nick: p.nick, cargo: x[1], total: p.total, antes: a, reincidente: a.length > 0, acao: a.length ? ACAO_NEGATIVO[x[1]] : ACAO_NEGATIVO.primeira });
    });
  });
  pessoas.sort(function (a, b) { return (b.reincidente ? 1 : 0) - (a.reincidente ? 1 : 0); });
  return { pessoas: pessoas, semanas: semanas, faltam: { INS: faltam(postsIns), AV: faltam(postsAv) } };
}

// ---------- Capacitadores: consulta quinzenal (spec 2026-12-13-consulta-capacitadores) ----------
// Regras do Regimento (cap. IV, art. 2º, III e §5º; cap. VI, art. 1º, II e IV) e da aba `Regras` da planilha dos
// Capacitadores. Meta, mínimo para o CFSd contar e medalhas chegam em `regras`: nenhum número fixo aqui.

/** 'básica', 'avançada' ou '' (a intermediária não existe mais: fica fora da conta). */
function semAcento_(texto) { return String(texto || '').toLowerCase().replace(/[áàâã]/g, 'a').replace(/[éê]/g, 'e').replace(/í/g, 'i').replace(/[óôõ]/g, 'o').replace(/ú/g, 'u').replace(/ç/g, 'c'); }

function tipoCapacitacao_(texto) {
  var t = String(texto || '').toLowerCase().replace(/[áàâã]/g, 'a').replace(/ç/g, 'c');
  if (t.indexOf('basica') >= 0) return 'básica';
  if (t.indexOf('avancada') >= 0) return 'avançada';
  return '';
}

/** AAAA-MM-DD mais n dias. */
function maisDias_(iso, n) {
  var d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().substring(0, 10);
}

/** Aprovados de uma sessão sem o próprio Capacitador: { unidades, proprio, nomes }. */
function aprovadosDaSessao_(aprovados, nick) {
  var nomes = String(aprovados == null ? '' : aprovados).split('/').map(textoLimpo_).filter(function (p) { return p !== ''; });
  var alvo = String(nick).toLowerCase(), proprio = false;
  var outros = nomes.filter(function (p) { if (p.toLowerCase() === alvo) { proprio = true; return false; } return true; });
  return { unidades: outros.length, proprio: proprio, nomes: nomes.length };
}

/**
 * Consulta quinzenal dos Capacitadores.
 * entrada: {
 *   inicio, fim,                       quinzena (AAAA-MM-DD; dias 01 a 15 ou 16 ao fim do mês)
 *   regras: { meta, cfsdMinimo, medalhas },  da aba `Regras`
 *   registros: [{ data, nick, aprovados, capacitacao }],  aba `Dados` (aprovados separados por "/")
 *   aulas: [{ data, nick, aula }],     aba `Dados` do Relatório de Aulas (só o CFSd conta, 1 por aula)
 *   membros: [{ nick, situacao: 'ativo' | 'saiu', capacitadorDesde, licenca: { inicio, fim }, promocao: { data, cargo } }],
 *   prejudicados: [nicks],             marcados pelo ministro na tela
 *   quinzenas: [{ inicio, fim, nick, meta }]  aba `Quinzenas`, para a reincidência ('Não cumprida' conta como falha)
 * }
 * Devolve { tipo: 'CAP', inicio, fim, regras, faixas: { Positivo, Negativo, Casos }, totais, sobras, atencao,
 *   ajustes, semDono, foraDoTipo, ignorados }.
 */
var DIAS_REINCIDENCIA_CAP = 45;
function calculaCap(entrada) {
  var rg = entrada.regras || {}, meta = Number(rg.meta), minimo = Number(rg.cfsdMinimo) || 0;
  var membros = entrada.membros || [], nomes = membros.map(function (m) { return m.nick; });
  var dia7 = maisDias_(entrada.inicio, 6), dia8 = maisDias_(entrada.inicio, 7);
  var prej = (entrada.prejudicados || []).map(function (n) { return String(n).toLowerCase(); });
  var por = {}, fimDe = {};
  membros.forEach(function (m) {
    por[m.nick] = { nick: m.nick, capacitacoes: 0, cfsdAulas: 0, cfsd: 0, pontos: 0, total: 0 };
    // Promovido a outro cargo na quinzena: a meta de Capacitador fecha na véspera do post (cap. VI, art. 1º, §2º).
    var p = m.promocao;
    fimDe[m.nick] = p && p.data && p.data > entrada.inicio && p.data <= entrada.fim ? maisDias_(p.data, -1) : entrada.fim;
  });
  var ajustes = [], semDono = [], foraDoTipo = [], atencao = [], sobras = [], ignorados = 0, totalDados = 0, totalBruto = 0;

  (entrada.registros || []).forEach(function (r) {
    if (!dentro_(r.data, entrada.inicio, entrada.fim)) { ignorados++; return; }
    totalBruto += aprovadosDaSessao_(r.aprovados, '').nomes; // a coluna inteira, para mostrar ao lado do que conta
    var tipo = tipoCapacitacao_(r.capacitacao);
    if (!tipo) { foraDoTipo.push({ escrito: textoLimpo_(r.nick), data: r.data, capacitacao: textoLimpo_(r.capacitacao) }); return; }
    var dono = normalizaNick(r.nick, nomes);
    var semNome = dono.como === 'sem dono' || dono.como === 'ambiguo';
    var s = aprovadosDaSessao_(r.aprovados, semNome ? r.nick : dono.nick);
    totalDados += s.unidades;
    if (s.proprio || s.unidades === 0) {
      atencao.push({ nick: semNome ? textoLimpo_(r.nick) : dono.nick, data: r.data, nomes: s.nomes, unidades: s.unidades,
        motivo: s.proprio ? 'O próprio Capacitador está entre os aprovados: o nome dele não conta.' : 'Sessão sem aprovado: vale 0.' });
    }
    if (semNome) {
      var linha = { escrito: textoLimpo_(r.nick), data: r.data, unidades: s.unidades, como: dono.como, candidatos: dono.candidatos || [] };
      semDono.push(linha);
      if (s.unidades) sobras.push({ nick: linha.escrito, data: r.data, unidades: s.unidades, motivo: 'Nick sem dono entre os Capacitadores.' });
      return;
    }
    if (dono.como !== 'igual') ajustes.push({ escrito: textoLimpo_(r.nick), nick: dono.nick, como: dono.como, unidades: s.unidades });
    if (r.data > fimDe[dono.nick]) {
      if (s.unidades) sobras.push({ nick: dono.nick, data: r.data, unidades: s.unidades, motivo: 'Depois da promoção: a meta de Capacitador fechou na véspera.' });
      return;
    }
    por[dono.nick].capacitacoes += s.unidades;
  });

  // CFSd: no Relatório de Aulas a maioria das linhas é de Instrutor. Só nick igual (ou com outra maiúscula) conta,
  // para não dar a aula de um Instrutor a um Capacitador de nick parecido.
  (entrada.aulas || []).forEach(function (a) {
    if (tipoAula_(a.aula) !== 'CFSd' || !dentro_(a.data, entrada.inicio, entrada.fim)) return;
    var dono = normalizaNick(a.nick, nomes);
    if ((dono.como === 'igual' || dono.como === 'maiuscula') && a.data <= fimDe[dono.nick]) por[dono.nick].cfsdAulas++;
  });

  var faixas = { Positivo: [], Negativo: [], Casos: [] };
  membros.forEach(function (m, ordem) {
    var p = por[m.nick];
    p.ordem = ordem;
    p.cfsd = p.capacitacoes >= minimo ? p.cfsdAulas : 0;
    p.pontos = p.total = p.capacitacoes + p.cfsd;
    var lic = m.licenca && m.licenca.inicio && m.licenca.inicio <= entrada.fim && (!m.licenca.fim || m.licenca.fim >= entrada.inicio) ? m.licenca : null;
    if (lic) p.licenca = { inicio: lic.inicio, fim: lic.fim || '', isenta: lic.inicio <= dia8 };
    if (fimDe[m.nick] !== entrada.fim) p.promocao = { data: m.promocao.data, cargo: m.promocao.cargo || '', contaAte: fimDe[m.nick] };
    if (m.situacao === 'saiu') {
      if (!p.capacitacoes && !p.cfsdAulas) return; // quem saiu só entra se aplicou na quinzena
      p.motivo = 'Saiu';
    } else if (p.licenca && p.licenca.isenta) p.motivo = 'Em licença';
    else if (m.capacitadorDesde && m.capacitadorDesde > dia7 && m.capacitadorDesde <= entrada.fim) p.motivo = 'Promovido a Capacitador em ' + dataBr_(m.capacitadorDesde).substring(0, 5);
    else if (prej.indexOf(m.nick.toLowerCase()) >= 0) p.motivo = 'Prejudicado na meta';
    if (p.capacitacoes >= meta) { delete p.motivo; faixas.Positivo.push(p); }
    else if (p.motivo) faixas.Casos.push(p);
    else faixas.Negativo.push(p);
    if (p.promocao && p.capacitacoes < meta) {
      p.aviso = 'Promovido a ' + (p.promocao.cargo || 'outro cargo') + ' em ' + dataBr_(p.promocao.data).substring(0, 5) +
        ': ficou abaixo da meta, e o §2º do art. 1º (cap. VI) cancela a promoção. A Central só avisa; leve à liderança.';
    }
  });
  // Reincidência (cap. IV, art. 2º, §5º): o Negativo desta quinzena com outra "Não cumprida" terminada nos 45 dias antes
  // do fim desta leva o aviso. Licença, isenção e "Saiu" têm outro texto na aba Quinzenas e não contam como falha.
  var desde45 = maisDias_(entrada.fim, -DIAS_REINCIDENCIA_CAP);
  faixas.Negativo.forEach(function (p) {
    var antes = (entrada.quinzenas || []).filter(function (q) {
      return textoLimpo_(q.nick).toLowerCase() === p.nick.toLowerCase() && semAcento_(textoLimpo_(q.meta)) === 'nao cumprida' && q.fim >= desde45 && q.fim < entrada.inicio;
    }).map(function (q) { return { inicio: q.inicio, fim: q.fim }; });
    if (antes.length) p.reincidencia = { antes: antes, aviso: '2ª falha em 45 dias: também não cumpriu a meta de ' + antes.map(function (q) { return dataBr_(q.inicio).substring(0, 5) + ' a ' + dataBr_(q.fim).substring(0, 5); }).join(' e de ') + '. O §5º do art. 2º (cap. IV) pede rebaixamento interno. A Central só avisa; leve à liderança.' };
  });
  function ordemCap(l) { return l.sort(function (a, b) { return b.pontos - a.pontos || b.capacitacoes - a.capacitacoes || a.ordem - b.ordem; }); }
  ['Positivo', 'Negativo', 'Casos'].forEach(function (k) { ordemCap(faixas[k]); });

  var listados = 0, cfsd = 0;
  faixas.Positivo.concat(faixas.Negativo, faixas.Casos).forEach(function (p) { listados += p.capacitacoes; cfsd += p.cfsd; });
  return {
    tipo: 'CAP', inicio: entrada.inicio, fim: entrada.fim,
    regras: { meta: meta, cfsdMinimo: minimo, medalhas: Number(rg.medalhas) || 0 },
    faixas: faixas,
    totais: { capacitacoes: totalDados, bruto: totalBruto, listados: listados, diferenca: totalDados - listados, cfsd: cfsd },
    sobras: sobras, atencao: atencao, ajustes: ajustes, semDono: semDono, foraDoTipo: foraDoTipo, ignorados: ignorados
  };
}

// ---------- BBCode dos Capacitadores: o mesmo molde dos posts do t37492 ----------

var MESES_FORUM = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
var CAP_FAIXA = '[left][table bgcolor="00529e" style="border-radius: 14px 14px 0px 0px; overflow: hidden; width: 28%; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);"][tr][td style="padding: 7px;"][color=#f8f8ff][size=14][b]{t}[/b][/size][/color][/td][/tr][/table][/left]';
var CAP_CAIXA = '[table bgcolor="#edf5fc" style="border-radius: 0px 16px 16px 16px; overflow: hidden; width: 100%; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);"][tr][td][left]';

/** "16 Nov 2026": o mês abreviado em inglês, como o fórum escreve. */
function dataForum_(iso) { return iso.substring(8, 10) + ' ' + MESES_FORUM[Number(iso.substring(5, 7)) - 1] + ' ' + iso.substring(0, 4); }
function doisDigitos_(n) { return n < 10 && n >= 0 ? '0' + n : String(n); }

function linhaCap_(p, cor) {
  var c = p.capacitacoes;
  return '[color=' + cor + '][b]• [/b][/color]' + p.nick + ' - ' + doisDigitos_(p.pontos) + ' Pontos - [b]' + doisDigitos_(c) + ' ' +
    (c === 1 ? 'capacitação' : 'capacitações') + ' - ' + doisDigitos_(p.cfsd) + ' CFSd[/b]' + (p.motivo ? ' - ' + p.motivo : '');
}

function blocoCap_(titulo, linhas) {
  return CAP_FAIXA.replace('{t}', titulo) + '\n' + CAP_CAIXA + '\n' + (linhas.length ? linhas.join('\n') : 'Não houveram') + '[/left][/td][/tr][/table]\n';
}

/** Post do desempenho quinzenal dos Capacitadores. res vem de calculaCap. */
function montaBbcodeCap(res) {
  var f = res.faixas, corpo = [
    blocoCap_('CAPACITADORES POSITIVOS:', f.Positivo.map(function (p) { return linhaCap_(p, '#0000ff'); })),
    blocoCap_('CAPACITADORES NEGATIVOS:', f.Negativo.map(function (p) { return linhaCap_(p, '#ff0000'); }))
  ];
  if (f.Casos.length) corpo.push(blocoCap_('CAPACITADORES EM CASOS ESPECIAIS:', f.Casos.map(function (p) { return linhaCap_(p, '#808080'); })));
  return '[table bgcolor="00529e" style="border-radius: 23px; overflow: hidden; width: 100%; box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);"][tr][td][img]https://2img.net/i.imgur.com/n3Y0d1g.gif[/img]\n' +
    '[center][table bgcolor="#f8f8ff" style="border-radius: 16px; overflow: hidden; width: 100%; box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);"][tr][td][font=Poppins]' +
    '[center][table bgcolor="00529e" style="border-radius: 14px 5px; overflow: hidden; width: 100%; box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);"][tr][td][color=#f8f8ff][size=18][b]DESEMPENHO QUINZENAL - CAPACITADORES[/b][/size][/color][/td][/tr][/table][/center]\n' +
    '[center]Este é o balanço quinzenal dos [color=#0000ff][b]Capacitadores[/b][/color] no período [b]' + dataForum_(res.inicio) + ' à ' + dataForum_(res.fim) + '[/b][/center]\n\n' +
    corpo.join('\n') +
    '\n[table bgcolor="9fc6ea" style="border-radius: 14px; overflow: hidden; width: 100%; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);"][tr][td style="padding: 7px;"][size=13][b][color=#00529e]➥[/color][/b] ' +
    '[b]Total de Capacitações aplicadas durante a quinzena:[/b] [' + res.totais.capacitacoes + '][/size][/td][/tr][/table][/font][/td][/tr][/table][/center]\n\n' +
    '[size=12][color=#f8f8ff][b][img(10px,10px)]https://2img.net/i.imgur.com/GoqL8ud.png[/img] Reservam-se os direitos à Companhia dos Instrutores[/b][/color][/size][/td][/tr][/table]';
}

/** Última quinzena fechada antes de `hoje`: dia 16 em diante, a de 01 a 15; antes, a de 16 ao fim do mês passado. */
function quinzenaFechada(hoje) {
  var a = Number(hoje.substring(0, 4)), m = Number(hoje.substring(5, 7)), dia = Number(hoje.substring(8, 10));
  var mes = function (ano, mm) { return ano + '-' + ('0' + mm).slice(-2); };
  if (dia >= 16) return { inicio: mes(a, m) + '-01', fim: mes(a, m) + '-15' };
  var pa = m === 1 ? a - 1 : a, pm = m === 1 ? 12 : m - 1;
  return { inicio: mes(pa, pm) + '-16', fim: maisDias_(mes(a, m) + '-01', -1) };
}

/**
 * Capacitadores da quinzena pela listagem dos INS: quem está no grupo `capacitadores`, mais quem aplicou e saiu do
 * grupo. Quem foi para os Estagiários com promoção dentro da quinzena leva `promocao` (cap. VI, art. 1º, §2º); quem
 * aplicou e não está em nenhum dos dois fica 'saiu'. Licença vem de `licenseSpoiler`, pelo nick sem "(Reserva)".
 * As datas da listagem são texto pt-BR ("05 JAN 2025"). Devolve [{ nick, situacao, capacitadorDesde, licenca, promocao }].
 */
function capacitadoresDaListagem(listagem, nicksQueAplicaram, inicio, fim) {
  // Nick vira chave de objeto: "constructor" não pode achar o que é do Object.
  function tem(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  // O Firebase devolve lista com buraco como objeto: aceita os dois.
  function lista_(l) { return Array.isArray(l) ? l : l && typeof l === 'object' ? Object.keys(l).map(function (k) { return l[k]; }) : []; }
  function membrosDe(g) { return lista_(listagem && listagem[g]).filter(function (m) { return m && m.name && !m.vacant; }); }
  function promocaoDe(m) { return dataDoPost_(m.dateEnd || m.date || ''); }
  var lic = {}, spoiler = (listagem && listagem.licenseSpoiler) || {};
  Object.keys(spoiler).forEach(function (cargo) {
    lista_(spoiler[cargo]).forEach(function (l) {
      if (!l) return;
      var nick = textoLimpo_(String(l.name || '').replace(/\(Reserva\)/i, '')).toLowerCase();
      var ini = dataDoPost_(l.startDate || l.range || '');
      if (nick && ini) lic[nick] = { inicio: ini, fim: dataDoPost_(l.returnDate || '') };
    });
  });
  var lista = [], vistos = {};
  function poe(m) { var k = m.nick.toLowerCase(); vistos[k] = true; if (tem(lic, k)) m.licenca = lic[k]; lista.push(m); }
  membrosDe('capacitadores').forEach(function (m) {
    var nick = textoLimpo_(m.name);
    if (!tem(vistos, nick.toLowerCase())) poe({ nick: nick, situacao: 'ativo', capacitadorDesde: promocaoDe(m) });
  });
  var estag = {};
  membrosDe('estagiarios').forEach(function (m) { estag[textoLimpo_(m.name).toLowerCase()] = promocaoDe(m); });
  var conhecidos = lista.map(function (m) { return m.nick; });
  (nicksQueAplicaram || []).forEach(function (escrito) {
    var t = textoLimpo_(escrito), d = normalizaNick(t, conhecidos);
    if (d.como !== 'sem dono' || !t || tem(vistos, t.toLowerCase())) return;
    var promo = tem(estag, t.toLowerCase()) ? estag[t.toLowerCase()] : '';
    if (!tem(estag, t.toLowerCase())) poe({ nick: t, situacao: 'saiu' });
    // Promovido depois do fim (a consulta sai dias depois): foi Capacitador a quinzena inteira.
    else if (promo && promo > fim) poe({ nick: t, situacao: 'ativo' });
    else if (promo && promo > inicio) poe({ nick: t, situacao: 'ativo', promocao: { data: promo, cargo: 'Estagiário' } });
  });
  return lista;
}

/**
 * Medalhas efetivas da quinzena dos Capacitadores para o Cofre (spec financas-saidas-e-medalhas, tarefa 3):
 * Positivo leva o valor da aba Regras, Negativo o mesmo valor negativo (decisão de 13/12, até o RH dizer outro),
 * Casos especiais não recebem. res vem de calculaCap (ou do `resultado` de consultaCapComDecisoes).
 * Devolve [{ nick, faixa, capacitacoes, pontos, medalhas }].
 */
function medalhasCap(res) {
  var valor = Number(res && res.regras && res.regras.medalhas), lista = [];
  if (!res || isNaN(valor)) return lista;
  [['Positivo', valor], ['Negativo', -valor]].forEach(function (f) {
    (res.faixas[f[0]] || []).forEach(function (p) { lista.push({ nick: p.nick, faixa: f[0], capacitacoes: p.capacitacoes, pontos: p.pontos, medalhas: f[1] }); });
  });
  return lista;
}

/**
 * Bot do corredor dos Capacitadores (spec, tarefa 8): só o 1º lugar entre os Positivos, por pontos e depois capacitações.
 * Empate no topo: a Central não escolhe, devolve os empatados para o ministro marcar. Se o 1º for o mesmo da quinzena
 * anterior (maior Total da aba Quinzenas na quinzena que fechou na véspera), o bot fica como está.
 * Devolve { nick, empatados, anterior, mesmo }; nick '' quando ninguém cumpriu a meta ou há empate.
 */
function botCapacitador(res, quinzenas) {
  var pos = (res && res.faixas && res.faixas.Positivo) || [], topo = pos[0];
  var empatados = topo ? pos.filter(function (p) { return p.pontos === topo.pontos && p.capacitacoes === topo.capacitacoes; }).map(function (p) { return p.nick; }) : [];
  var vespera = res && res.inicio ? maisDias_(res.inicio, -1) : '', maior = -1, anterior = [];
  (quinzenas || []).forEach(function (q) {
    var t = Number(q.total);
    if (q.fim !== vespera || isNaN(t) || q.total === '' || q.total == null) return;
    if (t > maior) { maior = t; anterior = [q.nick]; } else if (t === maior) anterior.push(q.nick);
  });
  var nick = empatados.length === 1 ? empatados[0] : '';
  return { nick: nick, empatados: empatados.length > 1 ? empatados : [], anterior: anterior,
    mesmo: !!nick && anterior.length === 1 && anterior[0].toLowerCase() === nick.toLowerCase() };
}

/**
 * Estagiários promovidos dentro da quinzena que não estão entre os Capacitadores lidos (não aplicaram nada).
 * A listagem não diz o cargo anterior, então a Central não os põe no post: vira aviso para o ministro conferir.
 * Devolve [{ nick, data }].
 */
function promovidosSemRegistro(listagem, membros, inicio, fim) {
  var l = listagem && listagem.estagiarios, conhecidos = {};
  (membros || []).forEach(function (m) { conhecidos['n:' + m.nick.toLowerCase()] = true; });
  return (Array.isArray(l) ? l : l && typeof l === 'object' ? Object.keys(l).map(function (k) { return l[k]; }) : [])
    .filter(function (m) { return m && m.name && !m.vacant; })
    .map(function (m) { return { nick: textoLimpo_(m.name), data: dataDoPost_(m.dateEnd || m.date || '') }; })
    .filter(function (p) { return p.data > inicio && p.data <= fim && !conhecidos['n:' + p.nick.toLowerCase()]; });
}

/** Aba `Regras` ([{ Parâmetro, Valor }]) para { meta, cfsdMinimo, medalhas }. Regra que falta vira erro: nada de número fixo. */
var REGRAS_CAP = { meta: 'Meta quinzenal (instrutores aprovados)', cfsdMinimo: 'CFSd conta a partir de (aprovados)', medalhas: 'Medalhas por meta cumprida' };
function regrasCap(linhas) {
  var achou = {};
  (linhas || []).forEach(function (l) { achou[textoLimpo_(l['Parâmetro'])] = l['Valor']; });
  var r = {};
  Object.keys(REGRAS_CAP).forEach(function (k) {
    var v = Number(String(achou[REGRAS_CAP[k]] === undefined ? '' : achou[REGRAS_CAP[k]]).replace(',', '.'));
    if (achou[REGRAS_CAP[k]] === undefined || String(achou[REGRAS_CAP[k]]).trim() === '' || isNaN(v)) throw new Error('Falta a regra "' + REGRAS_CAP[k] + '" na aba Regras da planilha dos Capacitadores.');
    r[k] = v;
  });
  return r;
}

/**
 * Consulta dos Capacitadores com as decisões do ministro, para a tela (a conta é a de calculaCap).
 * decisoes: { itens: { chave: { acao: 'visto' | 'dele' | 'nao' } }, prejudicados: [nicks] }.
 * Cada coisa que a Central não decide sozinha vira item para conferir: o próprio nome entre os aprovados, a sessão
 * vazia, o nick corrigido ('dele' conta, 'nao' sai da conta), o registro sem dono, o tipo que não existe, a sobra no
 * total e o aviso do §2º. Item sem decisão trava o post, como na consulta dos INS.
 */
function consultaCapComDecisoes(entrada, decisoes) {
  var d = decisoes || {}, dec = d.itens || {};
  function decisao(chave, acoes) { var x = dec[chave]; return x && acoes.indexOf(x.acao) >= 0 ? { acao: x.acao } : null; }
  var base = calculaCap(entrada), itens = [];
  base.ajustes.forEach(function (a) {
    var chave = 'ajuste:' + a.escrito;
    if (!itens.some(function (i) { return i.chave === chave; })) itens.push({ chave: chave, tipo: 'ajuste', escrito: a.escrito, nick: a.nick, como: a.como, acoes: ['dele', 'nao'] });
  });
  var fora = {};
  itens.forEach(function (i) { if ((decisao(i.chave, i.acoes) || {}).acao === 'nao') fora[i.escrito] = true; });
  var efetiva = JSON.parse(JSON.stringify(entrada));
  efetiva.registros = (entrada.registros || []).filter(function (r) { return !fora[textoLimpo_(r.nick)]; });
  var nomes = (entrada.membros || []).map(function (m) { return m.nick.toLowerCase(); });
  efetiva.prejudicados = (d.prejudicados || []).filter(function (n) { return nomes.indexOf(String(n).toLowerCase()) >= 0; });
  var res = calculaCap(efetiva);
  res.atencao.forEach(function (a) { itens.push({ chave: 'atencao:' + a.nick + ':' + a.data, tipo: 'atencao', nick: a.nick, data: a.data, unidades: a.unidades, texto: a.motivo, acoes: ['visto'] }); });
  res.semDono.forEach(function (s) { itens.push({ chave: 'semdono:' + s.escrito + ':' + s.data, tipo: 'semdono', escrito: s.escrito, data: s.data, unidades: s.unidades, candidatos: s.candidatos, acoes: ['visto'] }); });
  res.foraDoTipo.forEach(function (f) { itens.push({ chave: 'tipo:' + f.escrito + ':' + f.data, tipo: 'tipo', escrito: f.escrito, data: f.data, capacitacao: f.capacitacao, acoes: ['visto'] }); });
  res.sobras.filter(function (s) { return s.motivo.indexOf('promoção') >= 0; }).forEach(function (s) {
    itens.push({ chave: 'sobra:' + s.nick + ':' + s.data, tipo: 'sobra', nick: s.nick, data: s.data, unidades: s.unidades, texto: s.motivo, acoes: ['visto'] });
  });
  res.faixas.Negativo.filter(function (p) { return p.reincidencia; }).forEach(function (p) {
    itens.push({ chave: 'reincidencia:' + p.nick, tipo: 'reincidencia', nick: p.nick, texto: p.reincidencia.aviso, acoes: ['visto'] });
  });
  (entrada.semRegistro || []).forEach(function (p) {
    itens.push({ chave: 'semregistro:' + p.nick, tipo: 'semregistro', nick: p.nick, data: p.data, acoes: ['visto'],
      texto: 'Promovido a Estagiário em ' + dataBr_(p.data).substring(0, 5) + ' e sem capacitação na quinzena. Se era Capacitador, fica abaixo da meta e o §2º do art. 1º (cap. VI) cancela a promoção. A listagem não diz o cargo anterior: confira e leve à liderança.' });
  });
  res.faixas.Negativo.concat(res.faixas.Casos).filter(function (p) { return p.aviso; }).forEach(function (p) {
    itens.push({ chave: 'promocao:' + p.nick, tipo: 'promocao', nick: p.nick, texto: p.aviso, acoes: ['visto'] });
  });
  itens.forEach(function (i) { i.decisao = decisao(i.chave, i.acoes); });
  var pendentes = itens.filter(function (i) { return !i.decisao; }).length;
  var sobras = 0;
  res.sobras.forEach(function (s) { sobras += s.unidades; });
  var contas = [{ rotulo: 'Capacitações: total da quinzena e listados mais o que sobrou', a: res.totais.capacitacoes, b: res.totais.listados + sobras }];
  contas.forEach(function (c) { c.ok = c.a === c.b; });
  var conferencia = { ok: contas.every(function (c) { return c.ok; }), contas: contas };
  var bbcode = montaBbcodeCap(res), aninhamento = confereBbcode(bbcode), bloqueios = [];
  if (pendentes) bloqueios.push('Falta conferir ' + pendentes + (pendentes === 1 ? ' caso.' : ' casos.'));
  if (!conferencia.ok) bloqueios.push('As contas não batem. Não poste antes de achar a diferença.');
  if (!aninhamento.ok) bloqueios.push('O texto tem tag com problema.');
  return { tipo: 'CAP', entrada: efetiva, resultado: res, bbcode: bbcode, aninhamento: aninhamento, itens: itens, pendentes: pendentes,
    conferencia: conferencia, bloqueios: bloqueios, podePostar: bloqueios.length === 0 };
}

// ---------------------------------------------------------------------------------------------------------------------
// Documentação (spec documentacao-ouvidoria-e-projetos): Ouvidoria dos INS (t33708), vereditos e pontos dos projetos.
// Só lê texto que a página já tem (posts do fórum, o h380 colado). Nada aqui posta, carimba ou lança ponto.
// ---------------------------------------------------------------------------------------------------------------------

/** "Projeto", "Sugestão" ou "Alteração/Correção" para o texto livre do tipo (com ou sem HTML em volta); '' se não entender. */
function tipoDaProposta_(s) {
  var t = textoLimpo_(String(s == null ? '' : s).replace(/<[^>]*>/g, ' ')).toLowerCase();
  if (/^proj/.test(t)) return 'Projeto';
  if (/^sug/.test(t)) return 'Sugestão';
  if (/^alt|^corre/.test(t)) return 'Alteração/Correção';
  return '';
}

/** O tipo marcado no formulário, nos dois formatos que ele teve: "( X ) Projeto" ou "Projeto ( X )". '' se não há uma marca só. */
function tipoMarcado_(texto) {
  var cx = '\\(\\s*([Xx]?)\\s*\\)', es = '\\s*', rot = ['Projeto', 'Sugest[ãa]o', 'Altera[çc][ãa]o\\/Corre[çc][ãa]o'];
  var antes = new RegExp(cx + es + rot[0] + es + cx + es + rot[1] + es + cx + es + rot[2], 'i');
  var depois = new RegExp(rot[0] + es + cx + es + rot[1] + es + cx + es + rot[2] + es + cx, 'i');
  var m = antes.exec(texto) || depois.exec(texto);
  if (!m) return '';
  var marcas = [m[1], m[2], m[3]].map(function (x) { return x !== ''; });
  if (marcas.filter(Boolean).length !== 1) return '';
  return ['Projeto', 'Sugestão', 'Alteração/Correção'][marcas.indexOf(true)];
}

/** O último "Veredito:" do post como 'Aprovado', 'Aprovado com correção' ou 'Reprovado'; null se não há (ou é Pendente). */
function carimboDoPost_(texto) {
  var re = /Veredito:\s*(?:\[color=[^\]]*\]\s*)?(Aprovado\s+com\s+corre[çc][ãa]o|Aprovado|Reprovado|Pendente)/gi, m, ultimo = null;
  while ((m = re.exec(texto))) ultimo = m[1];
  if (!ultimo) return null;
  var u = ultimo.toLowerCase();
  return /^aprovado\s+com/.test(u) ? 'Aprovado com correção' : /^aprovado/.test(u) ? 'Aprovado' : /^reprovado/.test(u) ? 'Reprovado' : null;
}

/**
 * Lê os posts de uma página do tópico da Ouvidoria dos INS (t33708). `posts`: lista com o texto de cada post, ou o texto
 * corrido da página (aí cada "Nick:" abre um post). Devolve, na ordem, itens com `tipoDoPost`:
 *  - 'proposta': { ordem, nick, tipo, carimbo, temFormulario: true } (o número vem de "Número de ordem" ou "Número deOrdem",
 *    que o formulário escreveu das duas formas; um parser só da primeira perde as ordens de 96 em diante sem avisar);
 *  - 'aviso': { proximo } (o post do fiscal com "Próximo número de ordem: N");
 *  - 'semFormulario': { trecho } (post com texto e sem o formulário).
 */
function propostasDoTopico(posts) {
  var lista = Array.isArray(posts) ? posts : String(posts == null ? '' : posts).split(/(?=Nick:)/);
  var saida = [];
  lista.forEach(function (bruto) {
    var texto = String(bruto == null ? '' : bruto);
    if (!textoLimpo_(texto)) return;
    var semAviso = texto.replace(/Pr[óo]ximo\s+n[úu]mero\s+de\s+ordem:\s*\d+/gi, ' '); // "Próximo número de ordem" não é o número da proposta
    var ordem = semAviso.match(/N[úu]mero\s+de\s*Ordem:\s*(\d+)/i);
    if (ordem) {
      var nick = texto.match(/Nick:\s*([\s\S]*?)\s*N[úu]mero\s+de\s*Ordem:/i);
      saida.push({ tipoDoPost: 'proposta', ordem: Number(ordem[1]), nick: nick ? textoLimpo_(nick[1]) : '', tipo: tipoMarcado_(texto), carimbo: carimboDoPost_(texto), temFormulario: true });
      return;
    }
    var aviso = texto.match(/Pr[óo]ximo\s+n[úu]mero\s+de\s+ordem:\s*(\d+)/i);
    if (aviso) { saida.push({ tipoDoPost: 'aviso', proximo: Number(aviso[1]) }); return; }
    saida.push({ tipoDoPost: 'semFormulario', temFormulario: false, trecho: textoLimpo_(texto).substring(0, 80) });
  });
  return saida;
}

var TEXTO_AVISO_OUVIDORIA = '[INS] Projetos Avaliados! ✓Confira o veredito e comentários acerca de sua proposta clicando aqui ' +
  '(https://www.policiarcc.com/h380-ins-ouvidoria#projetos). Próximo número de ordem: {N} ' +
  'Agradecemos o seu empenho em colaborar com a companhia. Continue sempre enviando suas contribuições aqui!';

/**
 * Fiscalização da Ouvidoria (quinta): confere a numeração das propostas lidas (propostasDoTopico).
 * Devolve { primeira, ultima, faltando: [ordens], repetidas: [{ ordem, nicks }], semFormulario: [{ trecho }], semTipo: [ordens],
 * porTipo, proximo, avisoVisto, precisaAviso, aviso }. Só vale para o trecho lido: a ordem "faltando" está entre a menor e
 * a maior que apareceram, então uma página só não aponta falta antes dela. `aviso` é o texto visto nos posts do fiscal, com o
 * número certo; a formatação em BBCode do post não é conhecida e fica fora (spec, Dúvidas).
 */
function fiscalizaOuvidoria(itens) {
  var props = (itens || []).filter(function (x) { return x.tipoDoPost === 'proposta'; });
  var avisos = (itens || []).filter(function (x) { return x.tipoDoPost === 'aviso'; });
  var por = {}, porTipo = { 'Projeto': 0, 'Sugestão': 0, 'Alteração/Correção': 0 }, semTipo = [];
  props.forEach(function (p) {
    (por[p.ordem] = por[p.ordem] || []).push(p);
    if (p.tipo) porTipo[p.tipo]++; else if (semTipo.indexOf(p.ordem) < 0) semTipo.push(p.ordem);
  });
  var ordens = Object.keys(por).map(Number).sort(function (a, b) { return a - b; });
  var primeira = ordens.length ? ordens[0] : null, ultima = ordens.length ? ordens[ordens.length - 1] : null;
  var faltando = [], repetidas = [];
  for (var o = primeira; primeira != null && o <= ultima; o++) if (!por[o]) faltando.push(o);
  ordens.forEach(function (o) { if (por[o].length > 1) repetidas.push({ ordem: o, nicks: por[o].map(function (p) { return p.nick; }) }); });
  var proximo = ultima == null ? null : ultima + 1;
  var avisoVisto = avisos.length ? avisos[avisos.length - 1].proximo : null;
  return {
    primeira: primeira, ultima: ultima, faltando: faltando, repetidas: repetidas,
    semFormulario: (itens || []).filter(function (x) { return x.tipoDoPost === 'semFormulario'; }).map(function (x) { return { trecho: x.trecho }; }),
    semTipo: semTipo.sort(function (a, b) { return a - b; }), porTipo: porTipo, proximo: proximo, avisoVisto: avisoVisto,
    precisaAviso: proximo != null && avisoVisto !== proximo,
    aviso: proximo == null ? '' : TEXTO_AVISO_OUVIDORIA.replace('{N}', proximo)
  };
}

// Pontos do Ranking Interno (h385), categoria CONTRIBUIÇÃO, por tipo de proposta aprovada. Fonte: as listas de domingo de
// 16/11, 22/11 e 29/11/2026 (Projeto 15, Sugestão 08, Alteração/Correção 03). "Aprovado com correção" pontua como Aprovado.
var PONTOS_CONTRIBUICAO = { 'Projeto': 15, 'Sugestão': 8, 'Alteração/Correção': 3 };
var CARIMBOS_VEREDITO = {
  'Aprovado': '[b]Veredito: [color=#378233]Aprovado[/color][/b]',
  'Aprovado com correção': '[b]Veredito: [color=#378233]Aprovado com correção[/color][/b]',
  'Reprovado': '[b]Veredito: [color=red]Reprovado[/color][/b]'
};
var URL_RANKING_INTERNO = 'https://www.policiarcc.com/h385-';

function semHtml_(x) { return textoLimpo_(String(x == null ? '' : x).replace(/<[^>]*>/g, ' ')); }

/** "dd/mm/aaaa hh:mm" (ou o que o Date entender) como número para comparar; 0 se não entender. */
function dataHoraNum_(s) {
  var t = String(s || ''), m = t.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})[ ,]*(\d{1,2})?:?(\d{2})?/);
  if (m) return Date.UTC(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0));
  var d = Date.parse(t);
  return isNaN(d) ? 0 : d;
}

/**
 * Os registros do h380 que a pessoa colou: a lista, o objeto com "registros" ou o JSON em texto. Cada campo vem sem HTML.
 * Devolve [{ dataHora, ordem, nick, tipo, tema, veredito }] (ordem número, tipo normalizado). Lixo vira lista vazia.
 */
function registrosDoH380(entrada) {
  var d = entrada;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { return []; } }
  if (d && !Array.isArray(d) && Array.isArray(d.registros)) d = d.registros;
  if (!Array.isArray(d)) return [];
  var lista = [];
  d.forEach(function (r) {
    if (!r || typeof r !== 'object') return;
    var ordem = Number(semHtml_(r.ordem));
    if (!isFinite(ordem) || ordem <= 0) return;
    lista.push({ dataHora: semHtml_(r.dataHora), ordem: ordem, nick: semHtml_(r.nick), tipo: tipoDaProposta_(r.tipo), tema: semHtml_(r.tema), veredito: semHtml_(r.veredito) });
  });
  return lista;
}

/**
 * As linhas da aba Vereditos da planilha "[INS] Avaliação de Projetos" (matriz como o getValues devolve, cabeçalho na
 * primeira ou quarta linha) no mesmo formato do h380 colado. Acha cada coluna pelo nome do cabeçalho, sem olhar acento, caixa nem
 * espaço (ordem, nick, veredito; e dataHora, tipo, tema se houver). Falta coluna obrigatória: devolve `faltam` e nenhum
 * registro, em vez de adivinhar a posição. Só lê a matriz que recebe: nada aqui abre planilha.
 * Devolve { registros, faltam }, com `registros` como em registrosDoH380.
 */
function registrosDaPlanilhaAvaliacao(valores) {
  var chave = function (x) { return semAcento_(x).replace(/[^a-z0-9]/g, ''); };
  var obrigatorias = ['ordem', 'nick', 'veredito'];
  if (!Array.isArray(valores) || !valores.length || !Array.isArray(valores[0])) return { registros: [], faltam: obrigatorias.slice() };
  var posicao, inicio, faltam = obrigatorias.slice();
  [0, 3].some(function (indice) {
    if (!Array.isArray(valores[indice])) return false;
    var colunas = {};
    valores[indice].forEach(function (c, i) {
      var k = chave(c);
      if (k === 'vereditos') k = 'veredito';
      if (k === 'data' || k === 'datahora') k = 'dataHora';
      if (k && !Object.prototype.hasOwnProperty.call(colunas, k)) colunas[k] = i;
    });
    var ausentes = obrigatorias.filter(function (k) { return !Object.prototype.hasOwnProperty.call(colunas, k); });
    if (ausentes.length < faltam.length) {
      posicao = colunas;
      inicio = indice + 1;
      faltam = ausentes;
    }
    return !faltam.length;
  });
  if (faltam.length) return { registros: [], faltam: faltam };
  var campo = function (linha, k) {
    var v = Object.prototype.hasOwnProperty.call(posicao, k) ? linha[posicao[k]] : '';
    return v && typeof v.getTime === 'function' ? new Date(v.getTime()).toISOString() : v;
  };
  var objetos = valores.slice(inicio).filter(Array.isArray).map(function (l) {
    return { dataHora: campo(l, 'dataHora'), ordem: campo(l, 'ordem'), nick: campo(l, 'nick'), tipo: campo(l, 'tipo'), tema: campo(l, 'tema'), veredito: campo(l, 'veredito') };
  });
  return { registros: registrosDoH380(objetos), faltam: [] };
}

/** 'Aprovado', 'Aprovado com correção', 'Reprovado' ou 'Pendente' para o texto do veredito ("Reprovado pelo ministério"...). */
function vereditoDoH380_(s) {
  var t = String(s || '').toLowerCase();
  if (/^\s*aprovado.*corre[çc]/.test(t)) return 'Aprovado com correção';
  if (/^\s*aprovado/.test(t)) return 'Aprovado';
  if (/^\s*reprovado/.test(t)) return 'Reprovado';
  return 'Pendente';
}

/**
 * Vereditos e pontos da semana (domingo). Entrada: { registros (h380 colado), propostas (propostasDoTopico), deOrdem, ateOrdem }.
 * O lote vai de `deOrdem` (se vazia, a primeira ordem decidida cujo post ainda não tem carimbo) até `ateOrdem` (se vazia, a
 * última ordem lida na Ouvidoria: o h380 também guarda uma numeração antiga, mais alta). O tipo vale o do post.
 * Devolve { deOrdem, ateOrdem, precisaDeOrdem, motivo, linhas, pendentes, acimaDoTopico, semCarimbo, fechada, total, porAutor,
 * provaRegistro }. Cada linha: { ordem, nick, tipo, veredito, aprovado, pontos, carimbo, situacao, avisos }, situacao em
 * 'semCarimbo' | 'carimbado' | 'naoLida' (post fora das páginas lidas). Não carimba nem lança nada.
 */
function vereditosDaSemana(entrada) {
  var e = entrada || {}, props = (e.propostas || []).filter(function (x) { return x.tipoDoPost === 'proposta'; });
  var postsPor = {};
  props.forEach(function (p) { (postsPor[p.ordem] = postsPor[p.ordem] || []).push(p); });
  var lidas = Object.keys(postsPor).map(Number);
  var ate = Number(e.ateOrdem) || (lidas.length ? Math.max.apply(null, lidas) : 0);
  // Uma linha por ordem; se repetir no h380, a de data mais nova.
  var porOrdem = {}, repetidas = {};
  registrosDoH380(e.registros).forEach(function (r) {
    var antes = porOrdem[r.ordem];
    if (antes) repetidas[r.ordem] = true;
    if (!antes || dataHoraNum_(r.dataHora) >= dataHoraNum_(antes.dataHora)) porOrdem[r.ordem] = r;
  });
  function postDe(r) {
    var l = postsPor[r.ordem] || [];
    return l.filter(function (p) { return p.nick.toLowerCase() === r.nick.toLowerCase(); })[0] || l[0] || null;
  }
  var todas = Object.keys(porOrdem).map(function (k) { return porOrdem[k]; }).sort(function (a, b) { return a.ordem - b.ordem; });
  var acima = ate ? todas.filter(function (r) { return r.ordem > ate; }).map(function (r) { return r.ordem; }) : [];
  var noAlcance = ate ? todas.filter(function (r) { return r.ordem <= ate; }) : todas;
  var decididas = noAlcance.filter(function (r) { return vereditoDoH380_(r.veredito) !== 'Pendente'; });
  var de = Number(e.deOrdem) || 0, motivo = '';
  if (!de) {
    var semC = decididas.filter(function (r) { var p = postDe(r); return p && !p.carimbo; });
    if (semC.length) de = semC[0].ordem;
    else motivo = props.length ? 'tudo-carimbado' : 'sem-ouvidoria';
  }
  var saida = { deOrdem: de || null, ateOrdem: ate || null, precisaDeOrdem: !de, motivo: motivo, linhas: [], pendentes: [], acimaDoTopico: acima, semCarimbo: [], fechada: false, total: 0, porAutor: [], provaRegistro: '' };
  if (!de) return saida;
  saida.pendentes = noAlcance.filter(function (r) { return r.ordem >= de && vereditoDoH380_(r.veredito) === 'Pendente'; }).map(function (r) { return r.ordem; });
  decididas.filter(function (r) { return r.ordem >= de; }).forEach(function (r) {
    var post = postDe(r), avisos = [], veredito = vereditoDoH380_(r.veredito), tipo = r.tipo;
    if (post && post.tipo) {
      if (r.tipo && r.tipo !== post.tipo) avisos.push('A lista de registros diz ' + r.tipo + ' e o post da Ouvidoria marca ' + post.tipo + '. Valeu o do post: confira.');
      tipo = post.tipo;
    } else if (post && !post.tipo && r.tipo) avisos.push('O post não tem o tipo marcado (ou tem mais de um). Usei o da lista de registros: ' + r.tipo + '.');
    if (!tipo) avisos.push('Sem tipo: não contei os pontos. Veja o tipo no post da Ouvidoria.');
    if (post && post.nick && r.nick && post.nick.toLowerCase() !== r.nick.toLowerCase()) avisos.push('O nick do post (' + post.nick + ') é diferente do nick na lista de registros (' + r.nick + ').');
    if ((postsPor[r.ordem] || []).length > 1) avisos.push('Ordem repetida na Ouvidoria: confira qual post é o certo antes de carimbar.');
    if (repetidas[r.ordem]) avisos.push('A ordem apareceu mais de uma vez na lista de registros; valeu a de data mais nova.');
    if (post && post.carimbo && post.carimbo !== veredito) avisos.push('O post já tem o carimbo ' + post.carimbo + ' e a lista de registros diz ' + veredito + '.');
    var aprovado = veredito !== 'Reprovado';
    saida.linhas.push({
      ordem: r.ordem, nick: r.nick || (post ? post.nick : ''), tema: r.tema, tipo: tipo, veredito: veredito, aprovado: aprovado,
      pontos: !aprovado ? 0 : (tipo ? PONTOS_CONTRIBUICAO[tipo] : null), carimbo: CARIMBOS_VEREDITO[veredito],
      situacao: !post ? 'naoLida' : (post.carimbo ? 'carimbado' : 'semCarimbo'), avisos: avisos
    });
  });
  saida.semCarimbo = saida.linhas.filter(function (l) { return l.situacao === 'semCarimbo'; }).map(function (l) { return l.ordem; });
  saida.fechada = saida.linhas.length > 0 && saida.linhas.every(function (l) { return l.situacao === 'carimbado'; });
  var autores = {};
  saida.linhas.forEach(function (l) {
    if (!l.pontos) return;
    saida.total += l.pontos;
    var a = autores[l.nick] || (autores[l.nick] = { nick: l.nick, pontos: 0, ordens: [] });
    a.pontos += l.pontos;
    a.ordens.push({ ordem: l.ordem, tipo: l.tipo, pontos: l.pontos });
  });
  saida.porAutor = Object.keys(autores).map(function (k) { return autores[k]; }).sort(function (a, b) { return b.pontos - a.pontos || (a.nick.toLowerCase() < b.nick.toLowerCase() ? -1 : 1); });
  saida.provaRegistro = provaDosVereditos_(saida.linhas);
  return saida;
}

/** "a, b e c" */
function listaEmTexto_(itens) {
  var l = itens.map(String);
  return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1];
}

/** A prova do Registro de Funções, no jeito das semanas de 22/11 e 29/11 (a pessoa confere antes de mandar). */
function provaDosVereditos_(linhas) {
  if (!linhas.length) return '';
  var ordens = linhas.map(function (l) { return l.ordem; }), seguidas = ordens.length >= 3 && ordens.every(function (o, i) { return !i || o === ordens[i - 1] + 1; });
  var quais = ordens.length === 1 ? 'da ordem ' + ordens[0] : 'das ordens ' + (seguidas ? ordens[0] + ' a ' + ordens[ordens.length - 1] : listaEmTexto_(ordens));
  var aprov = linhas.filter(function (l) { return l.aprovado; }).map(function (l) { return l.ordem; });
  var repr = linhas.filter(function (l) { return !l.aprovado; }).map(function (l) { return l.ordem; });
  var partes = [];
  if (aprov.length) partes.push(listaEmTexto_(aprov) + (aprov.length > 1 ? ' aprovadas' : ' aprovada'));
  if (repr.length) partes.push(listaEmTexto_(repr) + (repr.length > 1 ? ' reprovadas' : ' reprovada'));
  var pontos = linhas.filter(function (l) { return l.pontos; }).map(function (l) { return l.nick + ' +' + l.pontos + ' (' + l.ordem + ')'; });
  return (ordens.length === 1 ? 'Veredito ' : 'Vereditos ') + quais + (ordens.length === 1 ? ' atualizado' : ' atualizados') + ' na Ouvidoria: ' + partes.join(', ') +
    ' | Pontos no Ranking Interno: ' + (pontos.length ? listaEmTexto_(pontos) : 'nenhum') + ' ' + URL_RANKING_INTERNO;
}

// Prazo para implementar uma proposta aprovada: uma semana depois do veredito (spec da Documentação; revisável: a única nota
// com prazo, de 22/11, tem o sábado seguinte, 6 dias).
var PRAZO_IMPLEMENTACAO_DIAS = 7;

function somaDias_(iso, dias) {
  var d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().substring(0, 10);
}

/** O domingo da função de vereditos: o próprio dia, se for domingo, ou o mais recente antes dele (AAAA-MM-DD). */
function domingoAnterior(iso) {
  return somaDias_(iso, -new Date(iso + 'T12:00:00Z').getUTCDay());
}

/** As propostas aprovadas do lote (linhas de vereditosDaSemana) com o prazo de implementação: [{ ordem, nick, tipo, veredito, prazo }]. */
function implementacaoDosProjetos(linhas, domingo) {
  var prazo = somaDias_(domingo, PRAZO_IMPLEMENTACAO_DIAS);
  return (linhas || []).filter(function (l) { return l.aprovado; }).map(function (l) {
    return { ordem: l.ordem, nick: l.nick, tipo: l.tipo, veredito: l.veredito, prazo: prazo };
  });
}

/** Quantas já foram feitas (ou avisadas à Liderança), quantas faltam e quantas passaram do prazo em `hoje`. marcas: { ordem: { feito } }. */
function resumoDaImplementacao(itens, marcas, hoje) {
  var feitas = 0, atrasadas = 0;
  (itens || []).forEach(function (i) {
    if ((marcas || {})[i.ordem] && marcas[i.ordem].feito) feitas++;
    else if (hoje > i.prazo) atrasadas++;
  });
  return { total: (itens || []).length, feitas: feitas, faltam: (itens || []).length - feitas, atrasadas: atrasadas };
}

/**
 * Conferência da semana das Finanças (spec financas-saidas-e-medalhas, tarefa 8): junta as listas de medalhas por nick.
 * listas: { 'INS e AV': [{ nick, medalhas }], 'Ministério': [...], 'Capacitadores': [...], 'Projetos': [...], 'Saídas': [...] }
 * (a chave é o nome da lista; as listas vazias ou ausentes valem nada). Só lê e soma: não decide nada.
 * Devolve { pessoas: [{ nick, total, itens: [{ lista, medalhas }] }], emMaisDeUma: [nick], positivo, negativo }.
 * Quem aparece em mais de uma lista sai em emMaisDeUma, para a pessoa conferir (exemplo: escalado que também é Instrutor).
 * Dois itens do mesmo nick na mesma lista (dois projetos) contam os dois e não são "mais de uma lista".
 */
function conferenciaFinancas(listas) {
  var por = {}, ordem = [], positivo = 0, negativo = 0;
  Object.keys(listas || {}).forEach(function (nome) {
    (listas[nome] || []).forEach(function (x) {
      var v = (x && x.medalhas !== '' && x.medalhas !== null) ? Number(x.medalhas) : NaN, k = String((x && x.nick) === undefined || (x && x.nick) === null ? '' : x.nick).trim().toLowerCase();
      if (!k || isNaN(v)) return;
      if (!por['$' + k]) { por['$' + k] = { nick: String(x.nick).trim(), total: 0, itens: [] }; ordem.push(k); }
      por['$' + k].total += v;
      por['$' + k].itens.push({ lista: nome, medalhas: v });
      if (v > 0) positivo += v; else negativo += v;
    });
  });
  var pessoas = ordem.map(function (k) { return por['$' + k]; }).sort(function (a, b) { return a.nick.toLowerCase() < b.nick.toLowerCase() ? -1 : a.nick.toLowerCase() > b.nick.toLowerCase() ? 1 : 0; });
  var emMaisDeUma = pessoas.filter(function (p) {
    var vistas = {}, n = 0;
    p.itens.forEach(function (i) { if (!vistas[i.lista]) { vistas[i.lista] = true; n++; } });
    return n > 1;
  }).map(function (p) { return p.nick; });
  return { pessoas: pessoas, emMaisDeUma: emMaisDeUma, positivo: positivo, negativo: negativo };
}

// Medalhas de projetos (Finanças, segunda): o membro com projeto aprovado leva 20 medalhas temporárias (Regimento, cap. IV, art. 7º,
// documentação interna dos INS), postadas no RCCSystem (cap. II, art. 2º, IV). O artigo 7º diz "projeto"; o cap. II, art. 2º, IV diz
// "proposta aprovada". Vale só o tipo Projeto, e "Aprovado com correção" conta (revisável: Finanças confirma). Para dar a
// Sugestão e a Alteração/Correção também, acrescente os tipos aqui.
var MEDALHAS_PROJETO = 20;
var TIPOS_COM_MEDALHA_DE_PROJETO = ['Projeto'];

/** Das linhas de vereditosDaSemana: { itens: [{ ordem, nick, tema, medalhas }], porAutor: [{ nick, medalhas }], total }. */
function medalhasProjetos(linhas) {
  var itens = (linhas || []).filter(function (l) { return l.aprovado && TIPOS_COM_MEDALHA_DE_PROJETO.indexOf(l.tipo) >= 0; })
    .map(function (l) { return { ordem: l.ordem, nick: l.nick, tema: l.tema || '', medalhas: MEDALHAS_PROJETO }; });
  var por = {}, total = 0;
  itens.forEach(function (i) { por[i.nick] = (por[i.nick] || 0) + i.medalhas; total += i.medalhas; });
  var porAutor = Object.keys(por).map(function (n) { return { nick: n, medalhas: por[n] }; })
    .sort(function (a, b) { return b.medalhas - a.medalhas || (a.nick.toLowerCase() < b.nick.toLowerCase() ? -1 : 1); });
  return { itens: itens, porAutor: porAutor, total: total };
}
/**
 * Listagem.gs: as contas que leem a listagem dos INS e os requerimentos do t31847 (Atualização, Segurança e Finanças).
 * Só funções puras (sem planilha, sem rede, sem fórum): quem lê o fórum e o servidor é a página e o Codigo.gs, e passam
 * o texto e a listagem para cá. A página embute este arquivo depois do Consulta.gs, do qual usa dataDoPost_ e MESES_PT.
 * Testes em testes/testa_listagem.js. Specs: docs/specs/2026-12-13-atualizacao-listagem-e-advertencias,
 * 2026-12-13-seguranca-fiscalizacao e 2026-12-13-financas-saidas-e-medalhas.
 *
 * Fonte do modelo dos requerimentos: os posts reais do t31847 (formulário dos INS). Cada post começa por um
 * cabeçalho (SAÍDA, PROMOÇÃO...) e traz campos "Rótulo: valor". O texto do post pode chegar sem quebra de linha.
 */

/* Quantas páginas do fim do t31847 a página lê. Ninguém definiu "até quantos dias para trás": revisável. */
var PAGINAS_REQUERIMENTOS = 4;
/* Regimento, cap. VII, art. 7º e parágrafo único: adaptação de 14 dias; saída antes de completar 30 dias é precoce. */
var DIAS_ADAPTACAO = 14;
var DIAS_SAIDA_PRECOCE = 30;
var MEDALHAS_SAIDA_PRECOCE = -50;

/* Grupos que o servidor lê além dos que dão papel (Acesso.gs): os cargos sem papel e as licenças. */
var GRUPOS_DA_LISTAGEM = ['capacitadores', 'avaliadores', 'instrutores', 'licenseSpoiler'];
var CARGO_DO_GRUPO_LISTAGEM = { lider: 'Líder', viceLideres: 'Vice-Líder', ministros: 'Ministro', estagiarios: 'Estagiário', capacitadores: 'Capacitador', avaliadores: 'Avaliador', instrutores: 'Instrutor' };

/* Cabeçalho de cada tipo de post. Vale só no começo do post. */
var CABECALHOS_REQ = [
  ['entradaCia', /^ENTRADA NA COMPANHIA/i],
  ['entrada', /^ENTRADA DE MEMBROS/i],
  ['saida', /^SA[ÍI]DA/i],
  ['expulsao', /^EXPULS[ÃA]O/i],
  ['prolongamento', /^PROLONGAMENTO DE LICEN[ÇC]A/i],
  ['licenca', /^LICEN[ÇC]A\s*\/\s*RESERVA/i],
  ['retorno', /^RETORNO DE LICEN[ÇC]A/i],
  ['promocao', /^PROMO[ÇC][ÃA]O/i],
  ['rebaixamento', /^REBAIXAMENTO/i],
  ['reintegracao', /^REINTEGRA[ÇC][ÃA]O/i],
  ['migracao', /^MIGRA[ÇC][ÃA]O DE CORPO/i],
  ['advertencia', /^ADVERT[ÊE]NCIA(\s+INTERNA)?/i],
  ['observacao', /^OBSERVA[ÇC][ÃA]O/i],
  ['capacitacao', /^CAPACITA[ÇC][ÃA]O/i],
  ['fiscalizacao', /^FISCALIZA[ÇC][ÃA]O/i],
  ['atualizacao', /^\[INS\]\s*Atualiza[çc][ãa]o realizada/i],
  ['comentario', /^\S{1,40}\s+escreveu:/i]
];
var ROTULOS_REQ = /(Nickname|Cargo atual|Novo cargo|Cargo alcançado|Cargo|Permissão \(Companhia\)|Permissão|Motivo\(s\)|Motivo|Data|Período|Tipo|Subgrupos|Migrando para o|Capacitação|Obs):/g;
/* Onde um post novo começa na página inteira em texto. Exige o "Nickname:" logo depois, para a palavra solta não valer. */
var INICIO_POST_REQ = /ENTRADA NA COMPANHIA|ENTRADA DE MEMBROS|(?:SAÍDA|EXPULSÃO|PROLONGAMENTO DE LICENÇA|LICENÇA\/RESERVA|RETORNO DE LICENÇA|PROMOÇÃO|REBAIXAMENTO|REINTEGRAÇÃO|MIGRAÇÃO DE CORPO|CAPACITAÇÃO|Advertência Interna|Advertência|Observação)(?=\s*Nickname:)|FISCALIZAÇÃO(?=\s*\S)|\[INS\] Atualização realizada!|\S{1,40}\s+escreveu:/g;

function nickChave_(n) { return String(n === undefined || n === null ? '' : n).replace(/^'/, '').trim().toLowerCase(); }
function colapsa_(s) { return String(s === undefined || s === null ? '' : s).replace(/\s+/g, ' ').trim(); }

/** Todas as datas do texto ("17/12/2026" ou "18 Dez 2026"), em AAAA-MM-DD, na ordem em que aparecem. */
function datasDoTexto_(texto) {
  var re = /(\d{1,2})\/(\d{1,2})\/(\d{4})|(\d{1,2})\s+(?:de\s+)?([A-Za-zçÇ]{3,})\.?\s+(?:de\s+)?(\d{4})/g, m, lista = [];
  var t = String(texto || '');
  while ((m = re.exec(t))) {
    if (m[1]) lista.push(m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2));
    else {
      var mes = MESES_PT.indexOf(m[5].substring(0, 3).toLowerCase());
      if (mes >= 0) lista.push(m[6] + '-' + ('0' + (mes + 1)).slice(-2) + '-' + ('0' + m[4]).slice(-2));
    }
  }
  return lista;
}

/** "A / B / C" para ['A', 'B', 'C']. A barra só separa com espaço de um lado (nick não leva espaço). */
function nicksDe_(valor) {
  return String(valor || '').split(/\s\/|\/\s/).map(function (s) { return colapsa_(s); }).filter(function (s) { return s; });
}

/**
 * Lê o texto de um post do t31847 e devolve { tipo, nicks, data, periodo, cargo, cargoAtual, novoCargo, motivo, obs, sigla }.
 * tipo: entrada, saida, expulsao, licenca, prolongamento, retorno, promocao, rebaixamento, reintegracao, migracao,
 * advertencia, observacao, capacitacao, fiscalizacao, atualizacao ("[INS] Atualização realizada!"), comentario (resposta
 * com citação) ou ilegivel (fora do modelo ou sem nick; `texto` guarda o que veio). Nunca inventa campo.
 */
function leRequerimento(texto) {
  var t = colapsa_(texto), tipo = '', cab = null, i;
  for (i = 0; i < CABECALHOS_REQ.length && !cab; i++) { cab = t.match(CABECALHOS_REQ[i][1]); if (cab) tipo = CABECALHOS_REQ[i][0]; }
  var r = { tipo: tipo, nicks: [], data: '', periodo: null, cargo: '', cargoAtual: '', novoCargo: '', motivo: '', obs: '' };
  function ilegivel() { return { tipo: 'ilegivel', nicks: [], data: '', periodo: null, cargo: '', cargoAtual: '', novoCargo: '', motivo: '', obs: '', texto: t.substring(0, 300) }; }
  if (!tipo) return ilegivel();
  if (tipo === 'comentario') return r;
  var resto = t.substring(cab[0].length);
  if (tipo === 'atualizacao') { var s = t.match(/\[([^\]]+)\]/g); r.sigla = s && s[1] ? s[1].slice(1, -1) : ''; return r; }
  if (tipo === 'fiscalizacao') return r;
  if (tipo === 'entradaCia') {
    var e = resto.match(/•\s*(.+?)\s+-\s+(\d{1,2}\s+\S+\s+\d{4})/);
    if (!e) return ilegivel();
    r.tipo = 'entrada'; r.nicks = nicksDe_(e[1]); r.data = datasDoTexto_(e[2])[0] || '';
    return r.nicks.length ? r : ilegivel();
  }
  if (tipo === 'entrada') {
    var o = resto.search(/Obs:/), lista = (o < 0 ? resto : resto.substring(0, o)).split('•');
    r.nicks = lista.map(function (s) { return colapsa_(s); }).filter(function (s) { return s; });
    if (o >= 0) r.obs = colapsa_(resto.substring(o + 4));
    return r.nicks.length ? r : ilegivel();
  }
  var campos = {}, achados = [], m;
  ROTULOS_REQ.lastIndex = 0;
  while ((m = ROTULOS_REQ.exec(resto))) achados.push({ rotulo: m[1], de: m.index, ate: m.index + m[0].length });
  achados.forEach(function (a, k) {
    var fim = k + 1 < achados.length ? achados[k + 1].de : resto.length;
    if (campos[a.rotulo] === undefined) campos[a.rotulo] = colapsa_(resto.substring(a.ate, fim));
  });
  r.nicks = nicksDe_(campos.Nickname);
  r.cargo = campos.Cargo || '';
  r.cargoAtual = campos['Cargo atual'] || '';
  r.novoCargo = campos['Novo cargo'] || campos['Cargo alcançado'] || '';
  r.motivo = campos['Motivo(s)'] || campos.Motivo || '';
  r.obs = campos.Obs || '';
  var d = datasDoTexto_(campos.Data);
  if (d.length) r.data = d[0];
  var p = datasDoTexto_(campos['Período']);
  if (p.length) { r.periodo = { inicio: p[0], fim: p[1] || '' }; if (!r.data) r.data = p[0]; }
  if (tipo === 'saida' && r.motivo.indexOf('☒') >= 0) r.motivo = colapsa_(r.motivo.split('☒')[0]);
  return r.nicks.length ? r : ilegivel();
}

/** O texto de uma página do tópico (ou de várias) para a lista dos textos dos posts de requerimento, na ordem. */
function postsDeRequerimentos(textoDaPagina) {
  var t = String(textoDaPagina || ''), pontos = [], m;
  INICIO_POST_REQ.lastIndex = 0;
  while ((m = INICIO_POST_REQ.exec(t))) {
    /* "fulano escreveu:ENTRADA DE MEMBROS..." é citação: o que vem depois do "escreveu:" não abre post novo. */
    if (/escreveu:\s*$/i.test(t.substring(Math.max(0, m.index - 12), m.index))) continue;
    pontos.push(m.index);
  }
  return pontos.map(function (de, k) { return t.substring(de, k + 1 < pontos.length ? pontos[k + 1] : t.length); });
}

/**
 * Os posts do texto da página já lidos, sem repetir o mesmo texto duas vezes seguidas na mesma leitura.
 * `link` (opcional) é o caminho da página do fórum de onde veio o texto (ex.: /t31847p10-): cada requerimento o leva em
 * `link`, para a tela abrir o tópico no lugar certo. Sem exemplo real do HTML, o link é o da página, não o do post.
 */
function leRequerimentos(textoDaPagina, link) {
  var vistos = {}, lista = [];
  postsDeRequerimentos(textoDaPagina).forEach(function (p) {
    var r = leRequerimento(p), k = colapsa_(p);
    if (r.tipo !== 'atualizacao' && vistos[k]) return;
    vistos[k] = true;
    if (link) r.link = link;
    lista.push(r);
  });
  return lista;
}

/**
 * O dia (AAAA-MM-DD) de fiscalização ou de função mais recente antes de hoje, pelos dias da semana (0 = domingo).
 * Serve para o "desde quando" da Segurança e das Saídas precoces. '' se não houver dia.
 */
function diaAnterior(hojeIso, diasDaSemana) {
  if (!diasDaSemana || !diasDaSemana.length) return '';
  var d = new Date(hojeIso + 'T12:00:00Z');
  for (var i = 0; i < 8; i++) {
    d.setUTCDate(d.getUTCDate() - 1);
    if (diasDaSemana.indexOf(d.getUTCDay()) >= 0) return d.toISOString().substring(0, 10);
  }
  return '';
}

/** A leitura chegou até a data? Só se algum pedido com data é anterior a ela (senão pode faltar pedido mais antigo). */
function leituraCobre(requerimentos, desdeIso) {
  return (requerimentos || []).some(function (r) { return r.data && r.data < desdeIso; });
}

/**
 * A listagem como a página h458 guarda (grupos lider, viceLideres, ministros, estagiarios, capacitadores, avaliadores,
 * instrutores e licenseSpoiler) para { membros: [{ nick, cargo, entrada, promocao }], licencas: [nicks] }.
 * Datas em AAAA-MM-DD (dateStart é a entrada, dateEnd a promoção). Vaga fica de fora; "(Reserva)" sai do nick da licença.
 */
function membrosDaListagem(listagem) {
  var membros = [], licencas = [], l = listagem || {};
  Object.keys(CARGO_DO_GRUPO_LISTAGEM).forEach(function (g) {
    var lista = l[g], itens = Array.isArray(lista) ? lista : lista && typeof lista === 'object' ? Object.keys(lista).map(function (k) { return lista[k]; }) : [];
    itens.forEach(function (m) {
      if (!m || m.vacant || !colapsa_(m.name)) return;
      membros.push({ nick: colapsa_(m.name), cargo: CARGO_DO_GRUPO_LISTAGEM[g], entrada: dataDoPost_(m.dateStart || m.date || ''), promocao: dataDoPost_(m.dateEnd || '') });
    });
  });
  var spoiler = l.licenseSpoiler;
  if (spoiler && typeof spoiler === 'object') {
    Object.keys(spoiler).forEach(function (cargo) {
      var itens = Array.isArray(spoiler[cargo]) ? spoiler[cargo] : Object.keys(spoiler[cargo] || {}).map(function (k) { return spoiler[cargo][k]; });
      itens.forEach(function (x) {
        var nick = colapsa_(String((x && (x.name || x.nick)) || '').replace(/\s*\(Reserva\)\s*$/i, ''));
        if (nick && licencas.indexOf(nick) < 0) licencas.push(nick);
      });
    });
  }
  return { membros: membros, licencas: licencas };
}

function cargoChave_(c) { return String(c || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z]/g, '').toLowerCase(); }

/* Qual "estado" o pedido muda: o mais novo de cada estado, por nick, é o que vale. */
var ESTADO_DO_TIPO = { entrada: 'vinculo', saida: 'vinculo', expulsao: 'vinculo', reintegracao: 'vinculo', licenca: 'licenca', prolongamento: 'licenca', retorno: 'licenca', promocao: 'cargo', rebaixamento: 'cargo' };

/** "2026-12-14" para 'par' ou 'ímpar' (dia par ou ímpar do mês, decisão de 13/12). */
function paridadeDoDia(iso) { return Number(String(iso).substring(8, 10)) % 2 === 0 ? 'par' : 'ímpar'; }

/**
 * O que a pessoa da Atualização faz com o pedido, em uma frase (a Central só diz; quem edita é a pessoa).
 * Entrada e reintegração: pôr na listagem. Saída e expulsão: tirar. Licença e prolongamento: pôr no quadro de licenças,
 * com o período. Retorno: tirar do quadro de licenças. Promoção e rebaixamento: mudar o cargo para o "Novo cargo".
 * Advertência e observação: levar ao quadro. Os outros tipos não pedem ação na listagem: devolve ''.
 */
function acaoDoRequerimento(r) {
  var t = (r && r.tipo) || '';
  if (t === 'entrada' || t === 'reintegracao') return 'Pôr na listagem' + (r.cargo ? ' como ' + r.cargo : '');
  if (t === 'saida' || t === 'expulsao') return 'Tirar da listagem';
  if (t === 'licenca' || t === 'prolongamento') {
    var p = r.periodo;
    return 'Pôr no quadro de licenças' + (p && p.fim ? ' até ' + p.fim.split('-').reverse().join('/') : '');
  }
  if (t === 'retorno') return 'Tirar do quadro de licenças';
  if (t === 'promocao' || t === 'rebaixamento') return r.novoCargo ? 'Mudar o cargo para ' + r.novoCargo : 'Mudar o cargo (o post não diz o novo)';
  if (t === 'advertencia') return 'Pôr no quadro de advertências';
  if (t === 'observacao') return 'Pôr no quadro de observações';
  return '';
}

/**
 * Cruza os requerimentos lidos (leRequerimentos, do mais antigo ao mais novo) com a listagem (membrosDaListagem).
 * Devolve { falta, aplicado, semEfeito, superado, ilegivel, advertencias, ultimaAtualizacao }. Cada item de
 * falta, aplicado, semEfeito e superado é { tipo, nick, motivo, data, depoisDaAtualizacao, link, acao } (link vem do
 * leRequerimentos; acao, do acaoDoRequerimento).
 * Aplicado: entrada e reintegração com o nick na listagem; saída e expulsão com o nick fora; licença e prolongamento com o
 * nick no spoiler; retorno com o nick fora do spoiler; promoção e rebaixamento com o cargo igual ao "Novo cargo".
 * Quem tem pedido mais novo do mesmo estado (vínculo, licença ou cargo) fica em `superado`.
 */
function cruzaRequerimentos(requerimentos, listagem, opcoes) {
  var reqs = requerimentos || [], membros = {}, licencas = {}, hoje = (opcoes && opcoes.hoje) || '';
  ((listagem && listagem.membros) || []).forEach(function (m) { if (!membros[nickChave_(m.nick)]) membros[nickChave_(m.nick)] = m; });
  ((listagem && listagem.licencas) || []).forEach(function (n) { licencas[nickChave_(n)] = true; });
  var ultima = -1, ultimoDe = {};
  reqs.forEach(function (r, i) {
    if (r.tipo === 'atualizacao') ultima = i;
    var est = ESTADO_DO_TIPO[r.tipo];
    if (est) r.nicks.forEach(function (n) { ultimoDe[est + '|' + nickChave_(n)] = i; });
  });
  var saida = { falta: [], aplicado: [], semEfeito: [], superado: [], ilegivel: [], advertencias: [], ultimaAtualizacao: null };
  function item(r, nick, motivo, i) { return { tipo: r.tipo, nick: nick, motivo: motivo, data: r.data || '', depoisDaAtualizacao: i > ultima, link: r.link || '', acao: acaoDoRequerimento(r) }; }
  reqs.forEach(function (r, i) {
    if (r.tipo === 'ilegivel') { saida.ilegivel.push({ tipo: 'ilegivel', nick: '', texto: r.texto || '', motivo: 'Fora do modelo dos requerimentos', data: '', depoisDaAtualizacao: i > ultima, link: r.link || '', acao: 'Ler o post no tópico e decidir à mão' }); return; }
    if (r.tipo === 'atualizacao') { saida.ultimaAtualizacao = { sigla: r.sigla || '', indice: i }; return; }
    var est = ESTADO_DO_TIPO[r.tipo];
    if (!est) {
      var porQue = { capacitacao: 'Capacitação: não muda a listagem', fiscalizacao: 'Fiscalização: não muda a listagem', observacao: 'Observação: não muda a listagem (confira o quadro de observações)', advertencia: 'Advertência: vai no quadro de advertências, não na listagem', migracao: 'Migração de corpo: confira à mão', comentario: 'Resposta com citação' }[r.tipo] || 'Não muda a listagem';
      if (!r.nicks.length) saida.semEfeito.push(item(r, '', porQue, i));
      r.nicks.forEach(function (n) {
        saida.semEfeito.push(item(r, n, porQue, i));
        if (r.tipo === 'advertencia') saida.advertencias.push({ tipo: r.tipo, nick: n, motivo: r.motivo, periodo: r.periodo, data: r.data, link: r.link || '' });
      });
      return;
    }
    r.nicks.forEach(function (n) {
      var k = nickChave_(n), m = membros[k];
      if (ultimoDe[est + '|' + k] !== i) { saida.superado.push(item(r, n, 'Há pedido mais novo para este nick', i)); return; }
      var ok, motivo = '';
      if (r.tipo === 'entrada' || r.tipo === 'reintegracao') { ok = !!m; if (!ok) motivo = 'Ainda não está na listagem'; }
      else if (r.tipo === 'saida' || r.tipo === 'expulsao') { ok = !m; if (!ok) motivo = 'Pediu saída e ainda está na listagem (' + m.cargo + ')'; }
      else if (r.tipo === 'licenca' || r.tipo === 'prolongamento') {
        ok = !!licencas[k];
        if (!ok && hoje && r.periodo && r.periodo.fim && r.periodo.fim < hoje) { saida.semEfeito.push(item(r, n, 'A licença já terminou (' + r.periodo.fim + ')', i)); return; }
        if (!ok) motivo = 'Não está no quadro de licenças';
      } else if (r.tipo === 'retorno') { ok = !licencas[k]; if (!ok) motivo = 'Ainda está no quadro de licenças'; }
      else {
        if (!m) { ok = false; motivo = 'Não está na listagem'; }
        else { ok = cargoChave_(m.cargo) === cargoChave_(r.novoCargo); if (!ok) motivo = 'Está como ' + m.cargo + ', o pedido diz ' + (r.novoCargo || 'sem cargo'); }
      }
      (ok ? saida.aplicado : saida.falta).push(item(r, n, motivo, i));
    });
  });
  return saida;
}

/**
 * O que mudou na listagem desde uma data (AAAA-MM-DD), para a Segurança olhar primeiro na Ferramenta de Fiscalização.
 * entrou: entrada (dateStart) a partir da data. mudouDeCargo: promoção (dateEnd) a partir da data. saiu: quem sai some
 * da listagem, então vem dos pedidos de saída e expulsão (`saidas`, leRequerimentos), com a data a partir da pedida.
 */
function mudancasNaListagem(listagem, desde, saidas) {
  var membros = (listagem && listagem.membros) || [];
  function ordena(l, campo) { return l.sort(function (a, b) { return (a[campo] < b[campo] ? -1 : a[campo] > b[campo] ? 1 : 0) || (a.nick < b.nick ? -1 : a.nick > b.nick ? 1 : 0); }); }
  var entrou = ordena(membros.filter(function (m) { return m.entrada && m.entrada >= desde; }).map(function (m) { return { nick: m.nick, cargo: m.cargo, entrada: m.entrada }; }), 'entrada');
  var mudou = ordena(membros.filter(function (m) { return m.promocao && m.promocao >= desde; }).map(function (m) { return { nick: m.nick, cargo: m.cargo, promocao: m.promocao }; }), 'promocao');
  var saiu = [];
  (saidas || []).forEach(function (r) {
    if ((r.tipo !== 'saida' && r.tipo !== 'expulsao') || !r.data || r.data < desde) return;
    r.nicks.forEach(function (n) { saiu.push({ nick: n, tipo: r.tipo, cargo: r.cargo || '', data: r.data }); });
  });
  return { desde: desde, entrou: entrou, mudouDeCargo: mudou, saiu: ordena(saiu, 'data') };
}

/**
 * Nicks de uma lista colada (um por linha; também aceita vírgula, ponto e vírgula e tabulação). Linha vazia some e
 * repetido conta uma vez (sem diferenciar maiúscula). Guarda a grafia da primeira vez.
 */
function nicksDoTexto(texto) {
  var vistos = {}, saida = [];
  String(texto === undefined || texto === null ? '' : texto).split(/[\r\n\t,;]+/).forEach(function (x) {
    var nick = colapsa_(String(x).replace(/^'/, '')), k = nickChave_(nick);
    if (!k || vistos[k]) return;
    vistos[k] = true; saida.push(nick);
  });
  return saida;
}

/**
 * Conferência de um grupo do fórum (Segurança). listagem: o que membrosDaListagem devolve; nicksDoGrupo: lista de nicks
 * (nicksDoTexto); cargosDoGrupo: cargos que devem estar no grupo (ex.: ['Instrutor']).
 * sobra: está no grupo e não devia (fora da listagem, ou com cargo de outro grupo); falta: devia e não está;
 * licenca: quem está no spoiler de licença fica à parte, esteja ou não no grupo (a regra de licença no grupo ainda não tem fonte). Devolve também o texto
 * pronto (remover e adicionar, um nick por linha) e quantos estão certos. Só lê: não grava nada.
 */
function cruzaGrupo(listagem, nicksDoGrupo, cargosDoGrupo) {
  var membros = (listagem && listagem.membros) || [], licencas = (listagem && listagem.licencas) || [];
  var cargos = {}, noGrupo = {}, naListagem = {}, emLicenca = {};
  (cargosDoGrupo || []).forEach(function (c) { cargos[cargoChave_(c)] = true; });
  licencas.forEach(function (n) { emLicenca[nickChave_(n)] = n; });
  membros.forEach(function (m) { naListagem[nickChave_(m.nick)] = m; });
  var res = { sobra: [], falta: [], licenca: [], certos: 0, remover: '', adicionar: '' };
  function porNick(a, b) { return a.nick < b.nick ? -1 : a.nick > b.nick ? 1 : 0; }
  (nicksDoGrupo || []).forEach(function (n) {
    var k = nickChave_(n); if (!k || noGrupo[k]) return;
    noGrupo[k] = true;
    var m = naListagem[k];
    if (emLicenca[k]) res.licenca.push({ nick: n, cargo: m ? m.cargo : '', motivo: 'Em licença' });
    else if (!m) res.sobra.push({ nick: n, motivo: 'Não está na listagem' });
    else if (!cargos[cargoChave_(m.cargo)]) res.sobra.push({ nick: n, cargo: m.cargo, motivo: 'Na listagem como ' + m.cargo });
    else res.certos++;
  });
  membros.forEach(function (m) {
    var k = nickChave_(m.nick);
    if (!cargos[cargoChave_(m.cargo)] || noGrupo[k]) return;
    if (emLicenca[k]) res.licenca.push({ nick: m.nick, cargo: m.cargo, motivo: 'Em licença e fora do grupo' });
    else res.falta.push({ nick: m.nick, cargo: m.cargo, motivo: 'Está na listagem como ' + m.cargo });
  });
  res.sobra.sort(porNick); res.falta.sort(porNick); res.licenca.sort(porNick);
  res.remover = res.sobra.map(function (x) { return x.nick; }).join('\n');
  res.adicionar = res.falta.map(function (x) { return x.nick; }).join('\n');
  return res;
}

function diasEntre_(deIso, ateIso) { return Math.round((new Date(ateIso + 'T12:00:00Z') - new Date(deIso + 'T12:00:00Z')) / 86400000); }

/** Data de entrada que os próprios requerimentos trazem ("ENTRADA NA COMPANHIA • nick - 17 Jul 2026"), por nick em minúscula. */
function entradasDosRequerimentos(requerimentos) {
  var mapa = {};
  (requerimentos || []).forEach(function (r) { if (r.tipo === 'entrada' && r.data) r.nicks.forEach(function (n) { mapa[nickChave_(n)] = r.data; }); });
  return mapa;
}

/**
 * Saídas precoces (Finanças, segunda e quinta): do 15º ao 29º dia entre a entrada e o pedido de saída são -50 medalhas
 * efetivas (Regimento, cap. VII, art. 7º e parágrafo único). Até 14 dias é adaptação (nada); 30 ou mais não é precoce.
 * saidas: pedidos lidos (leRequerimentos); entradas: { nick em minúscula: AAAA-MM-DD }; desde: só pedidos a partir dela.
 * Devolve { precoces, adaptacao, longa, semEntrada, expulsoes }.
 */
function saidasPrecoces(saidas, entradas, desde) {
  var res = { precoces: [], adaptacao: [], longa: [], semEntrada: [], expulsoes: [] }, ultima = {};
  (saidas || []).forEach(function (r) {
    if (!r.data && desde) return;
    if (desde && r.data < desde) return;
    r.nicks.forEach(function (n) {
      var linha = { nick: n, cargo: r.cargo || '', saida: r.data };
      if (r.tipo === 'expulsao') res.expulsoes.push(linha);
      else if (r.tipo === 'saida') ultima[nickChave_(n)] = linha;
    });
  });
  Object.keys(ultima).forEach(function (k) {
    var x = ultima[k], ent = entradas && entradas[k];
    if (!ent) { res.semEntrada.push(x); return; }
    x.entrada = ent; x.dias = diasEntre_(ent, x.saida);
    if (x.dias <= DIAS_ADAPTACAO) { x.motivo = 'Dentro da adaptação (até ' + DIAS_ADAPTACAO + ' dias): nada'; res.adaptacao.push(x); }
    else if (x.dias < DIAS_SAIDA_PRECOCE) { x.medalhas = MEDALHAS_SAIDA_PRECOCE; res.precoces.push(x); }
    else { x.motivo = DIAS_SAIDA_PRECOCE + ' dias ou mais de serviço: não é saída precoce'; res.longa.push(x); }
  });
  function ordena(l) { return l.sort(function (a, b) { return (a.saida < b.saida ? -1 : a.saida > b.saida ? 1 : 0) || (a.nick < b.nick ? -1 : a.nick > b.nick ? 1 : 0); }); }
  ['precoces', 'adaptacao', 'longa', 'semEntrada', 'expulsoes'].forEach(function (g) { ordena(res[g]); });
  return res;
}

/**
 * Texto das saídas precoces para o Cofre (Finanças): um nick por linha, "nick<TAB>-50", o mesmo formato das medalhas
 * dos Instrutores e dos Capacitadores. Vazio quando não há saída precoce. O formato exato do Cofre ainda não tem fonte.
 */
function textoSaidasPrecoces(precoces) {
  return (precoces || []).map(function (x) { return x.nick + '\t' + (x.medalhas || MEDALHAS_SAIDA_PRECOCE); }).join('\n');
}

/**
 * O quadro de advertências (t38418) colado na tela: uma linha por advertência, o nick é o primeiro campo (separado por
 * tabulação, ponto e vírgula ou " | "). Sem exemplo real do quadro, é a leitura mais simples; linha de cabeçalho sai.
 */
function leQuadro(texto) {
  var lista = [];
  String(texto || '').split(/\r?\n/).forEach(function (linha) {
    var l = linha.trim();
    if (!l) return;
    var nick = l.split(/\t|\s\|\s|;/)[0].trim();
    if (!nick || /^(nick|nickname|nome|militar)$/i.test(nick)) return;
    lista.push({ nick: nick, linha: l });
  });
  return lista;
}

/** Quem do quadro está na listagem, quem não está, e as advertências do tópico (cruzaRequerimentos) que o quadro ainda não tem. */
function cruzaQuadro(quadro, listagem, advertenciasDoTopico) {
  var membros = {}, noQuadro = {}, vistos = {};
  ((listagem && listagem.membros) || []).forEach(function (m) { membros[nickChave_(m.nick)] = m; });
  var res = { naListagem: [], foraDaListagem: [], faltamNoQuadro: [] };
  (quadro || []).forEach(function (q) {
    noQuadro[nickChave_(q.nick)] = true;
    var m = membros[nickChave_(q.nick)];
    (m ? res.naListagem : res.foraDaListagem).push({ nick: q.nick, cargo: m ? m.cargo : '', linha: q.linha });
  });
  (advertenciasDoTopico || []).forEach(function (a) {
    var k = nickChave_(a.nick);
    if (noQuadro[k] || vistos[k]) return;
    vistos[k] = true;
    res.faltamNoQuadro.push(a);
  });
  return res;
}

/**
 * Os posts de uma página do fórum: <div class="post" id="p<id>"> com o texto em .postbody .content (estrutura lida no
 * t31847 em 19/12/2026). `doc` é o documento da página (só querySelectorAll e querySelector). Sem esse HTML devolve [].
 */
function postsDoDocumento(doc) {
  return [].slice.call(doc.querySelectorAll('div.post[id]')).filter(function (d) { return /^p\d+$/.test(d.id); }).map(function (d) {
    var c = d.querySelector('.postbody .content') || d;
    return { id: d.id, texto: c.textContent || '' };
  });
}

/**
 * Os requerimentos das páginas lidas ({ caminho, texto, posts }), cada um com o link do post (forum + caminho + '#p<id>').
 * O mesmo post em duas páginas conta uma vez. Página sem caminho (a prévia, de mentira) fica sem link; página sem posts
 * lidos leva o link da página. Sem páginas, lê o `textoSolto`.
 */
function requerimentosDasPaginas(paginas, forum, textoSolto) {
  if (!paginas || !paginas.length) return leRequerimentos(textoSolto);
  var vistos = {};
  return paginas.reduce(function (acc, p) {
    if (!p.caminho) return acc.concat(leRequerimentos(p.texto));
    if (!p.posts || !p.posts.length) return acc.concat(leRequerimentos(p.texto, forum + p.caminho));
    return p.posts.reduce(function (a, x) {
      if (vistos[x.id]) return a;
      vistos[x.id] = true;
      return a.concat(leRequerimentos(x.texto, forum + p.caminho + '#' + x.id));
    }, acc);
  }, []);
}
  /* Ferramentas da Contabilidade: peças que as telas de função dividem (decidir caso, copiar, postar, lembrar).
     A conta NÃO mora aqui: vem do script/Consulta.gs, que o junta_pagina.py embute antes deste arquivo
     (consultaComDecisoes, confereContas, explicaExtras, destaquesParaDC, semanaTemDia). Aqui só tem tela e memória do navegador. */
  ICONES.copiar = '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>';
  ICONES.desfazer = '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>';
  ICONES.certo = '<path d="M5 12.5l4.5 4.5L19 7.5"/>';
  ICONES.externo = '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>';

  var PREFIXO_LOCAL = typeof PREVIA !== 'undefined' && PREVIA ? 'central-ministerio-previa:' : 'central-ministerio:';
  var memoriaLocal = {};

  /* localStorage com reserva: se o navegador barrar (aba anônima, iframe), vale a memória da aba aberta. */
  function leLocal(chave, padrao) {
    var t = null;
    if (memoriaLocal.hasOwnProperty(chave)) t = memoriaLocal[chave];
    else { try { t = window.localStorage.getItem(PREFIXO_LOCAL + chave); } catch (e) { t = null; } }
    if (t == null) return padrao;
    try { return JSON.parse(t); } catch (e) { return padrao; }
  }
  function guardaLocal(chave, valor) {
    var t = JSON.stringify(valor);
    try { window.localStorage.setItem(PREFIXO_LOCAL + chave, t); delete memoriaLocal[chave]; } catch (e) { memoriaLocal[chave] = t; }
  }

  /* Decisões do ministro, uma gaveta por tipo e semana: { itens: { chave: { acao, nick? } }, banco? }. */
  function leDecisoes(tipo, inicio) {
    var d = leLocal('decisoes:' + tipo + ':' + inicio, null);
    if (!d || typeof d !== 'object' || !d.itens || typeof d.itens !== 'object') d = { itens: {} };
    return d;
  }
  function guardaDecisoes(tipo, inicio, d) { guardaLocal('decisoes:' + tipo + ':' + inicio, d); }

  /* Aviso para leitor de tela: a tela refaz parte do conteúdo e o foco não conta o que mudou. */
  var regiaoAtual = null;
  function regiaoAnuncio(raiz) {
    var r = el('div', 'b-so-leitor');
    r.setAttribute('role', 'status');
    r.setAttribute('aria-live', 'polite');
    r.setAttribute('aria-atomic', 'true');
    raiz.appendChild(r);
    regiaoAtual = r;
    return r;
  }
  function anuncia(texto) {
    var r = regiaoAtual;
    if (!r) return;
    r.textContent = '';
    setTimeout(function () { r.textContent = texto; }, 40);
  }

  function copiaVelha(texto) {
    var t = el('textarea');
    t.value = texto;
    t.setAttribute('readonly', '');
    t.setAttribute('aria-hidden', 'true');
    t.style.position = 'fixed';
    t.style.opacity = '0';
    document.body.appendChild(t);
    t.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(t);
    return ok;
  }
  /* Devolve uma promessa com true se copiou. Chame dentro do clique (o navegador só deixa assim). */
  function copiaTexto(texto) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(texto).then(function () { return true; }, function () { return copiaVelha(texto); });
    }
    return Promise.resolve(copiaVelha(texto));
  }

  /* Troca o ícone do botão por um tempo (Copiado ganha o certo) e volta sozinho. A classe b-feito dá o pulo curto. */
  function trocaIcone(b, nome, ms, volta) {
    var velho = b.querySelector('.b-ic');
    if (!velho) return;
    var novo = icone(nome);
    b.replaceChild(novo, velho);
    b.classList.remove('b-feito');
    void b.offsetWidth;
    b.classList.add('b-feito');
    clearTimeout(b._volta);
    b._volta = setTimeout(function () { var agora = b.querySelector('.b-ic'); if (agora) b.replaceChild(icone(volta), agora); b.classList.remove('b-feito'); }, ms);
  }

  function botaoComIcone(classe, nomeIcone, texto) {
    var b = el('button', classe);
    b.type = 'button';
    if (nomeIcone) b.appendChild(icone(nomeIcone));
    b.appendChild(el('span', null, texto));
    return b;
  }

  /* Só cria o atalho. Conferência e ações ficam no System, após o clique. */
  function perfilDoSystem(pai, nick, textoNaLista, textoBotao) {
    var nome = String(nick || '').trim();
    if (PREVIA || !estado.dados || estado.dados.exemplo || !nome || nome === '.' || nome === '..' || /[\uD800-\uDFFF]/u.test(nome)) {
      if (textoNaLista) pai.appendChild(el('span', null, textoNaLista));
      return;
    }
    var url = 'https://system.policercc.com.br/perfil/' + encodeURIComponent(nome);
    var link = textoNaLista ? el('a', null, textoNaLista) : botaoLink(url, textoBotao || 'Perfil no System', 'pessoa');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', 'Perfil de ' + nome + ' no System (abre em outra aba)');
    if (textoNaLista) {
      var linha = el('span');
      linha.appendChild(link);
      pai.appendChild(linha);
    } else pai.appendChild(link);
  }

  /* Botão de copiar de verdade (<button>, 44 px). O nome acessível diz o que copia; "Copiado" também vai para o leitor de tela. */
  function botaoCopiar(oQue, pegaTexto, textoBotao) {
    var b = botaoComIcone('b-botao-sec b-copiar', 'copiar', textoBotao || 'Copiar');
    var rot = b.lastChild, volta = null;
    var nome = 'Copiar ' + oQue;
    function rotular(texto) {
      rot.textContent = texto;
      b.setAttribute('aria-label', nome.startsWith(texto) ? nome : texto + ': ' + oQue);
    }
    rotular(textoBotao || 'Copiar');
    b.addEventListener('click', function () {
      copiaTexto(pegaTexto()).then(function (ok) {
        rotular(ok ? 'Copiado' : 'Não copiou');
        trocaIcone(b, ok ? 'certo' : 'aviso', 2500, 'copiar');
        anuncia(ok ? 'Copiado: ' + oQue + '.' : 'Não deu para copiar. Selecione o texto e use Ctrl+C.');
        clearTimeout(volta);
        volta = setTimeout(function () { rotular(textoBotao || 'Copiar'); }, 2500);
      });
    });
    return b;
  }

  /* Linha "rótulo, valor, copiar", como os campos do formulário do fórum. */
  function linhaCopiar(rotulo, valor) {
    var li = el('li', 'b-campo');
    var txt = el('span', 'b-linha-texto');
    txt.appendChild(el('span', 'b-linha-sub', rotulo));
    txt.appendChild(el('span', 'b-campo-valor', valor));
    li.appendChild(txt);
    li.appendChild(botaoCopiar(rotulo.toLowerCase() + ': ' + valor, function () { return valor; }));
    return li;
  }

  function numeros(pares) {
    var ul = el('ul', 'b-totais');
    pares.forEach(function (p) {
      var li = el('li');
      li.appendChild(el('span', 'b-rotulo', p[0]));
      li.appendChild(el('span', 'b-num', String(p[1])));
      ul.appendChild(li);
    });
    return ul;
  }

  /* Lista de pessoas em linha (DESIGN.md, regra 27): um painel só, o resumo e o "Copiar tudo" em cima, um grupo por assunto
     com a contagem no título, e cada pessoa com nick, valor e ação lado a lado. */
  function painelPessoas(resumoTexto, acao) {
    var s = el('section', 'b-painel b-pessoas'), topo = el('div', 'b-pessoas-topo');
    s.appendChild(topo);
    topo.appendChild(typeof resumoTexto === 'string' ? el('p', 'b-pessoas-resumo', resumoTexto) : resumoTexto);
    if (acao) topo.appendChild(acao);
    return s;
  }

  /* op: nota (o que vale para o grupo inteiro, dito uma vez), acao (botão do grupo), alerta (título em vermelho),
     larga (uma coluna só no computador, para linha com campo), conta (a quantidade ao lado do título, entre parênteses),
     total (quando uma linha junta vários itens),
     tag (h3 quando o painel já tem um h2). */
  function grupoPessoas(painel, titulo, linhas, op) {
    var o = op || {}, g = el('div', 'b-pgrupo' + (o.alerta ? ' b-pgrupo-alerta' : '') + (o.larga ? ' b-pgrupo-larga' : ''));
    var cab = el('div', 'b-pgrupo-cab'), h = el(o.tag || 'h2', null, o.conta ? titulo + ' (' + (o.total || linhas.length) + ')' : titulo), ul = el('ul');
    if (!o.conta && !o.semConta) h.appendChild(el('span', 'b-pgrupo-conta', ' ' + linhas.length + (linhas.length === 1 ? ' pessoa' : ' pessoas')));
    cab.appendChild(h);
    if (o.acao) cab.appendChild(o.acao);
    g.appendChild(cab);
    if (o.nota) g.appendChild(el('p', 'b-pgrupo-nota', o.nota));
    linhas.forEach(function (l) { ul.appendChild(l); });
    g.appendChild(ul);
    painel.appendChild(g);
    return g;
  }

  /* Seção com a contagem no título (DESIGN.md, regra 30). Sem nada dentro, vira uma linha: o título e o que isso quer dizer. */
  function grupoConta(painel, titulo, linhas, vazioTexto, op) {
    if (linhas.length) return grupoPessoas(painel, titulo, linhas, Object.assign({ conta: true, larga: true }, op));
    var g = el('div', 'b-pgrupo b-pgrupo-vazio');
    g.appendChild(el((op && op.tag) || 'h2', null, titulo));
    g.appendChild(el('p', null, vazioTexto));
    painel.appendChild(g);
    return g;
  }

  /* Painel com título e texto corrido (campo de colar, aviso para copiar), sem lista. */
  function painelCorpo(titulo, nomeIcone) {
    var s = el('section', 'b-painel b-pessoas'), corpo = el('div', 'b-painel-corpo');
    corpo.appendChild(tituloSecao(titulo, nomeIcone));
    s.appendChild(corpo);
    return { painel: s, corpo: corpo };
  }

  /* Bloco que abre dentro de um painel (DESIGN.md, regra 31): fechado é uma linha com o título e o estado. Os blocos com o
     mesmo grupo fecham uns aos outros, no próprio navegador ("name" do details).
     op: icone, aberto, tag (h3 debaixo de um h2). marca(selo) troca o estado, à direita do título. */
  function blocoQueAbre(titulo, grupo, op) {
    var o = op || {}, d = el('details', 'b-registro'), cab = el('summary'), estadoDoBloco = el('span', 'b-bloco-estado');
    d.setAttribute('name', grupo);
    d.open = !!o.aberto;
    cab.appendChild(o.icone ? tituloSecao(titulo, o.icone, '', o.tag) : el(o.tag || 'h2', 'b-cartao-titulo', titulo));
    cab.appendChild(estadoDoBloco);
    d.appendChild(cab);
    return {
      bloco: d,
      marca: function (s) { estadoDoBloco.textContent = ''; if (s) estadoDoBloco.appendChild(s); }
    };
  }

  /* Detalhe que fica fechado dentro de um bloco ou de um painel: uma linha com ícone, sem caixa. */
  function dobra(titulo, nomeIcone, aberta) {
    var d = el('details', 'b-doc-painel'), cab = el('summary');
    cab.appendChild(icone(nomeIcone));
    cab.appendChild(el('span', null, titulo));
    d.appendChild(cab);
    d.open = !!aberta;
    return d;
  }

  /* p: nick, semPerfil (o texto da linha não é nick de ninguém), selo (ao lado do nick), sub (dado de apoio, embaixo do
     nick, texto ou elemento), caixa (<input> da linha), valor (texto ou elemento), apoio (o valor é dado de apoio, em
     letra menor), acao (botão da linha). Com caixa, o rótulo inteiro marca e o perfil vira botão à parte. */
  function linhaPessoa(p) {
    var li = el('li', 'b-pessoa'), quem = el(p.caixa ? 'label' : 'div', 'b-pessoa-quem' + (p.caixa ? ' b-marcar' : ''));
    var txt = el('span', 'b-linha-texto'), nick = el('span', 'b-nick', p.caixa || p.semPerfil ? p.nick : null);
    if (!p.caixa && !p.semPerfil) perfilDoSystem(nick, p.nick, p.nick);
    if (p.selo) nick.appendChild(p.selo);
    txt.appendChild(nick);
    if (p.sub) txt.appendChild(typeof p.sub === 'string' ? el('span', 'b-linha-sub', p.sub) : p.sub);
    if (p.caixa) quem.appendChild(p.caixa);
    quem.appendChild(txt);
    li.appendChild(quem);
    if (p.valor) li.appendChild(typeof p.valor === 'string' ? el('span', 'b-pessoa-valor' + (p.apoio ? ' b-pessoa-apoio' : ''), p.valor) : p.valor);
    if (p.acao) li.appendChild(p.acao);
    return li;
  }

  /* "24 pessoas · +200 e -75 medalhas": o placar das medalhas numa linha. */
  function resumoMedalhas(lista, pessoas) {
    var pos = 0, neg = 0, n = pessoas === undefined ? lista.length : pessoas;
    lista.forEach(function (x) { if (x.medalhas > 0) pos += x.medalhas; else neg += x.medalhas; });
    return n + (n === 1 ? ' pessoa' : ' pessoas') + '\u00a0· ' + (pos ? '+' + pos : '') + (pos && neg ? ' e ' : '') + (neg || '') + ' medalhas';
  }

  /* Texto para o Cofre: um nick por linha, sozinho ou com as medalhas. */
  function nicksEmLinhas(lista) { return lista.map(function (x) { return x.nick; }).join('\n'); }
  function nicksComMedalhas(lista) { return lista.map(function (x) { return x.nick + '\t' + (x.medalhas > 0 ? '+' : '') + x.medalhas; }).join('\n'); }

  /* "Como fazer no fórum": os passos ficam fechados; a tela é a ferramenta, não o manual. */
  function comoFazer(titulo, lista) {
    var d = el('sl-details');
    resumo(d, titulo || 'Como fazer no fórum', 'manual');
    d.appendChild(passos(lista));
    return d;
  }

  function faixaEstado(c) {
    var d = el('div', 'b-estado');
    d.appendChild(c.pendentes ? selo(c.pendentes + (c.pendentes === 1 ? ' caso para decidir' : ' casos para decidir'), 'obra') : selo('Tudo decidido', 'hoje'));
    d.appendChild(c.conferencia.ok ? selo(c.conferencia.contas.length === 1 ? 'A conta bate' : c.conferencia.contas.length + ' contas batem', 'hoje') : selo('As contas não batem', 'erro'));
    d.appendChild(c.aninhamento.ok ? selo('Tags certas', 'hoje') : selo('Tag com problema', 'erro'));
    return d;
  }

  /* ---------- "Precisa de você": uma linha por caso, um clique decide ---------- */

  var ROTULO_AULA = { CFSdAplicado: 'CFSd aplicado' };
  var COMO_NICK = { maiuscula: 'só a maiúscula muda', digitacao: 'parece erro de digitação' };

  function resumoAulas(aulas) {
    return Object.keys(aulas).map(function (k) { return aulas[k] + ' ' + (ROTULO_AULA[k] || k); }).join(', ');
  }
  function datasBr(datas) { return datas.sort().map(function (d) { return dataBr(d).substring(0, 5); }).join(', '); }

  function textoDecidido(i) {
    var d = i.decisao;
    if (i.tipo === 'licenca') return i.nick + ': licença conferida';
    if (i.tipo === 'saida') return i.nick + ': saída conferida';
    var nome = '"' + i.escrito + '"';
    if (d.acao === 'dono') return nome + ' contou para ' + d.nick;
    if (d.acao === 'dele') return nome + ' contou para ' + i.nick;
    return nome + ' ficou de fora';
  }

  /* O que o leitor de tela ouve logo depois do clique. */
  function fraseDecisao(i, d) {
    if (d.acao === 'dono') return 'Contou para ' + d.nick + '.';
    if (d.acao === 'dele') return 'Contou para ' + i.nick + '.';
    if (d.acao === 'visto') return 'Conferido.';
    return 'Ficou de fora.';
  }
  function fraseFalta(c) {
    return c.pendentes ? 'Faltam ' + c.pendentes + (c.pendentes === 1 ? ' caso.' : ' casos.') : 'Tudo decidido.';
  }

  function sugestaoDe(i) {
    if (i.tipo === 'ajuste') return { acao: 'dele' };
    if (i.tipo === 'licenca' || i.tipo === 'saida') return { acao: 'visto' };
    return null;
  }

  /* modo: true = ação cheia; 'sim' = a resposta sugerida da linha, em tom calmo (a ação cheia da tela é uma só); false = a outra. */
  function botaoCaso(texto, contexto, modo, aoClicar) {
    var classe = modo === 'sim' ? 'b-botao-sec b-botao-sim' : modo ? 'b-botao b-botao-caso' : 'b-botao-sec';
    var b = botaoComIcone(classe, modo ? 'certo' : /^(Não|Deixar)/.test(texto) ? 'fora' : 'seta', texto);
    b.type = 'button';
    b.setAttribute('aria-label', texto + ': ' + contexto);
    b.addEventListener('click', aoClicar);
    return b;
  }

  /* Duas colunas no computador (regra 29), uma embaixo da outra no celular. Cada lado é uma lista de blocos; vazio é pulado. */
  function duasColunas(classe, primeiro, segundo) {
    var d = el('div', 'b-duas' + (classe ? ' ' + classe : ''));
    [primeiro, segundo].forEach(function (blocos) {
      var lado = el('div', 'b-ferramenta');
      blocos.forEach(function (b) { if (b) lado.appendChild(b); });
      d.appendChild(lado);
    });
    return d;
  }

  /* Casos por tipo (DESIGN.md, regra 29): o ícone, o nome e a explicação do tipo aparecem uma vez, em cima do grupo.
     lado: a coluna do grupo no computador. */
  var GRUPOS_CASO = [
    { id: 'semdono', tipos: ['semdono'], lado: 0, icone: 'aviso', titulo: 'Registro sem dono', nota: 'Fora da conta até você decidir.' },
    { id: 'ajuste', tipos: ['ajuste'], lado: 0, icone: 'pessoas', titulo: 'Nick escrito diferente', nota: 'A Central acha de quem é. Falta o seu sim.' },
    { id: 'licenca', tipos: ['licenca'], lado: 1, icone: 'calendario', titulo: 'Licença no meio da semana', nota: 'As aulas dadas contam. Abaixo da meta, vai para Casos especiais.' },
    { id: 'saida', tipos: ['saida'], lado: 1, icone: 'seta', titulo: 'Saiu dos INS', nota: 'As aulas contam e a pessoa vai para Casos especiais. Não recebe extra.' }
  ];

  /* linha(caso) devolve { titulo, sub, acoes: [botões] }. Tipo que nenhum grupo conhece cai no último, para nunca sumir. */
  function gruposCasos(itens, grupos, linha) {
    var caixa = el('div', 'b-casos'), lados = [];
    grupos.forEach(function (g, n) {
      var meus = itens.filter(function (i) {
        var conhecido = grupos.some(function (x) { return x.tipos.indexOf(i.tipo) >= 0; });
        return g.tipos.indexOf(i.tipo) >= 0 || (!conhecido && n === grupos.length - 1);
      });
      if (!meus.length) return;
      var sec = el('div', 'b-caso-grupo b-caso-' + g.id), cab = el('div', 'b-caso-cab'), txt = el('div'), ul = el('ul');
      cab.appendChild(icone(g.icone, 'b-caso-ic'));
      txt.appendChild(el('h3', null, g.titulo + ' (' + meus.length + ')'));
      txt.appendChild(el('p', 'b-caso-nota', g.nota));
      cab.appendChild(txt);
      sec.appendChild(cab);
      ul.setAttribute('aria-label', g.titulo);
      meus.forEach(function (i) {
        var x = linha(i), li = el('li', 'b-caso'), quem = el('div', 'b-caso-quem'), acoes = el('div', 'b-caso-acoes');
        li.setAttribute('data-chave', i.chave);
        quem.appendChild(el('p', 'b-caso-titulo', x.titulo));
        if (x.sub) quem.appendChild(el('p', 'b-caso-texto', x.sub));
        x.acoes.forEach(function (b) { acoes.appendChild(b); });
        li.appendChild(quem);
        li.appendChild(acoes);
        ul.appendChild(li);
      });
      sec.appendChild(ul);
      var lado = g.lado || 0;
      if (!lados[lado]) lados[lado] = el('div', 'b-casos-lado');
      lados[lado].appendChild(sec);
    });
    lados.forEach(function (l) { caixa.appendChild(l); });
    return caixa;
  }

  /* "3 pontos: 1 CFSd": só o que a pessoa deu, sem os zeros. */
  function resumoSaida(i) {
    var partes = [['CFSd', i.cfsd], ['CFC1', i.cfc1], ['CFC2', i.cfc2]].filter(function (x) { return x[1]; });
    return 'Fez ' + i.total + (i.total === 1 ? ' ponto: ' : ' pontos: ') + partes.map(function (x) { return x[1] + ' ' + x[0]; }).join(', ');
  }

  function linhaCaso(i, membros, decide) {
    var acoes = [];
    if (i.tipo === 'ajuste') {
      acoes.push(botaoCaso('É dele', i.escrito + ' conta para ' + i.nick, 'sim', function () { decide(i, { acao: 'dele' }); }));
      acoes.push(botaoCaso('Não conta', i.escrito + ' fica de fora', false, function () { decide(i, { acao: 'nao' }); }));
      return { titulo: '"' + i.escrito + '" é ' + i.nick + '?', sub: resumoAulas(i.aulas) + ' (' + datasBr(i.datas) + '), ' + COMO_NICK[i.como], acoes: acoes };
    }
    if (i.tipo === 'semdono') {
      i.candidatos.forEach(function (n) {
        acoes.push(botaoCaso('Contar para ' + n, i.escrito, 'sim', function () { decide(i, { acao: 'dono', nick: n }); }));
      });
      if (!i.candidatos.length) {
        var sel = el('select');
        sel.setAttribute('aria-label', 'De quem é "' + i.escrito + '"');
        sel.appendChild(el('option', null, 'Escolha o nick'));
        sel.firstChild.value = '';
        membros.slice().sort(function (a, b) { return a.toLowerCase() < b.toLowerCase() ? -1 : 1; }).forEach(function (n) {
          var o = el('option', null, n);
          o.value = n;
          sel.appendChild(o);
        });
        acoes.push(sel);
        acoes.push(botaoCaso('Contar', i.escrito + ' para o nick escolhido', 'sim', function () {
          if (!sel.value) { anuncia('Escolha um nick primeiro.'); sel.focus(); return; }
          decide(i, { acao: 'dono', nick: sel.value });
        }));
      }
      acoes.push(botaoCaso('Deixar fora', i.escrito, false, function () { decide(i, { acao: 'fora' }); }));
      return { titulo: '"' + i.escrito + '" é de quem?', sub: resumoAulas(i.aulas) + ' (' + datasBr(i.datas) + '), ' + (i.candidatos.length ? 'parecido com ' + i.candidatos.join(', ') : 'nenhum nick parecido'), acoes: acoes };
    }
    var licenca = i.tipo === 'licenca';
    acoes.push(botaoCaso('Conferi', (licenca ? 'Licença: ' : 'Saída: ') + i.nick, 'sim', function () { decide(i, { acao: 'visto' }); }));
    return { titulo: i.nick, sub: licenca ? (i.entrou ? 'Entrou de licença' : 'Saiu de licença') : resumoSaida(i), acoes: acoes };
  }

  function chipDecidido(chave, texto, desfaz) {
    var li = el('li', 'b-decidido');
    li.setAttribute('data-chave', chave);
    var t = el('span', 'b-decidido-texto');
    t.appendChild(icone('certo', 'b-ok'));
    t.appendChild(el('span', null, texto));
    li.appendChild(t);
    var b = botaoComIcone('b-botao-sec b-desfazer', 'desfazer', 'Desfazer');
    b.setAttribute('aria-label', 'Desfazer: ' + texto);
    b.addEventListener('click', desfaz);
    li.appendChild(b);
    return li;
  }

  /* O painel "Precisa de você", igual nas três consultas. op: { vazio, pronto, nota, acao, casos(pendentes), feitos (título), texto(caso), desfaz(caso) }. */
  function painelCasos(itens, op) {
    var pend = itens.filter(function (i) { return !i.decisao; }), feitos = itens.filter(function (i) { return i.decisao; });
    var sec = el('section', 'b-cartao b-precisa'), topo = el('div', 'b-precisa-topo'), txt = el('div');
    sec.setAttribute('aria-labelledby', 'titulo-precisa');
    var h = tituloSecao(pend.length || !itens.length ? 'Precisa de você (' + pend.length + ')' : 'Nada pendente', pend.length ? 'aviso' : 'certo');
    h.id = 'titulo-precisa';
    h.tabIndex = -1;
    txt.appendChild(h);
    txt.appendChild(el('p', 'b-nota', !itens.length ? op.vazio : pend.length ? op.nota : op.pronto));
    topo.appendChild(txt);
    var acao = pend.length && op.acao ? op.acao(pend) : null;
    if (acao) topo.appendChild(acao);
    sec.appendChild(topo);
    if (pend.length) sec.appendChild(op.casos(pend));
    if (feitos.length) {
      sec.appendChild(el('h3', 'b-decididos-titulo', op.feitos + ' (' + feitos.length + ')'));
      var lu = el('ul', 'b-decididos');
      feitos.forEach(function (i) { lu.appendChild(chipDecidido(i.chave, op.texto(i), function () { op.desfaz(i); })); });
      sec.appendChild(lu);
    }
    return sec;
  }

  /* acoes: { decide(caso, decisao), desfaz(caso), aceitaTodas(lista) }. c vem de consultaComDecisoes. */
  function blocoPrecisa(c, acoes) {
    var nomes = c.entrada.membros.map(function (m) { return m.nick; });
    return painelCasos(c.itens, {
      vazio: 'Nenhum caso para decidir nesta semana.',
      pronto: 'Você decidiu todos os casos.',
      nota: 'O resto a Central já somou. Cada resposta muda o total na hora.',
      acao: function (pend) {
        var sugeridos = pend.filter(sugestaoDe);
        if (sugeridos.length < 2) return null;
        var todos = botaoComIcone('b-botao b-aceita-todas', 'certo', 'Aceitar as ' + sugeridos.length + ' sugestões');
        todos.type = 'button';
        todos.addEventListener('click', function () { acoes.aceitaTodas(sugeridos); });
        return todos;
      },
      casos: function (pend) { return gruposCasos(pend, GRUPOS_CASO, function (i) { return linhaCaso(i, nomes, acoes.decide); }); },
      feitos: 'Já decidido', texto: textoDecidido, desfaz: acoes.desfaz
    });
  }

  /* Foco depois de mexer: no chip (para desfazer) ou, ao desfazer, no primeiro botão do cartão que voltou. */
  function focaCaso(raiz, chave, seletor) {
    var achados = raiz.querySelectorAll('[data-chave]');
    for (var k = 0; k < achados.length; k++) {
      if (achados[k].getAttribute('data-chave') === chave) {
        var alvo = achados[k].querySelector(seletor);
        if (alvo) { alvo.focus(); return; }
      }
    }
    var h = raiz.querySelector('#titulo-precisa');
    if (h) h.focus();
  }

  /* ---------- conferência das contas ---------- */

  function cartaoConferencia(c) {
    var cf = c.conferencia, ul = el('ul', 'b-lista');
    cf.contas.forEach(function (x) {
      var li = el('li');
      li.appendChild(el('span', x.ok ? 'b-ok' : 'b-erro', (x.ok ? 'Bate: ' : 'Não bate: ') + x.rotulo));
      li.appendChild(el('span', 'b-pts', x.a + ' e ' + x.b));
      ul.appendChild(li);
    });
    if (cf.ok) {
      var d = el('sl-details');
      resumo(d, 'Conferência das contas (' + cf.contas.length + (cf.contas.length === 1 ? ' bate)' : ' batem)'), 'calculadora');
      d.appendChild(ul);
      return d;
    }
    var s = el('section', 'b-cartao b-alerta');
    s.appendChild(el('h2', 'b-erro', 'As contas não batem'));
    s.appendChild(el('p', 'b-nota', 'Alguma coisa foi contada de um jeito em um lugar e de outro em outro. O botão de postar fica travado até bater.'));
    s.appendChild(ul);
    return s;
  }

  /* ---------- postar: copia o texto e abre o tópico; nunca posta sozinho ---------- */

  var TOPICOS = { INS: 37489, AV: 37491, CAP: 37492 };
  function urlTopico(tipo) { return 'https://www.policiarcc.com/post?t=' + TOPICOS[tipo] + '&mode=reply'; }

  function cartaoPost(c) {
    var tipo = c.tipo, sec = el('section', 'b-cartao b-post');
    sec.appendChild(tituloSecao('Postar a consulta', 'enviar'));
    var motivo = el('p', 'b-nota ' + (c.bloqueios.length ? 'b-erro' : 'b-ok'),
      c.bloqueios.length ? c.bloqueios.join(' ') : 'Tudo certo. O botão copia o texto e abre o tópico. Você cola e envia.');
    motivo.id = 'motivo-post';
    sec.appendChild(motivo);
    var acoes = el('div', 'b-post-acoes');
    var principal = botaoComIcone('b-botao b-botao-grande', 'externo', 'Copiar e abrir o tópico');
    principal.disabled = !c.podePostar;
    principal.setAttribute('aria-describedby', 'motivo-post');
    acoes.appendChild(principal);
    acoes.appendChild(botaoCopiar('o texto do post', function () { return c.bbcode; }, 'Só copiar o texto'));
    sec.appendChild(acoes);
    var resposta = el('p', 'b-nota');
    resposta.setAttribute('role', 'status');
    sec.appendChild(resposta);
    var area = el('textarea');
    area.value = c.bbcode;
    area.readOnly = true;
    area.setAttribute('aria-label', 'BBCode do post');
    sec.appendChild(area);
    /* Reserva: só aparece quando o navegador barra a aba nova. */
    var ir = botaoLink(urlTopico(tipo), 'Abrir o tópico', 'mensagem');
    ir.hidden = true;
    sec.appendChild(ir);
    principal.addEventListener('click', function () {
      if (principal.disabled) return;
      var copiou = copiaTexto(c.bbcode);
      var aba = window.open(urlTopico(tipo), '_blank');
      if (aba) aba.opener = null;
      if (!aba) ir.hidden = false;
      copiou.then(function (ok) {
        var frase;
        if (!ok) { area.focus(); area.select(); frase = 'Não deu para copiar sozinho. O texto está selecionado: use Ctrl+C e cole no tópico.'; }
        else frase = aba ? 'Texto copiado e tópico aberto. Cole com Ctrl+V na resposta e envie.' : 'Texto copiado. O navegador bloqueou a aba nova: use o link abaixo.';
        resposta.textContent = frase;
        resposta.className = 'b-nota ' + (ok ? 'b-ok' : 'b-erro');
      });
    });
    return sec;
  }
  /* Registro oficial de 21/12/2026. Cada seção tem uma comprovação própria. */
  var ASSINATURA_REGISTRO = '7fba0ae58171032af30d494b2ecd7818219586d012e6afc14d57a6d0b42c04fa';
  var SECOES_REGISTRO = [
    {
      'nome': 'Contabilidade',
      'campo': 416003572,
      'funcoes': {
        'consulta': 'Consulta de Instrutores e Avaliadores',
        'destaques': 'Destaque da Semana no DC',
        'bots': 'Atualização dos Bots',
        'capacitadores': 'Consulta de Capacitadores'
      },
      'prova': 2072149118
    },
    {
      'nome': 'Administração',
      'prova': 1324238347,
      'funcoes': {
        'system': 'Atualização do System e erros'
      }
    },
    {
      'nome': 'Atualização',
      'prova': 1400365975,
      'funcoes': {
        'listagem': 'Listagem e quadro de advertências'
      }
    },
    {
      'nome': 'Segurança',
      'prova': 1396077733,
      'funcoes': {
        'fiscalizacao': 'Fiscalização da listagem, subfórum e grupos'
      }
    },
    {
      'nome': 'Finanças',
      'campo': 829373461,
      'funcoes': {
        'medalhas-ins-av': 'Medalhas dos Instrutores e Avaliadores',
        'medalhas-ministerio': 'Medalhas do Ministério',
        'medalhas-projetos': 'Medalhas dos Projetos',
        'saidas': 'Saída Precoce',
        'medalhas-cap': 'Medalhas dos Capacitadores',
        'medalhas-lideranca': 'Medalhas dos Subgrupos e Liderança'
      },
      'prova': 1620233612
    },
    {
      'nome': 'Recursos Humanos',
      'campo': 617157915,
      'funcoes': {
        'promovidos': 'Postagem dos promovidos, atualização do subforum e emblemas',
        'negativos': 'Fiscalização dos Negativos',
        'ranking': 'Gratificações - Metas / Projetos / Reunião',
        'destaque-mensal': 'Destaque mensal e zerar o Ranking'
      },
      'prova': 95039072
    },
    {
      'nome': 'Documentação',
      'campo': 1585828014,
      'funcoes': {
        'vereditos': 'Vereditos dos Projetos e Postagem dos pontos',
        'implementacao': 'Implementação de Projetos',
        'ouvidoria': 'Fiscalização e Atualização da Ouvidoria',
        'retificacao': 'Retificação de Erros'
      },
      'prova': 38192570
    }
  ];

  /* Só aceita o formulário conferido, sem parâmetros adicionais, mesmo que o tópico mude. */
  var registroVerificado = '';
  async function enderecoRegistro(colado) {
    if (PREVIA || location.origin !== new URL(FORUM).origin) throw new Error('Fora do fórum');
    if (colado) return confirmarEnderecoRegistro(colado);
    if (registroVerificado) return new URL(registroVerificado);
    var resposta = await fetch(URL_REGISTRO, { mode: 'same-origin', credentials: 'same-origin' });
    if (!resposta.ok) throw new Error('Registro indisponível');
    var doc = new DOMParser().parseFromString(await resposta.text(), 'text/html');
    var post = doc.querySelector('.post .content, .postbody .content') || doc.querySelector('div.post');
    var link = post && Array.from(post.querySelectorAll('a[href]')).find(function (a) {
      return a.textContent.trim().toUpperCase() === 'AQUI';
    });
    if (!link) throw new Error('Link ausente');
    return confirmarEnderecoRegistro(link.getAttribute('href'));
  }

  async function confirmarEnderecoRegistro(endereco) {
    var url = new URL(endereco);
    url.search = '';
    url.hash = '';
    var bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(url.href));
    var assinatura = Array.from(new Uint8Array(bytes), function (n) { return n.toString(16).padStart(2, '0'); }).join('');
    if (assinatura !== ASSINATURA_REGISTRO) throw new Error('Destino diferente');
    registroVerificado = url.href;
    return url;
  }

  function preencherRegistro(url, secao, id, nick, data, prova) {
    url.searchParams.set('usp', 'pp_url');
    function campo(numero, valor) { url.searchParams.set('entry.' + numero, valor); }
    campo(1701603171, nick);
    campo(1128117587, 'Conclusão');
    campo(882775631, data);
    campo(1522722776, secao.nome);
    if (secao.campo) campo(secao.campo, secao.funcoes[id]);
    campo(secao.prova, prova);
  }

  /* Fechado em uma linha no fim da tela da função (regra 28). Com "dentro", é só o miolo, para o formulário que já tem título;
     com "forum", o miolo leva o link do fórum, para quem não tem a dobra "Preencher à mão pelo fórum". */
  function painelRegistro(id, op) {
    var secao = SECOES_REGISTRO.find(function (s) { return Object.prototype.hasOwnProperty.call(s.funcoes, id); });
    if (!secao) return null;
    op = op || {};
    var nick = (estado.usuario && estado.usuario.nick) || (estado.quem && estado.quem.nick) || '';
    var exemplo = PREVIA || (estado.dados && estado.dados.exemplo);
    var painel = op.dentro ? el('div', 'b-formulario') : el('details', 'b-cartao b-formulario'), versao = 0;
    if (!op.dentro) {
      var cab = el('summary');
      cab.appendChild(tituloSecao('Registrar a função', 'registro'));
      painel.appendChild(cab);
      painel.setAttribute('name', 'formulario');
    }
    painel.appendChild(el('p', null, 'Conclusão · ' + secao.nome + ' · ' + secao.funcoes[id]));
    painel.appendChild(el('p', 'b-nota', 'Responsável: ' + (nick || 'conta não identificada')));
    function campo(rotulo, tipo, valor) {
      var label = el('label', 'b-campo-texto'), entrada = el('input');
      entrada.type = tipo;
      entrada.required = true;
      entrada.autocomplete = 'off';
      entrada.value = valor;
      label.appendChild(el('span', null, rotulo));
      label.appendChild(entrada);
      painel.appendChild(label);
      entrada.addEventListener('input', revisar);
      return entrada;
    }
    var hoje = new Date();
    var data = campo('Data da função', 'date', [hoje.getFullYear(), String(hoje.getMonth() + 1).padStart(2, '0'), String(hoje.getDate()).padStart(2, '0')].join('-'));
    var entrada = op.prova ? null : campo('Comprovação', 'text', (op.sugestao || '').replace(/[\r\n]+/g, ' '));
    if (entrada) entrada.placeholder = 'Cole a prova da função em uma linha';
    var endereco = campo('Endereço do formulário de conclusão', 'url', '');
    endereco.required = false;
    endereco.parentNode.hidden = true;
    var resumoProva = el('p');
    if (!entrada) painel.appendChild(resumoProva);
    var aviso = el('p', 'b-nota');
    aviso.setAttribute('role', 'status');
    painel.appendChild(aviso);
    painel.appendChild(el('p', 'b-nota', exemplo ? 'Exemplo local. O formulário fica bloqueado na prévia.' :
      'Confira os dados acima. Ao abrir, você compartilha esses dados com o Google pelo endereço da página, que pode ficar no histórico. Não inclua senhas nem chaves.'));
    var abrir = botaoComIcone('b-botao', 'externo', 'Compartilhar com o Google e abrir');
    var barra = el('div', 'b-post-acoes');
    barra.appendChild(abrir);
    var semDobra = !op.dentro || op.forum;
    if (!exemplo && semDobra) barra.appendChild(botaoLink(URL_REGISTRO, 'Registrar pelo fórum', 'externo'));
    painel.appendChild(barra);
    var destino = el('div');
    painel.appendChild(destino);

    function provaAtual() { return (op.prova ? op.prova() : entrada.value).replace(/[\r\n]+/g, ' ').trim(); }
    function revisar() {
      versao++;
      destino.textContent = '';
      var prova = provaAtual();
      if (!entrada) {
        resumoProva.textContent = 'Comprovação: ' + prova;
        resumoProva.hidden = !!(op.aviso && op.aviso());
      }
      aviso.textContent = !nick ? 'Identifique sua conta antes de registrar.' : !data.value ? 'Informe a data da função.' :
        (op.aviso && op.aviso()) || (!prova ? 'Informe a comprovação antes de abrir o formulário.' : '');
      abrir.disabled = !!(exemplo || aviso.textContent);
      return prova;
    }
    if (op.origem) op.origem.addEventListener('input', revisar);
    revisar();
    abrir.addEventListener('click', async function () {
      var prova = revisar(), atual = versao;
      if (abrir.disabled) return;
      abrir.disabled = true;
      aviso.textContent = 'Conferindo o formulário no fórum…';
      var url;
      try { url = await enderecoRegistro(endereco.value.trim()); }
      catch (e) {
        if (atual !== versao) return;
        endereco.parentNode.hidden = false;
        aviso.textContent = 'Não consegui confirmar o endereço. Use “' + (semDobra ? 'Registrar pelo fórum' : 'Preencher à mão pelo fórum') + '” e toque no primeiro AQUI. Preencha lá ou copie o endereço completo do Google Forms, cole acima e tente de novo.';
        endereco.focus();
        abrir.disabled = false;
        return;
      }
      if (atual !== versao || !painel.isConnected) return;
      endereco.value = '';
      endereco.parentNode.hidden = true;
      preencherRegistro(url, secao, id, nick, data.value, prova);
      aviso.textContent = 'Avance no formulário e confira os campos. Toque em Enviar uma única vez e aguarde a confirmação do Google. Se não carregar, abra em outra aba.';
      var link = botaoLink(url.href, 'Abrir em outra aba', 'externo');
      link.rel = 'noopener noreferrer';
      destino.appendChild(link);
      url.searchParams.set('embedded', 'true');
      var quadro = el('iframe');
      quadro.title = 'Registro de Funções no Google Forms';
      quadro.referrerPolicy = 'no-referrer';
      quadro.src = url.href;
      destino.appendChild(quadro);
      link.focus();
    });
    return painel;
  }
  function lista(pessoas, classeHonra, detalhe) {
    var ul = el('ul', 'b-lista');
    pessoas.forEach(function (p, i) {
      var li = el('li', classeHonra ? classeHonra + (i + 1) : '');
      var nome = el('span', 'b-nick', p.nick);
      var d = detalhe(p);
      if (d) nome.appendChild(el('small', null, d));
      li.appendChild(nome);
      li.appendChild(el('span', 'b-pts', String(p.total)));
      ul.appendChild(li);
    });
    return ul;
  }

  function cartao(titulo, pessoas, classeHonra, detalhe, recolhido) {
    if (!pessoas.length) return null;
    if (recolhido) {
      var d = el('sl-details');
      resumo(d, titulo + ' (' + pessoas.length + ')', 'pessoas');
      d.appendChild(lista(pessoas, classeHonra, detalhe));
      return d;
    }
    var c = el('section', 'b-cartao');
    c.appendChild(tituloSecao(titulo + ' (' + pessoas.length + ')', 'lista'));
    c.appendChild(lista(pessoas, classeHonra, detalhe));
    return c;
  }

  /* Conferir: as faixas num painel só, em linhas (regra 27). Vermelho é só o Negativo; os três destaques têm ouro, prata e bronze. */
  function painelFaixas(faixas, detalhe) {
    var painel = el('section', 'b-painel b-pessoas');
    painel.setAttribute('aria-label', 'Faixas da consulta');
    faixas.forEach(function (x) {
      if (!x[1].length) return;
      grupoPessoas(painel, x[0], x[1].map(function (p, n) {
        var li = linhaPessoa({ nick: p.nick, sub: detalhe(p), valor: el('span', 'b-pessoa-valor b-pts', String(p.total)) });
        if (x[0] === 'Destaques') li.classList.add('b-honra-' + (n + 1));
        return li;
      }), { alerta: x[0] === 'Negativo' });
    });
    return painel.firstChild ? painel : null;
  }

  var ROTULO_TOTAL = { cfsd: 'CFSd', cfc1: 'CFC1', cfc2: 'CFC2', cursos: 'Cursos', extras: 'Pontos extras', cdi: 'CDI', cfsdAplicado: 'CFSd aplicado' };

  /* O total vem primeiro e maior: Cursos nos Instrutores; nos Avaliadores, a soma das ações (a mesma conta da conferência). */
  function totais(t) {
    var ul = el('ul', 'b-totais');
    function item(rotulo, valor, geral) {
      var li = el('li', geral ? 'b-total-geral' : null);
      li.appendChild(el('span', 'b-rotulo', rotulo));
      li.appendChild(el('span', 'b-num', String(valor)));
      ul.appendChild(li);
    }
    var partes = Object.keys(t).filter(function (k) { return k !== 'cursos'; });
    if (t.cursos !== undefined) item(ROTULO_TOTAL.cursos, t.cursos, true);
    else item('Ações', partes.reduce(function (s, k) { return s + t[k]; }, 0), true);
    partes.forEach(function (k) { item(ROTULO_TOTAL[k] || k, t[k]); });
    return ul;
  }

  function detalheIns(p) {
    if (p.motivo) return p.motivo + ': ' + p.cfsd + ' CFSd | ' + p.cfc1 + ' CFC1 | ' + p.cfc2 + ' CFC2';
    return p.cfsd + ' CFSd | ' + p.cfc1 + ' CFC1 | ' + p.cfc2 + ' CFC2' + (p.extras ? ' | ' + p.extras + ' extras' : '');
  }
  function detalheAv(p) { return p.motivo || ''; }

  function semana(res) { return el('p', 'b-semana', 'Semana de ' + dataBr(res.inicio) + ' a ' + dataBr(res.fim)); }

  function passos(lista) {
    var ol = el('ol', 'b-passos');
    lista.forEach(function (t) { ol.appendChild(el('li', null, t)); });
    return ol;
  }

  var PASSOS = [
    { nome: 'Decidir', titulo: 'Decidir os casos' },
    { nome: 'Conferir', titulo: 'Conferir os números' },
    { nome: 'Postar', titulo: 'Postar no fórum' },
    { nome: 'Registrar', titulo: 'Registrar a função' }
  ];

  /* Barra de passos no topo: cada passo é um botão (dá para voltar ou pular), o atual marcado e o feito com o certo. */
  function barraPassos(atual, feito, vaiPara) {
    var nav = el('nav', 'b-etapas');
    nav.setAttribute('aria-label', 'Passos da consulta');
    var ol = el('ol');
    PASSOS.forEach(function (p, i) {
      var li = el('li'), b = el('button', 'b-etapa' + (feito[i] ? ' b-etapa-feita' : ''));
      b.type = 'button';
      if (i === atual) b.setAttribute('aria-current', 'step');
      var n = el('span', 'b-etapa-num');
      if (feito[i]) n.appendChild(icone('certo')); else n.textContent = String(i + 1);
      b.appendChild(n);
      b.appendChild(el('span', 'b-etapa-nome', p.nome));
      if (feito[i]) b.appendChild(el('span', 'b-so-leitor', ' (feito)'));
      b.addEventListener('click', function () { if (i !== atual) vaiPara(i); });
      li.appendChild(b);
      ol.appendChild(li);
    });
    nav.appendChild(ol);
    return nav;
  }

  /* Barra fixa embaixo: o que falta neste passo, Voltar e Próximo. Próximo nunca trava: só avisa o que ficou para trás. */
  function barraProximo(atual, c, vaiPara) {
    var d = el('div', 'b-etapa-barra');
    var falta = atual === 0 ? (c.pendentes ? (c.pendentes === 1 ? 'Falta 1 caso para decidir' : 'Faltam ' + c.pendentes + ' casos para decidir') : 'Casos decididos')
      : atual === 1 ? (c.conferencia.ok ? 'As contas batem' : 'As contas não batem: o post fica travado')
      : atual === 2 ? (c.podePostar ? 'Pronto para postar' : 'O post está travado')
      : 'Último passo';
    d.appendChild(el('p', 'b-etapa-falta', falta));
    if (atual > 0) {
      var v = botaoComIcone('b-botao-sec', 'voltar', 'Voltar');
      v.addEventListener('click', function () { vaiPara(atual - 1); });
      d.appendChild(v);
    }
    if (atual < PASSOS.length - 1) {
      var p = el('button', 'b-botao', 'Próximo: ' + PASSOS[atual + 1].nome);
      p.type = 'button';
      p.appendChild(icone('seta'));
      p.addEventListener('click', function () { vaiPara(atual + 1); });
      d.appendChild(p);
    }
    return d;
  }

  /* Consulta dos Instrutores ou dos Avaliadores: a Central faz a conta, o ministro decide os casos e posta.
     A conta é a do script/Consulta.gs (consultaComDecisoes); aqui só se desenha e se guarda a decisão no navegador. */
  function telaConsulta(raiz, tipo) {
    var base = estado.dados[tipo], T = tipo.toUpperCase();
    raiz.appendChild(semana(base.resultado));
    if (!base.entrada) {
      raiz.appendChild(vazio('aviso', 'O servidor ainda não mandou os registros', 'Publique a versão nova do script (Codigo.gs) e use Atualizar.'));
      return;
    }
    var decisoes = leDecisoes(T, base.entrada.inicio);
    regiaoAnuncio(raiz);
    var corpo = el('div', 'b-ferramenta');
    raiz.appendChild(corpo);
    var det = tipo === 'ins' ? detalheIns : detalheAv;
    /* Quatro passos (variação B, 13/12): decidir, conferir, postar, registrar. O passo fica guardado por semana. */
    var chavePasso = 'passo:' + T + ':' + base.entrada.inicio;
    var passo = Math.min(PASSOS.length - 1, Math.max(0, +leLocal(chavePasso, 0) || 0));

    function vaiPara(n) {
      passo = n;
      guardaLocal(chavePasso, n);
      desenha();
      movimento(corpo);
      var h = corpo.querySelector('#titulo-passo');
      if (h) h.focus();
      anuncia('Passo ' + (n + 1) + ' de ' + PASSOS.length + ': ' + PASSOS[n].titulo + '.');
    }

    function desenha() {
      var c = consultaComDecisoes(T, base.entrada, decisoes), f = c.resultado.faixas, reg = registroDaSemana();
      var feito = [!c.pendentes, c.conferencia.ok && c.aninhamento.ok, false, !!reg.g.feito.consulta];
      corpo.textContent = '';
      corpo.appendChild(barraPassos(passo, feito, vaiPara));
      var intro = el('div', 'b-etapa-intro');
      intro.appendChild(el('p', 'b-etapa-sobre', 'Passo ' + (passo + 1) + ' de ' + PASSOS.length));
      var h = el('h2', 'b-etapa-titulo', PASSOS[passo].titulo);
      h.id = 'titulo-passo';
      h.tabIndex = -1;
      intro.appendChild(h);
      corpo.appendChild(intro);
      if (passo === 0) {
        corpo.appendChild(blocoPrecisa(c, acoes));
      } else if (passo === 1) {
        corpo.appendChild(faixaEstado(c));
        corpo.appendChild(cartaoConferencia(c));
        var tot = el('section', 'b-cartao');
        tot.appendChild(tituloSecao('Totais da semana', 'calculadora'));
        tot.appendChild(totais(c.resultado.totais));
        if (tipo === 'ins') tot.appendChild(el('p', 'b-nota', 'Banco de pontos extras: ' + c.entrada.bancoExtras + '. Para mudar, abra Pontos extras aos negativos.'));
        if (c.resultado.outroCargo) tot.appendChild(el('p', 'b-nota', c.resultado.outroCargo + (c.resultado.outroCargo === 1 ? ' registro de quem não é ' : ' registros de quem não é ') + (tipo === 'ins' ? 'Instrutor' : 'Avaliador') + ' na lista da semana. Não entra nos totais.'));
        if (tipo === 'ins' && base.listagem) {
          var lg = base.listagem;
          tot.appendChild(el('p', 'b-nota', lg.lida
            ? 'Saída vem da listagem dos INS de hoje. Licença vem da lista da semana ou, se lá não tem data, da listagem.' + (lg.licencaSemData.length ? ' Licença sem data nas duas (conta a semana inteira): ' + lg.licencaSemData.join(', ') + '.' : '')
            : 'A listagem dos INS não abriu. Licença e saída seguem a cópia da semana e o que você marcou.'));
        }
        var nomes = tipo === 'ins' ? ['Destaques', 'Excelente', 'Bom', 'Positivo', 'Negativo'] : ['Positivo', 'Negativo'];
        corpo.appendChild(duasColunas('b-duas-apoio', [tot],
          [painelFaixas(nomes.map(function (n) { return [n, f[n]]; }), det), cartao('Casos especiais', f.Casos, '', det, true)]));
      } else if (passo === 2) {
        corpo.appendChild(cartaoPost(c));
        corpo.appendChild(comoFazer('Como postar no fórum', [
          'Clique em "Copiar e abrir o tópico". O tópico abre numa aba nova.',
          'Cole o texto (Ctrl+V) na resposta, confira a prévia do fórum e envie. A Central nunca posta sozinha.'
        ]));
      } else {
        corpo.appendChild(cartaoRegistro('consulta', reg, { passo: true, aberto: true }));
      }
      corpo.appendChild(barraProximo(passo, c, vaiPara));
      return c;
    }
    function guarda() { guardaDecisoes(T, base.entrada.inicio, decisoes); }
    var acoes = {
      decide: function (caso, d) {
        decisoes.itens[caso.chave] = d;
        guarda();
        var c = desenha();
        anuncia(fraseDecisao(caso, d) + ' ' + fraseFalta(c));
        focaCaso(corpo, caso.chave, '.b-desfazer');
      },
      desfaz: function (caso) {
        delete decisoes.itens[caso.chave];
        guarda();
        var c = desenha();
        anuncia('Decisão desfeita. O caso voltou para "Precisa de você". ' + fraseFalta(c));
        focaCaso(corpo, caso.chave, 'button, select');
      },
      aceitaTodas: function (lista) {
        lista.forEach(function (caso) { decisoes.itens[caso.chave] = sugestaoDe(caso); });
        guarda();
        var c = desenha();
        anuncia(lista.length + ' casos aceitos como a Central sugeriu. ' + fraseFalta(c));
        var h = corpo.querySelector('#titulo-precisa');
        if (h) h.focus();
      }
    };
    desenha();
  }

  /* Pontos extras: o banco, quem recebeu e por quê, quem não recebeu e por quê. Usa as decisões da consulta dos Instrutores. */
  function telaExtras(raiz) {
    var base = estado.dados.ins;
    raiz.appendChild(semana(base.resultado));
    if (!base.entrada) {
      raiz.appendChild(vazio('aviso', 'O servidor ainda não mandou os registros', 'Publique a versão nova do script (Codigo.gs) e use Atualizar.'));
      return;
    }
    var inicio = base.entrada.inicio, decisoes = leDecisoes('INS', inicio);
    regiaoAnuncio(raiz);
    /* No computador, o banco fica ao lado de quem recebeu. */
    var duas = el('div', 'b-duas b-duas-apoio');
    raiz.appendChild(duas);
    var campo = el('section', 'b-cartao');
    campo.appendChild(tituloSecao('Banco de pontos', 'moeda'));
    var rotulo = el('label', 'b-campo-num');
    rotulo.appendChild(el('span', null, 'Pontos no banco desta semana'));
    var entrada = el('input');
    entrada.type = 'number';
    entrada.min = '0';
    entrada.max = '99';
    entrada.inputMode = 'numeric';
    entrada.value = String(typeof decisoes.banco === 'number' ? decisoes.banco : base.entrada.bancoExtras || 0);
    rotulo.appendChild(entrada);
    campo.appendChild(rotulo);
    var nota = el('p', 'b-nota');
    campo.appendChild(nota);
    var volta = botaoComIcone('b-botao-sec', 'desfazer', 'Voltar ao valor do servidor (' + (base.entrada.bancoExtras || 0) + ')');
    volta.type = 'button';
    campo.appendChild(volta);
    if (base.banco && base.banco.linhas.length) {
      campo.appendChild(el('h3', null, 'De onde vêm os ' + base.banco.calculado + ' pontos'));
      var origem = el('ul', 'b-lista');
      base.banco.linhas.forEach(function (l) {
        var li = el('li'), quem = el('span', 'b-nick', l.nick);
        quem.appendChild(el('small', null, l.aplicados + (l.aplicados === 1 ? ' CFSd aplicado. ' : ' CFSd aplicados. ') + l.motivo));
        li.appendChild(quem);
        li.appendChild(el('span', 'b-pts', l.gera ? '+' + l.banco : '0'));
        origem.appendChild(li);
      });
      campo.appendChild(origem);
    }
    duas.appendChild(campo);
    var corpo = el('div', 'b-ferramenta');
    duas.appendChild(corpo);

    function desenha() {
      var c = consultaComDecisoes('INS', base.entrada, decisoes), ex = explicaExtras(c.resultado, c.entrada.bancoExtras);
      var mudou = typeof decisoes.banco === 'number' && decisoes.banco !== (base.entrada.bancoExtras || 0);
      volta.hidden = !mudou;
      nota.textContent = mudou ? 'Valor seu, guardado neste navegador. O servidor mandou ' + (base.entrada.bancoExtras || 0) + '.' : 'Valor do servidor. O banco vem do CFSd aplicado por Avaliador+ (1 ponto fica com quem aplica, 2 vão ao banco).';
      corpo.textContent = '';
      if (c.pendentes) {
        var aviso = el('p', 'b-nota');
        aviso.appendChild(selo(c.pendentes + (c.pendentes === 1 ? ' caso' : ' casos') + ' sem decidir', 'obra'));
        aviso.appendChild(document.createTextNode(' Os pontos podem mudar depois que você decidir na Consulta dos Instrutores.'));
        corpo.appendChild(aviso);
        corpo.appendChild(botaoLink('#contabilidade/consulta-ins', 'Abrir a Consulta dos Instrutores', 'lista'));
      }
      corpo.appendChild(numeros([['Banco', ex.banco], ['Distribuídos', ex.distribuidos], ['Sobraram', ex.sobrou]]));
      var r = el('section', 'b-cartao');
      r.appendChild(tituloSecao('Receberam (' + ex.receberam.length + ')', 'certo'));
      if (ex.receberam.length) {
        var ul = el('ul', 'b-lista');
        ex.receberam.forEach(function (p) {
          var li = el('li');
          var nome = el('span', 'b-nick', p.nick);
          nome.appendChild(el('small', null, p.motivo));
          if (p.parcial) nome.appendChild(el('small', 'b-erro', p.parcial));
          li.appendChild(nome);
          li.appendChild(el('span', 'b-pts', '+' + p.extras));
          ul.appendChild(li);
        });
        r.appendChild(ul);
        r.appendChild(botaoCopiar('quem recebeu extra', function () {
          return ex.receberam.map(function (p) { return p.nick + ': +' + p.extras + ' (de ' + p.pontos + ' para ' + p.total + ')'; }).join('\n');
        }, 'Copiar quem recebeu'));
      } else {
        r.appendChild(el('p', 'b-vazio', 'Ninguém recebeu extra nesta semana.'));
      }
      corpo.appendChild(r);
      var motivos = ex.naoReceberam.filter(function (p) { return p.acabouBanco; });
      var outros = ex.naoReceberam.filter(function (p) { return !p.acabouBanco; });
      if (motivos.length) {
        var f = el('section', 'b-cartao');
        f.appendChild(tituloSecao('Mereciam, mas o banco acabou (' + motivos.length + ')', 'aviso'));
        f.appendChild(lista(motivos.map(function (p) { return { nick: p.nick, total: p.pontos, motivo: p.motivo }; }), '', function (p) { return p.motivo; }));
        corpo.appendChild(f);
      }
      if (outros.length) {
        var d = el('sl-details');
        resumo(d, 'Não receberam, por outro motivo (' + outros.length + ')', 'fora');
        d.appendChild(lista(outros.map(function (p) { return { nick: p.nick, total: p.pontos, motivo: p.motivo }; }), '', function (p) { return p.motivo; }));
        corpo.appendChild(d);
      }
      corpo.appendChild(comoFazer('Regra e como fazer no fórum', [
        'Só Instrutor ativo com 3 pontos ou mais e abaixo da meta (6) recebe, e até 3 por pessoa. Quem saiu não recebe.',
        'A fila é: mais perto da meta primeiro, depois quem está há mais tempo na companhia. Ninguém passa da meta.',
        'Confira o banco acima, copie quem recebeu e avise na consulta dos Instrutores (o texto do post já soma os extras).'
      ]));
      return ex;
    }
    function aplica() {
      var n = Math.floor(Number(entrada.value));
      if (entrada.value === '' || !(n >= 0)) { anuncia('Digite um número de 0 para cima.'); return; }
      decisoes.banco = n;
      guardaDecisoes('INS', inicio, decisoes);
      var ex = desenha();
      anuncia('Banco com ' + n + (n === 1 ? ' ponto' : ' pontos') + '. Distribuídos: ' + ex.distribuidos + '. Sobraram: ' + ex.sobrou + '.');
    }
    entrada.addEventListener('change', aplica);
    volta.addEventListener('click', function () {
      delete decisoes.banco;
      guardaDecisoes('INS', inicio, decisoes);
      entrada.value = String(base.entrada.bancoExtras || 0);
      var ex = desenha();
      anuncia('Banco de volta ao valor do servidor. Distribuídos: ' + ex.distribuidos + '. Sobraram: ' + ex.sobrou + '.');
      entrada.focus();
    });
    desenha();
  }

  /* Destaques no DC: os campos do formulário da Central de Premiações prontos, com a conferência contra a consulta.
     Empate no corte vira caso: o ministro escolhe quem entra; a escolha fica no navegador, por semana. */
  function cartaoEmpate(emp, chave, refaz) {
    var c = el('section', 'b-cartao' + (emp.decidido ? '' : ' b-precisa'));
    c.appendChild(tituloSecao(emp.decidido ? 'Empate decidido' : 'Precisa de você: empate', 'balanca'));
    var plural = emp.vagas === 1 ? '1 vaga' : emp.vagas + ' vagas';
    c.appendChild(el('p', 'b-nota', emp.grupo.slice(0, -1).join(', ') + ' e ' + emp.grupo[emp.grupo.length - 1] + ' têm ' + emp.pontos + ' pontos para ' + plural + '. A Central não escolhe: confira a regra do setor e marque quem entra.'));
    if (emp.decidido) {
      var escolhidos = leLocal(chave, []);
      c.appendChild(el('p', 'b-linha-ok', 'Entra' + (escolhidos.length > 1 ? 'm' : '') + ': ' + escolhidos.join(' e ') + '.'));
      var troca = botaoComIcone('b-botao-sec', 'desfazer', 'Trocar a escolha');
      troca.addEventListener('click', function () { guardaLocal(chave, null); refaz(); });
      c.appendChild(troca);
      return c;
    }
    var fs = el('fieldset', 'b-escolha-empate');
    fs.appendChild(el('legend', 'b-so-leitor', 'Quem entra no formulário'));
    var tipo = emp.vagas === 1 ? 'radio' : 'checkbox';
    emp.grupo.forEach(function (n) {
      var l = el('label', 'b-marcar');
      var i = el('input');
      i.type = tipo;
      i.name = 'empate-dc';
      i.value = n;
      l.appendChild(i);
      l.appendChild(el('span', null, n));
      fs.appendChild(l);
    });
    c.appendChild(fs);
    var ok = botaoComIcone('b-botao', 'certo', 'Confirmar quem entra');
    var aviso = el('p', 'b-nota');
    aviso.setAttribute('role', 'status');
    ok.addEventListener('click', function () {
      var marc = [].slice.call(fs.querySelectorAll('input:checked')).map(function (i) { return i.value; });
      if (marc.length !== emp.vagas) { aviso.textContent = 'Marque ' + plural + '.'; aviso.className = 'b-nota b-erro'; return; }
      guardaLocal(chave, marc);
      refaz();
    });
    c.appendChild(ok);
    c.appendChild(aviso);
    return c;
  }

  function telaDestaques(raiz) {
    var base = estado.dados.ins;
    raiz.appendChild(semana(base.resultado));
    if (!base.entrada) {
      raiz.appendChild(vazio('aviso', 'O servidor ainda não mandou os registros', 'Publique a versão nova do script (Codigo.gs) e use Atualizar.'));
      return;
    }
    var decisoes = leDecisoes('INS', base.entrada.inicio);
    var chaveEmpate = 'empate-dc:' + base.entrada.inicio;
    var c = consultaComDecisoes('INS', base.entrada, decisoes), dc = destaquesParaDC(c.resultado, leLocal(chaveEmpate, null));
    var antes = destaquesParaDC(base.resultado).nicks;
    var estados = el('div', 'b-estado');
    var igual = dc.nicks.join('|') === antes.join('|');
    estados.appendChild(c.pendentes ? selo(c.pendentes + (c.pendentes === 1 ? ' caso sem decidir' : ' casos sem decidir'), 'obra') : selo('Consulta toda decidida', 'hoje'));
    estados.appendChild(dc.empate && !dc.empate.decidido ? selo('Empate para decidir', 'obra') : selo(dc.empate ? 'Empate decidido por você' : 'Os 2 primeiros batem com a consulta', 'hoje'));
    if (!igual) estados.appendChild(selo('Mudou com as suas decisões', 'obra'));
    raiz.appendChild(estados);
    if (c.pendentes) {
      raiz.appendChild(el('p', 'b-nota', 'Os nomes podem mudar até você decidir os casos da Consulta dos Instrutores.'));
      raiz.appendChild(botaoLink('#contabilidade/consulta-ins', 'Abrir a Consulta dos Instrutores', 'lista'));
    }
    if (!igual && antes.length === 2 && dc.nicks.length === 2) raiz.appendChild(el('p', 'b-nota', 'Antes das suas decisões eram ' + antes.join(' e ') + '. Agora são ' + dc.nicks.join(' e ') + '.'));
    if (dc.empate) raiz.appendChild(cartaoEmpate(dc.empate, chaveEmpate, function () { navegar(); }));
    if (dc.empate && !dc.empate.decidido) return;
    regiaoAnuncio(raiz);

    var campos = [['Início da semana', dataBr(dc.inicio)], ['Fim da semana', dataBr(dc.fim)]];
    dc.nicks.forEach(function (n, i) { campos.push(['Nick ' + (i + 1), n]); });
    var p = painelCorpo('Preencher a Central de Premiações', 'estrela');
    p.corpo.appendChild(passos([
      'Abra a Central de Premiações e clique em Postar.',
      'Tipo: Melhores da Semana das Companhias. Companhia: Instrutores.',
      'Cole cada campo e confira na aba da semana.'
    ]));
    p.corpo.appendChild(botaoLink(FORUM + 'h5-', 'Abrir a Central de Premiações', 'estrela', 'b-botao'));
    grupoPessoas(p.painel, 'Campos do formulário', campos.map(function (x) { return linhaCopiar(x[0], x[1]); }), { semConta: true, larga: true, tag: 'h3',
      nota: dc.empateNoTopo ? 'O 1º e o 2º têm os mesmos pontos (' + dc.totais[0] + '). Os dois entram; a ordem Nick 1 e Nick 2 saiu por nick.' : '',
      acao: botaoCopiar('os campos do formulário', function () { return campos.map(function (x) { return x[0] + ': ' + x[1]; }).join('\n'); }, 'Copiar tudo') });
    raiz.appendChild(p.painel);
    raiz.appendChild(cartaoRegistro('destaques', registroDaSemana(), { passo: true }));
  }

  /* Registro de Funções (t37295): uma resposta por função feita, com o link do post como prova. A lista de "Feito" fica no navegador. */
  var REGISTRO = [
    { id: 'consulta', icone: 'lista', nome: 'Consulta de Instrutores e Avaliadores', provas: [
      { id: 'ins', rotulo: 'Post dos Instrutores', padrao: FORUM + 't37489-' }, { id: 'av', rotulo: 'Post dos Avaliadores', padrao: FORUM + 't37491-' }] },
    { id: 'destaques', icone: 'estrela', nome: 'Destaque da Semana no DC', provas: [{ id: 'dc', rotulo: 'Aba da semana no DC', padrao: '' }] },
    { id: 'bots', icone: 'bot', nome: 'Atualização dos Bots', provas: [{ id: 'album', rotulo: 'Álbum com os prints dos bots', padrao: '' }] },
    { id: 'capacitadores', icone: 'pessoas', nome: 'Consulta de Capacitadores', dias: [1, 16], provas: [{ id: 'cap', rotulo: 'Post dos Capacitadores', padrao: FORUM + 't37492-' }] }
  ];

  /* Estado do registro da semana, guardado no navegador: { feito: {função: bool}, provas: {função:prova: link} }. */
  function registroDaSemana() {
    var res = estado.dados.ins.resultado, chave = 'registro:' + res.inicio;
    var g = leLocal(chave, null);
    if (!g || typeof g !== 'object') g = {};
    if (!g.feito) g.feito = {};
    if (!g.provas) g.provas = {};
    return { res: res, chave: chave, g: g, salva: function () { guardaLocal(chave, g); } };
  }
  function registroCai(f, res) { return !f.dias || semanaTemDia(res.inicio, res.fim, f.dias); }

  var URL_REGISTRO = FORUM + 't37295-';

  function faltaProva(f, campos) {
    var vistos = [];
    for (var i = 0; i < campos.length; i++) {
      var valor = campos[i].value.trim(), prova = f.provas[i];
      if (!valor || valor === prova.padrao) return 'Cole o link de “' + prova.rotulo + '”.';
      var url;
      try { url = new URL(valor); } catch (e) { url = null; }
      if (!url || !/^https?:$/.test(url.protocol) || /\s/.test(valor)) return 'Confira “' + prova.rotulo + '”. Use um link completo por campo.';
      if (vistos.indexOf(url.href) >= 0) return 'Os links estão repetidos. Confira os dois posts.';
      vistos.push(url.href);
    }
    return '';
  }

  /* Formulário de uma função no Registro de Funções (t37295): a prova, o envio pelo Google, marcar Feito e, fechado, o caminho à mão.
     O mesmo formulário é uma linha da tela Registro e o passo depois de postar na tela de cada função. Abre um por vez (regra 28):
     o "name" igual nos details faz o navegador fechar os outros. */
  function cartaoRegistro(idFuncao, reg, opcoes) {
    var op = opcoes || {}, f = REGISTRO.filter(function (x) { return x.id === idFuncao; })[0], g = reg.g;
    /* No passo do assistente a etapa já se chama "Registrar a função": o título do formulário diz qual. */
    var chama = op.passo && !op.aberto, titulo = chama ? 'Registrar a função' : f.nome, desenho = chama ? 'registro' : f.icone;
    if (!registroCai(f, reg.res)) {
      var fora = el('div', 'b-registro b-registro-fora' + (op.passo ? ' b-cartao' : ''));
      fora.setAttribute('data-registro', f.id);
      fora.appendChild(tituloSecao(titulo, desenho));
      fora.appendChild(el('p', 'b-nota', 'Só nos dias 01 e 16. Não cai na semana de ' + dataBr(reg.res.inicio) + ' a ' + dataBr(reg.res.fim) + '.'));
      return fora;
    }
    var c = el('details', 'b-registro' + (op.passo ? ' b-cartao b-passo' : ''));
    c.setAttribute('data-registro', f.id);
    c.setAttribute('name', 'formulario');
    c.open = !!op.aberto;
    var cab = el('summary'), feito = selo('Feito', 'hoje');
    cab.appendChild(tituloSecao(titulo, desenho));
    cab.appendChild(feito);
    c.appendChild(cab);
    if (op.passo) c.appendChild(el('p', 'b-nota', 'Depois de postar, mande a prova no Registro de Funções' + (chama ? ': ' + f.nome : '') + '.'));
    var campos = [], origem = el('div');
    c.appendChild(origem);
    f.provas.forEach(function (p) {
      var rot = el('label', 'b-campo-texto');
      rot.appendChild(el('span', 'b-linha-sub', p.rotulo));
      var inp = el('input');
      inp.type = 'text';
      var k = f.id + ':' + p.id;
      inp.value = g.provas[k] != null ? g.provas[k] : p.padrao;
      inp.placeholder = p.padrao ? '' : 'Cole o link aqui';
      inp.setAttribute('autocomplete', 'off');
      inp.addEventListener('change', function () { g.provas[k] = inp.value.trim(); reg.salva(); });
      rot.appendChild(inp);
      origem.appendChild(rot);
      campos.push(inp);
    });
    if (f.provas.some(function (p) { return p.padrao; })) c.appendChild(el('p', 'b-nota', 'Toque na data de cada post publicado. Copie o endereço e substitua o link do tópico aqui.'));
    function provaTexto() { return campos.map(function (i) { return i.value.trim(); }).filter(Boolean).join('\n'); }
    var painel = painelRegistro(f.id, {
      dentro: true,
      origem: origem,
      prova: function () { return provaTexto().replace(/\n/g, ' | '); },
      aviso: function () { return faltaProva(f, campos); }
    });
    if (painel) c.appendChild(painel);

    var marca = el('label', 'b-marcar b-marcar-feito'), caixa = el('input');
    caixa.type = 'checkbox';
    caixa.checked = !!g.feito[f.id];
    marca.appendChild(caixa);
    marca.appendChild(el('span', null, 'Feito'));
    c.appendChild(marca);
    c.appendChild(el('p', 'b-nota', 'Confira se os links são desta semana. Marque Feito só após a confirmação do formulário.'));

    var mao = comoFazer('Preencher à mão pelo fórum', [
      '"Copiar e abrir o Registro" copia a prova e abre o tópico do Registro de Funções.',
      'No tópico, clique no primeiro AQUI (postar a conclusão). Escolha Conclusão, Contabilidade e “' + f.nome + '”. Informe a data, cole a prova e envie.',
      'Espere "Sua resposta foi registrada". Volte e marque Feito.'
    ]);
    var acoes = el('div', 'b-post-acoes');
    var abre = botaoComIcone('b-botao-sec', 'externo', 'Copiar e abrir o Registro');
    var resposta = el('p', 'b-nota');
    resposta.setAttribute('role', 'status');
    abre.addEventListener('click', function () {
      var copiou = copiaTexto(provaTexto());
      var aba = window.open(URL_REGISTRO, '_blank');
      if (aba) aba.opener = null;
      copiou.then(function (ok) {
        resposta.textContent = ok ? (aba ? 'Prova copiada e tópico do Registro aberto. Clique no primeiro AQUI (postar a conclusão), escolha "' + f.nome + '", cole a prova e envie. Marque Feito só após a confirmação.' : 'Prova copiada. O navegador bloqueou a aba nova: abra o Registro de Funções no fórum.') : 'Não deu para copiar sozinho: use "Copiar a prova".';
        resposta.className = 'b-nota ' + (ok ? 'b-ok' : 'b-erro');
      });
    });
    acoes.appendChild(abre);
    acoes.appendChild(botaoCopiar('o nome da função ' + f.nome, function () { return f.nome; }, 'Copiar a função'));
    var copiar = botaoCopiar('a prova de ' + f.nome, provaTexto, 'Copiar a prova');
    acoes.appendChild(copiar);
    function confereProva() {
      var aviso = faltaProva(f, campos);
      abre.disabled = copiar.disabled = !!aviso;
      resposta.className = 'b-nota';
      resposta.textContent = aviso;
    }
    campos.forEach(function (campo) { campo.addEventListener('input', confereProva); });
    confereProva();
    mao.appendChild(acoes);
    mao.appendChild(resposta);
    var direto = botaoLink(URL_REGISTRO, 'Abrir o Registro sem copiar', 'externo');
    mao.appendChild(direto);
    c.appendChild(mao);

    function pinta() { c.classList.toggle('b-feito', !!g.feito[f.id]); feito.hidden = !g.feito[f.id]; }
    caixa.addEventListener('change', function () {
      g.feito[f.id] = caixa.checked;
      reg.salva();
      pinta();
      if (op.aoMudar) op.aoMudar();
      anuncia(f.nome + (caixa.checked ? ' marcada como feita.' : ' desmarcada.'));
    });
    pinta();
    return c;
  }

  /* Registro de Funções (t37295): um painel, uma linha por função. Abre na primeira que falta. O "Feito" fica no navegador. */
  function telaRegistro(raiz) {
    var reg = registroDaSemana(), res = reg.res;
    var daSemana = REGISTRO.filter(function (f) { return registroCai(f, res); });
    var primeira = daSemana.filter(function (f) { return !reg.g.feito[f.id]; })[0];
    raiz.appendChild(semana(res));
    regiaoAnuncio(raiz);
    var topo = el('div', 'b-estado');
    var resumo = el('span', 'b-resumo-registro');
    topo.appendChild(resumo);
    raiz.appendChild(topo);
    function atualizaResumo() {
      var n = daSemana.filter(function (f) { return !reg.g.feito[f.id]; }).length;
      resumo.textContent = '';
      resumo.appendChild(n ? selo('Falta ' + n + ' de ' + daSemana.length, 'obra') : selo('Tudo feito nesta semana', 'hoje'));
    }
    var painel = el('section', 'b-cartao b-registros');
    REGISTRO.forEach(function (f) { painel.appendChild(cartaoRegistro(f.id, reg, { aberto: f === primeira, aoMudar: atualizaResumo })); });
    raiz.appendChild(painel);
    atualizaResumo();
  }

  var TELAS = { ins: function (r) { telaConsulta(r, 'ins'); }, av: function (r) { telaConsulta(r, 'av'); }, extras: telaExtras, destaques: telaDestaques, bots: telaBots, registro: telaRegistro };
  /* Uma resposta por linha do RH ou por autor da Documentação. Nunca clicar em adicionar nem salvar. */
  function dadosParaRanking(linha) {
    var merito = ['Meta de Instrutor', 'Meta de Avaliador', 'Instrutor destaque', 'Avaliador destaque'];
    var negativas = ['Meta negativa de Instrutor', 'Meta negativa de Avaliador'];
    var contribuicoes = new Map([
      ['Projeto', 'Projeto aprovado (+15)'], ['Sugestão', 'Sugestão aprovada (+8)'],
      ['Alteração/Correção', 'Alteração/Correção aprovada (+3)']
    ]);
    if (!linha || !linha.nick) return null;
    if (Array.isArray(linha.ordens)) {
      var itens = linha.ordens.map(function (o) { return contribuicoes.get(o.tipo); });
      if (!itens.length || itens.some(function (i) { return !i; })) return null;
      return { nick: linha.nick, grupo: 'CONTRIBUIÇÃO', itens: itens, ordens: linha.ordens };
    }
    var cat = linha.categoria;
    if (merito.indexOf(cat) >= 0 && linha.modalidade === 'Pontuações por mérito') {
      return { nick: linha.nick, grupo: 'MÉRITO', itens: [cat + (merito.indexOf(cat) < 2 ? ' (+2)' : ' (+5)')] };
    }
    if (negativas.indexOf(cat) >= 0 && linha.modalidade === 'Pontuações negativas') {
      return { nick: linha.nick, grupo: 'NEGATIVA', itens: [cat + ' (-2)'] };
    }
    return null;
  }

  /* Avança uma vez por etapa, aguardando os controles visíveis do Ranking. Qualquer intervenção
     da pessoa interrompe o preenchimento para não mexer numa edição já iniciada. */
  function prepararRanking(quadro, dados, mes, data, status) {
    var etapa = 0, pagina, parado = false, fim = Date.now() + ESPERA_H385;
    var relogio = setInterval(avancar, 250);
    function parar(mensagem) {
      parado = true;
      clearInterval(relogio);
      if (mensagem) status.textContent = mensagem;
      if (pagina) {
        pagina.removeEventListener('pointerdown', assumir, true);
        pagina.removeEventListener('keydown', assumir, true);
        pagina.removeEventListener('input', edicaoManual, true);
        pagina.removeEventListener('change', edicaoManual, true);
      }
    }
    function edicaoManual(evento) { if (evento.isTrusted) assumir(); }
    function assumir() { parar('Você assumiu o preenchimento. Confira os campos antes de continuar.'); }
    function visivel(e) {
      return e && !e.disabled && e.getAttribute('aria-disabled') !== 'true' &&
        e.getClientRects().length && pagina.defaultView.getComputedStyle(e).visibility === 'visible';
    }
    function texto(e) { return e.innerText.trim().replace(/\s+/g, ' '); }
    function preencher(campo, valor) {
      if (parado || campo.value === valor) return;
      campo.value = valor;
      campo.dispatchEvent(new pagina.defaultView.Event('input', { bubbles: true }));
      campo.dispatchEvent(new pagina.defaultView.Event('change', { bubbles: true }));
    }
    function avancar() {
      if (parado) return;
      if (!quadro.isConnected) return parar();
      if (Date.now() > fim) return parar('O Ranking demorou a responder. Confira os campos ou copie o nick e abra em outra aba.');
      try {
        var doc = quadro.contentDocument;
        if (!doc || doc.location.href === 'about:blank') return;
        if (doc.location.origin !== location.origin || !/^\/h385-/.test(doc.location.pathname) || (pagina && doc !== pagina)) {
          return parar('A página mudou. Confira o Ranking manualmente.');
        }
        if (!pagina) {
          pagina = doc;
          pagina.addEventListener('pointerdown', assumir, true);
          pagina.addEventListener('keydown', assumir, true);
          pagina.addEventListener('input', edicaoManual, true);
          pagina.addEventListener('change', edicaoManual, true);
        }
        if (etapa === 0) {
          var aba = doc.querySelector('#tabFormulario');
          if (!visivel(aba) || texto(aba) !== 'Postar pontos') return;
          etapa++;
          aba.click();
          return;
        }
        var nome = doc.querySelector('#memberName');
        if (etapa === 1) {
          var referencia = doc.querySelector('#referenceMonth'), postagem = doc.querySelector('#postDate');
          if (!visivel(nome) || !visivel(referencia) || !visivel(postagem)) return;
          if (nome.value) return parar('Já há um membro no campo. Confira o formulário antes de continuar.');
          preencher(referencia, mes);
          preencher(postagem, data);
          etapa++;
          return;
        }
        if (etapa <= 5) {
          var botoes = Array.from(doc.querySelectorAll('.combo.csel .csel-btn')).filter(visivel);
          var indice = etapa <= 3 ? 0 : 1;
          if (botoes.length > 2) return parar('Há outros campos de seleção. Escolha os itens à mão.');
          var botao = botoes[indice];
          if (!botao) return;
          var esperado = indice ? dados.itens[0] : dados.grupo;
          var rotulo = texto(botao);
          if (rotulo === esperado) { etapa = indice ? 6 : 4; return; }
          if (!/^Selecione(?:\.\.\.|…)$/.test(rotulo)) return parar('Já existe uma seleção ou o campo mudou. Confira as opções à mão.');
          if (etapa % 2 === 0) {
            etapa++;
            botao.click();
            return;
          }
          var opcoes = Array.from(botao.closest('.combo.csel').querySelectorAll('.combo-opt[role="option"]')).filter(visivel);
          if (!opcoes.length) return;
          var certas = opcoes.filter(function (o) { return texto(o) === esperado; });
          if (certas.length !== 1) return parar('Não identifiquei uma única opção para ' + esperado + '. Confira e selecione à mão.');
          etapa++;
          certas[0].click();
          return;
        }
        if (!visivel(nome)) return;
        if (etapa === 6) {
          if (nome.value) return parar('O campo de membro mudou. Confira o nick antes de continuar.');
          etapa++;
          nome.focus();
          if (parado || nome.value) return parar('Confira o membro selecionado antes de continuar.');
          nome.value = dados.nick;
          nome.dispatchEvent(new pagina.defaultView.Event('input', { bubbles: true }));
          status.textContent = 'Procurando o membro. Se necessário, selecione o nick na lista.';
          return;
        }
        var caixa = nome.closest('.combo');
        var membros = caixa ? Array.from(caixa.querySelectorAll('.combo-opt[role="option"]')).filter(visivel) : [];
        if (!membros.length) return;
        if (membros.length !== 1 || texto(membros[0]) !== dados.nick || nome.value !== dados.nick) {
          return parar('Confira e selecione o membro na lista. A busca não identificou uma única opção exata.');
        }
        parar('Confira o membro, os itens e as datas. Adicione o que faltar e salve no Ranking.');
        membros[0].click();
      } catch (erro) { parar('Não foi possível preencher o Ranking. Confira os campos ou use a outra aba.'); }
    }
    return parar;
  }

  function painelRanking(linhas) {
    var opcoes = linhas.map(dadosParaRanking).filter(Boolean);
    if (!opcoes.length) return document.createDocumentFragment();
    var exemplo = PREVIA || !estado.dados || estado.dados.exemplo;
    var painel = el('details', 'b-cartao b-formulario');
    painel.setAttribute('name', 'formulario');
    painel.appendChild(el('summary', null, 'Postar pontos no Ranking Interno'));
    painel.appendChild(passos([
      'Escolha uma linha. Confira o mês de referência, a data da postagem e os pontos. Verifique se já lançou esta resposta.',
      'Abra o Ranking e aguarde o preenchimento. Confira o nick e toque em Adicionar membro uma única vez, se faltar.',
      'Confira o primeiro item. Use Adicionar item para cada item que faltar. Lance todas as ordens do mesmo autor na mesma postagem.',
      'Confira o total e toque em Salvar pontuação no Ranking. Só marque a linha após a confirmação. A Central não verifica o envio.'
    ]));
    function campo(rotulo, tipo, valor) {
      var label = el('label', 'b-campo-texto'), controle = el(tipo ? 'input' : 'select');
      if (tipo) { controle.type = tipo; controle.value = valor; }
      label.appendChild(el('span', null, rotulo));
      label.appendChild(controle);
      painel.appendChild(label);
      controle.addEventListener('change', revisar);
      if (tipo) controle.addEventListener('input', revisar);
      return controle;
    }
    var escolha = campo('Linha do Ranking');
    opcoes.forEach(function (dados, i) {
      var opcao = el('option', null, dados.nick + ' · ' + (dados.ordens ? dados.grupo : dados.itens[0]));
      opcao.value = String(i);
      escolha.appendChild(opcao);
    });
    var hoje = hojeIso();
    var mes = campo('Mês de referência', 'month', hoje.slice(0, 7));
    var data = campo('Data da postagem', 'date', hoje);
    var resumoRanking = el('div'), destino = el('div'), cancelar;
    painel.appendChild(resumoRanking);
    painel.appendChild(destino);
    function revisar() {
      if (cancelar) cancelar();
      cancelar = null;
      destino.textContent = '';
      resumoRanking.textContent = '';
      var dados = opcoes[Number(escolha.value)];
      if (!dados || !mes.value || !data.value || !mes.validity.valid || !data.validity.valid) {
        resumoRanking.appendChild(el('p', 'b-nota', 'Informe o mês e a data da postagem.'));
        return;
      }
      resumoRanking.appendChild(el('p', null, dados.nick + ' · ' + dados.grupo + ' · ' + mes.value + ' · ' + data.value));
      dados.itens.forEach(function (item, i) {
        resumoRanking.appendChild(el('p', 'b-nota', (dados.ordens ? 'Ordem ' + dados.ordens[i].ordem + ' · ' : '') + item));
      });
      if (exemplo) {
        resumoRanking.appendChild(el('p', 'b-nota', 'Simulação com dados fictícios. A prévia não abre o Ranking.'));
        return;
      }
      var confirmar = el('button', 'b-botao', 'Conferi os dados. Abrir e preencher o Ranking');
      confirmar.type = 'button';
      confirmar.addEventListener('click', function () {
        if (confirmar.disabled) return;
        confirmar.disabled = true;
        var fechar = el('button', 'b-botao-sec', 'Cancelar e fechar o Ranking');
        fechar.type = 'button';
        fechar.addEventListener('click', revisar);
        destino.appendChild(fechar);
        var status = el('p', 'b-nota', 'Abrindo o Ranking Interno. Aguarde antes de editar.');
        status.setAttribute('role', 'status');
        destino.appendChild(status);
        var quadro = el('iframe');
        quadro.title = 'Postar pontos no Ranking Interno';
        quadro.referrerPolicy = 'no-referrer';
        quadro.src = '/h385-';
        destino.appendChild(quadro);
        cancelar = prepararRanking(quadro, dados, mes.value, data.value, status);
      });
      if (location.origin === new URL(FORUM).origin) resumoRanking.appendChild(confirmar);
      resumoRanking.appendChild(botaoCopiar('o nick do Ranking', function () { return dados.nick; }, 'Copiar o nick'));
      resumoRanking.appendChild(botaoLink(FORUM + 'h385-', 'Abrir Ranking em outra aba', 'externo'));
    }
    revisar();
    return painel;
  }
  /* ---------- RH e Finanças: telas que leem a mesma consulta da Contabilidade (spec funcoes-dos-ministerios) ----------
     A conta mora no script/Consulta.gs (medalhasDaSemana, rankingDaSemana, medalhasLideranca, fiscalizacaoNegativos).
     A Central só lista: quem posta, manda MP e preenche o formulário é a pessoa escalada. */

  /* As duas consultas com as decisões deste navegador. Em outro navegador os casos aparecem como pendentes. */
  function consultasDecididas() {
    var r = {};
    ['ins', 'av'].forEach(function (t) {
      var b = estado.dados[t], T = t.toUpperCase();
      r[t] = b.entrada ? consultaComDecisoes(T, b.entrada, leDecisoes(T, b.entrada.inicio)) : { resultado: b.resultado, pendentes: 0 };
    });
    return r;
  }

  function avisoPendentes(raiz, c) {
    var n = c.ins.pendentes + c.av.pendentes;
    if (!n) return;
    raiz.appendChild(el('p', 'b-nota b-erro', 'A consulta tem ' + n + (n === 1 ? ' caso' : ' casos') + ' sem decisão neste navegador. ' +
      'Quem decide é a Contabilidade: confira os nomes com o post da consulta antes de enviar.'));
  }

  function sinal(n) { return (n > 0 ? '+' : '') + n; }

  /* Finanças, terça: nick e medalhas efetivas, um grupo por valor, para o Cofre de Medalhas. */
  function telaMedalhas(raiz) {
    var c = consultasDecididas(), lista = medalhasDaSemana(c.ins.resultado, c.av.resultado);
    raiz.appendChild(semana(c.ins.resultado));
    raiz.appendChild(el('p', 'b-tese', 'As medalhas saem da consulta da semana. Confira com o post e poste cada grupo no Cofre até terça às 23h59.'));
    avisoPendentes(raiz, c);
    regiaoAnuncio(raiz);
    if (!lista.length) { raiz.appendChild(vazio('info', 'Ninguém recebe medalha nesta semana', 'A consulta não tem positivo nem negativo.')); return; }
    var grupos = [], porChave = {};
    lista.forEach(function (x) {
      var k = x.cargo + ':' + x.medalhas;
      if (!porChave[k]) { porChave[k] = { cargo: x.cargo, medalhas: x.medalhas, itens: [] }; grupos.push(porChave[k]); }
      porChave[k].itens.push(x);
    });
    grupos.sort(function (a, b) { return (a.cargo === b.cargo ? 0 : a.cargo === 'Instrutor' ? -1 : 1) || b.medalhas - a.medalhas; });
    var painel = painelPessoas(resumoMedalhas(lista), botaoCopiar('a lista com nick e medalhas', function () { return nicksComMedalhas(lista); }, 'Copiar tudo'));
    grupos.forEach(function (g) {
      grupoPessoas(painel, (g.cargo === 'Instrutor' ? 'Instrutores' : 'Avaliadores') + ' ' + sinal(g.medalhas), g.itens.map(function (x) {
        return linhaPessoa({ nick: x.nick, valor: x.faixa + ', ' + x.total + (x.total === 1 ? ' ponto' : ' pontos'), apoio: true });
      }), {
        alerta: g.medalhas < 0,
        acao: botaoCopiar('os nicks: ' + (g.cargo === 'Instrutor' ? 'Instrutores' : 'Avaliadores') + ' com ' + sinal(g.medalhas), function () { return nicksEmLinhas(g.itens); }, 'Copiar nicks')
      });
    });
    raiz.appendChild(painel);
  }

  /* Finanças, terça: Ministros e Estagiários escalados no mês recebem +15 pela meta; quem não cumpriu leva -15.
     O ministro só marca quem não cumpriu; a lista e o valor saem prontos (Regimento, cap. IV, arts. 2º e 3º). */
  function telaMedalhasMinisterio(raiz) {
    var equipe = (estado.dados.equipe && estado.dados.equipe.ministerio) || [];
    raiz.appendChild(el('p', 'b-tese', 'Quem está escalado no mês recebe 15 medalhas efetivas pela meta da semana. Marque só quem não cumpriu: vira -15. Poste até terça às 23h59.'));
    regiaoAnuncio(raiz);
    if (!equipe.length) { raiz.appendChild(vazio('info', 'Ninguém escalado', 'A escala do mês não trouxe Ministro nem Estagiário.')); return; }
    var marcados = {};
    var placar = el('p', 'b-pessoas-resumo');
    placar.setAttribute('role', 'status');
    function lista() { return medalhasMinisterio(equipe, Object.keys(marcados).filter(function (n) { return marcados[n]; })); }
    function atualiza() {
      var l = lista(), pos = l.filter(function (x) { return x.medalhas > 0; }).length;
      placar.textContent = pos + ' com +15\u00a0· ' + (l.length - pos) + ' com -15';
    }
    var painel = painelPessoas(placar, botaoCopiar('a lista com nick e medalhas', function () { return nicksComMedalhas(lista()); }, 'Copiar tudo'));
    grupoPessoas(painel, 'Escala do mês', equipe.map(function (p) {
      var cx = el('input'), valor = el('span', 'b-pessoa-valor', '+15');
      cx.type = 'checkbox';
      cx.addEventListener('change', function () {
        marcados[p.nick] = cx.checked;
        valor.textContent = cx.checked ? '-15' : '+15';
        valor.classList.toggle('b-erro', cx.checked);
        atualiza();
      });
      var li = linhaPessoa({ nick: p.nick, caixa: cx, valor: valor, sub: p.cargo + ' · ' + p.ministerios.map(function (id) { var m = ministerio(id); return m ? m.nome : id; }).join(', ') });
      perfilDoSystem(li, p.nick, '', 'Perfil');
      return li;
    }));
    atualiza();
    var barra = el('div', 'b-post-acoes b-pessoas-pe');
    [15, -15].forEach(function (v) {
      barra.appendChild(botaoCopiar('os nicks com ' + sinal(v), function () { return nicksEmLinhas(lista().filter(function (x) { return x.medalhas === v; })); }, 'Copiar os ' + sinal(v)));
    });
    painel.appendChild(barra);
    raiz.appendChild(painel);
    raiz.appendChild(el('p', 'b-nota', 'A meta do Ministro e do Estagiário é mensal e administrativa: quem confere se foi cumprida é você, com o que o manual pede.'));
  }

  /* Com a equipe do servidor: um campo de licença por Líder e Vice-Líder, medalhas já calculadas, lista pronta para o Cofre. */
  function telaLiderancaPorPessoa(raiz, membros, diasMes, nomeMes) {
    var licencas = {};
    function medalhas(m) { return medalhasLideranca(licencas[m.nick] || 0, diasMes); }
    var painel = painelPessoas('Mês de referência: ' + nomeMes + ' (' + diasMes + ' dias)', botaoCopiar('a lista com nick e medalhas', function () { return membros.map(function (m) { return m.nick + '\t' + medalhas(m).medalhas; }).join('\n'); }, 'Copiar tudo'));
    grupoPessoas(painel, 'Dias de licença', membros.map(function (m) {
      var campo = el('input'), valor = el('span', 'b-pessoa-valor'), conta = el('span', 'b-linha-sub');
      campo.type = 'number'; campo.min = '0'; campo.max = String(diasMes); campo.inputMode = 'numeric'; campo.value = '0';
      campo.setAttribute('aria-label', 'Dias de licença de ' + m.nick);
      function calcula() {
        licencas[m.nick] = campo.value;
        var r = medalhas(m);
        valor.textContent = r.medalhas + ' medalhas';
        conta.textContent = m.cargo + (r.ativos === diasMes ? '' : ' · 65 × ' + r.ativos + ' ÷ ' + diasMes + ' = ' + String(r.exato).replace('.', ','));
      }
      campo.addEventListener('input', calcula);
      calcula();
      return linhaPessoa({ nick: m.nick, sub: conta, valor: campo, acao: valor });
    }), { larga: true, nota: 'Informe só os dias de licença; a regra de 3 sai pronta, no inteiro mais perto.' });
    raiz.appendChild(painel);
    regiaoAnuncio(raiz);
    raiz.appendChild(el('p', 'b-nota', 'Subgrupos: na planilha de controle, aba Total, ninguém passa de 30 medalhas temporárias somando os grupos internos. Prazo da liderança: dia 03 às 23h59.'));
  }

  /* Finanças, dia 02: 65 medalhas por mês para cada membro da liderança; com licença, regra de 3. */
  function telaLideranca(raiz) {
    var hoje = agoraRef(), ref = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1, 12);
    var diasMes = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 12).getDate();
    var nomeMes = ref.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    raiz.appendChild(el('p', 'b-tese', 'Cada membro da liderança recebe 65 medalhas efetivas por mês. Quem tirou licença recebe pelos dias ativos.'));
    var membros = (estado.dados && estado.dados.equipe && estado.dados.equipe.lideranca) || [];
    if (membros.length) { telaLiderancaPorPessoa(raiz, membros, diasMes, nomeMes); return; }
    var f = el('form', 'b-cartao');
    f.noValidate = true;
    f.appendChild(tituloSecao('Mês de referência: ' + nomeMes + ' (' + diasMes + ' dias)', 'calendario'));
    var rot = el('label', 'b-campo-texto');
    rot.appendChild(el('span', null, 'Dias de licença no mês'));
    var entrada = el('input');
    entrada.type = 'number';
    entrada.min = '0';
    entrada.max = String(diasMes);
    entrada.inputMode = 'numeric';
    entrada.value = '0';
    rot.appendChild(entrada);
    f.appendChild(rot);
    var saida = el('p', 'b-campo-valor');
    saida.setAttribute('role', 'status');
    saida.id = 'lideranca-conta';
    entrada.setAttribute('aria-describedby', 'lideranca-conta');
    f.appendChild(saida);
    var nota = el('p', 'b-nota');
    f.appendChild(nota);
    function conta() {
      var r = medalhasLideranca(entrada.value, diasMes);
      saida.textContent = r.medalhas + ' medalhas efetivas';
      nota.textContent = r.ativos === diasMes ? 'Sem licença: as 65 inteiras.' :
        '65 × ' + r.ativos + ' dias ativos ÷ ' + diasMes + ' = ' + String(r.exato).replace('.', ',') + ', arredondado para ' + r.medalhas + '. O manual não diz como arredondar: confira com a liderança se der fração.';
    }
    entrada.addEventListener('input', conta);
    f.addEventListener('submit', function (e) { e.preventDefault(); });
    conta();
    raiz.appendChild(f);
    regiaoAnuncio(raiz);
    var barra = el('div', 'b-post-acoes');
    barra.appendChild(botaoCopiar('o número de medalhas', function () { return String(medalhasLideranca(entrada.value, diasMes).medalhas); }, 'Copiar o número'));
    raiz.appendChild(barra);
    raiz.appendChild(el('p', 'b-nota', 'Subgrupos: na planilha de controle, aba Total, ninguém passa de 30 medalhas temporárias somando os grupos internos. Prazo da liderança: dia 03 às 23h59.'));
  }

  /* RH, segunda: uma linha por nick e categoria, na ordem do formulário, com a marca de enviado deste navegador. */
  function telaRanking(raiz) {
    var c = consultasDecididas(), linhas = rankingDaSemana(c.ins.resultado, c.av.resultado);
    var chave = 'ranking:' + c.ins.resultado.inicio, feitos = leLocal(chave, {}) || {};
    raiz.appendChild(semana(c.ins.resultado));
    raiz.appendChild(el('p', 'b-tese', 'No Ranking Interno, escolha “Postar pontos”. Confira o nick, a categoria e a modalidade. Marque a linha só depois de confirmar a postagem.'));
    avisoPendentes(raiz, c);
    if (linhas.length && typeof painelRanking === 'function') raiz.appendChild(painelRanking(linhas));
    var placar = el('p', 'b-pessoas-resumo');
    placar.setAttribute('role', 'status');
    function atualiza() {
      var n = linhas.filter(function (l) { return feitos[l.categoria + ':' + l.nick]; }).length;
      placar.textContent = n + ' de ' + linhas.length + ' enviados.';
    }
    regiaoAnuncio(raiz);
    var porCat = {}, ordem = [];
    linhas.forEach(function (l) { if (!porCat[l.categoria]) { porCat[l.categoria] = []; ordem.push(l.categoria); } porCat[l.categoria].push(l); });
    if (!linhas.length) raiz.appendChild(vazio('info', 'Nada para enviar nesta semana', 'A consulta não tem positivo nem negativo.'));
    else {
      var painel = painelPessoas(placar);
      ordem.forEach(function (cat) {
        grupoPessoas(painel, cat, porCat[cat].map(function (l) {
          var k = l.categoria + ':' + l.nick, caixa = el('input');
          caixa.type = 'checkbox';
          caixa.checked = !!feitos[k];
          caixa.addEventListener('change', function () {
            if (caixa.checked) feitos[k] = true; else delete feitos[k];
            guardaLocal(chave, feitos);
            atualiza();
          });
          return linhaPessoa({ nick: l.nick, caixa: caixa, acao: botaoCopiar('o nick ' + l.nick, function () { return l.nick; }) });
        }), { nota: porCat[cat][0].modalidade });
      });
      raiz.appendChild(painel);
    }
    atualiza();
    raiz.appendChild(el('p', 'b-nota', 'Fora desta lista: Meta de Capacitador e Capacitador destaque (saem da consulta dos Capacitadores) e Promoção na companhia (pelos promovidos do domingo). Prazo: até segunda.'));
  }

  /* Posts de desempenho do fórum (t37489 e t37491): a última página e a anterior, lidas como texto. Só GET. */
  var TOPICO_DESEMPENHO = { INS: 37489, AV: 37491 };
  function textoDoHtml(html) { var d = new DOMParser().parseFromString(html, 'text/html'); return { doc: d, texto: d.body ? d.body.textContent : '' }; }
  function lerPagina(caminho) {
    return fetch(caminho, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); });
  }
  function lerDesempenho(tipo) {
    var t = TOPICO_DESEMPENHO[tipo], prefixo = '/t' + t;
    return lerPagina(prefixo + '-').then(function (html) {
      var p = textoDoHtml(html), maior = 0;
      [].slice.call(p.doc.querySelectorAll('a[href*="' + prefixo + 'p"]')).forEach(function (a) {
        var m = (a.getAttribute('href') || '').match(new RegExp(prefixo + 'p(\\d+)'));
        if (m && +m[1] > maior) maior = +m[1];
      });
      var pedidos = [maior ? lerPagina(prefixo + 'p' + maior + '-') : Promise.resolve(html)];
      if (maior) pedidos.push(maior - 10 > 0 ? lerPagina(prefixo + 'p' + (maior - 10) + '-') : Promise.resolve(html));
      return Promise.all(pedidos);
    }).then(function (paginas) {
      var vistos = {}, posts = [];
      paginas.forEach(function (h) { postsDeDesempenho(textoDoHtml(h).texto).forEach(function (x) { if (!vistos[x.inicio]) { vistos[x.inicio] = true; posts.push(x); } }); });
      return posts;
    });
  }

  /* RH, terça: negativos da semana e quem repete nos 30 dias, com o que o manual manda fazer. */
  function telaNegativos(raiz) {
    var c = consultasDecididas(), res = { INS: c.ins.resultado, AV: c.av.resultado };
    raiz.appendChild(semana(res.INS));
    raiz.appendChild(el('p', 'b-tese', 'Os negativos da semana e quem já ficou negativo nas quatro semanas antes, lidos nos posts de desempenho.'));
    avisoPendentes(raiz, c);
    var lugar = el('div');
    lugar.appendChild(el('p', 'b-vazio', 'Lendo os posts de desempenho no fórum.'));
    raiz.appendChild(lugar);
    var exemplo = estado.dados.exemplo && estado.dados.postsDesempenho;
    var leitura = exemplo ? Promise.resolve([estado.dados.postsDesempenho.INS || [], estado.dados.postsDesempenho.AV || []])
      : Promise.all([lerDesempenho('INS'), lerDesempenho('AV')]);
    leitura.then(function (p) { mostra(p[0], p[1], ''); }, function () { mostra([], [], 'Não deu para ler os posts de desempenho do fórum. A reincidência fica sem conferir: use a busca (F3) nos posts.'); });

    function mostra(postsIns, postsAv, erro) {
      lugar.textContent = '';
      var f = fiscalizacaoNegativos(res.INS, res.AV, postsIns, postsAv);
      if (erro) lugar.appendChild(el('p', 'b-nota b-erro', erro));
      else {
        var faltam = f.faltam.INS.map(function (d) { return 'Instrutores ' + dataBr(d).substring(0, 5); }).concat(f.faltam.AV.map(function (d) { return 'Avaliadores ' + dataBr(d).substring(0, 5); }));
        lugar.appendChild(el('p', 'b-nota' + (faltam.length ? ' b-erro' : ''), faltam.length
          ? 'Não achei o post destas semanas: ' + faltam.join(', ') + '. Confira essas pela busca (F3) antes de punir.'
          : 'As quatro semanas anteriores foram lidas nos dois tópicos.'));
      }
      if (!f.pessoas.length) { lugar.appendChild(vazio('info', 'Ninguém negativo nesta semana', 'Nada para fiscalizar.')); return; }
      var grupos = [], porChave = {};
      f.pessoas.forEach(function (x) {
        var titulo = x.reincidente ? 'Reincidentes: ' + (x.cargo === 'Instrutor' ? 'Instrutores' : 'Avaliadores') : 'Primeira vez', k = titulo + '|' + x.acao;
        if (!porChave[k]) { porChave[k] = { titulo: titulo, acao: x.acao, reincidente: x.reincidente, itens: [] }; grupos.push(porChave[k]); }
        porChave[k].itens.push(x);
      });
      var painel = painelPessoas(f.pessoas.length + (f.pessoas.length === 1 ? ' negativo' : ' negativos') + ' na semana');
      grupos.forEach(function (g) {
        grupoPessoas(painel, g.titulo, g.itens.map(function (x) {
          return linhaPessoa({
            nick: x.nick,
            sub: x.cargo + ', ' + x.total + (x.total === 1 ? ' ponto' : ' pontos') +
              (x.antes.length ? '. Negativo também na semana de ' + x.antes.map(function (d) { return dataBr(d).substring(0, 5); }).join(', ') : ''),
            acao: botaoCopiar('o nick ' + x.nick, function () { return x.nick; })
          });
        }), { nota: g.acao, alerta: g.reincidente });
      });
      lugar.appendChild(painel);
      lugar.appendChild(el('p', 'b-nota', 'A punição vai nos Requerimentos e a MP sai em até 24 horas depois do requerimento. Modelos na Central de Notificações.'));
    }
  }

  /* Exportar a semana (tarefa 8 de ministerios, decisão 8 de 13/12): o CSV da lista da semana do ministério, para Ministro e
     liderança. Só junta o que as telas já mostram, com as decisões deste navegador; baixa ou copia, não grava nada. */
  function baixaCsv(arquivo, texto) {
    var url = URL.createObjectURL(new Blob(['\uFEFF' + texto], { type: 'text/csv;charset=utf-8' }));
    var a = el('a');
    a.href = url;
    a.download = arquivo;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function grupoExportar(m) {
    var u = estado.usuario;
    if (!u || (u.papel !== 'lideranca' && u.papel !== 'ministro') || !estado.dados || !estado.dados.ins || !estado.dados.av) return null;
    var c, csv;
    try { c = consultasDecididas(); csv = csvDaSemana(m.id, c.ins.resultado, c.av.resultado); } catch (e) { return null; }
    if (!csv) return null;
    var s = grupoInicio('exportar', 'Exportar a semana', [], '', csv.linhas + (csv.linhas === 1 ? ' linha' : ' linhas'));
    s.classList.add('b-exporta');
    avisoPendentes(s, c);
    var barra = el('div', 'b-post-acoes');
    var baixar = botaoComIcone('b-botao-sec', 'baixar', 'Baixar a lista');
    baixar.setAttribute('aria-label', 'Baixar a lista da semana de ' + m.nome);
    baixar.addEventListener('click', function () { baixaCsv(csv.arquivo, csv.csv); anuncia('CSV baixado: ' + csv.arquivo + '.'); });
    barra.appendChild(baixar);
    barra.appendChild(botaoCopiar('a lista da semana', function () { return csv.csv; }, 'Copiar a lista'));
    s.appendChild(barra);
    s.appendChild(comoFazer('Como usar a lista', [
      'Toque em “Baixar a lista” e abra o arquivo em um editor de planilhas. Se pedir um separador, escolha vírgula.',
      'Para levar o texto inteiro, use “Copiar a lista”. No celular, mantenha o campo de destino pressionado e escolha “Colar”.',
      'Confira os títulos das colunas e a quantidade de linhas antes de enviar. Se o formulário pedir um campo por vez, copie cada valor na tela da função.'
    ]));
    return s;
  }

  /* Finanças: conferência da semana (spec financas-saidas-e-medalhas, tarefa 9). Só as listas que saem da consulta (INS e AV,
     Capacitadores): Ministério, projetos e saídas dependem de marca ou leitura própria e ficam nas telas delas. */
  function telaConferencia(raiz) {
    var c = consultasDecididas(), listas = { 'INS e AV': medalhasDaSemana(c.ins.resultado, c.av.resultado) };
    var cap = typeof consultaCapSalva === 'function' ? consultaCapSalva() : null;
    if (cap) listas['Capacitadores'] = medalhasCap(cap.resultado);
    raiz.appendChild(semana(c.ins.resultado));
    raiz.appendChild(el('p', 'b-tese', 'Soma por nick as medalhas da consulta. Ministério, projetos e saídas ficam nas telas delas: aqui só entra o que sai da consulta.'));
    avisoPendentes(raiz, c);
    regiaoAnuncio(raiz);
    if (!cap) raiz.appendChild(el('p', 'b-nota', 'Sem a consulta dos Capacitadores: a conferência traz só Instrutores e Avaliadores.'));
    else {
      raiz.appendChild(el('p', 'b-nota', 'Inclui as medalhas dos Capacitadores da última quinzena fechada: confira que ainda não foram postadas no Cofre.'));
      raiz.appendChild(quinzena(cap.resultado));
      if (cap.pendentes) raiz.appendChild(el('p', 'b-nota b-erro', 'A consulta dos Capacitadores tem ' + cap.pendentes + (cap.pendentes === 1 ? ' caso' : ' casos') + ' sem decisão: os totais são provisórios. Termine na Consulta dos Capacitadores antes de postar.'));
    }
    var r = conferenciaFinancas(listas);
    if (!r.pessoas.length) { raiz.appendChild(vazio('info', 'Nada para conferir', 'A consulta não trouxe medalhas.')); return; }
    var repetidos = r.pessoas.filter(function (p) { return r.emMaisDeUma.indexOf(p.nick) >= 0; });
    var painel = painelPessoas(resumoMedalhas([{ medalhas: r.positivo }, { medalhas: r.negativo }], r.pessoas.length), botaoCopiar('o total por nick', function () { return r.pessoas.map(function (p) { return p.nick + '\t' + sinal(p.total); }).join('\n'); }, 'Copiar tudo'));
    function linha(p) {
      return linhaPessoa({ nick: p.nick, valor: sinal(p.total), sub: p.itens.length > 1 ? p.itens.map(function (i) { return i.lista + ' ' + sinal(i.medalhas); }).join(', ') : '' });
    }
    if (repetidos.length) grupoPessoas(painel, 'Em mais de uma lista, confira', repetidos.map(linha), { alerta: true });
    Object.keys(listas).forEach(function (nome) {
      var so = r.pessoas.filter(function (p) { return repetidos.indexOf(p) < 0 && p.itens[0].lista === nome; });
      if (so.length) grupoPessoas(painel, nome, so.map(linha));
    });
    raiz.appendChild(painel);
  }

  TELAS.medalhas = telaMedalhas;
  TELAS.conferencia = telaConferencia;
  TELAS.lideranca = telaLideranca;
  TELAS['medalhas-min'] = telaMedalhasMinisterio;
  TELAS.ranking = telaRanking;
  TELAS.negativos = telaNegativos;
  /* ---------- Contabilidade, dias 01 e 16: consulta quinzenal dos Capacitadores (spec 2026-12-13-consulta-capacitadores) ----------
     A conta mora no script/Consulta.gs (consultaCapComDecisoes). A tela usa os mesmos 4 passos da consulta dos INS:
     conferir os casos, conferir os números, postar e registrar. As decisões ficam neste navegador, por quinzena. */

  /* A consulta da quinzena com as decisões guardadas neste navegador (a tela de Bots usa para o bot do corredor). */
  function consultaCapSalva() {
    var base = estado.dados && estado.dados.cap;
    if (!base || base.erro || !base.entrada) return null;
    return consultaCapComDecisoes(base.entrada, leDecisoes('CAP', base.entrada.inicio));
  }

  function quinzena(res) { return el('p', 'b-semana', 'Quinzena de ' + dataBr(res.inicio) + ' a ' + dataBr(res.fim)); }

  function detalheCap(p) {
    var t = p.capacitacoes + (p.capacitacoes === 1 ? ' capacitação' : ' capacitações') + ' | ' + p.cfsd + ' CFSd';
    if (p.cfsdAulas > p.cfsd) t += ' (' + p.cfsdAulas + ' aula' + (p.cfsdAulas === 1 ? '' : 's') + ' de CFSd não contam: abaixo do mínimo)';
    if (p.motivo) t = p.motivo + ': ' + t;
    if (p.licenca) t += ' | licença desde ' + dataBr(p.licenca.inicio).substring(0, 5);
    if (p.reincidencia) t += ' | 2ª falha em 45 dias';
    return t;
  }

  /* A meta usada fica sempre à vista: vem da aba Regras, nunca de número fixo. */
  function cartaoRegras(rg) {
    var c = el('section', 'b-cartao');
    c.appendChild(tituloSecao('Regras usadas', 'manual'));
    var ul = el('ul', 'b-lista');
    [['Meta (capacitações)', rg.meta], ['CFSd conta a partir de (capacitações)', rg.cfsdMinimo], ['Medalhas da meta', rg.medalhas]].forEach(function (x) {
      var li = el('li');
      li.appendChild(el('span', null, x[0]));
      li.appendChild(el('span', 'b-pts', String(x[1])));
      ul.appendChild(li);
    });
    c.appendChild(ul);
    c.appendChild(el('p', 'b-nota', 'Vêm da aba Regras da planilha dos Capacitadores. A Central só lê: para mudar a meta, quem tem acesso muda a célula lá.'));
    c.appendChild(el('p', 'b-nota', 'A licença vem da listagem de hoje. Quem já voltou pode aparecer como negativo: confira.'));
    return c;
  }

  var TITULO_CASO_CAP = {
    ajuste: function (i) { return '"' + i.escrito + '" é ' + i.nick + '?'; },
    atencao: function (i) { return i.nick + ', ' + dataBr(i.data).substring(0, 5) + ': vale ' + i.unidades; },
    semdono: function (i) { return '"' + i.escrito + '" não é Capacitador'; },
    tipo: function (i) { return i.escrito + ', ' + dataBr(i.data).substring(0, 5) + ': "' + i.capacitacao + '"'; },
    sobra: function (i) { return i.nick + ', ' + dataBr(i.data).substring(0, 5) + ': ' + i.unidades + ' fora da meta'; },
    promocao: function (i) { return i.nick + ': promoção em risco'; },
    reincidencia: function (i) { return i.nick + ': 2ª falha em 45 dias'; },
    semregistro: function (i) { return i.nick + ': promovido sem registro'; }
  };
  /* O que vale para o tipo inteiro fica em cima do grupo; o texto do script perde só o pedaço que o título já diz. */
  var GRUPOS_CASO_CAP = [
    { id: 'ajuste', tipos: ['ajuste'], icone: 'pessoas', titulo: 'Nick escrito diferente', nota: 'Não bate com a listagem. A Central contou para o nick parecido.' },
    { id: 'semdono', tipos: ['semdono'], icone: 'aviso', titulo: 'Não é Capacitador', nota: 'Fora da conta dos Capacitadores, mas entra no total da quinzena.' },
    { id: 'lideranca', tipos: ['reincidencia', 'promocao', 'semregistro'], icone: 'escudo', titulo: 'Para levar à liderança', nota: 'A Central só avisa.' },
    { id: 'registro', tipos: ['atencao', 'tipo', 'sobra'], icone: 'info', titulo: 'Registro que conta diferente', nota: 'A conta já está assim. Confira.' }
  ];
  function textoCasoCap(i) {
    if (i.tipo === 'ajuste') return i.como === 'maiuscula' ? 'Só a maiúscula muda' : 'Parece erro de digitação';
    if (i.tipo === 'semdono') return dataBr(i.data).substring(0, 5) + ', vale ' + i.unidades + (i.candidatos && i.candidatos.length ? ', parecido com ' + i.candidatos.join(', ') : '');
    if (i.tipo === 'tipo') return 'Só existem a básica e a avançada. Fica fora da conta e do total.';
    var t = i.texto.replace(/ A Central só avisa; leve à liderança\.$/, '').replace(/^2ª falha em 45 dias: /, '').replace(/^Sessão sem aprovado: vale 0\.$/, 'Sessão sem aprovado.');
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  var ROTULO_ACAO_CAP = { visto: 'Conferi', dele: 'Conta para ele', nao: 'Não conta' };

  function blocoCasosCap(c, decide, desfaz) {
    return painelCasos(c.itens, {
      vazio: 'Nenhum caso para conferir nesta quinzena.',
      pronto: 'Você conferiu todos os casos.',
      nota: 'A Central já fez a conta. Confira estes casos antes do post.',
      casos: function (pend) {
        return gruposCasos(pend, GRUPOS_CASO_CAP, function (i) {
          var titulo = TITULO_CASO_CAP[i.tipo](i);
          return { titulo: titulo, sub: textoCasoCap(i), acoes: i.acoes.map(function (a, k) {
            return botaoCaso(ROTULO_ACAO_CAP[a], titulo, k ? false : 'sim', function () { decide(i, a); });
          }) };
        });
      },
      feitos: 'Já conferido', texto: function (i) { return (i.tipo === 'ajuste' ? '"' + i.escrito + '" (parecido com ' + i.nick + ')' : TITULO_CASO_CAP[i.tipo](i)) + ': ' + ROTULO_ACAO_CAP[i.decisao.acao].toLowerCase(); }, desfaz: desfaz
    });
  }

  /* Prejudicado na meta (cap. VI, art. 1º, II): não há dado para isso, o ministro marca. Só os negativos aparecem. */
  function cartaoPrejudicados(c, marca) {
    var negs = c.resultado.faixas.Negativo.concat(c.resultado.faixas.Casos.filter(function (p) { return p.motivo === 'Prejudicado na meta'; }));
    if (!negs.length) return null;
    var sec = el('section', 'b-cartao');
    sec.appendChild(tituloSecao('Algum negativo foi prejudicado?', 'info'));
    sec.appendChild(el('p', 'b-nota', 'O Regimento isenta quem foi prejudicado, e a Central não sabe quem foi. Marque só quem foi: ele vai para Casos especiais.'));
    var fs = el('fieldset', 'b-escolha-empate');
    fs.appendChild(el('legend', 'b-so-leitor', 'Prejudicados na meta'));
    var marcados = (c.entrada.prejudicados || []).map(function (n) { return n.toLowerCase(); });
    negs.forEach(function (p) {
      var l = el('label', 'b-marcar'), i = el('input');
      i.type = 'checkbox';
      i.checked = marcados.indexOf(p.nick.toLowerCase()) >= 0;
      i.addEventListener('change', function () { marca(p.nick, i.checked); });
      l.appendChild(i);
      l.appendChild(el('span', null, p.nick + ' (' + p.capacitacoes + (p.capacitacoes === 1 ? ' capacitação)' : ' capacitações)')));
      fs.appendChild(l);
    });
    sec.appendChild(fs);
    return sec;
  }

  function telaCapacitadores(raiz) {
    var base = estado.dados && estado.dados.cap;
    if (!base || base.erro || !base.entrada) {
      raiz.appendChild(vazio('aviso', 'Sem a consulta dos Capacitadores', base && base.erro ? base.erro : 'O servidor não mandou a quinzena. Toque em Atualizar; se continuar, avise a liderança.'));
      return;
    }
    raiz.appendChild(quinzena(base.entrada));
    var inicio = base.entrada.inicio, decisoes = leDecisoes('CAP', inicio);
    if (!decisoes.itens) decisoes.itens = {};
    regiaoAnuncio(raiz);
    var corpo = el('div', 'b-ferramenta');
    raiz.appendChild(corpo);
    var chavePasso = 'passo:CAP:' + inicio;
    var passo = Math.min(PASSOS.length - 1, Math.max(0, +leLocal(chavePasso, 0) || 0));
    function guarda() { guardaDecisoes('CAP', inicio, decisoes); }
    function vaiPara(n) {
      passo = n;
      guardaLocal(chavePasso, n);
      desenha();
      var h = corpo.querySelector('#titulo-passo');
      if (h) h.focus();
      anuncia('Passo ' + (n + 1) + ' de ' + PASSOS.length + ': ' + PASSOS[n].titulo + '.');
    }
    function decide(i, a) {
      decisoes.itens[i.chave] = { acao: a };
      guarda();
      var c = desenha();
      anuncia(ROTULO_ACAO_CAP[a] + '. ' + (c.pendentes ? 'Faltam ' + c.pendentes + '.' : 'Nada pendente.'));
      var h = corpo.querySelector('#titulo-precisa');
      if (h) h.focus();
    }
    function desfaz(i) {
      delete decisoes.itens[i.chave];
      guarda();
      desenha();
      anuncia('Desfeito. O caso voltou para "Precisa de você".');
      focaCaso(corpo, i.chave, 'button');
    }
    function marca(nick, sim) {
      var l = (decisoes.prejudicados || []).filter(function (n) { return n.toLowerCase() !== nick.toLowerCase(); });
      if (sim) l.push(nick);
      decisoes.prejudicados = l;
      guarda();
      desenha();
      anuncia(nick + (sim ? ' marcado como prejudicado: foi para Casos especiais.' : ' volta a contar como negativo.'));
    }
    function desenha() {
      var c = consultaCapComDecisoes(base.entrada, decisoes), r = c.resultado, f = r.faixas, reg = estado.dados.ins && estado.dados.ins.resultado ? registroDaSemana() : null;
      var feito = [!c.pendentes, c.conferencia.ok && c.aninhamento.ok, false, !!(reg && reg.g.feito.capacitadores)];
      corpo.textContent = '';
      corpo.appendChild(barraPassos(passo, feito, vaiPara));
      var intro = el('div', 'b-etapa-intro');
      intro.appendChild(el('p', 'b-etapa-sobre', 'Passo ' + (passo + 1) + ' de ' + PASSOS.length));
      var h = el('h2', 'b-etapa-titulo', PASSOS[passo].titulo);
      h.id = 'titulo-passo';
      h.tabIndex = -1;
      intro.appendChild(h);
      corpo.appendChild(intro);
      if (passo === 0) {
        /* Os casos primeiro; o que apoia a decisão fica depois, e ao lado no computador. */
        corpo.appendChild(duasColunas('', [blocoCasosCap(c, decide, desfaz)], [cartaoPrejudicados(c, marca), cartaoRegras(r.regras)]));
      } else if (passo === 1) {
        corpo.appendChild(faixaEstado(c));
        corpo.appendChild(cartaoConferencia(c));
        var tot = el('section', 'b-cartao');
        tot.appendChild(tituloSecao('Totais da quinzena', 'calculadora'));
        tot.appendChild(numeros([['Capacitações', r.totais.capacitacoes], ['Dos listados', r.totais.listados], ['Diferença', r.totais.diferenca], ['CFSd', r.totais.cfsd], ['Na planilha', r.totais.bruto]]));
        tot.appendChild(el('p', 'b-nota', 'Meta ' + r.regras.meta + ' (positivo é quem tem ' + r.regras.meta + ' capacitações ou mais). O CFSd só soma para quem tem ' + r.regras.cfsdMinimo + ' capacitações ou mais. "Na planilha" é a coluna inteira da aba Dados, com o próprio nome e os tipos fora da conta; o post usa só o que conta.'));
        if (r.sobras.length) tot.appendChild(lista(r.sobras.map(function (s) { return { nick: s.nick + ' (' + dataBr(s.data).substring(0, 5) + ')', total: s.unidades, motivo: s.motivo }; }), '', function (p) { return p.motivo; }));
        var lp = function (l) { return l.map(function (p) { return Object.assign({}, p, { total: p.pontos }); }); };
        corpo.appendChild(duasColunas('b-duas-apoio', [tot],
          [painelFaixas([['Positivo', lp(f.Positivo)], ['Negativo', lp(f.Negativo)]], detalheCap), cartao('Casos especiais', lp(f.Casos), '', detalheCap, true)]));
      } else if (passo === 2) {
        corpo.appendChild(cartaoPost(c));
        corpo.appendChild(comoFazer('Como postar no fórum', [
          'Clique em "Copiar e abrir o tópico". O tópico abre numa aba nova.',
          'Cole o texto (Ctrl+V) na resposta, confira a prévia do fórum e envie até o dia 02 ou 17, 23h59. A Central nunca posta sozinha.',
          'A consulta manual continua sendo a oficial até a Central acertar duas quinzenas seguidas: confira com ela antes de enviar.'
        ]));
      } else if (reg) {
        corpo.appendChild(cartaoRegistro('capacitadores', reg, { passo: true, aberto: true }));
      } else {
        corpo.appendChild(el('p', 'b-etapa-sobre', 'O registro sai junto com a semana dos INS, que não veio agora. Tente de novo mais tarde.'));
      }
      corpo.appendChild(barraProximo(passo, c, vaiPara));
      return c;
    }
    desenha();
  }

  /* Finanças, dias 02 e 17: medalhas da quinzena dos Capacitadores, um grupo por valor, para o Cofre.
     Saem da consulta com as decisões do ministro (spec financas-saidas-e-medalhas, tarefa 3). */
  function telaMedalhasCap(raiz) {
    var c = consultaCapSalva();
    if (!c) {
      var base = estado.dados && estado.dados.cap;
      raiz.appendChild(vazio('aviso', 'Sem a consulta dos Capacitadores', base && base.erro ? base.erro : 'O servidor não mandou a quinzena. Toque em Atualizar; se continuar, avise a liderança.'));
      return;
    }
    var r = c.resultado, lista = medalhasCap(r);
    raiz.appendChild(quinzena(r));
    raiz.appendChild(el('p', 'b-tese', 'As medalhas saem da consulta quinzenal dos Capacitadores. Confira com o post da quinzena e poste cada grupo no Cofre nos dias 02 e 17.'));
    if (c.pendentes) raiz.appendChild(el('p', 'b-erro', 'A consulta tem ' + c.pendentes + (c.pendentes === 1 ? ' caso' : ' casos') + ' sem decisão. Termine na Consulta dos Capacitadores antes de postar.'));
    regiaoAnuncio(raiz);
    if (!lista.length) { raiz.appendChild(vazio('info', 'Ninguém recebe medalha nesta quinzena', 'A consulta não tem positivo nem negativo.')); return; }
    var painel = painelPessoas(resumoMedalhas(lista), botaoCopiar('a lista com nick e medalhas', function () { return nicksComMedalhas(lista); }, 'Copiar tudo'));
    [r.regras.medalhas, -r.regras.medalhas].forEach(function (valor) {
      var itens = lista.filter(function (x) { return x.medalhas === valor; });
      if (!itens.length) return;
      grupoPessoas(painel, 'Capacitadores ' + sinal(valor), itens.map(function (x) {
        return linhaPessoa({ nick: x.nick, valor: x.faixa + ', ' + x.capacitacoes + (x.capacitacoes === 1 ? ' capacitação' : ' capacitações'), apoio: true });
      }), { alerta: valor < 0, acao: botaoCopiar('os nicks com ' + sinal(valor), function () { return nicksEmLinhas(itens); }, 'Copiar nicks') });
    });
    raiz.appendChild(painel);
  }

  TELAS.capacitadores = telaCapacitadores;
  TELAS['medalhas-cap'] = telaMedalhasCap;
  /* ---------- RH: promovidos e subfóruns (domingo) e destaque mensal (dia 03) ----------
     Spec: docs/specs/2026-12-13-rh-promovidos-e-destaque-mensal. Arquivo próprio do RH.
     A Central só lê e conta: não promove, não dá grupo, não lança nem zera o Ranking.
     As funções puras ficam no começo e não tocam em DOM; as telas vêm depois e só rodam quando abertas.
     Usa dataDoPost_ e textoLimpo_ do Consulta.gs, que entra na página antes deste arquivo. */

  /* Posts de desempenho (t37489 e t37491): além dos negativos, os positivos e os casos especiais com o motivo.
     Devolve { inicio, positivos, negativos, casos: [{ nick, motivo }] }, ou null se não for um post de desempenho. */
  function casosDoPost(texto) {
    var t = String(texto || ''), p = t.search(/per[ií]odo de/i);
    if (p < 0) return null;
    var inicio = dataDoPost_(t.substring(p, p + 60));
    if (!inicio) return null;
    var corpo = t.substring(p), ini = corpo.search(/:/);
    corpo = ini < 0 ? '' : corpo.substring(ini + 1);
    var neg = corpo.search(/NEGATIVOS/), cas = corpo.search(/CASOS ESPECIAIS/), fim = corpo.search(/Total de|Legenda/);
    function corta(de, ate) { return de < 0 ? '' : corpo.substring(de, ate < 0 ? corpo.length : ate); }
    var finsPos = [neg, cas, fim].filter(function (x) { return x >= 0; });
    var posTxt = corpo.substring(0, finsPos.length ? Math.min.apply(null, finsPos) : corpo.length);
    var negTxt = neg < 0 ? '' : corta(neg + 9, [cas, fim].filter(function (x) { return x > neg; }).sort(function (a, b) { return a - b; })[0]);
    var casTxt = cas < 0 ? '' : corta(cas + 15, fim > cas ? fim : -1);
    function nicks(trecho) {
      var lista = [], re = /•\s*(.+?)\s+-\s+\d+\s+pontos?/g, m;
      while ((m = re.exec(trecho))) lista.push(textoLimpo_(m[1]));
      return lista;
    }
    var casos = [], re = /•\s*(.+?)\s+-\s+\d+\s+pontos?(?:\s*\(([^)]*)\)|\s+-\s+([^•➥]+))?/g, m;
    while ((m = re.exec(casTxt))) casos.push({ nick: textoLimpo_(m[1]), motivo: textoLimpo_(m[2] || m[3] || '') });
    return { inicio: inicio, positivos: nicks(posTxt), negativos: nicks(negTxt), casos: casos };
  }

  /* Uma página do tópico (vários posts) para [{ inicio, positivos, negativos, casos }], um por semana, sem repetir. */
  function postsRh(texto) {
    var vistos = {}, lista = [];
    String(texto || '').split(/DESEMPENHO SEMANAL/i).forEach(function (pedaco) {
      var r = casosDoPost(pedaco);
      if (r && !vistos[r.inicio]) { vistos[r.inicio] = true; lista.push(r); }
    });
    return lista;
  }

  /* Onde o nick aparece num post lido por casosDoPost: { estado: 'positivo' | 'negativo' | 'caso' | 'ausente', motivo? }. */
  function estadoNoPost(post, nick) {
    var alvo = String(nick || '').toLowerCase();
    function tem(l) { return l.some(function (x) { return String(x).toLowerCase() === alvo; }); }
    if (tem(post.positivos)) return { estado: 'positivo' };
    if (tem(post.negativos)) return { estado: 'negativo' };
    for (var i = 0; i < post.casos.length; i++) if (post.casos[i].nick.toLowerCase() === alvo) return { estado: 'caso', motivo: post.casos[i].motivo };
    return { estado: 'ausente' };
  }

  /* ---------- Conferência de promoção ---------- */

  /* Metas consecutivas que o cargo novo pede. RI, cap. IV, art. 6º: 2 para Instrutor, Avaliador e Capacitador; 4 para Estagiário e Ministro. */
  var METAS_POR_CARGO = { instrutor: 2, avaliador: 2, capacitador: 2, estagiario: 4, ministro: 4 };
  function chaveCargo_(cargo) { return String(cargo || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }
  function metasPedidas(cargo) { return METAS_POR_CARGO[chaveCargo_(cargo)] || 0; }

  /* Uma pessoa: { nick, cargoNovo, semanas } com semanas da mais nova para a mais antiga; cada uma { inicio, estado, motivo? },
     estado: 'positivo' | 'negativo' | 'caso' | 'ausente' (post lido, nick fora) | 'sem-post' (post não lido).
     Devolve { nick, cargoNovo, pede, tem, situacao, motivo, licenca, autonomia }:
       pronto  cumpriu as metas consecutivas e a semana atual está limpa;
       cai     negativo ou caso especial na semana atual: a promoção cai (RI, cap. VI, art. 1º, § 2º);
       falta   leu as semanas e não bateu o número de metas;
       confira a Central não consegue afirmar (post não lido, nick fora do post, semana em caso especial). */
  function conferePromocao(pessoa) {
    var pede = metasPedidas(pessoa.cargoNovo), semanas = pessoa.semanas || [];
    var r = { nick: pessoa.nick, cargoNovo: pessoa.cargoNovo, pede: pede, tem: 0, situacao: 'confira', motivo: '', licenca: false, autonomia: '' };
    if (!pede) { r.motivo = 'Cargo novo desconhecido: ' + pessoa.cargoNovo + '.'; return r; }
    var atual = semanas[0];
    if (!atual) { r.motivo = 'Sem a semana atual.'; return r; }
    if (atual.estado === 'negativo') { r.situacao = 'cai'; r.motivo = 'Negativo na semana: a promoção cai (§ 2º).'; return r; }
    if (atual.estado === 'caso') {
      r.situacao = 'cai';
      r.licenca = /licen/i.test(atual.motivo || '');
      r.motivo = 'Em caso especial' + (atual.motivo ? ' (' + atual.motivo + ')' : '') + ' na semana: a promoção cai (§ 2º).';
      return r;
    }
    if (atual.estado !== 'positivo') { r.motivo = atual.estado === 'ausente' ? 'O nick não está no post da semana: confira o nick.' : 'Não li a semana atual.'; return r; }
    while (r.tem < semanas.length && semanas[r.tem].estado === 'positivo') r.tem++;
    if (r.tem >= pede) { r.situacao = 'pronto'; r.motivo = 'Cumpriu ' + pede + ' metas consecutivas.'; return r; }
    var proxima = semanas[r.tem];
    if (proxima && proxima.estado === 'negativo') {
      r.situacao = 'falta';
      r.motivo = 'Tem ' + r.tem + ' e o cargo pede ' + pede + ' metas consecutivas.';
      r.autonomia = 'A Liderança pode promover sem as metas para preencher vaga (RI, cap. IV, art. 6º, parágrafo único).';
      return r;
    }
    var porque = !proxima ? 'faltam semanas para conferir' : proxima.estado === 'sem-post' ? 'não li o post de ' + (proxima.inicio ? dataBr_(proxima.inicio).substring(0, 5) : 'uma semana') :
      proxima.estado === 'caso' ? 'a semana de ' + dataBr_(proxima.inicio).substring(0, 5) + ' está em caso especial' + (proxima.motivo ? ' (' + proxima.motivo + ')' : '') : 'o nick não está no post de ' + dataBr_(proxima.inicio).substring(0, 5);
    r.motivo = 'O cargo pede ' + pede + ' metas consecutivas e li ' + r.tem + '; ' + porque + '. Confira à mão.';
    return r;
  }

  /* Cargo de origem sem post lido pela Central (Capacitador é quinzenal, Estagiário e Ministro são mensais): a pessoa informa
     quantas metas seguidas ela mesma conferiu. A Central não vê a semana atual aí, então não afirma o § 2º: avisa para conferir. */
  function conferePromocaoManual(pessoa, metas) {
    var pede = metasPedidas(pessoa.cargoNovo), tem = Math.max(0, parseInt(metas, 10) || 0);
    var r = { nick: pessoa.nick, cargoNovo: pessoa.cargoNovo, pede: pede, tem: tem, situacao: 'confira', motivo: '', licenca: false, autonomia: '', manual: true };
    if (!pede) { r.motivo = 'Cargo novo desconhecido: ' + pessoa.cargoNovo + '.'; return r; }
    if (metas === undefined || metas === null || metas === '') { r.motivo = 'A meta do cargo de origem não vem dos posts. Informe quantas metas seguidas você conferiu.'; return r; }
    if (tem >= pede) { r.situacao = 'pronto'; r.motivo = 'Você conferiu ' + tem + ' metas consecutivas (o cargo pede ' + pede + '). Confira também se a semana atual está limpa (§ 2º).'; return r; }
    r.situacao = 'falta';
    r.motivo = 'Você conferiu ' + tem + ' e o cargo pede ' + pede + ' metas consecutivas.';
    r.autonomia = 'A Liderança pode promover sem as metas para preencher vaga (RI, cap. IV, art. 6º, parágrafo único).';
    return r;
  }

  function somaDias_(iso, dias) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + dias); return d.toISOString().substring(0, 10); }

  /* Estado do nick na consulta da semana (resultado de calculaIns ou calculaAv). */
  function estadoNaConsulta(res, nick) {
    var alvo = String(nick || '').toLowerCase(), f = res.faixas || {}, achou = null;
    function acha(lista) { return (lista || []).filter(function (p) { return String(p.nick).toLowerCase() === alvo; })[0]; }
    ['Destaques', 'Excelente', 'Bom', 'Positivo'].forEach(function (k) { if (!achou && acha(f[k])) achou = { estado: 'positivo' }; });
    if (!achou && acha(f.Negativo)) achou = { estado: 'negativo' };
    var c = acha(f.Casos);
    if (!achou && c) achou = { estado: 'caso', motivo: c.motivo || '' };
    return achou || { estado: 'ausente' };
  }

  /* As `quantas` semanas de uma pessoa, da atual (da consulta) para trás (dos posts lidos por postsRh). */
  function semanasDaPessoa(nick, res, posts, quantas) {
    var lista = [];
    for (var i = 0; i < quantas; i++) {
      var inicio = somaDias_(res.inicio, -7 * i), e;
      if (i === 0) e = estadoNaConsulta(res, nick);
      else {
        var post = (posts || []).filter(function (p) { return p.inicio === inicio; })[0];
        e = post ? estadoNoPost(post, nick) : { estado: 'sem-post' };
      }
      var s = { inicio: inicio, estado: e.estado };
      if (e.motivo) s.motivo = e.motivo;
      lista.push(s);
    }
    return lista;
  }

  /* ---------- Promovidos: o que a pessoa cola e o que a Central lista ---------- */

  var CARGOS_RH = ['Instrutor', 'Avaliador', 'Capacitador', 'Estagiário', 'Ministro'];
  function cargoCanonico(texto) {
    var k = chaveCargo_(texto);
    return CARGOS_RH.filter(function (c) { return chaveCargo_(c) === k; })[0] || '';
  }
  /* O cargo de onde a pessoa sai, pela cadeia de promoção dos INS. Instrutor é cargo de entrada: sem origem conhecida. */
  function origemDoCargo(cargoNovo) {
    var i = CARGOS_RH.indexOf(cargoCanonico(cargoNovo));
    return i > 0 ? CARGOS_RH[i - 1] : '';
  }
  /* Qual post de desempenho traz as metas do cargo de origem: Instrutor no t37489 ('INS'), Avaliador no t37491 ('AV').
     Capacitador (quinzenal), Estagiário e Ministro (mensais) não vêm desses posts: a pessoa informa. */
  function fonteDasSemanas(origem) {
    var o = cargoCanonico(origem);
    return o === 'Instrutor' ? 'INS' : o === 'Avaliador' ? 'AV' : '';
  }

  /* Cargo escrito como título de bloco: igual ao cargo, no plural ("Avaliadores") ou sem acento, com ou sem ":" ou "*" no fim.
     Mesma tolerância do "Colar lista" do RH da Central do SRC (lerColagemPromocoes). Devolve o cargo canônico ou ''. */
  function cargoDeTitulo(texto) {
    var k = chaveCargo_(String(texto || '').replace(/[*_:]+\s*$/, '').replace(/^\s*[*_]+/, ''));
    return CARGOS_RH.filter(function (c) { var n = chaveCargo_(c); return k === n || k === n + 's' || k === n + 'es'; })[0] || '';
  }
  function nicksDaLista_(texto) {
    return String(texto || '').split(/\s*\/\s*|\s*,\s*|\s+e\s+/).map(textoLimpo_).filter(Boolean);
  }

  /* O que a pessoa cola, nestes desenhos (todos de uma vez, o cargo vale para as linhas de baixo até o próximo cargo):
       "nick, Cargo", "nick: Cargo", "nick > Cargo" ou com tab;
       "Instrutor > Avaliador: nick / nick" (Boletim de Votação) e "Instrutor -> Avaliador: nick, nick" (o campo Promovidos
       internamente do RH da Central do SRC, que a Central do SRC grava e lê);
       "Avaliador: nick / nick" e "Avaliador" numa linha com os nicks embaixo (o "Colar lista" do RH do SRC).
     O cargo é o que vem depois do último separador, porque nick pode ter : e -. */
  function promovidosDoTexto(texto) {
    var promovidos = [], erros = [], vistos = {}, bloco = '';
    function poe(nick, cargo, origem) {
      var k = nick.toLowerCase() + '|' + cargo;
      if (vistos[k]) return;
      vistos[k] = true;
      promovidos.push({ nick: nick, cargoNovo: cargo, origem: origem });
    }
    String(texto || '').split(/\r?\n/).forEach(function (bruta, i) {
      var linha = textoLimpo_(bruta.replace(/^\s*(?:[\u2022*]+|-\s)\s*/, ''));
      if (!linha) return;
      if (/^nick(?:name)?[;\t]\s*(?:cargo novo|novo cargo|cargo)$/i.test(bruta.trim())) return;
      var bol = linha.match(/^([^\s>:,\u2192]+?)\s*(?:->|\u2192|>)\s*([^\s>:,\u2192]+)\s*:\s*(.+)$/);
      if (bol && cargoCanonico(bol[1]) && cargoCanonico(bol[2])) {
        nicksDaLista_(bol[3]).forEach(function (n) { poe(n, cargoCanonico(bol[2]), cargoCanonico(bol[1])); });
        return;
      }
      var k = linha.indexOf(':'), titulo = k > 0 ? cargoDeTitulo(linha.slice(0, k)) : '';
      if (titulo && k < linha.length - 1) { bloco = titulo; nicksDaLista_(linha.slice(k + 1)).forEach(function (n) { poe(n, titulo, ''); }); return; }
      if (cargoDeTitulo(linha)) { bloco = cargoDeTitulo(linha); return; }
      var m = linha.match(/^(.+?)\s*[,:>;]\s*([^,:>;]+)$/) || linha.match(/^(\S+)\s+(\S+)$/);
      var cargo = m ? cargoCanonico(m[2]) : '';
      if (m && cargo) { poe(textoLimpo_(m[1]), cargo, ''); return; }
      if (bloco) { nicksDaLista_(linha).forEach(function (n) { poe(n, bloco, ''); }); return; }
      if (!m) { erros.push({ linha: i + 1, motivo: 'Faltou o cargo novo. Escreva "nick, Cargo".' }); return; }
      erros.push({ linha: i + 1, motivo: 'Não conheço o cargo "' + textoLimpo_(m[2]) + '". Use Instrutor, Avaliador, Capacitador, Estagiário ou Ministro.' });
    });
    return { promovidos: promovidos, erros: erros };
  }

  /* O que dar a cada cargo novo. Grupo: o grupo oficial de mesmo nome no Regimento (grupos oficiais, art. 3º); Estagiário e
     Ministro ficam no "[INS] Ministério". Subfórum: só o dos Avaliadores está mapeado (mapa do subfórum no RCC-brain); os de
     Capacitador e Ministério são escondidos de quem varreu. Emblema: nenhuma fonte por cargo. Vazio = pendente, o ministério confirma. */
  var DESTINO_POR_CARGO = {
    Instrutor: { grupo: '[RCC] Instrutores', subforum: '', emblema: '' },
    Avaliador: { grupo: '[INS] Avaliadores', subforum: '[INS] Avaliadores', emblema: '' },
    Capacitador: { grupo: '[INS] Capacitadores', subforum: '', emblema: '' },
    'Estagiário': { grupo: '[INS] Ministério', subforum: '', emblema: '' },
    Ministro: { grupo: '[INS] Ministério', subforum: '', emblema: '' }
  };
  function destinoDoCargo(cargo) { return DESTINO_POR_CARGO[cargoCanonico(cargo)] || null; }

  /* Quem recebe o quê, por cargo novo (do mais baixo ao mais alto). Quem teve a promoção caída fica de fora.
     Cada grupo traz a linha "Cargo > Cargo: nick / nick" para copiar, no desenho dos Boletins de Votação. */
  function listaPorCargo(confs) {
    var grupos = [];
    CARGOS_RH.forEach(function (cargo) {
      var itens = confs.filter(function (c) { return c.cargoNovo === cargo && c.situacao !== 'cai'; });
      if (!itens.length) return;
      var origem = origemDoCargo(cargo);
      grupos.push({
        cargoNovo: cargo, origem: origem, destino: destinoDoCargo(cargo), itens: itens,
        linha: (origem ? origem + ' > ' : '') + cargo + ': ' + itens.map(function (i) { return i.nick; }).join(' / ')
      });
    });
    return grupos;
  }

  /* O que o campo "Promovidos internamente" do RH da Central do SRC recebe: uma linha por "Cargo antigo -> Cargo novo", nicks
     separados por vírgula, do cargo mais baixo ao mais alto (o desenho de textoPromocoes, js/supervisao-rh.js do SRC). A Central do
     SRC monta daí a descrição dos Promovidos da Semana e as Novidades. Semana sem promovido: a frase que ela entende como "feito".
     Quem teve a promoção caída fica de fora; quem ainda pede conferência entra (o ministro decide, a lista mostra a marca).
     Entrada de cargo (Instrutor, sem cargo de origem) não tem linha: o RH do SRC só guarda promoção. Devolve { texto, foraDoTexto }. */
  var NINGUEM_NA_SEMANA = 'Ninguém nesta semana.';
  function textoPromovidosRH(confs) {
    var grupos = [], porChave = {}, fora = [];
    (confs || []).forEach(function (c) {
      if (c.situacao === 'cai') return;
      var origem = c.origem || origemDoCargo(c.cargoNovo);
      if (!origem) { fora.push(c.nick); return; }
      var k = origem + ' -> ' + c.cargoNovo;
      if (!porChave[k]) { porChave[k] = { k: k, pos: CARGOS_RH.indexOf(c.cargoNovo) * 10 + CARGOS_RH.indexOf(origem), nicks: [] }; grupos.push(porChave[k]); }
      if (porChave[k].nicks.indexOf(c.nick) < 0) porChave[k].nicks.push(c.nick);
    });
    grupos.sort(function (a, b) { return a.pos - b.pos; });
    return { texto: grupos.length ? grupos.map(function (g) { return g.k + ': ' + g.nicks.join(', '); }).join('\n') : NINGUEM_NA_SEMANA, foraDoTexto: fora };
  }

  /* O texto do post dos promovidos, em texto puro (o Ministério ainda não mandou um modelo de BBCode; spec rh-integracao).
     Título com a semana (domingo a sábado, a partir de `inicio`), uma linha por cargo novo no desenho dos Boletins de Votação,
     do cargo mais baixo ao mais alto, sem quem teve a promoção caída. Quem ainda pede conferência entra e vem em `avisos`
     (a decisão é do ministro; RI, cap. IV, art. 6º, parágrafo único). Devolve { texto, avisos }. */
  function textoPostPromovidos(confs, inicio) {
    var lista = confs || [], grupos = listaPorCargo(lista), avisos = [];
    lista.forEach(function (c) {
      if (c.situacao === 'falta') avisos.push(c.nick + ' (falta meta)');
      else if (c.situacao === 'confira') avisos.push(c.nick + ' (conferir à mão)');
    });
    var periodo = inicio ? ' de ' + dataBr_(inicio).substring(0, 5) + ' a ' + dataBr_(somaDias_(inicio, 6)).substring(0, 5) : '';
    var corpo = grupos.length ? grupos.map(function (g) { return g.linha; }).join('\n') : 'Ninguém foi promovido nesta semana.';
    return { texto: 'Promovidos da semana' + periodo + '\n\n' + corpo, avisos: avisos };
  }

  /* ---------- Tela: Promovidos e subfóruns (domingo) ---------- */

  /* Mesma leitura do lerDesempenho (funcoes.js), mas com positivos e casos especiais. Só GET, nada é guardado. */
  function lerPostsRh(tipo) {
    var t = TOPICO_DESEMPENHO[tipo], prefixo = '/t' + t;
    return lerPagina(prefixo + '-').then(function (html) {
      var p = textoDoHtml(html), maior = 0;
      [].slice.call(p.doc.querySelectorAll('a[href*="' + prefixo + 'p"]')).forEach(function (a) {
        var m = (a.getAttribute('href') || '').match(new RegExp(prefixo + 'p(\\d+)'));
        if (m && +m[1] > maior) maior = +m[1];
      });
      var pedidos = [maior ? lerPagina(prefixo + 'p' + maior + '-') : Promise.resolve(html)];
      if (maior) pedidos.push(maior - 10 > 0 ? lerPagina(prefixo + 'p' + (maior - 10) + '-') : Promise.resolve(html));
      return Promise.all(pedidos);
    }).then(function (paginas) {
      var vistos = {}, posts = [];
      paginas.forEach(function (h) { postsRh(textoDoHtml(h).texto).forEach(function (x) { if (!vistos[x.inicio]) { vistos[x.inicio] = true; posts.push(x); } }); });
      return posts;
    });
  }

  var SELO_PROMOCAO = { pronto: ['Pronto', 'hoje'], cai: ['A promoção cai', 'erro'], falta: ['Falta meta', 'obra'], confira: ['Conferir à mão', 'obra'] };
  var ROTULO_ESTADO = { positivo: 'meta cumprida', negativo: 'negativo', caso: 'caso especial', ausente: 'fora do post', 'sem-post': 'post não lido' };

  /* Texto pronto para copiar e colar em outro lugar: o que é, o texto inteiro à vista e o botão no título. */
  function grupoTexto(pai, titulo, dica, texto, op) {
    var g = el('div', 'b-pgrupo b-pgrupo-larga'), cab = el('div', 'b-pgrupo-cab'), caixa = el('textarea', 'b-texto-pronto');
    cab.appendChild(el('h3', null, titulo));
    cab.appendChild(botaoCopiar(op.oQue, function () { return texto; }, op.botao));
    g.appendChild(cab);
    g.appendChild(el('p', 'b-pgrupo-nota', dica));
    caixa.readOnly = true;
    caixa.rows = texto.split('\n').length;
    caixa.value = texto;
    caixa.setAttribute('aria-label', op.rotulo);
    g.appendChild(caixa);
    (op.notas || []).forEach(function (n) { g.appendChild(el('p', 'b-pgrupo-nota', n)); });
    pai.appendChild(g);
    return g;
  }

  /* Linha do texto colado que a Central não entendeu. */
  function errosDeLinha(erros) {
    var ul = el('ul', 'b-erros-linha');
    erros.forEach(function (e) { ul.appendChild(el('li', 'b-erro', 'Linha ' + e.linha + ': ' + e.motivo)); });
    return ul;
  }

  function telaPromovidos(raiz) {
    var d = estado.dados;
    if (!(d && d.ins && d.av)) { raiz.appendChild(vazio('aviso', 'Sem a consulta da semana', 'O servidor não mandou os números desta semana. Recarregue a página.')); return; }
    var c = consultasDecididas(), res = { INS: c.ins.resultado, AV: c.av.resultado };
    raiz.appendChild(semana(res.INS));
    avisoPendentes(raiz, c);
    regiaoAnuncio(raiz);

    var painel = el('section', 'b-cartao b-registros');
    painel.setAttribute('aria-label', 'Passos dos promovidos');
    function passo(titulo, nomeIcone, aberto) {
      var p = blocoQueAbre(titulo, 'passo', { icone: nomeIcone, aberto: aberto });
      p.corpo = el('div', 'b-bloco-corpo');
      painel.appendChild(p.bloco);
      return p;
    }
    var colar = passo('1. Colar os aprovados', 'lista', true), metas = passo('2. Conferir as metas', 'confere'),
      textos = passo('3. Mandar ao RH e postar', 'registro'), acessos = passo('4. Dar grupo, subfórum e emblema', 'escudo');
    raiz.appendChild(painel);

    colar.bloco.appendChild(passos([
      'Copie os aprovados do Boletim de Votação, como "Instrutor > Avaliador: Teste001a / Teste002b".',
      'Cole abaixo e toque em Conferir. Também vale "nick, Cargo" ou duas colunas.',
      'Siga os passos 2 a 4. A Central não promove, não dá grupo, não posta e não guarda o que você cola.'
    ]));
    var f = el('form'), rot = el('label', 'b-campo-texto'), caixa = el('textarea', 'b-colar'), avisos = el('div');
    rot.appendChild(el('span', null, 'Promovidos (um por linha)'));
    caixa.spellcheck = false;
    caixa.placeholder = 'Teste001a, Avaliador\nTeste002b, Capacitador\nInstrutor > Avaliador: Teste003c / Teste004d';
    rot.appendChild(caixa);
    f.appendChild(rot);
    avisos.setAttribute('role', 'status');
    f.appendChild(avisos);
    var b = botaoComIcone('b-botao', 'confere', 'Conferir');
    b.type = 'submit';
    f.appendChild(b);
    colar.bloco.appendChild(f);
    var ninguem = el('div', 'b-pessoas-topo');
    ninguem.appendChild(el('p', 'b-painel-dica', 'Semana sem promovido? Copie a frase para o RH da Central do SRC.'));
    ninguem.appendChild(botaoCopiar('a frase da semana sem promovido', function () { return NINGUEM_NA_SEMANA; }, 'Copiar "' + NINGUEM_NA_SEMANA + '"'));
    colar.corpo.appendChild(ninguem);
    [colar, metas, textos, acessos].forEach(function (p) { p.bloco.appendChild(p.corpo); });

    var lido = null, manual = {}, posts = { INS: [], AV: [] }, erroLeitura = '';
    function chave(p) { return p.nick.toLowerCase() + '|' + p.cargoNovo; }

    /* Antes de conferir, os passos seguintes ficam à vista e dizem o que falta. */
    function espera(texto) {
      [metas, textos, acessos].forEach(function (p) {
        p.marca(null);
        p.corpo.textContent = '';
        p.corpo.appendChild(el('p', 'b-painel-nota', texto));
      });
    }
    espera('Cole os aprovados no passo 1 e toque em Conferir.');

    function confere() {
      return lido.promovidos.map(function (p) {
        var origem = p.origem || origemDoCargo(p.cargoNovo), fonte = fonteDasSemanas(origem), r;
        if (fonte) {
          var semanas = semanasDaPessoa(p.nick, res[fonte], posts[fonte], metasPedidas(p.cargoNovo));
          r = conferePromocao({ nick: p.nick, cargoNovo: p.cargoNovo, semanas: semanas });
          r.semanas = semanas;
        } else r = conferePromocaoManual(p, manual[chave(p)]);
        r.origem = origem;
        r.chave = chave(p);
        return r;
      });
    }

    /* Contar as metas muda a pessoa de grupo e refaz a lista. Espera o Tab andar e devolve o foco à mesma peça. */
    function redesenhaNoFoco() {
      function pecas() { return [].slice.call(metas.corpo.querySelectorAll('a, button, input')); }
      function nome(e) { return e.tagName + (e.getAttribute('aria-label') || e.textContent); }
      setTimeout(function () {
        var ativo = document.activeElement, alvo = pecas().indexOf(ativo) < 0 ? '' : nome(ativo);
        desenha();
        if (alvo) pecas().some(function (e) { if (nome(e) !== alvo) return false; e.focus(); return true; });
      }, 0);
    }

    function linhaDaMeta(x) {
      var sub = el('span', 'b-linha-sub'), li;
      sub.appendChild(el('span', 'b-fazer', x.motivo));
      sub.appendChild(el('span', null, (x.origem ? x.origem + ' para ' : 'Para ') + x.cargoNovo + ', pede ' + x.pede + (x.pede === 1 ? ' meta' : ' metas') + ' consecutivas'));
      if (x.semanas) sub.appendChild(el('span', null, 'Semanas, da mais nova: ' + x.semanas.map(function (s) { return (s.inicio ? dataBr(s.inicio).substring(0, 5) + ' ' : '') + ROTULO_ESTADO[s.estado] + (s.motivo ? ' (' + s.motivo + ')' : ''); }).join('; ') + '.'));
      li = linhaPessoa({ nick: x.nick, sub: sub, acao: botaoCopiar('o nick ' + x.nick, function () { return x.nick; }, 'Copiar o nick') });
      li.className += ' b-pedido b-linha-longa';
      if (x.manual) {
        var r = el('label', 'b-campo-num'), campo = el('input');
        r.appendChild(el('span', null, 'Metas seguidas que você conferiu'));
        campo.type = 'number'; campo.min = '0'; campo.max = '12'; campo.inputMode = 'numeric';
        campo.value = manual[x.chave] === undefined ? '' : manual[x.chave];
        campo.setAttribute('aria-label', 'Metas seguidas que você conferiu de ' + x.nick);
        campo.addEventListener('change', function () {
          manual[x.chave] = campo.value;
          redesenhaNoFoco();
          anuncia('Conferência atualizada para ' + x.nick + '.');
        });
        r.appendChild(campo);
        li.appendChild(r);
      }
      return li;
    }

    function desenhaMetas(confs) {
      var corpo = metas.corpo, decidir = 0;
      corpo.textContent = '';
      if (erroLeitura) corpo.appendChild(el('p', 'b-painel-nota b-erro', erroLeitura));
      ['cai', 'confira', 'falta', 'pronto'].forEach(function (sit) {
        var itens = confs.filter(function (x) { return x.situacao === sit; });
        if (!itens.length) return;
        if (sit !== 'pronto') decidir += itens.length;
        grupoPessoas(corpo, SELO_PROMOCAO[sit][0], itens.map(linhaDaMeta), { conta: true, larga: true, tag: 'h3', alerta: sit === 'cai',
          nota: sit === 'cai' ? 'Fica fora dos textos e dos acessos.' : itens[0].autonomia });
      });
      metas.marca(decidir ? selo('Confira ' + decidir + ' de ' + confs.length, 'erro') : selo(confs.length === 1 ? 'Pronto' : 'Todos prontos', 'hoje'));
    }

    function desenhaTextos(confs) {
      var corpo = textos.corpo, post = textoPostPromovidos(confs, res.INS.inicio), rh = textoPromovidosRH(confs), notasRh = [];
      corpo.textContent = '';
      if (post.avisos.length) corpo.appendChild(el('p', 'b-painel-nota b-erro', 'Entram nos textos, mas peça a decisão do ministro: ' + post.avisos.join(', ') + '. Tire a linha de quem você não for promover.'));
      if (rh.texto === NINGUEM_NA_SEMANA) notasRh.push('Ninguém ficou na lista (todas as promoções caíram). Essa frase diz ao SRC que a semana está feita, sem promovido.');
      if (rh.foraDoTexto.length) notasRh.push('Fora do texto, por ser entrada e não promoção: ' + rh.foraDoTexto.join(', ') + '.');
      grupoTexto(corpo, 'Para o RH da Central do SRC', 'Cole no campo "Promovidos internamente" da aba RH. É dali que ela monta a descrição dos Promovidos da Semana e as Novidades.', rh.texto,
        { oQue: 'o texto do RH do SRC', botao: 'Copiar o texto do RH', rotulo: 'Texto do campo Promovidos internamente', notas: notasRh });
      grupoTexto(corpo, 'Para postar', 'Texto puro. Cole no editor do fórum e aplique a formatação do tópico.', post.texto,
        { oQue: 'o texto do post dos promovidos', botao: 'Copiar o texto do post', rotulo: 'Texto do post dos promovidos' });
      corpo.appendChild(el('p', 'b-painel-nota', 'Mudou o passo 1 ou o 2? Copie de novo.'));
      textos.marca(post.avisos.length ? selo('Confira ' + post.avisos.length, 'erro') : selo('2 textos', ''));
    }

    function desenhaAcessos(confs) {
      var corpo = acessos.corpo, grupos = listaPorCargo(confs), total = 0;
      corpo.textContent = '';
      if (!grupos.length) {
        acessos.marca(selo('Nada a dar', 'hoje'));
        corpo.appendChild(el('p', 'b-painel-nota', 'Ninguém ficou na lista: todas as promoções caíram.'));
        return;
      }
      corpo.appendChild(el('p', 'b-painel-nota', 'O grupo vem do nome dos grupos oficiais do Regimento. Onde está "pendente", o ministério confirma qual é.'));
      grupos.forEach(function (g) {
        total += g.itens.length;
        var linhas = [], falta = [], botoes = el('span', 'b-pessoa-acoes');
        [['Grupo do fórum', g.destino.grupo], ['Subfórum', g.destino.subforum], ['Emblema', g.destino.emblema]].forEach(function (x) {
          if (x[1]) linhas.push(linhaCopiar(x[0], x[1])); else falta.push(x[0]);
        });
        if (falta.length) linhas.push(el('li', 'b-campo b-campo-pendente', falta.join(' e ') + ': pendente.'));
        botoes.appendChild(botaoCopiar('os nicks de ' + g.cargoNovo, function () { return g.itens.map(function (i) { return i.nick; }).join('\n'); }, 'Copiar os nicks'));
        botoes.appendChild(botaoCopiar('a linha do cargo', function () { return g.linha; }, 'Copiar a linha do cargo'));
        grupoPessoas(corpo, g.cargoNovo, linhas, { conta: true, total: g.itens.length, larga: true, tag: 'h3', acao: botoes,
          nota: g.itens.map(function (i) { return i.nick + (i.situacao === 'pronto' ? '' : i.situacao === 'falta' ? ' (falta meta)' : ' (conferir à mão)'); }).join(', ') });
      });
      acessos.marca(selo(total + (total === 1 ? ' pessoa' : ' pessoas'), ''));
    }

    function desenha() {
      var confs = confere(), erros = lido.erros.length;
      ninguem.hidden = !!confs.length;
      avisos.textContent = '';
      if (erros) avisos.appendChild(errosDeLinha(lido.erros));
      else if (!confs.length) avisos.appendChild(el('p', 'b-nota b-erro', 'Nada para conferir. Cole os nicks e o cargo novo de cada um.'));
      colar.marca(erros ? selo('Confira ' + erros + (erros === 1 ? ' linha' : ' linhas'), 'erro') : confs.length ? selo(confs.length + (confs.length === 1 ? ' pessoa' : ' pessoas'), 'hoje') : null);
      if (!confs.length) { espera('Cole os aprovados no passo 1 e toque em Conferir.'); return confs; }
      desenhaMetas(confs);
      desenhaTextos(confs);
      desenhaAcessos(confs);
      return confs;
    }

    /* Depois de Conferir: linha que a Central não leu segura no passo 1; sem erro, segue para as metas. */
    function segue() {
      var confs = desenha();
      if (lido.erros.length || !confs.length) { caixa.focus(); return; }
      colar.bloco.open = false;
      metas.bloco.open = true;
      metas.bloco.firstChild.focus();
      function n(s) { return confs.filter(function (x) { return x.situacao === s; }).length; }
      anuncia('Prontos: ' + n('pronto') + '. A promoção cai: ' + n('cai') + '. Falta meta: ' + n('falta') + '. Conferir à mão: ' + n('confira') + '.');
    }

    f.addEventListener('submit', function (e) {
      e.preventDefault();
      lido = promovidosDoTexto(caixa.value);
      var fontes = {};
      lido.promovidos.forEach(function (p) { var fo = fonteDasSemanas(p.origem || origemDoCargo(p.cargoNovo)); if (fo) fontes[fo] = true; });
      var tipos = Object.keys(fontes);
      erroLeitura = '';
      if (!tipos.length) { segue(); return; }
      avisos.textContent = '';
      avisos.appendChild(el('p', 'b-nota', 'Lendo os posts de desempenho no fórum.'));
      espera('Lendo os posts de desempenho no fórum.');
      var leitura = d.exemplo && d.postsRh ? Promise.resolve(tipos.map(function (tp) { return d.postsRh[tp] || []; }))
        : Promise.all(tipos.map(lerPostsRh));
      leitura.then(function (r) { tipos.forEach(function (tp, i) { posts[tp] = r[i]; }); segue(); },
        function () { erroLeitura = 'Não deu para ler os posts de desempenho do fórum. As semanas de antes ficam sem conferir: use a busca (F3) nos posts.'; segue(); });
    });
  }

  TELAS.promovidos = telaPromovidos;

  /* ---------- Destaque mensal e Ranking zerado (dia 03) ---------- */

  /* O topo do Ranking do mês, colado pela pessoa (a Central lê o h385 pelo iframe; ele escreve, então nada é enviado). Aceita "1. nick 120",
     "2º nick - 98 pontos", "nick<tab>75" e afins. Devolve { linhas: [{ posicao, nick, pontos }] por pontos, erros: [{ linha, motivo }] }. */
  function rankingDoTexto(texto) {
    var linhas = [], erros = [];
    String(texto || '').split(/\r?\n/).forEach(function (bruta, i) {
      var l = bruta.trim().replace(/^\d{1,3}\s*[.)ºo°]\s+/, '');
      if (!l) return;
      var m = l.match(/^(.+?)(?:\s+[-|:]\s+|\s+)(-?\d+)\s*(?:pontos?|pts?)?$/i);
      if (!m) { erros.push({ linha: i + 1, motivo: 'Não achei os pontos. Escreva "nick 120".' }); return; }
      linhas.push({ nick: m[1].trim(), pontos: parseInt(m[2], 10), ordem: i });
    });
    linhas.sort(function (a, b) { return b.pontos - a.pontos || a.ordem - b.ordem; });
    linhas.forEach(function (x, k) { x.posicao = k + 1; delete x.ordem; });
    return { linhas: linhas, erros: erros };
  }

  /* O Ranking Interno como o h385 desenha na aba Ranking (div#rankingContent com uma div.row por pessoa).
     Cada linha: span.pos (posição), span.avatar (ignorado), span.nm (nick), div.chips ("+91 | -0 | 9 registros":
     positivos, negativos, registros) e span.total (o total, "+91"). Recebe o HTML como texto (sem DOM, para testar).
     Devolve o mesmo formato de rankingDoTexto: { linhas: [{ posicao, nick, pontos, positivos, negativos, registros }], erros }. */
  function rankingDoHtml(html) {
    var linhas = [], erros = [];
    function miolo(trecho, re) { var m = trecho.match(re); return m ? m[1].replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim() : ''; }
    function com(tag, classe) { return new RegExp('<' + tag + '[^>]*class="[^"]*\\b' + classe + '\\b[^"]*"[^>]*>([\\s\\S]*?)<\\/' + tag + '>', 'i'); }
    String(html || '').split(/<div[^>]*class="[^"]*\brow\b[^"]*"[^>]*>/i).slice(1).forEach(function (trecho, i) {
      var nick = miolo(trecho, com('span', 'nm')), total = miolo(trecho, com('span', 'total')).match(/^[+-]?\d+$/);
      if (!nick || !total) { erros.push({ linha: i + 1, motivo: 'Não achei o nick ou o total desta linha do Ranking.' }); return; }
      var c = miolo(trecho, com('div', 'chips')).match(/([+-]?\d+)\s*\|\s*([+-]?\d+)\s*\|\s*(\d+)/);
      linhas.push({ nick: nick, pontos: parseInt(total[0], 10), positivos: c ? parseInt(c[1], 10) : null, negativos: c ? Math.abs(parseInt(c[2], 10)) : null, registros: c ? parseInt(c[3], 10) : null, ordem: i });
    });
    linhas.sort(function (a, b) { return b.pontos - a.pontos || a.ordem - b.ordem; });
    linhas.forEach(function (x, k) { x.posicao = k + 1; delete x.ordem; });
    return { linhas: linhas, erros: erros };
  }

  /* Lê o Ranking pela própria página /h385- do fórum, aberta num iframe oculto da mesma origem: quem busca os dados é o
     script do h385 (a Central não chama o endpoint dele). Espera #rankingContent .row por até ESPERA_H385 ms. Só leitura:
     nada é clicado nem enviado. Na prévia, um HTML de mentira (dados/exemplo-ranking.html). */
  var ESPERA_H385 = 30000; /* medido em 14/12: a lista do h385 apareceu em ~11 s */
  function lerRankingDoH385() {
    if (estado.dados && estado.dados.exemplo) return fetch('dados/exemplo-ranking.html').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); });
    return new Promise(function (ok, falha) {
      var fr = document.createElement('iframe'), fim = Date.now() + ESPERA_H385, relogio;
      fr.hidden = true;
      fr.setAttribute('aria-hidden', 'true');
      fr.tabIndex = -1;
      function acaba(f, v) { clearInterval(relogio); if (fr.parentNode) fr.parentNode.removeChild(fr); f(v); }
      fr.src = '/h385-';
      document.body.appendChild(fr);
      relogio = setInterval(function () {
        try {
          var c = fr.contentDocument && fr.contentDocument.getElementById('rankingContent');
          if (c && c.querySelector('.row')) return acaba(ok, c.innerHTML);
        } catch (e) { return acaba(falha, e); }
        if (Date.now() > fim) acaba(falha, new Error('O Ranking Interno não apareceu a tempo.'));
      }, 300);
    });
  }

  /* O destaque do mês: quem tem mais pontos. Empate no topo a Central não desempata: devolve os empatados e o ministro escolhe.
     Ranking sem ponto nenhum (recém-zerado) não tem destaque. */
  function destaqueDoMes(linhas) {
    var l = (linhas || []).slice().sort(function (a, b) { return b.pontos - a.pontos; });
    if (!l.length || l[0].pontos <= 0) return { topo: [], pontos: 0, empate: false, podio: [] };
    var topo = l.filter(function (x) { return x.pontos === l[0].pontos; }).map(function (x) { return x.nick; });
    return { topo: topo, pontos: l[0].pontos, empate: topo.length > 1,
      podio: l.slice(0, 3).map(function (x, k) { return { posicao: k + 1, nick: x.nick, pontos: x.pontos }; }) };
  }

  /* O texto do post do destaque mensal, em texto puro (sem modelo de BBCode ainda; spec rh-integracao): o Instrutor do Mês, os
     pontos e os três primeiros. Não cita prêmio (RI e t37828 divergem; os lembretes da tela trazem o do RI). Devolve null se não
     há destaque, ou se há empate no topo e `escolhido` não é um dos empatados (a Central não desempata). */
  function textoPostDestaque(nomeMes, destaque, escolhido) {
    if (!destaque || !destaque.topo || !destaque.topo.length) return null;
    var nick = destaque.empate ? escolhido : destaque.topo[0];
    if (!nick || destaque.topo.indexOf(nick) < 0) return null;
    function pts(n) { return n + (n === 1 ? ' ponto' : ' pontos'); }
    var linhas = ['Instrutor do Mês de ' + nomeMes, nick + ', ' + pts(destaque.pontos), '', 'Os três primeiros:'];
    destaque.podio.forEach(function (p) { linhas.push(p.posicao + 'º ' + p.nick + ', ' + pts(p.pontos)); });
    return linhas.join('\n');
  }

  /* O que fica com a pessoa no dia 03. A Central não faz nenhum destes passos. A ordem põe o Backup antes de zerar e zerar por último. */
  var LEMBRETES_DESTAQUE = [
    { id: 'backup', texto: 'Fazer o Backup do Ranking Interno (antes de zerar).', fonte: 'Spec do RH (botão Backup do Ranking Interno); RI, cap. V, art. 1º, I (o Ranking zera todo mês)' },
    { id: 'diario', texto: 'Postar o destaque do mês no Diário Oficial dos INS.', fonte: 'RI, cap. II, art. 2º, VI' },
    { id: 'emblema', texto: 'Dar ao Instrutor do Mês o emblema "[RCC] Melhor Policial do Mês" por 30 dias.', fonte: 'RI, cap. V, art. 1º, II' },
    { id: 'medalha', texto: 'Dar a medalha no perfil do System.', fonte: 'RI, cap. V, art. 1º, II' },
    { id: 'zerar', texto: 'Zerar o Ranking Interno.', fonte: 'RI, cap. V, art. 1º, I' }
  ];

  /* ---------- Tela: Destaque mensal e Ranking zerado ---------- */

  function telaDestaqueMensal(raiz) {
    var hoje = agoraRef(), ref = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1, 12);
    var nomeMes = ref.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    var chaveMes = 'destaque-mensal:' + ref.getFullYear() + '-' + ('0' + (ref.getMonth() + 1)).slice(-2);
    var feitos = leLocal(chaveMes, {}) || {}, escolhido = '', revisao = 0;
    regiaoAnuncio(raiz);
    var painel = el('section', 'b-cartao b-registros');
    painel.setAttribute('aria-label', 'Passos do destaque do mês');
    raiz.appendChild(painel);

    /* Passo 1: a Central lê o Ranking; a caixa de colar fica de reserva. */
    var um = blocoQueAbre('1. Conferir o Instrutor do Mês', 'passo', { icone: 'estrela', aberto: true }), corpo = el('div', 'b-bloco-corpo');
    var topo = el('div', 'b-pessoas-topo'), quadro = el('div', 'b-pessoas-resumo'), origem = el('p', 'b-nota');
    var denovo = botaoComIcone('b-botao-sec', 'atualizar', 'Ler de novo'), lugar = el('div');
    quadro.appendChild(el('p', null, 'Confira se os pontos são de ' + nomeMes + '.'));
    origem.setAttribute('role', 'status');
    quadro.appendChild(origem);
    topo.appendChild(quadro);
    denovo.type = 'button';
    topo.appendChild(denovo);
    corpo.appendChild(topo);
    lugar.setAttribute('aria-live', 'polite');
    corpo.appendChild(lugar);

    var manual = dobra('Conferir ou preencher o Ranking à mão', 'corrigir'), f = el('form'), rot = el('label', 'b-campo-texto'), caixa = el('textarea', 'b-colar');
    manual.appendChild(passos([
      'Abra o Ranking Interno na aba Ranking.',
      'Copie os primeiros colocados, com todos os empatados.',
      'Cole nick e pontos, como "Teste001a 120", e toque em Ver o destaque.'
    ]));
    f.appendChild(linkForum('h385-', 'Abrir o Ranking Interno'));
    rot.appendChild(el('span', null, 'Topo do Ranking (um por linha)'));
    caixa.spellcheck = false;
    caixa.placeholder = '1. Teste001a 120\n2. Teste002b 98\n3. Teste003c 75';
    rot.appendChild(caixa);
    f.appendChild(rot);
    var b = botaoComIcone('b-botao', 'olho', 'Ver o destaque');
    b.type = 'submit';
    f.appendChild(b);
    manual.appendChild(f);
    corpo.appendChild(manual);
    um.bloco.appendChild(corpo);
    painel.appendChild(um.bloco);

    /* Passo 2: o que a Central não faz, na ordem do Regimento, com o texto do post na linha do post. */
    var dois = blocoQueAbre('2. Postar, premiar e zerar', 'passo', { icone: 'confere' });
    painel.appendChild(dois.bloco);

    function marcaPendencias() {
      var n = LEMBRETES_DESTAQUE.filter(function (l) { return !feitos[l.id]; }).length;
      dois.marca(n ? selo('Falta ' + n + ' de ' + LEMBRETES_DESTAQUE.length, 'obra') : selo('Feito', 'hoje'));
    }
    function lembretes(textoPost) {
      while (dois.bloco.childNodes.length > 1) dois.bloco.removeChild(dois.bloco.lastChild);
      dois.bloco.appendChild(el('p', 'b-painel-dica', 'Faça à mão, nesta ordem, e marque aqui. O Backup vem antes; zerar é o último.'));
      var ul = el('ul', 'b-bloco-lista');
      LEMBRETES_DESTAQUE.forEach(function (l) {
        var cx = el('input'), post = l.id === 'diario';
        cx.type = 'checkbox';
        cx.checked = !!feitos[l.id];
        cx.addEventListener('change', function () { if (cx.checked) feitos[l.id] = true; else delete feitos[l.id]; guardaLocal(chaveMes, feitos); marcaPendencias(); });
        var li = linhaPessoa({ nick: l.texto, caixa: cx, sub: l.fonte + (post && !textoPost ? '. O texto do post sai do passo 1.' : ''),
          acao: post && textoPost ? botaoCopiar('o texto do post do destaque', function () { return textoPost; }, 'Copiar o texto do post') : null });
        if (post) li.className += ' b-linha-longa';
        ul.appendChild(li);
      });
      dois.bloco.appendChild(ul);
      if (textoPost) {
        var ver = dobra('Ver o texto do post', 'registro'), caixaPost = el('textarea', 'b-texto-pronto');
        ver.appendChild(el('p', 'b-nota', 'Texto puro. Cole no editor do fórum e aplique a formatação.'));
        caixaPost.readOnly = true;
        caixaPost.rows = textoPost.split('\n').length;
        caixaPost.value = textoPost;
        caixaPost.setAttribute('aria-label', 'Texto do post do destaque mensal');
        ver.appendChild(caixaPost);
        dois.bloco.appendChild(ver);
      }
      marcaPendencias();
    }

    /* Sem resultado na tela, o passo 2 também não oferece texto de uma leitura velha. */
    function limpa() { lugar.textContent = ''; um.marca(null); lembretes(null); }

    function desenha(lido) {
      limpa();
      if (lido.erros.length) lugar.appendChild(errosDeLinha(lido.erros));
      var d = destaqueDoMes(lido.linhas), aviso = lido.erros.length ? selo('Confira ' + lido.erros.length + (lido.erros.length === 1 ? ' linha' : ' linhas'), 'erro') : null;
      if (!d.topo.length) {
        um.marca(aviso || selo('Sem destaque', 'obra'));
        lugar.appendChild(el('p', 'b-painel-nota', 'Sem destaque. Cole ao menos um nick com pontos acima de zero.'));
        return;
      }
      if (d.empate && d.topo.indexOf(escolhido) < 0) {
        um.marca(aviso || selo('Escolha no empate', 'erro'));
        grupoPessoas(lugar, 'Empate no 1º lugar', d.topo.map(function (nick) {
          var bt = botaoComIcone('b-botao-sec', 'certo', 'Escolher ' + nick);
          bt.type = 'button';
          bt.addEventListener('click', function () { escolhido = nick; desenha(lido); um.bloco.firstChild.focus(); anuncia(nick + ' escolhido como Instrutor do Mês.'); });
          return linhaPessoa({ nick: nick, acao: bt });
        }), { conta: true, larga: true, tag: 'h3', alerta: true, nota: d.topo.length + ' pessoas com ' + d.pontos + ' pontos. A Central não desempata: escolha quem é o Instrutor do Mês.' });
        return;
      }
      var nick = d.empate ? escolhido : d.topo[0];
      um.marca(aviso || selo(nick, 'hoje'));
      grupoPessoas(lugar, 'Instrutor do Mês de ' + nomeMes, [linhaPessoa({ nick: nick, valor: d.pontos + ' pontos',
        sub: d.empate ? 'Escolhido entre ' + d.topo.length + ' empatados' : '', acao: botaoCopiar('o nick ' + nick, function () { return nick; }, 'Copiar o nick') })],
        { semConta: true, larga: true, tag: 'h3' });
      grupoPessoas(lugar, 'Os três primeiros', d.podio.map(function (p) { return linhaPessoa({ nick: p.posicao + 'º ' + p.nick, semPerfil: true, valor: p.pontos + ' pontos', apoio: true }); }),
        { semConta: true, larga: true, tag: 'h3', nota: 'O Regimento só dá prêmio ao 1º (emblema por 30 dias e medalha). O tópico do Ranking ainda cita HC para o 1º e câmbios para o 2º e o 3º: confirme com a Liderança qual vale.' });
      lembretes(textoPostDestaque(nomeMes, d, escolhido));
    }

    f.addEventListener('submit', function (e) { e.preventDefault(); revisao++; escolhido = ''; origem.className = 'b-nota'; origem.textContent = 'Texto colado por você.'; desenha(rankingDoTexto(caixa.value)); });

    caixa.addEventListener('input', function () {
      revisao++;
      limpa();
      origem.className = 'b-nota';
      origem.textContent = 'Toque em Ver o destaque para conferir o texto alterado.';
    });
    /* Leitura automática do h385; falhou, abre a caixa de colar. */
    function le() {
      var pedido = ++revisao;
      origem.className = 'b-nota';
      origem.textContent = 'Lendo o Ranking Interno...';
      denovo.disabled = true;
      lerRankingDoH385().then(function (html) {
        if (pedido !== revisao) return;
        var lido = rankingDoHtml(html);
        if (!lido.linhas.length) throw new Error('vazio');
        var h = agoraRef();
        origem.textContent = 'Lido do Ranking Interno às ' + doisDigitos(h.getHours()) + ':' + doisDigitos(h.getMinutes()) + ' de ' + doisDigitos(h.getDate()) + '/' + doisDigitos(h.getMonth() + 1) + '.';
        caixa.value = lido.linhas.map(function (x) { return x.nick + ' ' + x.pontos; }).join('\n');
        escolhido = '';
        desenha(lido);
      }).catch(function () {
        if (pedido !== revisao) return;
        manual.open = true;
        um.marca(selo('Não li o Ranking', 'erro'));
        origem.className = 'b-nota b-erro';
        origem.textContent = 'Não deu para ler o Ranking Interno. Tente de novo ou preencha abaixo.';
      }).then(function () { denovo.disabled = false; });
    }
    denovo.addEventListener('click', le);
    lembretes(null);
    le();
  }

  TELAS['destaque-mensal'] = telaDestaqueMensal;
  function mudancaDaOuvidoria(item, posts) {
    if (item.veredito !== 'Aprovado') return { erro: 'Confira a redação final aprovada com correção.' };
    var candidatos = posts.filter(function (post) {
      return propostasDoTopico(post).some(function (p) { return p.ordem === item.ordem; });
    });
    if (candidatos.length !== 1) return { erro: candidatos.length ? 'Ordem repetida na Ouvidoria. Confira a proposta.' : 'Proposta não localizada na Ouvidoria.' };
    var textoPost = candidatos[0], proposta = propostasDoTopico(textoPost)[0];
    if ((textoPost.match(/N[úu]mero\s+de\s*ordem:\s*\d+/gi) || []).length !== 1 ||
        !proposta.nick || proposta.nick.toLowerCase() !== item.nick.toLowerCase()) {
      return { erro: 'Confira a ordem e o autor na Ouvidoria.' };
    }
    if (proposta.carimbo && proposta.carimbo !== item.veredito) return { erro: 'O carimbo difere do veredito. Confira a redação aprovada.' };
    // A descrição inteira precisa ser uma única instrução. Não interpretar trechos de texto livre.
    var partes = textoPost.split(/Descri[çc][ãa]o:/i);
    var descricao = partes.length === 2 ? partes[1].trim() : '';
    descricao = descricao.replace(/(?:Enviado ao Minist[ée]rio\s*)?Veredito:\s*Aprovado\.?$/i, '').trim();
    if (/Veredito:|Enviado ao Minist[ée]rio/i.test(descricao)) return { erro: 'Confira o carimbo da proposta e a redação final.' };
    var m = /^Antes:\s*«([^«»]+)»\s*Depois:\s*«([^«»]+)»\.?$/i.exec(descricao) ||
      /^Antes:[ \t]*([^«»\r\n]+)\r?\nDepois:[ \t]*([^«»\r\n]+)$/i.exec(descricao) ||
      /^Substitua\s+“([^“”]+)”\s+por\s+“([^“”]+)”\.?$/i.exec(descricao);
    if (!m) return { erro: 'Confira o texto atual e a redação aprovada. A proposta não traz uma troca inequívoca.' };
    return { antes: m[1], depois: m[2] };
  }

  function prepararImplementacao(item, posts, documentos, ajuste) {
    var troca = ajuste || mudancaDaOuvidoria(item, posts);
    if (troca.erro) return troca;
    var antes = troca.antes, depois = troca.depois;
    if (!antes || !antes.trim() || !depois || !depois.trim() || antes === depois) {
      return { erro: 'Confira o trecho atual e a nova redação. Os dois precisam estar preenchidos e ser diferentes.' };
    }
    var indice = -1, pos;
    for (var i = 0; i < documentos.length; i++) {
      var texto = documentos[i].texto, inicio = texto.indexOf(antes);
      if (inicio < 0) continue;
      if (indice !== -1 || texto.indexOf(antes, inicio + 1) >= 0) {
        return { erro: 'O trecho aparece mais de uma vez. Inclua mais contexto para localizar uma única passagem.' };
      }
      indice = i;
      pos = inicio;
    }
    if (indice < 0) return { erro: documentos.length ? 'Trecho não encontrado. Confira a versão do documento.' : 'Adicione as cópias atuais dos documentos.' };
    var doc = documentos[indice], original = doc.texto;
    var prefixo = original.slice(0, pos);
    return {
      indice: indice, nome: doc.nome, antes: antes, depois: depois, original: original,
      resultado: prefixo + depois + original.slice(pos + antes.length),
      linha: prefixo.split(/\r\n?|\n/).length
    };
  }

  /* Só destinos fixos. A proposta descreve a troca, nunca fornece o endereço a consultar. */
  var PAGINAS_INS = [
    { nome: 'Regimento Interno', url: 'https://sites.google.com/view/instrutores-da-rcc/regimento-interno' },
    { nome: 'Código Penal', url: 'https://sites.google.com/view/instrutores-da-rcc/c%C3%B3digo-penal' }
  ];

  function fontesDoSite(resposta) {
    var docs = resposta && !resposta.erro && Array.isArray(resposta.documentos) ? resposta.documentos : [];
    return PAGINAS_INS.map(function (fonte) {
      var encontrados = docs.filter(function (d) { return d && d.url === fonte.url && d.nome === fonte.nome; });
      var texto = encontrados.length === 1 && encontrados[0].texto;
      return typeof texto === 'string' && texto.trim()
        ? { nome: fonte.nome, url: fonte.url, texto: texto } : { falha: fonte.nome };
    });
  }

  function textoDoManual(html) {
    var doc = textoDoHtml(html).doc;
    if (doc.querySelector('form input[type=password]')) return '';
    var primeiro = doc.querySelector('.post .content, .postbody .content, .post .postbody');
    if (!primeiro) return '';
    var corpo = primeiro.querySelector('.content') || primeiro;
    corpo.querySelectorAll('script,style,.signature,.postprofile,.post-options,.post-footer,.author,.edited-message').forEach(function (n) { n.remove(); });
    corpo.querySelectorAll('br,p,div,li,tr,h1,h2,h3,h4,h5,h6').forEach(function (n) { n.after('\n'); });
    return corpo.textContent.replace(/\u00a0/g, ' ').replace(/[ \t]*\n+/g, '\n').trim();
  }

  function lerFontesDaImplementacao() {
    var api = window.CM_API || (document.querySelector('meta[name="api"]') || {}).content;
    var pedido = { consulta: 'documentos', nick: estado.quem.nick, id: estado.quem.id };
    var sites = api ? fetch(api, { method: 'POST', body: JSON.stringify(pedido) })
      .then(function (r) { return r.ok ? lerJson(r) : null; }).catch(function () { return null; }) : Promise.resolve(null);
    var manuais = MINISTERIOS.map(function (m) {
      var nome = 'Manual de ' + m.nome, caminho = '/' + m.manual + '-';
      return lerPagina(caminho).then(function (html) {
        var texto = textoDoManual(html);
        return texto ? { nome: nome, url: FORUM + caminho.slice(1), texto: texto } : { falha: nome };
      }).catch(function () { return { falha: nome }; });
    });
    return Promise.all([sites.then(fontesDoSite), Promise.all(manuais)]).then(function (grupos) {
      var fontes = grupos[0].concat(grupos[1]);
      return {
        documentos: fontes.filter(function (f) { return f.texto; }),
        falhas: fontes.filter(function (f) { return f.falha; }).map(function (f) { return f.falha; })
      };
    });
  }

  /* A cópia aceita sobrevive à releitura. Se o original mudou, não sobrepor novas trocas à versão antiga. */
  function atualizarFontesDaMesa(mesa, leitura) {
    var docs = mesa.documentos;
    mesa.falhas = leitura.falhas.slice();
    leitura.documentos.forEach(function (fonte) {
      var doc = docs.find(function (d) { return d.url === fonte.url; });
      if (!doc) {
        docs.push({ nome: fonte.nome, url: fonte.url, texto: fonte.texto, publicado: fonte.texto });
      } else if (doc.publicado !== fonte.texto) {
        if (doc.texto === doc.publicado) doc.publicado = doc.texto = fonte.texto;
        else mesa.falhas.push(fonte.nome + ' mudou após o aceite. Guarde o rascunho e recarregue a página');
      }
    });
  }

  /* O lote carimbado não tem mais uma primeira ordem sem carimbo. Usar a abertura mais
     recente da Ouvidoria que já tenha decisão, sem incluir outra numeração da planilha. Sem decisão nenhuma, vale a
     abertura mais recente com ordem pendente. */
  function loteDocumentacao(d, de, ate) {
    var propostas = propostasDoTopico(d.posts || []);
    var entrada = { registros: d.registros, propostas: propostas, deOrdem: de, ateOrdem: ate };
    var v = vereditosDaSemana(entrada);
    if (de || !v.precisaDeOrdem || !v.ateOrdem) return v;
    var ordens = propostas.filter(function (p) { return p.tipoDoPost === 'proposta' && p.ordem <= v.ateOrdem; })
      .map(function (p) { return p.ordem; });
    var lidos = d.registros.filter(function (r) { return ordens.indexOf(r.ordem) >= 0; });
    if (!lidos.length) return v;
    var decisoes = lidos.filter(function (r) { return vereditoDoH380_(r.veredito) !== 'Pendente'; });
    var ultima = Math.max.apply(null, (decisoes.length ? decisoes : lidos).map(function (r) { return r.ordem; }));
    var inicio = propostas.filter(function (p) { return p.tipoDoPost === 'aviso' && p.proximo <= ultima; }).pop();
    entrada.deOrdem = inicio ? inicio.proximo : Math.min.apply(null, ordens);
    return vereditosDaSemana(entrada);
  }

  function pedidoDocumentacao(p) {
    var api = window.CM_API || (document.querySelector('meta[name="api"]') || {}).content;
    var quem = estado.quem, chave = chaveGuardada(quem);
    if (!chave) return Promise.resolve({ precisaChave: true });
    if (!api) return Promise.reject(new Error('Servidor indisponível.'));
    var corpo = Object.assign({}, p, { nick: quem.nick, id: quem.id, chave: chave });
    return fetch(api, { method: 'POST', body: JSON.stringify(corpo) }).then(lerJson);
  }

  function mesmaTrocaDoc(a, b) {
    return a.url === b.url && a.antes === b.antes && a.depois === b.depois && a.linha === b.linha;
  }

  function guardarTrocaDoc(mesa, item, r, aceitar) {
    var salvo = mesa.salvos[item.ordem], versao = salvo ? salvo.versao : 0;
    var troca = { antes: r.antes, depois: r.depois, linha: r.linha, url: mesa.documentos[r.indice].url };
    if (!mesa.exemplo && !troca.url) return Promise.reject(new Error('Só documentos oficiais podem ser compartilhados.'));
    if (!aceitar && salvo && mesmaTrocaDoc(salvo, troca)) return Promise.resolve(salvo);
    var p = { acao: aceitar ? 'doc_aceitar' : 'doc_salvar', ordem: item.ordem, versao: versao };
    if (!aceitar) Object.assign(p, troca, { nickAutor: item.nick, veredito: item.veredito });
    var pedido;
    if (mesa.exemplo) {
      var cache = leLocal('previa:trocas', {});
      if ((cache[item.ordem] ? cache[item.ordem].versao : 0) !== versao) {
        return Promise.reject(new Error('Outra aba alterou a simulação.'));
      }
      var demo = Object.assign({}, p, troca, { nickAutor: item.nick, veredito: item.veredito,
        versao: versao + 1, estado: aceitar ? 'aceito' : 'pendente' });
      cache[item.ordem] = demo;
      guardaLocal('previa:trocas', cache);
      pedido = Promise.resolve({ rascunho: demo });
    } else pedido = pedidoDocumentacao(p);
    return pedido.then(function (retorno) {
      if (retorno.precisaChave) {
        esquecerChave();
        throw new Error('Confira sua chave ao reabrir a Implementação.');
      }
      if (retorno.erro) throw new Error(retorno.erro);
      var x = retorno.rascunho;
      if (!x || x.ordem !== item.ordem || !Number.isSafeInteger(x.versao) || x.versao <= versao || !mesmaTrocaDoc(x, troca) ||
          x.estado !== (aceitar ? 'aceito' : 'pendente')) throw new Error('Versão divergente. Atualize os vereditos.');
      mesa.salvos[item.ordem] = x;
      return x;
    });
  }

  function restaurarTrocasDoc(mesa, itens, salvos) {
    itens.forEach(function (item) {
      var x = salvos.find(function (s) { return s.ordem === item.ordem && s.nickAutor === item.nick && s.veredito === item.veredito; });
      if (!x || mesa.salvos[item.ordem]) return;
      mesa.salvos[item.ordem] = x;
      mesa.ajustes[item.ordem] = { antes: x.antes, depois: x.depois };
      if (x.estado !== 'aceito') return;
      var r = prepararImplementacao(item, [], mesa.documentos, x);
      if (r.erro || r.linha !== x.linha || mesa.documentos[r.indice].url !== x.url) {
        mesa.divergencias[item.ordem] = 'Aceite registrado. O texto atual não permite recompor a cópia. Confira o original.';
        return;
      }
      mesa.documentos[r.indice].texto = r.resultado;
      mesa.aceites[item.ordem] = r;
    });
  }

  /* A Ouvidoria traz só as últimas páginas. Um rascunho anterior tem de continuar
     acessível, sem herdar o prazo ou as marcas do domingo selecionado. */
  function rascunhosDeOutrosLotes(d, atuais) {
    var recentes = {};
    d.registros.forEach(function (r) {
      var anterior = recentes[r.ordem];
      if (!anterior || dataHoraNum_(r.dataHora) >= dataHoraNum_(anterior.dataHora)) recentes[r.ordem] = r;
    });
    var outros = [];
    d.rascunhos.forEach(function (x) {
      var r = recentes[x.ordem];
      if (!r || atuais.some(function (i) { return i.ordem === x.ordem; })) return;
      var v = vereditoDoH380_(r.veredito);
      if ((v === 'Aprovado' || v === 'Aprovado com correção') && v === x.veredito && x.nickAutor === r.nick) {
        outros.push({ ordem: r.ordem, nick: r.nick, tipo: r.tipo, veredito: v, salvo: true });
      }
    });
    return outros;
  }
  /* Executado pelo favorito no System. A ficha precisa estar vazia.
     O operador escolhe o tipo e confirma o contemplado no próprio System. */
  function favoritoMedalhasSystem() {
    if (location.origin !== 'https://system.policercc.com.br' || location.pathname !== '/requerimentos/gratificacoes-gerais') {
      alert('Abra Gratificações gerais no System e escolha Temporárias.');
      return;
    }
    var dados = prompt('Cole o resumo copiado em Medalhas de projetos.');
    if (!dados) return;
    var m = dados.match(/^(Projeto aprovado \| Ordem|Projetos aprovados \| Ordens) ([1-9]\d{0,8}(?:, [1-9]\d{0,8})*) \| ([A-Za-z0-9_.:!-]{1,32}) \| (\+[1-9]\d*)$/);
    if (!m || m[0] !== dados) { alert('Resumo inválido. Copie de novo na Central ou preencha à mão.'); return; }
    var ordens = m[2].split(', '), nick = m[3], total = '+' + (ordens.length * 20);
    if (new Set(ordens).size !== ordens.length || total !== m[4] || (ordens.length === 1) !== (m[1] === 'Projeto aprovado | Ordem')) {
      alert('Confira as ordens e o total na Central.');
      return;
    }
    var motivo = (ordens.length === 1 ? 'Projeto aprovado na Ouvidoria, ordem ' : 'Projetos aprovados na Ouvidoria, ordens ') + m[2];

    function unico(seletor, texto) {
      var todos = document.querySelectorAll(seletor);
      if (texto) todos = Array.from(todos).filter(function (e) { return e.innerText.trim() === texto; });
      if (todos.length !== 1) return null;
      var campo = todos[0];
      return campo.getClientRects().length && getComputedStyle(campo).visibility === 'visible' &&
        !campo.disabled && !campo.readOnly && campo.getAttribute('aria-disabled') !== 'true' ? campo : null;
    }
    function confere() {
      var titulo = unico('h1'), tipo = unico('[role="combobox"]', 'Temporárias');
      var aluno = unico('input[placeholder="Busque ou digite o nick e pressione espaço, Enter, vírgula ou /"]');
      var valor = unico('input[name="medals"]'), motivo = unico('input[name="reason"]');
      if (!titulo || titulo.innerText.trim() !== 'Formulário de Gratificações Temporárias' ||
          !tipo || tipo.getAttribute('aria-expanded') === 'true' ||
          !aluno || aluno.value || !valor || !motivo || !aluno.form || aluno.form !== valor.form || aluno.form !== motivo.form) return null;
      var linha = aluno.parentElement, caixa = linha.parentElement, grupo = caixa.parentElement;
      if (linha.tagName !== 'DIV' || linha.children.length !== 1 || caixa.tagName !== 'DIV' || caixa.children.length !== 1 ||
          caixa.textContent.trim() || grupo.tagName !== 'DIV' || grupo.parentElement !== aluno.form ||
          grupo.children.length !== 3 || grupo.children[0].tagName !== 'LABEL' || grupo.children[1] !== caixa ||
          grupo.children[2].tagName !== 'P' || !grupo.children[0].innerText.includes('Policial(is) contemplado(s)')) return null;
      return { aluno: aluno, valor: valor, motivo: motivo };
    }
    function preencher(campo, texto) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(campo, texto);
      campo.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (!confirm('Temporárias: ' + total + ' para ' + nick + '. ' + motivo + '. Preparar os campos sem selecionar nem enviar?')) return;
    var ficha = confere();
    if (!ficha || ficha.valor.value || ficha.motivo.value) {
      alert('Confira Temporárias e use uma ficha vazia. Se a tela mudou, use a cópia por campo.');
      return;
    }
    preencher(ficha.valor, total);
    ficha = confere();
    if (!ficha || ficha.valor.value !== total || ficha.motivo.value) {
      alert('Confira o número e complete o motivo à mão. Nada foi enviado.');
      return;
    }
    preencher(ficha.motivo, motivo);
    ficha = confere();
    if (!ficha || ficha.valor.value !== total || ficha.motivo.value !== motivo) {
      alert('Confira o motivo e busque o nick à mão. Nada foi enviado.');
      return;
    }
    preencher(ficha.aluno, nick);
    alert('Selecione apenas ' + nick + ' na busca e confira ' + total + ' e o motivo antes de enviar no System.');
  }

  function autoresMedalhasSystem(itens) {
    var porNick = new Map(), vistas = new Set();
    for (var i = 0; i < itens.length; i++) {
      var item = itens[i], ordem = String(item.ordem), nick = String(item.nick || '').trim();
      if (!nick || item.medalhas !== 20 || !/^[1-9]\d{0,8}$/.test(ordem) || vistas.has(ordem)) return [];
      vistas.add(ordem);
      var chave = nick.toLowerCase();
      if (!porNick.has(chave)) porNick.set(chave, { nick: nick, ordens: [] });
      porNick.get(chave).ordens.push(ordem);
    }
    return Array.from(porNick.values());
  }

  function painelMedalhasSystem(itens) {
    var painel = el('section', 'b-cartao'), rotulo = el('label', 'b-campo-texto'), escolha = el('select');
    painel.appendChild(tituloSecao('Medalhas temporárias por projeto', 'estrela'));
    painel.appendChild(el('p', 'b-nota', 'Confira os avisos do lote e se a ordem já foi premiada. Abra Gratificações gerais e troque “Efetivas: Grupos de Tarefa” por “Temporárias”.'));
    var autores = autoresMedalhasSystem(itens);
    if (!autores.length) {
      painel.appendChild(el('p', 'b-erro', 'Confira se há ordens repetidas ou dados inválidos na Documentação antes de lançar medalhas.'));
      return painel;
    }
    rotulo.appendChild(el('span', null, 'Autor para conferir'));
    autores.forEach(function (item, i) {
      var opcao = el('option', null, item.nick + ' · +' + (item.ordens.length * 20));
      opcao.value = String(i);
      escolha.appendChild(opcao);
    });
    rotulo.appendChild(escolha);
    painel.appendChild(rotulo);
    var campos = el('div');
    campos.setAttribute('aria-live', 'polite');
    painel.appendChild(campos);
    function mostra() {
      campos.textContent = '';
      var item = autores[escolha.selectedIndex], ordens = item.ordens.join(', ');
      var total = '+' + (item.ordens.length * 20), unico = item.ordens.length === 1;
      var motivo = (unico ? 'Projeto aprovado na Ouvidoria, ordem ' : 'Projetos aprovados na Ouvidoria, ordens ') + ordens;
      campos.appendChild(el('p', 'b-nota', item.ordens.map(function (ordem) { return 'Ordem ' + ordem + ' (+20)'; }).join(' · ')));
      var lista = el('ul', 'b-linhas');
      lista.appendChild(linhaCopiar('Policial contemplado', item.nick));
      lista.appendChild(linhaCopiar('Número de medalhas', total));
      lista.appendChild(linhaCopiar('Motivo sugerido', motivo));
      campos.appendChild(lista);
      campos.appendChild(el('p', 'b-nota', 'Busque e selecione só esse policial. Confira o nick completo, copie o número e o motivo e revise antes de enviar. Lance o total uma única vez por autor.'));
      if (PREVIA || estado.dados.exemplo) {
        campos.appendChild(el('p', 'b-nota', 'Na prévia, o acesso ao System e o favorito ficam desativados.'));
        return;
      }
      campos.appendChild(botaoLink('https://system.policercc.com.br/requerimentos/gratificacoes-gerais', 'Abrir Gratificações gerais', 'registro'));
      if (!/^[A-Za-z0-9_.:!-]{1,32}$/.test(item.nick)) {
        campos.appendChild(el('p', 'b-nota', 'Para este nick, use a busca manual. O System separa nicks por vírgula, espaço ou barra.'));
        return;
      }
      var opcional = el('details');
      opcional.appendChild(el('summary', null, 'Preparar os campos com um favorito'));
      opcional.appendChild(el('p', 'b-nota', 'No computador, arraste “Medalhas de projetos” para a barra de favoritos. Copie o resumo aqui. No System, em Temporárias, abra o favorito com a ficha vazia, cole o resumo e confirme. Selecione o policial na busca e revise antes de enviar. Se ele não reconhecer a ficha, use os campos acima.'));
      var favorito = el('a', 'b-botao-sec', 'Medalhas de projetos');
      favorito.href = 'javascript:' + encodeURIComponent('(' + favoritoMedalhasSystem.toString() + ')()');
      favorito.setAttribute('draggable', 'true');
      favorito.addEventListener('click', function (e) { e.preventDefault(); });
      opcional.appendChild(favorito);
      opcional.appendChild(botaoCopiar('o resumo do projeto', function () {
        return (unico ? 'Projeto aprovado | Ordem ' : 'Projetos aprovados | Ordens ') + ordens + ' | ' + item.nick + ' | ' + total;
      }, 'Copiar resumo para o favorito'));
      campos.appendChild(opcional);
    }
    escolha.addEventListener('change', mostra);
    mostra();
    return painel;
  }
  /* Documentação: Ouvidoria dos INS (t33708), vereditos e pontos dos projetos, implementação.
     A conta mora no script/Consulta.gs (propostasDoTopico, fiscalizaOuvidoria, vereditosDaSemana...). Aqui só se lê a página,
     se desenha e se guarda a marca no navegador. A Central compartilha os rascunhos pelo servidor, não carimba post, não lança ponto no Ranking e não grava
     em planilha: quem faz isso é a pessoa escalada. A Implementação também lê os dois documentos oficiais pelo servidor da Central. */

  var TOPICO_OUVIDORIA = 33708;
  var URL_OUVIDORIA = FORUM + 't' + TOPICO_OUVIDORIA + '-';

  /* Na prévia, as páginas e o h380 são de mentira (dados/exemplo-documentacao.json, nicks inventados). */
  function exemploDocumentacao() {
    return fetch('dados/exemplo-documentacao.json').then(function (r) { return r.json(); });
  }

  /* O texto de cada post de uma página do tópico. Os seletores são os do fórum (phpBB/Forumotion); sem nenhum,
     vale o texto da página inteira e o Consulta.gs separa pelos "Nick:". */
  function postsDaPagina(html) {
    var p = textoDoHtml(html), seletores = ['.post .content', '.postbody .content', 'div.post'], achados = [];
    for (var i = 0; i < seletores.length && !achados.length; i++) achados = [].slice.call(p.doc.querySelectorAll(seletores[i]));
    return achados.length ? achados.map(function (e) {
      e.querySelectorAll('br,p,div,li').forEach(function (n) { n.after('\n'); });
      return e.textContent.replace(/\n+/g, '\n');
    }) : [p.texto];
  }

  /* As três últimas páginas da Ouvidoria, da mais antiga para a mais nova. Só GET. */
  function lerOuvidoria() {
    var prefixo = '/t' + TOPICO_OUVIDORIA;
    return lerPagina(prefixo + '-').then(function (html) {
      var p = textoDoHtml(html), maior = 0;
      [].slice.call(p.doc.querySelectorAll('a[href*="' + prefixo + 'p"]')).forEach(function (a) {
        var m = (a.getAttribute('href') || '').match(new RegExp(prefixo + 'p(\\d+)'));
        if (m && +m[1] > maior) maior = +m[1];
      });
      var pedidos = [maior ? lerPagina(prefixo + 'p' + maior + '-') : Promise.resolve(html)];
      for (var k = 1; k <= 2; k++) if (maior - 10 * k > 0) pedidos.push(lerPagina(prefixo + 'p' + (maior - 10 * k) + '-'));
      return Promise.all(pedidos);
    }).then(function (paginas) {
      var posts = [];
      paginas.reverse().forEach(function (h) { posts = posts.concat(postsDaPagina(h)); });
      return posts;
    });
  }

  /* Campo para colar o texto quando a Central não consegue ler sozinha (fora do fórum ou fórum fora do ar). */
  function areaColar(rotulo, botao, aoConferir) {
    var c = el('div', 'b-cartao');
    var r = el('label', 'b-campo-texto');
    r.appendChild(el('span', null, rotulo));
    var t = el('textarea');
    t.setAttribute('autocomplete', 'off');
    t.setAttribute('spellcheck', 'false');
    r.appendChild(t);
    c.appendChild(r);
    var b = botaoComIcone('b-botao', 'confere', botao);
    b.type = 'button';
    b.addEventListener('click', function () { aoConferir(t.value); });
    c.appendChild(b);
    return c;
  }

  /* Quinta: fiscalização da Ouvidoria. */
  function telaOuvidoria(raiz) {
    regiaoAnuncio(raiz);
    var lugar = el('div');
    raiz.appendChild(lugar);
    lugar.appendChild(el('p', 'b-vazio', 'Lendo a Ouvidoria no fórum.'));
    var exemplo = estado.dados && estado.dados.exemplo;
    var leitura = exemplo ? exemploDocumentacao().then(function (d) { return d.ouvidoria; }) : lerOuvidoria();
    leitura.then(function (posts) { mostra(posts, ''); }, function () {
      mostra(null, 'Não deu para ler a Ouvidoria no fórum (fora do ar, ou esta página não está no fórum). Abra o tópico, copie o texto das últimas páginas e cole abaixo.');
    });

    function mostra(posts, erro) {
      lugar.textContent = '';
      if (erro) lugar.appendChild(el('p', 'b-nota b-erro', erro));
      if (!posts) {
        lugar.appendChild(areaColar('Texto das últimas páginas da Ouvidoria', 'Conferir a numeração', function (t) {
          if (!t.trim()) return;
          mostra(t, '');
        }));
        lugar.appendChild(linkOuvidoria());
        return;
      }
      var itens = propostasDoTopico(posts), f = fiscalizaOuvidoria(itens);
      if (f.proximo == null) {
        lugar.appendChild(vazio('info', 'Não achei proposta com formulário', 'Nada para conferir neste trecho. Abra o tópico e confira a mão.', linkOuvidoria()));
        return;
      }
      var topo = el('div', 'b-pessoas-resumo');
      topo.appendChild(el('p', null, 'Li as ordens de ' + f.primeira + ' a ' + f.ultima + '.'));
      topo.appendChild(el('p', 'b-nota', 'Projeto ' + f.porTipo['Projeto'] + ', Sugestão ' + f.porTipo['Sugestão'] + ', Alteração/Correção ' + f.porTipo['Alteração/Correção'] + '.'));
      var painel = painelPessoas(topo, linkOuvidoria('Abrir a Ouvidoria'));
      painel.setAttribute('aria-label', 'Numeração da Ouvidoria');
      function linha(texto, sub) { return linhaPessoa({ nick: texto, semPerfil: true, sub: sub }); }
      function ordens(lista) { return lista.length ? [linha(listaEmTexto_(lista))] : []; }
      if (!f.faltando.length && !f.repetidas.length && !f.semFormulario.length && !f.semTipo.length) {
        painel.appendChild(el('p', 'b-painel-nota b-ok', 'Numeração em ordem neste trecho.'));
      } else {
        grupoConta(painel, 'Ordem que falta', ordens(f.faltando), 'Nenhuma neste trecho.', {
          total: f.faltando.length,
          nota: 'Pode estar numa página que a Central não leu: confira no tópico antes de cobrar.',
          acao: botaoCopiar('as ordens que faltam', function () { return f.faltando.join(', '); }, 'Copiar a lista') });
        grupoConta(painel, 'Ordem repetida', f.repetidas.map(function (r) { return linha(String(r.ordem), listaEmTexto_(r.nicks)); }), 'Nenhuma neste trecho.');
        grupoConta(painel, 'Post sem o formulário', f.semFormulario.map(function (s) { return linha(s.trecho); }), 'Nenhum neste trecho.');
        grupoConta(painel, 'Tipo sem marca, ou com mais de uma', ordens(f.semTipo), 'Nenhum neste trecho.', { total: f.semTipo.length, nota: 'O tipo decide os pontos do domingo: confira no post.' });
      }
      lugar.appendChild(duasColunas('', [painel], [cartaoAviso(f)]));
    }
  }

  function linkOuvidoria(texto) {
    return botaoLink(URL_OUVIDORIA, texto || 'Abrir a Ouvidoria no fórum', 'mensagem');
  }

  /* O aviso do fiscal com o próximo número. A marca "postei" fica por número, neste navegador. */
  function cartaoAviso(f) {
    var chave = 'ouvidoria-aviso:' + f.proximo, feito = !!leLocal(chave, false);
    var p = painelCorpo('Aviso do fiscal', 'mensagem'), c = p.corpo;
    c.appendChild(el('p', 'b-nota' + (f.precisaAviso ? ' b-erro' : ''), f.precisaAviso
      ? (f.avisoVisto == null ? 'Não achei aviso do fiscal neste trecho.' : 'O último aviso lido diz ' + f.avisoVisto + '.') + ' Falta postar o aviso com o próximo número, ' + f.proximo + '.'
      : 'O último aviso já diz ' + f.proximo + '.'));
    c.appendChild(el('p', null, f.aviso));
    c.appendChild(el('p', 'b-nota', 'Cole como texto e use a formatação do último aviso.'));
    var acoes = el('div', 'b-post-acoes');
    var copiar = botaoCopiar('o texto do aviso', function () { return f.aviso; }, 'Copiar o aviso');
    if (f.precisaAviso) copiar.className = 'b-botao b-botao-grande b-copiar';
    acoes.appendChild(copiar);
    c.appendChild(acoes);
    var marca = el('label', 'b-marcar'), caixa = el('input');
    caixa.type = 'checkbox';
    caixa.checked = feito;
    marca.appendChild(caixa);
    marca.appendChild(el('span', null, 'Postei o aviso com o número ' + f.proximo));
    caixa.addEventListener('change', function () { guardaLocal(chave, caixa.checked); anuncia(caixa.checked ? 'Aviso marcado como postado.' : 'Aviso desmarcado.'); });
    c.appendChild(marca);
    return p.painel;
  }

  /* A cópia de células tem tabulações. A lista antiga do h380 continua válida.
     Não aceitar só parte do lote se o leitor descartar uma ordem inválida. */
  function confereRegistrosOuvidoria(texto) {
    var registros, quantidade, colunas = [], ignoradas = 0;
    if (/^\s*(?:\[\s*[{\]]|\{)/.test(texto)) {
      var lista;
      try { lista = JSON.parse(texto); } catch (e) { return { erro: 'A lista está incompleta. Copie a lista inteira ou use as células da aba Vereditos.' }; }
      if (!Array.isArray(lista)) lista = lista.registros;
      if (!Array.isArray(lista) || lista.some(function (r) { return !r || typeof r.nick !== 'string' || typeof r.veredito !== 'string'; })) {
        return { erro: 'Confira se cada registro tem nick e veredito.' };
      }
      registros = registrosDoH380(lista);
      quantidade = lista.length;
    } else {
      var linhas = texto.split(/\r\n?|\n/).filter(function (l) { return l.trim(); }).map(function (l) { return l.split('\t'); });
      // A planilha tem até três linhas de título antes do cabeçalho.
      var titulos = new Map([
        ['ordem', 'Ordem'], ['nick', 'Nick'], ['veredito', 'Veredito'], ['vereditos', 'Veredito'],
        ['tipo', 'Tipo'], ['tema', 'Tema'], ['data', 'Data'], ['datahora', 'Data']
      ]);
      var inicio = linhas.slice(0, 4).findIndex(function (linha, i) {
        var cab = linha.map(function (c) { return titulos.get(semAcento_(c).replace(/[^a-z0-9]/g, '')) || ''; });
        if (registrosDaPlanilhaAvaliacao([cab]).faltam.length) return false;
        linhas[i] = cab;
        colunas = cab.filter(Boolean);
        ignoradas = cab.length - colunas.length;
        return true;
      });
      var duplicada = colunas.find(function (nome, i) { return colunas.indexOf(nome) !== i; });
      if (duplicada) return { erro: 'Coluna repetida: ' + duplicada + '. Copie apenas uma coluna de cada tipo.' };
      if (inicio > 0) {
        if (linhas.slice(0, inicio).some(function (l) { return l.some(function (c) { return /^\s*\d+\s*$/.test(c); }); })) {
          return { erro: 'Há números antes dos títulos. Confira as ordens e copie a partir do cabeçalho.' };
        }
        linhas = linhas.slice(inicio);
      }
      var leitura = registrosDaPlanilhaAvaliacao(linhas);
      if (leitura.faltam.length) return { erro: 'Copie também os títulos das colunas. Faltou localizar: ' + leitura.faltam.join(', ') + '.' };
      if (linhas.some(function (l) { return l.length !== linhas[0].length; })) {
        return { erro: 'As linhas têm tamanhos diferentes. Copie as mesmas colunas de uma só vez, sem quebras de linha dentro das células.' };
      }
      registros = leitura.registros;
      quantidade = linhas.length - 1;
    }
    if (!quantidade) return { erro: 'Inclua pelo menos um registro além dos títulos.' };
    if (registros.length !== quantidade || registros.some(function (r) { return !Number.isSafeInteger(r.ordem) || !r.nick; })) {
      return { erro: 'Confira se todas as linhas têm nick e número de ordem inteiro positivo.' };
    }
    var datas = new Map(), repetidas = new Set();
    for (var i = 0; i < registros.length; i++) {
      var item = registros[i], data = dataHoraNum_(item.dataHora);
      if (!datas.has(item.ordem)) datas.set(item.ordem, new Set());
      var anteriores = datas.get(item.ordem);
      if (anteriores.size) {
        if (!data || anteriores.has(0) || anteriores.has(data)) {
          return { erro: 'Ordem ' + item.ordem + ' repetida sem datas distintas. Confira a decisão e copie apenas a linha válida dessa ordem.' };
        }
        repetidas.add(item.ordem);
      }
      anteriores.add(data);
    }
    return { registros: registros, repetidas: Array.from(repetidas), colunas: colunas, ignoradas: ignoradas };
  }

  /* A Documentação lê a avaliação. Finanças mantém a lista do h380. */
  function fonteDosVereditos(lugar, aoPronto, financas) {
    var exemplo = estado.dados && estado.dados.exemplo;
    var dados = { registros: financas && !exemplo ? leLocal('h380:registros', null) : null, posts: null, erro: '', rascunhos: [] };

    function inicio() {
      lugar.textContent = '';
      dados.posts = null;
      dados.mesa = null;
      dados.colada = false;
      if (financas && dados.registros) return lerAOuvidoria();
      if (financas && !exemplo) return pedeH380();
      if (exemplo) return exemploDocumentacao().then(function (d) {
        dados.registros = registrosDoH380(d.h380);
        dados.rascunhos = Object.values(leLocal('previa:trocas', {}));
        lerAOuvidoria();
      });
      lugar.appendChild(el('p', 'b-vazio', 'Lendo os vereditos da avaliação…'));
      pedidoDocumentacao({ acao: 'doc_vereditos' }).then(function (d) {
        if (!lugar.isConnected) return;
        if (d.precisaChave) {
          var recusada = !!chaveGuardada(estado.quem);
          if (recusada) esquecerChave();
          return falha(recusada ? 'Sua chave não foi aceita e foi apagada deste navegador. Peça uma nova ao JokesD ou cole a lista.' :
            'A leitura automática e os rascunhos da equipe pedem a sua chave. Sem ela, cole a lista de registros.', recusada);
        }
        if (d.erro || !Array.isArray(d.registros) || !Array.isArray(d.rascunhos)) {
          return falha(d.erro || 'O servidor não devolveu os vereditos e rascunhos.');
        }
        dados.registros = d.registros;
        dados.rascunhos = d.rascunhos;
        lerAOuvidoria();
      }, function () { falha('Não foi possível ler os vereditos.'); });
    }

    /* Sem chave ou sem servidor, a função continua: a pessoa cola a lista, como antes da leitura automática. */
    function falha(mensagem, recusada) {
      lugar.textContent = '';
      lugar.appendChild(el('p', 'b-erro', mensagem));
      var barra = el('div', 'b-post-acoes');
      function botao(icone, texto, acao) {
        var b = botaoComIcone('b-botao-sec', icone, texto);
        b.type = 'button';
        b.addEventListener('click', acao);
        barra.appendChild(b);
      }
      if (recusada === undefined) botao('atualizar', 'Tentar de novo', inicio);
      else botao('escudo', 'Informar a chave', function () {
        var raiz = document.getElementById('conteudo');
        raiz.textContent = '';
        telaChave(raiz, recusada);
      });
      botao('colar', 'Colar a lista de registros', pedeH380);
      lugar.appendChild(barra);
    }

    function pedeH380() {
      lugar.textContent = '';
      lugar.appendChild(tituloSecao('Importar registros da Ouvidoria', 'colar'));
      var passos = el('ol');
      [
        'Abra a aba Vereditos da planilha [INS] Avaliação de Projetos. Se não tiver acesso, peça a lista à Documentação.',
        'Copie as células com os títulos Ordem, Nick e Vereditos (ou Veredito). Inclua também Tipo, Tema e Data se houver. A lista completa da Ouvidoria também funciona.',
        'Cole abaixo e confira os nomes e as ordens antes de usar. No celular, toque e segure o campo para colar.'
      ].forEach(function (passo) { passos.appendChild(el('li', null, passo)); });
      lugar.appendChild(passos);
      var previa = el('div');
      previa.setAttribute('aria-live', 'polite');
      var campo = areaColar('Registros copiados', 'Conferir registros', function (texto) {
        previa.textContent = '';
        var resultado = confereRegistrosOuvidoria(texto);
        if (resultado.erro) {
          previa.appendChild(el('p', 'b-nota b-erro', resultado.erro));
          return;
        }
        var r = resultado.registros;
        if (resultado.colunas.length) {
          previa.appendChild(el('p', 'b-nota', 'Colunas reconhecidas: ' + resultado.colunas.join(', ') + '.' +
            (resultado.ignoradas ? ' Colunas ignoradas: ' + resultado.ignoradas + '.' : '')));
        }
        var decididos = r.filter(function (item) { return vereditoDoH380_(item.veredito) !== 'Pendente'; });
        previa.appendChild(el('p', 'b-nota', 'Registros: ' + r.length + '. Com decisão: ' + decididos.length + '. Pendentes ou sem decisão reconhecida: ' + (r.length - decididos.length) + '.'));
        if (resultado.repetidas.length) previa.appendChild(el('p', 'b-nota b-erro', 'Ordens repetidas: ' + resultado.repetidas.join(', ') + '. Vale a linha mais recente de cada ordem. Confira as datas antes de usar.'));
        var detalhes = el('details', 'b-doc-painel');
        detalhes.open = r.length <= 5;
        detalhes.appendChild(el('summary', null, 'Conferir todos os registros (' + r.length + ')'));
        var lista = el('ul');
        r.forEach(function (item) {
          lista.appendChild(el('li', null, 'Ordem ' + item.ordem + ' · ' + item.nick + ' · ' + (item.tipo || 'Sem tipo') + ' · ' + vereditoDoH380_(item.veredito) + (item.dataHora ? ' · ' + item.dataHora : '')));
        });
        detalhes.appendChild(lista);
        previa.appendChild(detalhes);
        if (r.some(function (item) { return !item.tipo; })) previa.appendChild(el('p', 'b-nota b-erro', 'Falta o tipo de proposta em algum registro. Confira no tópico antes de lançar pontos ou medalhas.'));
        var usar = botaoComIcone('b-botao', 'confere', 'Usar esta lista');
        usar.type = 'button';
        usar.addEventListener('click', function () {
          dados.registros = r;
          dados.rascunhos = [];
          dados.colada = true;
          if (!exemplo) {
            guardaLocal('h380:registros', r);
            guardaLocal('h380:colado', new Date().toISOString());
          }
          lerAOuvidoria();
        });
        previa.appendChild(usar);
      });
      campo.addEventListener('input', function () { previa.textContent = ''; });
      lugar.appendChild(campo);
      lugar.appendChild(el('p', 'b-nota', exemplo ? 'Prévia de teste. Use só dados fictícios. Esta lista não será salva.' : 'Ao confirmar, a lista fica neste navegador para Medalhas de projetos. Uma nova lista substitui a anterior.'));
      lugar.appendChild(previa);
      if (dados.registros) {
        var cancelar = botaoComIcone('b-botao-sec', 'voltar', 'Manter a lista anterior');
        cancelar.type = 'button';
        cancelar.addEventListener('click', function () { aoPronto(dados); });
        lugar.appendChild(cancelar);
      }
    }

    function lerAOuvidoria() {
      lugar.textContent = '';
      lugar.appendChild(el('p', 'b-vazio', 'Lendo a Ouvidoria no fórum para ver quem já tem carimbo.'));
      var leitura = dados.posts && !dados.erro ? Promise.resolve(dados.posts) : (exemplo ? exemploDocumentacao().then(function (d) { dados.documentos = d.documentos; return d.ouvidoria; }) : lerOuvidoria());
      leitura.then(function (p) { dados.posts = p; dados.erro = ''; aoPronto(dados); }, function () {
        dados.posts = [];
        dados.erro = 'Não deu para ler a Ouvidoria no fórum. Diga a partir de qual ordem é o lote e confira os carimbos no tópico.';
        aoPronto(dados);
      });
    }

    return {
      inicio: inicio,
      pedeH380: pedeH380,
      dados: dados
    };
  }

  /* Domingo: vereditos e pontos dos projetos. Três passos: o atual aberto, os outros em uma linha. */
  function telaVereditos(raiz) {
    regiaoAnuncio(raiz);
    var lugar = el('div', 'b-ferramenta');
    raiz.appendChild(lugar);
    var exemplo = estado.dados && estado.dados.exemplo;
    var de = leLocal('vereditos:de', ''), ate = leLocal('vereditos:ate', '');
    var fonte = fonteDosVereditos(lugar, function () { mostra(); });

    function mostra() {
      lugar.textContent = '';
      var d = fonte.dados, v = loteDocumentacao(d, de, ate);
      if (d.erro) lugar.appendChild(el('p', 'b-nota b-erro', d.erro));
      lugar.appendChild(painelLote(v));
      if (!v.precisaDeOrdem && (v.linhas.length || v.pendentes.length)) lugar.appendChild(passosDoLote(v));
    }

    function resumoDoLote(v) {
      if (v.precisaDeOrdem) return v.motivo === 'tudo-carimbado' ? 'Todos os posts lidos já têm carimbo.' : 'Diga a partir de qual ordem é o lote.';
      var n = v.linhas.length, aprov = v.linhas.filter(function (l) { return l.aprovado; }).length;
      if (!n) return 'Nenhuma ordem com decisão neste lote.';
      return n + (n === 1 ? ' ordem: ' : ' ordens: ') + aprov + (aprov === 1 ? ' aprovada e ' : ' aprovadas e ') + (n - aprov) + (n - aprov === 1 ? ' reprovada.' : ' reprovadas.');
    }

    /* "A partir da ordem" e "até a ordem": a Central sugere, a pessoa pode trocar. */
    function painelLote(v) {
      var resumoLote = el('div', 'b-pessoas-resumo');
      resumoLote.appendChild(el('p', null, resumoDoLote(v)));
      resumoLote.appendChild(el('p', 'b-nota', exemplo ? 'Lista de exemplo.' : fonte.dados.colada ? 'Fonte: lista colada por você.' : 'Fonte: aba Vereditos da avaliação.'));
      var nova = botaoComIcone('b-botao-sec', 'atualizar', 'Atualizar vereditos');
      nova.addEventListener('click', fonte.inicio);
      var c = painelPessoas(resumoLote, nova), campos = el('div', 'b-painel-campos');
      c.setAttribute('aria-label', 'Lote da semana');
      function campo(rotulo, valor, grava) {
        var r = el('label', 'b-campo-num');
        r.appendChild(el('span', null, rotulo));
        var i = el('input');
        i.type = 'number';
        i.min = '1';
        i.inputMode = 'numeric';
        i.value = valor || '';
        i.addEventListener('change', function () { grava(i.value.trim()); });
        r.appendChild(i);
        campos.appendChild(r);
      }
      campo('A partir da ordem', de || v.deOrdem, function (x) { de = x; guardaLocal('vereditos:de', x); mostra(); });
      campo('Até a ordem', ate || v.ateOrdem, function (x) { ate = x; guardaLocal('vereditos:ate', x); mostra(); });
      c.appendChild(campos);
      function nota(texto) { c.appendChild(el('p', 'b-painel-nota', texto)); }
      if (v.precisaDeOrdem) {
        nota(v.motivo === 'tudo-carimbado' ? 'Para ver os pontos de um lote já carimbado, escolha a ordem inicial.' : 'Sem a Ouvidoria lida, a Central não sabe qual é o lote desta semana.');
        return c;
      }
      if (!v.linhas.length && !v.pendentes.length) nota('Confira a primeira e a última ordem.');
      if (v.pendentes.length) nota((v.pendentes.length === 1 ? 'Ainda pendente, esperando a função: ordem ' : 'Ainda pendentes, esperando a função: ordens ') + listaEmTexto_(v.pendentes) + '.');
      if (v.acimaDoTopico.length) nota('Deixei de fora ' + v.acimaDoTopico.length + ' registro(s) da lista com ordem acima de ' + v.ateOrdem + ' (outra numeração).');
      return c;
    }

    function passosDoLote(v) {
      var chave = 'vereditos:lancado:' + v.deOrdem, feitos = leLocal(chave, {}) || {};
      /* A marca guarda os pontos lançados: se o autor ganhou outra ordem no lote, volta a faltar. "true" é a marca antiga. */
      function lancado(a) { return feitos[a.nick] === true || feitos[a.nick] === a.pontos; }
      function faltaLancar() { return v.porAutor.filter(function (a) { return !lancado(a); }).length; }
      var atual = !v.fechada ? 1 : faltaLancar() ? 2 : 3, c = el('section', 'b-cartao b-registros');
      c.setAttribute('aria-label', 'Passos do lote');
      /* Tudo pendente: nada a carimbar nem a lançar, mas a função ainda se registra. */
      if (!v.linhas.length) {
        passoRegistro(c, v, true);
        return c;
      }
      passoCarimbos(c, v, atual === 1);
      passoPontos(c, v, atual === 2, { chave: chave, feitos: feitos, falta: faltaLancar, lancado: lancado });
      passoRegistro(c, v, atual === 3);
      return c;
    }

    function linhaVeredito(l) {
      var sub = el('span', 'b-linha-sub');
      sub.appendChild(el('span', null, (l.tipo || 'Tipo sem marca') + ', ' + l.veredito.toLowerCase() + (l.pontos ? ', ' + l.pontos + ' pontos' : '')));
      l.avisos.forEach(function (a) { sub.appendChild(el('span', 'b-fazer', a)); });
      var li = linhaPessoa({ nick: 'Ordem ' + l.ordem + ': ' + l.nick, semPerfil: true, sub: sub,
        acao: botaoCopiar('o carimbo da ordem ' + l.ordem, function () { return l.carimbo; }) });
      li.className += ' b-pedido';
      return li;
    }

    /* Quem já tem carimbo fica fechado, menos se houver aviso: aviso nunca se esconde. */
    function passoCarimbos(c, v, aberto) {
      var p = blocoQueAbre('1. Carimbar os posts', 'passo', { icone: 'confere', aberto: aberto }), corpo = el('div', 'b-bloco-corpo');
      function linhas(teste) { return v.linhas.filter(teste).map(linhaVeredito); }
      function carimbado(l) { return l.situacao === 'carimbado'; }
      var falta = v.linhas.filter(function (l) { return !carimbado(l); }).length;
      var comAviso = v.linhas.filter(function (l) { return l.avisos.length; }).length;
      p.marca(falta ? selo('Falta ' + falta + ' de ' + v.linhas.length, 'obra') : comAviso ? selo('Confira ' + comAviso, 'erro') : selo('Feito', 'hoje'));
      var topo = el('div', 'b-pessoas-topo');
      topo.appendChild(el('p', 'b-painel-dica', falta ? 'Copie o carimbo e cole no fim do próprio post, depois de uma linha em branco. Confira se ele apareceu.' : 'Todos os posts do lote têm carimbo.'));
      topo.appendChild(linkOuvidoria('Abrir a Ouvidoria'));
      corpo.appendChild(topo);
      function grupo(titulo, itens, nota) { if (itens.length) grupoPessoas(corpo, titulo, itens, { conta: true, larga: true, tag: 'h3', nota: nota }); }
      grupo('Sem carimbo', linhas(function (l) { return l.situacao === 'semCarimbo'; }));
      grupo('Post fora das páginas lidas', linhas(function (l) { return l.situacao === 'naoLida'; }), 'A Central não leu o post. Confira o carimbo no tópico.');
      grupo('Carimbado, mas confira', linhas(function (l) { return carimbado(l) && l.avisos.length; }));
      var prontos = linhas(function (l) { return carimbado(l) && !l.avisos.length; });
      if (prontos.length) {
        var fechado = dobra('Já carimbados (' + prontos.length + ')', 'certo'), ul = el('ul');
        prontos.forEach(function (li) { ul.appendChild(li); });
        fechado.appendChild(ul);
        corpo.appendChild(fechado);
      }
      p.bloco.appendChild(corpo);
      c.appendChild(p.bloco);
    }

    /* Pontos no Ranking Interno (h385): categoria CONTRIBUIÇÃO, uma postagem por membro. A marca fica neste navegador. */
    function passoPontos(c, v, aberto, op) {
      var p = blocoQueAbre('2. Lançar os pontos no Ranking', 'passo', { icone: 'estrela', aberto: aberto });
      c.appendChild(p.bloco);
      if (!v.porAutor.length) {
        p.marca(selo('Nada a lançar', 'hoje'));
        p.bloco.appendChild(el('p', 'b-painel-dica', 'Nenhuma proposta aprovada neste lote.'));
        return;
      }
      function atualiza() {
        var n = op.falta();
        p.marca(n ? selo('Falta ' + n + ' de ' + v.porAutor.length, 'obra') : selo('Feito', 'hoje'));
        return n;
      }
      p.bloco.appendChild(el('p', 'b-painel-dica', 'Categoria CONTRIBUIÇÃO, uma postagem por membro, com a data da função. Total do lote: ' + v.total + ' pontos.'));
      p.bloco.appendChild(painelRanking(v.porAutor));
      var ul = el('ul', 'b-bloco-lista');
      v.porAutor.forEach(function (a) {
        var caixa = el('input'), acoes = el('span', 'b-pessoa-acoes');
        caixa.type = 'checkbox';
        caixa.checked = op.lancado(a);
        caixa.addEventListener('change', function () {
          if (caixa.checked) op.feitos[a.nick] = a.pontos; else delete op.feitos[a.nick];
          guardaLocal(op.chave, op.feitos);
          if (!atualiza()) anuncia('Pontos lançados. Falta registrar a função.');
        });
        acoes.appendChild(botaoCopiar('o nick ' + a.nick, function () { return a.nick; }, 'Copiar o nick'));
        acoes.appendChild(botaoCopiar('os pontos de ' + a.nick, function () { return String(a.pontos); }, 'Copiar os pontos'));
        ul.appendChild(linhaPessoa({ nick: a.nick + ': ' + a.pontos, caixa: caixa, sub: a.ordens.map(function (o) { return o.ordem + ' ' + o.tipo; }).join(', '), acao: acoes }));
      });
      p.bloco.appendChild(ul);
      atualiza();
    }

    /* A prova só sai com o lote todo carimbado; o formulário fica aqui para quem precisa registrar assim mesmo. */
    function passoRegistro(c, v, aberto) {
      var p = blocoQueAbre((v.linhas.length ? '3. ' : '') + 'Registrar a função', 'passo', { icone: 'registro', aberto: aberto });
      c.appendChild(p.bloco);
      p.bloco.appendChild(el('p', 'b-painel-dica' + (v.fechada || !v.linhas.length ? '' : ' b-erro'), v.fechada
        ? 'Confira os pontos lançados no Ranking antes de registrar.'
        : !v.linhas.length ? 'Nenhuma ordem decidida para carimbar. Se você já fez a função, registre aqui.'
        : 'Falta carimbo no lote. Depois de carimbar todos os posts, reabra esta tela para a prova sair pronta.'));
      if (v.fechada) {
        p.bloco.appendChild(el('p', null, v.provaRegistro));
        p.bloco.appendChild(botaoCopiar('a prova da função', function () { return v.provaRegistro; }, 'Copiar a prova'));
      }
      var formulario = painelRegistro('vereditos', { dentro: true, forum: true, sugestao: v.fechada ? v.provaRegistro : '' });
      if (formulario) p.bloco.appendChild(formulario);
    }

    fonte.inicio();
  }

  /* Quarta: implementação dos projetos. As aprovadas do último domingo, com o prazo e uma marca por ordem (guardada neste
     navegador, por domingo). A Central não edita Regimento, tópico, site nem Instrubot, e não escreve o aviso à Liderança. */
  var FRENTES_IMPLEMENTACAO = [
    { id: 'forum', nome: 'Tópico ou script no fórum' },
    { id: 'site', nome: 'Google Sites' },
    { id: 'lideranca', nome: 'Avisar a Liderança (Instrubot, formulário, regra)' }
  ];

  /* As cópias completas ficam na página. O servidor guarda apenas a troca. */
  function mesaDoLote(d, intervalo) {
    var origem = JSON.stringify(intervalo);
    if (!d.mesa || d.mesa.origem !== origem) {
      d.mesa = { origem: origem, documentos: (d.documentos || []).map(function (doc) {
        return { nome: doc.nome, texto: doc.texto };
      }), exemplo: !!estado.dados.exemplo, aceites: {}, ajustes: {}, salvos: {}, divergencias: {}, editados: {} };
    }
    return d.mesa;
  }

  function campoDocumento(pai, titulo, tipo) {
    var rotulo = el('label', 'b-campo-texto'), entrada = el(tipo ? 'input' : 'textarea');
    rotulo.appendChild(el('span', null, titulo));
    if (tipo) entrada.type = tipo;
    entrada.autocomplete = 'off';
    entrada.spellcheck = false;
    rotulo.appendChild(entrada);
    pai.appendChild(rotulo);
    return entrada;
  }

  function painelDocumentos(cx, mesa, atualizar) {
    var docs = mesa.documentos, painel = dobra('Documentos (' + docs.length + ')', 'registro');
    cx.appendChild(painel);
    painel.appendChild(el('p', 'b-nota', 'Os documentos completos ficam nesta aba. A Central guarda os trechos e os aceites.'));
    if (mesa.falhas) {
      painel.appendChild(el('p', 'b-nota', 'Os originais são consultados em texto simples, sem a formatação do site ou do fórum.'));
    }
    docs.forEach(function (doc) {
      var linha = el('div', 'b-post-acoes');
      linha.appendChild(doc.url ? botaoLink(doc.url, doc.nome, 'registro') : el('strong', null, doc.nome));
      linha.appendChild(botaoCopiar('o documento ' + doc.nome, function () { return doc.texto; }, 'Copiar documento'));
      painel.appendChild(linha);
    });
    if (!mesa.exemplo) return;
    var arquivos = campoDocumento(painel, 'Adicionar arquivos de texto ou BBCode', 'file');
    arquivos.multiple = true;
    arquivos.accept = '.txt,.bbcode';
    var nome = campoDocumento(painel, 'Ou cole uma cópia. Nome do documento', 'text');
    var texto = campoDocumento(painel, 'Texto atual completo');
    var incluir = botaoComIcone('b-botao-sec', 'mais', 'Adicionar documento');
    painel.appendChild(incluir);
    var erro = el('p', 'b-nota b-erro');
    erro.setAttribute('role', 'alert');
    painel.appendChild(erro);
    function incluirCopias(novas) {
      if (!painel.isConnected) return;
      var nomes = docs.map(function (doc) { return doc.nome; });
      novas.forEach(function (doc) { nomes.push(doc.nome); });
      if (novas.some(function (doc) { return !doc.nome || !doc.texto.trim(); })) {
        erro.textContent = 'Confira se cada documento tem nome e texto.';
      } else if (new Set(nomes).size !== nomes.length) {
        erro.textContent = 'Há nomes repetidos. Confira as versões e use nomes diferentes.';
      } else {
        mesa.documentos = docs.concat(novas);
        atualizar();
      }
    }
    incluir.addEventListener('click', function () {
      incluirCopias([{ nome: nome.value.trim(), texto: texto.value }]);
    });
    arquivos.addEventListener('change', function () {
      var lote = Array.from(arquivos.files);
      if (!lote.length) return;
      if (lote.some(function (f) { return !/\.(txt|bbcode)$/i.test(f.name); })) {
        erro.textContent = 'Escolha só arquivos .txt ou .bbcode.';
        return;
      }
      arquivos.disabled = incluir.disabled = true;
      Promise.all(lote.map(function (f) {
        return f.text().then(function (t) { return { nome: f.name, texto: t }; });
      })).then(incluirCopias, function () {
        erro.textContent = 'Não consegui ler os arquivos. Cole o texto atual.';
      }).finally(function () { arquivos.disabled = incluir.disabled = false; arquivos.value = ''; });
    });
  }

  /* Devolve em que pé está a ordem: falhas, confira, aceito, pronto ou falta. Se salvar falhar depois, troca o selo da linha. */
  function painelRascunho(li, i, mesa, posts, atualizar, marca, reler, trocaSelo) {
    var ordem = i.ordem, docs = mesa.documentos, aceito = mesa.aceites[ordem];
    var painel = el('div', 'b-doc-rascunho');
    painel.tabIndex = -1;
    painel.id = 'rascunho-' + ordem;
    li.appendChild(painel);
    function preparar() { return prepararImplementacao(i, posts, docs, mesa.ajustes[ordem]); }
    if (marca.feito && !aceito) {
      painel.appendChild(el('strong', 'b-ok', 'Ordem já registrada. Desmarque o registro para revisar.'));
      return 'feito';
    }
    if (!aceito && mesa.falhas && mesa.falhas.length) {
      painel.appendChild(el('p', 'b-nota', 'A busca está incompleta. Tente ler as fontes novamente antes de conferir esta ordem.'));
      return 'falhas';
    }
    if (mesa.divergencias[ordem]) {
      painel.appendChild(el('p', 'b-erro', mesa.divergencias[ordem]));
      return 'confira';
    }
    var r = aceito || preparar(), salvo = mesa.salvos[ordem], mudou = false;
    if (!aceito && salvo && !mesa.editados[ordem] &&
        (r.erro || !mesmaTrocaDoc(salvo, Object.assign({ url: docs[r.indice].url }, r)))) {
      mudou = true;
      r = { erro: 'O trecho ou destino mudou. Confira o original antes de informar uma nova redação.' };
    }
    if (!r.erro) {
      painel.appendChild(el('strong', null, r.nome + ' · linha ' + r.linha));
      if (docs[r.indice].url) painel.appendChild(botaoLink(docs[r.indice].url, 'Abrir original', 'registro'));
      var trechos = el('div', 'b-doc-trechos');
      function trecho(titulo, conteudo, classe) {
        var bloco = el('div', classe);
        bloco.appendChild(el('strong', null, titulo));
        bloco.appendChild(el('p', null, conteudo));
        trechos.appendChild(bloco);
      }
      trecho('Antes', r.antes, 'b-doc-antes');
      trecho('Depois', r.depois, 'b-doc-depois');
      painel.appendChild(trechos);
      var ver = dobra(aceito ? 'Ver documento atualizado' : 'Ver rascunho completo', 'olho');
      ver.appendChild(el('pre', null, aceito ? docs[r.indice].texto : r.resultado));
      painel.appendChild(ver);
      if (aceito) {
        painel.appendChild(el('strong', 'b-ok', mesa.exemplo ? 'Rascunho aceito na prévia.' : 'Rascunho aceito na Central. Nada foi publicado.'));
        painel.appendChild(botaoCopiar('o documento ' + r.nome, function () { return docs[r.indice].texto; }, 'Copiar documento'));
        return 'aceito';
      }
      var aceitar = botaoComIcone('b-botao', 'certo', 'Aceitar rascunho');
      aceitar.addEventListener('click', function () {
        aceitar.disabled = true;
        if (!reler) return aceitarConferido();
        aceitar.textContent = 'Conferindo os originais…';
        reler(painel, aceitarConferido);
      });
      function aceitarConferido() {
        if (!painel.isConnected) return;
        var atual = preparar();
        if (mesa.falhas && mesa.falhas.length) {
          atualizar(null, 'Não foi possível conferir as fontes. Nada foi aceito.');
          return;
        }
        if (atual.erro || atual.indice !== r.indice || atual.original !== r.original || atual.resultado !== r.resultado) {
          var aviso = 'A versão mudou. Confira o rascunho novamente.';
          atualizar(ordem, aviso);
          document.getElementById('rascunho-' + ordem).prepend(el('p', 'b-nota b-erro', aviso));
          return;
        }
        aceitar.textContent = 'Registrando aceite…';
        guardarTrocaDoc(mesa, i, r, true).then(function () {
          docs[r.indice].texto = r.resultado;
          mesa.aceites[ordem] = r;
          if (painel.isConnected) atualizar(ordem, 'Aceite registrado.');
        }, falha);
      }
      function falha(erro) {
        if (!painel.isConnected) return;
        aceitar.remove();
        status.textContent = (erro.message || 'Não foi possível registrar a alteração.') + ' Atualize os vereditos antes de tentar de novo.';
        status.className = 'b-nota b-erro';
        trocaSelo(selo('Não salvou', 'erro'));
      }
      var status = el('p', 'b-nota', 'Salvando rascunho…');
      status.setAttribute('role', 'status');
      painel.appendChild(status);
      aceitar.disabled = true;
      painel.appendChild(aceitar);
      guardarTrocaDoc(mesa, i, r, false).then(function () {
        delete mesa.editados[ordem];
        status.textContent = mesa.exemplo ? 'Simulação salva neste navegador.' : 'Rascunho salvo na Central. O aceite não publica o documento.';
        aceitar.disabled = false;
      }, falha);
    } else {
      painel.appendChild(el('p', 'b-nota', r.erro));
    }
    if (!docs.length) return 'falta';
    /* Sem trecho para conferir, o passo da ordem é este: já vem aberto. */
    var ajuste = dobra('Informar redação aprovada', 'corrigir', !!r.erro);
    var antes = campoDocumento(ajuste, 'Trecho atual exato'), depois = campoDocumento(ajuste, 'Texto aprovado com as correções');
    antes.value = (mesa.ajustes[ordem] || {}).antes || '';
    depois.value = (mesa.ajustes[ordem] || {}).depois || '';
    var confirmar = botaoComIcone('b-botao-sec', 'confere', 'Confirmar texto e procurar');
    confirmar.addEventListener('click', function () {
      mesa.editados[ordem] = true;
      mesa.ajustes[ordem] = { antes: antes.value, depois: depois.value };
      atualizar(ordem, 'Busca concluída para a ordem ' + ordem + '.');
    });
    ajuste.appendChild(confirmar);
    painel.appendChild(ajuste);
    return mudou ? 'confira' : r.erro ? 'falta' : 'pronto';
  }

  function telaImplementacao(raiz) {
    regiaoAnuncio(raiz);
    var lugar = el('div', 'b-ferramenta'), aberta = null;
    raiz.appendChild(lugar);
    var hoje = agoraRef(), hojeIso = hoje.getFullYear() + '-' + doisDigitos(hoje.getMonth() + 1) + '-' + doisDigitos(hoje.getDate());
    var domingo = leLocal('implementacao:domingo', '') || domingoAnterior(hojeIso);
    var real = !PREVIA && !estado.dados.exemplo;
    var fonte = fonteDosVereditos(lugar, function (d) {
      if (!real) return mostra(d);
      lugar.textContent = '';
      var aviso = el('p', 'b-vazio', 'Procurando as mudanças nos manuais e nas páginas oficiais…');
      aviso.setAttribute('role', 'status');
      lugar.appendChild(aviso);
      lerFontesDaImplementacao().then(function (leitura) {
        if (!aviso.isConnected) return;
        d.leitura = leitura;
        mostra(d);
      });
    });

    function mostra(d) {
      lugar.textContent = '';
      if (d.erro) lugar.appendChild(el('p', 'b-nota b-erro', d.erro));
      var de = leLocal('vereditos:de', ''), ate = leLocal('vereditos:ate', '');
      var v = loteDocumentacao(d, de, ate);
      var r = el('label', 'b-campo-texto');
      r.appendChild(el('span', null, 'Domingo dos vereditos'));
      var data = el('input');
      data.type = 'date';
      data.value = domingo;
      data.addEventListener('change', function () { if (data.value) { domingo = data.value; aberta = null; guardaLocal('implementacao:domingo', domingo); mostra(d); } });
      r.appendChild(data);
      var nova = botaoComIcone('b-botao-sec', 'atualizar', 'Atualizar vereditos');
      nova.type = 'button';
      nova.addEventListener('click', fonte.inicio);
      var cx = painelPessoas(r, nova);
      cx.setAttribute('aria-label', 'Lote e documentos');
      cx.appendChild(el('p', 'b-painel-nota', v.precisaDeOrdem ? 'Ainda sem lote. Abra Vereditos e escolha a ordem inicial.' :
        'Ordens ' + v.deOrdem + ' a ' + v.ateOrdem + '.'));
      lugar.appendChild(cx);
      var lote = implementacaoDosProjetos(v.linhas, domingo);
      var outros = rascunhosDeOutrosLotes(d, lote), itens = lote.concat(outros);
      if (!itens.length) {
        if (!v.precisaDeOrdem) cx.appendChild(el('p', 'b-painel-nota', 'Nenhuma aprovada neste lote: nada para implementar. Se o lote estiver errado, troque o domingo aqui ou a ordem inicial em Vereditos.'));
        return;
      }
      var mesa = mesaDoLote(d, [domingo, v.deOrdem, v.ateOrdem]);
      if (real) atualizarFontesDaMesa(mesa, d.leitura);
      if (!mesa.falhas || !mesa.falhas.length) restaurarTrocasDoc(mesa, itens, d.rascunhos);
      function reler(origem, pronto) {
        lerFontesDaImplementacao().then(function (leitura) {
          if (!origem.isConnected) return;
          d.leitura = leitura;
          atualizarFontesDaMesa(mesa, leitura);
          pronto();
        });
      }
      if (mesa.falhas && mesa.falhas.length) {
        var falha = el('p', 'b-painel-nota b-erro', 'Não foi possível conferir todas as fontes. Pendências: ' + mesa.falhas.join(', ') + '.');
        falha.setAttribute('role', 'alert');
        cx.appendChild(falha);
        var tentar = botaoComIcone('b-botao-sec', 'atualizar', 'Tentar de novo');
        tentar.addEventListener('click', function () {
          tentar.disabled = true;
          tentar.textContent = 'Lendo fontes…';
          reler(tentar, function () { atualizar(null, 'Leitura concluída.'); });
        });
        var pe = el('div', 'b-pessoas-pe');
        pe.appendChild(tentar);
        cx.appendChild(pe);
      }
      function atualizar(ordem, aviso) {
        if (ordem) aberta = ordem;
        mostra(d);
        var alvo = ordem ? document.getElementById('rascunho-' + ordem) : lugar.querySelector('.b-doc-painel summary');
        if (alvo) alvo.focus();
        anuncia(aviso || 'Documentos adicionados. Rascunhos atualizados.');
      }
      painelDocumentos(cx, mesa, atualizar);
      var chave = 'implementacao:' + domingo, marcas = leLocal(chave, {}) || {};
      var primeira = lote.filter(function (i) { return !(marcas[i.ordem] && marcas[i.ordem].feito); })[0] || outros[0];
      if (aberta === null) aberta = primeira ? primeira.ordem : 0;
      var painel = el('section', 'b-cartao b-registros');
      painel.setAttribute('aria-label', 'Ordens aprovadas');
      if (lote.length) painel.appendChild(placarDaImplementacao(lote, marcas));
      lote.forEach(function (i) { painel.appendChild(ordemAprovada(i)); });
      if (outros.length) {
        var cab = el('div', 'b-pgrupo');
        cab.appendChild(el('h2', null, 'Outros lotes (' + outros.length + ')'));
        cab.appendChild(el('p', 'b-pgrupo-nota', 'Rascunho salvo fora do lote atual. O prazo deste domingo não se aplica.'));
        painel.appendChild(cab);
        outros.forEach(function (i) { painel.appendChild(ordemAprovada(i)); });
      }
      lugar.appendChild(painel);

      function placarDaImplementacao(lote, marcas) {
        var n = resumoDaImplementacao(lote, marcas, hojeIso), topo = el('div', 'b-pessoas-topo');
        topo.appendChild(el('p', 'b-pessoas-resumo', n.faltam ? 'Falta implementar ' + n.faltam + ' de ' + n.total + ', até ' + dataBr(lote[0].prazo).substring(0, 5) + '.' : 'Tudo implementado.'));
        if (n.atrasadas) topo.appendChild(selo(n.atrasadas + (n.atrasadas === 1 ? ' passou do prazo' : ' passaram do prazo'), 'erro'));
        return topo;
      }

      /* Uma ordem por linha; abrir uma fecha a outra. O selo diz o que falta nela. */
      function ordemAprovada(i) {
        var m = i.salvo ? {} : marcas[i.ordem] || (marcas[i.ordem] = { feito: false, frente: 'forum' });
        var b = blocoQueAbre('Ordem ' + i.ordem + ': ' + i.nick, 'ordem', { aberto: aberta === i.ordem, tag: i.salvo ? 'h3' : 'h2' }), li = b.bloco;
        li.addEventListener('toggle', function () { if (li.open) aberta = i.ordem; });
        li.appendChild(el('p', 'b-nota', (i.tipo || 'Tipo sem marca') + ', ' + i.veredito.toLowerCase()));
        var pe = painelRascunho(li, i, mesa, d.posts, atualizar, m, real ? reler : null, b.marca);
        b.marca(pe === 'falhas' ? selo('Busca incompleta', 'erro') :
          pe === 'confira' ? selo('Confira o original', 'erro') :
          pe === 'aceito' ? selo('Falta aplicar', 'obra') :
          pe === 'pronto' ? selo('Rascunho para conferir', 'obra') :
          pe === 'falta' ? selo('Falta a redação', 'obra') : null);
        if (i.salvo) return li;
        var manual = dobra(m.feito ? 'Implementação registrada' : 'Registrar implementação ou aviso', 'implementar', m.feito || pe === 'aceito');
        li.appendChild(manual);
        var rf = el('label', 'b-campo-texto');
        rf.appendChild(el('span', null, 'Onde você implementou'));
        var sel = el('select');
        FRENTES_IMPLEMENTACAO.forEach(function (f) { var o = el('option', null, f.nome); o.value = f.id; sel.appendChild(o); });
        sel.value = m.frente || 'forum';
        rf.appendChild(sel);
        manual.appendChild(rf);
        var aviso = el('p', 'b-nota', 'No Instrubot, só a Liderança ou a administração do fórum mexe. Mande a mensagem você mesmo: a Central não escreve nem envia o aviso.');
        manual.appendChild(aviso);
        var marca = el('label', 'b-marcar'), caixa = el('input'), rotulo = el('span');
        caixa.type = 'checkbox';
        caixa.checked = !!m.feito;
        marca.appendChild(caixa);
        marca.appendChild(rotulo);
        function pinta() {
          rotulo.textContent = m.frente === 'lideranca' ? 'Avisei a Liderança' : 'Implementada';
          aviso.hidden = m.frente !== 'lideranca';
          if (m.feito) b.marca(selo(m.frente === 'lideranca' ? 'Liderança avisada' : 'Implementada', 'hoje'));
        }
        sel.addEventListener('change', function () { m.frente = sel.value; guardaLocal(chave, marcas); pinta(); });
        caixa.addEventListener('change', function () {
          m.feito = caixa.checked;
          guardaLocal(chave, marcas);
          atualizar(i.ordem, 'Ordem ' + i.ordem + (m.feito ? ' marcada.' : ' desmarcada.'));
        });
        pinta();
        manual.appendChild(marca);
        return li;
      }
    }

    fonte.inicio();
  }

  TELAS.ouvidoria = telaOuvidoria;
  TELAS.vereditos = telaVereditos;
  TELAS.implementacao = telaImplementacao;

  /* Terça e sexta: retificação de erros. A Central de Retificações é um banco fora do fórum (Firebase, no t29019 e no h417):
     ler dali seria rede nova, sem decisão do ministério. Por isso a tela leva até ela e lembra o caminho; não lê nem confere. */
  var URL_RETIFICACOES = FORUM + 'h417-';

  function telaRetificacao(raiz) {
    raiz.appendChild(el('p', 'b-tese', 'Os pedidos de retificação ficam na Central de Retificações. Abra, corrija o que for erro de postagem e registre a função.'));
    var c = el('section', 'b-cartao');
    c.appendChild(tituloSecao('Central de Retificações', 'registro'));
    c.appendChild(el('p', 'b-nota', 'O banco dela fica fora do fórum, então a Central do Ministério ainda não lê os pedidos. Quando o ministério decidir ligar essa leitura, a lista aparece aqui.'));
    c.appendChild(botaoLink(URL_RETIFICACOES, 'Abrir a Central de Retificações', 'registro', 'b-botao'));
    raiz.appendChild(c);
    raiz.appendChild(comoFazer('Passos da correção', [
      'Abra a Central de Retificações e veja os pedidos novos.',
      'Para cada pedido, siga o manual da Documentação. Horário, nick do aluno e link de prints são os erros que mais aparecem nos pedidos.',
      'Depois de corrigir, informe a comprovação abaixo. Confira os campos e envie no formulário de Registro de Funções.'
    ]));
  }

  TELAS.retificacao = telaRetificacao;

  /* Finanças, segunda: medalhas de projetos. Mesma fonte dos vereditos do domingo (h380 colado e Ouvidoria lida); a lista
     é só dos projetos aprovados, com +20, para postar no RCCSystem. Quem posta é a pessoa escalada. */
  function telaMedalhasProjetos(raiz) {
    raiz.appendChild(el('p', 'b-tese', 'Quem teve projeto aprovado recebe ' + MEDALHAS_PROJETO + ' medalhas temporárias, postadas no RCCSystem. A lista vem dos vereditos da Documentação.'));
    regiaoAnuncio(raiz);
    var lugar = el('div');
    raiz.appendChild(lugar);
    var fonte = fonteDosVereditos(lugar, function (d) { mostra(d); }, true);

    function mostra(d) {
      lugar.textContent = '';
      if (d.erro) lugar.appendChild(el('p', 'b-nota b-erro', d.erro));
      var v = vereditosDaSemana({ registros: d.registros, propostas: propostasDoTopico(d.posts || []), deOrdem: leLocal('vereditos:de', ''), ateOrdem: leLocal('vereditos:ate', '') });
      var m = medalhasProjetos(v.linhas);
      var nova = botaoComIcone('b-botao-sec', 'colar', 'Importar outra lista');
      nova.type = 'button';
      nova.addEventListener('click', function () { fonte.pedeH380(); });
      if (v.precisaDeOrdem) {
        lugar.appendChild(vazio('info', 'Ainda sem lote de vereditos', 'Abra "Vereditos e pontos dos projetos" na Documentação e escolha a ordem inicial do lote.', nova));
        return;
      }
      lugar.appendChild(el('p', 'b-nota', 'Lote das ordens ' + v.deOrdem + ' a ' + v.ateOrdem + '. O tipo vale o do post da Ouvidoria.'));
      if (!m.itens.length) {
        lugar.appendChild(vazio('info', 'Nenhum projeto aprovado neste lote', 'Nada para postar. Sugestão e Alteração/Correção aprovadas rendem pontos no Ranking, não medalha de projeto.', nova));
        return;
      }
      var painel = painelPessoas(m.itens.length + (m.itens.length === 1 ? ' projeto aprovado' : ' projetos aprovados') + '\u00a0· ' + m.total + ' medalhas',
        botaoCopiar('a lista com nick e medalhas', function () { return nicksComMedalhas(m.itens); }, 'Copiar tudo'));
      grupoPessoas(painel, 'Postar no RCCSystem', m.itens.map(function (i) {
        return linhaPessoa({ nick: i.nick, sub: 'Ordem ' + i.ordem + (i.tema ? ': ' + i.tema : ''), valor: '+' + i.medalhas });
      }), { acao: botaoCopiar('os nicks', function () { return nicksEmLinhas(m.itens); }, 'Copiar nicks') });
      lugar.appendChild(painel);
      if (m.itens.length !== m.porAutor.length) lugar.appendChild(el('p', 'b-nota', 'Quem tem mais de um projeto aparece mais de uma vez; a soma por nick: ' + m.porAutor.map(function (a) { return a.nick + ' +' + a.medalhas; }).join(', ') + '.'));
      var avisos = v.linhas.filter(function (l) { return l.aprovado && l.avisos.length; });
      if (avisos.length) lugar.appendChild(el('p', 'b-nota b-erro', 'Confira antes de postar: ' + (avisos.length === 1 ? 'a ordem ' : 'as ordens ') + listaEmTexto_(avisos.map(function (l) { return l.ordem; })) + (avisos.length === 1 ? ' tem' : ' têm') + ' aviso na tela de vereditos.'));
      lugar.appendChild(painelMedalhasSystem(m.itens));
      lugar.appendChild(nova);
    }

    fonte.inicio();
  }

  TELAS['medalhas-projetos'] = telaMedalhasProjetos;
  /* ---------- Administração: Atualização do System e erros (spec administracao-system-e-erros) ----------
     O servidor (script/Administracao.gs) acha os erros do Relatório de Aulas e manda o dia (par ou ímpar), os escalados e o
     resumo de cada erro em `estado.dados.adm`. A Central só lista e copia: quem lança no RCCSystem, corrige a planilha e
     manda a MP é a pessoa da Administração. */

  var ROTULO_ERRO = { sem_dono: 'Sem dono', nick_corrigido: 'Nick corrigido', aula_desconhecida: 'Aula desconhecida', repetida: 'Linha repetida', aprovados_vazio: 'Sem aprovados' };
  var SELO_ERRO = { sem_dono: 'erro', nick_corrigido: 'obra', aula_desconhecida: 'erro', repetida: 'obra', aprovados_vazio: 'erro' };

  function diasAntes(iso, n) {
    var d = new Date(iso + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() - n);
    return d.toISOString().substring(0, 10);
  }

  /* ---------- CFC pendentes do System (spec administracao-pendentes-do-system, item 4) ----------
     O favorito no System copia { origem: 'favorito-system', pendentes: [...] }; a pessoa cola aqui e o servidor confere
     contra o Relatório (script/Administracao.gs, pendentesDoPedido e conferePendentesCfc). Aprovar continua no System. */

  var ROTULO_PENDENTE = { bate: 'Bate', nao_bate: 'Não bate', sem_relatorio: 'Sem relatório' };
  var SELO_PENDENTE = { bate: 'hoje', nao_bate: 'erro', sem_relatorio: 'obra' };
  var CAMPO_PENDENTE = { aluno: 'aluno', curso: 'curso', horario: 'horário' };

  /* Texto colado do favorito para a lista de pendentes. Devolve { pendentes } ou { erro } (texto para a pessoa). */
  function lerPendentesColados(texto) {
    var t = String(texto == null ? '' : texto).trim(), d;
    if (!t) return { erro: 'Cole o que o favorito do System copiou.' };
    try { d = JSON.parse(t); } catch (x) { return { erro: 'Isso não é o que o favorito copia. Clique no favorito na página do System e cole de novo.' }; }
    if (!d || d.origem !== 'favorito-system' || !Array.isArray(d.pendentes)) return { erro: 'Isso não é o que o favorito copia. Clique no favorito na página do System e cole de novo.' };
    if (!d.pendentes.length) return { erro: 'O favorito não achou nenhum CFC pendente no System.' };
    return { pendentes: d.pendentes.map(function (p) {
      p = p || {};
      return { instrutor: String(p.instrutor || ''), aluno: String(p.aluno || ''), aula: String(p.aula || ''), data: String(p.data || ''), hora: String(p.hora || '') };
    }) };
  }

  /* Favorito "Pendentes para a Central" (item 7). Roda dentro do System, com o login de quem está lá: só GET na API do
     System (atlas), sem senha e sem aprovar. Tem que ser independente do resto da página, porque vira um link javascript:.
     As cores são os valores de --b-superficie, --b-texto, --b-acao e --b-texto-acao (fora da Central não há var(--token)).
     Com `itensDeTeste`, só converte os itens da API em pendentes (é o que o teste usa). `central` é o endereço da tela. */
  function favoritoSystem(itensDeTeste, central) {
    var API = 'https://atlas.policercc.com.br/atlas/requests?scope=all&types=certificate_issue_ins&status=pending&limit=50&page=';
    function dataHora(iso) {
      var d = new Date(iso), o = {};
      if (!iso || isNaN(d.getTime())) return null;
      new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
        .formatToParts(d).forEach(function (p) { o[p.type] = p.value; });
      return { data: o.year + '-' + o.month + '-' + o.day, hora: o.hour + ':' + o.minute };
    }
    function curso(t) {
      var m = /CFSD|CFC\s*-?\s*(I{1,2}\b|[12])/i.exec(String(t || ''));
      if (!m) return String(t || '');
      if (!m[1]) return 'CFSd';
      return 'CFC' + (m[1] === '2' || m[1].toUpperCase() === 'II' ? '2' : '1');
    }
    function pendentes(itens) {
      var r = [];
      (itens || []).forEach(function (it) {
        if (!it || it.status !== 'pending') return;
        var dh = dataHora(it.createdAt), aula = curso((it.payload && it.payload.certificate) || it.summary);
        if (!dh) return;
        var alunos = (it.targets || []).filter(function (t) { return t && t.username && (!t.state || t.state === 'pending'); }).map(function (t) { return t.username; });
        if (!alunos.length && it.targetLabel) alunos = [it.targetLabel];
        alunos.forEach(function (a) { r.push({ instrutor: it.creatorLabel || it.requesterLabel || '', aluno: a, aula: aula, data: dh.data, hora: dh.hora }); });
      });
      return r;
    }
    if (itensDeTeste) return pendentes(itensDeTeste);

    var caixa = document.createElement('div');
    caixa.setAttribute('role', 'dialog');
    caixa.setAttribute('aria-label', 'Pendentes para a Central');
    caixa.style.cssText = 'position:fixed;z-index:2147483647;right:16px;bottom:16px;max-width:340px;padding:16px;border-radius:14px;background:#0a1330;color:#eef3fa;font:15px/1.4 system-ui,sans-serif;box-shadow:0 8px 32px rgba(0,0,0,.5)';
    var msg = document.createElement('p');
    msg.style.margin = '0 0 12px';
    msg.textContent = 'Lendo os CFC pendentes do System...';
    caixa.appendChild(msg);
    function botao(texto, acao) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = texto;
      b.style.cssText = 'min-height:44px;margin:4px 8px 0 0;padding:0 16px;border:0;border-radius:999px;background:#1d4c93;color:#e6ecf8;font:600 15px system-ui,sans-serif;cursor:pointer';
      b.addEventListener('click', acao);
      caixa.appendChild(b);
      return b;
    }
    botao('Fechar', function () { caixa.remove(); });
    document.body.appendChild(caixa);
    if (location.hostname !== 'system.policercc.com.br') { msg.textContent = 'Abra este favorito na página do System (system.policercc.com.br), já logado.'; return; }

    function pagina(n, juntos) {
      return fetch(API + n, { credentials: 'include' }).then(function (r) {
        if (r.status === 401 || r.status === 403) throw new Error('o System não reconheceu o seu login. Entre de novo e repita.');
        if (!r.ok) throw new Error('o System respondeu ' + r.status + '.');
        return r.json();
      }).then(function (d) {
        juntos = juntos.concat(d.items || []);
        var total = (d.pagination && d.pagination.totalPages) || 1;
        return n < total && n < 20 ? pagina(n + 1, juntos) : juntos;
      });
    }
    pagina(1, []).then(function (itens) {
      var lista = pendentes(itens), texto = JSON.stringify({ origem: 'favorito-system', versao: 1, pendentes: lista });
      if (!lista.length) { msg.textContent = 'Nenhum CFC pendente no System agora.'; return; }
      msg.textContent = lista.length + (lista.length === 1 ? ' CFC pendente pronto.' : ' CFC pendentes prontos.') + ' Copie e cole na Central, na tela da Administração.';
      var copiar = botao('Copiar para a Central', function () {
        navigator.clipboard.writeText(texto).then(function () {
          copiar.textContent = 'Copiado';
          if (central) window.open(central, '_blank', 'noopener');
        }, function () { msg.textContent = 'O navegador não deixou copiar. Tente de novo.'; });
      });
      copiar.focus();
    }).catch(function (x) { msg.textContent = 'Não deu para ler os pendentes: ' + x.message; });
  }

  /* Link para arrastar até a barra de favoritos; a Central abre na tela da Administração depois de copiar. */
  function linkDoFavorito() {
    var central = location.href.split('#')[0] + '#administracao/system';
    var a = el('a', 'b-botao', 'Pendentes para a Central');
    a.href = 'javascript:' + encodeURIComponent('(' + favoritoSystem.toString() + ')(null,' + JSON.stringify(central) + ')');
    a.setAttribute('draggable', 'true');
    a.addEventListener('click', function (e) { e.preventDefault(); });
    return a;
  }

  function resumoPendente(i) {
    var p = i.pendente, base = p.instrutor + ' postou ' + p.aluno + ' no ' + p.aula + ' em ' + dataBr(p.data).substring(0, 5) + ' às ' + p.hora;
    if (i.situacao === 'bate') return base + '. Bate com a linha ' + i.linha + ' do Relatório.';
    if (i.situacao === 'sem_relatorio') return base + '. O instrutor não tem postagem no Relatório nesse dia.';
    return base + '. Na linha ' + i.linha + ' do Relatório não bate: ' + i.divergentes.map(function (c) { return CAMPO_PENDENTE[c] || c; }).join(', ') + '.';
  }

  /* Relê o servidor com o que a pessoa escolheu e redesenha a tela no mesmo passo. */
  function confereDeNovo(botao, nota, passo) {
    botao.disabled = true;
    botao.setAttribute('aria-busy', 'true');
    carregar().then(function (d) {
      if (d.precisaChave) { iniciar(); return; }
      if (d.erro) throw new Error(d.erro);
      estado.dados = d;
      estado.passoSystem = passo;
      navegar();
    }).catch(function (x) {
      botao.disabled = false;
      botao.removeAttribute('aria-busy');
      nota.textContent = 'Não deu para conferir: ' + x.message;
      nota.className = 'b-nota b-erro';
    });
  }

  /* Passo 1: os erros do Relatório de Aulas desde o dia escolhido, um por linha, com o resumo para a MP. */
  function passoErros(pai, a, aberto) {
    var desde = estado.desde && estado.desde >= diasAntes(a.hoje, 31) && estado.desde <= a.hoje ? estado.desde : a.inicio;
    var erros = a.erros.filter(function (e) { return e.data >= desde; });
    var p = blocoQueAbre('1. Conferir os erros do Relatório', 'passo', { icone: 'aviso', aberto: aberto }), corpo = el('div', 'b-bloco-corpo');
    p.marca(erros.length ? selo(erros.length + (erros.length === 1 ? ' erro' : ' erros'), 'erro') : selo('Nenhum erro', 'hoje'));
    p.bloco.appendChild(passos([
      'Escolha desde quando conferir.',
      'Confira cada erro na planilha do Relatório de Aulas.',
      erros.some(function (e) { return e.mp && !e.mp.pendente; }) ? 'Copie a MP e mande a quem errou.' : 'Copie o resumo e cole na sua MP, no modelo do ministério.'
    ]));

    var form = el('form', 'b-form-linha'), rotulo = el('label', 'b-campo-texto'), campo = el('input'), nota = el('p', 'b-nota');
    form.noValidate = true;
    rotulo.appendChild(el('span', null, 'Conferir os registros desde'));
    campo.type = 'date';
    campo.value = desde;
    campo.min = diasAntes(a.hoje, 31);
    campo.max = a.hoje;
    rotulo.appendChild(campo);
    form.appendChild(rotulo);
    var ir = botaoComIcone('b-botao', 'confere', 'Conferir');
    ir.type = 'submit';
    form.appendChild(ir);
    nota.setAttribute('role', 'status');
    nota.textContent = 'Padrão: desde ontem. Dá para voltar até 31 dias.';
    form.appendChild(nota);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(campo.value) || campo.value < campo.min || campo.value > campo.max) {
        nota.textContent = 'Escolha um dia entre ' + dataBr(campo.min) + ' e ' + dataBr(campo.max) + '.';
        nota.className = 'b-nota b-erro';
        campo.setAttribute('aria-invalid', 'true');
        campo.focus();
        return;
      }
      estado.desde = campo.value;
      confereDeNovo(ir, nota, 1);
    });
    p.bloco.appendChild(form);

    grupoConta(corpo, 'Erros desde ' + dataBr(desde).substring(0, 5), erros.map(function (e) {
      var pendente = !e.mp || e.mp.pendente, semDono = e.tipo === 'sem_dono', sub = el('span', 'b-linha-sub');
      sub.appendChild(el('span', null, e.resumo));
      if (semDono) sub.appendChild(el('span', 'b-fazer', 'Pode ser alguém que saiu da polícia: confira antes de mandar a MP.'));
      var li = linhaPessoa({ nick: e.dono || e.nick, semPerfil: semDono, sub: sub, selo: selo(ROTULO_ERRO[e.tipo] || e.tipo, SELO_ERRO[e.tipo]),
        acao: botaoCopiar(pendente ? 'o resumo do erro da linha ' + e.linha : 'a MP do erro da linha ' + e.linha,
          function () { return pendente ? e.resumo : e.mp.texto; }, pendente ? 'Copiar o resumo' : 'Copiar a MP') });
      li.className += ' b-pedido b-linha-longa';
      return li;
    }), 'O Relatório de Aulas não tem erro de ' + dataBr(desde) + ' até ' + dataBr(a.hoje) + '.', { tag: 'h3' });
    p.bloco.appendChild(corpo);
    pai.appendChild(p.bloco);
    return erros.length;
  }

  /* Onde se cola a lista: conta os pendentes ao digitar e só consulta o servidor depois de entender o texto. */
  function secaoPendentes(pai) {
    var form = el('form'), rotulo = el('label', 'b-campo-texto'), area = el('textarea', 'b-colar'), nota = el('p', 'b-nota');
    form.noValidate = true;
    rotulo.appendChild(el('span', null, 'O que o favorito copiou'));
    area.spellcheck = false;
    area.addEventListener('input', function () {
      var leitura = lerPendentesColados(area.value);
      nota.textContent = !area.value.trim() ? '' : leitura.erro || 'Pendentes na lista: ' + leitura.pendentes.length + '. Compare com o total do System.';
      nota.className = leitura.erro && area.value.trim() ? 'b-nota b-erro' : 'b-nota';
      area.removeAttribute('aria-invalid');
    });
    area.value = estado.pendentesTexto || '';
    rotulo.appendChild(area);
    form.appendChild(rotulo);
    nota.setAttribute('role', 'status');
    form.appendChild(nota);
    var ir = botaoComIcone('b-botao', 'confere', 'Conferir os pendentes');
    ir.type = 'submit';
    form.appendChild(ir);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var lido = lerPendentesColados(area.value);
      if (lido.erro) {
        nota.textContent = lido.erro;
        nota.className = 'b-nota b-erro';
        area.setAttribute('aria-invalid', 'true');
        area.focus();
        return;
      }
      estado.pendentes = lido.pendentes;
      estado.pendentesTexto = area.value;
      confereDeNovo(ir, nota, 2);
    });
    pai.appendChild(form);
  }

  /* Passo 2: a lista que o favorito copiou no System contra o Relatório. */
  function passoPendentes(pai, a, aberto) {
    var p = blocoQueAbre('2. Conferir os CFC pendentes', 'passo', { icone: 'confere', aberto: aberto }), corpo = el('div', 'b-bloco-corpo');
    /* Só depois de colar: na prévia, o exemplo já traz a conferência pronta. */
    var c = estado.pendentes ? a.pendentes : null, noForum = estado.dados && !estado.dados.exemplo && !PREVIA;
    var decidir = c ? c.porSituacao.nao_bate + c.porSituacao.sem_relatorio + (c.descartados || 0) : 0;
    p.marca(!c ? selo('Falta colar a lista', 'obra') : decidir ? selo('Confira ' + decidir, 'erro') : selo(c.itens.length ? 'Todos batem' : 'Nenhum pendente', 'hoje'));
    p.bloco.appendChild(passos([
      'No System, abra os cursos dos Instrutores e toque no favorito "Pendentes para a Central".',
      'Escolha "Copiar para a Central", volte aqui e cole a lista.',
      'Confira se o total é o mesmo do System e toque em "Conferir os pendentes".',
      'Aprove ou reprove no System. A Central não entra lá.'
    ]));
    if (noForum) p.bloco.appendChild(botaoLink('https://system.policercc.com.br/companhias/instrutores', 'Abrir cursos no System', 'registro'));
    else p.bloco.appendChild(el('p', 'b-nota', 'Na prévia, o favorito e o acesso aos cursos ficam desativados.'));

    secaoPendentes(p.bloco);

    if (c) {
      if (c.descartados) corpo.appendChild(el('p', 'b-painel-nota b-erro', c.descartados + (c.descartados === 1 ? ' pendente ficou' : ' pendentes ficaram') + ' de fora (sem aluno, sem curso, data com mais de 31 dias ou hora errada). Confira esses direto no System.'));
      corpo.appendChild(el('p', 'b-painel-nota', 'A hora da postagem no System tem 20 minutos de folga contra o carimbo do Relatório. "Não bate" e "Sem relatório" são para você decidir.'));
      ['nao_bate', 'sem_relatorio', 'bate'].forEach(function (sit) {
        var itens = c.itens.filter(function (i) { return i.situacao === sit; });
        if (!itens.length) return;
        grupoPessoas(corpo, ROTULO_PENDENTE[sit], itens.map(function (i) {
          var li = linhaPessoa({ nick: i.pendente.aluno, sub: resumoPendente(i),
            acao: sit === 'bate' ? null : botaoCopiar('o resumo do pendente de ' + i.pendente.aluno, function () { return resumoPendente(i); }, 'Copiar o resumo') });
          li.className += ' b-linha-longa';
          return li;
        }), { conta: true, larga: true, tag: 'h3', alerta: sit !== 'bate', nota: sit === 'bate' ? 'Confira e aprove no System.' : '' });
      });
    }
    var instala = dobra('Instalar o favorito', 'manual');
    instala.appendChild(el('p', 'b-nota', 'No computador, arraste o botão até a barra de favoritos. Ele só lê os pendentes, com o seu login do System.'));
    if (noForum) instala.appendChild(linkDoFavorito());
    instala.appendChild(el('p', 'b-nota', 'No celular, sem o favorito, confira cada CFC no System com o Relatório de Aulas.'));
    corpo.appendChild(instala);
    p.bloco.appendChild(corpo);
    pai.appendChild(p.bloco);
  }

  /* Mesmos separadores do System. Uma vírgula pode fazer parte do nick.
     O Relatório só expõe a contagem de aprovados. Nunca inferir alunos dos pendentes. */
  function preparaPostagemSystem(curso, texto, pendentes) {
    var vistos = new Set(), alunos = [], bloqueados = [];
    var pendencias = new Set(pendentes.map(function (p) { return String(p.aluno || '').trim().toLowerCase(); }));
    String(texto || '').split(/[\s;/]+/).forEach(function (nick) {
      var chave = nick.toLowerCase();
      if (!nick || vistos.has(chave)) return;
      vistos.add(chave);
      if (curso === 'CFC' && pendencias.has(chave)) bloqueados.push(nick);
      else alunos.push(nick);
    });
    return { alunos: alunos, bloqueados: bloqueados };
  }

  function secaoPostagemSystem(painel, adm) {
    var rotulo = el('label', 'b-campo-texto'), curso = el('select');
    rotulo.appendChild(el('span', null, 'Curso'));
    ['', 'CFSd', 'CFC'].forEach(function (nome) {
      var opcao = el('option', null, nome || 'Escolha o curso');
      opcao.value = nome;
      curso.appendChild(opcao);
    });
    rotulo.appendChild(curso);
    painel.appendChild(rotulo);
    var campo = el('label', 'b-campo-texto'), entrada = el('textarea', 'b-colar');
    campo.appendChild(el('span', null, 'Aprovados da mesma aula'));
    entrada.placeholder = 'Teste001a / Teste002b';
    entrada.spellcheck = false;
    campo.appendChild(entrada);
    painel.appendChild(campo);
    painel.appendChild(el('p', 'b-nota', 'Cole só os nicks. Separe por espaço, linha, ponto e vírgula ou barra. Vírgula faz parte do nick. A lista remove repetições.'));
    var resumo = el('div'), links = el('div', 'b-post-acoes');
    resumo.setAttribute('aria-live', 'polite');
    painel.appendChild(resumo);
    var conferir = el('label', 'b-marcar'), marca = el('input');
    marca.type = 'checkbox';
    marca.disabled = true;
    conferir.appendChild(marca);
    conferir.appendChild(el('span', null, 'Conferi o curso e os nicks no System. Essas postagens ainda faltam.'));
    painel.appendChild(conferir);
    painel.appendChild(links);

    function atualiza() {
      resumo.textContent = '';
      links.textContent = '';
      marca.disabled = true;
      if (!curso.value || !entrada.value.trim()) return;
      var conhecidos = (adm.pendentes && adm.pendentes.itens || []).map(function (i) { return i.pendente; });
      var r = preparaPostagemSystem(curso.value, entrada.value, conhecidos.concat(estado.pendentes || []));
      if (r.bloqueados.length) resumo.appendChild(el('p', 'b-erro', 'Já aparecem nos pendentes. Ficaram de fora: ' + r.bloqueados.join(' / ')));
      if (!r.alunos.length || r.alunos.some(function (n) { return /[\uD800-\uDFFF]/u.test(n); })) {
        resumo.appendChild(el('p', 'b-nota', 'Nenhuma lista pronta. Revise os nicks acima.'));
        return;
      }
      resumo.appendChild(el('p', 'b-nota', curso.value + ' (' + r.alunos.length + '): ' + r.alunos.join(' / ')));
      if (PREVIA || estado.dados.exemplo) {
        resumo.appendChild(el('p', 'b-nota', 'Na prévia, os formulários do System ficam desativados.'));
        return;
      }
      marca.disabled = false;
      if (!marca.checked) return;
      resumo.appendChild(el('p', 'b-nota', 'O link leva os nicks ao System e pode ficar no histórico. Confira os campos e envie no próprio System.' +
        (curso.value === 'CFC' ? ' Abra um aluno por vez e escolha CFC 1 ou CFC 2.' : '')));
      if (curso.value === 'CFSd') {
        links.appendChild(botaoLink('https://system.policercc.com.br/requerimentos/instrucao?recruits=' + encodeURIComponent(r.alunos.join(';')), 'Abrir CFSd no System', 'registro'));
      } else {
        r.alunos.forEach(function (nick) {
          links.appendChild(botaoLink('https://system.policercc.com.br/companhias/instrutores?target=' + encodeURIComponent(nick), 'Abrir CFC de ' + nick, 'registro'));
        });
      }
    }
    function mudou() { marca.checked = false; atualiza(); }
    entrada.addEventListener('input', mudou);
    curso.addEventListener('change', mudou);
    marca.addEventListener('change', atualiza);
  }

  function telaSystem(raiz) {
    var a = estado.dados && estado.dados.adm;
    if (!a) { raiz.appendChild(vazio('aviso', 'Sem os erros do período', 'O servidor não mandou o Relatório de Aulas. Recarregue a página; se continuar, avise a liderança.')); return; }
    regiaoAnuncio(raiz);
    var painel = el('section', 'b-cartao b-registros'), topo = el('div', 'b-pessoas-topo'), dia = el('div', 'b-pessoas-resumo');
    painel.setAttribute('aria-label', 'Passos do dia');
    dia.appendChild(el('p', null, 'Hoje, dia ' + Number(a.hoje.substring(8, 10)) + ', é dia ' + (a.paridade === 'par' ? 'par' : 'ímpar') + '.'));
    dia.appendChild(el('p', 'b-nota', a.escalados.length ? 'Escalados na Administração neste mês: ' + a.escalados.join(', ') + '.' : 'A escala deste mês não tem ninguém na Administração.'));
    topo.appendChild(dia);
    painel.appendChild(topo);
    var passo = estado.passoSystem || 1;
    passoErros(painel, a, passo === 1);
    passoPendentes(painel, a, passo === 2);
    var p = blocoQueAbre('3. Preparar a postagem que falta', 'passo', { icone: 'registro' });
    p.marca(selo('Só se faltar', ''));
    p.bloco.appendChild(passos([
      'Confira os requerimentos no System. Só prepare aula que ainda não foi postada.',
      'Escolha o curso e cole os aprovados da mesma aula. O Relatório só dá a quantidade, sem os nicks.',
      'Marque que conferiu e abra os links.'
    ]));
    secaoPostagemSystem(p.bloco, a);
    painel.appendChild(p.bloco);
    raiz.appendChild(painel);
  }

  TELAS.system = telaSystem;
  /* Telas que leem a listagem dos INS e os requerimentos do t31847: Atualização (listagem e advertências), Segurança
     (fiscalização) e Finanças (saídas precoces). A conta mora no script/Listagem.gs (leRequerimentos,
     cruzaRequerimentos, mudancasNaListagem, saidasPrecoces...). Aqui só se lê o fórum e se desenha.
     Só leitura: a listagem vem do servidor (nick, cargo, entrada, promoção e licenças) e o t31847 é lido pela página,
     por GET, na mesma origem (DECISIONS, 07/12, como a fiscalização dos negativos). Nada é gravado nem postado. */

  var TOPICO_REQUERIMENTOS = 31847;
  var ROTULO_REQ = {
    entrada: 'Entrada', saida: 'Saída', expulsao: 'Expulsão', licenca: 'Licença', prolongamento: 'Prolongamento de licença',
    retorno: 'Retorno de licença', promocao: 'Promoção', rebaixamento: 'Rebaixamento', reintegracao: 'Reintegração',
    migracao: 'Migração de corpo', advertencia: 'Advertência', observacao: 'Observação', capacitacao: 'Capacitação',
    fiscalizacao: 'Fiscalização', comentario: 'Resposta', ilegivel: 'Fora do modelo'
  };

  function hojeIso() { var d = agoraRef(); return d.getFullYear() + '-' + doisDigitos(d.getMonth() + 1) + '-' + doisDigitos(d.getDate()); }

  /* As últimas PAGINAS_REQUERIMENTOS páginas do t31847 como texto, da mais antiga para a mais nova. Na prévia, o texto de
     exemplo do exemplo.json. A leitura fica guardada até a pessoa pedir de novo. */
  function lerRequerimentosDoForum(denovo) {
    if (estado.dados && estado.dados.exemplo) {
      estado.paginasReq = [{ caminho: '', texto: estado.dados.requerimentos || '' }];
      return Promise.resolve(estado.dados.requerimentos || '');
    }
    if (estado.requerimentos && !denovo) return estado.requerimentos;
    var prefixo = '/t' + TOPICO_REQUERIMENTOS;
    estado.requerimentos = lerPagina(prefixo + '-').then(function (html) {
      var maior = 0;
      [].slice.call(textoDoHtml(html).doc.querySelectorAll('a[href*="' + prefixo + 'p"]')).forEach(function (a) {
        var m = (a.getAttribute('href') || '').match(new RegExp(prefixo + 'p(\\d+)'));
        if (m && +m[1] > maior) maior = +m[1];
      });
      if (!maior) return { paginas: [html], maior: 0 };
      var pedidos = [];
      for (var i = 0; i < PAGINAS_REQUERIMENTOS && maior - 10 * i >= 0; i++) {
        var d = maior - 10 * i;
        pedidos.push(d ? lerPagina(prefixo + 'p' + d + '-') : Promise.resolve(html));
      }
      return Promise.all(pedidos).then(function (p) { return { paginas: p.reverse(), maior: maior }; });
    }).then(function (lido) {
      /* Cada página guarda o caminho de onde veio, para o requerimento levar o link da página do tópico. */
      var n = lido.paginas.length;
      estado.paginasReq = lido.paginas.map(function (h, i) {
        var d = lido.maior - 10 * (n - 1 - i);
        var pg = textoDoHtml(h);
        return { caminho: 't' + TOPICO_REQUERIMENTOS + (lido.maior && d > 0 ? 'p' + d : '') + '-', texto: pg.texto, posts: postsDoDocumento(pg.doc) };
      });
      return estado.paginasReq.map(function (p) { return p.texto; }).join('\n');
    });
    estado.requerimentos.catch(function () { estado.requerimentos = null; });
    return estado.requerimentos;
  }

  /* Os requerimentos já lidos, cada um com o link do post (postsDoDocumento e requerimentosDasPaginas, no Listagem.gs). */
  function requerimentosComLink(texto) {
    return requerimentosDasPaginas(estado.paginasReq, FORUM, texto);
  }

  function linkForum(caminho, texto) {
    return botaoLink(FORUM + caminho, texto, 'registro');
  }

  function semListagem(raiz) {
    if (estado.dados && estado.dados.listagem) return false;
    raiz.appendChild(vazio('aviso', 'Sem a listagem', 'O servidor não mandou a listagem dos INS. Toque em Atualizar; se continuar, avise a liderança.', botaoAtualizar()));
    return true;
  }

  /* Uma linha por pedido: o nick, o que fazer na listagem, o que o pedido era e o link do post. */
  function linhaDeRequerimento(x, comAcao) {
    var sub = el('span', 'b-linha-sub'), rotulo = ROTULO_REQ[x.tipo] || '', nome = x.nick || rotulo || 'Sem nick', motivo = x.motivo || '';
    if (comAcao && x.acao) sub.appendChild(el('strong', 'b-fazer', x.acao));
    /* O motivo às vezes já começa pelo tipo ("Advertência: vai no quadro..."): não repete. */
    [[x.nick && motivo.indexOf(rotulo) !== 0 ? rotulo : '', motivo].filter(Boolean).join(' · '), x.texto].forEach(function (t) { if (t) sub.appendChild(el('span', null, t)); });
    var li = linhaPessoa({ nick: nome, semPerfil: !x.nick, sub: sub, selo: x.depoisDaAtualizacao ? selo('Novo', 'obra') : null, acao: linkDoPost(x, nome) });
    li.classList.add('b-pedido');
    return li;
  }

  function linkDoPost(x, nome) {
    if (!x.link) return null;
    var a = botaoLink(x.link, 'Abrir');
    a.setAttribute('aria-label', 'Abrir no tópico: ' + nome + ' (abre em outra aba)');
    return a;
  }

  /* O que não pede ação fica fechado; sem nada dentro, é uma linha. */
  function grupoFechado(painel, titulo, itens, linha, vazioTexto) {
    if (!itens.length) return grupoConta(painel, titulo, [], vazioTexto || 'Nenhum pedido nas páginas lidas.');
    var d = el('sl-details', 'b-pgrupo-fechado'), ul = el('ul');
    resumo(d, titulo + ' (' + itens.length + ')', 'lista');
    itens.forEach(function (x) { ul.appendChild(linha ? linha(x) : linhaDeRequerimento(x, false)); });
    d.appendChild(ul);
    painel.appendChild(d);
    return d;
  }

  /* Atualização, todo dia: os requerimentos novos contra a listagem, e a paridade do dia. */
  function telaAtualizacao(raiz) {
    var hoje = hojeIso();
    if (semListagem(raiz)) return;
    var lista = estado.dados.listagem, lugar = el('div'), quadro = el('div'), acoes = el('div', 'b-cab-acoes');
    acoes.appendChild(botaoAtualizar());
    acoes.appendChild(linkForum('t' + TOPICO_REQUERIMENTOS + '-', 'Abrir o tópico'));
    var painel = painelPessoas('Hoje, ' + ddmm(agoraRef()) + ', é dia ' + paridadeDoDia(hoje) + '. Confira na escala do mês se é o seu.', acoes);
    painel.setAttribute('aria-label', 'Requerimentos e listagem');
    painel.appendChild(lugar);
    raiz.appendChild(duasColunas('', [painel], [quadro]));
    lugar.appendChild(el('p', 'b-painel-nota', 'Lendo os requerimentos no fórum.'));
    lerRequerimentosDoForum().then(function (texto) { mostra(texto, ''); }, function () { mostra('', 'Não deu para ler o tópico de requerimentos no fórum. Abra o tópico pelo link acima e confira à mão.'); });

    function mostra(texto, erro) {
      lugar.textContent = '';
      if (erro) { lugar.appendChild(el('p', 'b-painel-nota b-erro', erro)); return; }
      var reqs = requerimentosComLink(texto), r = cruzaRequerimentos(reqs, lista, { hoje: hoje });
      if (!reqs.length) { lugar.appendChild(el('p', 'b-painel-nota', 'O fórum abriu, mas não achei nenhum requerimento nas últimas ' + PAGINAS_REQUERIMENTOS + ' páginas. Confira o tópico.')); return; }
      lugar.appendChild(el('p', 'b-painel-nota', 'Li as últimas ' + PAGINAS_REQUERIMENTOS + ' páginas do tópico. ' + (r.ultimaAtualizacao
        ? 'Última "Atualização realizada": ' + (r.ultimaAtualizacao.sigla || 'sem sigla') + '. O que veio depois dela leva o selo Novo.'
        : 'Não achei nenhuma "Atualização realizada": tudo o que aparece pode ser novo.')));
      function linhas(itens) { return itens.map(function (x) { return linhaDeRequerimento(x, true); }); }
      grupoConta(lugar, 'Falta aplicar', linhas(r.falta), 'Nenhum pedido lido falta na listagem.');
      grupoConta(lugar, 'Não deu para ler', linhas(r.ilegivel), 'Nenhum post fora do modelo.');
      grupoFechado(lugar, 'Já aplicado', r.aplicado);
      grupoFechado(lugar, 'Não mexem na listagem', r.semEfeito);
      if (r.superado.length) grupoFechado(lugar, 'Trocado por pedido mais novo', r.superado);
      quadro.textContent = '';
      quadro.appendChild(blocoQuadro(lista, r.advertencias || []));
    }
  }

  TELAS.listagem = telaAtualizacao;

  /* Uma tabela copiada do navegador traz as colunas separadas por tabulação.
     Sem cabeçalho, mantenha o formato original e não tente adivinhar a coluna. */
  function nicksDoGrupoColado(texto) {
    var linhas = texto.trim().split(/\r?\n/);
    var colunas = linhas[0].split('\t');
    var indice = -1;
    for (var j = 0; j < colunas.length; j++) {
      if (!/^(nick|nickname|usuário|nome de usuário)$/i.test(colunas[j].trim())) continue;
      if (indice >= 0) return { erro: 'Encontrei mais de uma coluna de nick. Copie apenas a coluna dos membros, sem o título.' };
      indice = j;
    }
    if (indice >= 0 && linhas.length === 1) return { erro: 'Só encontrei o cabeçalho. Copie também os nicks dos membros.' };
    if (indice < 0 || colunas.length < 2) return { nicks: nicksDoTexto(texto) };
    var nomes = [];
    for (var i = 1; i < linhas.length; i++) {
      if (!linhas[i].trim()) continue;
      var campos = linhas[i].split('\t');
      if (campos.length !== colunas.length || !campos[indice].trim()) {
        return { erro: 'Confira a linha ' + (i + 1) + '. Se faltar uma coluna, copie só os nicks, um por linha.' };
      }
      nomes.push(campos[indice]);
    }
    return { nicks: nicksDoTexto(nomes.join('\n')) };
  }

  /* Quadro de advertências (t38418): a pessoa cola o quadro, a Central diz quem está na listagem e quais advertências do
     tópico ainda faltam nele. O formato colado não tem exemplo real: o nick é o primeiro campo de cada linha. */
  function blocoQuadro(lista, advertencias) {
    var p = painelCorpo('Quadro de advertências', 'aviso'), s = p.corpo, saida = el('div');
    s.appendChild(el('p', 'b-nota', 'Cole as linhas do quadro a partir da coluna de nick, ou uma advertência por linha: Teste001a;Motivo;Período. Nada é salvo nem enviado.'));
    var ta = el('textarea', 'b-colar');
    ta.setAttribute('aria-label', 'Quadro de advertências colado');
    ta.placeholder = 'Nick;Motivo;Período';
    ta.addEventListener('input', function () {
      saida.textContent = '';
      if (!ta.value.trim()) return;
      var q = leQuadro(ta.value), c = cruzaQuadro(q, lista, advertencias);
      if (!q.length) { saida.appendChild(el('p', 'b-painel-nota b-erro', 'Não encontrei nicks. Copie também as linhas abaixo do título do quadro.')); return; }
      saida.appendChild(el('p', 'b-painel-nota', q.length + (q.length === 1 ? ' linha lida' : ' linhas lidas') + '. Confira o total antes de editar o quadro no fórum.'));
      grupoConta(saida, 'Faltam no quadro', c.faltamNoQuadro.map(function (x) {
        return linhaPessoa({ nick: x.nick, sub: x.motivo || 'Advertência no tópico de requerimentos', acao: linkDoPost(x, x.nick) });
      }), 'O quadro já tem todas as advertências lidas.', { tag: 'h3' });
      grupoConta(saida, 'Fora da listagem', c.foraDaListagem.map(function (x) { return linhaPessoa({ nick: x.nick, sub: x.linha }); }),
        'Todos do quadro estão na listagem.', { tag: 'h3', nota: 'Estão no quadro, mas não na listagem.' });
    });
    s.appendChild(ta);
    s.appendChild(linkForum('t38418-', 'Abrir o quadro'));
    p.painel.appendChild(saida);
    return p.painel;
  }

  /* Campo de data "desde" que a pessoa pode mudar, com o calendário do próprio aparelho. */
  function campoDesde(inicial, aoMudar) {
    var lab = el('label', 'b-campo-texto'), inp = el('input');
    lab.appendChild(el('span', null, 'Desde quando'));
    inp.type = 'date';
    inp.value = inicial;
    inp.max = hojeIso();
    inp.min = '2000-01-01';
    var boa = inicial;
    /* "min" e "max" só travam o calendário: digitando passa ano pela metade e dia futuro. */
    function vale() { return inp.value >= inp.min && inp.value <= inp.max; }
    inp.addEventListener('change', function () { if (vale()) aoMudar(boa = inp.value); });
    inp.addEventListener('blur', function () { if (inp.value && !vale()) inp.value = boa; });
    lab.appendChild(inp);
    return lab;
  }

  /* Segurança: Fiscalização. O que mudou na listagem desde o dia de fiscalização anterior (editável). */
  function telaFiscalizacao(raiz) {
    var hoje = hojeIso();
    var dias = [0, 1, 3, 5];
    if (semListagem(raiz)) return;
    var lista = estado.dados.listagem, lugar = el('div'), texto = null, erro = '';
    var desde = diaAnterior(hoje, dias), acoes = el('div', 'b-cab-acoes');
    acoes.appendChild(botaoAtualizar());
    acoes.appendChild(linkForum('h277-', 'Abrir a Ferramenta'));
    var painel = painelPessoas(campoDesde(desde, function (v) { desde = v; mostra(); }), acoes);
    painel.setAttribute('aria-label', 'O que mudou na listagem');
    painel.appendChild(lugar);
    raiz.appendChild(duasColunas('b-duas-apoio', [painel], [blocoGrupo(lista)]));
    lerRequerimentosDoForum().then(function (t) { texto = t; mostra(); }, function () {
      texto = '';
      erro = 'Não deu para ler o tópico de requerimentos: quem saiu pode estar faltando. Entradas e promoções vêm da listagem.';
      mostra();
    });
    mostra();

    function mostra() {
      lugar.textContent = '';
      var saidas = texto ? leRequerimentos(texto) : [], dia = dataBr(desde).substring(0, 5), m = mudancasNaListagem(lista, desde, saidas);
      if (erro) lugar.appendChild(el('p', 'b-painel-nota b-erro', erro));
      else if (texto && !leituraCobre(saidas, desde)) lugar.appendChild(el('p', 'b-painel-nota', 'As páginas lidas do tópico de requerimentos podem não chegar até ' + dataBr(desde) + ': confira saídas mais antigas no tópico.'));
      function linhas(itens, valor) { return itens.map(function (x) { return linhaPessoa({ nick: x.nick, sub: x.cargo, valor: valor(x), apoio: true }); }); }
      grupoConta(lugar, 'Entraram', linhas(m.entrou, function (x) { return 'entrou em ' + dataBr(x.entrada); }), 'Ninguém desde ' + dia + '.');
      grupoConta(lugar, 'Mudaram de cargo', linhas(m.mudouDeCargo, function (x) { return 'promoção em ' + dataBr(x.promocao); }), 'Ninguém desde ' + dia + '.');
      grupoConta(lugar, 'Saíram', linhas(m.saiu, function (x) { return (x.tipo === 'expulsao' ? 'Expulsão' : 'Saída') + ' em ' + dataBr(x.data); }),
        erro ? 'Não li o tópico. Confira lá.' : texto === null ? 'Lendo os pedidos de saída no fórum.' : 'Nenhum pedido lido desde ' + dia + '.');
    }
  }

  /* Conferência de grupo (spec seguranca-grupos, item 2): a pessoa cola a lista de nicks do grupo e marca os cargos que
     devem estar nele; a Central diz quem sobra, quem falta e quem está de licença. Os cargos saem da própria listagem
     (o mapa grupo para cargos ainda é do Lucas). Nada é salvo nem enviado. */
  function blocoGrupo(lista) {
    var p = painelCorpo('Conferir um grupo do fórum', 'pessoas'), s = p.corpo, cargos = [], vistos = {};
    (lista.membros || []).forEach(function (m) { if (m.cargo && !vistos[m.cargo]) { vistos[m.cargo] = true; cargos.push(m.cargo); } });
    s.appendChild(el('p', 'b-nota', 'Marque os cargos e cole os nicks de todas as páginas do grupo, um por linha ou separados por vírgulas. Se for tabela, copie com o cabeçalho Nick. Nada é salvo nem enviado.'));
    var marcados = {}, escolha = el('fieldset', 'b-cargos'), saida = el('div');
    escolha.appendChild(el('legend', null, 'Cargos do grupo'));
    cargos.forEach(function (c) {
      var l = el('label', 'b-marcar'), i = el('input');
      i.type = 'checkbox';
      i.addEventListener('change', function () { marcados[c] = i.checked; mostra(); });
      l.appendChild(i); l.appendChild(el('span', null, c));
      escolha.appendChild(l);
    });
    var ta = el('textarea', 'b-colar');
    ta.setAttribute('aria-label', 'Nicks do grupo colados');
    ta.placeholder = 'Um nick por linha';
    ta.addEventListener('input', mostra);
    s.appendChild(escolha); s.appendChild(ta); p.painel.appendChild(saida);
    function mostra() {
      saida.textContent = '';
      var grupo = nicksDoGrupoColado(ta.value);
      if (grupo.erro) { saida.appendChild(el('p', 'b-painel-nota b-erro', grupo.erro)); return; }
      var escolhidos = cargos.filter(function (c) { return marcados[c]; }), nicks = grupo.nicks;
      if (!nicks.length) return;
      var lidos = nicks.length + (nicks.length === 1 ? ' nick lido' : ' nicks lidos');
      if (!escolhidos.length) { saida.appendChild(el('p', 'b-painel-nota', lidos + '. Marque ao menos um cargo do grupo.')); return; }
      var r = cruzaGrupo(lista, nicks, escolhidos);
      function linhas(itens) { return itens.map(function (x) { return linhaPessoa({ nick: x.nick, sub: x.motivo }); }); }
      saida.appendChild(el('p', 'b-painel-nota', lidos + ', ' + r.certos + (r.certos === 1 ? ' certo' : ' certos') + '. Confira o total e as licenças antes de alterar o grupo.'));
      grupoConta(saida, 'Sobram', linhas(r.sobra), 'Ninguém para tirar do grupo.', { tag: 'h3', nota: 'Tire do grupo.',
        acao: botaoCopiar('os nicks para tirar', function () { return r.remover; }, 'Copiar os nicks') });
      grupoConta(saida, 'Faltam', linhas(r.falta), 'Ninguém para pôr no grupo.', { tag: 'h3', nota: 'Ponha no grupo.',
        acao: botaoCopiar('os nicks para pôr', function () { return r.adicionar; }, 'Copiar os nicks') });
      grupoConta(saida, 'Em licença', linhas(r.licenca), 'Ninguém.', { tag: 'h3' });
    }
    return p.painel;
  }

  TELAS.fiscalizacao = telaFiscalizacao;
  /* Finanças: Saídas precoces. Entrada vem da consulta (aba Contador) ou do requerimento de entrada; saída, do t31847. */
  function telaSaidasPrecoces(raiz) {
    var hoje = hojeIso(), desde = diaAnterior(hoje, [1, 4]), lugar = el('div'), texto = null, acoes = el('div', 'b-cab-acoes');
    regiaoAnuncio(raiz);
    acoes.appendChild(botaoAtualizar());
    acoes.appendChild(linkForum('t' + TOPICO_REQUERIMENTOS + '-', 'Abrir o tópico de requerimentos'));
    var painel = painelPessoas(campoDesde(desde, function (v) { desde = v; mostra(); }), acoes);
    painel.setAttribute('aria-label', 'Saídas do período');
    painel.appendChild(el('p', 'b-painel-nota', 'Saída com 15 a 29 dias de casa vale -50 medalhas (Regimento, cap. VII, art. 7º).'));
    painel.appendChild(lugar);
    raiz.appendChild(painel);
    lerRequerimentosDoForum().then(function (t) { texto = t; mostra(); }, function () { texto = ''; mostra('Não deu para ler o tópico de requerimentos no fórum. Abra o tópico pelo link acima e confira à mão.'); });
    mostra();

    function entradasConhecidas(reqs) {
      var mapa = entradasDosRequerimentos(reqs), ins = estado.dados && estado.dados.ins && estado.dados.ins.entrada;
      ((ins && ins.membros) || []).forEach(function (m) { if (m.entrada) mapa[nickChave_(m.nick)] = m.entrada; });
      return mapa;
    }

    function linhaDeSaida(x, valor) {
      return linhaPessoa({ nick: x.nick, valor: valor,
        sub: [x.cargo, 'entrou em ' + dataBr(x.entrada) + ', saiu em ' + dataBr(x.saida) + ' (' + x.dias + ' dias)'].filter(Boolean).join(' · ') });
    }

    function mostra(erro) {
      lugar.textContent = '';
      if (erro) { lugar.appendChild(el('p', 'b-painel-nota b-erro', erro)); return; }
      if (texto === null) { lugar.appendChild(el('p', 'b-painel-nota', 'Lendo os requerimentos no fórum.')); return; }
      var reqs = leRequerimentos(texto), r = saidasPrecoces(reqs, entradasConhecidas(reqs), desde), dia = dataBr(desde).substring(0, 5);
      if (!leituraCobre(reqs, desde)) lugar.appendChild(el('p', 'b-painel-nota', 'As páginas lidas podem não chegar até ' + dataBr(desde) + ': confira saídas mais antigas no tópico.'));
      grupoConta(lugar, 'Saídas precoces', r.precoces.map(function (x) { return linhaDeSaida(x, String(x.medalhas)); }), 'Nenhuma lida desde ' + dia + '.', {
        nota: 'O formato do Cofre para saídas ainda não tem fonte: confira o texto copiado com o manual das Finanças antes de postar.',
        acao: botaoCopiar('a lista com nick e -50', function () { return textoSaidasPrecoces(r.precoces); }, 'Copiar nick e -50')
      });
      grupoConta(lugar, 'Sem data de entrada', r.semEntrada.map(function (x) { return linhaPessoa({ nick: x.nick, sub: x.cargo, valor: 'saiu em ' + dataBr(x.saida), apoio: true }); }),
        'Ninguém desde ' + dia + '.', { nota: 'Procure a entrada na listagem ou no tópico.' });
      grupoConta(lugar, 'Expulsões', r.expulsoes.map(function (x) { return linhaPessoa({ nick: x.nick, sub: x.cargo, valor: 'em ' + dataBr(x.saida), apoio: true }); }),
        'Nenhuma lida desde ' + dia + '.', { nota: 'Confira no Cofre: a Central não calcula o valor.' });
      grupoFechado(lugar, 'Dentro da adaptação, sem desconto', r.adaptacao, linhaDeSaida, 'Ninguém desde ' + dia + '.');
      grupoFechado(lugar, '30 dias ou mais, não é precoce', r.longa, linhaDeSaida, 'Ninguém desde ' + dia + '.');
    }
  }

  TELAS.saidas = telaSaidasPrecoces;
  /* Como fazer hoje (spec 2026-12-15-mvp-manual): o manual de cada função como ela é feita hoje, porque os manuais do
     fórum estão desatualizados. Escrito a partir das specs, do DECISIONS.md e das notas do rcc-brain, com a fonte no
     fim. "Mudou" diz o que o manual antigo manda e o que vale agora; "Confira com o ministério" é o que só o manual
     antigo diz ou ainda está em aberto. Sem código de tópico no texto (regra 7 do design/DESIGN.md).
     Os textos ficam em js/guia-*.js, um arquivo por grupo de ministérios, todos em GUIA[id da função]. */
  var GUIA = {};
  var CHAVE_GUIA = 'cm-guia-aberto';

  function guiaAbertos() {
    try { return JSON.parse(localStorage.getItem(CHAVE_GUIA) || '{}') || {}; } catch (e) { return {}; }
  }

  function listaGuia(titulo, itens, ordenada) {
    var frag = document.createDocumentFragment();
    if (!itens || !itens.length) return frag;
    if (titulo) frag.appendChild(el('h3', null, titulo));
    var l = ordenada ? passos(itens) : el('ul');
    if (!ordenada) itens.forEach(function (t) { l.appendChild(el('li', null, t)); });
    frag.appendChild(l);
    return frag;
  }

  /* Painel logo abaixo da faixa da função, aberto pelo botão "Como fazer" dela (regra 25). Fica fechado até a pessoa
     abrir; depois o navegador lembra. */
  function blocoGuia(f, m) {
    var g = GUIA[f.id];
    if (!g) return null;
    var d = el('section', 'b-guia'), h = el('h2', null, g.acao + ' · ' + g.passos.length + ' passos');
    d.id = 'guia';
    d.hidden = !guiaAbertos()[f.id];
    h.id = 'guia-titulo';
    d.setAttribute('aria-labelledby', h.id);
    d.appendChild(h);
    d.appendChild(el('p', 'b-nota', f.faz + '.'));
    d.appendChild(listaGuia('', g.passos, true));
    d.appendChild(listaGuia('Mudou em relação ao manual', g.mudou));
    d.appendChild(listaGuia('Dicas', g.dicas));
    d.appendChild(listaGuia('Confira com o ministério', g.conferir));
    d.appendChild(el('p', 'b-nota', 'Fonte: ' + g.fonte + '.'));
    /* Único link do manual na tela (pedido do Lucas, 17/12: o mínimo de link externo, tudo centralizado na Central). */
    if (m && m.manual) {
      d.appendChild(botaoLink(FORUM + m.manual + '-', 'Manual antigo no fórum', 'manual'));
    }
    return d;
  }

  /* O botão que abre e fecha o painel do guia. A ação e o número de passos ficam no title. */
  function botaoGuia(f, painel) {
    var b = el('button', 'b-botao-sec');
    b.type = 'button';
    b.title = painel.querySelector('h2').textContent;
    b.setAttribute('aria-controls', painel.id);
    b.setAttribute('aria-expanded', String(!painel.hidden));
    b.appendChild(icone('lampada'));
    b.appendChild(el('span', null, 'Como fazer'));
    b.addEventListener('click', function () {
      var a = guiaAbertos();
      painel.hidden = !painel.hidden;
      b.setAttribute('aria-expanded', String(!painel.hidden));
      if (painel.hidden) delete a[f.id]; else a[f.id] = 1;
      try { localStorage.setItem(CHAVE_GUIA, JSON.stringify(a)); } catch (e) {}
    });
    return b;
  }
  /* Como fazer hoje: Contabilidade (js/guia.js). */
  GUIA['consulta-ins'] = {
    acao: 'Conferir e postar a consulta',
    passos: [
      'Na segunda, abra primeiro Pontos extras e confira o banco. Depois abra a Consulta dos Instrutores.',
      'No passo Decidir, resolva cada caso: nick corrigido, registro sem dono, licença e saída.',
      'No passo Conferir, veja se as duas contas batem. Se não batem, o post fica travado: ache a causa antes.',
      'No passo Postar, use "Copiar e abrir o tópico", cole no tópico da consulta dos Instrutores, confira a prévia do fórum e envie.',
      'No passo Registrar, troque o link pelo do seu post e envie "Consulta de Instrutores e Avaliadores" no Registro de Funções.'
    ],
    mudou: [
      'CFC2: a legenda do post antigo diz 1 ponto. Hoje vale 2 por aluno aprovado.',
      'CFSd: vale 3 pontos por curso, com qualquer número de aprovados (Regimento, cap. IV, art. 2º, I).',
      'Faixas: quem fez 10 pontos é Bom e recebe 10 medalhas (Regimento, cap. IV, art. 3º, § 1º). A legenda antiga dizia 11.',
      'Fonte: o backup oficial sai todo zerado. Hoje a conta sai da cópia congelada da semana.',
      'Nick escrito errado: a planilha não somava. Hoje conta para o dono, e a correção aparece para você conferir.',
      'Quem saiu no meio da semana conta as aulas que deu (decisão de 07/12). Abaixo da meta, vai para Casos especiais.',
      'O BBCode do modelo antigo tinha tag cruzada. Hoje o texto sai com o aninhamento das tags conferido.'
    ],
    dicas: [
      'A consulta manual continua oficial até a Central acertar três segundas seguidas. Compare antes de postar.',
      'Só comece depois que a cópia congelada da semana existir. Prazo do manual: segunda, 23h59.',
      'As decisões ficam neste navegador. Decida e poste no mesmo aparelho.',
      '"Aceitar as N sugestões" resolve tudo de uma vez. Leia cada correção de nick antes.',
      'Confira saídas e removidos nas últimas páginas do tópico de requerimentos.',
      'Licença sem data na listagem conta a semana inteira. Confira os nicks que a tela listar.'
    ],
    conferir: [
      'O texto do post ainda não foi comparado campo a campo com o post real de 07/12.',
      'Os 3 Destaques precisam bater a meta de 6? Hoje é suposição da Central.',
      'Licença: o Regimento (cap. VI, art. 1º, III) traz um corte na quarta-feira que a Central ainda não aplica.',
      '"Conferi" de licença e saída trava o post. Confirme se deve travar ou só avisar.'
    ],
    fonte: 'specs consulta-semanal-ins-av e ferramentas-contabilidade; CONTEXT; DECISIONS 07/12; roteiro de segunda, 14/12'
  };

  GUIA['consulta-av'] = {
    acao: 'Conferir e postar a consulta',
    passos: [
      'Na segunda, abra a Consulta dos Avaliadores e decida cada caso: nick corrigido, registro sem dono, licença e saída.',
      'Confira se as duas contas batem e quem ficou em Positivo, Negativo e Casos especiais.',
      'Use "Copiar e abrir o tópico", cole no tópico da consulta dos Avaliadores, confira a prévia do fórum e envie.',
      'Registre junto com a dos Instrutores: um só envio no Registro de Funções, com os links dos dois posts.'
    ],
    mudou: [
      'Nick escrito errado: a planilha não somava. Hoje conta para o dono, com a correção à vista.',
      'Quem saiu no meio da semana conta o que fez (decisão de 07/12). Abaixo da meta, vai para Casos especiais.',
      'O BBCode do modelo antigo tinha tag cruzada. Hoje o texto sai com o aninhamento das tags conferido.'
    ],
    dicas: [
      'Pontos: acompanhamento de CFSd, CFC1 ou CFC2 vale 4, CDI vale 2 e CFSd aplicado vale 1. Positivo a partir de 6.',
      'Promoção recente também pode pôr o Avaliador em Casos especiais.',
      'Empate no 1º lugar: a Central não desempata. Você decide quem fica e avisa o RH.',
      'A consulta manual continua oficial até a Central acertar três segundas seguidas.'
    ],
    conferir: ['O texto do post ainda não foi comparado campo a campo com o post real de 07/12.'],
    fonte: 'specs consulta-semanal-ins-av e ferramentas-contabilidade; CONTEXT; DECISIONS 07/12, 08/12 e 13/12'
  };

  GUIA['pontos-negativos'] = {
    acao: 'Conferir o banco de extras',
    passos: [
      'Na segunda, antes de postar a consulta dos Instrutores, abra Pontos extras.',
      'Decida antes os casos da Consulta dos Instrutores: os extras usam essas decisões.',
      'Confira o banco da semana. Se o ministério der outro valor, digite-o no campo.',
      'Confira quem recebeu, em que ordem, e o motivo de quem ficou sem extra.',
      'Não poste à parte: o texto da consulta dos Instrutores já soma os extras.'
    ],
    mudou: [],
    dicas: [
      'Só recebe o Instrutor ativo negativo com 3 pontos ou mais, até 3 por pessoa. Quem saiu não recebe.',
      'O banco vem do CFSd aplicado por Avaliador+: 2 pontos vão ao banco e 1 fica com quem aplicou.',
      'O valor que você digitar fica só neste navegador. "Voltar ao valor do servidor" desfaz.',
      'O CFSd de Capacitador não entra no banco da semana.'
    ],
    conferir: [
      'Ordem dos extras (mais perto da meta, depois o mais antigo, sem passar da meta): falta a liderança confirmar.',
      '"Avaliador+" inclui Estagiário, Ministro e Liderança? Hoje inclui.',
      'Os 2 acompanhamentos que liberam o banco contam CCI? Hoje contam só CFSd, CFC1 e CFC2.'
    ],
    fonte: 'spec consulta-semanal-ins-av (dúvidas 4 e 5); CONTEXT; tela de Pontos extras'
  };

  GUIA['destaques-dc'] = {
    acao: 'Preencher a premiação',
    passos: [
      'Na segunda, decida antes os casos da Consulta dos Instrutores: os nomes podem mudar até lá.',
      'Se houver empate no corte, marque quem entra.',
      'Abra a Central de Premiações e clique em Postar. Tipo: Melhores da Semana das Companhias. Companhia: Instrutores.',
      'Cole início, fim, Nick 1 e Nick 2 e confira na aba da semana.',
      'Registre "Destaque da Semana no DC" no Registro de Funções, com o link da aba da semana como prova.'
    ],
    mudou: ['Empate no corte: antes desempatava por ordem alfabética. Hoje quem marca é você, e a escolha fica neste navegador.'],
    dicas: [
      'Vão para o DC os 2 primeiros da consulta dos Instrutores.',
      'Prazo do manual: segunda, 23h59, o mesmo da consulta.'
    ],
    conferir: ['Se o 1º e o 2º empatam, a ordem Nick 1 e Nick 2 sai por nick até a liderança dar a regra.'],
    fonte: 'spec ferramentas-contabilidade; DECISIONS 07/12; roteiro de segunda, 14/12'
  };

  GUIA.bots = {
    acao: 'Vestir os bots no jogo',
    passos: [
      'Na terça, abra Bots e marque se quem vai vestir tem HC.',
      'No editor do jogo, vista cada peça e cor do destaque na posição que a linha dela mostra. Toque na linha para ver o desenho da grade e da paleta.',
      'No corredor da companhia, digite :bot1. No wired "Bot muda de roupa" do bot certo, clique em "Copiar os meus visuais" e em Pronto.',
      'No wired "Bot fala a todos os usuários", troque só o nick, colando a fala do bot. Repita em cada bot e digite :bot2.',
      'Se houver empate no 1º dos Capacitadores, marque quem vai para o bot.',
      'Tire print de cada bot e registre "Atualização dos Bots" no Registro de Funções, com o link do álbum.'
    ],
    mudou: ['Dia: o manual dá segunda, 23h59, como o DC. A escala de dezembro põe a função na terça.'],
    dicas: [
      'Habbo Imager: para ver o visual de alguém, pegue o figureString na API pública do habbo.com.br e passe como figure=.',
      'Nunca use user= com hotel=br no habbo.com: ele mostra outro usuário com o mesmo nick.',
      'A API pode trazer um visual sem farda. Compare com a arte do destaque da semana antes de vestir.',
      'Peça sem selo é grátis.',
      'Peça comprada só veste se estiver no seu inventário. Sem ela, use a peça grátis mais parecida.',
      'O brevê do bot leva a cor do cargo do destaque (Regimento, Art. 3º), não a que a pessoa usa hoje.',
      'Destaque repetido: o bot fica como está. Se a janela do editor encolher, conte pela casa corrida: toque na peça para ver.'
    ],
    conferir: [
      'Prazo final dos bots: segunda (manual) ou terça (escala)? Confirme com o ministério.',
      'Peça de duas cores: a posição na segunda paleta ainda não foi conferida no jogo.',
      'Modelos de cabelo, barba e óculos do Anexo I ainda não têm código. Confira no olho.'
    ],
    fonte: 'nota dos bots, 08/12; notas do Habbo Imager e do figuredata no rcc-brain; DECISIONS 07/12'
  };

  GUIA.capacitadores = {
    acao: 'Conferir e postar a quinzena',
    passos: [
      'Nos dias 01 e 16, abra a Consulta dos Capacitadores e confira a meta e o mínimo de CFSd usados.',
      'Confira cada caso: nick corrigido, nome próprio entre os aprovados, tipo fora da conta, promoção e reincidência.',
      'Marque o negativo que foi prejudicado na meta. Ele vai para Casos especiais.',
      'Confira se as contas batem e a diferença entre o total da planilha e os listados.',
      'Compare com a consulta manual, cole no tópico da consulta dos Capacitadores e envie até o dia 02 ou 17, 23h59.',
      'Registre "Consulta de Capacitadores" no Registro de Funções. Leve à liderança os avisos de promoção em risco e de reincidência.'
    ],
    mudou: [
      'Meta: o Regimento diz 3 capacitações. A Liderança baixou para 2 a partir da quinzena de 16 a 30/11/2026.',
      'CFSd: a coluna do backup sai zerada. Hoje vem do Relatório de Aulas, 1 por aula, só com 2 capacitações ou mais.',
      'A capacitação intermediária não existe mais. Contam só a básica e a avançada.',
      'Licença: o post antigo punha "Em licença" sem olhar a data. Hoje só isenta quem entrou até o 8º dia.',
      'Promovido a outro cargo: antes ia para Casos especiais. Hoje, abaixo da meta, fica Negativo, com o aviso do §2º.',
      'O post antigo dizia "balanço semanal". Hoje sai "balanço quinzenal".'
    ],
    dicas: [
      'A consulta manual continua oficial até a Central acertar duas quinzenas seguidas.',
      'Para mudar a meta, quem tem acesso muda a aba Regras da planilha. A Central só lê.',
      'A licença vem da listagem de hoje. Quem já voltou pode aparecer como negativo: confira.',
      'O próprio Capacitador entre os aprovados não conta.',
      'Bot do corredor: só o 1º lugar. Se for o mesmo da quinzena anterior, o bot fica.'
    ],
    conferir: [
      'O mínimo de 2 aprovações para o CFSd contar veio de uma proposta que foi reprovada. Confirme se continua.',
      'Promovido a Estagiário na quinzena e sem sessão vira só aviso. Confirme se entra no post.',
      'Empate em pontos e capacitações segue a ordem da planilha. É suposição, falta regra.'
    ],
    fonte: 'spec consulta-capacitadores; DECISIONS 08/12 e 13/12; roteiro dos Capacitadores, 16/12'
  };

  GUIA.registro = {
    acao: 'Conferir e enviar a prova no formulário',
    passos: [
      'Depois de postar cada função, abra "Registrar a função", no fim da tela, ou a linha dela na aba Registro.',
      'Troque o link padrão pelo do seu post: clique na data do post e copie o endereço.',
      'Confira a comprovação e a data. Para preencher automaticamente, toque em "Compartilhar com o Google e abrir". Revise os campos no formulário e toque em Enviar.',
      'Espere a mensagem "Sua resposta foi registrada" e marque Feito.'
    ],
    mudou: [],
    dicas: [
      'Mande uma resposta por função: consulta INS e AV, Destaque no DC, Bots e, nos dias 01 e 16, Capacitadores.',
      'No formulário: Postagem "Conclusão", Ministério "Contabilidade" e a data em que você fez a função.',
      'Provas: link do post para as consultas, link da aba da semana para o DC, link do álbum com os prints para os bots.',
      'Nos bots, diga na observação qual destaque está em cada bot e de qual semana.',
      'Para preencher à mão, abra "Preencher à mão pelo fórum" e use "Copiar e abrir o Registro". No tópico, abra o primeiro AQUI e cole a prova. A marca Feito fica só neste navegador.'
    ],
    conferir: [],
    fonte: 'spec ferramentas-contabilidade; DECISIONS 07/12; roteiros de segunda e dos Capacitadores; nota dos bots'
  };
  /* Como fazer hoje: Recursos Humanos e Finanças (js/guia.js). */
  var REGISTRAR = 'Depois de postar, confira a data e a comprovação no fim da tela. Envie no formulário de Registro de Funções.';

  GUIA.promovidos = {
    acao: 'Conferir cargos e dar acessos',
    passos: [
      'No domingo, abra Promovidos e subfóruns, dentro do fórum.',
      'Cole os aprovados na votação com o cargo novo: "nick, Cargo" por linha, "Instrutor > Avaliador: nick / nick" ou o campo Promovidos internamente do RH da Central do SRC.',
      'Leia a marca de cada um: pronto, a promoção cai (§ 2º) ou conferir à mão.',
      'Se o cargo de origem for Capacitador ou Estagiário, informe quantas metas seguidas você conferiu.',
      'Copie o texto do RH do SRC e cole no campo Promovidos internamente da aba RH da Central do SRC (semana sem promovido: "Ninguém nesta semana."). Copie também o texto "Para postar" e cole no post dos promovidos no fórum.',
      'Dê grupo, subfórum e emblema de cada cargo pelo painel do fórum e no jogo.'
    ],
    mudou: ['Antes as metas eram conferidas post por post. Agora a Central lê os posts de desempenho dos Instrutores e dos Avaliadores e marca cada promovido.'],
    dicas: [
      'Promoção pede 2 metas seguidas para Instrutor, Avaliador e Capacitador, e 4 para Estagiário e Ministro (Regimento, cap. IV, art. 6º).',
      'Negativo ou caso especial na semana derruba a promoção (Regimento, cap. VI, art. 1º, § 2º).',
      'A Liderança pode promover sem as metas para preencher vaga. A Central só avisa; quem decide é você.',
      'A Central não guarda o que você cola da votação.',
      'Se a leitura dos posts falhar, confira as semanas pela busca (F3) nos tópicos de desempenho.',
      REGISTRAR
    ],
    conferir: [
      'Modelo do post dos promovidos no fórum e tópico onde postar: sem fonte. A Central não monta o BBCode: entrega texto puro, e o texto do campo do RH da Central do SRC.',
      'Promovidos no oficialato e projetos aprovados (os outros dois campos do RH do SRC) a Central não preenche: o oficialato pede a linha do System e os projetos são da Documentação.',
      'Subfórum e emblema de cada cargo: pendentes, o ministério confirma.',
      'Grupo do fórum por cargo é dedução pelo nome dos grupos oficiais do Regimento: confirme.',
      'O manual antigo manda conferir também dias offline e inatividade. A Central não confere isso.',
      'Licença na semana: o Regimento derruba a promoção. Confirme se o ministério quer isentar.'
    ],
    fonte: 'spec rh-promovidos-e-destaque-mensal; Regimento, cap. IV, art. 6º, e cap. VI, art. 1º, § 2º; mapa das funções, 07/12'
  };

  GUIA.ranking = {
    acao: 'Lançar no Ranking Interno',
    passos: [
      'Na segunda, depois da consulta da Contabilidade, abra Pontos do Ranking.',
      'Se aparecer caso sem decisão, confira os nomes com o post da consulta antes de enviar.',
      'Confira a prévia e abra o Ranking Interno na aba Postar pontos.',
      'Confira o nick, as datas, a categoria e a modalidade. Use Adicionar membro e Adicionar item.',
      'Revise os itens e toque em Salvar pontuação. Só marque a linha na Central quando o Ranking confirmar.'
    ],
    mudou: ['Antes a pessoa relia a consulta e montava a lista à mão. Agora nick e categoria saem da mesma conta da Contabilidade.'],
    dicas: [
      'Os três destaques da consulta recebem Instrutor destaque, não só o primeiro (decisão de 08/12).',
      'Avaliador destaque é o de maior pontuação. Em empate a Central não desempata: o ministro marca quem fica.',
      'Se o Ranking não abrir aqui, use o primeiro AQUI do Diário Oficial e copie os dados do cartão. A marca de enviado fica só neste navegador.',
      'Promoção na companhia não está nesta lista: entra pelos promovidos do domingo.',
      'Prazo: até segunda. Se a consulta atrasar, o Ranking atrasa junto.',
      REGISTRAR
    ],
    conferir: [
      'Meta de Capacitador e Capacitador destaque ficam fora até o RH confirmar as categorias.',
      'A escala chama a função de Gratificações (metas, projetos, reunião). A Documentação trata dos projetos. Confirme quem lança os pontos de reunião.'
    ],
    fonte: 'spec funcoes-dos-ministerios; DECISIONS 08/12 e 13/12'
  };

  GUIA.negativos = {
    acao: 'Conferir reincidências e avisar',
    passos: [
      'Na terça, abra Fiscalização dos negativos, dentro do fórum.',
      'Veja quem é primeira vez e quem é reincidente nas quatro semanas anteriores.',
      'Se faltar alguma semana, confira pela busca (F3) nos posts de desempenho antes de punir.',
      'Primeira vez: mande a MP de meta negativa e aplique advertência interna por Abandono de Dever/Negligência.',
      'Reincidente: Instrutor é expulso por Inadimplência; Avaliador ou acima é rebaixado por Abandono de Dever/Negligência.',
      'Poste a punição nos Requerimentos e mande a MP em até 24 horas, com o modelo da Central de Notificações.'
    ],
    mudou: ['Antes a reincidência em 30 dias era achada pela busca (F3). Agora a Central lê os posts de desempenho e marca o reincidente.'],
    dicas: [
      'Reincidente é quem foi negativo em alguma das quatro semanas antes da semana conferida.',
      'Instrutor expulso vai também ao Registro de Saídas e Expulsões, com 100 medalhas efetivas negativas.',
      'Fora do fórum (prévia) a leitura dos posts não funciona: abra a tela pelo fórum.',
      REGISTRAR
    ],
    conferir: ['Negativos dos Capacitadores (quinzenais) não aparecem nesta tela. Confirme se o RH também os fiscaliza.'],
    fonte: 'spec funcoes-dos-ministerios; DECISIONS 07/12 (reincidência pelos posts)'
  };

  GUIA['destaque-mensal'] = {
    acao: 'Premiar o destaque do mês',
    passos: [
      'No dia 03, abra Destaque mensal e Ranking zerado, dentro do fórum.',
      'Espere a leitura do Ranking Interno. Se falhar, copie o topo do Ranking e cole na caixa.',
      'Se houver empate no 1º lugar, escolha quem é o Instrutor do Mês.',
      'Faça o Backup do Ranking Interno antes de zerar.',
      'Copie o texto do post, poste o destaque no Diário Oficial dos INS e dê o emblema por 30 dias e a medalha no System.',
      'Zere o Ranking Interno por último.'
    ],
    mudou: [
      'Antes o topo do Ranking era colado à mão. Desde 14/12 a Central lê o Ranking sozinha; a caixa de colar ficou de reserva.',
      'O post antigo do prêmio dava HC ao 1º e câmbios ao 2º e 3º. Hoje vale o Regimento: emblema por 30 dias e medalha no System.'
    ],
    dicas: [
      'O emblema é "[RCC] Melhor Policial do Mês", por 30 dias (Regimento, cap. V, art. 1º, II).',
      'O Instrutor do Mês pode ser Avaliador ou Capacitador: o Ranking é dos três cargos.',
      'A leitura do Ranking leva cerca de 11 segundos. Use "Ler de novo" antes de colar à mão.',
      'Habbo Imager: para ver o visual do destaque, pegue o figure na API pública do habbo.com.br. Nunca user= com hotel=br no habbo.com.',
      REGISTRAR
    ],
    conferir: [
      'Modelo do post do Diário Oficial: sem fonte. A Central entrega texto puro com o nome, os pontos e o pódio.',
      'Empate no topo: nenhuma regra escrita. O ministro escolhe (revisável).',
      'Prêmio do 1º: confirme com a Liderança se o HC do post antigo ainda é pago.',
      'A leitura do Ranking pela Central publicada no fórum ainda não foi testada.'
    ],
    fonte: 'spec rh-promovidos-e-destaque-mensal; ADR 0003; Regimento, cap. V, art. 1º, I e II'
  };

  GUIA.saidas = {
    acao: 'Conferir saídas e postar no Cofre',
    passos: [
      'Na segunda e na quinta, abra Saídas precoces, dentro do fórum.',
      'Confira a data inicial (a última segunda ou quinta) e ajuste se precisar.',
      'Procure a entrada de quem aparece sem data na listagem ou no tópico de requerimentos.',
      'Copie nick e -50 das saídas precoces e poste no Cofre.',
      'Confira as expulsões do período no Cofre: o valor depende do motivo.'
    ],
    mudou: ['O mapa do manual citava o Registro de Saídas do SSI como fonte. Hoje a Central lê os pedidos de saída do tópico de requerimentos.'],
    dicas: [
      'Precoce é a saída do 15º ao 29º dia de serviço (Regimento, cap. VII, art. 7º).',
      'Até o 14º dia é adaptação: nada. Com 30 dias ou mais, não é precoce.',
      'Se a tela avisar que a leitura não chega à data inicial, confira as saídas antigas no tópico.',
      REGISTRAR
    ],
    conferir: [
      'Formato exato do Cofre para saídas: sem fonte. A Central copia nick e -50, uma linha por pessoa; confira com o manual.',
      'Quem posta as expulsões (-100) no Cofre: confirme com as Finanças.'
    ],
    fonte: 'spec financas-saidas-e-medalhas; Regimento, cap. VII, art. 7º'
  };

  GUIA['medalhas-projetos'] = {
    acao: 'Lançar medalhas no RCCSystem',
    passos: [
      'Na segunda, abra Medalhas de projetos.',
      'Se faltar a lista, copie a tabela com os títulos da aba Vereditos de [INS] Avaliação de Projetos. Cole aqui e toque em "Conferir registros". Confira as ordens antes de usar a lista.',
      'Escolha o lote em Vereditos e pontos dos projetos, na Documentação. Confira as ordens com aviso antes de postar.',
      'Confira o total por nick e abra Gratificações gerais no System. Escolha Temporárias.',
      'Copie os dados ou use o favorito opcional após a validação. Confira o nick, o tipo e o valor antes de enviar no System.'
    ],
    mudou: ['Antes a lista era montada à mão. Agora sai dos mesmos vereditos que a Documentação usa no domingo.'],
    dicas: [
      'Projeto aprovado vale 20 medalhas temporárias (Regimento, cap. IV, art. 7º).',
      'Medalha de projeto vai no RCCSystem, não no Cofre (cap. II, art. 2º, IV).',
      'Só o tipo Projeto leva medalha, e "Aprovado com correção" conta.',
      'Sugestão e Alteração/Correção aprovadas rendem pontos no Ranking, não medalha.',
      'Quem tem mais de um projeto aparece mais de uma vez: use a soma por nick.',
      REGISTRAR
    ],
    conferir: ['O Regimento diz "projeto aprovado" (art. 7º) e "proposta aprovada" (cap. II, art. 2º, IV). Confirme com as Finanças.'],
    fonte: 'spec financas-saidas-e-medalhas; DECISIONS 13/12; Regimento, cap. IV, art. 7º'
  };

  GUIA['medalhas-ins-av'] = {
    acao: 'Postar por grupo no Cofre',
    passos: [
      'Na terça, abra Medalhas dos Instrutores e Avaliadores.',
      'Se aparecer caso sem decisão, confira os nomes com o post da consulta.',
      'Confira a lista com os posts de desempenho da semana.',
      'Abra o Cofre de Medalhas dos Instrutores, na Auditoria Fiscal (link no manual das Finanças).',
      'Copie cada grupo e poste com o valor no título até terça às 23h59.'
    ],
    mudou: ['Antes as Finanças reliam a consulta à mão. Agora nick e medalhas saem da mesma conta da Contabilidade.'],
    dicas: [
      'Instrutores: +15, +10, +5 e -10. Avaliadores: +15 e -15.',
      'Casos especiais (licença, entrada ou promoção recente, saída) não recebem.',
      'Atraso dá 50 medalhas negativas a quem está escalado.',
      REGISTRAR
    ],
    conferir: [],
    fonte: 'spec funcoes-dos-ministerios; spec mvp-manual'
  };

  GUIA.conferencia = {
    acao: 'Comparar os totais com o Cofre',
    passos: [
      'Na terça, depois de conferir as medalhas dos Instrutores e Avaliadores, abra Conferência da semana.',
      'Veja o total por nick e o aviso de quem está em mais de uma lista.',
      'Copie nick e total se quiser comparar com o Cofre.',
      'Ministério, projetos e saídas você confere nas telas delas.'
    ],
    mudou: ['Antes cada tela somava só a própria lista. Agora a conferência junta as listas da consulta por nick.'],
    dicas: [
      'Só entram Instrutores, Avaliadores e Capacitadores (se a consulta quinzenal estiver aberta).',
      'Casos especiais não recebem e não aparecem.'
    ],
    conferir: ['Ligação à planilha de controle das Finanças (aba Total) e ao Cofre: pendente de insumo do Lucas.'],
    fonte: 'spec financas-saidas-e-medalhas, tarefa 9'
  };

  GUIA['medalhas-ministerio'] = {
    acao: 'Conferir a escala e postar',
    passos: [
      'Na terça, abra Medalhas do Ministério.',
      'Confira se a equipe listada bate com a escala do mês.',
      'Marque só quem não cumpriu a meta administrativa: vira -15.',
      'Copie nick e medalhas e poste até terça às 23h59.'
    ],
    mudou: [],
    dicas: [
      'Cada escalado recebe +15 pela meta (Regimento, cap. IV, arts. 2º, § 2º, e 3º, IV e V).',
      'A meta do Ministro e do Estagiário é mensal e administrativa: quem julga o cumprimento é você.',
      'Lista vazia quer dizer que a escala do mês não trouxe ninguém: avise a liderança.',
      REGISTRAR
    ],
    conferir: [
      'Pendente com o Ministério de Finanças: pagar toda terça (+15 por semana) ou só na terça que fecha o mês? Hoje a tela paga toda terça.',
      'Onde postar: a tela não diz o tópico. Siga o manual das Finanças.'
    ],
    fonte: 'DECISIONS 08/12 e 13/12 (pergunta 9); Regimento, cap. IV, arts. 2º, § 2º, e 3º, IV e V'
  };

  GUIA['medalhas-lideranca'] = {
    acao: 'Descontar os dias de licença',
    passos: [
      'No dia 02, abra Medalhas da Liderança e subgrupos.',
      'Informe os dias de licença de cada membro da liderança no mês.',
      'Confira a conta (65 × dias ativos ÷ dias do mês) e copie nick e medalhas.',
      'Na planilha de controle, aba Total, confira que ninguém passa de 30 medalhas temporárias nos subgrupos.',
      'Poste até o dia 03 às 23h59.'
    ],
    mudou: [],
    dicas: [
      'Sem licença, são as 65 medalhas efetivas inteiras.',
      'A Central arredonda para o inteiro mais perto (decisão de 08/12) e mostra a conta na tela.',
      REGISTRAR
    ],
    conferir: [
      'Arredondamento: o Regimento não diz como fazer. Confirme o costume das Finanças.',
      'Onde postar: a tela não diz o tópico. Siga o manual das Finanças.'
    ],
    fonte: 'spec funcoes-dos-ministerios; DECISIONS 08/12; Regimento, cap. IV, art. 3º, § 2º'
  };

  GUIA['medalhas-cap'] = {
    acao: 'Postar a quinzena no Cofre',
    passos: [
      'Nos dias 02 e 17, abra Medalhas dos Capacitadores.',
      'Se a tela avisar caso sem decisão, termine a Consulta dos Capacitadores antes de postar.',
      'Confira a lista com o post da quinzena no tópico da consulta dos Capacitadores.',
      'Abra o Cofre de Medalhas indicado no manual das Finanças.',
      'Copie cada grupo e poste com o valor no título.'
    ],
    mudou: [
      'Antes a lista era montada à mão. Agora sai da consulta quinzenal dos Capacitadores.',
      'O Regimento pede 3 capacitações por quinzena. Desde a quinzena de 16 a 30/11 a Liderança baixou a meta para 2.'
    ],
    dicas: [
      'O valor vem da aba Regras da planilha dos Capacitadores (hoje +25, Regimento, cap. IV, art. 3º, III).',
      'Casos especiais não recebem, e o destaque da quinzena ganha só o bot (art. 5º, § 2º).',
      REGISTRAR
    ],
    conferir: [
      'O -25 do negativo vale até o RH confirmar (desde 13/12).',
      'Tópico e formato do Cofre dos Capacitadores: é o mesmo Cofre das medalhas semanais?'
    ],
    fonte: 'spec financas-saidas-e-medalhas; DECISIONS 13/12; Regimento, cap. IV, art. 3º, III, e art. 5º, § 2º'
  };
  /* Como fazer hoje: Documentação, Administração, Atualização e Segurança (js/guia.js). */
  GUIA.vereditos = {
    acao: 'Conferir o lote e carimbar posts',
    passos: [
      'No domingo, rode o "Salvar" da planilha [INS] Avaliação de Projetos (aba Manutenção) para levar os vereditos à lista de registros da Ouvidoria.',
      'Abra Vereditos com sua chave. A Central lê a aba Vereditos da planilha. Confira a primeira e a última ordem do lote.',
      'Compare a lista da tela com a ata da reunião. Se houver divergência, pergunte antes de corrigir.',
      'Copie cada carimbo e cole no fim do próprio post da Ouvidoria, depois de uma linha em branco.',
      'Confira a prévia. Em Postar pontos no Ranking Interno, confira nick, datas, categoria CONTRIBUIÇÃO e modalidade. Use Adicionar membro, Adicionar item e Salvar pontuação. Marque na Central só após a confirmação.',
      'Depois de carimbar todos os posts, reabra a tela e confira a prova sugerida. Envie o Registro de Funções no formulário em até 24 horas.'
    ],
    mudou: [
      'Antes, o veredito vinha da ata. Hoje vale o da planilha e da lista de registros, e a ata só serve para conferir.',
      'Antes, o carimbo ficava de fora (16/11 e 22/11). Hoje ele é obrigatório em cada post, e a tela marca o que falta.'
    ],
    dicas: [
      'Prazo: domingo, até 23h59.',
      'Pontos: Projeto 15, Sugestão 08, Alteração/Correção 03. Reprovada não pontua.',
      '"Aprovado com correção" pontua igual a Aprovado, mas tem carimbo próprio.',
      'O tipo que vale é o marcado no post da Ouvidoria. Se for diferente da lista de registros, a tela avisa.',
      'No Ranking Interno a data pode aparecer um dia antes por causa do fuso. Já aconteceu e não é erro.',
      'Só diga "vereditos atualizados na Ouvidoria" depois de conferir o carimbo até a última ordem do lote.'
    ],
    conferir: [
      'Confira com o manual da Documentação se os pontos e o carimbo batem.',
      '"Aprovado com correção" valendo como Aprovado é decisão revisável de 13/12.'
    ],
    fonte: 'spec documentacao-ouvidoria-e-projetos; DECISIONS 13/12; notas de domingo no rcc-brain'
  };

  GUIA.retificacao = {
    acao: 'Corrigir na Central de Retificações',
    passos: [
      'Na terça e na sexta, abra a Central de Retificações pelo botão da tela.',
      'Veja os pedidos novos e corrija cada erro de postagem como manda o manual da Documentação.',
      'Confira a data e a comprovação no fim da tela. Envie no formulário de Registro de Funções em até 24 horas.'
    ],
    mudou: [],
    dicas: [
      'Os erros que mais aparecem nos pedidos são horário, nick do aluno e link de prints.',
      'A Central ainda não lê os pedidos: o banco deles fica fora do fórum.'
    ],
    conferir: [
      'Onde se corrige cada pedido e como responder a quem pediu: só o manual da Documentação diz.',
      'Para a Central ler os pedidos, o ministério precisa decidir (seria rede nova).'
    ],
    fonte: 'spec documentacao-ouvidoria-e-projetos; nota da Central de Retificações, 10/10'
  };

  GUIA.implementacao = {
    acao: 'Revisar os trechos dos projetos',
    passos: [
      'Abra a Implementação com sua chave. A Central lê os vereditos e recupera os rascunhos da equipe.',
      'Confira a data do domingo dos vereditos e o lote de ordens.',
      'A Central busca o trecho aprovado no Regimento Interno, no Código Penal e nos sete manuais. Se uma fonte falhar, tente de novo.',
      'Confira o documento e o trecho novo. Se faltar texto ou houver correção, informe a redação aprovada. Aceite cada rascunho depois de conferir o antes e o depois.',
      'No original, aplique o trecho conferido e preserve a formatação. Só então marque "Implementada" ou "Avisei a Liderança".',
      'Registre a função no Registro de Funções em até 24 horas.'
    ],
    mudou: ['Uma proposta com Antes: «texto atual» Depois: «texto novo» prepara o rascunho se houver uma única correspondência. A Central salva o rascunho e o aceite para a equipe. O original continua sem alteração.'],
    dicas: [
      'O que mexe no Instrubot só a Liderança ou a administração do fórum altera. Avise a Liderança com uma mensagem sua.',
      'Se o autor trocou ou apagou a proposta no tópico, vale o conteúdo que está no tópico sob aquele número.',
      'No Google Sites, edite o rascunho e revise. Publicar publica o site inteiro.',
      'A marca de feito fica só neste navegador.'
    ],
    conferir: ['Prazo de 7 dias depois do veredito: uma nota de novembro teve 6. Confirme com a liderança.'],
    fonte: 'spec documentacao-ouvidoria-e-projetos; notas de 29/11 e 07/12 no rcc-brain'
  };

  GUIA.ouvidoria = {
    acao: 'Conferir ordens e postar o aviso',
    passos: [
      'Na quinta, abra a tela no fórum. Se ela não ler, copie o texto das últimas páginas do tópico da Ouvidoria e cole.',
      'Confira no tópico cada ordem que falta, ordem repetida, post sem formulário e tipo sem marca antes de cobrar.',
      'Copie o aviso com o próximo número de ordem.',
      'Poste o aviso na Ouvidoria com a formatação do último aviso e marque "Postei".',
      'Registre a função no Registro de Funções em até 24 horas.'
    ],
    mudou: ['Antes, a numeração era conferida à mão, post por post, e já passou envio repetido. Hoje a tela confere a sequência e monta o aviso.'],
    dicas: [
      'A Central lê só as três últimas páginas. Ordem que falta pode estar numa página anterior.',
      'Proposta postada direto no tópico, sem o formulário, é reprovada pela fiscalização.',
      'O formulário já saiu duas vezes com o mesmo tema. Ordem repetida pode ser envio duplo.',
      'O rótulo mudou para "Número deOrdem:". Se a contagem parecer curta, confira no tópico.'
    ],
    conferir: [
      'BBCode do aviso: a Central entrega só o texto puro.',
      'Confira com o manual da Documentação se o modelo do aviso é o mesmo dos posts recentes da Ouvidoria.'
    ],
    fonte: 'spec documentacao-ouvidoria-e-projetos; DECISIONS 13/12'
  };

  GUIA.system = {
    acao: 'Conferir erros e enviar avisos',
    passos: [
      'No seu dia (par ou ímpar, combinado com o ministro), abra a tela e escolha desde quando conferir.',
      'Confira na planilha cada erro listado do Relatório de Aulas antes de agir.',
      'Se tiver o favorito Pendentes para a Central, use Copiar para a Central no System. Cole a lista aqui e confira se os totais batem.',
      'No RCCSystem, confira cada CFC pendente: nick do instrutor, nick do aluno, curso e horário. Se bater, aprove. Se não bater, reprove.',
      'Copie o resumo do erro, monte a MP no modelo do ministério e mande à mão.',
      'Registre a função no Registro de Funções.'
    ],
    mudou: ['Pelo manual, cada CFC é conferido contra o Relatório, linha por linha. Hoje a Central lista antes os erros do Relatório (5 tipos).'],
    dicas: [
      'Quem saiu da polícia aparece como "sem dono". Confira antes de mandar a MP.',
      'Em "nick corrigido", confira se o dono é mesmo aquele.',
      'O padrão é desde ontem, e dá para voltar até 31 dias.',
      'Quem cobre a falta o ministro combina. A Central não decide.',
      'Função atrasada ou errada pode dar observação ou advertência interna.'
    ],
    conferir: [
      'Modelo da MP: o manual aponta o da Central de Notificações, e a Central ainda não tem o texto.',
      'A Central conta par ou ímpar pelo dia do mês. A meta do manual (4 ou 3 por semana) sugere o dia da semana.',
      'Justificativa: o manual dá uma por semana a quem faz 3 atualizações e duas a quem faz 4.'
    ],
    fonte: 'spec administracao-system-e-erros; DECISIONS 13/12'
  };

  GUIA.listagem = {
    acao: 'Atualizar o quadro de advertências',
    passos: [
      'No seu dia (par ou ímpar), abra a tela no fórum e veja o que veio depois da última "Atualização realizada".',
      'Aplique na listagem cada pedido de "Falta aplicar". Leia no tópico de requerimentos os de "Não deu para ler".',
      'Copie o quadro de advertências, cole na tela e acrescente no quadro as advertências que faltam.',
      'Depois de editar, toque em Atualizar e confira se "Falta aplicar" ficou vazio.',
      'Registre a função no Registro de Funções.'
    ],
    mudou: ['Antes, era abrir a listagem e o quadro e procurar nick por nick. Hoje a tela cruza os requerimentos com a listagem.'],
    dicas: [
      'A tela lê as últimas 4 páginas do tópico de requerimentos. Se o pedido for mais antigo, abra o tópico.',
      'Promoção e rebaixamento só contam como aplicados quando a listagem mostra o novo cargo.',
      'Licença conta como aplicada com o nick no spoiler de licenças. Retorno conta quando o nick sai dele.',
      'Advertência e observação vão para o quadro. Capacitação e fiscalização não mexem na listagem.'
    ],
    conferir: [
      'A escala lida não diz quem fica com o dia par e quem fica com o ímpar.',
      'Quadro de advertências copiado: a Central lê o primeiro campo de cada linha como nick.',
      'Planilhas com a macro ORGANIZAR, gerador de BBCode e edição dos três posts: só o manual da Atualização descreve.',
      'Confira no manual se é você quem posta "[INS] Atualização realizada!" com a sua sigla ao terminar.',
      'O manual da Atualização ainda cita o cargo Monitor.'
    ],
    fonte: 'spec atualizacao-listagem-e-advertencias; DECISIONS 13/12, itens 6 e 8'
  };

  GUIA.fiscalizacao = {
    acao: 'Conferir os grupos no fórum',
    passos: [
      'No dia de fiscalizar, abra a tela e confira a data "desde quando" (padrão: a fiscalização anterior).',
      'Anote quem entrou, quem mudou de cargo e quem saiu: são os nicks a olhar primeiro.',
      'Em Conferir um grupo do fórum, marque os cargos e cole a lista de membros. Confira quem falta, quem sobra e quem está de licença.',
      'Abra a Ferramenta de Fiscalização e confira o subfórum e os grupos desses nicks.',
      'Faça as remoções, as MPs e as postagens pela Ferramenta, como manda o manual.',
      'Registre a função no Registro de Funções.'
    ],
    mudou: ['Antes, só a Ferramenta de Fiscalização. Hoje a Central aponta antes quem mudou na listagem, e a conferência segue na Ferramenta.'],
    dicas: [
      'Se o tópico de requerimentos não abrir, a lista de quem saiu fica incompleta. Entradas e promoções vêm da listagem.',
      'Se as páginas lidas não chegam à data pedida, confira as saídas mais antigas no tópico.',
      'A Central não lê os grupos do fórum. Só a Ferramenta lê.',
      'A limpeza de subfórum e de emblema é feita à mão, no painel do fórum e no jogo.'
    ],
    conferir: [
      'Dias: o item 01 do manual diz domingo, segunda, quarta e sexta, e a abertura diz quartas e sábados. Até confirmar, vale o item 01.',
      'Regras de MP, BBCode, saídas e Cofre da fiscalização: só o manual da Segurança e a Ferramenta trazem.'
    ],
    fonte: 'spec seguranca-fiscalizacao; DECISIONS 13/12, item 7'
  };
  /* Topo, como no System do SSI: avatar, nick e cargo de quem está usando. Âmbar quando a conta não é reconhecida.
     O avatar sai do imager do Habbo BR pelo visual (figura) ou, sem ela, pelo nick no hotel BR; se não abrir, a inicial. */
  function mostrarQuem(u) {
    var caixa = document.getElementById('quem');
    if (!u || !u.nick) { caixa.hidden = true; return; }
    var av = document.getElementById('quem-avatar');
    av.textContent = '';
    if (u.figura || u.reconhecido) {
      var img = el('img');
      img.alt = '';
      img.src = 'https://www.habbo.com.br/habbo-imaging/avatarimage?' + (u.figura ? 'figure=' + encodeURIComponent(u.figura) : 'user=' + encodeURIComponent(u.nick)) + '&headonly=1&direction=2&head_direction=3&size=m';
      img.onerror = function () { av.textContent = u.nick.charAt(0).toUpperCase(); };
      av.appendChild(img);
    } else {
      av.textContent = u.nick.charAt(0).toUpperCase();
    }
    document.getElementById('quem-nick').textContent = u.nick;
    document.getElementById('quem-cargo').textContent = u.reconhecido ? u.cargo : 'Não reconhecida';
    caixa.classList.toggle('b-quem-alerta', !u.reconhecido);
    caixa.setAttribute('data-papel', u.papel || ''); /* o anel do avatar leva a cor do brevê do cargo */
    caixa.hidden = false;
  }

  /* Moldura (versão 1 do Lucas, 24/12): lateral no computador, topo e barra de baixo no celular. A mesma lista serve aos
     dois; no celular os ministérios vão para a folha, menos quando é um só, que fica na barra com o nome dele. */
  var CONSULTAS = ['consulta-ins', 'consulta-av', 'pontos-negativos', 'capacitadores'];

  function itemMenu(href, texto, nomeIcone, atual) {
    var li = el('li'), a = el('a', 'b-item');
    a.href = href;
    if (nomeIcone) a.appendChild(icone(nomeIcone));
    a.appendChild(el('span', 'b-item-nome', texto));
    if (atual) a.setAttribute('aria-current', atual);
    li.appendChild(a);
    return li;
  }

  function itemMinisterio(m, atual, agora, nomeIcone) {
    var li = itemMenu('#' + m.id, m.nome, nomeIcone, atual), a = li.firstChild, n = hojeDoMinisterio(m, agora);
    a.appendChild(el('span', 'b-conta' + (n ? '' : ' b-conta-zero'), String(n)));
    a.appendChild(el('span', 'b-so-leitor', n === 1 ? ' função hoje' : ' funções hoje'));
    return li;
  }

  /* Antes de haver usuário (chave, erro de carregamento) o menu nem é montado: não há o que oferecer. */
  function montarMenu(rota) {
    var nav = document.getElementById('menu'), folha = document.getElementById('folha'), naFolha = document.getElementById('folha-lista');
    var lista = ministeriosDe(estado.usuario), agora = agoraRef(), partes = rota.split('/');
    var consulta = partes[0] === 'contabilidade' && CONSULTAS.indexOf(partes[1]) >= 0;
    var atualDe = function (m) { return consulta ? '' : rota === m.id ? 'page' : partes[0] === m.id ? 'true' : ''; };
    nav.textContent = '';
    naFolha.textContent = '';
    nav.classList.toggle('b-menu-um', lista.length === 1);
    var geral = el('ul');
    geral.appendChild(itemMenu('#inicio', 'Início', 'casa', rota === 'inicio' ? 'page' : ''));
    if (lista.some(function (m) { return m.id === 'contabilidade'; }))
      geral.appendChild(itemMenu('#contabilidade/consulta-ins', 'Consultas', 'tabela', !consulta ? '' : partes[1] === 'consulta-ins' ? 'page' : 'true'));
    nav.appendChild(geral);
    if (!lista.length) return;
    nav.appendChild(el('p', 'b-menu-titulo', 'Ministérios, hoje'));
    var ul = el('ul', 'b-menu-min');
    lista.forEach(function (m) {
      ul.appendChild(itemMinisterio(m, atualDe(m), agora, lista.length === 1 ? m.icone : null));
      if (lista.length > 1) naFolha.appendChild(itemMinisterio(m, atualDe(m), agora));
    });
    nav.appendChild(ul);
    if (lista.length < 2) return;
    var abre = el('button', 'b-item b-menu-abre');
    abre.type = 'button';
    abre.setAttribute('aria-haspopup', 'dialog');
    abre.appendChild(icone('ministerios'));
    abre.appendChild(el('span', 'b-item-nome', 'Ministérios'));
    if (lista.some(function (m) { return atualDe(m); })) abre.setAttribute('aria-current', 'true');
    abre.addEventListener('click', function () { folha.showModal(); });
    nav.appendChild(abre);
    /* Toque fora (o próprio dialog) ou num item fecha; Esc e o botão Fechar são do navegador, que devolve o foco. */
    folha.onclick = function (e) { if (e.target === folha || e.target.closest('a')) folha.close(); };
  }

  /* Botão Atualizar do SSI: busca os dados de novo e diz quando terminou. Erro não apaga a tela. */
  function botaoAtualizar() {
    var b = el('button', 'b-botao-sec');
    b.type = 'button';
    b.id = 'atualizar';
    b.appendChild(icone('atualizar'));
    var rot = el('span', null, 'Atualizar');
    b.appendChild(rot);
    b.addEventListener('click', function () {
      b.disabled = true;
      b.setAttribute('aria-busy', 'true');
      rot.textContent = 'Atualizando…';
      carregar().then(function (d) {
        if (d.precisaChave) { iniciar(); return; }
        if (d.erro) throw new Error(d.erro);
        estado.dados = d;
        estado.atualizado = new Date();
        navegar();
        var novo = document.getElementById('atualizar');
        if (novo) novo.focus();
      }).catch(function (e) {
        b.disabled = false;
        b.removeAttribute('aria-busy');
        rot.textContent = 'Tentar de novo';
        b.focus();
        var aviso = document.getElementById('status-dados');
        if (aviso) { aviso.textContent = 'Não deu para atualizar: ' + e.message; aviso.className = 'b-cab-sub b-erro'; }
      });
    });
    return b;
  }

  function statusDados(cab, periodo) {
    var p = el('p', 'b-cab-sub', estado.atualizado
      ? 'Atualizado às ' + estado.atualizado.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
      : 'Dados da ' + (periodo || 'semana') + ' fechada');
    p.id = 'status-dados';
    p.setAttribute('role', 'status');
    cab.insertBefore(p, cab.querySelector('.b-cab-acoes'));
  }

  /* Um link só, para a tela de cima: menos coisa para ler que uma trilha inteira no celular. */
  function trilha(pai) {
    var nav = document.getElementById('trilha');
    nav.textContent = '';
    if (!pai) { nav.hidden = true; return; }
    var a = el('a', 'b-voltar');
    a.href = pai.href;
    a.appendChild(icone('voltar'));
    a.appendChild(el('span', null, pai.nome));
    nav.appendChild(a);
    nav.hidden = false;
  }

  /* Uma página por tela: #inicio, #escala, #<ministério>, #<ministério>/<função>. */
  function navegar() {
    if (!estado.dados) return;
    var raiz = document.getElementById('conteudo'), rota = location.hash.replace(/^#\/?/, '').split('/');
    var lista = ministeriosDe(estado.usuario);
    var m = ministerio(rota[0]), f = m && rota[1] ? m.funcoes.filter(function (x) { return x.id === rota[1]; })[0] : null;
    if (f && !f.tela) { location.replace('#' + m.id); return; }
    raiz.textContent = '';
    var voltar = null, tela = rota.join('/');
    raiz.className = '';
    if (rota[0] === 'escala') {
      telaEscala(raiz);
      voltar = { nome: 'Início', href: '#inicio' };
      document.title = 'Escala do mês · Central do Ministério';
    } else if (!m || (rota[1] && !f)) {
      telaInicio(raiz);
      tela = 'inicio';
      raiz.className = 'b-inicio';
      document.title = 'Central do Ministério';
    } else if (lista.indexOf(m) < 0) {
      cabecalho(raiz, m.nome, 'ministerio');
      var ir = botaoLink('#inicio', 'Ir para o início', 'inicio');
      raiz.appendChild(vazio('aviso', 'Fora da sua escala', 'Você não está escalado neste ministério neste mês.', ir));
      document.title = m.nome + ' · Central do Ministério';
    } else if (!f) {
      telaMinisterio(raiz, m);
      raiz.className = 'b-ministerio';
      document.title = m.nome + ' · Central do Ministério';
    } else {
      /* Tela de função (variação B, 13/12): um link de volta ao ministério e o nome da função como título, sem a faixa e
         as abas do ministério por cima; as telas irmãs (Instrutores, Avaliadores...) ficam no segmento logo abaixo. */
      voltar = { nome: m.nome, href: '#' + m.id };
      var comDados = ['ins', 'av', 'extras', 'destaques', 'bots', 'medalhas', 'ranking', 'negativos', 'medalhas-min', 'capacitadores', 'medalhas-cap', 'conferencia'].indexOf(f.tela) >= 0;
      /* Topo em uma faixa (regra 25): título, estado dos dados, Atualizar e o botão do guia. O ministério está no link de volta. */
      var guia = blocoGuia(f, m), acoes = comDados ? [botaoAtualizar()] : [];
      if (guia) acoes.push(botaoGuia(f, guia));
      var cab = cabecalho(raiz, f.nome, null, null, acoes);
      cab.classList.add('b-cab-funcao');
      if (comDados) statusDados(cab, f.tela === 'capacitadores' || f.tela === 'medalhas-cap' ? 'quinzena' : 'semana');
      if (guia) raiz.appendChild(guia);
      var sub = subAbas(m, f);
      if (sub) {
        raiz.appendChild(sub);
        /* No celular o segmento rola de lado: a tela atual fica à vista, não escondida à direita. */
        var atual = sub.querySelector('[aria-current="page"]');
        if (atual && sub.scrollWidth > sub.clientWidth) sub.scrollLeft = atual.offsetLeft - sub.offsetLeft - 8;
      }
      /* Sem a consulta da semana (o servidor não mandou), a tela diz isso em vez de quebrar pela metade. */
      if (comDados && f.tela === 'medalhas-min' && !(estado.dados && estado.dados.equipe)) raiz.appendChild(vazio('aviso', 'Sem a equipe do mês', 'O servidor não mandou a escala deste mês. Toque em Atualizar; se continuar, a escala do Ministério pode estar fora do ar.'));
      else if (comDados && f.tela !== 'capacitadores' && f.tela !== 'medalhas-cap' && !(estado.dados && estado.dados.ins && estado.dados.av)) raiz.appendChild(vazio('aviso', 'Sem a consulta da semana', 'O servidor não mandou os números desta semana. Toque em Atualizar; se continuar, avise a liderança.'));
      else {
        TELAS[f.tela](raiz);
        /* Contabilidade e Vereditos montam o Registro junto com as provas. */
        if (m.id !== 'contabilidade' && f.id !== 'conferencia' && f.id !== 'vereditos') {
          var registro = painelRegistro(f.id, {});
          if (registro) raiz.appendChild(registro);
        }
      }
      document.title = f.nome + ' · Central do Ministério';
    }
    trilha(voltar);
    montarMenu(tela);
    movimento(raiz);
    if (estado.navegou) raiz.focus();
    estado.navegou = true;
    window.scrollTo(0, 0);
  }

  /* Troca de tela (regra 10): a tela velha some rápido e a nova entra em cascata; o item atual do menu desliza até o novo.
     Sem a View Transitions do navegador ou com "reduzir movimento", troca direto. */
  window.addEventListener('hashchange', function () {
    var folha = document.getElementById('folha');
    if (folha.open) folha.close();
    if (SEM_MOVIMENTO || !document.startViewTransition) { navegar(); return; }
    document.startViewTransition(navegar);
  });

  /* Um formulário ou bloco aberto por vez (regras 28 e 31): ao abrir um, o de cima fecha e a página encurta. Se o título tocado saiu da vista, volta para ele. */
  document.addEventListener('click', function (e) {
    var titulo = e.target.closest && e.target.closest('details[name] > summary');
    if (titulo) requestAnimationFrame(function () { if (titulo.getBoundingClientRect().top < 64) titulo.scrollIntoView({ block: 'start' }); });
  });

  /* Teclado do Início (regra 23): "/" busca, setas andam nas linhas, Enter abre a primeira, Esc limpa. */
  document.addEventListener('keydown', function (e) {
    var campo = document.getElementById('busca');
    if (!campo || e.ctrlKey || e.metaKey || e.altKey || document.getElementById('folha').open) return;
    var foco = document.activeElement, noCampo = foco === campo;
    if (e.key === '/' && !noCampo && !/^(INPUT|TEXTAREA|SELECT)$/.test(foco.tagName)) {
      e.preventDefault();
      campo.focus();
      campo.select();
      return;
    }
    if (e.key === 'Escape' && noCampo) {
      e.preventDefault();
      if (!campo.value) { campo.blur(); return; }
      campo.value = '';
      campo.dispatchEvent(new Event('input'));
      return;
    }
    var linhas = Array.prototype.slice.call(document.querySelectorAll('#conteudo .b-funcao')), i = linhas.indexOf(foco);
    if (!linhas.length || (!noCampo && i < 0)) return;
    if (e.key === 'Enter' && noCampo) { e.preventDefault(); linhas[0].focus(); linhas[0].click(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    var vai = i + (e.key === 'ArrowDown' ? 1 : -1);
    if (vai < 0) campo.focus();
    else linhas[Math.min(vai, linhas.length - 1)].focus();
  });

  /* Pedido da chave pessoal: só aparece quando o servidor pede (a escrita do rascunho). A leitura abre sem chave. */
  function telaChave(raiz, recusada) {
    cabecalho(raiz, 'Sua chave da Central', 'escudo');
    var c = el('form', 'b-cartao');
    c.noValidate = true;
    c.appendChild(el('p', null, 'Os rascunhos da Documentação pedem a sua chave pessoal. Quem gera é o JokesD, que manda em privado. Cole a sua aqui: ela fica só neste navegador.'));
    if (recusada) c.appendChild(el('p', 'b-erro', 'A chave guardada não foi aceita e foi apagada. Peça uma nova ao JokesD.'));
    var rotulo = el('label', 'b-campo-texto');
    rotulo.appendChild(el('span', null, 'Chave'));
    var entrada = el('input');
    entrada.type = 'text';
    entrada.name = 'chave';
    entrada.autocomplete = 'off';
    entrada.spellcheck = false;
    entrada.setAttribute('autocapitalize', 'off');
    entrada.placeholder = '0000-0000-0000-0000-0000-0000-0000-0000';
    rotulo.appendChild(entrada);
    c.appendChild(rotulo);
    var nota = el('p', 'b-nota');
    nota.id = 'chave-nota';
    nota.setAttribute('role', 'status');
    entrada.setAttribute('aria-describedby', 'chave-nota');
    c.appendChild(nota);
    var ok = botaoComIcone('b-botao', 'certo', 'Guardar e abrir');
    ok.type = 'submit';
    c.appendChild(ok);
    c.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!guardarChave(estado.quem, entrada.value)) {
        nota.textContent = normalizarChave(entrada.value) ? 'Não deu para guardar neste navegador. Confira se ele aceita guardar dados do site.' : 'A chave tem 32 letras e números (de 0 a 9 e de a até f). Confira se copiou inteira.';
        nota.className = 'b-nota b-erro';
        entrada.setAttribute('aria-invalid', 'true');
        entrada.focus();
        return;
      }
      iniciar();
    });
    raiz.appendChild(c);
    entrada.focus();
  }

  /* Enquanto o servidor lê as planilhas (pode levar segundos): o esqueleto do Início, em vez de uma tela vazia, e um
     aviso honesto se demorar. Aos 30 segundos entra o "Tentar de novo", sem interromper a leitura: a primeira do dia passa
     de 20 e ainda pode chegar. sl-skeleton é do Shoelace; com movimento reduzido ele fica parado. Devolve quem para os avisos. */
  function esqueleto(raiz) {
    var c = el('div', 'b-esqueleto');
    c.setAttribute('aria-hidden', 'true');
    [['b-esq-curto'], ['b-esq-titulo'], ['b-esq-bloco'], ['b-esq-linha'], ['b-esq-linha'], ['b-esq-linha']].forEach(function (cl) {
      var s = el('sl-skeleton', cl[0]);
      s.setAttribute('effect', matchMedia('(prefers-reduced-motion: reduce)').matches ? 'none' : 'sheen');
      c.appendChild(s);
    });
    var aviso = el('p', 'b-vazio', 'Lendo as planilhas da semana…');
    aviso.setAttribute('role', 'status');
    raiz.appendChild(aviso);
    raiz.appendChild(c);
    var demora = setTimeout(function () { aviso.textContent = 'Ainda lendo as planilhas. Na primeira vez do dia pode passar de 20 segundos.'; }, 8000);
    var semSaida = setTimeout(function () {
      aviso.textContent = 'O servidor ainda não respondeu. Você pode esperar mais um pouco ou tentar de novo.';
      aviso.after(botaoTentar());
    }, 30000);
    return function () { clearTimeout(demora); clearTimeout(semSaida); };
  }

  function botaoTentar() {
    var b = botaoComIcone('b-botao', 'atualizar', 'Tentar de novo');
    b.type = 'button';
    /* O botão some no clique: sem isto, quem usa teclado perde o lugar. */
    b.addEventListener('click', function () { iniciar(); document.getElementById('conteudo').focus(); });
    return b;
  }

  /* Só leitura: repetir não grava nada. Abre com a primeira resposta boa, de qualquer tentativa; daí em diante, as que
     faltam não trocam a tela. Erro e pedido de chave só valem os da última tentativa. */
  var tentativa = 0, aberta = 0;
  function iniciar() {
    var raiz = document.getElementById('conteudo'), vez = ++tentativa;
    raiz.textContent = '';
    var pararAvisos = esqueleto(raiz);
    carregar().then(function (d) {
      pararAvisos();
      if (vez <= aberta || (vez !== tentativa && (d.precisaChave || d.erro))) return;
      if (d.precisaChave) {
        raiz.textContent = '';
        telaChave(raiz, d.chaveRecusada);
        document.title = 'Sua chave · Central do Ministério';
        return;
      }
      if (d.erro) throw new Error(d.erro);
      /* Boa, mas de uma tentativa anterior: passa a valer como a última, para um erro ao desenhar também aparecer. */
      if (vez !== tentativa) { vez = tentativa; raiz.focus(); }
      estado.dados = d;
      estado.usuario = d.usuario;
      document.getElementById('aviso-exemplo').hidden = !d.exemplo;
      mostrarQuem(d.usuario);
      navegar();
      aberta = tentativa;
    }).catch(function (e) {
      pararAvisos();
      if (vez <= aberta || vez !== tentativa) return;
      raiz.textContent = '';
      cabecalho(raiz, 'Não deu para abrir a Central', 'aviso');
      var de = botaoTentar();
      var cartao = vazio('aviso', 'Erro ao carregar', e.message.replace(/\.\s*$/, '') + '. Se continuar, avise a liderança com esta mensagem.', de);
      cartao.setAttribute('role', 'alert');
      raiz.appendChild(cartao);
      de.focus();
    });
  }

  iniciar();
})();
