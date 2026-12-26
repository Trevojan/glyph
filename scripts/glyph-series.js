/* ============================================================
   glyph-series.js — the EMS surface of the page (EMS-004 ORD-0005)

   The series of the folder the app opened, shown by title: load an Order or a
   spec into the source, start an Order from the pattern its series declares,
   emit the source into the series, and the `-Repair-` menu over what
   `glyph --repair` queues (RP-4 b, .ux/explorer/README.md). It computes
   nothing of an Order itself: every read is a route of `/orders`, and every act
   is the command line's own answer, shown as it came (ORD-0004). An act that
   moves, removes or adapts an Order shows what the command line would do first,
   and writes only when the user confirms it (RP-2 a).

   What stands behind the surface since the answers of 2026-12-26: the page names
   the folder and the app keeps it (EM-3 a), starts a series (EM-1 a), saves a
   loaded Order over itself while it has not started, or as the new Order that
   overrides it (EM-2 c), and keeps drafts (EM-4 b).

   An open series is a list of its Orders, or a plane of them (EMS-003
   ORD-0006): each Order a node, and each edge its manifest declares a connector.

   The builders are pure and exported, so the suite reads them with no page.
   ============================================================ */

import { GEOM, marker } from "./glyph-plane.js";

export function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/* the number `--bundle` gives the next Order of a series, for its name in the
   source: the highest `ORD-####` it holds in any category, plus one */
export function nextOrder(orders) {
  let n = 0;
  (orders || []).forEach(o => { const m = /(?:^|\/)ORD-(\d{4})$/.exec(o); if (m) n = Math.max(n, +m[1]); });
  return "ORD-" + String(n + 1).padStart(4, "0");
}

/* the path of a spec as an Order writes it: from the repository, never from
   the machine */
export function specPath(folder, id) {
  const f = String(folder || "").replace(/\\/g, "/").replace(/\/+$/, "");
  const at = f.lastIndexOf(".guidelines");
  return (at >= 0 ? f.slice(at) + "/" : "") + id + "/" + id + ".pgml";
}

/* a new Order of a series: the declaration its `EMS.json` patterns, the claim
   to the series, and one hole for each thing only its author knows */
export function skeleton(series, folder) {
  const next = nextOrder(series.orders);
  let cfg = {};
  try { cfg = JSON.parse(series.ems || "{}"); } catch (e) { cfg = {}; }
  const pattern = (cfg.xsd || []).find(x => x.kind === "block") || (cfg.xsd || []).find(x => x.kind === "section") ||
    { kind: "block", name: "ORD-####-…" };
  const name = pattern.name.replace("####", next.slice(4)).replace("…", "name");
  return "[" + pattern.kind + "'" + name + "'\n" +
    "  [ref'EMS']\n" +
    (series.spec ? "  [ctx'the spec of " + series.id + "','" + specPath(folder, series.id) + "']\n" : "") +
    "  [tgt[ph-target`what this Order commissions`]]\n" +
    "  [ins[ph-step`the first thing to do`]]\n" +
    "  [cnst[ph-limit`what it may not change`]]\n" +
    "  [val[ph-check`what is seen when it is done`]]\n" +
    "];\n";
}

/* the name a source is kept under as a draft: the draft it came from, else the
   `ORD-####` it declares or the whole name, else the next number */
export function draftName(src, loaded, series) {
  if (loaded && loaded.draft && loaded.series === series.id) return loaded.draft;
  const m = /^\s*\[[a-z]+'([A-Za-z0-9_-]+)'/i.exec(src || "");
  return m ? (/^ORD-\d{4}(?=-|$)/.exec(m[1]) || [m[1]])[0] : nextOrder(series.orders);
}

/* the places an Order of a series keeps its nodes at, in the `EMS.json` of the
   series (EMS-003 ORD-0006, V4) */
export function placesOf(ems, order) {
  try { return (JSON.parse(ems).positions || {})[order] || {}; } catch (e) { return {}; }
}

/* the queue as one list, each Order by the path `--apply` names it by */
export function queued(list) {
  return ((list && list.repair) || []).flatMap(q => (q.orders || []).map(o => ({ ...o, home: q.at })));
}

/* where a misplaced Order may go: any series, and NEM; where it is only when
   that is what the queue proposes, the Order bundled there again */
export function destinations(list, entry, seriesOnly) {
  const ids = ((list && list.series) || []).map(s => s.id);
  return (seriesOnly ? ids : ids.concat("NEM")).filter(d => d !== entry.home || d === entry.proposes);
}

/* the four categories, and the one an Order's path says: a category folder's,
   `queued/` being open by another name; an Order at the top says none (ST-1 a,
   ST-2 a) */
export const CATEGORIES = ["open", "on-hold", "rework", "closed"];
export function categoryOf(path) {
  const at = String(path).split("/").slice(-2, -1)[0];
  return at === "queued" ? "open" : at !== "closed" && CATEGORIES.includes(at) ? at : null;
}

/* a series in the queue, which has a category to take and nowhere to go */
const isSeries = e => /^EMS-\d{3}$/.test(e.path);

/* a bundle the claim refused, which `--repair` offers to adapt (RP-1 b) */
export const adaptable = said => !!said && said.code !== 0 && /^repair: /m.test(said.err || "");

/* each kind an Order relates by, told by its stroke, its dash and its end mark,
   never by colour alone */
export const KINDS = {
  "reference":   { dash: "6 3 1.5 3", end: "dot",     token: "--h-lit" },
  "derive-from": { dash: "",          end: "arrow",   token: "--h-cmd" },
  "override":    { dash: "8 3",       end: "bar",     token: "--ask" },
  "instead-of":  { dash: "5 3",       end: "square",  token: "--h-op" },
  "deprecated":  { dash: "1.5 3",     end: "diamond", token: "--fix" },
  "see-also":    { dash: "3 2",       end: "open",    token: "--el" }
};

/* the graph of a series: itself, its Orders by their number, and what an edge
   names and the series does not hold, so no edge is dropped */
export function seriesGraph(series) {
  const last = p => String(p).split("/").pop();
  const orders = (series.held || []).map(h => ({ id: h.path, label: h.name || last(h.path), relates: h.relates || [] }))
    .sort((a, b) => (last(a.id) < last(b.id) ? -1 : last(a.id) > last(b.id) ? 1 : 0));
  const by = { EMS: series.id }, away = [], edges = [];
  orders.forEach(o => { by[last(o.id)] = by[last(o.id)] || o.id; });
  orders.forEach(o => o.relates.forEach(r => {
    if (!by[r.order]) { by[r.order] = r.order; away.push({ id: r.order, label: r.order, away: true, relates: [] }); }
    edges.push({ from: o.id, to: by[r.order], kind: r.kind, reason: r.reason || "" });
  }));
  return { nodes: [{ id: series.id, label: series.title || series.id, series: true, relates: [] }].concat(orders, away), edges: edges };
}

/* the plane of a series: a row for each node, the edges to the series on the
   left of the rows and those between Orders on the right, further out the
   further they reach. `wrong` is the queue by path, and such an Order says why
   and does not load, as in the list */
export function seriesPlane(series, wrong, t) {
  const g = seriesGraph(series), { ROW, PAD, CH, TILE_H } = GEOM, IN = 34;
  const row = {}, says = {};
  g.nodes.forEach((n, i) => {
    const text = n.series ? n.label : n.label + (categoryOf(n.id) ? " · " + categoryOf(n.id) : "");
    row[n.id] = { i: i, x: PAD + (n.series ? 0 : IN), y: PAD + i * ROW, text: text };
    row[n.id].right = row[n.id].x + text.length * CH + 16;
    says[n.id] = [text];
    if (n.away) says[n.id].push(t("srAway"));
    if (wrong[series.id + "/" + n.id]) says[n.id].push(...wrong[series.id + "/" + n.id].findings.map(f => f.message));
  });
  g.edges.forEach(e => says[e.from].push(e.kind + " → " + row[e.to].text + (e.reason ? ": " + e.reason : "")));
  const edgeOf = Math.max(...g.nodes.map(n => row[n.id].right)), mid = r => r.y + TILE_H / 2;
  let width = edgeOf;
  const line = e => {
    const a = row[e.from], b = row[e.to];
    if (e.to === series.id) return "M" + a.x + " " + mid(a) + "H" + (PAD + 10) + "V" + (b.y + TILE_H + 2);
    const out = edgeOf + 16 + Math.min(Math.abs(a.i - b.i), 24) * 10;
    width = Math.max(width, out);
    return "M" + a.right + " " + mid(a) + "C" + out + " " + mid(a) + "," + out + " " + mid(b) + "," + (b.right + 2) + " " + mid(b);
  };
  const kinds = Object.keys(KINDS).filter(k => g.edges.some(e => e.kind === k));
  const drawn = g.edges.map(e => {
    const k = KINDS[e.kind] || KINDS.reference;
    return '<path class="pc" data-kind="' + esc(e.kind) + '" d="' + line(e) + '" style="stroke:var(' + k.token + ')"' +
      (k.dash ? ' stroke-dasharray="' + k.dash + '"' : "") + ' marker-end="url(#sm-' + (KINDS[e.kind] ? e.kind : "reference") + ')"/>';
  }).join("");
  const nodes = g.nodes.map(n => {
    const r = row[n.id], off = wrong[series.id + "/" + n.id];
    const act = n.series ? (series.spec ? "spec" : "") : n.away || off ? "" : "load";
    return '<g class="pn srNode' + (off || n.away ? " sev-" + (off ? "fix" : "ask") : "") + '" data-node="' + esc(n.id) + '"' +
      (act ? ' data-do="' + act + '" tabindex="0" role="button"' : ' role="img"') +
      (n.series || n.away ? "" : ' data-path="' + esc(series.id + "/" + n.id) + '"') +
      ' transform="translate(' + r.x + " " + r.y + ')" aria-label="' + esc(says[n.id].join("; ")) + '">' +
      "<title>" + esc(says[n.id].join("\n")) + "</title>" +
      '<rect class="ring" width="' + (r.right - r.x) + '" height="' + TILE_H + '" rx="5"/>' +
      '<text class="pl' + (n.series ? " pl-segment" : "") + '" x="8" y="16">' + esc(r.text) + "</text></g>";
  }).join("");
  const w = Math.ceil(width + PAD), h = PAD * 2 + g.nodes.length * ROW;
  return '<div class="plane"><div class="plegend">' + kinds.map(k =>
      '<span class="pkey"><svg width="34" height="10" aria-hidden="true"><line x1="1" y1="5" x2="26" y2="5"' +
      (KINDS[k].dash ? ' stroke-dasharray="' + KINDS[k].dash + '"' : "") + ' style="stroke:var(' + KINDS[k].token + ')" marker-end="url(#sm-' + k + ')"/></svg>' +
      esc(k) + "</span>").join("") + "</div>" +
    '<div class="pscroll"><svg class="plane-svg" xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + " " + h +
    '" role="group" aria-label="' + esc(t("srPlaneOf", series.title || series.id)) + '"><defs>' +
    Object.keys(KINDS).map(k => marker("sm-" + k, KINDS[k])).join("") + "</defs>" + drawn + nodes + "</svg></div></div>";
}

const btn = (act, label, more) =>
  '<button class="btn mini" type="button" data-do="' + act + '"' + (more || "") + ">" + esc(label) + "</button>";

/* a field and the act that takes it */
const asks = (cls, label, act, said, value) =>
  '<div class="stepbar srAsk"><input class="' + cls + '" type="text" spellcheck="false" aria-label="' + esc(label) + '" placeholder="' + esc(label) +
  '" value="' + esc(value || "") + '">' + btn(act, said) + "</div>";

/* what a run answered, and the way on from it */
function answered(st, t) {
  if (!st.said) return "";
  const said = [st.said.out, st.said.err, st.said.thrown].filter(Boolean).join("\n").trim();
  const good = !st.said.thrown && st.said.code === 0;
  return '<div class="srSaid ' + (good ? "ok" : "no") + '" role="status"><pre>' + esc(said) + "</pre>" +
    '<div class="stepbar">' +
    (st.pending ? btn("yes", t("srConfirm")) + btn("no", t("edCancel"))
      : adaptable(st.said) ? btn("adapt", t("srAdapt")) + btn("no", t("close")) : btn("no", t("close"))) +
    "</div></div>";
}

export function view(st, t) {
  const folder = value => asks("srPath", t("srPath"), "folder", t("open"), value);
  if (st.refused === "NoFolder") return '<div class="none">' + esc(t("srNoFolder")) + "</div>" + folder("") + answered(st, t);
  if (st.refused) return '<div class="none">' + esc(st.refused) + "</div>";
  if (!st.list) return "";
  const out = [], repair = queued(st.list), wrong = {};
  repair.forEach(e => { wrong[e.path] = e; });

  const order = (path, id) => {
    const e = wrong[path], open = st.menu === path, cat = categoryOf(path);
    return '<div class="libRow srOrd' + (e ? " srWrong" : "") + '" data-path="' + esc(path) + '">' +
      '<span class="nm">' + esc(id.split("/").pop()) + "</span>" +
      (cat ? '<span class="own">' + esc(cat) + "</span>" : "") +
      '<span class="gl">' + (e ? esc(e.findings.map(f => f.message).join(" · ")) : "") + "</span>" +
      '<span class="acts">' + (e
        ? dots(e, open)
        : btn("load", t("srLoad"))) + "</span></div>" +
      (e && open ? menu(e) : "");
  };
  const dots = (e, open) =>
    btn("menu", "⁝", ' aria-haspopup="menu" aria-expanded="' + open + '" aria-label="' + esc(t("srMenu", e.path.split("/").pop())) + '"');
  const menu = e => '<div class="srMenu" role="menu" data-path="' + esc(e.path) + '">' +
    btn("load", t("srLoad"), ' role="menuitem" disabled') +
    '<span class="srSep">-Repair-</span>' +
    btn("dest", t("srDest"), ' role="menuitem"') +
    (st.dest === e.path ? '<div class="srDest"><p>' + esc(t(isSeries(e) ? "srMisplacedEms" : "srMisplaced")) + "</p>" + moves(e) + "</div>" : "") + "</div>";
  const moves = e => {
    /* what the user last picked stays picked when the card is drawn again */
    const pick = (cls, ids, chosen, label) => '<select class="' + cls + '" aria-label="' + esc(label || t("srMove")) + '">' + ids.map(d => {
      const [v, said] = Array.isArray(d) ? d : [d, d];
      return '<option value="' + esc(v) + '"' + (v === chosen ? " selected" : "") + ">" + esc(said) + "</option>";
    }).join("") + "</select>";
    /* a loose Order's category is a folder of NEM/, a closed one at its top; a
       series' is the state of its EMS.json (ST-1 a, ST-4 a) */
    const into = c => isSeries(e) ? c : c === "closed" ? "NEM" : "NEM/" + c;
    const category = '<div class="stepbar">' + pick("srCat", CATEGORIES.map(c => [into(c), c]), (st.to || {}).category, t("srCategory")) +
      btn("category", t("srCategory")) + "</div>";
    if (isSeries(e)) return category;
    const series = destinations(st.list, e, true);
    return '<div class="stepbar">' + pick("srTo", destinations(st.list, e), (st.to || {}).move || e.proposes) + btn("move", t("srMove")) + "</div>" +
      (e.home === "NEM" || e.home === "" ? '<div class="stepbar">' + pick("srInto", series, (st.to || {}).add) + btn("add", t("srAdd")) + "</div>" + category : "") +
      '<div class="stepbar">' + btn("remove", t("srRemove")) + "</div>";
  };

  out.push('<div class="libRow srFolder"><span class="gl">' + esc(st.list.folder) + '</span><span class="acts">' +
    btn("change", t("srChange"), ' aria-expanded="' + !!st.change + '"') + btn("series", t("srStart"), ' aria-expanded="' + !!st.start + '"') + "</span></div>");
  if (st.change) out.push(folder(st.list.folder));
  if (st.start) out.push(asks("srName", t("srName"), "start", t("srStartIt")));
  out.push('<div class="lib">');
  st.list.series.forEach(s => {
    const open = st.open && st.open.id === s.id;
    const held = repair.filter(e => e.home === s.id).length, off = wrong[s.id];
    out.push('<div class="libRow srSeries" data-series="' + esc(s.id) + '">' +
      '<span class="nm">' + esc(s.title || s.id) + "</span>" +
      '<span class="gl">' + esc(s.id) + "</span>" +
      (s.state ? '<span class="own srState">' + esc(s.state) + "</span>" : "") +
      (held ? '<span class="own">' + esc(t("srHeld", held)) + "</span>" : "") +
      '<span class="acts">' + (off ? dots(off, st.menu === s.id) : "") + btn("open", open ? t("close") : t("open"), ' aria-expanded="' + !!open + '"') + "</span></div>");
    if (off && st.menu === s.id) out.push(menu(off));
    if (!open) return;
    const from = st.loaded && st.loaded.series === s.id && st.loaded.order;
    out.push('<div class="srOpen" data-series="' + esc(s.id) + '"><div class="stepbar">' +
      btn("new", t("srNew")) + btn("emit", t("srEmit")) + (from ? btn("save", t("srSave", from)) : "") + btn("draft", t("srDraft")) +
      (st.open.spec ? btn("spec", t("srSpec")) : "") +
      (st.open.orders.length ? btn("plane", st.plane ? t("srList") : t("srPlane")) : "") + "</div>");
    out.push(st.plane && st.open.orders.length ? seriesPlane(st.open, wrong, t) : st.open.orders.map(id => order(s.id + "/" + id, id)).join("") || '<div class="none">' + esc(t("srNone")) + "</div>");
    const drafts = st.open.drafts || [];
    if (drafts.length) out.push('<div class="srHead">' + esc(t("srDrafts")) + "</div>");
    drafts.forEach(n => out.push('<div class="libRow srOrd" data-path="' + esc(s.id + "/drafts/" + n) + '"><span class="nm">' + esc(n) + '</span><span class="gl"></span>' +
      '<span class="acts">' + btn("load", t("srLoad")) + "</span></div>"));
    out.push("</div>");
  });
  const loose = (st.list.loose || []).map(id => [id, id]).concat((st.list.nem || []).map(id => ["NEM/" + id, id]));
  if (loose.length) {
    out.push('<div class="srHead">' + esc(t("srLoose")) + "</div>");
    loose.forEach(p => out.push(order(p[0], p[1])));
  }
  out.push("</div>");

  out.push(answered(st, t));
  return out.join("");
}

/* the card: `ask(method, path, body)` answers the route's JSON, `source()` is
   the text of the source panel and `load(text)` puts one there */
export function mountSeries(root, host) {
  const st = { list: null, refused: null, open: null, menu: null, dest: null, said: null, pending: null };
  let busy = false;
  const draw = () => {
    root.innerHTML = view(st, host.t);
    if (host.count) host.count(st.list && !st.refused ? st.list.series.length : null, queued(st.list).length);
  };
  const refresh = async () => {
    const a = await host.ask("GET", "/orders");
    st.refused = a.thrown ? (/^NoFolder/.test(a.thrown) ? "NoFolder" : a.thrown) : null;
    st.list = a.thrown ? null : a;
    if (st.open && st.list) {
      const o = await host.ask("GET", "/orders/" + st.open.id);
      st.open = o.thrown ? null : o;
    }
  };
  /* a run that may write is asked dry first; `yes` sends it again to write */
  const run = async (what, q, dry) => {
    st.said = await host.ask("POST", "/orders/" + what, q);
    st.pending = dry && !st.said.thrown && st.said.code === 0 ? { what: what, q: { ...q, yes: true } } : null;
  };
  /* what the queue holds is what the last run of `--repair` wrote */
  const check = async () => { await host.ask("POST", "/orders/repair", {}); await refresh(); };

  /* the row an act stands in: an Order's path, or a series by its id */
  const pathOf = el => {
    const row = el.closest("[data-path],[data-series]");
    return row.getAttribute("data-path") || row.getAttribute("data-series");
  };
  const picked = (el, act, tag) => {
    const to = el.parentNode.querySelector(tag || "select").value;
    st.to = { ...st.to, [act]: to };
    return to;
  };

  const acts = {
    async open(el) {
      const id = el.closest("[data-series]").getAttribute("data-series");
      st.menu = st.dest = null;
      if (st.open && st.open.id === id) { st.open = null; return; }
      const o = await host.ask("GET", "/orders/" + id);
      if (o.thrown) st.said = o; else st.open = o;
    },
    async load(el) {
      const path = el.closest("[data-path]").getAttribute("data-path"), o = await host.ask("GET", "/orders/" + path);
      const text = o.files && o.files[path.split("/").pop() + ".pgml"];
      if (text == null) st.said = { thrown: o.thrown || host.t("srNoSource", path) }; else {
        const [series, at] = path.split("/"), last = path.split("/").pop();
        st.loaded = !/^EMS-/.test(series) ? null : at === "drafts" ? { series: series, draft: last } : { series: series, order: last };
        /* an Order of a series keeps its places in the series, and any other
           source in its own front-matter */
        const held = st.loaded && st.loaded.order ? await host.ask("GET", "/orders/" + series) : null;
        host.load(text, held && held.ems ? { series: series, order: last, places: placesOf(held.ems, last) } : null);
      }
    },
    spec() { host.load(st.open.spec); st.loaded = null; },
    plane() { st.plane = !st.plane; st.menu = st.dest = null; },
    new() { host.load(skeleton(st.open, st.list.folder)); st.loaded = null; },
    change() { st.change = !st.change; },
    async folder(el) {
      const a = await host.ask("POST", "/orders/folder", { path: picked(el, "folder", "input") });
      if (a.thrown) { st.said = a; return; }
      st.open = st.menu = st.dest = st.said = st.pending = st.loaded = null;
      st.change = false;
      await refresh();
    },
    series() { st.start = !st.start; },
    async start(el) {
      await run("series", { title: picked(el, "start", "input") });
      if (st.said.thrown || st.said.code !== 0) return;
      st.start = false;
      await refresh();
      const o = await host.ask("GET", "/orders/" + st.said.out.slice(0, 7));
      if (!o.thrown) st.open = o;
    },
    /* the source saved over the Order it came from: the command line says what
       that comes to, and the user confirms it */
    async save() { await run("bundle", { src: host.source(), into: st.open.id, over: st.loaded.order }, true); },
    async draft() {
      const q = { src: host.source(), into: st.open.id, name: draftName(host.source(), st.loaded, st.open) };
      await run("draft", { ...q, over: !!st.loaded && st.loaded.series === q.into && st.loaded.draft === q.name });
      if (/^DraftExists/.test(st.said.thrown || "")) {
        st.said = { code: 0, out: host.t("srDraftExists", q.name) };
        st.pending = { what: "draft", q: { ...q, over: true } };
        return;
      }
      if (st.said.thrown) return;
      st.loaded = { series: q.into, draft: q.name };
      await refresh();
    },
    async emit() {
      const q = { src: host.source(), into: st.open.id };
      await run("bundle", q);
      st.asked = q;
      if (st.said.code === 0) await refresh();
    },
    async adapt() { await run("bundle", { ...st.asked, repair: true }, true); },
    menu(el) { const p = pathOf(el); st.menu = st.menu === p ? null : p; st.dest = null; },
    dest(el) { st.to = {}; const p = el.closest("[data-path]").getAttribute("data-path"); st.dest = st.dest === p ? null : p; },
    async move(el) { await run("repair", { apply: st.dest, to: picked(el, "move") }, true); },
    async add(el) { await run("repair", { apply: st.dest, to: picked(el, "add") }, true); },
    async category(el) { await run("repair", { apply: st.dest, to: picked(el, "category") }, true); },
    async remove() { await run("repair", { apply: st.dest, remove: true }, true); },
    async yes() {
      const p = st.pending;
      await run(p.what, p.q);
      if (!st.said.thrown && st.said.code === 0) st.menu = st.dest = null;
      const said = st.said;
      await check();
      st.said = said;
    },
    no() { st.said = st.pending = null; }
  };
  const doing = async fn => {
    if (busy) return;
    busy = true;
    root.setAttribute("aria-busy", "true");
    try { await fn(); } catch (e) { st.said = { thrown: String((e && e.message) || e) }; }
    busy = false;
    root.removeAttribute("aria-busy");
    draw();
  };
  root.addEventListener("click", ev => {
    const el = ev.target.closest ? ev.target.closest("[data-do]") : null;
    if (el && !el.disabled) doing(() => acts[el.getAttribute("data-do")](el));
  });
  /* a node of the plane is no button of the page's, and takes its keys */
  root.addEventListener("keydown", ev => {
    if (ev.key === "Enter" && ev.target.matches && ev.target.matches(".srAsk input")) {
      const act = ev.target.parentNode.querySelector("[data-do]");
      ev.preventDefault();
      doing(() => acts[act.getAttribute("data-do")](act));
      return;
    }
    const el = ev.target.closest ? ev.target.closest("g[data-do]") : null;
    if (!el || (ev.key !== "Enter" && ev.key !== " ")) return;
    ev.preventDefault();
    doing(() => acts[el.getAttribute("data-do")](el));
  });
  doing(refresh);
  return { draw: draw, check: () => doing(check) };
}
