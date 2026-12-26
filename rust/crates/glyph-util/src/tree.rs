//! The parser's tree, as an arena.
//!
//! In the JS the tree is plain objects the parser makes and every later pass
//! reads and rewrites — `walk` and `valueChildren` in util.js already read
//! their shape, which is why the shape lives here, on the floor, where
//! templates, rules and the emitters can reach it without reaching the parser.
//! A node is a slot in `Tree::nodes`; `children` and `parent` are indices. What
//! only the parser carries (the Logic it read, the token, the suggestion) is
//! the payload `X`.
//!
//! Every field is optional where the JS object may lack it: a literal has no
//! `canonical`, a command has no `v`. `Some(None)` is a field the JS holds as
//! `null` (a slot name's `origin`).
//!
//! `walk`, `valueChildren` and `stripTags` are util.js's.

pub type Id = usize;

/// A mood the parser attached: `{ name, gloss, order }`.
#[derive(Debug, Clone, PartialEq)]
pub struct Emotion {
    pub name: String,
    pub gloss: Gloss,
    pub order: Option<usize>,
}

/// What the parser suggests for a name outside the vocabulary.
#[derive(Debug, Clone, PartialEq)]
pub struct Suggestion {
    pub name: String,
    pub how: String,
}

/// A gloss. The JS looks session words and moods up in plain objects, so
/// `__proto__` finds `Object.prototype` there, and `constructor` the function
/// `Object` — which JSON drops, and `String()` writes as its source
/// (EMS-001/RETURN.md, ORD-0004).
#[derive(Debug, Clone, PartialEq)]
pub enum Gloss {
    Text(String),
    Prototype,
    Object,
}

/// A token's kind and span, as the node keeps it.
#[derive(Debug, Clone, PartialEq)]
pub struct Span {
    pub k: String,
    pub s: usize,
    pub e: usize,
}

#[derive(Debug, Clone, Default, PartialEq)]
pub struct Node<X> {
    pub id: Option<u64>,
    pub raw: Option<String>,
    pub tier: Option<String>,
    pub canonical: Option<String>,
    pub gloss: Option<Gloss>,
    pub alias: Option<bool>,
    pub auto_closed: Option<bool>,
    pub editorial: Option<bool>,
    pub origin: Option<Option<String>>,
    pub chain_element: Option<bool>,
    pub slot_name: Option<bool>,
    pub depth: Option<usize>,
    pub literal: Option<bool>,
    pub v: Option<String>,
    pub form: Option<String>,
    pub role: Option<String>,
    pub text: Option<bool>,
    pub raw_fence: Option<bool>,
    pub template: Option<String>,
    pub is_def: Option<bool>,
    pub mode: Option<String>,
    pub is_definition: Option<bool>,
    pub expanded: Option<bool>,
    pub bound_slot: Option<String>,
    /// Set by the expander on a call it expanded from a definition written in
    /// the source: the store's constraints of that name are not its own.
    pub from_source: Option<bool>,
    /// Set by the species pass, from the composition store: the species, and
    /// the depth when the store holds a number (`null` otherwise).
    pub species: Option<String>,
    pub composition_depth: Option<Option<f64>>,
    /// The id written after the command's name, `[rev#core` (EMS-004
    /// ORD-0007, PY-1 a).
    pub mark: Option<String>,
    /// The literal that names its command's result.
    pub is_binder: Option<bool>,
    /// A name outside the vocabulary: the neighbour meant, or `null`.
    pub suggestion: Option<Option<Suggestion>>,
    /// A `[logic]` node: the block's name (the parser keeps what it read in
    /// the payload).
    pub logic: Option<String>,
    pub emotions: Vec<Emotion>,
    pub tok: Option<Span>,
    pub children: Vec<Id>,
    pub parent: Option<Id>,
    pub extra: X,
}

impl<X> Node<X> {
    /// JS truthiness of a string field.
    fn has(s: &Option<String>) -> bool {
        s.as_deref().is_some_and(|s| !s.is_empty())
    }
    pub fn is_canonical(&self) -> bool {
        Self::has(&self.canonical)
    }
    pub fn is_literal(&self) -> bool {
        self.literal == Some(true)
    }
    pub fn is_template(&self) -> bool {
        Self::has(&self.template)
    }
}

/// A segment: what `;` or `;;` closes. `continues` and `is_return` are only
/// ever set true; `pending_mode` is the `[off]` node the segment's raw text
/// goes into, `null` once `[on]` arrives.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Segment {
    pub children: Vec<Id>,
    pub mood: Vec<Emotion>,
    pub auto_closed: usize,
    pub breaks: usize,
    pub cause: Option<String>,
    pub continues: bool,
    pub is_return: bool,
    pub pending_mode: Option<Option<Id>>,
}

/// `LIMITS`: where a long block stops growing, warns, or is cut.
pub struct Limits {
    pub indent: usize,
    pub nesting: usize,
    pub auto_close: usize,
    pub ast_depth: usize,
}
pub const LIMITS: Limits = Limits {
    indent: 12,
    nesting: 10,
    auto_close: 8,
    ast_depth: 200,
};

#[derive(Debug, Clone, Default, PartialEq)]
pub struct Tree<X> {
    pub nodes: Vec<Node<X>>,
    pub segments: Vec<Segment>,
}

impl<X: Clone> Tree<X> {
    pub fn add(&mut self, node: Node<X>) -> Id {
        self.nodes.push(node);
        self.nodes.len() - 1
    }

    /// `walk`: pre-order, left to right, iterative. The ids are gathered
    /// first, so the visitor may read the whole tree.
    pub fn walk(&self, list: &[Id]) -> Vec<Id> {
        let mut out = Vec::new();
        let mut stack: Vec<Id> = list.iter().rev().copied().collect();
        while let Some(id) = stack.pop() {
            out.push(id);
            stack.extend(self.nodes[id].children.iter().rev());
        }
        out
    }

    /// Where a node stands in the source the author wrote: its token, or,
    /// inside an expanded template body, the outermost call that expanded
    /// it — a body's offsets are offsets in the body, not in the source
    /// (D3 a of `INTAKE-DIAG-SPANS.md`).
    pub fn source_at(&self, id: Id) -> Option<(usize, usize)> {
        let mut at = self.nodes[id].tok.as_ref().map(|t| (t.s, t.e));
        let mut p = self.nodes[id].parent;
        while let Some(pid) = p {
            let up = &self.nodes[pid];
            if up.expanded == Some(true) {
                at = up.tok.as_ref().map(|t| (t.s, t.e));
            }
            p = up.parent;
        }
        at
    }

    /// Whether an expanded template call holds the node: its token's offsets
    /// may be offsets in the body.
    pub fn in_body(&self, id: Id) -> bool {
        let mut p = self.nodes[id].parent;
        while let Some(pid) = p {
            if self.nodes[pid].expanded == Some(true) {
                return true;
            }
            p = self.nodes[pid].parent;
        }
        false
    }

    /// Another tree's nodes moved into this arena: the roots of its segments,
    /// concatenated, as they now stand here.
    pub fn graft(&mut self, other: Tree<X>) -> Vec<Id> {
        let base = self.nodes.len();
        for mut nd in other.nodes {
            nd.children.iter_mut().for_each(|c| *c += base);
            nd.parent = nd.parent.map(|p| p + base);
            self.nodes.push(nd);
        }
        other
            .segments
            .iter()
            .flat_map(|s| s.children.iter().map(|c| c + base))
            .collect()
    }

    /// `copyNodes`: `list` and everything under it, copied for one call to a
    /// definition written in the source, so the call binds its holes into the
    /// copy and never into the definition. Every field is kept but `parent`,
    /// which `reparent` sets where the copy lands.
    pub fn copy_nodes(&mut self, list: &[Id]) -> Vec<Id> {
        let roots: Vec<Id> = list.iter().map(|&id| self.copy_one(id)).collect();
        let mut stack = roots.clone();
        while let Some(c) = stack.pop() {
            let kids: Vec<Id> = self.nodes[c]
                .children
                .clone()
                .into_iter()
                .map(|k| self.copy_one(k))
                .collect();
            self.nodes[c].children.clone_from(&kids);
            stack.extend(kids);
        }
        roots
    }
    fn copy_one(&mut self, id: Id) -> Id {
        let mut nd = self.nodes[id].clone();
        nd.parent = None;
        self.add(nd)
    }

    /// The nodes under `list` as a tree of their own, one segment holding the
    /// roots: a definition of this source handed to a body parsed in another
    /// arena, where the JS hands the body its registry, which holds it.
    pub fn extract(&self, list: &[Id]) -> Tree<X> {
        let ids = self.walk(list);
        let at: std::collections::HashMap<Id, Id> =
            ids.iter().enumerate().map(|(i, &id)| (id, i)).collect();
        let nodes = ids
            .iter()
            .map(|&id| {
                let mut nd = self.nodes[id].clone();
                nd.parent = None;
                nd.children = nd.children.iter().map(|k| at[k]).collect();
                nd
            })
            .collect();
        Tree {
            nodes,
            segments: vec![Segment {
                children: list.iter().map(|k| at[k]).collect(),
                ..Default::default()
            }],
        }
    }

    /// `valueChildren`: the children that count as a filled slot.
    pub fn value_children(&self, id: Id) -> Vec<Id> {
        self.nodes[id]
            .children
            .iter()
            .copied()
            .filter(|&c| {
                let n = &self.nodes[c];
                n.is_canonical()
                    || n.is_literal()
                    || n.logic.is_some()
                    || n.is_template()
                    || (n.text == Some(true) && Node::<X>::has(&n.v))
                    || Node::<X>::has(&n.mode)
            })
            .collect()
    }

    /// `reparent`: every node under `list`, at any depth, points to its container.
    pub fn reparent(&mut self, list: &[Id], parent: Id) {
        let mut stack: Vec<(Id, Id)> = list.iter().map(|c| (*c, parent)).collect();
        while let Some((id, p)) = stack.pop() {
            self.nodes[id].parent = Some(p);
            stack.extend(self.nodes[id].children.iter().map(|c| (*c, id)));
        }
    }
}

/// A diagnostic, in both languages: the parser keeps the pt-BR pair unless
/// the caller asks for English.
#[derive(Debug, Clone, PartialEq)]
pub struct Diag {
    pub sev: String,
    pub lab: String,
    pub msg: String,
    pub code: String,
    pub en_lab: Option<String>,
    pub en_msg: Option<String>,
    pub at: Option<(usize, usize)>,
    /// The JS object writes `code` before `msg`: a gap `logic.js` built,
    /// which the parser passes on as it is.
    pub code_first: bool,
}

impl Diag {
    pub fn new(sev: &str, lab: &str, msg: String, code: &str) -> Diag {
        Diag {
            sev: sev.into(),
            lab: lab.into(),
            msg,
            code: code.into(),
            en_lab: None,
            en_msg: None,
            at: None,
            code_first: false,
        }
    }
    pub fn en(mut self, lab: &str, msg: String) -> Diag {
        self.en_lab = Some(lab.into());
        self.en_msg = Some(msg);
        self
    }
    /// The source span the diagnostic points at, when it has none yet
    /// (EMS-004 ORD-0008 and ORD-0009: a span on every diagnostic).
    pub fn at(mut self, at: Option<(usize, usize)>) -> Diag {
        if self.at.is_none() {
            self.at = at;
        }
        self
    }
}

/// The codes of the groups T and N, which carry a span in the Rust and none
/// in the JS (EMS-004 ORD-0008, the Rust only by EX-1 b): the token loop's
/// and the passes over nodes'.
pub const SPANNED_T_N: &[&str] = &[
    "UnknownCommand",
    "EmptyCommandName",
    "FormerElementName",
    "UnclosedRaw",
    "UnclosedLogic",
    "UnmatchedCloseBracket",
    "UnmatchedCloseTag",
    "DanglingChain",
    "UnfilledSlot",
    "PlaceholderPending",
    "MissingStructName",
    "MissingOperand",
    "PartOutsideBlock",
    "PinWithoutForm",
    "PinMatchesNothing",
    "DeepInference",
    "SingletonList",
    "UnboundReference",
    "EmptyTemplateDefinition",
    "UndefinedTemplate",
    "UnclosedOffMode",
    "LooseKeyword",
    "LooseCommandWord",
    "LooseDots",
];

/// The codes of the groups R, P, L and D, which carry a span in the Rust and
/// none in the JS (EMS-004 ORD-0009, the Rust only by EX-1 b): the rules', the
/// templates', a logic block's and the document's. A code that ends in `:` is
/// a family, one member a rule of the store.
pub const SPANNED_R_P_L_D: &[&str] = &[
    "Rule:",
    "TemplateCycle",
    "TemplateParamNotLiteral",
    "TemplateUnknownParam",
    "TemplateDefinedTwice",
    "TemplateConstraint:",
    "UndefinedVariable",
    "MissingConsequent",
    "CapFloorNotice",
    "EmptyLogicLine",
    "DuplicateBinding",
    "TruncatedLiteral",
    "UnterminatedLiteral",
    "MassAutoClose",
    "DeepNesting",
];

/// Whether a diagnostic of this code carries a span the JS does not write.
pub fn spanned(code: &str) -> bool {
    SPANNED_T_N.contains(&code)
        || SPANNED_R_P_L_D
            .iter()
            .any(|c| *c == code || (c.ends_with(':') && code.starts_with(c)))
}

/// What opens the message of a diagnostic a template's body raised: it points
/// at the call (D3 a), whatever its code, and the JS gives it no span.
pub const IN_BODY: &str = "no corpo de ";

/// What the JS throws, by its message as V8 words it. Where a pass of the JS
/// stops on a TypeError, the port stops at the same point and carries the
/// message; what the pass raised before it stays raised.
#[derive(Debug, Clone, PartialEq)]
pub struct Thrown(pub String);

/// `stripTags`: the tags dropped, four entities read, whitespace collapsed.
pub fn strip_tags(s: &str) -> String {
    let c: Vec<char> = s.chars().collect();
    let mut out = String::new();
    let mut i = 0;
    while i < c.len() {
        if c[i] == '<'
            && let Some(close) = (i + 1..c.len()).find(|&k| c[k] == '>')
            && close > i + 1
        {
            i = close + 1;
            continue;
        }
        out.push(c[i]);
        i += 1;
    }
    let out = out
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&amp;", "&");
    let space = |c: char| {
        matches!(
            c,
            '\t' | '\n' | '\u{b}' | '\u{c}' | '\r' | ' ' | '\u{a0}' | '\u{1680}' | '\u{2000}'
                ..='\u{200a}'
                    | '\u{2028}'
                    | '\u{2029}'
                    | '\u{202f}'
                    | '\u{205f}'
                    | '\u{3000}'
                    | '\u{feff}'
        )
    };
    let mut collapsed = String::new();
    let mut run = false;
    for ch in out.chars() {
        if space(ch) {
            if !run {
                collapsed.push(' ');
            }
            run = true;
        } else {
            collapsed.push(ch);
            run = false;
        }
    }
    collapsed.trim_matches(space).to_string()
}
