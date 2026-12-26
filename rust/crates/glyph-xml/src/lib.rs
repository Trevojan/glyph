//! glyph-xml — Port of `scripts/core/emit-xml.js` — the oracle. The JS module's own summary:
//!
//!   the glyph-package: the message that travels to the machine.
//!
//! EMS-001 ORD-0008. `build_xml` walks the tree into lines, `package_pass`
//! turns the lines into the document PACKAGE_TARGET.md specifies — chains,
//! `<holds>`, `<invoke>` — and `to_xml` is the one call. It reads the tree
//! and the stores and writes nothing back but the binder marks the parser
//! already set.
//!
//! What the JS writes, the port writes (EMS-001/RETURN.md, ORD-0008): the
//! source of the function `Object` in a mood the prototype answers for, a
//! `ref` on any literal whose text a plain object's prototype holds, and the
//! pt-BR words of the empty document, of an unanswered hole and of a
//! variable no line defines.

use glyph_json::Json;
use glyph_json::number;
use glyph_parse::pins::{Pin, limit_of, number_of, pins};
use glyph_parse::{
    Extra, Opts, binding_of, collect_bindings, deep_inference, parse, part_outside_block,
    unbound_refs,
};
use glyph_stores::{Context, atoms_of, def_of, depth_of, formula_of, species_of, stands_alone};
use glyph_util::tree::{Gloss, Id, LIMITS, Node, Thrown, Tree};
use glyph_util::{inherited, inherited_text, js_space, js_trim, xesc};
use glyph_version::VERSION;
use glyph_vocab::{FRAMES, OPERAND_ATTR, SLOTS, derived, el_name, get};

/// `pad`: two spaces a level, up to the ceiling.
pub fn pad(d: usize) -> String {
    "  ".repeat(d.min(LIMITS.indent))
}

/// `String(gloss)`: what a gloss writes where the JS joins it into text.
fn gloss_text(g: &Gloss) -> String {
    match g {
        Gloss::Text(t) => t.clone(),
        Gloss::Object => inherited_text("constructor"),
        Gloss::Prototype => inherited_text("__proto__"),
    }
}
/// The gloss `elName` reads; the two the prototype gives are session words,
/// which `elName` names by their canonical before it looks.
fn gloss_arg(g: &Option<Gloss>) -> Option<&str> {
    match g {
        Some(Gloss::Text(t)) => Some(t),
        _ => None,
    }
}
fn js_value(v: Option<&Json>) -> String {
    match v {
        None | Some(Json::Null) => String::new(),
        Some(Json::Str(s)) => s.clone(),
        Some(Json::Num(n)) => number(*n),
        Some(Json::Bool(b)) => b.to_string(),
        Some(Json::Arr(_) | Json::Obj(_)) => "[object Object]".into(),
    }
}

/// `SLOTS[canonical]`, a plain object: its own slots, or, for a name the
/// prototype holds, `length` slots of which none is named.
fn slots_of(canonical: &str) -> Option<(Option<usize>, &'static [&'static str])> {
    if let Some(s) = get(SLOTS, canonical) {
        return Some((Some(s.len()), s));
    }
    let len = match canonical {
        "__proto__" => None,
        "toString" | "valueOf" | "toLocaleString" => Some(0),
        "__defineGetter__" | "__defineSetter__" => Some(2),
        k if inherited(k) => Some(1),
        _ => return None,
    };
    Some((len, &[]))
}

/// `blockAttrs`
pub fn block_attrs(continues: bool) -> String {
    format!(
        " once=\"true\"{}",
        if continues {
            " continues=\"previous\""
        } else {
            ""
        }
    )
}

/// `collect`: the element names under a return block, and what did not resolve.
pub fn collect(tree: &Tree<Extra>, list: &[Id], acc: &mut Vec<String>, bad: &mut Vec<Id>) {
    for id in tree.walk(list) {
        let nd = &tree.nodes[id];
        if !nd.is_canonical() || nd.slot_name == Some(true) {
            continue;
        }
        let (canonical, tier) = (
            nd.canonical.as_deref().unwrap_or(""),
            nd.tier.as_deref().unwrap_or(""),
        );
        if tier == "unknown" || tier == "empty" {
            bad.push(id);
        } else if canonical != "PH" {
            acc.push(el_name(canonical, tier, gloss_arg(&nd.gloss)));
        }
    }
}

/// `slotAttr`: the parameter a template call wrote this node for, on
/// whatever element the node becomes. A bound value is `<user-input slot>`,
/// and what a named fill carried past its value is marked the same way, so
/// the call can be rebuilt from the expansion.
pub fn slot_attr<X>(nd: &Node<X>) -> String {
    nd.bound_slot
        .as_deref()
        .filter(|s| !s.is_empty())
        .map_or(String::new(), |s| format!(" slot=\"{}\"", xesc(s)))
}

/// `emitLogic`, for the Logic a `[logic]` node carries; `slot` is the
/// node's `slotAttr`.
pub fn emit_logic(extra: &Extra, d: usize, l: &mut Vec<String>, slot: &str) {
    let lg = extra.as_ref().expect("a logic node carries its Logic");
    let name = if lg.name.is_empty() {
        String::new()
    } else {
        format!(" name=\"{}\"", xesc(&lg.name))
    };
    l.push(format!("{}<logic{name}{slot}>", pad(d)));
    for r in &lg.rules {
        let mut at = vec![format!("kind=\"{}\"", r.kind)];
        if let Some(n) = r.name.as_deref().filter(|n| !n.is_empty()) {
            at.push(format!("var=\"{}\"", xesc(n)));
        }
        l.push(format!("{}<rule {}>", pad(d + 1), at.join(" ")));
        l.push(format!(
            "{}<source>{}</source>",
            pad(d + 2),
            xesc(&r.source)
        ));
        l.push(format!("{}<reads>{}</reads>", pad(d + 2), xesc(&r.reads)));
        if let Some(t) = r.then.as_deref().filter(|t| !t.is_empty()) {
            l.push(format!("{}<then>{}</then>", pad(d + 2), xesc(t)));
        }
        if !r.uses.is_empty() {
            l.push(format!(
                "{}<uses>{}</uses>",
                pad(d + 2),
                xesc(&r.uses.join(", "))
            ));
        }
        l.push(format!("{}</rule>", pad(d + 1)));
    }
    for v in &lg.missing {
        l.push(format!(
            "{}<needs var=\"{}\">usado e nunca definido</needs>",
            pad(d + 1),
            xesc(v)
        ));
    }
    l.push(format!("{}</logic>", pad(d)));
}

enum Frame {
    Node(Id, usize),
    /// a bare link that heads the run a hole's name opened: `chain="extend"`
    /// whichever operator wrote it
    Head(Id, usize),
    Tail(Vec<String>),
    /// the hole's own `<needs>` line, inside a `<placeholder>`
    Line(String, usize),
}

/// `holeOf`: the hole's `<needs>` line, unchanged in shape (PACKAGE_TARGET G3),
/// and — when the PH holds more than its name and its question — the order its
/// `<placeholder>` writes: `None` is the `<needs>`, where the question was
/// written (with no question, after the name and the links straight after it).
struct Hole {
    needs: String,
    kids: Option<Vec<Option<Id>>>,
    run_head: Option<Id>,
}

fn hole_of(tree: &Tree<Extra>, id: Id) -> Hole {
    let kids = &tree.nodes[id].children;
    let name = kids
        .iter()
        .copied()
        .find(|&c| tree.nodes[c].slot_name == Some(true));
    let q = kids.iter().copied().find(|&c| tree.nodes[c].is_literal());
    /* the name lowercase, read in any case (the Regent, 2026-11-20) */
    let slot = name.map_or(String::new(), |c| {
        format!(
            " slot=\"{}\"",
            xesc(&tree.nodes[c].raw.as_deref().unwrap_or("").to_lowercase())
        )
    });
    let text = q.map_or("sem resposta".to_string(), |c| {
        tree.nodes[c].v.clone().unwrap_or_default()
    });
    let needs = format!("<needs{slot}>{}</needs>", xesc(&text));
    let filled = q.is_some_and(|c| {
        tree.nodes[c]
            .bound_slot
            .as_deref()
            .is_some_and(|s| !s.is_empty())
    });
    let held = kids.iter().any(|&c| Some(c) != name && Some(c) != q);
    if !held && !filled {
        return Hole {
            needs,
            kids: None,
            run_head: None,
        };
    }
    let mut run: Vec<Id> = Vec::new();
    if let Some(n) = name {
        let at = kids.iter().position(|&c| c == n).unwrap_or(0);
        run.extend(
            kids[at + 1..]
                .iter()
                .copied()
                .take_while(|&c| tree.nodes[c].chain_element == Some(true)),
        );
    }
    let mut out: Vec<Option<Id>> = kids
        .iter()
        .copied()
        .filter(|&c| Some(c) != name)
        .map(|c| {
            if Some(c) == q && !filled {
                None
            } else {
                Some(c)
            }
        })
        .collect();
    if q.is_none() {
        out.insert(run.len(), None);
    }
    Hole {
        needs,
        kids: Some(out),
        run_head: run.first().copied(),
    }
}

/// `emit`: one node and everything under it, iteratively — a tail frame holds
/// the lines that close a node, pushed before its children so they come after.
/// `operandAttr`: the operand of an IF travels as an attribute — `[if'x'` is
/// `<if cond="x">` (decided 2026-09-27) — and the first literal of a BLOCK, a
/// SECTION or a PT is its name, `[block'review'` is `<block name="review">`
/// (decided 2026-10-26) and `[part'core'` is `<part name="core">` (decided
/// 2026-11-11), when it
/// carries nothing else: no template slot, no reference, some text. The
/// attribute's name and the literal.
fn operand_attr(tree: &Tree<Extra>, id: Id, binds: &[String]) -> Option<(&'static str, Id)> {
    let nd = &tree.nodes[id];
    let name = get(OPERAND_ATTR, nd.canonical.as_deref()?)?;
    if nd.chain_element == Some(true) {
        return None;
    }
    let lit = nd.children.iter().copied().find(|&c| {
        let k = &tree.nodes[c];
        k.is_literal() && k.form.as_deref() != Some("raw") && k.role.as_deref() != Some("result")
    })?;
    let k = &tree.nodes[lit];
    if k.bound_slot.as_deref().is_some_and(|s| !s.is_empty()) {
        return None;
    }
    let v = js_trim(k.v.as_deref().unwrap_or(""));
    /* `binds` is a plain object: a member of the prototype is bound */
    if v.is_empty() || (k.is_binder != Some(true) && (binds.contains(&v) || inherited(&v))) {
        return None;
    }
    Some((name, lit))
}

/// `pinOf` (EMS-002 ORD-0044, N3 a): what a PIN says as attributes — its
/// form, the word chained straight after it, with the alias of an `if` and
/// the value of a `case` from its first literal; or the type it pins, the
/// command chained there alone — and the children that said it.
fn pin_of(tree: &Tree<Extra>, id: Id) -> Option<(Vec<String>, Vec<Id>)> {
    let nd = &tree.nodes[id];
    let first = *nd.children.first()?;
    let f = &tree.nodes[first];
    let origin = |n: &Node<Extra>| {
        n.origin
            .as_ref()
            .and_then(|o| o.as_deref())
            .map(str::to_string)
    };
    if f.slot_name == Some(true) {
        let form = f.raw.as_deref().unwrap_or("").to_lowercase();
        let mut attrs = vec![format!("form=\"{}\"", xesc(&form))];
        let mut drop = vec![first];
        let name = match form.as_str() {
            "if" => Some("alias"),
            "case" => Some("value"),
            _ => None,
        };
        if let Some(name) = name
            && let Some(lit) = nd.children.iter().copied().find(|&c| {
                let k = &tree.nodes[c];
                k.is_literal()
                    && k.form.as_deref() != Some("raw")
                    && k.role.as_deref() != Some("result")
            })
        {
            let k = &tree.nodes[lit];
            let v = if k.bound_slot.as_deref().is_some_and(|b| !b.is_empty()) {
                String::new()
            } else {
                js_trim(k.v.as_deref().unwrap_or(""))
            };
            if !v.is_empty() {
                attrs.push(format!("{name}=\"{}\"", xesc(&v)));
                drop.push(lit);
            }
        }
        return Some((attrs, drop));
    }
    let tier = f.tier.as_deref().unwrap_or("");
    let next_is_item = nd.children.get(1).is_some_and(|&c| {
        let n = &tree.nodes[c];
        n.chain_element == Some(true) && origin(n).as_deref() == Some("item")
    });
    if f.chain_element == Some(true)
        && origin(f).as_deref() == Some("extend")
        && tier != "unknown"
        && tier != "empty"
        && !next_is_item
    {
        let t = f.canonical.as_deref().unwrap_or("undefined").to_lowercase();
        return Some((vec![format!("type=\"{}\"", xesc(&t))], vec![first]));
    }
    None
}

/// What the whole document says of its nodes: the names it binds, and what
/// each PIN pins.
pub struct Scope<'a> {
    pub binds: &'a [String],
    pub pins: &'a [Pin],
    /// The id the engine gives an element a PIN pins, where the source gives
    /// it neither a name nor an id (EMS-004 ORD-0007, PY-3 a).
    pub ids: &'a [(Id, String)],
    /// What each PIN's `ref` says: the name of every element it pins.
    pub refs: &'a [(Id, String)],
}

/// The name an element's tag carries for a `ref`: its id, its `name` or its
/// `binds`. One with a space in it can't stand in a list of names.
fn tag_name_of(tree: &Tree<Extra>, id: Id, binds: &[String]) -> Option<String> {
    let nd = &tree.nodes[id];
    let named = || {
        operand_attr(tree, id, binds)
            .filter(|(a, _)| *a == "name")
            .map(|(_, lit)| tree.nodes[lit].v.clone().unwrap_or_default())
            .filter(|v| !v.chars().any(js_space))
    };
    let bound = || {
        nd.children
            .iter()
            .map(|&c| &tree.nodes[c])
            .find(|k| k.is_binder == Some(true))
            .map(|k| js_trim(k.v.as_deref().unwrap_or("")))
    };
    nd.mark.clone().or_else(named).or_else(bound)
}

/// `ids` and `refs` of the scope: an element pinned with no name takes its
/// type and its number among the elements of that type, `rev-01`. No id a
/// source writes holds a `-`, so the way back knows the engine's by it.
type Named = Vec<(Id, String)>;
fn pin_refs(tree: &Tree<Extra>, pins: &[Pin], binds: &[String]) -> (Named, Named) {
    let (mut ids, mut refs): (Named, Named) = Default::default();
    if pins
        .iter()
        .all(|p| p.types.iter().all(|(_, m)| m.is_empty()))
    {
        return (ids, refs);
    }
    for pin in pins {
        let mut said: Vec<String> = Vec::new();
        for (ty, matches) in &pin.types {
            for &m in matches {
                let known = tag_name_of(tree, m, binds)
                    .or_else(|| ids.iter().find(|(i, _)| *i == m).map(|(_, n)| n.clone()));
                let name = known.unwrap_or_else(|| {
                    let id = format!("{ty}-{}", item_number(number_of(tree, m)));
                    ids.push((m, id.clone()));
                    id
                });
                if !said.contains(&name) {
                    said.push(name);
                }
            }
        }
        if !said.is_empty() {
            refs.push((pin.id, said.join(" ")));
        }
    }
    (ids, refs)
}

pub fn emit(
    tree: &mut Tree<Extra>,
    root: Id,
    start: usize,
    l: &mut Vec<String>,
    ctx: &Context,
    describe: bool,
    scope: &Scope,
) {
    let Scope {
        binds,
        pins,
        ids,
        refs,
    } = *scope;
    let of =
        |list: &[(Id, String)], id: Id| list.iter().find(|(i, _)| *i == id).map(|(_, n)| n.clone());
    let mut stack = vec![Frame::Node(root, start)];
    while let Some(f) = stack.pop() {
        let (id, d, head) = match f {
            Frame::Tail(t) => {
                l.extend(t);
                continue;
            }
            Frame::Line(s, d) => {
                l.push(format!("{}{s}", pad(d)));
                continue;
            }
            Frame::Node(id, d) => (id, d, false),
            Frame::Head(id, d) => (id, d, true),
        };
        let push_kids = |stack: &mut Vec<Frame>, kids: &[Id], d: usize| {
            stack.extend(kids.iter().rev().map(|&k| Frame::Node(k, d)))
        };
        let nd = tree.nodes[id].clone();

        if nd.is_literal() {
            let v = nd.v.clone().unwrap_or_default();
            if nd.form.as_deref() == Some("raw") {
                l.push(format!(
                    "{}<off{}>{}</off>",
                    pad(d),
                    slot_attr(&nd),
                    xesc(&js_trim(&v))
                ));
                continue;
            }
            let slot = slot_attr(&nd);
            let role = if nd.role.as_deref() == Some("result") {
                " role=\"result\""
            } else {
                ""
            };
            /* a literal whose text is a bound name refers to it; `binds` is a
            plain object, so the prototype's names are bound too */
            let mut refer = String::new();
            if nd.is_binder != Some(true) {
                let name = js_trim(&v);
                if !name.is_empty() && (binds.contains(&name) || inherited(&name)) {
                    refer = format!(" ref=\"{}\"", xesc(&name));
                }
            }
            l.push(format!(
                "{}<user-input{slot}{role}{refer}>{}</user-input>",
                pad(d),
                xesc(&v)
            ));
            continue;
        }
        if nd.text == Some(true) {
            l.push(format!(
                "{}<off{}>{}</off>",
                pad(d),
                slot_attr(&nd),
                xesc(nd.v.as_deref().unwrap_or(""))
            ));
            continue;
        }
        /* one `[off]` region, one <off> (XML_REFERENCE §4): a region with no
        raw child is the element with nothing in it */
        if nd.mode.as_deref().is_some_and(|m| !m.is_empty()) {
            if nd.children.is_empty() {
                l.push(format!("{}<off></off>", pad(d)));
            } else {
                push_kids(&mut stack, &nd.children, d);
            }
            continue;
        }
        if nd.raw_fence == Some(true) {
            l.push(format!(
                "{}<raw{}>{}</raw>",
                pad(d),
                slot_attr(&nd),
                xesc(nd.v.as_deref().unwrap_or(""))
            ));
            continue;
        }
        if nd.logic.is_some() {
            emit_logic(&nd.extra, d, l, &slot_attr(&nd));
            continue;
        }
        if nd.is_template() {
            let expanded = nd.expanded == Some(true);
            let means = match (&nd.gloss, expanded) {
                (Some(g), true) if !matches!(g, Gloss::Text(t) if t.is_empty()) => {
                    format!(" means=\"{}\"", xesc(&gloss_text(g)))
                }
                _ => String::new(),
            };
            let ta = format!(
                " name=\"{}\"{}{}{means}{}",
                xesc(nd.template.as_deref().unwrap_or("")),
                if nd.is_def == Some(true) {
                    " define=\"true\""
                } else {
                    ""
                },
                if expanded { " expanded=\"true\"" } else { "" },
                slot_attr(&nd)
            );
            if nd.children.is_empty() {
                l.push(format!("{}<template{ta}/>", pad(d)));
                continue;
            }
            l.push(format!("{}<template{ta}>", pad(d)));
            stack.push(Frame::Tail(vec![format!("{}</template>", pad(d))]));
            push_kids(&mut stack, &nd.children, d + 1);
            continue;
        }
        /* an empty template slot: the question travels in place of the answer */
        /* a hole that holds nothing but its name and its question is its
        <needs> line alone; one that holds more is a <placeholder> */
        let hole = (nd.canonical.as_deref() == Some("PH")).then(|| hole_of(tree, id));
        /* the id the source writes, or the one a PIN needs it to have; before
        every other attribute, since the operator of a link closes its tag */
        let mark = nd
            .mark
            .clone()
            .or_else(|| of(ids, id))
            .map(|m| format!("id=\"{}\"", xesc(&m)));
        if let Some(Hole {
            needs, kids: None, ..
        }) = &hole
        {
            let needs = match &mark {
                Some(m) => needs.replacen("<needs", &format!("<needs {m}"), 1),
                None => needs.clone(),
            };
            l.push(format!("{}{needs}", pad(d)));
            continue;
        }

        let bare = nd.chain_element == Some(true);
        let origin = nd.origin.clone().flatten();
        /* `chain` marks a bare link by the operator that attached it; `join`
        is the same for `,` between bracketed siblings */
        let chain = match origin.as_deref() {
            Some(o @ ("extend" | "item")) if bare => {
                Some(format!("chain=\"{}\"", if head { "extend" } else { o }))
            }
            _ => None,
        };
        let join =
            (!bare && origin.as_deref() == Some("item")).then(|| "join=\"item\"".to_string());
        let (canonical, tier) = (
            nd.canonical.clone().unwrap_or_default(),
            nd.tier.clone().unwrap_or_default(),
        );
        let moved = if tier == "unknown" || tier == "empty" {
            None
        } else {
            operand_attr(tree, id, binds)
        };
        let pin = if canonical == "PIN" && tier != "unknown" && tier != "empty" {
            pin_of(tree, id)
        } else {
            None
        };
        /* the limit of a PIN is said by its tag, and is no block of its own */
        let limit = if canonical == "PIN" {
            limit_of(tree, id)
        } else {
            None
        };
        let (open, close) = if tier == "unknown" || tier == "empty" {
            let mut at = vec![format!("tag=\"{}\"", xesc(nd.raw.as_deref().unwrap_or("")))];
            at.extend(mark.clone());
            if let Some(Some(s)) = &nd.suggestion {
                at.push(format!("nearest=\"{}\"", xesc(&s.name.to_lowercase())));
            }
            at.extend(chain.clone());
            at.extend(join.clone());
            if let Some(s) = slot_attr(&nd).strip_prefix(' ') {
                at.push(s.to_string());
            }
            (
                format!("<unresolved {}", at.join(" ")),
                "unresolved".to_string(),
            )
        } else {
            let el = el_name(&canonical, &tier, gloss_arg(&nd.gloss));
            let mut attrs: Vec<String> = Vec::from_iter(mark.clone());
            if nd.editorial == Some(true) {
                attrs.push("force=\"editorial\"".into());
            }
            attrs.extend(chain.clone());
            attrs.extend(join.clone());
            if let Some(s) = slot_attr(&nd).strip_prefix(' ') {
                attrs.push(s.to_string());
            }
            if let Some((a, lit)) = moved {
                attrs.push(format!(
                    "{a}=\"{}\"",
                    xesc(tree.nodes[lit].v.as_deref().unwrap_or(""))
                ));
            }
            if let Some((a, _)) = &pin {
                attrs.extend(a.iter().cloned());
            }
            if let Some((_, word)) = limit {
                attrs.push(format!("within=\"{word}\""));
            }
            if let Some(r) = of(refs, id) {
                attrs.push(format!("ref=\"{}\"", xesc(&r)));
            }
            /* a primitive that received an operand */
            if stands_alone(&canonical, ctx)
                && nd.children.iter().any(|&c| {
                    tree.nodes[c].is_canonical() && tree.nodes[c].chain_element != Some(true)
                })
            {
                attrs.push("imperative=\"true\"".into());
            }
            if let Some(b) = binding_of(tree, id) {
                attrs.push(format!("binds=\"{}\"", xesc(&b)));
            }
            if describe {
                let mean = def_of(&canonical, ctx)
                    .map(|v| js_value(Some(v)))
                    .or_else(|| nd.gloss.as_ref().map(gloss_text))
                    .filter(|m| !m.is_empty());
                if let Some(m) = mean {
                    attrs.push(format!("means=\"{}\"", xesc(&m)));
                }
                if species_of(&canonical, ctx) == Some("composite") {
                    let mut uniq: Vec<String> = Vec::new();
                    let mut seen: Vec<String> = Vec::new();
                    for a in atoms_of(&canonical, ctx).unwrap_or_default() {
                        if !seen.contains(&a) {
                            uniq.push(a.to_lowercase());
                            seen.push(a);
                        }
                    }
                    uniq.sort_by(|a, b| a.encode_utf16().cmp(b.encode_utf16()));
                    attrs.push(format!("made-of=\"{}\"", xesc(&uniq.join(" "))));
                }
            }
            (
                format!(
                    "<{el}{}",
                    if attrs.is_empty() {
                        String::new()
                    } else {
                        format!(" {}", attrs.join(" "))
                    }
                ),
                el,
            )
        };

        let kids = tree.value_children(id);
        /* ordered slots: each empty position travels as <needs slot="n"> */
        let slots = if bare { None } else { slots_of(&canonical) };
        let mut slot_needs: Vec<(usize, String)> = Vec::new();
        if let Some((len, named)) = slots {
            for k in kids.len()..len.unwrap_or(0) {
                slot_needs.push((k + 1, named.get(k).copied().unwrap_or("").to_string()));
            }
        }
        let frame = if slots.is_some() {
            None
        } else {
            get(FRAMES, &canonical)
        };
        let needs = frame
            .filter(|_| !bare && kids.is_empty())
            .map(|f| f.first().copied().unwrap_or("").replacen('*', "", 1))
            .or_else(|| deep_inference(tree, id, ctx).map(|_| "the subject".to_string()));

        /* the frame counts the operand where it was written; the element does not repeat it */
        let all: Vec<Id> = nd
            .children
            .iter()
            .copied()
            .filter(|&c| {
                moved.is_none_or(|(_, lit)| c != lit)
                    && pin.as_ref().is_none_or(|(_, d)| !d.contains(&c))
                    && limit.is_none_or(|(l, _)| c != l)
            })
            .collect();
        let empty = hole
            .as_ref()
            .and_then(|h| h.kids.as_ref())
            .map_or(all.is_empty(), |k| k.is_empty());
        /* a part no block holds asks which block it slices */
        let slices = part_outside_block(tree, id);
        /* a PIN with no form, or one that pins nothing (EMS-004 ORD-0007) */
        let unpinned = pins
            .iter()
            .find(|p| p.id == id)
            .map(|p| p.needs())
            .unwrap_or_default();
        if empty && needs.is_none() && !slices && slot_needs.is_empty() && unpinned.is_empty() {
            l.push(format!("{}{open}/>", pad(d)));
            continue;
        }
        l.push(format!("{}{open}>", pad(d)));
        if let Some(n) = needs {
            l.push(format!("{}<needs>{}</needs>", pad(d + 1), xesc(&n)));
        }
        if slices {
            l.push(format!("{}<needs>the block it slices</needs>", pad(d + 1)));
        }
        for want in &unpinned {
            l.push(format!("{}<needs>{}</needs>", pad(d + 1), xesc(want)));
        }
        let mut tail: Vec<String> = slot_needs
            .iter()
            .map(|(pos, want)| {
                format!("{}<needs slot=\"{pos}\">{}</needs>", pad(d + 1), xesc(want))
            })
            .collect();
        /* a name a reference writes and nothing binds */
        tail.extend(unbound_refs(tree, id, binds).iter().map(|v| {
            format!(
                "{}<needs var=\"{}\">referenciado e nunca ligado</needs>",
                pad(d + 1),
                xesc(v)
            )
        }));
        tail.push(format!("{}</{close}>", pad(d)));
        stack.push(Frame::Tail(tail));
        match hole {
            Some(Hole {
                needs: line,
                kids: Some(kids),
                run_head,
            }) => {
                for k in kids.iter().rev() {
                    stack.push(match *k {
                        None => Frame::Line(line.clone(), d + 1),
                        Some(c) if Some(c) == run_head => Frame::Head(c, d + 1),
                        Some(c) => Frame::Node(c, d + 1),
                    });
                }
            }
            _ => push_kids(&mut stack, &all, d + 1),
        }
    }
}

/* ---- the structural pass (PACKAGE_TARGET.md §3, §4), line by line ---- */

fn js_ws(c: char) -> bool {
    js_space(c)
}

/// `packageIndent`: the leading spaces.
pub fn package_indent(s: &str) -> usize {
    s.len() - s.trim_start_matches(' ').len()
}

/// Where `/\s<attr>` followed by what `after` accepts matches first: the
/// byte offset of the whitespace.
fn find_attr(line: &str, attr: &str, after: impl Fn(&str) -> bool) -> Option<usize> {
    let mut from = 0;
    while let Some(k) = line[from..].find(attr) {
        let at = from + k;
        let ws = line[..at].chars().next_back();
        if ws.is_some_and(js_ws) && after(&line[at + attr.len()..]) {
            return Some(at - ws.map_or(0, char::len_utf8));
        }
        from = at + attr.len();
    }
    None
}
/// `/\s*\/>/`, anchored where it is tried.
fn closes_self(rest: &str) -> bool {
    rest.trim_start_matches(js_ws).starts_with("/>")
}
fn chain_of(line: &str, attr: &str) -> bool {
    find_attr(line, attr, closes_self).is_some()
}
/// `.replace(/\s<attr>/, "")`: the first whitespace-led occurrence removed.
fn drop_attr(line: &str, attr: &str) -> String {
    match find_attr(line, attr, |_| true) {
        Some(at) => {
            let ws = line[at..].chars().next().map_or(0, char::len_utf8);
            format!("{}{}", &line[..at], &line[at + ws + attr.len()..])
        }
        None => line.to_string(),
    }
}
/// `/^<([a-z-]+)/`
fn tag_name(t: &str) -> Option<&str> {
    let rest = t.strip_prefix('<')?;
    let n = rest
        .find(|c: char| !(c.is_ascii_lowercase() || c == '-'))
        .unwrap_or(rest.len());
    (n > 0).then(|| &rest[..n])
}

/// `packageSpan`: the last line of the element that opens at `i`.
pub fn package_span(l: &[String], i: usize) -> usize {
    let ind: Vec<usize> = l.iter().map(|s| package_indent(s)).collect();
    let t: Vec<&str> = l.iter().map(|s| s.trim_start_matches(' ')).collect();
    span(&ind, &t, i)
}
/// `packageSpan` over each line's indent and text, read once: the pass asks
/// it of every line, and a deep document holds thousands of lines at the
/// indent's ceiling, each scanned to its close.
fn span(ind: &[usize], t: &[&str], i: usize) -> usize {
    let head = t[i];
    if !head.starts_with('<')
        || head.starts_with("</")
        || head.trim_end_matches(js_ws).ends_with("/>")
    {
        return i;
    }
    let Some(name) = tag_name(head) else { return i };
    let close = format!("</{name}>");
    for j in i + 1..t.len() {
        if ind[j] < ind[i] {
            return i;
        }
        if ind[j] == ind[i] && t[j] == close {
            return j;
        }
    }
    i
}

/// The item scheme (EMS-002 ORD-0043): the name a run's head gives its
/// items — its `name`, its `binds`, or its element name — as `originName`
/// reads it; `null` where the line opens no element, as the JS writes it.
fn origin_name(line: &str) -> String {
    let at = line.len() - line.trim_start_matches(' ').len();
    let Some((tag, attrs, _, _)) = glyph_util::start_tag(line, at) else {
        return "null".into();
    };
    let get = |k: &str| {
        attrs
            .iter()
            .find(|(n, _)| n == k)
            .map(|(_, v)| v.clone())
            .filter(|v| !v.is_empty())
    };
    get("name").or_else(|| get("binds")).unwrap_or(tag)
}

/// `withOrigin`: `origin` written last among the open tag's attributes, and
/// never twice.
fn with_origin(line: &str, v: &str) -> String {
    let first = line.split('>').next().unwrap_or("");
    let has = first
        .match_indices("origin=\"")
        .any(|(i, _)| first[..i].chars().next_back().is_some_and(js_ws));
    let at = line.len() - line.trim_start_matches(' ').len();
    let Some((_, _, end, closes)) = glyph_util::start_tag(line, at).filter(|_| !has) else {
        return line.to_string();
    };
    let close = if closes { end - 2 } else { end - 1 };
    let cut = line[..close].trim_end_matches(js_ws).len();
    format!("{} origin=\"{v}\"{}", &line[..cut], &line[cut..])
}

/// `itemNumber`: two digits, three past 99.
fn item_number(n: usize) -> String {
    format!("{n:02}")
}

/// `packagePass`: a run of bare links becomes one `<chain>`, a run of
/// bracketed conjuncts one `<holds>`, and a composite gets its `<invoke>`.
pub fn package_pass(l: Vec<String>, ctx: &Context) -> Vec<String> {
    /* 3 — a maximal run of siblings, an `extend` then `item`s, is one <chain> */
    let mut out: Vec<String> = Vec::new();
    let mut i = 0;
    while i < l.len() {
        if !chain_of(&l[i], "chain=\"extend\"") {
            out.push(l[i].clone());
            i += 1;
            continue;
        }
        let ind = package_indent(&l[i]);
        let mut j = i + 1;
        while j < l.len() && package_indent(&l[j]) == ind && chain_of(&l[j], "chain=\"item\"") {
            j += 1;
        }
        let padding = " ".repeat(ind);
        let root = origin_name(&l[i]);
        out.push(format!("{padding}<chain>"));
        for (r, line) in l[i..j].iter().enumerate() {
            let dropped = match find_attr(line, "chain=\"extend\"", |_| true)
                .into_iter()
                .chain(find_attr(line, "chain=\"item\"", |_| true))
                .min()
            {
                Some(at)
                    if line[at..]
                        .trim_start_matches(js_ws)
                        .starts_with("chain=\"extend\"") =>
                {
                    drop_attr(line, "chain=\"extend\"")
                }
                Some(_) => drop_attr(line, "chain=\"item\""),
                None => line.clone(),
            };
            let link = match (j - i > 1, r) {
                (false, _) => dropped,
                (true, 0) => with_origin(&dropped, &format!("root-{root}")),
                (true, r) => with_origin(&dropped, &format!("{root}-item-{}", item_number(r))),
            };
            out.push(format!("  {link}"));
        }
        out.push(format!("{padding}</chain>"));
        i = j;
    }

    /* 3b — a head and its `join="item"` followers are one <holds> */
    let join = |line: &str| {
        find_attr(line, "join=\"item\"", |rest| {
            rest.starts_with(|c: char| js_ws(c) || c == '/' || c == '>')
        })
        .is_some()
    };
    let ind: Vec<usize> = out.iter().map(|s| package_indent(s)).collect();
    let text: Vec<&str> = out.iter().map(|s| s.trim_start_matches(' ')).collect();
    let mut held: Vec<String> = Vec::new();
    let mut h = 0;
    while h < out.len() {
        let head_end = span(&ind, &text, h);
        let h_ind = ind[h];
        let mut members: Vec<(usize, usize)> = Vec::new();
        let mut k = head_end + 1;
        while k < out.len() && ind[k] == h_ind && join(&out[k]) {
            let m_end = span(&ind, &text, k);
            members.push((k, m_end));
            k = m_end + 1;
        }
        if members.is_empty() {
            held.push(out[h].clone());
            h += 1;
            continue;
        }
        let hp = " ".repeat(h_ind);
        let head = origin_name(&out[h]);
        held.push(format!("{hp}<holds>"));
        for (q, line) in out[h..=head_end].iter().enumerate() {
            let line = if q == 0 {
                with_origin(line, &format!("root-{head}"))
            } else {
                line.clone()
            };
            held.push(format!("  {line}"));
        }
        for (n, &(a, b)) in members.iter().enumerate() {
            for (q, line) in out[a..=b].iter().enumerate() {
                let member = drop_attr(line, "join=\"item\"");
                let member = if q == 0 {
                    with_origin(&member, &format!("{head}-item-{}", item_number(n + 1)))
                } else {
                    member
                };
                held.push(format!("  {member}"));
            }
        }
        held.push(format!("{hp}</holds>"));
        h = members.last().expect("a member").1 + 1;
    }

    /* 4 — <invoke>, first child of a composite's element */
    let mut with_invokes: Vec<String> = Vec::new();
    for line in held {
        let t = line.trim_start_matches(' ').to_string();
        let ind = package_indent(&line);
        with_invokes.push(line);
        if !t.starts_with('<') || t.starts_with("</") || t.ends_with("/>") {
            continue;
        }
        let Some(nm) =
            tag_name(&t).filter(|n| t[1 + n.len()..].starts_with(|c: char| js_ws(c) || c == '>'))
        else {
            continue;
        };
        let Some((_, hit)) = derived().gloss_reverse.iter().find(|(k, _)| k == nm) else {
            continue;
        };
        if species_of(hit.canonical, ctx) != Some("composite") {
            continue;
        }
        let depth = depth_of(hit.canonical, ctx).map_or("null".to_string(), number);
        with_invokes.push(format!(
            "{}<invoke reads=\"{}\" species=\"composite\" depth=\"{depth}\"/>",
            " ".repeat(ind + 2),
            xesc(&js_value(formula_of(hit.canonical, ctx)))
        ));
    }
    with_invokes
}

/// `buildXml(segments, opts)`.
pub fn build_xml(tree: &mut Tree<Extra>, ctx: &Context, describe: bool) -> String {
    if tree.segments.is_empty() {
        return "<!-- escolha um mould ou escreva do lado esquerdo -->".into();
    }
    /* the scope is the whole document: a reference resolves to a binding
    written later as readily as to one written earlier */
    let binds = collect_bindings(tree, &mut |_| {});
    let pins = pins(tree);
    let (ids, refs) = pin_refs(tree, &pins, &binds);
    let scope = Scope {
        binds: &binds,
        pins: &pins,
        ids: &ids,
        refs: &refs,
    };
    let mut l = vec![
        format!("<glyph-package engine=\"{VERSION}\">"),
        format!("{}<schema/>", pad(1)),
    ];
    for s in 0..tree.segments.len() {
        let sg = tree.segments[s].clone();
        l.push(format!("{}<block{}>", pad(1), block_attrs(sg.continues)));
        /* a mood colours the whole segment, a return segment as well: the
        block's first child on both branches (XML_REFERENCE §6) */
        if let Some(first) = sg.mood.first() {
            let mut a = vec![format!("dominant=\"{}\"", xesc(&gloss_text(&first.gloss)))];
            if sg.mood.len() > 1 {
                a.push(format!(
                    "also=\"{}\"",
                    xesc(
                        &sg.mood[1..]
                            .iter()
                            .map(|m| gloss_text(&m.gloss))
                            .collect::<Vec<_>>()
                            .join(",")
                    )
                ));
            }
            l.push(format!("{}<mood {}/>", pad(2), a.join(" ")));
        }
        if sg.is_return {
            let (mut exp, mut bad) = (Vec::new(), Vec::new());
            collect(tree, &sg.children, &mut exp, &mut bad);
            let head = format!("<user-expectative expects=\"{}\"", xesc(&exp.join(",")));
            if sg.children.is_empty() {
                l.push(format!("{}{head}/>", pad(2)));
            } else {
                l.push(format!("{}{head}>", pad(2)));
                for &c in &sg.children {
                    emit(tree, c, 3, &mut l, ctx, describe, &scope);
                }
                l.push(format!("{}</user-expectative>", pad(2)));
            }
        } else {
            for &c in &sg.children {
                emit(tree, c, 2, &mut l, ctx, describe, &scope);
            }
        }
        l.push(format!("{}</block>", pad(1)));
        if sg.breaks > 0 {
            l.push(format!("{}<break/>", pad(1)));
        }
    }
    l.push("</glyph-package>".into());
    /* the schema is what the content declares, read off the content itself
    (EMS-002 ORD-0036); a package that declares nothing keeps <schema/> */
    let mut out = package_pass(l, ctx);
    let decl = glyph_util::declarations_of(&out[2..].join("\n"));
    if !decl.is_empty() {
        let mut schema = vec![format!("{}<schema>", pad(1))];
        schema.extend(
            decl.iter()
                .map(|d| format!("{}{}", pad(2), glyph_util::declares_line(d))),
        );
        schema.push(format!("{}</schema>", pad(1)));
        out.splice(1..2, schema);
    }
    out.join("\n")
}

/// `toXML(src, opts)`: human → glyph → XML, in one call.
pub fn to_xml(src: &str, o: &Opts, describe: bool) -> Result<String, Thrown> {
    let mut p = parse(src, o)?;
    Ok(build_xml(&mut p.tree, o.ctx, describe))
}
