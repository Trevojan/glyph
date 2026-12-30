/* Glyph engine — interface layer.
   Parsing, [logic], the XML emitter and the vocabulary all live in
   glyph-parser.js; the rule and template stores in glyph-data.js; the mould
   data in glyph-moulds.js. What is left here is only the app. */

import { zipStore } from "./glyph-zip.js";
import { mountPlane, frontOf, withPositions } from "./glyph-plane.js";
import { mountSeries } from "./glyph-series.js";
import { mountNav } from "./glyph-nav.js";
import { mountProfiles, profilesIn, keyOf } from "./glyph-profile.js";
import { mountPackages, asTemplates } from "./glyph-packages.js";
import { apply as editTree, admits as linkAdmits, WRITES } from "./glyph-edit.js";

(function () {
  "use strict";

  /* ======================================================
     1. NÚCLEO — carregado de glyph-parser.js

     Vocabulário, lexer, bloco [logic], parser e emissor XML moravam aqui
     dentro até a v1.8, em cópia divergente da do módulo standalone: só esta
     sabia emitir XML, só a outra rodava fora do navegador. Desde a v1.0.9 há
     uma implementação só, e este arquivo é consumidor dela.
     ====================================================== */

  var Core = (typeof GlyphCore !== "undefined") ? GlyphCore : null;
  if (!Core) {
    document.body.innerHTML =
      '<p style="font:14px ui-monospace,monospace;padding:2rem;line-height:1.6">' +
      '<strong>O motor não respondeu.</strong><br>' +
      'A página responde pelo motor do app. Abra o Glyph pelo menu Iniciar, ou rode <code>glyph --serve</code>.</p>';
    return;
  }

  var CATS = Core.CATS, INSTR = Core.INSTR, ALIAS = Core.ALIAS, ALIAS_OF = Core.ALIAS_OF,
      STRUCT = Core.STRUCT, META = Core.META, MODE = Core.MODE, EMO = Core.EMO,
      SESSION = Core.SESSION, FRAMES = Core.FRAMES, EDITORIAL_ONLY = Core.EDITORIAL_ONLY,
      PTBR = Core.PTBR, CAT_OF = Core.CAT_OF, LOGIC_OPS = Core.LOGIC_OPS, PUNCT = Core.PUNCT;

  /* os ícones (EMS-003 ORD-0002): o sprite e a tabela que o glyph-icons gera
     do conjunto entregue, postos na página uma vez. Cada comando ganha um
     ladrilho, o ícone dele ou o reserva; as cores vêm dos tokens --gi-* do
     glyph-engine.css, nunca do arquivo. Ausentes, a página segue sem eles. */
  var Icons = (typeof GlyphIcons !== "undefined") ? GlyphIcons : null;
  if (Icons && !document.getElementById("gi-sprite")) document.body.insertAdjacentHTML("afterbegin", Icons.sprite);
  function tile(cmd) {
    if (!Icons) return "";
    var stem = Icons.icons[cmd];
    return '<svg class="gi' + (stem ? "" : " gi-none") + '" viewBox="0 0 ' + Icons.tile.join(" ") +
      '" aria-hidden="true" focusable="false"><use href="#gi-' + (stem || "fallback") + '"/></svg>';
  }

  /* o plano (EMS-003 ORD-0004): a vista 2D só de leitura, numa superfície
     própria ao lado da fonte (V7 b), desenhada do grafo do envelope `full`.
     Só desenha com o cartão aberto e na tela: o envelope inteiro e o grafo
     custam, e um cartão que ninguém vê não pede nenhum dos dois. */
  var plane = null, lastRes = null, lastEnv = null;
  /* a edição pelos links (EMS-003 ORD-0005): cada operação edita a árvore, o
     fromAST escreve a fonte e o motor a lê de novo; desfazer devolve os bytes
     que a fonte tinha. Digitar na fonte esvazia as duas pilhas: o campo de
     texto tem o desfazer dele. */
  var undoStack = [], redoStack = [], editing = false;
  var editEngine = function () { return { toAST: Core.toAST, fromAST: Core.fromAST, opts: OPTS }; };
  function setSource(text) {
    if (!state.detached) { state.detached = true; placed = null; srcEl.readOnly = false; drawMould(); drawMouldPick(); }
    editing = true;
    srcEl.value = text;
    run();
    editing = false;
  }
  /* onde ficam as posições (EMS-003 ORD-0006, V4): as de uma Ordem de uma
     série, no EMS.json dela, por `/orders/positions`; as de qualquer outra
     fonte, no front-matter dela. `placed` é a Ordem carregada de uma série, e
     o desfazer a devolve com a fonte. */
  var placed = null, storing = Promise.resolve();
  function kept() { return { src: srcEl.value, placed: placed }; }
  function restore(was) { setSource(was.src); placed = was.placed; drawPlane(lastRes); }
  function places() {
    if (state.detached && placed) return placed.places;
    var f = frontOf(srcEl.value);
    return (f && f.conf.positions) || {};
  }
  function planeMove(key, to) {
    if (state.detached && placed) {
      var of = placed, q = { series: of.series, order: of.order, node: key };
      if (to) { q.x = to.x; q.y = to.y; }
      /* desenhada já, e desfeita se a rota a recusar */
      var had = of.places, now = Object.assign({}, had);
      if (to) now[key] = to; else delete now[key];
      of.places = now;
      drawPlane(lastRes);
      /* uma de cada vez: cada uma lê e escreve o mesmo arquivo */
      storing = storing.then(function () { return askOrders("POST", "/orders/positions", q); })
        .catch(function (e) { return { thrown: String(e && e.message || e) }; }).then(function (a) {
        if (!a.thrown) return;
        if (of.places === now) of.places = had;
        drawPlane(lastRes);
        plane.say(a.thrown);
      });
      return;
    }
    var all = Object.assign({}, places());
    if (to) all[key] = to; else delete all[key];
    undoStack.push(kept());
    redoStack = [];
    setSource(withPositions(srcEl.value, all));
  }
  function askOrders(method, path, body) {
    return fetch(path, method === "GET" ? {} :
      { method: method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); });
  }
  function planeEdit(op, args) {
    if (!lastEnv) return { refused: "EditNoTree", message: "" };
    var r = editTree(lastEnv, op, args, editEngine());
    if (r.refused) return r;
    /* a árvore não carrega o front-matter: ele fica onde estava */
    var f = frontOf(srcEl.value);
    undoStack.push(kept());
    redoStack = [];
    setSource((f ? f.head : "") + r.src);
    return { ok: true };
  }
  function planeUndo() { if (undoStack.length) { redoStack.push(kept()); restore(undoStack.pop()); } }
  function planeRedo() { if (redoStack.length) { undoStack.push(kept()); restore(redoStack.pop()); } }
  function planeWords() {
    return {
      types: { nest: t("pnNest"), chain: t("pnChain"), item: t("pnItem"), sequence: t("pnSequence"),
               reference: t("pnReference"), result: t("pnResult"), call: t("pnCall") },
      sev: { fix: t("labFix"), ask: t("labAsk"), note: t("labNote") },
      segment: t("pnSegment"), operand: t("pnOperand"), socket: t("pnSocket"),
      omitted: t("pnOmitted"), plane: t("planeTitle"), onPackage: t("pnOnPackage"),
      tools: { bar: t("edBar"), link: t("edLink"), pick: t("edPick"), operand: t("edOperand"), write: t("edWrite"),
               up: t("edUp"), down: t("edDown"), remove: t("edRemove"), lift: t("edLift"), drop: t("edDrop"),
               place: t("edPlace"), wrap: t("edWrap"), name: t("edName"), retype: t("edRetype"), cut: t("edCut"),
               moveEnd: t("edMove"), undo: t("edUndo"), redo: t("edRedo"), back: t("edBack"), refused: t("edRefused"), done: t("edDone"),
               cancel: t("edCancel"), frames: { section: "[section", block: "[block", part: "[pt" } }
    };
  }
  function drawPlane(res) {
    var card = document.getElementById("planeCard");
    if (!res || !card || !card.open || card.hidden) return;
    if (!plane) plane = mountPlane(document.getElementById("plane"), document.getElementById("src"), {
      icons: Icons, edit: planeEdit, undo: planeUndo, redo: planeRedo, move: planeMove, writes: WRITES,
      known: Icons ? Object.keys(Icons.icons).concat(Icons.fallback).sort() : null,
      admits: function (i) { return lastEnv ? linkAdmits(lastEnv, i, editEngine()) : []; }
    });
    plane.words(planeWords());
    lastEnv = Core.serializeAST(res.segments, res.gaps, { projection: "full" });
    var src = srcEl.value, said = {};
    (Core.pins ? Core.pins(src, OPTS) : []).forEach(function (p) { said[p.nth] = pinTitle(src, p).trim(); });
    var got = plane.update(lastEnv, said, places());
    document.getElementById("planeCount").textContent = got ? t("planeCount", got.nodes + got.chips, got.connectors) : "";
  }
  /* aberto depois, o cartão desenha a última leitura */
  document.getElementById("planeCard").addEventListener("toggle", function () { if (this.open) drawPlane(lastRes); });

  /* stores de dados (glyph-data.js, gerado dos .json por build-templates.js).
     Ausentes, o motor roda igual — só sem expandir template nem apontar
     contradição. */
  /* registrado mais abaixo por refreshTemplates(), que sobrepõe os guardados
     do usuário aos embutidos — aqui só sobraria o embutido. */
  if (typeof GlyphRules !== "undefined" && GlyphRules) Core.useRules(GlyphRules);
  /* v1.1.0.0: tabela de composição (átomo x composto), compilada de
     expansions.txt. Alimenta `species`/`compositionDepth` na AST — sem ela a
     AST sai igual, só com esses dois campos em null. */
  if (typeof GlyphExpansions !== "undefined" && GlyphExpansions &&
      Core.useExpansions) Core.useExpansions(GlyphExpansions);

  var tokenize = Core.tokenize, classify = Core.classify, suggest = Core.suggest,
      elName = Core.elName, expandExpr = Core.expandExpr, freeVars = Core.freeVars,
      parseLogic = Core.parseLogic, parse = Core.parse, walk = Core.walk,
      buildXml = Core.buildXml, esc = Core.esc, xesc = Core.xesc;


  function colorize(xml) {
    return xesc(xml)
      .replace(/(&lt;!--[\s\S]*?--&gt;)/g, '<span class="cm">$1</span>')
      .replace(/(&lt;\/?)([a-zA-Z][\w-]*)/g, '$1<span class="el">$2</span>')
      .replace(/([\w-]+)=(&quot;)([^&]*?)(&quot;)/g,
        '<span class="at">$1</span>=$2<span class="va">$3</span>$4');
  }
  /* the hover on a PIN: what it pins, each by its line and its first words
     (PS-8 c), and for a chain that each of its types is pinned (PS-5 b) */
  function pinTitle(src, pin) {
    if (pin.form || !pin.types.length) return "";
    var said = pin.types.map(function (ty) {
      if (!ty.pins.length) return t("pinNone", ty.type);
      return ty.pins.map(function (p) {
        var from = src.slice(p.s).split("\n")[0], line = src.slice(0, p.s).split("\n").length;
        return t("pinAt", ty.type, line, from.length > 48 ? from.slice(0, 48) + " […]" : from);
      }).join("\n");
    });
    if (pin.types.length > 1) said.push(t("pinChain"));
    return "\n" + said.join("\n");
  }
  /* the definition the engine holds of a command, whole (EMS-004 ORD-0006, SC-3 a) */
  function defOf(canonical) {
    return Core.defs && Core.defs()[canonical] || "";
  }

  function renderLit(src, tokens, opts) {
    var out = [], pos = 0, pinned = {};
    (Core.pins ? Core.pins(src, opts) : []).forEach(function (p) { if (p.at) pinned[p.at.s] = pinTitle(src, p); });
    tokens.forEach(function (tk) {
      if (tk.s > pos) out.push('<span class="x">' + esc(src.slice(pos, tk.s)) + "</span>");
      var frag = src.slice(tk.s, tk.e);
      if (tk.k === "open" || tk.k === "bareTag") {
        var cl = classify(tk.v, opts);
        var bad = (cl.tier === "unknown" || cl.tier === "empty") ? " unk" : "";
        var ttl = cl.tier === "unknown" ? t("notExist") : (cmdGloss(cl.canonical) || cl.gloss || "") +
                  (defOf(cl.canonical) ? "\n" + defOf(cl.canonical) : "") + (pinned[tk.s] || "");
        if (tk.k === "open") out.push('<span class="b">[</span><span class="c' + bad + '" title="' + esc(ttl) + '">' + esc(tk.v) + "</span>" +
                                       (tk.mark ? '<span class="tp">#' + esc(tk.mark) + "</span>" : ""));
        else out.push('<span class="c' + bad + '" title="' + esc(ttl) + '">' + esc(frag) + "</span>");
      }
      else if (tk.k === "logic") out.push('<span class="lg">' + esc(frag) + "</span>");
      else if (tk.k === "tpl" || tk.k === "chain") out.push('<span class="tp">' + esc(frag) + "</span>");
      else if (tk.k === "close" || tk.k === "closeTag") out.push('<span class="b">' + esc(frag) + "</span>");
      else if (tk.k === "literal") out.push('<span class="t">' + esc(frag) + "</span>");
      else if (tk.k === "emotion") out.push('<span class="e" title="' + esc(EMO[tk.v.toLowerCase()] || "?") + '">' + esc(frag) + "</span>");
      else if (tk.k === "raw" || tk.k === "text") out.push('<span class="x">' + esc(frag) + "</span>");
      else out.push('<span class="b">' + esc(frag) + "</span>");
      pos = Math.max(pos, tk.e);
    });
    if (pos < src.length) out.push('<span class="x">' + esc(src.slice(pos)) + "</span>");
    return out.join("");
  }

  /* ======================================================
     7. MOULD → GLYPH
     ====================================================== */

  function mouldById(id) {
    /* embutidos e guardados na mesma busca: assim buildGlyph, drawMould e
       countPhase passam a servir mould do usuário sem saber que existe. */
    var all = mergedMoulds();
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }

  // um literal 'assim' termina no próximo ' ] ou fim de linha — então esses três
  // caracteres não podem entrar cru, ou o literal é cortado no meio.
  function litSafe(s) {
    return String(s == null ? "" : s)
      .replace(/'/g, "’")
      .replace(/`/g, "’")
      .replace(/\[/g, "(")
      .replace(/\]/g, ")")
      .replace(/\r?\n/g, " ")
      .trim();
  }

  /* A pergunta da casa vira <needs> no XML, então ela CHEGA ao entregável —
     por isso segue a língua da tela, e não o pt-BR fixo de glyph-moulds.js.
     Precisa do mould junto: a pergunta inglesa mora no overlay, não no slot. */
  function slotLine(m, slot, value) {
    if (value && value.trim()) return "  [" + slot.tag + "'" + litSafe(value) + "']";
    return "  [ph-" + slot.id + "'" + litSafe(slotQ(m, slot)) + "']";
  }

  function buildGlyph(state) {
    var m = mouldById(state.mould);
    if (!m) return "";
    var L = [];
    var head = state.extras.save && state.saveName.trim()
      ? "[--" + state.saveName.trim().replace(/[^A-Za-z0-9_.-]/g, "-") + "=[in"
      : "[in";
    L.push(head);

    m.phases.forEach(function (ph) {
      L.push("  [nt'" + phLabel(m, ph).toLowerCase() + "']");
      ph.slots.forEach(function (slot) {
        L.push(slotLine(m, slot, state.slots[slot.id]));
      });
      if (ph.id === "percurso" && m.steps) {
        var steps = state.steps.filter(function (s) { return s && s.trim(); });
        if (!steps.length) {
          L.push("  [ph-passos'" + t("phSteps") + "']");
        } else {
          steps.forEach(function (st, k) {
            var letter = String.fromCharCode(65 + k);
            L.push("  [ins'" + letter + ": " + litSafe(st) + "']");
            if (k < steps.length - 1) {
              var jv = state.junctions[k] || "";
              var nextL = String.fromCharCode(65 + k + 1);
              if (jv.trim())
                L.push("  [cond'" + t("condFail", letter, nextL) + ": " + litSafe(jv) + "']");
              else
                L.push("  [ph-erro" + letter + nextL +
                  "'" + t("phErr", letter, nextL) + "']");
            }
          });
        }
      }
    });

    if (state.extras.rev)  L.push("  [rev'" + t("revText") + "']");
    if (state.extras.scru) L.push("  [scru'" + t("scruText") + "']");
    return L.join("\n");
  }

  function countPhase(m, ph, state) {
    var total = ph.slots.length, filled = 0;
    ph.slots.forEach(function (s) { if ((state.slots[s.id] || "").trim()) filled++; });
    if (ph.id === "percurso" && m.steps) {
      var steps = state.steps.filter(function (s) { return s && s.trim(); });
      total += 1; if (steps.length) filled += 1;
      if (steps.length > 1) {
        total += steps.length - 1;
        for (var k = 0; k < steps.length - 1; k++)
          if ((state.junctions[k] || "").trim()) filled++;
      }
    }
    return { filled:filled, total:total };
  }

  /* ======================================================
     8. APP
     ====================================================== */

  var $ = function (id) { return document.getElementById(id); };
  var srcEl = $("src"), lastXml = "", lastAst = "", lastHgml = "";
  var OPTS = { session:true, valency:true, lang:"pt" };

  var state = {
    mould: "fluxo",
    slots: {},
    steps: ["", ""],
    junctions: [],
    extras: { rev:false, scru:false, save:false },
    saveName: "",
    detached: false,
    xmlEditing: false,
    tab: "xml",              /* aba de saida ativa; trocada por lsGet(LS.tab) no arranque */
    lang: "pt_BR"          /* trocado por lsGet(LS.lang) no arranque */
  };



  /* ---- mould ---- */
  function drawMouldPick() {
    $("mouldPick").innerHTML = MOULDS.map(function (m) {
      return '<button class="chip" type="button" data-m="' + m.id + '" aria-pressed="' +
        (m.id === state.mould && !state.detached) + '">' + esc(mLabel(m)) + "</button>";
    }).join("") + '<button class="chip" type="button" id="detach">' +
      (state.detached ? t("attach") : t("detach")) + "</button>";
  }

  function drawMould() {
    var m = mouldById(state.mould);
    var body = $("mouldBody");
    if (state.detached) {
      body.innerHTML = '<div class="none">' + t("detachedMsg") + "</div>";
      $("mouldName").textContent = t("detachedName");
      return;
    }
    $("mouldName").textContent = t("mouldWord") + " · " + mTitle(m).toLowerCase();

    var H = [];

    H.push('<div class="where" id="whereBar"></div>');
    H.push('<p style="margin:9px 0 0;font-size:12.5px;color:var(--muted)">' + esc(mHint(m)) + "</p>");

    m.phases.forEach(function (ph) {
      H.push('<div class="phase"><h3>' + esc(phLabel(m, ph)) +
        (phNote(m, ph) ? " <em>" + esc(phNote(m, ph)) + "</em>" : "") + "</h3>");
      ph.slots.forEach(function (slot) {
        var val = state.slots[slot.id] || "";
        H.push('<div class="slot' + (val.trim() ? " done" : "") + '" id="slot_' + slot.id + '">' +
          '<label for="s_' + slot.id + '"><span class="dot"></span>' +
          '<span class="tg">[' + esc(slot.tag) + '</span>' + esc(slotQ(m, slot)) + "</label>" +
          '<textarea id="s_' + slot.id + '" rows="1" data-slot="' + slot.id +
          '" spellcheck="false" placeholder="…">' + esc(val) + "</textarea></div>");
      });

      if (ph.id === "percurso" && m.steps) {
        H.push('<div class="slot' + (state.steps.some(function (s) { return s && s.trim(); }) ? " done" : "") +
          '" id="slot_passos">' +
          '<label><span class="dot"></span><span class="tg">[ins</span>' + esc(t("stepsLabel")) + "</label>" +
          '<div class="steps">');
        state.steps.forEach(function (st, k) {
          var letter = String.fromCharCode(65 + k);
          H.push('<div class="step"><span class="k">' + letter + '</span>' +
            '<input type="text" id="st_' + k + '" data-step="' + k + '" spellcheck="false" value="' + esc(st) +
            '" placeholder="' + esc(t("stepPh", letter)) + '"><button class="btn mini" type="button" data-rmstep="' + k + '">−</button></div>');
          if (k < state.steps.length - 1) {
            var nextL = String.fromCharCode(65 + k + 1);
            H.push('<div class="junction"><span class="k">↳</span>' +
              '<input type="text" id="jn_' + k + '" data-junc="' + k + '" spellcheck="false" value="' +
              esc(state.junctions[k] || "") +
              '" placeholder="' + esc(t("juncPh", letter, nextL)) + '"></div>');
          }
        });
        H.push('</div><div class="stepbar"><button class="btn mini" type="button" id="addstep">' + esc(t("addStep")) + "</button></div></div>");
      }
      H.push("</div>");
    });

    H.push('<div class="extras">');
    EXTRAS.forEach(function (x) {
      H.push('<label><input type="checkbox" data-extra="' + x.id + '"' +
        (state.extras[x.id] ? " checked" : "") + "> " + extraQ(x) + "</label>");
    });
    if (state.extras.save)
      H.push("<label>" + esc(t("saveName")) + '<input type="text" id="saveName" spellcheck="false" value="' +
        esc(state.saveName) + '" placeholder="' + esc(t("saveNamePh")) + '"></label>');
    H.push("</div>");

    body.innerHTML = H.join("");
    drawWhere();
  }

  // barra "você está aqui" — redesenhada sozinha, sem tocar nos campos
  function drawWhere() {
    var bar = $("whereBar");
    if (!bar) return;
    var m = mouldById(state.mould);
    var firstIncomplete = null;
    var counts = m.phases.map(function (ph) {
      var c = countPhase(m, ph, state);
      if (!firstIncomplete && c.filled < c.total) firstIncomplete = ph.id;
      return c;
    });
    bar.innerHTML = m.phases.map(function (ph, k) {
      var c = counts[k];
      var cls = c.filled >= c.total ? "full" : (ph.id === firstIncomplete ? "here" : "");
      return '<div class="ph ' + cls + '"><span class="n">' + esc(phLabel(m, ph)) + "</span>" +
        '<span class="c">' + c.filled + "/" + c.total + "</span>" +
        (ph.id === firstIncomplete ? '<span class="you">' + esc(t("youAreHere")) + "</span>" : "") + "</div>";
    }).join("");
  }

  // marca as casas preenchidas sem recriar os campos
  function drawDone() {
    var m = mouldById(state.mould);
    m.phases.forEach(function (ph) {
      ph.slots.forEach(function (slot) {
        var el = $("slot_" + slot.id);
        if (el) el.className = "slot" + ((state.slots[slot.id] || "").trim() ? " done" : "");
      });
    });
    var sp = $("slot_passos");
    if (sp) sp.className = "slot" + (state.steps.some(function (s) { return s && s.trim(); }) ? " done" : "");
  }

  function bindMould() {
    var body = $("mouldBody");
    body.addEventListener("input", function (ev) {
      var t = ev.target;
      if (t.hasAttribute("data-slot")) { state.slots[t.getAttribute("data-slot")] = t.value; live(); }
      else if (t.hasAttribute("data-step")) { state.steps[+t.getAttribute("data-step")] = t.value; live(); }
      else if (t.hasAttribute("data-junc")) { state.junctions[+t.getAttribute("data-junc")] = t.value; live(); }
      else if (t.id === "saveName") { state.saveName = t.value; live(); }
    });
    body.addEventListener("change", function (ev) {
      var t = ev.target;
      if (t.hasAttribute("data-extra")) {
        state.extras[t.getAttribute("data-extra")] = t.checked;
        rebuild();   // "salvar" faz aparecer o campo de nome — é estrutural
      }
    });
    body.addEventListener("click", function (ev) {
      var t = ev.target;
      if (t.id === "addstep") {
        if (state.steps.length < 8) { state.steps.push(""); rebuild(); }
      } else if (t.hasAttribute("data-rmstep")) {
        var k = +t.getAttribute("data-rmstep");
        if (state.steps.length > 1) {
          state.steps.splice(k, 1);
          state.junctions.splice(k, 1);
          rebuild();
        }
      }
    });
    $("mouldPick").addEventListener("click", function (ev) {
      var b = ev.target.closest ? ev.target.closest(".chip") : null;
      if (!b) return;
      if (b.id === "detach") { state.detached = !state.detached; rebuild(); return; }
      var id = b.getAttribute("data-m");
      if (!id) return;
      activateMould(id);
    });
  }

  /* ---- tabela de comandos ---- */
  var catFilter = null;

  function drawCmds() {
    var q = $("find").value.trim().toLowerCase();
    var shown = 0, total = 0;
    var H = [];

    function matches(tag, mean) {
      if (!q) return true;
      if (defOf(tag).toLowerCase().indexOf(q) !== -1) return true;
      return tag.toLowerCase().indexOf(q) !== -1 || mean.toLowerCase().indexOf(q) !== -1;
    }

    CATS.forEach(function (c) {
      if (catFilter && catFilter !== c.id) { total += c.items.length; return; }
      var rows = c.items.filter(function (it) { total++; return matches(it[0], it[1]); });
      if (!rows.length) return;
      shown += rows.length;
      H.push('<table class="cmds"><caption>' + esc(catLabel(c)) +
        '<span>' + esc(catNote(c)) + "</span></caption><tbody>" +
        rows.map(function (it) {
          var al = ALIAS_OF[it[0]] ? " · " + ALIAS_OF[it[0]].map(function (a) { return "[" + a.toLowerCase(); }).join(" ") : "";
          return '<tr><td class="c"><button type="button" data-ins="[' + it[0].toLowerCase() +
            '">' + tile(it[0]) + '[' + esc(it[0].toLowerCase()) + '</button></td><td class="m">' +
            esc(cmdGloss(it[0]) || it[1]) + '<span class="al">' + esc(al) + "</span>" +
            (defOf(it[0]) ? '<div class="df" lang="en">' + esc(defOf(it[0])) + "</div>" : "") + "</td></tr>";
        }).join("") + "</tbody></table>");
    });

    if (!catFilter || catFilter === "conta") {
      var lrows = LOGIC_OPS.filter(function (o) { total++; return matches(o[0], o[1]); });
      if (lrows.length) {
        shown += lrows.length;
        H.push('<table class="cmds"><caption>' + esc(t("catConta")) + "<span>" + esc(t("capConta")) + "</span></caption><tbody>" +
          lrows.map(function (o) {
            return '<tr><td class="c"><button type="button" data-ins="' + esc(o[0]) + '">' +
              esc(o[0]) + "</button></td><td class=\"m\">" + esc(o[1]) + "</td></tr>";
          }).join("") + "</tbody></table>");
      }
    }
    if (!catFilter || catFilter === "punct") {
      var prows = PUNCT.filter(function (o) { total++; return matches(o[0], o[1]); });
      if (prows.length) {
        shown += prows.length;
        H.push('<table class="cmds"><caption>' + esc(t("catPunct")) + "<span>" + esc(t("capPunct")) + "</span></caption><tbody>" +
          prows.map(function (o) {
            return '<tr><td class="c"><button type="button" data-ins="' + esc(o[0]) + '">' +
              esc(o[0]) + "</button></td><td class=\"m\">" + esc(o[1]) + "</td></tr>";
          }).join("") + "</tbody></table>");
      }
    }
    if (!catFilter || catFilter === "humor") {
      var erows = Object.keys(EMO).filter(function (k) { total++; return matches(k, EMO[k]); });
      if (erows.length) {
        shown += erows.length;
        H.push('<table class="cmds"><caption>' + esc(t("catHumor")) + "<span>" + esc(t("capHumor")) + "</span></caption><tbody>" +
          erows.map(function (k) {
            return '<tr><td class="c"><button type="button" data-ins="/' + k + '/">/' +
              esc(k) + "/</button></td><td class=\"m\">" + esc(EMO[k]) + "</td></tr>";
          }).join("") + "</tbody></table>");
      }
    }
    if (!catFilter || catFilter === "atalhos") {
      var srows = Object.keys(SESSION).filter(function (k) { total++; return matches(k, SESSION[k]); });
      if (srows.length) {
        shown += srows.length;
        H.push('<table class="cmds"><caption>' + esc(t("capSession")) + "<span>" + esc(t("capSessionNote")) + "</span></caption><tbody>" +
          srows.map(function (k) {
            return '<tr><td class="c"><button type="button" data-ins="[' + k + '">[' +
              esc(k) + "</button></td><td class=\"m\">" + esc(SESSION[k]) + "</td></tr>";
          }).join("") + "</tbody></table>");
      }
    }

    $("cmdTbl").innerHTML = H.length ? H.join("") : '<div class="none">' + t("nothingFor", esc(q)) + "</div>";
    $("cmdCount").textContent = shown + "/" + total;
  }

  function drawCatRow() {
    var extra = [["conta", t("catConta")], ["punct", t("catPunct")], ["humor", t("catHumor")], ["atalhos", t("catAtalhos")]];
    $("catRow").innerHTML =
      '<button class="chip" type="button" data-cat="" aria-pressed="' + (!catFilter) + '">' + esc(t("all")) + "</button>" +
      CATS.map(function (c) {
        return '<button class="chip" type="button" data-cat="' + c.id + '" aria-pressed="' +
          (catFilter === c.id) + '">' + esc(catLabel(c)) + "</button>";
      }).join("") +
      extra.map(function (e) {
        return '<button class="chip" type="button" data-cat="' + e[0] + '" aria-pressed="' +
          (catFilter === e[0]) + '">' + esc(e[1]) + "</button>";
      }).join("");
  }

  /* ---- núcleo ---- */
  // digitar numa casa: só regenera a fonte e atualiza os marcadores.
  // Os campos não são recriados, então o foco e o cursor ficam onde estão.
  function live() {
    if (state.detached) { run(); return; }
    srcEl.value = buildGlyph(state);
    drawWhere();
    drawDone();
    run();
  }

  // mudança de estrutura: trocar mould, somar/remover passo, ligar extra.
  function rebuild() {
    srcEl.readOnly = !state.detached;
    if (!state.detached) { srcEl.value = buildGlyph(state); placed = null; }
    drawMould();
    drawMouldPick();
    run();
  }

  function run() {
    var src = srcEl.value;
    var tokens = tokenize(src);
    var res = parse(tokens, OPTS);

    lastXml = buildXml(res.segments);
    $("litOut").innerHTML = src.trim() ? renderLit(src, tokens, OPTS) : "";

    // v1.0.9: os nós crus têm `parent`/`tok` e fechavam ciclo — JSON.stringify
    // estourava aqui e matava o resto de run(). O módulo serializa direito.
    /* the panel projection: thinned for a human skimming it. The export is
         `full` and never passes through here. */
      lastAst = JSON.stringify(Core.serializeAST(res.segments, res.gaps, { projection:"panel" }), null, 2);

    /* a queima roda com a mesma fonte; sem a tabela de composição carregada
       toHGML devolve o aviso em vez de quebrar, e o painel mostra o aviso. */
    lastHgml = Core.toHGML ? Core.toHGML(src, OPTS) : "";

    /* v1.4.4.01: calcular os quatro é barato, pintar não é — colorize() e um
       innerHTML grande rodavam três vezes a cada tecla digitada. Agora só a
       aba visível recebe tinta; as outras ficam sujas e esperam a troca. */
    markDirty();
    paintTab(state.tab);
    lastRes = res;
    drawPlane(res);

    var asks = res.gaps.filter(function (g) { return g.sev === "ask"; }).length;
    var fixes = res.gaps.filter(function (g) { return g.sev === "fix"; }).length;

    if (!res.gaps.length) {
      $("gapOut").innerHTML = src.trim()
        ? '<div class="clear">' + t("complete") + "</div>"
        : '<div class="clear">' + t("pickOne") + "</div>";
    } else {
      var LAB = { fix:t("labFix"), ask:t("labAsk"), note:t("labNote") };
      $("gapOut").innerHTML = res.gaps.map(function (g) {
        return '<div class="gap ' + g.sev + '"><span class="bar"></span><span class="txt">' +
          '<span class="lab">' + (g.lab || LAB[g.sev]) + "</span>" + g.msg + "</span></div>";
      }).join("");
    }
    $("gapCount").textContent = res.gaps.length
      ? (fixes ? t("toFix", fixes) : "") + (asks ? t("toSay", asks) : "") ||
        t("notes", res.gaps.length)
      : "";

    /* through the transport the tree is rebuilt from an envelope cut at
       LIMITS.astDepth, and the count of its commands travels beside it */
    var cmds = res.commands != null ? res.commands : 0;
    if (res.commands == null) res.segments.forEach(function (sg) { walk(sg.children, function (nd) { if (nd.canonical) cmds++; }); });
    $("stat").textContent = src.trim()
      ? t("stat", res.segments.length, cmds, lastXml.split("\n").length)
      : "";

    resetCopyButtons();
    keepWork();
  }

  /* ---- o trabalho aberto ----
     Fica no perfil e volta com ele: trocar de perfil recarrega a página, e
     fechar o app não pode custar o que estava escrito. As posições de uma
     Ordem de série moram na série, então ela volta como fonte solta. */
  var WORK = ["mould", "slots", "steps", "junctions", "extras", "saveName", "detached"], workTimer = 0;
  function writeWork() {
    clearTimeout(workTimer); workTimer = 0;
    var w = { src: srcEl.value };
    WORK.forEach(function (k) { w[k] = state[k]; });
    lsSet(LS.work, w);
  }
  function keepWork() { if (!workTimer) workTimer = setTimeout(writeWork, 400); }
  function restoreWork() {
    var w = lsGet(LS.work, null);
    if (!w || typeof w.src !== "string") return;
    WORK.forEach(function (k) { if (typeof w[k] === typeof state[k] && w[k] !== null) state[k] = w[k]; });
    if (!mouldById(state.mould)) { state.mould = MOULDS[0].id; state.slots = {}; }
    if (state.detached) srcEl.value = w.src;
  }
  window.addEventListener("pagehide", function () { if (workTimer) writeWork(); });

  /* ---- samples ---- */
  /* virou função porque a troca de língua precisa redesenhar: no lugar antigo
     rodava uma vez só e as fichas ficavam na língua do arranque. */
  function drawSamples() {
    $("samples").innerHTML = SAMPLES.map(function (p, k) {
      return '<button class="chip" type="button" data-p="' + k + '">' + esc(sampleLabel(p, k)) + "</button>";
    }).join("");
  }
  $("samples").addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest(".chip") : null;
    if (!b) return;
    state.detached = true;
    srcEl.readOnly = false;
    var pk = +b.getAttribute("data-p");
    srcEl.value = sampleSrc(SAMPLES[pk], pk);
    drawMould(); drawMouldPick(); run();
  });

  /* ---- inserção da tabela ---- */
  $("cmdTbl").addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest("button[data-ins]") : null;
    if (!b) return;
    if (!state.detached) { state.detached = true; srcEl.readOnly = false; drawMould(); drawMouldPick(); }
    var ins = b.getAttribute("data-ins");
    var a = srcEl.selectionStart, z = srcEl.selectionEnd, v = srcEl.value;
    srcEl.value = v.slice(0, a) + ins + v.slice(z);
    srcEl.focus();
    var caret = a + ins.length;
    srcEl.setSelectionRange(caret, caret);
    run();
  });
  $("catRow").addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest(".chip") : null;
    if (!b) return;
    catFilter = b.getAttribute("data-cat") || null;
    drawCatRow(); drawCmds();
  });
  $("find").addEventListener("input", drawCmds);

  srcEl.addEventListener("input", function () {
    if (!editing) { undoStack = []; redoStack = []; }
    if (state.detached) run();
  });


  /* ======================================================
     9. LEVAR E TRAZER — baixar, copiar, dobrar

     Até aqui a única saída era a área de transferência. O arquivo é a outra
     metade: o .pgml é o que se escreve, o .xml é o recado, a .ast é o trunfo
     e o .hgml é a queima. Todos saem do mesmo estado já calculado em run(),
     nenhum recalcula nada.
     ====================================================== */

  /* ======================================================
     O BUNDLE DA ORDEM

     Ate aqui `baixar` entregava UMA aba por clique, com o nome `glyph.ext`.
     Quatro cliques e quatro renomeacoes manuais para ter uma Ordem -- que e
     o trabalho que esta ferramenta existe para nao criar. E o painel de
     destino dizia, na propria tela, que a selecao seria lida "pelo emissor de
     bundle", que nunca tinha sido escrito.

     Numeracao chapada e sequencial, como um ADR: ORD-0001, ORD-0002.

     De onde vem o proximo numero e a unica parte que difere entre os dois
     lados, e a diferenca e honesta: um ADR se numera olhando a pasta, e o
     NAVEGADOR NAO ENXERGA PASTA. Entao aqui ele vem do localStorage -- o
     ultimo que ESTE navegador emitiu, mais um -- e o campo fica editavel,
     porque quem sabe o que ja existe em disco e o Autor da Ordem. A linha de
     comando, que enxerga a pasta, numera de verdade.
     ====================================================== */

  var ORD_KEY = "glyph.ord.last";   /* da máquina, não do perfil: a pasta é a mesma */

  function ordPad(n) { return "ORD-" + String(Math.max(0, n | 0)).padStart(4, "0"); }

  function ordLast() {
    try { return parseInt(localStorage.getItem(ORD_KEY) || "0", 10) || 0; }
    catch (e) { return 0; }   /* aba privada, ou armazenamento bloqueado */
  }

  function ordRemember(n) {
    try { localStorage.setItem(ORD_KEY, String(n)); } catch (e) { /* segue sem lembrar */ }
  }

  /* O que o bundle diz sobre si. O painel de destino ja prometia ser lido
     aqui; isto e o que torna a frase verdadeira. */
  function ordManifest(id) {
    var h = harnessById(state.target.harness);
    var path = String((h && h.writes) || "").replace("<role>", state.target.role);
    return JSON.stringify({
      order: id,
      engine: (Core && Core.VERSION) || null,
      emitted: new Date().toISOString(),
      files: [id + ".pgml", id + ".xml", id + ".json", id + ".hgml"],
      destination: {
        harness: state.target.harness,
        model: state.target.model,
        role: state.target.role,
        writes: path || null
      },
      note: "As quatro projecoes saem da mesma compilacao. O .pgml e a fonte e a " +
            "unica coisa escrita a mao; as outras tres sao o que o motor responde a ela."
    }, null, 2) + String.fromCharCode(10);
  }

  function emitOrder() {
    var typed = String(($("ordNo") || {}).value || "").replace(/[^0-9]/g, "");
    var n = typed ? parseInt(typed, 10) : ordLast() + 1;
    if (!n) n = 1;
    var id = ordPad(n);
    var bytes = zipStore([
      { name: id + ".pgml", text: TABS.pgml.get() },
      { name: id + ".xml",  text: TABS.xml.get() },
      { name: id + ".json", text: TABS.ast.get() },
      { name: id + ".hgml", text: TABS.hgml.get() },
      { name: id + ".manifest.json", text: ordManifest(id) }
    ]);
    var blob = new Blob([bytes], { type: "application/zip" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = id + ".zip";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    ordRemember(n);
    if ($("ordNo")) $("ordNo").value = String(n + 1);
  }

  function downloadText(filename, mime, content) {
    var blob = new Blob([content], { type: mime + ";charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    // revogar na hora cancela o download em alguns navegadores
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function stamp(ext) {
    var n = (state.saveName || "").trim().replace(/[^A-Za-z0-9_.-]/g, "-");
    return (n || "glyph") + "." + ext;
  }

  /* O botão de copiar existia só para o XML e o do AST estava no HTML sem
     ouvinte nenhum desde que foi escrito — clicava e não fazia nada. */
  var COPY_IDLE = {};
  function wireCopyButton(id, idleLabel, getText) {
    var b = $(id);
    if (!b) return;
    COPY_IDLE[id] = idleLabel;
    function done() { b.className = "btn done"; b.textContent = t("copied"); }
    function fail() { b.className = "btn"; b.textContent = t("copyFail"); }
    function legacy(t) {
      try {
        var ta = document.createElement("textarea");
        ta.value = t; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        var okc = document.execCommand("copy");
        document.body.removeChild(ta);
        okc ? done() : fail();
      } catch (e) { fail(); }
    }
    b.addEventListener("click", function (ev) {
      ev.preventDefault();   // o botão mora dentro do <summary>: não dobrar o painel
      ev.stopPropagation();
      var t = getText();
      if (navigator.clipboard && navigator.clipboard.writeText)
        navigator.clipboard.writeText(t).then(done, function () { legacy(t); });
      else legacy(t);
    });
  }
  function resetCopyButtons() {
    Object.keys(COPY_IDLE).forEach(function (id) {
      var b = $(id);
      if (b) { b.className = "btn"; b.textContent = t(COPY_IDLE[id]); }
    });
  }

  /* Botão dentro de <summary> alterna a dobra junto com a ação. */
  function onBtn(id, fn) {
    var b = $(id);
    if (!b) return;
    b.addEventListener("click", function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      fn(ev);
    });
  }

  /* Os botões moram dentro do <summary>, que é o gatilho da dobra: clicar em
     "copiar" abria ou fechava o painel junto com a cópia. preventDefault no
     próprio botão não basta — quem dispara a dobra é o comportamento de
     ativação do summary, e ele decide antes de o clique subir. O guarda fica
     no summary e cancela quando o alvo é um controle, não o cabeçalho. */
  function bindSummaryGuard() {
    var all = document.querySelectorAll("details.card > summary.hd");
    for (var i = 0; i < all.length; i++) {
      all[i].addEventListener("click", function (ev) {
        var t = ev.target;
        if (t.closest && t.closest("button, input, label, textarea, select"))
          ev.preventDefault();
      });
    }
  }

  /* ---- dobra ---- */
  function restoreCollapse() {
    var st = lsGet(LS.collapse, {});
    var all = document.querySelectorAll("details.card[data-lsid]");
    for (var i = 0; i < all.length; i++) {
      var id = all[i].getAttribute("data-lsid");
      if (id in st) all[i].open = !!st[id];
    }
  }
  function bindCollapse() {
    var all = document.querySelectorAll("details.card[data-lsid]");
    for (var i = 0; i < all.length; i++) {
      // toggle não borbulha, então cada painel ouve o seu
      all[i].addEventListener("toggle", function (ev) {
        var st = lsGet(LS.collapse, {});
        st[ev.target.getAttribute("data-lsid")] = ev.target.open;
        lsSet(LS.collapse, st);
      });
    }
  }

  /* ======================================================
     9b. ABAS DE SAÍDA E DESTINO

     Os quatro formatos moravam em lugares diferentes da página — .xml no
     bloco lateral, .json embaixo dele, .hgml embaixo do .json, e o .pgml
     longe de todos, junto da caixa de fonte. Achar um exigia percorrer a
     tela, e cada card repetia seu próprio par copiar/baixar.
     ====================================================== */

  var TABS = {
    pgml: { el:"pgmlOut", ext:"pgml", mime:"text/plain",
            get:function () { return srcEl.value; } },
    xml:  { el:"xmlOut",  ext:"xml",  mime:"application/xml",
            get:function () { return lastXml; } },
    ast:  { el:"astOut",  ext:"json", mime:"application/json",
            get:function () { return lastAst; } },
    hgml: { el:"hgmlOut", ext:"hgml", mime:"text/plain",
            get:function () { return lastHgml; } }
  };

  var tabDirty = { pgml:true, xml:true, ast:true, hgml:true };
  function markDirty() {
    for (var k in tabDirty) if (tabDirty.hasOwnProperty(k)) tabDirty[k] = true;
  }

  function paintTab(id) {
    if (!TABS[id] || !tabDirty[id]) return;
    /* enquanto o painel de xml está aberto para edição ele é a fonte, não o
       destino: repintar apagaria o que está sendo digitado. */
    if (id === "xml" && state.xmlEditing) return;
    tabDirty[id] = false;
    if (id === "xml") { $("xmlOut").innerHTML = colorize(lastXml); return; }
    var el = $(TABS[id].el);
    if (el) el.textContent = TABS[id].get();
  }

  function setTab(id) {
    if (!TABS[id]) id = "xml";
    state.tab = id;
    lsSet(LS.tab, id);

    var tabs = document.querySelectorAll("#outTabs .tab");
    for (var i = 0; i < tabs.length; i++)
      tabs[i].setAttribute("aria-selected",
        tabs[i].getAttribute("data-tab") === id ? "true" : "false");

    var panels = document.querySelectorAll(".tabpanel");
    for (var j = 0; j < panels.length; j++)
      panels[j].hidden = panels[j].getAttribute("data-panel") !== id;

    /* editar só existe no .xml: é o único com volta por fromXML(). */
    var ed = $("xmlEdit");
    if (ed) ed.style.display = (id === "xml") ? "" : "none";

    paintTab(id);
  }

  function bindTabs() {
    var tabs = document.querySelectorAll("#outTabs .tab");
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener("click", function (ev) {
        ev.preventDefault(); ev.stopPropagation();   /* o botão mora no <summary> */
        setTab(this.getAttribute("data-tab"));
      });
    }
  }

  /* ---- destino ----
     O motor emitia sem dizer para onde. Harness, modelo e papel decidem o
     arquivo que o bundle vai escrever, e viviam só no plano. Aqui ficam
     visíveis antes de qualquer emissão. A lista é dados (targets.json), não
     código: id de modelo muda na agenda de outra pessoa. */
  function targetStore() {
    return (typeof GlyphTargets !== "undefined" && GlyphTargets) || null;
  }
  function harnessById(id) {
    var st = targetStore(); if (!st) return null;
    var hs = st.harnesses || [];
    for (var i = 0; i < hs.length; i++) if (hs[i].id === id) return hs[i];
    return hs[0] || null;
  }
  function fillSelect(el, items, chosen, labelOf) {
    if (!el) return;
    el.innerHTML = "";
    items.forEach(function (it) {
      var o = document.createElement("option");
      o.value = it.id;
      o.textContent = labelOf ? labelOf(it) : it.label;
      if (it.available === false) o.disabled = true;   /* listado e desligado informa */
      if (it.id === chosen) o.selected = true;
      el.appendChild(o);
    });
  }

  function drawTarget() {
    var st = targetStore();
    if (!st) return;
    var h = harnessById(state.target.harness);
    if (!h) return;
    state.target.harness = h.id;

    fillSelect($("tgHarness"), st.harnesses, h.id, function (x) {
      return x.label + (x.available === false ? " · " + t("tgSoon") : "");
    });

    var models = (h.models && h.models.length) ? h.models : [{ id:"inherit", label:"—" }];
    var known = false;
    models.forEach(function (m) { if (m.id === state.target.model) known = true; });
    if (!known) state.target.model = models[0].id;
    fillSelect($("tgModel"), models, state.target.model);

    fillSelect($("tgRole"), st.roles || [], state.target.role);

    var path = String(h.writes || "—").replace("<role>", state.target.role);
    $("targetPath").textContent = path;

    var L = [];
    L.push('<span class="k">' + t("tgWrites") + ":</span> " + esc(path));
    L.push('<span class="k">' + t("tgRegisters") + ":</span> " + esc(h.registers || "—"));
    if (h.id === "claude-code") {
      var model = state.target.model === "inherit" ? null : state.target.model;
      L.push('<span class="k">' + t("tgHeader") + ":</span> ---" +
             "\nname: " + esc(state.target.role) +
             (model ? "\nmodel: " + esc(model) : "") +
             "\ntools: …\n---");
    }
    L.push('<span class="warn">' + esc(t("tgPending")) + "</span>");
    $("targetPreview").innerHTML = L.join("\n");
  }

  function bindTarget() {
    ["tgHarness", "tgModel", "tgRole"].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener("change", function () {
        var key = id === "tgHarness" ? "harness" : (id === "tgModel" ? "model" : "role");
        state.target[key] = this.value;
        lsSet(LS.target, state.target);
        drawTarget();
      });
    });
  }

  /* ======================================================
     10. XML EDITÁVEL

     O painel de XML era só vitrine. Agora ele volta: fromXML() reconstrói a
     fonte e o resto da tela se refaz a partir dela. Ao aplicar, o mould se
     solta — é a mesma autoridade que "soltar do mould" já dava à caixa de
     fonte, só que acionada do outro lado. Duas portas, um conceito.
     ====================================================== */

  function xmlEditOn() {
    state.xmlEditing = true;
    var pre = $("xmlOut");
    var ta = document.createElement("textarea");
    ta.id = "xmlOut"; ta.className = "xml editbox"; ta.spellcheck = false;
    ta.value = lastXml;
    pre.parentNode.replaceChild(ta, pre);
    $("xmlEdit").textContent = t("xmlApply");
    $("xmlEdit").className = "btn done";
    ta.focus();
  }

  function xmlEditOff(newXmlPanelSource) {
    state.xmlEditing = false;
    var ta = $("xmlOut");
    var pre = document.createElement("pre");
    pre.id = "xmlOut"; pre.className = "xml";
    ta.parentNode.replaceChild(pre, ta);
    $("xmlEdit").textContent = t("xmlEdit");
    $("xmlEdit").className = "btn";
    if (newXmlPanelSource) pre.innerHTML = colorize(newXmlPanelSource);
  }

  function xmlApply() {
    var typed = $("xmlOut").value;
    var back = Core.fromXML(typed, OPTS);
    var fixes = back.diag.filter(function (d) { return d.sev === "fix"; });
    if (fixes.length) {
      // não aplica: trocar a fonte por um xml quebrado apagaria o que está lá
      $("xmlDiag").innerHTML = fixes.map(function (d) {
        return '<div class="gap fix"><span class="bar"></span><span class="txt">' +
          '<span class="lab">xml</span>' + d.msg + "</span></div>";
      }).join("");
      return;
    }
    $("xmlDiag").innerHTML = back.diag.length
      ? back.diag.map(function (d) {
          return '<div class="gap ' + d.sev + '"><span class="bar"></span><span class="txt">' +
            '<span class="lab">xml</span>' + d.msg + "</span></div>";
        }).join("")
      : "";
    xmlEditOff(null);
    srcEl.value = back.src;
    state.detached = true;
    srcEl.readOnly = false;
    drawMould(); drawMouldPick();
    run();
  }

  /* ======================================================
     11. GUARDADOS — templates e moulds do usuário

     templates.json e glyph-moulds.js continuam sendo a fonte de
     verdade e não são tocados daqui: a página abre em file:// e não escreve
     no projeto. O que o usuário cria fica no localStorage e é sobreposto aos
     embutidos na carga — mesmo formato, origem diferente, e o nome do usuário
     ganha do embutido quando os dois coincidem.
     ====================================================== */

  /* Três chaves, não uma. A dobra grava a cada clique e os guardados gravam
     raramente e com esquema próprio; juntos, um esquema novo em qualquer um
     obrigaria a migrar os três. Cada perfil tem as suas (glyph-profile.js). */
  var LS = {
    collapse:  "glyph.ui.collapse.v2",
    packages:  "glyph.packages.user.v1",
    section:   "glyph.ui.section.v1",
    menu:      "glyph.ui.menu.v1",
    work:      "glyph.ui.work.v1",
    templates: "glyph.templates.user.v1",
    moulds:    "glyph.moulds.user.v1",
    lang:      "glyph.ui.lang.v1",
    tab:       "glyph.ui.tab.v1",
    target:    "glyph.ui.target.v1"
  };
  /* o perfil em uso, lido uma vez: outra janela que troque o dela não muda onde
     esta escreve */
  var Profiles = profilesIn(localStorage), profile = Profiles.active();
  function lsGet(key, fb) {
    try { var v = localStorage.getItem(keyOf(profile, key)); return v ? JSON.parse(v) : fb; }
    catch (e) { return fb; }          // aba anônima, cota cheia, json torto
  }
  function lsSet(key, val) {
    try { localStorage.setItem(keyOf(profile, key), JSON.stringify(val)); return true; }
    catch (e) { return false; }
  }

  /* Os moulds guardados moravam em `glyph.moldes.user.v1` até os nomes serem
     ratificados. A chave migra uma vez, antes da primeira leitura: os da
     velha entram na nova pelo id, o que já está na nova ganha, e a velha só
     sai depois que a escrita na nova deu certo — nenhum mould se perde (O8). */
  (function migrateMoulds() {
    if (profile !== "local") return;   /* a chave velha é de antes dos perfis */
    var OLD = "glyph.moldes.user.v1", was = lsGet(OLD, null);
    if (!Array.isArray(was)) return;
    var now = lsGet(LS.moulds, []), have = {};
    if (!Array.isArray(now)) return;
    now.forEach(function (m) { if (m) have[m.id] = 1; });
    was.forEach(function (m) { if (m && !have[m.id]) { have[m.id] = 1; now.push(m); } });
    if (!lsSet(LS.moulds, now)) return;
    try { localStorage.removeItem(OLD); } catch (e) { /* a velha fica; nada se perde */ }
  })();

  /* O parâmetro sai do corpo, não de uma lista escrita à mão ao lado dele.
     Quem escreve [ph-alvo já disse o nome; repetir isso num cabeçalho é a
     mesma informação em dois lugares, que é como as duas versões divergem.
     `tag` é o comando que embrulha o buraco — é o que separa um mould (onde
     a casa É [tgt[ph-x]]) de um template (onde o buraco basta). */
  function extractPlaceholders(bodySrc) {
    var res = parse(String(bodySrc || ""), { session:false });
    var out = [], seen = {};
    function scan(list, parentCanon) {
      (list || []).forEach(function (nd) {
        if (nd.canonical === "PH") {
          var nameNode = (nd.children || []).filter(function (c) { return c.slotName; })[0];
          var askNode = (nd.children || []).filter(function (c) { return c.literal; })[0];
          if (nameNode) {
            var key = String(nameNode.raw).toLowerCase();
            if (!seen[key]) {
              seen[key] = 1;
              out.push({ name:key, ask:askNode ? String(askNode.v) : "", tag:parentCanon || null });
            }
            return;
          }
        }
        if (nd.children && nd.children.length) scan(nd.children, nd.canonical || parentCanon);
      });
    }
    res.segments.forEach(function (sg) { scan(sg.children, null); });
    return out;
  }

  /* Vira <needs> no XML, e o que chega ao entregável é inglês. */
  function defaultAsk(name) {
    return "the " + String(name).replace(/[-_]+/g, " ").trim();
  }
  function slug(s) {
    /* sem tirar o acento primeiro, "Revisão" vira "revis-o": o acento cai no
       [^a-z0-9] e abre um hífen no meio da palavra. */
    return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().trim()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  /* ---- templates ---- */
  function builtinTemplates() {
    return (typeof GlyphTemplates !== "undefined" && GlyphTemplates && GlyphTemplates.templates) || {};
  }
  function userTemplates() { return lsGet(LS.templates, {}); }
  function userPackages() { return lsGet(LS.packages, {}); }
  function holesOf(body) {
    return extractPlaceholders(body).map(function (h) { return { name:h.name, ask:h.ask || defaultAsk(h.name) }; });
  }

  /* O motor precisa ser reavisado, não só a lista: sem isto um [--meu-template
     não expande, ele só aparece bonito na tela. */
  function refreshTemplates() {
    var merged = {}, bi = builtinTemplates(), us = userTemplates(), pk = asTemplates(userPackages(), holesOf);
    Object.keys(bi).forEach(function (k) { merged[k] = bi[k]; });
    Object.keys(pk).forEach(function (k) { merged[k] = pk[k]; });
    Object.keys(us).forEach(function (k) { merged[k] = us[k]; });
    Core.useTemplates({ templates: merged });
    return merged;
  }
  function saveUserTemplate(name, def) {
    var all = userTemplates();
    all[name] = def;
    if (!lsSet(LS.templates, all)) return false;
    refreshTemplates(); return true;
  }
  function deleteUserTemplate(name) {
    var all = userTemplates();
    delete all[name];
    lsSet(LS.templates, all);
    refreshTemplates();
  }

  /* O .md carrega o corpo numa cerca e nada além disso: o nome é o # e a
     descrição é o parágrafo. Os parâmetros NÃO viajam no arquivo — são lidos
     do corpo na importação, que é o mesmo caminho do editor. Um cabeçalho de
     parâmetros seria a terceira cópia da mesma lista. */
  function templateFromMarkdown(md) {
    var title = "", intro = [], code = [], fence = null;
    String(md || "").replace(/\r\n?/g, "\n").split("\n").forEach(function (ln) {
      if (/^\s*```/.test(ln)) {
        if (fence === null) { fence = []; return; }
        code.push(fence.join("\n")); fence = null; return;
      }
      if (fence !== null) { fence.push(ln); return; }
      var h1 = /^#\s+(.+)$/.exec(ln);
      if (h1 && !title) { title = h1[1].trim(); return; }
      if (/^#{2,}\s+/.test(ln)) return;
      if (ln.trim()) intro.push(ln.trim());
    });
    if (fence !== null && fence.length) code.push(fence.join("\n"));
    if (!title) return { error:t("mdNoTitle") };
    var body = code.join("\n").trim();
    if (!body) return { error:t("mdNoBody") };
    return { name:slug(title), gloss:intro.join(" "), body:body };
  }

  function templateToMarkdown(name, def) {
    return "# " + name + "\n\n" + (def.gloss || "") + "\n\n```glyph\n" + (def.body || "") + "\n```\n";
  }

  /* ---- moulds ---- */
  function userMoulds() { return lsGet(LS.moulds, []); }
  function mergedMoulds() { return MOULDS.concat(userMoulds()); }
  function saveUserMould(def) {
    var all = userMoulds(), at = -1;
    all.forEach(function (m, i) { if (m.id === def.id) at = i; });
    if (at >= 0) all[at] = def; else all.push(def);
    if (!lsSet(LS.moulds, all)) return false;
    return true;
  }
  function deleteUserMould(id) {
    lsSet(LS.moulds, userMoulds().filter(function (m) { return m.id !== id; }));
  }

  /* Uma fase é "## Rótulo" e o que vem abaixo dela. As cercas ``` são
     toleradas e ignoradas, para que o mesmo texto sirva no editor da tela e
     dentro do .md sem duas gramáticas. */
  function parseMouldPhases(text) {
    var blocks = [], cur = null;
    String(text || "").replace(/\r\n?/g, "\n").split("\n").forEach(function (ln) {
      var h = /^##\s+(.+)$/.exec(ln);
      if (h) { cur = { label:h[1].trim(), lines:[] }; blocks.push(cur); return; }
      if (/^\s*```/.test(ln)) return;
      if (!ln.trim()) return;
      if (!cur) { cur = { label:"Fase", lines:[] }; blocks.push(cur); }
      cur.lines.push(ln);
    });
    return blocks;
  }

  function mouldFromText(title, hint, bodyText) {
    if (!String(title || "").trim()) return { error:t("mldNoTitle") };
    var blocks = parseMouldPhases(bodyText);
    if (!blocks.length) return { error:t("mldNoPhase") };
    var warn = [], phases = [], total = 0, usedIds = {};
    blocks.forEach(function (b, k) {
      var holes = extractPlaceholders(b.lines.join("\n"));
      var slots = holes.map(function (h) {
        if (!h.tag) warn.push(t("mldLooseHole", esc(h.name)));
        var id = h.name;
        while (usedIds[id]) id = id + "-2";
        usedIds[id] = 1;
        return { id:id, tag:(h.tag || "INS").toLowerCase(), q:h.ask || defaultAsk(h.name) };
      });
      total += slots.length;
      phases.push({ id:slug(b.label) || ("fase-" + (k + 1)), label:b.label, note:"", slots:slots });
    });
    if (!total) return { error:t("mldNoSlot") };
    var id = slug(title) || "mould";
    var taken = {};
    mergedMoulds().forEach(function (m) { taken[m.id] = 1; });
    while (taken[id]) id = id + "-2";
    return {
      mould: { id:id, label:String(title).trim().toLowerCase().slice(0, 18), title:String(title).trim(),
               hint:String(hint || "").trim(), steps:false, phases:phases, user:true },
      warn: warn
    };
  }

  function mouldFromMarkdown(md) {
    var title = "", intro = [], rest = [], seen = false;
    String(md || "").replace(/\r\n?/g, "\n").split("\n").forEach(function (ln) {
      var h1 = /^#\s+(.+)$/.exec(ln);
      if (h1 && !title) { title = h1[1].trim(); return; }
      if (/^##\s+/.test(ln)) seen = true;
      if (seen) rest.push(ln);
      else if (ln.trim() && !/^\s*```/.test(ln)) intro.push(ln.trim());
    });
    return mouldFromText(title, intro.join(" "), rest.join("\n"));
  }

  function mouldToMarkdown(m) {
    var L = ["# " + (m.title || m.label), "", (m.hint || ""), ""];
    (m.phases || []).forEach(function (ph) {
      L.push("## " + ph.label, "", "```glyph");
      (ph.slots || []).forEach(function (s) {
        L.push("[" + s.tag + "[ph-" + s.id + "`" + String(s.q).replace(/`/g, "’") + "`]]");
      });
      L.push("```", "");
    });
    return L.join("\n");
  }
  function mouldToEditorText(m) {
    var L = [];
    (m.phases || []).forEach(function (ph) {
      L.push("## " + ph.label);
      (ph.slots || []).forEach(function (s) {
        L.push("[" + s.tag + "[ph-" + s.id + "`" + String(s.q).replace(/`/g, "’") + "`]]");
      });
      L.push("");
    });
    return L.join("\n").trim();
  }

  /* ---- ler um .md do disco ---- */
  function readMd(inputEl, onText) {
    var f = inputEl.files && inputEl.files[0];
    if (!f) return;
    var fr = new FileReader();
    fr.onload = function () { onText(String(fr.result)); inputEl.value = ""; };
    fr.onerror = function () { inputEl.value = ""; };
    fr.readAsText(f);
  }

  function showDiag(id, items, sev) {
    var el = $(id);
    if (!el) return;
    if (!items || !items.length) { el.innerHTML = ""; return; }
    el.innerHTML = items.map(function (m) {
      return '<div class="gap ' + (sev || "ask") + '"><span class="bar"></span>' +
        '<span class="txt">' + m + "</span></div>";
    }).join("");
  }

  /* ---- a lista de templates ---- */
  function drawTplList() {
    var bi = builtinTemplates(), us = userTemplates();
    var names = Object.keys(bi).concat(Object.keys(us).filter(function (k) { return !(k in bi); })).sort();
    $("tplCount").textContent = t("counts", names.length, Object.keys(us).length);
    $("tplList").innerHTML = names.map(function (n) {
      var def = us[n] || bi[n], mine = !!us[n];
      return '<div class="libRow" data-tpl="' + esc(n) + '">' +
        '<span class="nm">' + esc(n) + "</span>" +
        (mine ? '<span class="own">' + esc(t("mine")) + "</span>" : "") +
        '<span class="gl">' + esc(def.gloss || "") + "</span>" +
        '<span class="acts">' +
          '<button class="btn mini" type="button" data-act="use">' + esc(t("use")) + "</button>" +
          '<button class="btn mini" type="button" data-act="edit">' + esc(t("open")) + "</button>" +
          (mine ? '<button class="btn mini" type="button" data-act="del">' + esc(t("del")) + "</button>" : "") +
        "</span></div>";
    }).join("") || '<div class="none">' + t("noTemplates") + "</div>";
  }

  var tplEditing = null;
  function tplOpen(name) {
    var bi = builtinTemplates(), us = userTemplates();
    var def = (name && (us[name] || bi[name])) || { gloss:"", body:"" };
    tplEditing = name || null;
    $("tplName").value = name || "";
    $("tplGloss").value = def.gloss || "";
    $("tplBody").value = def.body || "";
    $("tplEditor").hidden = false;
    showDiag("tplDiag", []);
    tplPreview();
  }
  function tplPreview() {
    var holes = extractPlaceholders($("tplBody").value);
    $("tplParams").innerHTML = holes.length
      ? t("paramsRead", holes.map(function (h) {
          return "<code>" + esc(h.name) + "</code>"; }).join(" · "))
      : t("paramsNone");
  }
  function tplSave() {
    var name = slug($("tplName").value);
    var body = $("tplBody").value;
    if (!name) { showDiag("tplDiag", [t("needName")], "fix"); return; }
    if (!body.trim()) { showDiag("tplDiag", [t("needBody")], "fix"); return; }
    var def = {
      gloss: $("tplGloss").value.trim(),
      params: holesOf(body),
      body: body.trim()
    };
    if (tplEditing && tplEditing !== name) deleteUserTemplate(tplEditing);
    if (!saveUserTemplate(name, def)) {
      showDiag("tplDiag", [t("noWrite")], "fix");
      return;
    }
    tplEditing = name;
    $("tplName").value = name;
    drawTplList();
    showDiag("tplDiag", [t("savedTpl", esc(name))], "note");
    run();
  }

  /* ---- a lista de moulds ---- */
  function drawMldList() {
    var us = userMoulds();
    var all = mergedMoulds();
    $("mldCount").textContent = t("counts", all.length, us.length);
    $("mldList").innerHTML = all.map(function (m) {
      var mine = !!m.user;
      return '<div class="libRow" data-mld="' + esc(m.id) + '">' +
        '<span class="nm">' + esc(mLabel(m)) + "</span>" +
        (mine ? '<span class="own">' + esc(t("mine")) + "</span>" : "") +
        '<span class="gl">' + esc(mTitle(m) || "") + "</span>" +
        '<span class="acts">' +
          '<button class="btn mini" type="button" data-act="use">' + esc(t("use")) + "</button>" +
          '<button class="btn mini" type="button" data-act="edit">' + esc(t("open")) + "</button>" +
          (mine ? '<button class="btn mini" type="button" data-act="del">' + esc(t("del")) + "</button>" : "") +
        "</span></div>";
    }).join("") || '<div class="none">' + t("noMoulds") + "</div>";
  }

  var mldEditing = null;
  function mldOpen(id) {
    var m = id ? mouldById(id) : null;
    mldEditing = (m && m.user) ? m.id : null;
    $("mldTitle").value = m ? (m.title || "") : "";
    $("mldHint").value = m ? (m.hint || "") : "";
    $("mldBody").value = m ? mouldToEditorText(m) : "";
    $("mldEditor").hidden = false;
    showDiag("mldDiag", m && !m.user ? [t("builtinCopy")] : [], "note");
    mldPreview();
  }
  function mldPreview() {
    var blocks = parseMouldPhases($("mldBody").value);
    var n = 0;
    blocks.forEach(function (b) { n += extractPlaceholders(b.lines.join("\n")).length; });
    $("mldParams").innerHTML = blocks.length
      ? t("phasesRead", blocks.length, n)
      : t("phasesNone");
  }
  function mldSave() {
    var built = mouldFromText($("mldTitle").value, $("mldHint").value, $("mldBody").value);
    if (built.error) { showDiag("mldDiag", [built.error], "fix"); return; }
    if (mldEditing) built.mould.id = mldEditing;      // editar não duplica
    if (!saveUserMould(built.mould)) {
      showDiag("mldDiag", [t("noWrite")], "fix");
      return;
    }
    mldEditing = built.mould.id;
    drawMldList();
    showDiag("mldDiag", (built.warn || []).concat([t("saved")]), built.warn.length ? "ask" : "note");
  }

  /* Trocar de mould é a mesma coisa vinda de dois lugares: as fichas de cima
     (só os embutidos, para a fileira não crescer sem fim) e a lista de baixo. */
  function activateMould(id) {
    if (!mouldById(id)) return;
    state.mould = id; state.detached = false;
    state.slots = {}; state.steps = ["", ""]; state.junctions = [];
    rebuild();
  }

  /* o que se usa vai para a fonte, e a fonte se vê em *compor* */
  function callTemplate(name) {
    if (!state.detached) { state.detached = true; srcEl.readOnly = false; drawMould(); drawMouldPick(); }
    nav.go("compose", true);
    var ins = "[--" + name;
    var a = srcEl.selectionStart, z = srcEl.selectionEnd, v = srcEl.value;
    srcEl.value = v.slice(0, a) + ins + v.slice(z);
    srcEl.focus();
    srcEl.setSelectionRange(a + ins.length, a + ins.length);
    run();
  }
  /* uma fonte inteira aberta no lugar da que estava, que volta pelo desfazer
     do plano */
  function openSource(text, of) {
    undoStack.push(kept()); redoStack = [];
    setSource(text); placed = of || null;
    nav.go("compose");
  }

  /* ======================================================
     12. AS DUAS LÍNGUAS

     A ficha EN-EU existia no HTML desde sempre, sem ninguém escutando o
     clique: trocar de língua não fazia nada. O dicionário abaixo é a tela
     inteira, e o motor não entra nele — INSTR, STRUCT, META, EMO e SESSION
     já são inglês porque chegam ao entregável, então em EN a tabela de
     comandos passa a mostrar a glosa do próprio motor em vez da tradução
     pt-BR de CATS. A tradução que não precisa existir é a melhor.

     Vale notar o efeito colateral bom: a pergunta de cada casa do mould vira
     <needs> no XML, ou seja, chega ao entregável. Em EN ela finalmente sai em
     inglês, que é o que a fronteira de língua sempre pediu.
     ====================================================== */

  var I18N = {
    pt_BR: {
      docTitle: "Glyph — mould e motor",
      rule: "Mould pergunta, você responde o que souber. <strong>Casa vazia não bloqueia</strong>: vira <code>&lt;needs&gt;</code> no XML — mande incompleto, preencha com a resposta. Sem <kbd>shift</kbd>: humor <code>/frs/</code> · literal <code>'texto'</code> · teto e piso <code>pc[] pb[]</code> · retorno <code>r-</code>.",

      nvBar: "áreas", nvPanel: "seções", nvToggle: "menu", nvWho: "perfil em uso", nvLocal: "Tudo fica neste computador.",
      nvA_work: "Trabalho", nvA_library: "Biblioteca", nvA_account: "Perfil",
      nv_compose: "Compor", nv_plane: "Plano", nv_output: "Saída", nv_orders: "Ordens",
      nv_templates: "Templates", nv_moulds: "Moulds", nv_packages: "Pacotes", nv_commands: "Comandos", nv_profiles: "Perfis",
      nd_compose: "Responda ao mould ou escreva a fonte.", nd_plane: "O pacote desenhado, da esquerda para a direita.",
      nd_output: "O que o motor emite, e para onde.", nd_orders: "As séries e as Ordens da pasta aberta.",
      nd_templates: "Partes prontas, chamadas por nome.", nd_moulds: "Os questionários que escrevem a fonte.",
      nd_packages: "Seus <glyph-package>, lidos pelo motor.", nd_commands: "O vocabulário, com a fonte ao lado.",
      nd_profiles: "Cada perfil guarda o seu, sem internet.",

      pkTitle: "meus pacotes", pkImport: "importar .xml", pkExport: "exportar .xml", pkKeep: "guardar a fonte aberta",
      pkNamePh: "nome-do-pacote", pkNone: "Nenhum pacote.", pkEmpty: "Nada para guardar: vazio.",
      pkHelp: "Importe um <code>&lt;glyph-package&gt;</code> em <code>.xml</code> ou <code>.pgml</code>. Cada pacote se chama por <code>[--nome</code> em qualquer fonte.",
      pkTaken: "Guardado. [--{0} já expande.",

      pfTitle: "perfis", pfImport: "importar perfil", pfExport: "exportar", pfRename: "renomear", pfActive: "em uso",
      pfHelp: "O arquivo leva templates, moulds, pacotes, idioma e destino. O trabalho aberto fica aqui.",
      pfHolds: "{0} template(s) · {1} mould(s) · {2} pacote(s)", pfNewName: "Novo perfil", pfSure: "Apagar de vez?",
      pfTaken: "{0} importado. Clique em usar para trocar.", needName0: "Falta o nome.",
      pf_ProfileNotJson: "O arquivo não é JSON.", pf_NotAProfile: "O arquivo não é um perfil do Glyph.",
      pf_ProfileSchemaUnknown: "Versão de perfil desconhecida: {0}. Atualize o Glyph.",
      pf_ProfileMalformed: "Perfil recusado: {0} está malformado.",

      mouldWord: "mould",
      detach: "soltar do mould",
      attach: "voltar ao mould",
      detachedName: "mould · solto",
      detachedMsg: "Mould solto. Fonte editável à mão — <em>voltar ao mould</em> retoma as perguntas.",
      youAreHere: "você está aqui",
      stepsLabel: "os passos mínimos, em ordem",
      addStep: "+ passo",
      stepPh: "o que acontece no passo {0}",
      juncPh: "qual [cond] trata erro depois de {0} e antes de {1}?",
      saveName: "nome: ",
      saveNamePh: "meu-fluxo",
      phSteps: "qual o primeiro passo mínimo entre a partida e o alvo?",
      phErr: "condição de tratamento de erro entre passo {0} e {1}",
      condFail: "falha entre {0} e {1}",
      revText: "revisão técnica do resultado do fluxo",
      scruText: "escrutínio formal da lógica de execução",

      srcTitle: "fonte glyph",
      srcPh: "[rw[cr'api/pedidos.py'",

      tplTitle: "templates",
      tplHelp: "Templates com buracos <code>[ph-nome</code>. Os parâmetros saem do próprio corpo — não se declara nada duas vezes.",
      mldTitle: "meus moulds",
      mldHelp: "Cada fase é um <code>## Rótulo</code> seguido das casas, uma por linha, na forma <code>[tag[ph-id`a pergunta`]]</code>.",
      newOne: "novo",
      importMd: "importar .md",
      exportMd: "exportar .md",
      save: "salvar",
      close: "fechar",
      use: "usar",
      open: "abrir",
      del: "apagar",
      mine: "seu",
      counts: "{0} · {1} seus",
      fName: "nome",
      fGloss: "o que faz",
      fBody: "corpo (glyph)",
      fTitle: "título",
      fHint: "dica",
      fPhases: "fases e casas",
      tplNamePh: "meu-template",
      mldTitlePh: "Revisão de contrato",
      paramsRead: "parâmetros lidos do corpo: {0}",
      paramsNone: "nenhum <code>[ph-</code> no corpo — o template não tem buraco para preencher.",
      phasesRead: "{0} fase(s), {1} casa(s) lidas do corpo.",
      phasesNone: "nenhuma fase — comece uma linha com <code>## </code>.",
      noTemplates: "nenhum template.",
      noMoulds: "nenhum mould.",
      savedTpl: "gravado. <code>[--{0}</code> já expande.",
      saved: "gravado.",
      readFromFile: "lido do arquivo. Confira e salve.",
      builtinCopy: "este é embutido: salvar cria uma cópia sua.",
      needName: "falta o nome do template.",
      needBody: "falta o corpo do template.",
      noWrite: "o navegador não deixou gravar (cota ou aba anônima).",
      mdNoTitle: "falta o título: a primeira linha precisa ser <code># nome</code>.",
      mdNoBody: "falta o corpo: um bloco cercado por <code>```</code> com o glyph do template.",
      mldNoTitle: "falta o título do mould.",
      mldNoPhase: "nenhuma fase: comece uma linha com <code>## </code> e o rótulo.",
      mldNoSlot: "nenhuma casa: cada linha é <code>[tag[ph-id`a pergunta`]]</code>.",
      mldLooseHole: "<code>[ph-{0}</code> sem comando em volta — virou <code>[ins</code>.",

      cmdsTitle: "comandos por categoria",
      findPh: "buscar por sentido: revisar, condição, arredonda…",
      all: "tudo",
      catConta: "Conta", catPunct: "Pontuação", catHumor: "Humor", catAtalhos: "Atalhos",
      capConta: "só dentro de [logic]",
      capPunct: "fora dos colchetes",
      capHumor: "desambigua a ênfase quando o comando é vago",
      capSession: "Seus atalhos",
      capSessionNote: "vocabulário de sessão",
      nothingFor: "nada com “{0}”",
      notExist: "não existe", pinAt: "fixa {0} · linha {1}: {2}", pinNone: "fixa {0}: nada",
      pinChain: "cada tipo da cadeia é fixado",

      xmlEdit: "editar", xmlApply: "aplicar",
      copy: "copiar", download: "baixar", emitOrder: "emitir ORD",
      gapsTitle: "o que falta dizer",
      planeTitle: "plano", planeCount: "{0} nó(s) · {1} ligação(ões)",
      pnNest: "aninha", pnChain: "encadeia", pnItem: "item", pnSequence: "sequência",
      pnReference: "referência", pnResult: "resultado", pnCall: "chamada",
      pnSegment: "segmento", pnOperand: "operando", pnSocket: "pergunta aqui",
      pnOmitted: "nós omitidos", pnOnPackage: "no pacote",
      edBar: "editar a árvore", edLink: "ligar", edPick: "escolha a outra ponta no plano", edOperand: "operando",
      edWrite: "escrever", edUp: "subir", edDown: "descer", edRemove: "remover", edLift: "subir o que ele guarda",
      edDrop: "remover tudo", edPlace: "colocar", edWrap: "envolver", edName: "nome", edRetype: "mudar o tipo",
      edCut: "cortar", edMove: "mover a ponta", edUndo: "desfazer", edRedo: "refazer", edBack: "devolver ao lugar", edRefused: "recusado",
      edDone: "feito", edCancel: "cancelar",
      srTitle: "ordens", srCheck: "conferir", srCount: "{0} série(s)", srCountWrong: "{0} série(s) · {1} fora do lugar",
      srNoFolder: "Nenhuma pasta aberta.", srPath: "caminho completo da pasta de ordens", srChange: "trocar a pasta",
      srStart: "nova EMS", srName: "título da EMS", srStartIt: "criar", srSave: "salvar {0}", srDraft: "salvar rascunho",
      srDrafts: "rascunhos", srDraftExists: "{0} já é um rascunho desta série. Escrever por cima?",
      srLoad: "carregar", srSpec: "carregar a spec", srNew: "nova ORD", srPlane: "plano", srList: "lista",
      srPlaneOf: "plano de {0}", srAway: "fora desta série", srEmit: "emitir aqui", srNone: "nenhuma ORD.",
      srLoose: "NEM · ORDs soltas", srHeld: "{0} fora do lugar", srMenu: "menu de {0}", srDest: "Destination...",
      srMisplaced: "Esta ORD está fora do lugar. O Explorer sugere uma correção:",
      srMove: "Mover para...", srAdd: "Adicionar à EMS", srRemove: "Remover ORD", srCategory: "Mover para a categoria",
      srMisplacedEms: "Esta EMS está fora do lugar. O Explorer sugere uma correção:", srConfirm: "confirmar",
      srAdapt: "adaptar e emitir", srNoSource: "{0} não guarda .pgml.",
      targetTitle: "destino",
      fHarness: "harness", fModel: "modelo", fRole: "papel",
      tgWrites: "escreve", tgRegisters: "registra", tgHeader: "cabeçalho",
      tgSoon: "ainda não ligado",
      tgPending: "A seleção é lembrada e mostra para onde o bundle vai. Ela ainda não altera .xml, .json nem .hgml — quem passa a lê-la é o emissor de bundle.",
      copied: "copiado", copyFail: "selecione e copie",

      labFix: "erro", labAsk: "falta", labNote: "nota",
      complete: "<b>Completo.</b> Copie e mande.",
      pickOne: "Escolha um mould ou escreva a fonte.",
      toFix: "{0} a consertar · ", toSay: "{0} a dizer", notes: "{0} nota(s)",
      stat: "{0} bloco(s) · {1} comando(s) · {2} linhas de xml",
      footer: "o xml não faz nada sozinho — ele é o recado pra mim"
    },

    en: {
      docTitle: "Glyph — mould and engine",
      rule: "The mould asks, you answer what you know. <strong>An empty field does not block</strong>: it becomes <code>&lt;needs&gt;</code> in the XML — send it incomplete and let the answer fill it. No <kbd>shift</kbd> needed: mood <code>/frs/</code> · literal <code>'text'</code> · ceiling and floor <code>pc[] pb[]</code> · return <code>r-</code>.",

      nvBar: "areas", nvPanel: "sections", nvToggle: "menu", nvWho: "profile in use", nvLocal: "Everything stays on this computer.",
      nvA_work: "Work", nvA_library: "Library", nvA_account: "Profile",
      nv_compose: "Compose", nv_plane: "Plane", nv_output: "Output", nv_orders: "Orders",
      nv_templates: "Templates", nv_moulds: "Moulds", nv_packages: "Packages", nv_commands: "Commands", nv_profiles: "Profiles",
      nd_compose: "Answer the mould, or write the source.", nd_plane: "The package drawn, from left to right.",
      nd_output: "What the engine emits, and where to.", nd_orders: "The series and Orders of the open folder.",
      nd_templates: "Ready parts, called by name.", nd_moulds: "The questions that write the source.",
      nd_packages: "Your own <glyph-package>s, read by the engine.", nd_commands: "The vocabulary, with the source beside it.",
      nd_profiles: "Each profile keeps its own, offline.",

      pkTitle: "my packages", pkImport: "import .xml", pkExport: "export .xml", pkKeep: "keep the open source",
      pkNamePh: "package-name", pkNone: "No packages.", pkEmpty: "Nothing to keep: it is empty.",
      pkHelp: "Import a <code>&lt;glyph-package&gt;</code> as <code>.xml</code> or <code>.pgml</code>. Any source calls a package by <code>[--name</code>.",
      pkTaken: "Kept. [--{0} expands now.",

      pfTitle: "profiles", pfImport: "import profile", pfExport: "export", pfRename: "rename", pfActive: "in use",
      pfHelp: "The file carries templates, moulds, packages, language and destination. The open work stays here.",
      pfHolds: "{0} template(s) · {1} mould(s) · {2} package(s)", pfNewName: "New profile", pfSure: "Delete for good?",
      pfTaken: "{0} imported. Press use to switch.", needName0: "The name is missing.",
      pf_ProfileNotJson: "The file is not JSON.", pf_NotAProfile: "The file is not a Glyph profile.",
      pf_ProfileSchemaUnknown: "Unknown profile version: {0}. Update Glyph.",
      pf_ProfileMalformed: "Profile refused: {0} is malformed.",

      mouldWord: "mould",
      detach: "detach mould",
      attach: "re-attach mould",
      detachedName: "mould · detached",
      detachedMsg: "Mould detached. The source is yours to edit — <em>re-attach mould</em> brings the questions back.",
      youAreHere: "you are here",
      stepsLabel: "the smallest steps, in order",
      addStep: "+ step",
      stepPh: "what happens at step {0}",
      juncPh: "which [cond] handles failure after {0} and before {1}?",
      saveName: "name: ",
      saveNamePh: "my-flow",
      phSteps: "what is the smallest first step between start and target?",
      phErr: "error-handling condition between step {0} and {1}",
      condFail: "failure between {0} and {1}",
      revText: "technical review of the flow's result",
      scruText: "formal scrutiny of the execution logic",

      srcTitle: "glyph source",
      srcPh: "[rw[cr'api/orders.py'",

      tplTitle: "templates",
      tplHelp: "Templates with <code>[ph-name</code> holes. The parameters come from the body itself — nothing is declared twice.",
      mldTitle: "my moulds",
      mldHelp: "Each phase is a <code>## Label</code> followed by its fields, one per line, written <code>[tag[ph-id`the question`]]</code>.",
      newOne: "new",
      importMd: "import .md",
      exportMd: "export .md",
      save: "save",
      close: "close",
      use: "use",
      open: "open",
      del: "delete",
      mine: "yours",
      counts: "{0} · {1} yours",
      fName: "name",
      fGloss: "what it does",
      fBody: "body (glyph)",
      fTitle: "title",
      fHint: "hint",
      fPhases: "phases and fields",
      tplNamePh: "my-template",
      mldTitlePh: "Contract review",
      paramsRead: "parameters read from the body: {0}",
      paramsNone: "no <code>[ph-</code> in the body — this template has no hole to fill.",
      phasesRead: "{0} phase(s), {1} field(s) read from the body.",
      phasesNone: "no phase yet — start a line with <code>## </code>.",
      noTemplates: "no templates.",
      noMoulds: "no moulds.",
      savedTpl: "saved. <code>[--{0}</code> expands now.",
      saved: "saved.",
      readFromFile: "read from the file. Check it and save.",
      builtinCopy: "this one is built in: saving makes a copy of your own.",
      needName: "the template needs a name.",
      needBody: "the template needs a body.",
      noWrite: "the browser refused to store it (quota, or a private window).",
      mdNoTitle: "no title: the first line must be <code># name</code>.",
      mdNoBody: "no body: a block fenced with <code>```</code> holding the glyph.",
      mldNoTitle: "the mould needs a title.",
      mldNoPhase: "no phase: start a line with <code>## </code> and the label.",
      mldNoSlot: "no fields: each line is <code>[tag[ph-id`the question`]]</code>.",
      mldLooseHole: "<code>[ph-{0}</code> has no command around it — it became <code>[ins</code>.",

      cmdsTitle: "commands by category",
      findPh: "search by meaning: review, condition, round…",
      all: "all",
      catConta: "Maths", catPunct: "Punctuation", catHumor: "Mood", catAtalhos: "Shortcuts",
      capConta: "inside [logic] only",
      capPunct: "outside the brackets",
      capHumor: "settles the emphasis when the command is vague",
      capSession: "Your shortcuts",
      capSessionNote: "session vocabulary",
      nothingFor: "nothing matching “{0}”",
      notExist: "does not exist", pinAt: "pins {0} · line {1}: {2}", pinNone: "pins {0}: nothing",
      pinChain: "each type of the chain is pinned",

      xmlEdit: "edit", xmlApply: "apply",
      copy: "copy", download: "download", emitOrder: "emit ORD",
      gapsTitle: "what is left to say",
      planeTitle: "plane", planeCount: "{0} node(s) · {1} link(s)",
      pnNest: "nest", pnChain: "chain", pnItem: "item", pnSequence: "sequence",
      pnReference: "reference", pnResult: "result", pnCall: "call",
      pnSegment: "segment", pnOperand: "operand", pnSocket: "asks here",
      pnOmitted: "nodes omitted", pnOnPackage: "on the package",
      edBar: "edit the tree", edLink: "link", edPick: "choose the other end on the plane", edOperand: "operand",
      edWrite: "write", edUp: "up", edDown: "down", edRemove: "remove", edLift: "lift what it holds",
      edDrop: "remove all", edPlace: "place", edWrap: "wrap", edName: "name", edRetype: "change type",
      edCut: "cut", edMove: "move the end", edUndo: "undo", edRedo: "redo", edBack: "back to its place", edRefused: "refused",
      edDone: "done", edCancel: "cancel",
      srTitle: "orders", srCheck: "check", srCount: "{0} series", srCountWrong: "{0} series · {1} misplaced",
      srNoFolder: "No folder open.", srPath: "whole path of the orders folder", srChange: "change folder",
      srStart: "new EMS", srName: "title of the EMS", srStartIt: "create", srSave: "save {0}", srDraft: "save draft",
      srDrafts: "drafts", srDraftExists: "{0} is a draft of this series already. Write over it?",
      srLoad: "load", srSpec: "load the spec", srNew: "new ORD", srPlane: "plane", srList: "list",
      srPlaneOf: "plane of {0}", srAway: "not in this series", srEmit: "emit here", srNone: "no ORD.",
      srLoose: "NEM · loose ORDs", srHeld: "{0} misplaced", srMenu: "menu of {0}", srDest: "Destination...",
      srMisplaced: "This ORD is actually misplaced. The Explorer suggests a correction for this:",
      srMove: "Move to...", srAdd: "Add to EMS", srRemove: "Remove ORD", srCategory: "Move to category",
      srMisplacedEms: "This EMS is actually misplaced. The Explorer suggests a correction for this:", srConfirm: "confirm",
      srAdapt: "adapt and emit", srNoSource: "{0} holds no .pgml.",
      targetTitle: "destination",
      fHarness: "harness", fModel: "model", fRole: "role",
      tgWrites: "writes", tgRegisters: "registers", tgHeader: "header",
      tgSoon: "not wired yet",
      tgPending: "The selection is remembered and shows where the bundle will land. It does not yet change .xml, .json or .hgml — the bundle emitter is what will read it.",
      copied: "copied", copyFail: "select it and copy",

      labFix: "error", labAsk: "missing", labNote: "note",
      complete: "<b>Complete.</b> Copy it and send.",
      pickOne: "Pick a mould, or write the source.",
      toFix: "{0} to fix · ", toSay: "{0} to say", notes: "{0} note(s)",
      stat: "{0} block(s) · {1} command(s) · {2} lines of xml",
      footer: "the xml does nothing on its own — it is the message to me"
    }
  };

  /* t("chave", a, b) — {0} e {1} saem dos argumentos. Sem língua achada,
     devolve a chave: aparecer cru na tela é melhor que sumir sem rastro. */
  function t(key) {
    var dict = I18N[state.lang] || I18N.pt_BR;
    var s = dict[key];
    if (s === undefined) s = I18N.pt_BR[key];
    if (s === undefined) return key;
    var args = arguments;
    return String(s).replace(/\{(\d+)\}/g, function (m, i) {
      var v = args[Number(i) + 1];
      return v === undefined ? m : v;
    });
  }

  /* A tela estática pede tradução por atributo, não por getElementById em
     lista: o HTML diz qual chave é a sua e este laço não precisa saber quantos
     painéis existem. */
  function applyStaticLang() {
    document.documentElement.lang = (state.lang === "en") ? "en" : "pt-BR";
    document.title = t("docTitle");
    var el;
    var byText = document.querySelectorAll("[data-i18n]");
    for (var i = 0; i < byText.length; i++) {
      el = byText[i]; el.textContent = t(el.getAttribute("data-i18n"));
    }
    var byHtml = document.querySelectorAll("[data-i18n-html]");
    for (i = 0; i < byHtml.length; i++) {
      el = byHtml[i]; el.innerHTML = t(el.getAttribute("data-i18n-html"));
    }
    var byPh = document.querySelectorAll("[data-i18n-ph]");
    for (i = 0; i < byPh.length; i++) {
      el = byPh[i]; el.placeholder = t(el.getAttribute("data-i18n-ph"));
    }
    var byAria = document.querySelectorAll("[data-i18n-aria]");
    for (i = 0; i < byAria.length; i++) {
      el = byAria[i]; el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria")));
    }
  }


  /* ---- de qual língua sai cada dado ----
     O overlay MOULDS_EN é consultado por id; faltando a chave, cai no pt-BR
     daquele pedaço em vez de sumir. Mould do usuário nunca tem overlay — foi
     ele quem escreveu, na língua que quis. */
  function enOn() { return state.lang === "en"; }
  function mouldEn(m) {
    return (enOn() && typeof MOULDS_EN !== "undefined" && MOULDS_EN && m) ? MOULDS_EN[m.id] : null;
  }
  function mLabel(m) { var e = mouldEn(m); return (e && e.label) || m.label; }
  function mTitle(m) { var e = mouldEn(m); return (e && e.title) || m.title || m.label; }
  function mHint(m)  { var e = mouldEn(m); return (e && e.hint)  || m.hint || ""; }
  function phLabel(m, ph) {
    var e = mouldEn(m);
    return (e && e.phases && e.phases[ph.id] && e.phases[ph.id].label) || ph.label;
  }
  function phNote(m, ph) {
    var e = mouldEn(m);
    if (e && e.phases && e.phases[ph.id]) return e.phases[ph.id].note;
    return ph.note;
  }
  function slotQ(m, slot) {
    var e = mouldEn(m);
    return (e && e.slots && e.slots[slot.id]) || slot.q;
  }
  function extraQ(x) {
    return (enOn() && typeof EXTRAS_EN !== "undefined" && EXTRAS_EN && EXTRAS_EN[x.id]) || x.q;
  }
  function sampleEn(k) {
    return (enOn() && typeof SAMPLES_EN !== "undefined" && SAMPLES_EN) ? SAMPLES_EN[k] : null;
  }
  function sampleLabel(p, k) { var e = sampleEn(k); return (e && e.label) || p.label; }
  /* a fonte do exemplo também: um exemplo em pt-BR numa tela em inglês ensina
     a sintaxe e atrapalha a leitura ao mesmo tempo. */
  function sampleSrc(p, k) { var e = sampleEn(k); return (e && e.src) || p.src; }

  /* CATS é dado de interface e pt-BR por desenho (o comentário no motor diz
     isso). Aqui está só a metade inglesa: rótulo e nota da categoria. As 104
     glosas de comando NÃO estão — INSTR, STRUCT e META já as têm em inglês
     porque viram nome de elemento no XML, e cmdGloss() vai buscar lá. Uma
     tradução que já existe não se escreve de novo. */
  var CATS_EN = {
    acao:       ["Action",    "operate on something that already exists"],
    juizo:      ["Judgement", "measure something that already exists"],
    pergunta:   ["Question",  "ask for what is not there yet"],
    enquadre:   ["Framing",   "say what kind of thing this is"],
    contexto:   ["Context",   "what surrounds the request"],
    condicao:   ["Condition", "when it applies and when it does not"],
    limite:     ["Limit",     "where it must not go"],
    raciocinio: ["Reasoning", "how to get there"],
    rumo:       ["Course",    "where it is heading"],
    intensidade:["Intensity", "how strongly"],
    frame:      ["Frame",     "pieces of structure and template"],
    marca:      ["Mark",      "notes on the message itself"]
  };
  function catLabel(c) { var e = enOn() && CATS_EN[c.id]; return e ? e[0] : c.label; }
  function catNote(c)  { var e = enOn() && CATS_EN[c.id]; return e ? e[1] : c.note; }

  /* Em EN a glosa vem do próprio motor: classify() devolve o texto que já
     virou <criticise> no XML, então a tabela de comandos passa a falar a
     mesma língua que o entregável. Em pt-BR segue PTBR, que é CATS. */
  function cmdGloss(canonical) {
    if (!enOn()) return PTBR[canonical] || "";
    var cl = classify(canonical, OPTS);
    return (cl && cl.gloss) || PTBR[canonical] || "";
  }

  function drawLangPick() {
    var chips = $("langPicker").querySelectorAll(".chip");
    for (var i = 0; i < chips.length; i++)
      chips[i].setAttribute("aria-pressed", String(chips[i].getAttribute("data-lang") === state.lang));
  }

  function syncOptsLang() { OPTS.lang = (state.lang === "en") ? "en" : "pt"; }

  function setLang(lang) {
    if (!I18N[lang] || lang === state.lang) return;
    state.lang = lang;
    syncOptsLang();
    lsSet(LS.lang, lang);
    applyStaticLang();
    drawLangPick();
    /* tudo que é desenhado por JS precisa ser redesenhado: o dicionário só
       alcança o que passar por t() de novo. */
    drawCatRow(); drawCmds(); drawSamples();
    drawTplList(); drawMldList(); drawTarget(); series.draw();
    nav.draw(); packages.draw(); profiles.draw();
    /* o resumo dos parâmetros é texto traduzido dentro de um editor que pode
       estar aberto na hora da troca — sem isto ele fica na língua anterior. */
    if (!$("tplEditor").hidden) tplPreview();
    if (!$("mldEditor").hidden) mldPreview();
    drawMouldPick(); drawMould();
    if (!state.detached) srcEl.value = buildGlyph(state);
    run();
  }

  /* a língua entra antes do primeiro desenho: restaurada depois, a tela
     nasceria em pt-BR e piscaria para o inglês na frente de quem escolheu EN. */
  state.lang = lsGet(LS.lang, "pt_BR");
  if (!I18N[state.lang]) state.lang = "pt_BR";
  syncOptsLang();

  /* destino e aba ativa saem do localStorage pelo mesmo motivo da lingua:
     restaurados depois do primeiro desenho, a tela piscaria. */
  state.target = lsGet(LS.target, { harness:"claude-code", model:"inherit", role:"dv" });
  state.tab = lsGet(LS.tab, "xml");

  /* os templates e os pacotes entram antes da primeira leitura: a fonte que
     volta pode chamar um deles */
  refreshTemplates();
  restoreWork();
  drawSamples();
  drawMouldPick();
  bindMould();
  drawCatRow();
  drawCmds();
  bindTabs();
  bindTarget();
  drawTarget();
  rebuild();   // v1.0.9: era sync(false), função que nunca existiu — o bootstrap
               // morria aqui e o painel de XML nascia vazio.
  setTab(state.tab);   // depois de rebuild(): pinta a aba com conteudo ja calculado


  /* ---- baixar e copiar: uma barra, agindo sobre a aba ativa ----
     Eram oito botões, dois por formato, espalhados por três cards. O par
     agora é um só e pergunta à aba qual conteúdo entregar — o botão É o
     botão daquela aba sem precisar existir quatro vezes. */
  onBtn("ordEmit", emitOrder);
  onBtn("outDl", function () {
    var tab = TABS[state.tab];
    downloadText(stamp(tab.ext), tab.mime, tab.get());
  });
  wireCopyButton("outCopy", "copy", function () { return TABS[state.tab].get(); });

  /* ---- xml editável ---- */
  onBtn("xmlEdit", function () { state.xmlEditing ? xmlApply() : xmlEditOn(); });

  /* ---- templates ---- */
  onBtn("tplNew", function () { tplOpen(null); });
  onBtn("tplImport", function () { $("tplFile").click(); });
  $("tplFile").addEventListener("change", function () {
    readMd($("tplFile"), function (md) {
      var got = templateFromMarkdown(md);
      if (got.error) { $("tplEditor").hidden = false; showDiag("tplDiag", [got.error], "fix"); return; }
      tplEditing = null;
      $("tplName").value = got.name;
      $("tplGloss").value = got.gloss;
      $("tplBody").value = got.body;
      $("tplEditor").hidden = false;
      tplPreview();
      showDiag("tplDiag", [t("readFromFile")], "note");
    });
  });
  onBtn("tplSave", tplSave);
  onBtn("tplCancel", function () { $("tplEditor").hidden = true; tplEditing = null; });
  onBtn("tplExport", function () {
    var name = slug($("tplName").value) || "template";
    downloadText(name + ".md", "text/markdown",
      templateToMarkdown(name, { gloss:$("tplGloss").value, body:$("tplBody").value }));
  });
  $("tplBody").addEventListener("input", tplPreview);
  $("tplList").addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest("button[data-act]") : null;
    if (!b) return;
    var row = b.closest(".libRow"), name = row && row.getAttribute("data-tpl");
    if (!name) return;
    var act = b.getAttribute("data-act");
    if (act === "use") callTemplate(name);
    else if (act === "edit") tplOpen(name);
    else if (act === "del") { deleteUserTemplate(name); drawTplList(); run(); }
  });

  /* ---- moulds ---- */
  onBtn("mldNew", function () { mldOpen(null); });
  onBtn("mldImport", function () { $("mldFile").click(); });
  $("mldFile").addEventListener("change", function () {
    readMd($("mldFile"), function (md) {
      var got = mouldFromMarkdown(md);
      if (got.error) { $("mldEditor").hidden = false; showDiag("mldDiag", [got.error], "fix"); return; }
      mldEditing = null;
      $("mldTitle").value = got.mould.title;
      $("mldHint").value = got.mould.hint;
      $("mldBody").value = mouldToEditorText(got.mould);
      $("mldEditor").hidden = false;
      mldPreview();
      showDiag("mldDiag", (got.warn || []).concat([t("readFromFile")]),
        got.warn.length ? "ask" : "note");
    });
  });
  onBtn("mldSave", mldSave);
  onBtn("mldCancel", function () { $("mldEditor").hidden = true; mldEditing = null; });
  onBtn("mldExport", function () {
    var built = mouldFromText($("mldTitle").value, $("mldHint").value, $("mldBody").value);
    if (built.error) { showDiag("mldDiag", [built.error], "fix"); return; }
    downloadText(built.mould.id + ".md", "text/markdown", mouldToMarkdown(built.mould));
  });
  $("mldBody").addEventListener("input", mldPreview);
  $("mldList").addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest("button[data-act]") : null;
    if (!b) return;
    var row = b.closest(".libRow"), id = row && row.getAttribute("data-mld");
    if (!id) return;
    var act = b.getAttribute("data-act");
    if (act === "use") { activateMould(id); nav.go("compose"); }
    else if (act === "edit") mldOpen(id);
    else if (act === "del") {
      deleteUserMould(id);
      if (state.mould === id) { state.mould = MOULDS[0].id; state.slots = {}; }
      drawMldList(); rebuild();
    }
  });

  /* ---- as ordens (EMS-004 ORD-0005) ----
     A pasta de Ordens que o app abriu, pelas rotas `/orders`: a superfície
     mostra o que a linha de comando responde e não calcula nada por conta. */
  var series = mountSeries($("series"), {
    t: t,
    source: function () { return srcEl.value; },
    load: openSource,
    count: function (n, wrong) { $("srCount").textContent = n == null ? "" : wrong ? t("srCountWrong", n, wrong) : t("srCount", n); },
    ask: askOrders
  });
  onBtn("srCheck", function () { series.check(); });

  /* ---- pacotes ---- */
  function readFiles(input, each) {
    Array.prototype.forEach.call(input.files || [], function (f) {
      f.text().then(function (text) { each(f.name, text); });
    });
    input.value = "";
  }
  var packages = mountPackages($("packages"), {
    t: t,
    read: userPackages,
    write: function (all) { if (!lsSet(LS.packages, all)) return false; refreshTemplates(); run(); return true; },
    taken: function () { return Object.keys(builtinTemplates()).concat(Object.keys(userTemplates())); },
    source: function () { return srcEl.value; },
    fromXML: function (xml) { return Core.fromXML(xml, OPTS); },
    toXML: function (src) { return buildXml(parse(tokenize(src), OPTS).segments); },
    use: callTemplate,
    open: function (src) { openSource(src); },
    download: function (name, text) { downloadText(name, "application/xml", text); },
    plain: function (html) { return new DOMParser().parseFromString(html, "text/html").body.textContent; },
    count: function (n) { $("pkCount").textContent = n || ""; }
  });
  onBtn("pkImport", function () { $("pkFile").click(); });
  $("pkFile").addEventListener("change", function () { readFiles($("pkFile"), packages.take); });
  onBtn("pkKeep", function () { packages.keepSource($("pkName").value); $("pkName").value = ""; });
  $("pkName").addEventListener("keydown", function (ev) { if (ev.key === "Enter") $("pkKeep").click(); });

  /* ---- perfis ---- */
  function drawWho() {
    var me = Profiles.all().filter(function (p) { return p.id === profile; })[0];
    $("nvWho").textContent = me ? me.name : "";
  }
  var profiles = mountProfiles($("profiles"), {
    t: t, profiles: Profiles, engine: Core.VERSION || null,
    download: function (name, text) { downloadText(name, "application/json", text); },
    /* cada parte da tela lê o perfil ao nascer; nascer de novo é a troca inteira */
    switched: function () { writeWork(); location.reload(); },
    changed: drawWho
  });
  onBtn("pfNew", profiles.create);
  onBtn("pfImport", function () { $("pfFile").click(); });
  $("pfFile").addEventListener("change", function () { readFiles($("pfFile"), function (name, text) { profiles.take(text); }); });
  onBtn("nvWho", function () { nav.go("profiles"); });

  /* a ficha EN-EU estava no HTML desde o começo sem ninguém escutando */
  $("langPicker").addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest(".chip") : null;
    if (!b) return;
    setLang(b.getAttribute("data-lang"));
  });

  drawTplList();
  drawMldList();
  restoreCollapse();
  bindCollapse();
  bindSummaryGuard();
  drawLangPick();
  drawWho();
  applyStaticLang();

  /* a navegação (glyph-nav.js): por último, porque é ela que mostra a tela */
  var nav = mountNav(document, {
    t: t, start: lsGet(LS.section, "compose"), open: lsGet(LS.menu, true),
    shown: function (id) {
      lsSet(LS.section, id);
      if (id === "plane") drawPlane(lastRes);
      if (id === "profiles") profiles.draw();
    },
    menu: function (open) { lsSet(LS.menu, open); }
  });
  drawPlane(lastRes);


  window.__glyph = {
    setTab:setTab, drawTarget:drawTarget, TABS:TABS,
    tokenize:tokenize, parse:parse, buildXml:buildXml, colorize:colorize, renderLit:renderLit,
    parseLogic:parseLogic, expandExpr:expandExpr, freeVars:freeVars, classify:classify, walk:walk,
    buildGlyph:buildGlyph, countPhase:countPhase, mouldById:mouldById,
    MOULDS:MOULDS, CATS:CATS, SAMPLES:SAMPLES, INSTR:INSTR, EMO:EMO, FRAMES:FRAMES,
    SESSION:SESSION, ALIAS:ALIAS, LOGIC_OPS:LOGIC_OPS, PTBR:PTBR, CAT_OF:CAT_OF
  };
})();
