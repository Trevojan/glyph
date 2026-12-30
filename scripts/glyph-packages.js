/* ============================================================
   glyph-packages.js — the user's own <glyph-package>s (EMS-004 ORD-0006)

   A package comes in as the `.xml` the engine emits, or as the `.pgml` it
   was written in, is kept as source, and goes out as `.xml` again, emitted by
   the engine that is running. The engine reads each one as a template of its
   name: `[--name]` in any source expands the package where it is called, and
   the holes it left open are the ones the call fills.

   The XML is read by the engine alone (`fromXML`): what it refuses is not
   kept, and the refusal is shown as it came.
   ============================================================ */

import { esc } from "./glyph-series.js";
import { frontOf } from "./glyph-plane.js";

/* the name a file gives its package: its own, with no accent and no space */
export const nameOf = file => String(file || "").split(/[\\/]/).pop().replace(/\.(xml|pgml|txt)$/i, "")
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "package";

/* a name none of `taken` holds */
export function freeName(name, taken) {
  let n = name, i = 2;
  while (taken.includes(n)) n = name + "-" + i++;
  return n;
}

/* what a file holds, as source: `fromXML` is the engine's */
export function sourceOf(file, content, fromXML) {
  const body = String(content || "").replace(/^\uFEFF/, "");
  if (!body.trim()) return { refused: [{ code: "PackageEmpty" }], notes: [] };
  if (!/\.xml$/i.test(file) && !/^\s*</.test(body)) return { src: body.replace(/\r\n?/g, "\n"), notes: [] };
  const back = fromXML(body), fixes = back.diag.filter(d => d.sev === "fix");
  return fixes.length ? { refused: fixes, notes: [] } : { src: back.src, notes: back.diag };
}

/* the packages as the templates the engine reads: the front-matter says where
   the nodes of a package stand and is no part of what it commands */
export function asTemplates(packages, holesOf) {
  return Object.fromEntries(Object.keys(packages).map(k => {
    const f = frontOf(packages[k].src), body = (f ? f.rest : packages[k].src).trim();
    return [k, { gloss: "", params: holesOf(body), body: body }];
  }));
}

const btn = (act, label) => '<button class="btn mini" type="button" data-do="' + act + '">' + esc(label) + "</button>";

export function viewPackages(packages, st, t) {
  const names = Object.keys(packages).sort();
  return (names.length ? '<div class="lib">' + names.map(n =>
      '<div class="libRow" data-package="' + esc(n) + '"><span class="nm">' + esc(n) + "</span>" +
      '<span class="gl">' + esc(packages[n].src.replace(/\s+/g, " ").trim()) + "</span>" +
      '<span class="acts">' + (st.remove === n
        ? '<span class="pfAsk">' + esc(t("pfSure")) + "</span>" + btn("gone", t("del")) + btn("no", t("edCancel"))
        : btn("use", t("use")) + btn("open", t("open")) + btn("export", t("pkExport")) + btn("remove", t("del"))) + "</span></div>").join("") + "</div>"
    : '<div class="none">' + esc(t("pkNone")) + "</div>") +
    (st.said ? '<div class="srSaid ' + (st.good ? "ok" : "no") + '" role="status"><pre>' + esc(st.said) + "</pre></div>" : "");
}

/* `host`: t; read(), write(all); taken(), the names templates hold; source();
   fromXML, toXML, the engine's; use(name), open(src); download(name, text);
   plain(html), the text of a diagnostic; count(n) */
export function mountPackages(card, host) {
  const st = { remove: null, said: "", good: true };
  const say = (text, good) => { st.said = text; st.good = good; };
  const draw = () => { const all = host.read(); host.count(Object.keys(all).length); card.innerHTML = viewPackages(all, st, host.t); };
  const keep = (name, src) => {
    const all = host.read(), as = freeName(name, Object.keys(all).concat(host.taken()));
    if (!host.write({ ...all, [as]: { src: src } })) { say(host.t("noWrite"), false); return null; }
    return as;
  };
  const acts = {
    use(n) { host.use(n); },
    open(n, all) { host.open(all[n].src); },
    export(n, all) { host.download(n + ".xml", host.toXML(all[n].src)); },
    remove(n) { st.remove = n; },
    gone(n, all) { const left = { ...all }; delete left[n]; st.remove = null; if (!host.write(left)) say(host.t("noWrite"), false); },
    no() { st.remove = null; }
  };
  card.addEventListener("click", ev => {
    const b = ev.target.closest("[data-do]");
    if (!b) return;
    st.said = "";
    acts[b.getAttribute("data-do")](b.closest("[data-package]").getAttribute("data-package"), host.read());
    draw();
  });
  draw();
  return {
    draw,
    take(file, content) {
      const got = sourceOf(file, content, host.fromXML);
      if (got.refused) say(got.refused.map(d => (d.code === "PackageEmpty" ? host.t("pkEmpty") : host.plain(d.msg))).join("\n"), false);
      else {
        const as = keep(nameOf(file), got.src);
        if (as) say([host.t("pkTaken", as)].concat(got.notes.map(d => host.plain(d.msg))).join("\n"), true);
      }
      draw();
    },
    keepSource(name) {
      if (!host.source().trim()) say(host.t("pkEmpty"), false);
      else { const as = keep(nameOf(name), host.source()); if (as) say(host.t("pkTaken", as), true); }
      draw();
    }
  };
}
