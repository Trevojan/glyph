//! EMS-004 ORD-0007, the match of a PIN, the Rust only: which elements each
//! `[pin-…]` pins, and what one that pins nothing asks
//! (INTAKE-PIN-SELECTOR.md §5 and §7).
//!
//! A PIN with a type pins the last element of that type before it in the
//! source, and every one of the package where none stands before it (PS-2). A
//! literal names a binding, and the PIN pins the last of the type inside it
//! (PS-1, PS-4); the name of a level written as a placeholder stands for its
//! part (PX-1 a). It names an id as well, `[rev#core'x']` by `[pin-rev'core']`:
//! the element that carries it, or the last of the type inside it (PY-1 a). A
//! `[block]` or a `[section]` with no name inside the PIN is a limit: the match
//! is the last of the type inside the last one before the PIN (PY-2 a). A
//! chain pins each of its types (PS-5 b).

use glyph_util::esc;
use glyph_util::js_trim;
use glyph_util::tree::{Diag, Id, Node, Tree};

/// One PIN of the package and what it pins.
#[derive(Debug, Clone, PartialEq)]
pub struct Pin {
    pub id: Id,
    /// Which `[pin` of the package it is, counted over the whole tree: what a
    /// reader of the envelope, which has no id, finds its node by.
    pub nth: usize,
    /// `if`, `else` or `case`, whose snippet is its own: it pins no type.
    pub form: Option<String>,
    /// The binding its literal names.
    pub selector: Option<String>,
    /// `block` or `section`: the limit its match stays inside.
    pub limit: Option<String>,
    /// Each type it names, with the elements it pins of it.
    pub types: Vec<(String, Vec<Id>)>,
}

impl Pin {
    /// What the PIN lacks, as its `<needs>` says it: the form, or the match of
    /// each type that pins nothing.
    pub fn needs(&self) -> Vec<String> {
        if self.form.is_some() {
            return Vec::new();
        }
        if self.types.is_empty() {
            return vec!["the form of the pin".into()];
        }
        self.types
            .iter()
            .filter(|(_, m)| m.is_empty())
            .map(|(t, _)| format!("the {t} it pins"))
            .collect()
    }
}

fn origin<X>(n: &Node<X>) -> Option<&str> {
    n.origin.as_ref().and_then(|o| o.as_deref())
}

/// The literal a PIN names a binding with: its first, and none the call bound.
fn selector_of<X>(tree: &Tree<X>, id: Id) -> Option<String> {
    let lit = tree.nodes[id]
        .children
        .iter()
        .map(|&c| &tree.nodes[c])
        .find(|k| {
            k.is_literal()
                && k.form.as_deref() != Some("raw")
                && k.role.as_deref() != Some("result")
        })?;
    let v = js_trim(lit.v.as_deref().unwrap_or(""));
    (!v.is_empty()).then_some(v)
}

/// The word of a limit, `block` or `section`, for a command that is one: with
/// nothing in it, nested straight inside a PIN that names a type and no name.
fn limit_word<X>(tree: &Tree<X>, id: Id) -> Option<&'static str> {
    let nd = &tree.nodes[id];
    let word = match nd.canonical.as_deref() {
        Some("BLOCK") => "block",
        Some("SECTION") => "section",
        _ => return None,
    };
    let pin = nd.parent?;
    let typed = tree.nodes[pin]
        .children
        .first()
        .map(|&c| &tree.nodes[c])
        .is_some_and(|k| {
            k.chain_element == Some(true)
                && k.slot_name != Some(true)
                && origin(k) == Some("extend")
        });
    (nd.children.is_empty()
        && nd.chain_element != Some(true)
        && nd.mark.is_none()
        && tree.nodes[pin].canonical.as_deref() == Some("PIN")
        && typed
        && selector_of(tree, pin).is_none())
    .then_some(word)
}

/// Whether a command is the limit of the PIN that holds it, which is written
/// with no name (PY-2 a). A PIN has one: its first.
pub fn is_limit<X>(tree: &Tree<X>, id: Id) -> bool {
    limit_word(tree, id).is_some()
        && tree.nodes[id]
            .parent
            .is_some_and(|p| limit_of(tree, p).is_some_and(|(l, _)| l == id))
}

/// The limit a PIN holds, and its word.
pub fn limit_of<X>(tree: &Tree<X>, pin: Id) -> Option<(Id, &'static str)> {
    tree.nodes[pin]
        .children
        .iter()
        .find_map(|&c| limit_word(tree, c).map(|w| (c, w)))
}

/// The element a name stands for: the one that carries it as its id, the
/// one whose literal binds it, or the part one of whose levels is the placeholder of that name.
fn bound_by<X: Clone>(tree: &Tree<X>, all: &[Id], name: &str) -> Option<Id> {
    let kids = |id: Id| tree.nodes[id].children.iter().map(|&c| &tree.nodes[c]);
    let binds = |&id: &Id| {
        kids(id).any(|k| k.is_binder == Some(true) && js_trim(k.v.as_deref().unwrap_or("")) == name)
    };
    let level = |&id: &Id| {
        tree.nodes[id].canonical.as_deref() == Some("PT")
            && kids(id).any(|k| {
                k.canonical.as_deref() == Some("PH")
                    && k.children.iter().any(|&s| {
                        let s = &tree.nodes[s];
                        s.slot_name == Some(true)
                            && s.raw
                                .as_deref()
                                .is_some_and(|r| r.eq_ignore_ascii_case(name))
                    })
            })
    };
    let marked = |&id: &Id| tree.nodes[id].mark.as_deref() == Some(name);
    all.iter()
        .copied()
        .find(marked)
        .or_else(|| all.iter().copied().find(binds))
        .or_else(|| all.iter().copied().find(level))
}

/// Whether a node is a type chained to a PIN, `block` in `[pin-block]`: it
/// says what the PIN pins, and is no element.
fn is_type_word<X>(tree: &Tree<X>, id: Id) -> bool {
    let n = &tree.nodes[id];
    n.chain_element == Some(true)
        && n.parent
            .is_some_and(|p| tree.nodes[p].canonical.as_deref() == Some("PIN"))
}

/// Whether a structure is written with no name by right: the type a PIN pins
/// and the limit it pins inside (PY-2 a).
pub fn is_nameless<X>(tree: &Tree<X>, id: Id) -> bool {
    is_type_word(tree, id) || is_limit(tree, id)
}

/// Whether a node is an element of the type a PIN may pin: a command, and
/// never the word of a PIN's own chain nor its limit.
fn is_element<X>(tree: &Tree<X>, id: Id, ty: &str) -> bool {
    let n = &tree.nodes[id];
    n.canonical.as_deref() == Some(ty)
        && n.slot_name != Some(true)
        && !is_type_word(tree, id)
        && !is_limit(tree, id)
}

/// The number of an element among those of its type, from 1, in the order of
/// the source; what a definition holds is no element of the package.
pub fn number_of<X: Clone>(tree: &Tree<X>, id: Id) -> usize {
    let ty = tree.nodes[id].canonical.clone().unwrap_or_default();
    let declared = crate::inside_definitions(tree);
    tree.segments
        .iter()
        .flat_map(|sg| tree.walk(&sg.children))
        .take_while(|&x| x != id)
        .filter(|&x| !declared[x] && is_element(tree, x, &ty))
        .count()
        + 1
}

/// Every PIN of the package in the order of the source, read after the
/// bindings are collected. One a definition holds pins where a call expands
/// it, and one that is a link of a chain holds nothing of its own.
pub fn pins<X: Clone>(tree: &Tree<X>) -> Vec<Pin> {
    let is_pin = |id: Id| tree.nodes[id].canonical.as_deref() == Some("PIN");
    if !(0..tree.nodes.len()).any(is_pin) {
        return Vec::new();
    }
    let declared = crate::inside_definitions(tree);
    let all: Vec<Id> = tree
        .segments
        .iter()
        .flat_map(|sg| tree.walk(&sg.children))
        .filter(|&id| !declared[id])
        .collect();
    let pinned = |id: Id, ty: &str| is_element(tree, id, ty);
    let every: Vec<Id> = tree
        .segments
        .iter()
        .flat_map(|sg| tree.walk(&sg.children))
        .filter(|&id| is_pin(id))
        .collect();
    let mut out = Vec::new();
    for (at, &id) in all.iter().enumerate() {
        let nd = &tree.nodes[id];
        if !is_pin(id) || nd.chain_element == Some(true) || nd.slot_name == Some(true) {
            continue;
        }
        let first = nd.children.first().map(|&c| &tree.nodes[c]);
        let form = first
            .filter(|f| f.slot_name == Some(true))
            .map(|f| f.raw.as_deref().unwrap_or("").to_lowercase());
        let chain: Vec<&Node<X>> = nd
            .children
            .iter()
            .map(|&c| &tree.nodes[c])
            .take_while(|k| k.chain_element == Some(true) && k.slot_name != Some(true))
            .collect();
        let typed = form.is_none() && chain.first().is_some_and(|k| origin(k) == Some("extend"));
        /* a word outside the vocabulary is refused as itself, and asks no form */
        if typed
            && chain
                .iter()
                .any(|k| matches!(k.tier.as_deref(), Some("unknown" | "empty")))
        {
            continue;
        }
        let selector = selector_of(tree, id).filter(|_| typed);
        let limit = limit_of(tree, id).filter(|_| typed).map(|(_, w)| w);
        let find = |ty: &str| -> Vec<Id> {
            let last = |ids: &[Id]| {
                ids.iter()
                    .rev()
                    .copied()
                    .find(|&x| x != id && pinned(x, ty))
            };
            let inside = |scope: Id| last(&tree.walk(&[scope]));
            match (&selector, limit) {
                (Some(name), _) => bound_by(tree, &all, name)
                    .and_then(|scope| {
                        let itself = tree.nodes[scope].mark.as_deref() == Some(name);
                        if itself && scope != id && pinned(scope, ty) {
                            Some(scope)
                        } else {
                            inside(scope)
                        }
                    })
                    .into_iter()
                    .collect(),
                (None, Some(word)) => all[..at]
                    .iter()
                    .rev()
                    .copied()
                    .find(|&x| {
                        tree.nodes[x].chain_element != Some(true) && pinned(x, &word.to_uppercase())
                    })
                    .and_then(|scope| last(&tree.walk(&tree.nodes[scope].children)))
                    .into_iter()
                    .collect(),
                (None, None) => match last(&all[..at]) {
                    Some(x) => vec![x],
                    None => all
                        .iter()
                        .copied()
                        .filter(|&x| x != id && pinned(x, ty))
                        .collect(),
                },
            }
        };
        let mut types: Vec<(String, Vec<Id>)> = Vec::new();
        for k in chain.iter().filter(|_| typed) {
            let ty = k.canonical.clone().unwrap_or_default();
            let word = ty.to_lowercase();
            if !types.iter().any(|(t, _)| *t == word) {
                types.push((word, find(&ty)));
            }
        }
        out.push(Pin {
            id,
            nth: every.iter().position(|&x| x == id).unwrap_or_default(),
            form,
            selector,
            limit: limit.map(str::to_string),
            types,
        });
    }
    out
}

/// `PinWithoutForm` (PN-2 a) and `PinMatchesNothing` (PS-3 a).
pub fn check_pins<X: Clone>(tree: &Tree<X>, g: &mut dyn FnMut(Diag)) {
    for pin in pins(tree) {
        let at = tree.source_at(pin.id);
        if pin.form.is_none() && pin.types.is_empty() {
            g(Diag::new(
                "ask",
                "pin sem forma",
                "<code>[pin</code> não diz condição nem tipo: <strong>the form of the pin</strong>? \
                 Ex.: <code>[pin-if</code>, <code>[pin-rev</code>."
                    .into(),
                "PinWithoutForm",
            )
            .en(
                "pin with no form",
                "<code>[pin</code> says neither a condition nor a type: <strong>the form of the pin</strong>? \
                 E.g. <code>[pin-if</code>, <code>[pin-rev</code>."
                    .into(),
            )
            .at(at));
        }
        for (ty, _) in pin.types.iter().filter(|(_, m)| m.is_empty()) {
            let t = esc(ty);
            let limit = pin.limit.as_ref().map(|l| format!("[{l}]"));
            let (pt, en) = match pin.selector.as_ref().or(limit.as_ref()) {
                Some(s) => (
                    format!(" em <code>{}</code>", esc(s)),
                    format!(" in <code>{}</code>", esc(s)),
                ),
                None => Default::default(),
            };
            g(Diag::new(
                "ask",
                "pin sem alvo",
                format!(
                    "<code>[pin-{t}</code> não encontra <code>[{t}</code>{pt}: <strong>the {t} it pins</strong>?"
                ),
                "PinMatchesNothing",
            )
            .en(
                "pin with no match",
                format!(
                    "<code>[pin-{t}</code> finds no <code>[{t}</code>{en}: <strong>the {t} it pins</strong>?"
                ),
            )
            .at(at));
        }
    }
}
