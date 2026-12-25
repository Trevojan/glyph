//! EMS-004 ORD-0007, the match of a PIN, the Rust only: which elements each
//! `[pin-…]` pins, and what one that pins nothing asks
//! (INTAKE-PIN-SELECTOR.md §5 and §7).
//!
//! A PIN with a type pins the last element of that type before it in the
//! source, and every one of the package where none stands before it (PS-2). A
//! literal names a binding, and the PIN pins the last of the type inside it
//! (PS-1, PS-4); the name of a level written as a placeholder stands for its
//! part (PX-1 a). A chain pins each of its types (PS-5 b).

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

/// The element a name stands for: the one whose literal binds it, or the part
/// one of whose levels is the placeholder of that name.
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
    all.iter()
        .copied()
        .find(binds)
        .or_else(|| all.iter().copied().find(level))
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
    /* what may be pinned: a command, and never the word of a PIN's own chain */
    let pinned = |id: Id, ty: &str| {
        let n = &tree.nodes[id];
        n.canonical.as_deref() == Some(ty)
            && n.slot_name != Some(true)
            && !(n.chain_element == Some(true) && n.parent.is_some_and(is_pin))
    };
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
        let find = |ty: &str| -> Vec<Id> {
            let last = |ids: &[Id]| {
                ids.iter()
                    .rev()
                    .copied()
                    .find(|&x| x != id && pinned(x, ty))
            };
            match &selector {
                Some(name) => bound_by(tree, &all, name)
                    .and_then(|scope| last(&tree.walk(&[scope])))
                    .into_iter()
                    .collect(),
                None => match last(&all[..at]) {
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
            let (pt, en) = match &pin.selector {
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
