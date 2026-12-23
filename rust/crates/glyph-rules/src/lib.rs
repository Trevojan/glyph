//! glyph-rules — Port of `scripts/core/rules.js` — the oracle. The JS module's own summary:
//!
//!   contradictions: the criterion for "commands don't contradict each other", as a finite external table.
//!
//! EMS-001 ORD-0006. `compile_rules` reads the rules store; `check_rules` walks
//! the tree against it and raises through the parser's `g`. A store compiles
//! once: `compiled_of` keeps what `compile_rules` answers in a table keyed by
//! the store and holding it weakly, the port of the JS `compiledOf` and its
//! `WeakMap` (EMS-002 ORD-0006 and ORD-0013).
//!
//! The JS keeps its name tables in plain objects, and the port answers as they
//! do: a name `Object.prototype` holds is found in every one of them. A
//! canonical such name — `[constructor]` and `[__proto__]` are session words
//! through that same lookup (ORD-0004) — makes `checkRules` throw, and the
//! port stops there with the JS's message.

use glyph_json::Json;
use glyph_json::number;
use glyph_stores::Context;
use glyph_util::tree::{Diag, Id, Thrown, Tree};
use glyph_util::{esc, inherited};
use std::collections::HashSet;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex, PoisonError, Weak};

/// `String(v)`; `None` is `undefined`.
fn js_string(v: Option<&Json>) -> String {
    match v {
        None => "undefined".into(),
        Some(Json::Null) => "null".into(),
        Some(Json::Bool(b)) => b.to_string(),
        Some(Json::Num(n)) => number(*n),
        Some(Json::Str(s)) => s.clone(),
        Some(Json::Arr(a)) => a
            .iter()
            .map(|x| match x {
                Json::Null => String::new(),
                x => js_string(Some(x)),
            })
            .collect::<Vec<_>>()
            .join(","),
        Some(Json::Obj(_)) => "[object Object]".into(),
    }
}
/// `esc(v)`: null and absence read as the empty string.
fn esc_v(v: Option<&Json>) -> String {
    match v {
        None | Some(Json::Null) => String::new(),
        v => esc(&js_string(v)),
    }
}
fn truthy(v: Option<&Json>) -> Option<&Json> {
    v.filter(|v| v.truthy())
}

/// `pairKey`: the two names in JS string order, joined by `|`.
pub fn pair_key(a: &str, b: &str) -> String {
    if a.encode_utf16().lt(b.encode_utf16()) {
        format!("{a}|{b}")
    } else {
        format!("{b}|{a}")
    }
}

/// `expandNames`: `@class` resolved against the store's classes; a bare name
/// is itself.
pub fn expand_names(store: &Json, name: Option<&Json>) -> Vec<String> {
    let text = js_string(name);
    match text.strip_prefix('@') {
        None => vec![text],
        Some(class) => store
            .get("classes")
            .and_then(|c| c.get(class))
            .and_then(Json::arr)
            .map(|a| a.iter().map(|x| js_string(Some(x))).collect())
            .unwrap_or_default(),
    }
}

pub struct Order {
    pub rule: Json,
    pub first: String,
    pub then: Vec<String>,
}
pub struct Pre {
    pub rule: Json,
    pub target: String,
    pub accept: Vec<String>,
}
pub struct Blend {
    pub rule: Json,
    pub when: Vec<String>,
    pub emit: String,
    pub means: String,
}

/// The store, compiled: the pairs by key, in the order each key first appears.
pub struct Compiled {
    pub pairs: Vec<(String, Json)>,
    pub order: Vec<Order>,
    pub pre: Vec<Pre>,
    pub blends: Vec<Blend>,
}

static COMPILATIONS: AtomicUsize = AtomicUsize::new(0);

/// How many times a store was compiled in this process: what the gate reads
/// to see that the same store compiles once.
pub fn compilations() -> usize {
    COMPILATIONS.load(Ordering::Relaxed)
}

/// `compiledOf(store)`: the store compiled once, kept beside it by its
/// identity; a store that is dropped leaves the table at the next call.
pub fn compiled_of(store: &Arc<Json>) -> Arc<Compiled> {
    static TABLE: Mutex<Vec<(Weak<Json>, Arc<Compiled>)>> = Mutex::new(Vec::new());
    let mut table = TABLE.lock().unwrap_or_else(PoisonError::into_inner);
    table.retain(|(w, _)| w.strong_count() > 0);
    if let Some((_, c)) = table
        .iter()
        .find(|(w, _)| std::ptr::eq(w.as_ptr(), Arc::as_ptr(store)))
    {
        return Arc::clone(c);
    }
    let c = Arc::new(compile_rules(store));
    table.push((Arc::downgrade(store), Arc::clone(&c)));
    c
}

pub fn compile_rules(store: &Json) -> Compiled {
    COMPILATIONS.fetch_add(1, Ordering::Relaxed);
    let mut c = Compiled {
        pairs: Vec::new(),
        order: Vec::new(),
        pre: Vec::new(),
        blends: Vec::new(),
    };
    for r in store.get("rules").and_then(Json::arr).unwrap_or(&[]) {
        match r.get("kind").and_then(Json::str) {
            Some("pair") => {
                let k = pair_key(&js_string(r.get("a")), &js_string(r.get("b")));
                match c.pairs.iter_mut().find(|(x, _)| *x == k) {
                    Some(slot) => slot.1 = r.clone(),
                    None => c.pairs.push((k, r.clone())),
                }
            }
            /* a blend that cannot say what it means is refused here, not warned about */
            Some("blend") => {
                let when = r.get("when").and_then(Json::arr).unwrap_or(&[]);
                if truthy(r.get("means")).is_none()
                    || truthy(r.get("emit")).is_none()
                    || when.len() < 2
                {
                    continue;
                }
                let when = when
                    .iter()
                    .flat_map(|n| expand_names(store, Some(n)))
                    .collect();
                c.blends.push(Blend {
                    rule: r.clone(),
                    when,
                    emit: js_string(r.get("emit")),
                    means: js_string(r.get("means")),
                });
            }
            /* `first` never matches itself: it is usually one of the class in `then` */
            Some("order") => {
                let first = js_string(r.get("first"));
                let then = expand_names(store, r.get("then"))
                    .into_iter()
                    .filter(|n| *n != first)
                    .collect();
                c.order.push(Order {
                    rule: r.clone(),
                    first,
                    then,
                });
            }
            /* a set in the JS: each name once, where it first came */
            Some("precondition") => {
                let mut accept: Vec<String> = Vec::new();
                for x in r
                    .get("requiresBefore")
                    .and_then(Json::arr)
                    .unwrap_or(&[])
                    .iter()
                    .flat_map(|n| expand_names(store, Some(n)))
                {
                    if !accept.contains(&x) {
                        accept.push(x);
                    }
                }
                c.pre.push(Pre {
                    rule: r.clone(),
                    target: js_string(r.get("target")),
                    accept,
                });
            }
            _ => {}
        }
    }
    c
}

/// `checkRules(segments, opts, G)`.
pub fn check_rules<X: Clone>(
    tree: &Tree<X>,
    ctx: &Context,
    g: &mut dyn FnMut(Diag),
) -> Result<(), Thrown> {
    let Some(store) = ctx.rules.as_ref() else {
        return Ok(());
    };
    let c = compiled_of(store);
    let exempt: Vec<String> = store
        .get("scope")
        .and_then(|s| s.get("exemptUnder"))
        .and_then(Json::arr)
        .map(|a| a.iter().map(|x| js_string(Some(x))).collect())
        .unwrap_or_default();
    let n = |id: Id| &tree.nodes[id];
    let canon = |id: Id| n(id).canonical.clone().unwrap_or_default();
    let low = |s: &str| format!("<code>[{}</code>", esc(&s.to_lowercase()));
    let uid = |id: Id| n(id).id.unwrap_or(0);

    /* under an explicit [ovr] or [byp] the overlap was requested on purpose */
    let under_exempt = |id: Id| {
        let (mut p, mut hops) = (n(id).parent, 0);
        while let Some(pid) = p {
            hops += 1;
            if hops > 64 {
                break;
            }
            let k = n(pid)
                .canonical
                .clone()
                .unwrap_or_else(|| "undefined".into());
            if exempt.contains(&k) || inherited(&k) {
                return true;
            }
            p = n(pid).parent;
        }
        false
    };
    let mut seen: HashSet<String> = HashSet::new();
    type At = Option<(usize, usize)>;
    let mut fire =
        |r: &Json, id: String, msg: String, en: String, at: At, g: &mut dyn FnMut(Diag)| {
            if !seen.insert(id) {
                return;
            }
            let (pt, us) = match truthy(r.get("suggest")) {
                Some(s) => (
                    format!(" <em>Sugestão: {}</em>", esc_v(Some(s))),
                    format!(" <em>Suggestion: {}</em>", esc_v(Some(s))),
                ),
                None => (String::new(), String::new()),
            };
            let label = truthy(r.get("label")).map(|l| js_string(Some(l)));
            let sev = truthy(r.get("severity")).map_or("ask".into(), |s| js_string(Some(s)));
            g(Diag::new(
                &sev,
                label.as_deref().unwrap_or("regra"),
                msg + &pt,
                &format!("Rule:{}", js_string(r.get("id"))),
            )
            .en(label.as_deref().unwrap_or("rule"), en + &us)
            .at(at));
        };
    let report_pair = |x: Id, y: Id, fire: &mut dyn FnMut(&Json, String, String, String, At)| {
        let key = pair_key(&canon(x), &canon(y));
        let Some((_, r)) = c.pairs.iter().find(|(k, _)| *k == key) else {
            return;
        };
        if under_exempt(x) || under_exempt(y) {
            return;
        }
        let (a, b) = (low(&canon(x)), low(&canon(y)));
        let why = esc_v(r.get("why"));
        fire(
            r,
            format!("{}@{}-{}", js_string(r.get("id")), uid(x), uid(y)),
            format!("{a} com {b} no mesmo alvo — {why}."),
            format!("{a} with {b} on the same target — {why}."),
            /* the second of the two as the source writes them (D2 a) */
            tree.source_at(x).max(tree.source_at(y)),
        );
    };

    for sg in &tree.segments {
        let walked = tree.walk(&sg.children);
        let flat: Vec<Id> = walked
            .iter()
            .copied()
            .filter(|&id| n(id).is_canonical())
            .collect();

        /* pair: siblings under one parent */
        let mut groups: Vec<&[Id]> = vec![&sg.children];
        groups.extend(
            walked
                .iter()
                .filter(|&&id| !n(id).children.is_empty())
                .map(|&id| n(id).children.as_slice()),
        );
        for kids in groups {
            let mut by_name: Vec<(String, Id)> = Vec::new();
            for &k in kids {
                if !n(k).is_canonical() {
                    continue;
                }
                /* the JS's `(byName[c.canonical] = byName[c.canonical] || []).push(c)`
                finds the prototype's member first, and it has no push */
                if inherited(&canon(k)) {
                    return Err(Thrown("byName[c.canonical].push is not a function".into()));
                }
                if !by_name.iter().any(|(nm, _)| *nm == canon(k)) {
                    by_name.push((canon(k), k));
                }
            }
            for (_, r) in &c.pairs {
                let first = |nm: &str| by_name.iter().find(|(x, _)| x == nm).map(|(_, id)| *id);
                if let (Some(a), Some(b)) =
                    (first(&js_string(r.get("a"))), first(&js_string(r.get("b"))))
                {
                    report_pair(a, b, &mut |r, id, m, e, at| fire(r, id, m, e, at, g));
                }
            }
        }

        /* pair: one is an ancestor of the other */
        for &id in &walked {
            if !n(id).is_canonical() {
                continue;
            }
            let (mut p, mut hops) = (n(id).parent, 0);
            while let Some(pid) = p {
                hops += 1;
                if hops > 32 {
                    break;
                }
                if n(pid).is_canonical() {
                    report_pair(id, pid, &mut |r, i, m, e, at| fire(r, i, m, e, at, g));
                }
                p = n(pid).parent;
            }
        }

        /* order: `then` must not come before `first` */
        for o in &c.order {
            let first_at = flat.iter().position(|&id| canon(id) == o.first);
            for (j, &id) in flat.iter().enumerate() {
                if !o.then.contains(&canon(id)) {
                    continue;
                }
                if first_at.is_some_and(|f| j > f) {
                    continue;
                }
                if first_at.is_none() {
                    break;
                }
                let (la, lb) = (low(&canon(id)), low(&o.first));
                let why = esc_v(o.rule.get("why"));
                fire(
                    &o.rule,
                    format!("{}@{}", js_string(o.rule.get("id")), uid(id)),
                    format!("{la} vem antes de {lb} — {why}."),
                    format!("{la} comes before {lb} — {why}."),
                    /* the second of the two is the one that comes late (D2 a) */
                    first_at.and_then(|f| tree.source_at(flat[f])),
                    g,
                );
                break;
            }
        }

        /* precondition: the target must be preceded by an accepted frame */
        for p in &c.pre {
            for (i, &id) in flat.iter().enumerate() {
                if canon(id) != p.target {
                    continue;
                }
                if flat[..i]
                    .iter()
                    .any(|&k| p.accept.contains(&canon(k)) || inherited(&canon(k)))
                {
                    continue;
                }
                let t = low(&p.target);
                let why = esc_v(p.rule.get("why"));
                fire(
                    &p.rule,
                    format!("{}@{}", js_string(p.rule.get("id")), uid(id)),
                    format!("{t} sem enquadramento antes — {why}."),
                    format!("{t} with no framing before it — {why}."),
                    tree.source_at(id),
                    g,
                );
            }
        }
    }
    Ok(())
}
