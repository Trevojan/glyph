/* ============================================================
   glyph-profile.js — the profiles of the app, kept on the machine
   (EMS-004 ORD-0006)

   A profile is what one user keeps: templates, moulds, packages, language,
   destination and the open work. Nothing of it leaves the machine but by the
   file the user exports. Each profile has its own keys in the browser's
   storage, and the first one has the keys the app always wrote, so what was
   kept before profiles is the first profile's, moved by nobody.

   The file is JSON, `GlyphProfile` with a schema number. It is read whole or
   refused whole, and rebuilt field by field, so nothing a file brings that a
   profile does not have reaches the page. An import is always a new profile.
   ============================================================ */

import { esc } from "./glyph-series.js";

export const SCHEMA = 1;
export const FIRST = "local";
const LIST = "glyph.profiles.v1", ACTIVE = "glyph.profile.active.v1";

/* the key a profile keeps a thing under */
export const keyOf = (profile, key) => (profile === FIRST ? key : key + "@" + profile);

/* what the file carries, by the key each lives under */
export const CARRIED = {
  templates: "glyph.templates.user.v1", moulds: "glyph.moulds.user.v1", packages: "glyph.packages.user.v1",
  lang: "glyph.ui.lang.v1", tab: "glyph.ui.tab.v1", target: "glyph.ui.target.v1"
};
/* what stays on the machine, and goes when the profile is removed */
const LOCAL = ["glyph.ui.collapse.v2", "glyph.ui.section.v1", "glyph.ui.work.v1"];

const refuse = (code, at) => { throw Object.assign(new Error(code + (at ? ": " + at : "")), { code: code, at: at || "" }); };
const isMap = v => !!v && typeof v === "object" && !Array.isArray(v);
const text = (v, at) => (typeof v === "string" ? v : refuse("ProfileMalformed", at));
const optional = (v, at) => (v == null ? "" : text(v, at));
/* a name that goes into the source, or into an attribute of the page */
const word = (v, at) => (typeof v === "string" && /^[^\s"'`<>&[\]]+$/.test(v) && !/^__/.test(v) ? v : refuse("ProfileMalformed", at));
const list = (v, at) => (Array.isArray(v) ? v : refuse("ProfileMalformed", at));
const map = (v, at, each) => {
  if (!isMap(v)) refuse("ProfileMalformed", at);
  return Object.fromEntries(Object.keys(v).map(k => [word(k, at), isMap(v[k]) ? each(v[k], at + "." + k) : refuse("ProfileMalformed", at + "." + k)]));
};

const READ = {
  templates: v => map(v, "templates", (d, at) => ({
    gloss: optional(d.gloss, at),
    params: list(d.params || [], at).map(p => ({ name: word((p || {}).name, at), ask: optional(p.ask, at) })),
    body: text(d.body, at)
  })),
  moulds: v => list(v, "moulds").map((m, i) => {
    const at = "moulds[" + i + "]";
    if (!isMap(m)) refuse("ProfileMalformed", at);
    return {
      id: word(m.id, at), label: text(m.label, at), title: optional(m.title, at), hint: optional(m.hint, at), steps: false, user: true,
      phases: list(m.phases, at).map(ph => ({
        id: word((ph || {}).id, at), label: text(ph.label, at), note: optional(ph.note, at),
        slots: list(ph.slots, at).map(s => ({ id: word((s || {}).id, at), tag: word(s.tag, at), q: text(s.q, at) }))
      }))
    };
  }),
  packages: v => map(v, "packages", (p, at) => ({ src: text(p.src, at) })),
  lang: v => word(v, "lang"),
  tab: v => word(v, "tab"),
  target: v => (isMap(v) ? { harness: word(v.harness, "target"), model: word(v.model, "target"), role: word(v.role, "target") }
                         : refuse("ProfileMalformed", "target"))
};

/* the file of a profile, and the profile of a file */
export function pack(name, data, engine, when) {
  return JSON.stringify({ type: "GlyphProfile", schema: SCHEMA, engine: engine || null, exported: when, name: name, data: data }, null, 2) + "\n";
}
export function unpack(file) {
  let f;
  try { f = JSON.parse(file); } catch (e) { refuse("ProfileNotJson"); }
  if (!isMap(f) || f.type !== "GlyphProfile") refuse("NotAProfile");
  if (!Number.isInteger(f.schema) || f.schema < 1 || f.schema > SCHEMA) refuse("ProfileSchemaUnknown", String(f.schema));
  if (!isMap(f.data)) refuse("ProfileMalformed", "data");
  const name = text(f.name, "name").trim(), data = {};
  if (!name) refuse("ProfileMalformed", "name");
  Object.keys(CARRIED).forEach(k => { if (f.data[k] != null) data[k] = READ[k](f.data[k]); });
  return { name: name, data: data };
}

/* the profiles in a storage: `localStorage`, or what a test hands in */
export function profilesIn(storage) {
  const read = (k, fb) => { try { const v = storage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } };
  const write = (k, v) => { try { storage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const all = () => {
    const kept = read(LIST, null);
    const good = Array.isArray(kept) ? kept.filter(p => p && typeof p.id === "string" && typeof p.name === "string") : [];
    return good.length ? good : [{ id: FIRST, name: "Local" }];
  };
  const active = () => { const id = read(ACTIVE, FIRST), has = all(); return has.some(p => p.id === id) ? id : has[0].id; };
  const free = name => {
    const taken = all().map(p => p.name.toLowerCase());
    let n = name, i = 2;
    while (taken.includes(n.toLowerCase())) n = name + " " + i++;
    return n;
  };
  const drop = id => Object.values(CARRIED).concat(LOCAL).forEach(k => { try { storage.removeItem(keyOf(id, k)); } catch (e) { /* it stays */ } });
  return {
    all, active,
    use: id => all().some(p => p.id === id) && write(ACTIVE, id),
    data: id => Object.fromEntries(Object.keys(CARRIED).map(k => [k, read(keyOf(id, CARRIED[k]), null)]).filter(e => e[1] !== null)),
    /* a new profile, with what a file brought or with nothing; what cannot be
       kept whole is not kept */
    add(name, data) {
      const now = all();
      let n = 1;
      while (now.some(p => p.id === "p" + n)) n++;
      const made = { id: "p" + n, name: free(name) };
      drop(made.id);
      const kept = Object.keys(data || {}).every(k => write(keyOf(made.id, CARRIED[k]), data[k])) && write(LIST, now.concat(made));
      if (!kept) { drop(made.id); return null; }
      return made;
    },
    rename(id, name) {
      const now = all(), me = now.find(p => p.id === id);
      if (!me || me.name === name) return !!me;
      return write(LIST, now.map(p => (p.id === id ? { id: id, name: free(name) } : p)));
    },
    /* the profile in use is never removed */
    remove(id) {
      if (id === active() || !write(LIST, all().filter(p => p.id !== id))) return false;
      drop(id);
      return true;
    }
  };
}

const btn = (act, label) => '<button class="btn mini" type="button" data-do="' + act + '">' + esc(label) + "</button>";
const size = v => (Array.isArray(v) ? v.length : v ? Object.keys(v).length : 0);

/* the card, from the profiles and what the user is doing with them */
export function viewProfiles(rows, st, t) {
  return '<div class="lib">' + rows.map(p => {
    const mine = p.active, acts = st.rename === p.id
      ? btn("keep", t("save")) + btn("no", t("edCancel"))
      : st.remove === p.id ? '<span class="pfAsk">' + esc(t("pfSure")) + "</span>" + btn("gone", t("del")) + btn("no", t("edCancel"))
      : (mine ? "" : btn("use", t("use"))) + btn("export", t("pfExport")) + btn("rename", t("pfRename")) + (mine ? "" : btn("remove", t("del")));
    return '<div class="libRow" data-profile="' + esc(p.id) + '">' +
      (st.rename === p.id ? '<input class="pfName" type="text" spellcheck="false" aria-label="' + esc(t("fName")) + '" value="' + esc(p.name) + '">'
                          : '<span class="nm">' + esc(p.name) + "</span>") +
      (mine ? '<span class="own">' + esc(t("pfActive")) + "</span>" : "") +
      '<span class="gl">' + esc(t("pfHolds", size(p.data.templates), size(p.data.moulds), size(p.data.packages))) + "</span>" +
      '<span class="acts">' + acts + "</span></div>";
  }).join("") + "</div>" + (st.said ? '<div class="srSaid ' + (st.good ? "ok" : "no") + '" role="status"><pre>' + esc(st.said) + "</pre></div>" : "");
}

/* `host`: t, profiles, download(name, text), engine, switched() after another
   profile is in use, changed() after a name changes */
export function mountProfiles(card, host) {
  const st = { rename: null, remove: null, said: "", good: true }, P = host.profiles;
  const draw = () => { card.innerHTML = viewProfiles(P.all().map(p => ({ ...p, active: p.id === P.active(), data: P.data(p.id) })), st, host.t); };
  const say = (text, good) => { st.said = text; st.good = good; };
  const file = name => (name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "profile") + ".glyph-profile.json";
  const acts = {
    use(id) { if (P.use(id)) host.switched(); else say(host.t("noWrite"), false); },
    export(id) { const me = P.all().find(p => p.id === id); host.download(file(me.name), pack(me.name, P.data(id), host.engine, new Date().toISOString())); },
    rename(id) { st.rename = id; },
    keep(id, row) {
      const name = row.querySelector(".pfName").value.trim();
      if (!name) return say(host.t("needName0"), false);
      if (!P.rename(id, name)) return say(host.t("noWrite"), false);
      st.rename = null;
      host.changed();
    },
    remove(id) { st.remove = id; },
    gone(id) { st.remove = null; if (!P.remove(id)) say(host.t("noWrite"), false); },
    no() { st.rename = st.remove = null; }
  };
  const run = (act, el) => {
    const row = el.closest("[data-profile]");
    st.said = "";
    if (act !== "keep") st.rename = st.remove = act === "gone" ? st.remove : null;
    acts[act](row.getAttribute("data-profile"), row);
    draw();
    const name = card.querySelector(".pfName");
    if (name) { name.focus(); name.select(); }
  };
  card.addEventListener("click", ev => { const b = ev.target.closest("[data-do]"); if (b) run(b.getAttribute("data-do"), b); });
  card.addEventListener("keydown", ev => {
    if (!ev.target.classList.contains("pfName") || (ev.key !== "Enter" && ev.key !== "Escape")) return;
    ev.preventDefault();
    run(ev.key === "Enter" ? "keep" : "no", ev.target);
  });
  draw();
  return {
    draw,
    create() {
      const made = P.add(host.t("pfNewName"), {});
      if (made) { st.said = ""; st.remove = null; st.rename = made.id; } else say(host.t("noWrite"), false);
      draw();
      const name = card.querySelector(".pfName");
      if (name) { name.focus(); name.select(); }
    },
    take(content) {
      st.rename = st.remove = null;
      try {
        const got = unpack(content), made = P.add(got.name, got.data);
        say(made ? host.t("pfTaken", made.name) : host.t("noWrite"), !!made);
      } catch (e) {
        if (!e.code) throw e;
        say(host.t("pf_" + e.code, e.at), false);
      }
      draw();
    }
  };
}
