/* Converte "6.500,00", "6.500", "6500" ou "6500.50" em número.
   Vazio devolve null; texto que não é um valor devolve NaN. */
window.hiperValor = function (t) {
  t = String(t == null ? "" : t).replace(/R\$|\s/g, "");
  if (!t) return null;
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  else if (t.indexOf(",") > -1) t = t.replace(/\./g, "").replace(",", ".");
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
};

(function () {
  "use strict";
  var WA = "552732235977";
  var raiz = document.body.getAttribute("data-raiz") || "";
  // Mapas e vídeos incorporados só carregam no domínio oficial / Cloudflare / teste local.
  var EMBED_OK = /(^|\.)hipercontabil\.com\.br$|\.pages\.dev$|\.workers\.dev$|^localhost$|^127\.0\.0\.1$/.test(location.hostname);

  var ICO = {
    play: '<svg class="ico" viewBox="0 0 24 24"><polygon points="7 4 20 12 7 20 7 4"/></svg>',
    down: '<svg class="ico" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>',
    x: '<svg class="ico" viewBox="0 0 24 24"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>'
  };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* ---------- Menu ---------- */
  var menuBtn = document.querySelector(".menu-btn");
  if (menuBtn) {
    var icoMenu = menuBtn.innerHTML;
    var cabecalho = document.querySelector(".site-header");
    var alternarMenu = function (abrir) {
      document.body.classList.toggle("menu-aberto", abrir);
      menuBtn.setAttribute("aria-expanded", abrir ? "true" : "false");
      menuBtn.setAttribute("aria-label", abrir ? "Fechar menu" : "Abrir menu");
      menuBtn.innerHTML = abrir ? ICO.x.replace('class="ico"', 'class="ico" aria-hidden="true"') : icoMenu;
      // o menu começa logo abaixo do cabeçalho, mesmo com a barra superior visível
      if (abrir) document.documentElement.style.setProperty("--menu-topo", Math.max(0, Math.round(cabecalho.getBoundingClientRect().bottom)) + "px");
    };
    menuBtn.addEventListener("click", function () { alternarMenu(!document.body.classList.contains("menu-aberto")); });
    document.querySelectorAll(".nav a").forEach(function (l) { l.addEventListener("click", function () { alternarMenu(false); }); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && document.body.classList.contains("menu-aberto")) { alternarMenu(false); menuBtn.focus(); }
    });
    window.matchMedia("(min-width: 1061px)").addEventListener("change", function (m) { if (m.matches) alternarMenu(false); });
  }

  /* ---------- Foto que não carregou: mostra um fundo no lugar ---------- */
  document.querySelectorAll(".foto img").forEach(function (im) {
    var falhou = function () { im.parentNode.classList.add("sem-foto"); im.remove(); };
    if (im.complete && im.src && !im.naturalWidth && im.loading !== "lazy") falhou(); else im.addEventListener("error", falhou);
  });

  /* ---------- Voltar ao topo ---------- */
  var topo = document.createElement("button");
  topo.type = "button"; topo.className = "topo-flutuante"; topo.hidden = true;
  topo.setAttribute("aria-label", "Voltar ao topo"); topo.title = "Voltar ao topo";
  topo.innerHTML = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>';
  topo.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  });
  document.body.appendChild(topo);
  // na página inicial, o WhatsApp flutuante só aparece ao rolar: no topo ele cobriria os segmentos
  // (o cabeçalho já tem o botão "Fale no WhatsApp")
  var verTopo = function () {
    topo.hidden = window.scrollY < 300;
    document.body.classList.toggle("rolou", window.scrollY >= 120);
  };
  window.addEventListener("scroll", verTopo, { passive: true }); verTopo();

  var sol = document.querySelector(".nav-sol");
  if (sol) {
    var solBtn = sol.querySelector("button");
    solBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      var a = sol.classList.toggle("aberto");
      solBtn.setAttribute("aria-expanded", a ? "true" : "false");
    });
    document.addEventListener("click", function (e) { if (!sol.contains(e.target)) { sol.classList.remove("aberto"); solBtn.setAttribute("aria-expanded", "false"); } });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { sol.classList.remove("aberto"); solBtn.setAttribute("aria-expanded", "false"); } });
    if (window.matchMedia("(hover: hover) and (min-width: 1061px)").matches) {
      var t;
      sol.addEventListener("mouseenter", function () { clearTimeout(t); sol.classList.add("aberto"); solBtn.setAttribute("aria-expanded", "true"); });
      sol.addEventListener("mouseleave", function () { t = setTimeout(function () { sol.classList.remove("aberto"); solBtn.setAttribute("aria-expanded", "false"); }, 180); });
    }
  }

  /* ---------- Mapa ---------- */
  document.querySelectorAll(".mapa[data-embed]").forEach(function (m) {
    if (!EMBED_OK) return;
    var f = document.createElement("iframe");
    f.src = m.getAttribute("data-embed");
    f.title = "Mapa de localização da Hiper Contábil";
    f.loading = "lazy";
    f.referrerPolicy = "no-referrer-when-downgrade";
    f.allowFullscreen = true;
    m.appendChild(f);
  });

  /* ---------- Mídias (vídeos do Instagram) ---------- */
  var C = window.HIPER_CONTEUDO || { videos: [], modelos: [] };
  var LISTA = [];
  var ICO_IG = '<svg class="ico" viewBox="0 0 24 24"><rect width="20" height="20" x="2" y="2" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg>';

  function ytId(u) { var m = String(u).match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/); return m ? m[1] : null; }
  function igEmbed(u) { var m = String(u).match(/instagram\.com\/(p|reel|tv)\/([\w-]+)/); return m ? "https://www.instagram.com/" + m[1] + "/" + m[2] + "/embed" : null; }

  // Classifica o vídeo pelo texto da legenda (para os filtros)
  function categoria(txt) {
    var t = String(txt || "").toLowerCase();
    if (/isen[çc][ãa]o|mol[ée]stia|doen[çc]a grave|aposentad/.test(t)) return "Isenção de IR";
    if (/reforma tribut|ibs|cbs/.test(t)) return "Reforma Tributária";
    if (/sa[úu]de|m[ée]dic|cl[íi]nica|dentist|psic[óo]log/.test(t)) return "Saúde";
    if (/sal[ãa]o|beleza|est[ée]tica/.test(t)) return "Beleza";
    if (/holding|patrim[ôo]n|sucess/.test(t)) return "Holding";
    if (/simples nacional|mei|fator r/.test(t)) return "Simples Nacional";
    if (/imposto de renda|irpf|declara[çc]/.test(t)) return "Imposto de Renda";
    if (/equipe|escrit[óo]rio|hiper/.test(t)) return "Institucional";
    return "Dicas";
  }

  function infoVideo(v) {
    var tipo = v.tipo, src = null, vertical = false, capa = v.capa ? (/^(https?:|\/)/.test(v.capa) ? v.capa : raiz + v.capa) : null;
    if (tipo === "ig") { src = v.video; vertical = true; }
    else if (tipo === "youtube") { var id = ytId(v.url); if (id) { src = "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&rel=0"; vertical = /shorts\//.test(v.url); if (!capa && EMBED_OK) capa = "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg"; } }
    else if (tipo === "instagram") { src = igEmbed(v.url); vertical = true; }
    else if (tipo === "arquivo") { src = raiz + v.url; vertical = !!v.vertical; }
    if (tipo === "ig" && !src) src = igEmbed(v.url);
    // sempre toca no player do site, em qualquer endereço; o Instagram fica só como link opcional
    var inline = !!src;
    return { src: src, vertical: vertical, capa: capa, inline: inline };
  }

  function cardVideo(v, i) {
    var inf = infoVideo(v);
    var capa = '<div class="capa' + (inf.capa ? " tem-img" : "") + '">' + (inf.capa ? '<img src="' + esc(inf.capa) + '" alt="" loading="lazy">' : "") +
      '<span class="play" aria-hidden="true">' + ICO.play + '</span>' + (inf.capa ? "" : '<span class="capa-tit">' + esc(v.titulo) + "</span>") + "</div>";
    var meta = '<div class="meta"><span class="tag">' + esc(v.categoria || "Vídeo") + "</span>" + (v.data ? "<span>" + esc(v.data) + "</span>" : "") + "</div>";
    var corpo = capa + meta + "<h3>" + esc(v.titulo) + "</h3>";
    var principal = inf.inline
      ? '<button type="button" class="video" data-i="' + i + '">' + corpo + "</button>"
      : '<a class="video" href="' + esc(v.url) + '" target="_blank" rel="noopener">' + corpo + "</a>";
    var ig = /instagram\.com/.test(v.url || "") ? '<a class="link-ig" href="' + esc(v.url) + '" target="_blank" rel="noopener">' + ICO_IG + "Ver no Instagram</a>" : "";
    return '<div class="video-item">' + principal + ig + "</div>";
  }

  function abrirModal(v) {
    var inf = infoVideo(v);
    var m = document.createElement("div");
    m.className = "modal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.setAttribute("aria-label", v.titulo);
    var quadro = function (src) { return '<iframe src="' + esc(src) + '" title="' + esc(v.titulo) + '" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>'; };
    var midia = (v.tipo === "arquivo" || (v.tipo === "ig" && v.video))
      ? '<video src="' + esc(inf.src) + '"' + (inf.capa ? ' poster="' + esc(inf.capa) + '"' : "") + ' controls autoplay playsinline></video>'
      : quadro(inf.src);
    var rodape = /instagram\.com/.test(v.url || "") ? '<a class="modal-ig" href="' + esc(v.url) + '" target="_blank" rel="noopener">' + ICO_IG + "Ver no Instagram, curtir e comentar</a>" : "";
    m.innerHTML = '<div class="modal-caixa' + (inf.vertical ? " vertical" : "") + '"><button class="modal-fechar" type="button" aria-label="Fechar">' + ICO.x + '</button><div class="modal-midia">' + midia + "</div>" + rodape + "</div>";
    function fechar() { m.remove(); document.removeEventListener("keydown", tecla); }
    function tecla(e) { if (e.key === "Escape") fechar(); }
    m.addEventListener("click", function (e) { if (e.target === m || e.target.closest(".modal-fechar")) fechar(); });
    document.addEventListener("keydown", tecla);
    document.body.appendChild(m);
    // endereços de vídeo do Instagram expiram: nesse caso usa o player do próprio Instagram
    var vid = m.querySelector("video");
    if (vid && igEmbed(v.url)) vid.addEventListener("error", function () { m.querySelector(".modal-midia").innerHTML = quadro(igEmbed(v.url)); });
    m.querySelector(".modal-fechar").focus();
  }

  function montarVideos(alvo, lista) {
    alvo.innerHTML = lista.length ? lista.map(function (v) { return cardVideo(v, LISTA.indexOf(v)); }).join("") : '<p class="nota">Em breve, novos vídeos por aqui.</p>';
    alvo.querySelectorAll("button.video").forEach(function (b) { b.addEventListener("click", function () { abrirModal(LISTA[+b.getAttribute("data-i")]); }); });
    alvo.querySelectorAll(".capa img").forEach(function (im) {
      im.addEventListener("error", function () { // capa expirada: mostra o título sobre o fundo da marca
        var c = im.parentNode; c.classList.remove("tem-img"); im.remove();
        var s = document.createElement("span"); s.className = "capa-tit"; s.textContent = c.parentNode.querySelector("h3").textContent; c.appendChild(s);
      });
    });
  }

  var POR_VEZ = 12;
  function iniciarVideos(lista, destaques) {
    LISTA = lista;
    var vHome = document.getElementById("videos-destaque");
    if (vHome) montarVideos(vHome, (destaques && destaques.length ? destaques : LISTA).slice(0, 6));
    var vTodos = document.getElementById("videos-todos");
    if (vTodos) {
      var filtros = document.getElementById("filtros-videos"), mais = document.getElementById("mais-videos");
      var atual = LISTA, limite = POR_VEZ;
      var mostrar = function () {
        montarVideos(vTodos, atual.slice(0, limite));
        if (mais) { mais.hidden = atual.length <= limite; mais.firstElementChild.textContent = "Carregar mais vídeos (" + (atual.length - limite) + " restantes)"; }
      };
      if (mais) mais.firstElementChild.onclick = function () { limite += POR_VEZ; mostrar(); };
      var cats = ["Todos"].concat(LISTA.map(function (v) { return v.categoria; }).filter(function (c, i, a) { return c && a.indexOf(c) === i; }));
      filtros.innerHTML = cats.length > 2 ? cats.map(function (c, i) { return '<button type="button" class="filtro" aria-pressed="' + (i === 0) + '">' + esc(c) + "</button>"; }).join("") : "";
      filtros.onclick = function (e) {
        var b = e.target.closest(".filtro"); if (!b) return;
        filtros.querySelectorAll(".filtro").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        var c = b.textContent;
        atual = c === "Todos" ? LISTA : LISTA.filter(function (v) { return v.categoria === c; });
        limite = POR_VEZ; mostrar();
      };
      mostrar();
    }
  }

  /* ---------- Conteúdo do painel: vídeos e publicações ----------
     A lista de conteudo.js aparece na hora; o que estiver no painel a substitui. */
  function dataBR(d) { return /^\d{4}-\d{2}-\d{2}$/.test(d || "") ? d.split("-").reverse().join("/") : ""; }
  iniciarVideos(C.videos.map(function (v) { return Object.assign({}, v, { categoria: v.categoria || categoria(v.titulo), data: dataBR(v.data) || v.data }); }));
  var secBlog = document.getElementById("blog-destaque-sec");
  if (secBlog || document.getElementById("videos-destaque") || document.getElementById("videos-todos")) {
    fetch(window.HIPER_API || "/api/conteudo", { headers: { "Accept": "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d) return;
        if (d.videos && d.videos.length) {
          var lista = d.videos.map(function (v) {
            return { titulo: v.titulo, categoria: categoria(v.titulo + " " + v.descricao), tipo: "ig", video: v.video, capa: v.capa, url: v.url, data: dataBR(v.data), destaque: !!v.destaque };
          });
          iniciarVideos(lista, lista.filter(function (v) { return v.destaque; }));
        }
        if (secBlog && d.posts && d.posts.length) {
          document.getElementById("blog-destaque").innerHTML = d.posts.slice(0, 3).map(function (p) {
            var url = "/blog/" + encodeURIComponent(p.slug);
            return '<article class="post-card">' + (p.capa ? '<img src="' + esc(p.capa) + '" alt="" loading="lazy">' : "") +
              '<div><div class="post-meta"><span class="tag">' + esc(p.categoria) + "</span><time>" + dataBR(p.data) + "</time></div><h3><a href=\"" + url + '">' + esc(p.titulo) + "</a></h3><p>" + esc(p.resumo) + '</p><a class="link-seta" href="' + url + '">Ler publicação</a></div></article>';
          }).join("");
          secBlog.hidden = false;
        }
      })
      .catch(function () {});
  }

  /* ---------- Blog: busca e filtro ---------- */
  var listaBlog = document.getElementById("blog-lista");
  if (listaBlog) {
    var semAcento = function (s) { return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); };
    var buscaB = document.getElementById("blog-busca"), filtB = document.getElementById("blog-filtros"), vazio = document.getElementById("blog-vazio"), catB = "Todas";
    var filtrar = function () {
      var q = semAcento(buscaB.value), n = 0;
      listaBlog.querySelectorAll(".post-card").forEach(function (c) {
        var ok = (catB === "Todas" || c.getAttribute("data-categoria") === catB) && semAcento(c.getAttribute("data-busca") || c.textContent).indexOf(q) > -1;
        c.hidden = !ok; if (ok) n++;
      });
      vazio.hidden = n > 0;
    };
    buscaB.addEventListener("input", filtrar);
    filtB.addEventListener("click", function (e) {
      var b = e.target.closest(".filtro"); if (!b) return;
      filtB.querySelectorAll(".filtro").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      catB = b.textContent; filtrar();
    });
  }

  /* ---------- Modelos de documentos ---------- */
  function itemDoc(d) {
    var f = String(d.formato || "DOCX").toUpperCase();
    return '<div class="doc"><span class="fmt ' + f.toLowerCase() + '">' + esc(f) + '</span><div><h3>' + esc(d.titulo) + "</h3><p>" + esc(d.descricao || "") + "</p></div>" +
      '<a class="btn btn-contorno btn-peq" href="' + esc(raiz + d.arquivo) + '" download>' + ICO.down + "Baixar</a></div>";
  }
  var dHome = document.getElementById("modelos-destaque");
  if (dHome) dHome.innerHTML = C.modelos.slice(0, 4).map(itemDoc).join("");

  var dTodos = document.getElementById("modelos-todos");
  if (dTodos) {
    var busca = document.getElementById("busca-modelos");
    var fm = document.getElementById("filtros-modelos");
    var catsM = ["Todos"].concat(C.modelos.map(function (d) { return d.categoria; }).filter(function (c, i, a) { return c && a.indexOf(c) === i; }));
    var catAtual = "Todos";
    fm.innerHTML = catsM.map(function (c, i) { return '<button type="button" class="filtro" aria-pressed="' + (i === 0) + '">' + esc(c) + "</button>"; }).join("");
    function render() {
      var q = (busca.value || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
      var l = C.modelos.filter(function (d) {
        var txt = (d.titulo + " " + d.descricao + " " + d.categoria).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
        return (catAtual === "Todos" || d.categoria === catAtual) && txt.indexOf(q) > -1;
      });
      dTodos.innerHTML = l.length ? l.map(itemDoc).join("") : '<p class="nota">Nenhum modelo encontrado. Peça o documento que você precisa pelo WhatsApp.</p>';
    }
    fm.addEventListener("click", function (e) {
      var b = e.target.closest(".filtro"); if (!b) return;
      catAtual = b.textContent;
      fm.querySelectorAll(".filtro").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      render();
    });
    busca.addEventListener("input", render);
    render();
  }

  /* ---------- Formulário -> WhatsApp ---------- */
  var form = document.getElementById("form-wa");
  if (form) {
    var link = document.getElementById("enviar-wa");
    function atualiza() {
      var g = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; };
      var txt = "Olá! Vim pelo site da Hiper Contábil.\n" +
        (g("f-nome") ? "Nome: " + g("f-nome") + "\n" : "") +
        (g("f-tel") ? "Telefone: " + g("f-tel") + "\n" : "") +
        (g("f-assunto") ? "Assunto: " + g("f-assunto") + "\n" : "") +
        (g("f-msg") ? "\n" + g("f-msg") : "");
      link.href = "https://wa.me/" + WA + "?text=" + encodeURIComponent(txt);
    }
    form.addEventListener("input", atualiza);
    form.addEventListener("change", atualiza);
    form.addEventListener("submit", function (e) { e.preventDefault(); atualiza(); link.click(); });
    atualiza();
  }

  /* ---------- Copiar ---------- */
  document.querySelectorAll("[data-copiar]").forEach(function (b) {
    b.addEventListener("click", function () {
      var v = b.getAttribute("data-copiar"), orig = b.textContent;
      var ok = function () { b.textContent = "Copiado"; setTimeout(function () { b.textContent = orig; }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(v).then(ok, function () {});
    });
  });

  var ano = document.getElementById("ano"); if (ano) ano.textContent = new Date().getFullYear();
})();

/* ===================== Simulador de restituição de IR ===================== */
(function () {
  var sim = document.getElementById("sim");
  if (!sim) return;
  var EMBED_OK = /(^|\.)hipercontabil\.com\.br$|\.pages\.dev$|\.workers\.dev$/.test(location.hostname);
  var WA = "552732235977";
  var hoje = new Date(), anoAtual = hoje.getFullYear();
  var brl = function (v) { return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }); };

  ["s-inicio", "s-diag"].forEach(function (id) {
    var sel = document.getElementById(id), h = '<option value="">Selecione o ano</option>';
    for (var y = anoAtual; y >= 2000; y--) h += '<option value="' + y + '">' + (y === 2000 ? "2000 ou antes" : y) + "</option>";
    sel.innerHTML = h;
  });

  // Tabela mensal do IR (vigente desde maio/2025) com desconto simplificado mensal.
  function irEstimado(bruto, mais65, ano) {
    var base = bruto - (mais65 ? 1903.98 : 0) - 607.20, ir;
    if (base <= 2428.80) ir = 0;
    else if (base <= 2826.65) ir = base * 0.075 - 182.16;
    else if (base <= 3751.05) ir = base * 0.15 - 394.16;
    else if (base <= 4664.68) ir = base * 0.225 - 675.49;
    else ir = base * 0.275 - 908.73;
    if (ano >= 2026) { // redução da Lei 15.270/2025
      if (bruto <= 5000) ir = 0;
      else if (bruto <= 7350) ir -= Math.max(0, 978.62 - 0.133145 * bruto);
    }
    return Math.max(0, ir);
  }

  var dados = null;
  function mostra(n) {
    sim.querySelectorAll(".sim-passo").forEach(function (el) { el.hidden = el.getAttribute("data-passo") !== String(n); });
    sim.querySelectorAll(".sim-etapas li").forEach(function (li) { var e = +li.getAttribute("data-e"); li.className = e === n ? "ativa" : (e < n ? "feita" : ""); });
    var alvo = document.getElementById("simulador"); if (alvo && alvo.getBoundingClientRect().top < 0) alvo.scrollIntoView({ behavior: "smooth" });
  }
  function erro(id, msg) { var e = document.getElementById(id); e.textContent = msg; e.hidden = !msg; }
  sim.querySelectorAll("[data-voltar]").forEach(function (b) { b.addEventListener("click", function () { mostra(+b.getAttribute("data-voltar")); }); });

  document.getElementById("sim-1").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var bruto = window.hiperValor(document.getElementById("s-bruto").value);
    var irInf = window.hiperValor(document.getElementById("s-ir").value);
    var ini = +document.getElementById("s-inicio").value, diag = +document.getElementById("s-diag").value;
    var mais65 = document.getElementById("s-65s").checked;
    if (!(bruto > 0) || bruto > 1000000) return erro("sim-erro-1", "Informe um valor bruto mensal válido, por exemplo 6.500,00 (até R$ 1.000.000).");
    if (irInf !== null && !(irInf >= 0 && irInf <= bruto)) return erro("sim-erro-1", "Informe um IR mensal válido, entre zero e o valor bruto do benefício, ou deixe em branco.");
    if (!(ini >= 2000 && ini <= anoAtual) || !(diag >= 2000 && diag <= anoAtual)) return erro("sim-erro-1", "Selecione o ano de início do benefício e o ano do diagnóstico.");
    erro("sim-erro-1", "");
    // período: do maior entre início do benefício, diagnóstico e 60 meses atrás, até o mês anterior
    var fim = anoAtual * 12 + hoje.getMonth() - 1;
    var inicio = Math.max(ini * 12, diag * 12, fim - 59);
    var total = 0, meses = 0, trezes = 0;
    for (var m = inicio; m <= fim; m++) {
      var ano = Math.floor(m / 12), mes = m % 12;
      var ir = irInf !== null ? irInf : irEstimado(bruto, mais65, ano);
      total += ir; meses++;
      if (mes === 11) { total += ir; trezes++; }
    }
    var irAtual = irInf !== null ? irInf : irEstimado(bruto, mais65, anoAtual);
    var fmt = function (m) { return String(m % 12 + 1).padStart(2, "0") + "/" + Math.floor(m / 12); };
    dados = {
      tipo: document.getElementById("s-tipo").value, bruto: bruto, irInformado: irInf, mais65: mais65, inicioBeneficio: ini, diagnostico: diag,
      total: Math.max(0, total), anual: irAtual * 13, mensal: irAtual, meses: meses, trezes: trezes,
      periodo: meses > 0 ? fmt(inicio) + " a " + fmt(fim) : "—", estimado: irInf === null
    };
    mostra(2);
  });

  document.getElementById("sim-2").addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (!dados) return mostra(1);
    var nome = document.getElementById("s-nome").value.trim(), whats = document.getElementById("s-whats").value.trim(),
        email = document.getElementById("s-email").value.trim(), cidade = document.getElementById("s-cidade").value.trim();
    var nDig = whats.replace(/\D/g, "").length;
    if (nome.length < 2) return erro("sim-erro-2", "Informe seu nome completo.");
    if (nDig < 10 || nDig > 13) return erro("sim-erro-2", "Informe um WhatsApp com DDD.");
    erro("sim-erro-2", "");
    var cfg = window.HIPER_FORMS || {};
    var aviso = document.getElementById("r-aviso"); aviso.hidden = true;
    if (EMBED_OK && cfg.email) {
      var falhou = function () {
        aviso.textContent = "Não conseguimos registrar seu contato automaticamente. Toque no botão abaixo para falar com a Hiper pelo WhatsApp.";
        aviso.hidden = false;
      };
      try {
        fetch("https://formsubmit.co/ajax/" + cfg.email, {
          method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify({
            _subject: "Simulação de isenção de IR — " + nome, _template: "table",
            Nome: nome, WhatsApp: whats, "E-mail": email, Cidade: cidade,
            "Tipo de rendimento": dados.tipo, "Valor bruto mensal": brl(dados.bruto),
            "IR mensal informado": dados.irInformado !== null ? brl(dados.irInformado) : "não informado (estimado)",
            "65 anos ou mais": dados.mais65 ? "Sim" : "Não", "Recebe desde": dados.inicioBeneficio, "Ano do diagnóstico": dados.diagnostico,
            "Restituição estimada": brl(dados.total), "Período considerado": dados.periodo, "Economia anual estimada": brl(dados.anual)
          })
        }).then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) { if (!d || String(d.success) !== "true") falhou(); })
          .catch(falhou);
      } catch (e) { falhou(); }
    }
    document.getElementById("r-total").textContent = brl(dados.total);
    document.getElementById("r-ano").textContent = brl(dados.anual);
    document.getElementById("r-mes").textContent = brl(dados.mensal);
    document.getElementById("r-detalhe").textContent = dados.meses > 0
      ? "Considerando " + dados.meses + " meses (" + dados.periodo + ")" + (dados.trezes ? " e " + dados.trezes + (dados.trezes > 1 ? " décimos terceiros" : " décimo terceiro") : "") + (dados.estimado ? ", com o IR estimado pela tabela." : ", com o IR mensal que você informou.")
      : "O período informado ainda não tem meses completos para recuperar, mas a isenção vale a partir do diagnóstico.";
    if (dados.total === 0 && dados.meses > 0) document.getElementById("r-detalhe").textContent += " Pela tabela, o seu benefício pode não ter tido IR descontado. Se houve desconto no extrato, informe o valor e simule de novo.";
    var txt = "Olá! Sou " + nome + " e fiz a simulação de isenção de IR no site. Restituição estimada: " + brl(dados.total) + " (" + dados.periodo + "). Gostaria que a Hiper analisasse o meu caso.";
    document.getElementById("r-wa").href = "https://wa.me/" + WA + "?text=" + encodeURIComponent(txt);
    mostra(3);
  });
})();

/* ===================== Calculadora do Salão-Parceiro ===================== */
(function () {
  var c = document.getElementById("sp-calc"); if (!c) return;
  var fat = document.getElementById("sp-fat"), cota = document.getElementById("sp-cota");
  var brl = function (v) { return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }); };
  function calc() {
    var f = window.hiperValor(fat.value) || 0, p = +cota.value;
    document.getElementById("sp-cota-v").textContent = p + "%";
    document.getElementById("sp-b1").style.width = p + "%"; document.getElementById("sp-b2").style.width = (100 - p) + "%";
    document.getElementById("sp-r1").textContent = brl(f * p / 100);
    document.getElementById("sp-r2").textContent = brl(f * (100 - p) / 100);
    document.getElementById("sp-r3").textContent = brl(f * (100 - p) / 100 * 12);
  }
  fat.addEventListener("input", calc); cota.addEventListener("input", calc); calc();
})();

/* ===================== Currículo (prévia fora do domínio) ===================== */
(function () {
  var f = document.getElementById("form-cv"); if (!f) return;
  var cfg = window.HIPER_FORMS || {}; if (cfg.email) f.action = "https://formsubmit.co/" + cfg.email;
  var prox = f.querySelector('[name="_next"]'); if (prox && location.protocol === "https:") prox.value = location.origin + "/obrigado";
  if (/(^|\.)hipercontabil\.com\.br$|\.pages\.dev$|\.workers\.dev$/.test(location.hostname)) return;
  f.addEventListener("submit", function (e) {
    e.preventDefault();
    var a = document.getElementById("cv-aviso");
    a.textContent = "Prévia: no site publicado, o currículo será enviado por e-mail para a Hiper."; a.hidden = false;
  });
})();

/* ===================== Calculadora do Fator R ===================== */
(function () {
  var c = document.getElementById("fr-calc"); if (!c) return;
  var num = function (t) { return window.hiperValor(t) || 0; };
  var brl = function (v) { return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }); };
  function calc() {
    var r = num(document.getElementById("fr-rec").value), f = num(document.getElementById("fr-folha").value);
    var pct = r > 0 ? f / r : 0, ok = pct >= 0.28;
    document.getElementById("fr-pct").textContent = (pct * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%";
    document.getElementById("fr-anexo").textContent = r > 0 ? (ok ? "Anexo III" : "Anexo V") : "—";
    document.getElementById("fr-barra").style.width = Math.min(100, pct * 100) + "%";
    c.querySelector(".fr-medidor").classList.toggle("ok", ok);
    var falta = (0.28 * r - f) / 12;
    document.getElementById("fr-msg").textContent = r <= 0 ? "Informe o faturamento." : ok
      ? "Com esse Fator R, as atividades sujeitas ao Fator R são tributadas pelo Anexo III, com alíquotas menores."
      : "Faltam cerca de " + brl(falta) + " por mês em folha ou pró-labore para chegar a 28%. Vale avaliar se o aumento compensa com a economia de imposto.";
  }
  c.addEventListener("input", calc); calc();
})();
