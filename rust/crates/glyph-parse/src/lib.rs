//! glyph-parse — Port of `scripts/core/parser.js` — the oracle. The JS module's own summary:
//!
//!   tokens into the tree, and the tree into a fact.
//!
//! EMS-001 ORD-0007. `parse` takes the lexer's tokens, nests by `[` and `]`,
//! attaches operators (`origin`: nest, item, extend, root), expands templates
//! — handing itself to the expander, as the JS parser does — runs the rules
//! and the constraints, and collects the bindings. Every diagnostic carries
//! both languages until the end, where `lang` picks one; the rank and the
//! stripped text are the JS's.
//!
//! The JS reads its vocabulary tables as plain objects, and the port answers
//! as they do (EMS-001/RETURN.md, ORD-0007): `constructor` and `__proto__`,
//! the two session words `Object.prototype` gives the lexer, are editorial,
//! named structures and slotted commands here; `constructor` read as prose is
//! a command word; a binding named after a member of the prototype is bound
//! twice from the start; and `[/undefined]` closes an open template, whose
//! canonical `String()` reads as `undefined`.

pub mod pins;

use glyph_json::{Json, number};
use glyph_lex::{Token, classify, js_trim, suggest, tokenize};
use glyph_logic::{Logic, parse_logic};
use glyph_rules::check_rules;
use glyph_stores::{Context, Registered, entry_of, expansion_registry};
use glyph_templates::{
    Inherited, Parsed, SubParse, check_template_constraints, expand_invocations,
};
use glyph_util::tree::{
    Diag, Emotion, Gloss, Id, LIMITS, Node, Segment, Span, Suggestion, Thrown, Tree, strip_tags,
};
use glyph_util::{esc, inherited};
use glyph_vocab::{
    ALIAS, EDITORIAL_ONLY, EMO, FRAMES, INSTR, META, MODE, NAMED_STRUCT, PIN_FORMS, SESSION, SLOTS,
    STRUCT, derived, former_element, get,
};
use std::sync::Arc;

/// What the parser carries beyond the shared node: the Logic a `[logic]`
/// block read.
pub type Extra = Option<Logic>;

/// `opts`: the stores, and what the JS reads off the rest of the object.
pub struct Opts<'a> {
    pub ctx: &'a Context,
    /// `opts.session !== false`
    pub session: bool,
    /// `opts.valency !== false`
    pub valency: bool,
    /// `opts.lang === "en"`
    pub en: bool,
    /// `opts._expanding`: the templates being expanded around this parse.
    pub expanding: Vec<String>,
    /// What the caller registered, which a template's body is parsed with.
    pub registered: &'a Registered,
    /// The definitions the source that called this body wrote: what the JS
    /// hands a body in `templates`, over the store.
    pub inherited: &'a [Inherited<Extra>],
}

impl<'a> Opts<'a> {
    pub fn new(ctx: &'a Context) -> Opts<'a> {
        Opts {
            ctx,
            session: true,
            valency: true,
            en: false,
            expanding: Vec::new(),
            registered: Registered::none(),
            inherited: &[],
        }
    }
}

/// A diagnostic as `parse` returns it: in the language asked for, with the
/// span when a token caused it, and stripped of its markup.
#[derive(Debug, Clone, PartialEq)]
pub struct Gap {
    pub sev: String,
    pub lab: String,
    pub msg: String,
    pub code: String,
    pub at: Option<(usize, usize)>,
    pub plain: String,
    /// The key order of the JS object: `code` before `msg` for a gap of
    /// `logic.js`.
    pub code_first: bool,
}

pub struct Parse {
    pub tree: Tree<Extra>,
    pub gaps: Vec<Gap>,
    pub tokens: Vec<Token>,
}

/// A table the JS reads as `TABLE[key]`: a key of its own, or one
/// `Object.prototype` answers.
fn has_text(table: &[(&'static str, &'static str)], key: &str) -> bool {
    get(table, key).is_some_and(|g| !g.is_empty()) || inherited(key)
}
fn has_num(table: &[(&'static str, f64)], key: &str) -> bool {
    get(table, key).is_some_and(|n| n != 0.0 && !n.is_nan()) || inherited(key)
}

/// `SLOTS[canonical]`: the slots of its own; or, for a name the prototype
/// answers, a function or the prototype — `length` slots, none of them named.
enum Slots {
    Own(&'static [&'static str]),
    Unnamed(Option<usize>),
}
fn slots_of(canonical: &str) -> Option<Slots> {
    if let Some(s) = get(SLOTS, canonical) {
        return Some(Slots::Own(s));
    }
    let len = match canonical {
        "__proto__" => None,
        "toString" | "valueOf" | "toLocaleString" => Some(0),
        "__defineGetter__" | "__defineSetter__" => Some(2),
        k if inherited(k) => Some(1),
        _ => return None,
    };
    Some(Slots::Unnamed(len))
}

/// `String(v)` of a token's value; `undefined` when there is none.
fn js_str(v: &Option<String>) -> String {
    v.clone().unwrap_or_else(|| "undefined".into())
}

/// `/^[A-Za-z_][A-Za-z0-9_.-]*$/`: a binding is a name, not prose.
fn bind_name(v: &str) -> bool {
    let mut c = v.chars();
    c.next()
        .is_some_and(|f| f.is_ascii_alphabetic() || f == '_')
        && c.all(|x| x.is_ascii_alphanumeric() || matches!(x, '_' | '.' | '-'))
}

struct State<'t, 'o> {
    tokens: &'t [Token],
    o: &'o Opts<'o>,
    tree: Tree<Extra>,
    diags: Vec<Diag>,
    stack: Vec<Id>,
    uid: u64,
    seg: Segment,
    pending: Option<&'static str>,
}

impl State<'_, '_> {
    fn g(&mut self, d: Diag) {
        self.diags.push(d);
    }
    /// The span of the diagnostic just raised, when it has none: the token
    /// that raised it (EMS-004 ORD-0008, group T).
    fn mark(&mut self, tk: &Token) {
        if let Some(d) = self.diags.last_mut()
            && d.at.is_none()
        {
            d.at = Some((tk.s, tk.e));
        }
    }
    fn fix(&mut self, lab: &str, msg: String, code: &str, en_lab: &str, en: String) {
        self.g(Diag::new("fix", lab, msg, code).en(en_lab, en));
    }
    fn at(d: Diag, tk: &Token) -> Diag {
        Diag {
            at: Some((tk.s, tk.e)),
            ..d
        }
    }
    fn top(&self) -> Option<Id> {
        self.stack.last().copied()
    }
    fn add(&mut self, nd: Node<Extra>) -> Id {
        self.tree.add(nd)
    }
    /// `attach`: under the open command, with its parent; or at the segment's
    /// top, with none.
    fn attach(&mut self, id: Id) {
        match self.top() {
            Some(t) => {
                self.tree.nodes[t].children.push(id);
                self.tree.nodes[id].parent = Some(t);
            }
            None => self.seg.children.push(id),
        }
    }
    /// What a literal, a text or a mode joins: the open command's children,
    /// with no parent set — the JS pushes them without `attach`.
    fn push_loose(&mut self, id: Id) {
        match self.top() {
            Some(t) => self.tree.nodes[t].children.push(id),
            None => self.seg.children.push(id),
        }
    }
    fn span(tk: &Token) -> Option<Span> {
        Some(Span {
            k: tk.k.to_string(),
            s: tk.s,
            e: tk.e,
        })
    }

    fn close_seg(&mut self, cause: &str) {
        let mut names: Vec<String> = Vec::new();
        /* the outermost command left open: every other one fell inside it */
        let outermost = self.stack.first().and_then(|&id| self.tree.source_at(id));
        while let Some(closing) = self.stack.pop() {
            let nd = &mut self.tree.nodes[closing];
            nd.auto_closed = Some(true);
            self.seg.auto_closed += 1;
            if names.len() < 4 {
                let name = [&nd.canonical, &nd.template]
                    .into_iter()
                    .flatten()
                    .find(|s| !s.is_empty())
                    .map_or("?".to_string(), |s| s.clone());
                names.push(name.to_lowercase());
            }
        }
        if cause == "semi" && self.seg.auto_closed > LIMITS.auto_close {
            let n = self.seg.auto_closed;
            let list = names
                .iter()
                .map(|x| format!("<code>[{}</code>", esc(x)))
                .collect::<Vec<_>>()
                .join(", ");
            self.g(Diag::new("note", "fecha tudo",
                format!("<code>;</code> fechou {n} comandos de uma vez ({list}…). Em bloco longo isso costuma fechar mais do \
                         que se pretendia — feche com <code>]</code> o que for parcial."), "MassAutoClose")
                .en("closed everything", format!("<code>;</code> closed {n} commands at once ({list}…). In a long block that \
                                                  usually closes more than intended — close what is partial with <code>]</code>."))
                .at(outermost));
        }
        self.seg.cause = Some(cause.to_string());
        let seg = std::mem::take(&mut self.seg);
        if !seg.children.is_empty() || !seg.mood.is_empty() || seg.breaks > 0 {
            self.tree.segments.push(seg);
        }
        self.pending = None;
    }

    /// `named`: the command's name when the token is not one — a stray `[on]`
    /// is the command ON written closed.
    fn command(&mut self, i: usize, named: Option<&str>) {
        let tokens = self.tokens;
        let tk = &tokens[i];
        let v = named.or(tk.v.as_deref()).unwrap_or("");
        let cl = classify(v, self.o.ctx, self.o.session);
        let parent = self.top();
        let in_ph = parent.is_some_and(|p| self.tree.nodes[p].canonical.as_deref() == Some("PH"));
        /* a PIN takes its form the same way, `if`, `else` or `case` straight
        after `[pin-`, and nowhere else are they its words (EMS-002 ORD-0044) */
        let in_pin = parent.is_some_and(|p| self.tree.nodes[p].canonical.as_deref() == Some("PIN"))
            && get(PIN_FORMS, &tk.v.as_deref().unwrap_or("").to_lowercase()).is_some();
        let bare = tk.k == "bareTag";
        if tk.k == "open" && v.is_empty() {
            self.fix(
                "sem nome",
                "<code>[</code> sem nome. Um <code>[</code> = um comando.".into(),
                "EmptyCommandName",
                "no name",
                "<code>[</code> with no name. One <code>[</code> is one command.".into(),
            );
            self.mark(tk);
        }
        /* `[ph-alvo`: the `-` straight after `[ph` binds the hole's one name;
        any other bare tag in the hole is a chain link (ORD-0026, ORD-0025) */
        let slot_name = (in_ph || in_pin)
            && bare
            && parent.is_some_and(|p| {
                let ph = &self.tree.nodes[p];
                let (Some(t), Some(b), Some(o)) = (
                    ph.tok.as_ref(),
                    i.checked_sub(1).map(|j| &tokens[j]),
                    i.checked_sub(2).map(|j| &tokens[j]),
                ) else {
                    return false;
                };
                ph.children.is_empty()
                    && b.k == "extend"
                    && b.s == t.e
                    && o.k == t.k
                    && o.s == t.s
                    && o.e == t.e
            });
        let gloss = match cl.gloss {
            glyph_lex::Gloss::Text(t) => Some(Gloss::Text(t)),
            glyph_lex::Gloss::Prototype => Some(Gloss::Prototype),
            glyph_lex::Gloss::Absent if cl.tier == "session" && cl.canonical == "constructor" => {
                Some(Gloss::Object)
            }
            glyph_lex::Gloss::Absent => None,
        };
        self.uid += 1;
        let origin = if slot_name {
            None
        } else {
            Some(
                self.pending
                    .unwrap_or(if bare {
                        "extend"
                    } else if parent.is_some() {
                        "nest"
                    } else {
                        "root"
                    })
                    .to_string(),
            )
        };
        let mut nd = Node {
            id: Some(self.uid),
            raw: named.map(str::to_string).or_else(|| tk.v.clone()),
            mark: tk.mark.clone(),
            tier: Some(cl.tier.into()),
            canonical: Some(cl.canonical.clone()),
            gloss,
            alias: Some(cl.alias == Some(true)),
            auto_closed: Some(false),
            tok: Self::span(tk),
            editorial: Some(has_num(EDITORIAL_ONLY, &cl.canonical)),
            origin: Some(origin),
            chain_element: Some(bare),
            slot_name: Some(slot_name),
            depth: Some(self.stack.len()),
            ..Default::default()
        };
        if cl.tier == "unknown" && !slot_name {
            let sg = suggest(v);
            let ptbr = &derived().ptbr;
            let (pt, en) = match &sg {
                Some(s) => {
                    let lower = s.name.to_lowercase();
                    (
                        format!(
                            " → <code>[{lower}</code>{}?",
                            get(ptbr, s.name)
                                .filter(|p| !p.is_empty())
                                .map_or(String::new(), |p| format!(" ({p})"))
                        ),
                        format!(
                            " → <code>[{lower}</code>{}?",
                            get(INSTR, s.name)
                                .filter(|g| !g.is_empty())
                                .map_or(String::new(), |p| format!(" ({p})"))
                        ),
                    )
                }
                None => (" Veja a tabela.".into(), " See the table.".into()),
            };
            nd.suggestion = Some(sg.map(|s| Suggestion {
                name: s.name.into(),
                how: s.how.into(),
            }));
            self.fix(
                "não existe",
                format!("<code>[{}</code> fora do vocabulário.{pt}", esc(v)),
                "UnknownCommand",
                "does not exist",
                format!("<code>[{}</code> is outside the vocabulary.{en}", esc(v)),
            );
            self.mark(tk);
        }
        /* a retired element name is read, and named */
        if let Some(was) = former_element(v)
            && derived()
                .gloss_reverse
                .iter()
                .any(|(k, hit)| k == was && hit.canonical == cl.canonical)
        {
            let now = cl.canonical.to_lowercase();
            self.g(Diag::new("note", "grafia antiga",
                             format!("<code>[{}</code> é a grafia antiga de <code>[{was}</code>, e é lido como <code>[{now}</code>.", esc(v)),
                             "FormerElementName")
                .en("former spelling", format!("<code>[{}</code> is the former spelling of <code>[{was}</code>, and reads as <code>[{now}</code>.", esc(v))));
            self.mark(tk);
        }
        let id = self.add(nd);
        self.attach(id);
        if tk.k == "open" {
            self.stack.push(id);
        }
        self.pending = None;
    }

    /// `colonHead`: what was written between `[` and the colon — the
    /// command's name, and the chain written straight after it (`[rw-cr:`,
    /// `[ph-a:`). Anything else in between stands as `…`, so the message never
    /// shows a head that was not written.
    fn colon_head(&self, id: Id, at: usize) -> String {
        let nd = &self.tree.nodes[id];
        let mut h = match nd.template.as_deref() {
            Some(t) if !t.is_empty() => format!("--{t}"),
            _ => js_str(&nd.raw),
        };
        let Some(k) = nd.tok.as_ref().and_then(|t| {
            self.tokens
                .iter()
                .position(|x| x.k == t.k && x.s == t.s && x.e == t.e)
        }) else {
            return h;
        };
        for tm in &self.tokens[k + 1..at.max(k + 1)] {
            match tm.k {
                "extend" => h.push('-'),
                "comma" => h.push(','),
                "bareTag" => h.push_str(&js_str(&tm.v)),
                _ => {
                    h.push('…');
                    return h;
                }
            }
        }
        h
    }

    /// `retiredColon`: the retired colon, named once per colon with the form
    /// that replaces it — the command as written, and each item as a literal.
    fn retired_colon(&mut self, head: &str, items: &[(String, &str, bool)], at: (usize, usize)) {
        let now: String = items
            .iter()
            .enumerate()
            .map(|(k, (v, form, comma))| {
                let q = if *form == "tick" {
                    format!("`{v}`")
                } else {
                    format!("'{v}'")
                };
                format!("{}{q}", if k > 0 && *comma { "," } else { "" })
            })
            .collect();
        let (h, now) = (esc(head), esc(&format!("[{head}{now}")));
        let d = Diag::new("ask", "dois-pontos",
            format!("<code>[{h}:</code> é a forma aposentada do dois-pontos, e o texto fica no documento. Escreva <code>{now}</code>."),
            "RetiredColon")
            .en("colon", format!("<code>[{h}:</code> is the retired colon form, and the text stays in the document. Write <code>{now}</code>."));
        self.g(Diag { at: Some(at), ..d });
    }

    /// The colon form retired (decided 2026-10-25 and 2026-10-26): a
    /// recogniser at `ask`, once per colon, and what it held stays in the
    /// document as the command's operand — each item between commas a literal,
    /// in the order written, and a literal written in it that literal. `=` and
    /// a `-` inside an item are its text. The run ends where the colon's always
    /// did, and at a `-` that is a chain link (EMS-002 ORD-0025), which goes on
    /// as the link it is. With no command open the colon is prose punctuation.
    fn colon(&mut self, i: usize) -> usize {
        struct Cur {
            v: String,
            s: usize,
            e: usize,
            comma: bool,
        }
        /* a quote ends at a line break, so an item that holds one is a tick */
        fn flush(cur: &mut Option<Cur>, items: &mut Vec<(Token, bool)>) {
            if let Some(c) = cur.take() {
                let iv = js_trim(&c.v);
                if !iv.is_empty() {
                    let form = if iv.contains('\n') { "tick" } else { "quote" };
                    items.push((
                        Token {
                            k: "literal",
                            v: Some(iv),
                            s: c.s,
                            e: c.e,
                            form: Some(form),
                            closed_by: Some(form),
                            ..Token::default()
                        },
                        c.comma,
                    ));
                }
            }
        }
        let Some(t2) = self.top() else { return i };
        let tokens = self.tokens;
        let (mut items, mut cur, mut j, mut comma): (Vec<(Token, bool)>, Option<Cur>, usize, bool) =
            (Vec::new(), None, i + 1, false);
        while j < tokens.len() {
            let nx = &tokens[j];
            match nx.k {
                "text" | "equals" => {
                    let c = cur.get_or_insert_with(|| Cur {
                        v: String::new(),
                        s: nx.s,
                        e: nx.e,
                        comma: std::mem::take(&mut comma),
                    });
                    /* whitespace between two tokens is a gap the lexer left out */
                    if nx.s > c.e {
                        c.v.push_str(&" ".repeat(nx.s - c.e));
                    }
                    c.v.push_str(&if nx.k == "equals" {
                        "=".to_string()
                    } else {
                        js_str(&nx.v)
                    });
                    c.e = nx.e;
                }
                "comma" => {
                    flush(&mut cur, &mut items);
                    comma = true;
                }
                "literal" => {
                    flush(&mut cur, &mut items);
                    items.push((nx.clone(), std::mem::take(&mut comma)));
                }
                _ => break,
            }
            j += 1;
        }
        flush(&mut cur, &mut items);
        let head = self.colon_head(t2, i);
        let named: Vec<(String, &str, bool)> = items
            .iter()
            .map(|(t, c)| (js_str(&t.v), t.form.unwrap_or("quote"), *c))
            .collect();
        self.retired_colon(&head, &named, (tokens[i].s, tokens[i].e));
        for (t, _) in &items {
            self.literal(t);
        }
        j - 1
    }

    fn literal(&mut self, tk: &Token) {
        let t3 = self.top();
        let mut lit = Node {
            literal: Some(true),
            v: tk.v.clone(),
            form: tk.form.map(str::to_string),
            tok: Self::span(tk),
            ..Default::default()
        };
        /* a literal written after a bracketed nest names what came back */
        if let Some(t) = t3 {
            let after_nest = self.tree.nodes[t].children.iter().any(|&c| {
                self.tree.nodes[c].is_canonical() && self.tree.nodes[c].chain_element != Some(true)
            });
            lit.role = Some(if after_nest { "result" } else { "operand" }.into());
        }
        let id = self.add(lit);
        self.push_loose(id);
        let raised = self.diags.len();
        match tk.closed_by {
            Some(by @ ("bracket" | "semi")) => {
                let ch = if by == "bracket" { "]" } else { ";" };
                self.fix(
                    "texto cortado",
                    format!(
                        "<code>{ch}</code> encerra o literal aqui, e não há escape para ele. \
                                                   Reescreva o texto sem esse caractere."
                    ),
                    "TruncatedLiteral",
                    "text cut",
                    format!(
                        "<code>{ch}</code> ends the literal here, and there is no escape for it. \
                                              Rewrite the text without that character."
                    ),
                );
            }
            Some("eof") => self.fix(
                "texto aberto",
                "<code>`</code> sem fechar.".into(),
                "UnterminatedLiteral",
                "text left open",
                "<code>`</code> never closed.".into(),
            ),
            Some("unterminated") if tk.form == Some("quote") => self.fix(
                "texto aberto",
                "<code>'</code> sem fechar.".into(),
                "UnterminatedLiteral",
                "text left open",
                "<code>'</code> never closed.".into(),
            ),
            _ => {}
        }
        /* from its quote to where it ends (D4 a) */
        if self.diags.len() > raised {
            self.mark(tk);
        }
        self.pending = None;
    }

    fn emotion(&mut self, tk: &Token) {
        let raw = tk.v.as_deref().unwrap_or("");
        let key = raw.to_lowercase();
        let gloss = match get(EMO, &key) {
            Some(g) if !g.is_empty() => Gloss::Text(g.into()),
            _ if key == "__proto__" => Gloss::Prototype,
            _ if inherited(&key) => Gloss::Object,
            _ => {
                let d = Diag::new(
                    "fix",
                    "humor fora da tabela",
                    format!(
                        "<code>/{}/</code> não está na tabela de emoções. Descartado.",
                        esc(raw)
                    ),
                    "UnknownEmotion",
                )
                .en(
                    "mood off-table",
                    format!(
                        "<code>/{}/</code> is not in the emotion table. Discarded.",
                        esc(raw)
                    ),
                );
                self.g(Self::at(d, tk));
                return;
            }
        };
        let rec = Emotion {
            name: key,
            gloss,
            order: tk.order,
        };
        if let Some(t) = self.top() {
            self.tree.nodes[t].emotions.push(rec.clone());
        }
        self.seg.mood.push(rec);
    }

    fn text(&mut self, tk: &Token) {
        let v = js_trim(&js_str(&tk.v));
        if v.is_empty() {
            return;
        }
        let txt = Node {
            text: Some(true),
            v: Some(v.clone()),
            tok: Self::span(tk),
            ..Default::default()
        };
        let id = self.add(txt);
        self.push_loose(id);
        const KEYWORDS: [&str; 10] = [
            "if", "or", "else", "and", "then", "unless", "se", "ou", "senao", "entao",
        ];
        let word = |c: char| c.is_ascii_alphanumeric() || c == '_' || c == '.';
        if KEYWORDS.iter().any(|k| k.eq_ignore_ascii_case(&v)) {
            self.g(Diag::new("note", "palavra solta",
                             format!("<code>{}</code> solto. Lógica: <code>[if</code> <code>[unls</code> <code>[logic]</code>.", esc(&v)), "LooseKeyword")
                .en("loose word", format!("<code>{}</code> on its own. Logic: <code>[if</code> <code>[unls</code> <code>[logic]</code>.", esc(&v))));
            self.mark(tk);
        } else if v.chars().next().is_some_and(|c| c.is_ascii_alphabetic()) && v.chars().all(word) {
            let (uw, lw) = (v.to_uppercase(), v.to_lowercase());
            let known = has_text(INSTR, &uw)
                || has_text(ALIAS, &uw)
                || has_text(STRUCT, &uw)
                || has_text(META, &uw)
                || has_text(MODE, &uw)
                || (self.o.session && has_text(SESSION, &lw));
            if known {
                self.g(Diag::new("ask", "comando solto",
                    format!("<code>{}</code> está no vocabulário mas foi escrito sem <code>[</code> — virou prosa \
                             (<code>&lt;off&gt;</code>), não comando. Queria <code>[{}</code>?", esc(&v), esc(&lw)), "LooseCommandWord")
                    .en("loose command", format!("<code>{}</code> is in the vocabulary but was written without <code>[</code> — \
                                                  it became prose (<code>&lt;off&gt;</code>), not a command. Did you mean <code>[{}</code>?",
                                                 esc(&v), esc(&lw))));
                self.mark(tk);
            }
        }
        if v.chars().all(|c| c == '.') {
            self.g(Diag::new("note", "ponto solto",
                             "<code>.</code> sem função. Separadores: <code>,</code> <code>;</code> <code>;;</code>.".into(), "LooseDots")
                .en("loose dot", "<code>.</code> has no function here. Separators: <code>,</code> <code>;</code> <code>;;</code>.".into()));
            self.mark(tk);
        }
    }

    fn token(&mut self, i: usize) -> usize {
        let tk = &self.tokens[i];
        match tk.k {
            "open" | "bareTag" => self.command(i, None),
            "rawfence" => {
                let origin = self.pending.unwrap_or("nest").to_string();
                let id = self.add(Node {
                    raw_fence: Some(true),
                    v: tk.body.clone(),
                    tok: Self::span(tk),
                    origin: Some(Some(origin)),
                    ..Default::default()
                });
                self.attach(id);
                if tk.closed != Some(true) {
                    self.fix(
                        "não fechou",
                        "<code>[raw]</code> sem <code>[/raw]</code>.".into(),
                        "UnclosedRaw",
                        "not closed",
                        "<code>[raw]</code> without <code>[/raw]</code>.".into(),
                    );
                    self.mark(tk);
                }
                self.pending = None;
            }
            "logic" => {
                let lg = parse_logic(
                    tk.v.as_deref().unwrap_or(""),
                    tk.body.as_deref().unwrap_or(""),
                );
                let origin = self.pending.unwrap_or("nest").to_string();
                let gaps: Vec<Diag> = lg
                    .gaps
                    .iter()
                    .map(|g| Diag {
                        code_first: true,
                        at: tk.body_at.map(|b| (b + g.at.0, b + g.at.1)),
                        ..Diag::new(g.sev, g.lab, g.msg.clone(), g.code)
                    })
                    .collect();
                let id = self.add(Node {
                    logic: Some(lg.name.clone()),
                    tok: Self::span(tk),
                    origin: Some(Some(origin)),
                    extra: Some(lg),
                    ..Default::default()
                });
                self.attach(id);
                /* `[logic:calc]` opens the fence it names, and asks for `[logic'calc']` */
                if let Some(c) = tk.colon {
                    let name = js_str(&tk.v);
                    let form = if name.contains('\'') { "tick" } else { "quote" };
                    let items = if name.is_empty() {
                        Vec::new()
                    } else {
                        vec![(name, form, false)]
                    };
                    self.retired_colon("logic", &items, (c, c + 1));
                }
                self.diags.extend(gaps);
                if tk.closed != Some(true) {
                    self.fix(
                        "não fechou",
                        "<code>[logic]</code> sem <code>[/logic]</code>.".into(),
                        "UnclosedLogic",
                        "not closed",
                        "<code>[logic]</code> without <code>[/logic]</code>.".into(),
                    );
                    self.mark(tk);
                }
                self.pending = None;
            }
            "tpl" => {
                let origin = self
                    .pending
                    .unwrap_or(if self.top().is_some() { "nest" } else { "root" })
                    .to_string();
                let id = self.add(Node {
                    template: tk.v.clone(),
                    is_def: Some(tk.def == Some(true)),
                    tok: Self::span(tk),
                    origin: Some(Some(origin)),
                    ..Default::default()
                });
                self.attach(id);
                self.stack.push(id);
                self.pending = None;
            }
            "chain" => self.seg.continues = true,
            "close" => {
                if self.stack.pop().is_none() {
                    self.fix(
                        "sobrando",
                        "<code>]</code> sem comando aberto.".into(),
                        "UnmatchedCloseBracket",
                        "spare",
                        "<code>]</code> with no command open.".into(),
                    );
                    self.mark(tk);
                }
                self.pending = None;
            }
            "closeTag" => {
                let want = js_str(&tk.v).to_uppercase();
                let found = self
                    .stack
                    .iter()
                    .rposition(|&s| js_str(&self.tree.nodes[s].canonical).to_uppercase() == want);
                match found {
                    Some(f) => self.stack.truncate(f),
                    None => {
                        let v = esc(tk.v.as_deref().unwrap_or(""));
                        self.fix(
                            "sobrando",
                            format!("<code>[/{v}]</code> fecha comando não aberto."),
                            "UnmatchedCloseTag",
                            "spare",
                            format!("<code>[/{v}]</code> closes a command that never opened."),
                        );
                        self.mark(tk);
                    }
                }
            }
            "colon" => return self.colon(i),
            "literal" => self.literal(tk),
            "emotion" => self.emotion(tk),
            "extend" => {
                self.pending = Some("extend");
                let next = self.tokens.get(i + 1).map(|t| t.k);
                let stray_on = self
                    .tokens
                    .get(i + 1)
                    .is_some_and(|t| t.k == "mode" && t.stray == Some(true));
                if !matches!(next, Some("open" | "bareTag" | "literal" | "text")) && !stray_on {
                    self.fix(
                        "pendurado",
                        "<code>-</code> sem cadeia. Ex.: <code>[rw-cr</code>.".into(),
                        "DanglingChain",
                        "dangling",
                        "<code>-</code> with no chain. E.g. <code>[rw-cr</code>.".into(),
                    );
                    self.mark(tk);
                }
            }
            "badslash" => {
                let d = Diag::new("fix", "barra na cadeia",
                    "<code>/</code> dentro de uma cadeia. O divisor foi removido em v1.7 (C-01) e <code>/</code> agora delimita \
                     apenas emoção. Feche a cadeia antes: <code>[in-rwk]/eth/</code>.".into(), "SlashInChain")
                    .en("slash in chain", "<code>/</code> inside a chain. The divider was removed in v1.7 (C-01) and <code>/</code> \
                                           now delimits emotion only. Close the chain first: <code>[in-rwk]/eth/</code>.".into());
                self.g(Self::at(d, tk));
            }
            /* the JS writes `\emo\` in a string literal, where `\e` and `\<`
            are escapes of nothing: the message shows `emo` */
            "badmood" => {
                let d = Diag::new("fix", "grafia abandonada",
                    "<code>emo</code> foi substituída por <code>/emo/</code> em v1.7 (I-19). Escreva <code>/eth/</code>.".into(), "BackslashMood")
                    .en("abandoned spelling", "<code>emo</code> was replaced by <code>/emo/</code> in v1.7 (I-19). Write <code>/eth/</code>.".into());
                self.g(Self::at(d, tk));
            }
            "comma" => self.pending = Some("item"),
            "equals" => {
                if let Some(t) = self.top() {
                    self.tree.nodes[t].is_definition = Some(true);
                }
            }
            "semi" => self.close_seg("semi"),
            "linebreak" => {
                self.seg.breaks += 1;
                self.close_seg("linebreak");
            }
            "mode" => {
                if tk.v.as_deref() == Some("OFF") {
                    let id = self.add(Node {
                        mode: Some("off".into()),
                        tok: Self::span(tk),
                        ..Default::default()
                    });
                    self.push_loose(id);
                    self.seg.pending_mode = Some(Some(id));
                } else if tk.stray == Some(true) {
                    /* `[on]` with no `[off]` open is the command ON written
                    closed; the note names that nothing was off */
                    self.command(i, Some("on"));
                    self.seg.pending_mode = Some(None);
                    let d = Diag::new("note", "modo texto",
                        "<code>[on]</code> sem <code>[off]</code> aberto antes: nada estava desligado. \
                         Fica como o comando <code>&lt;mode-on/&gt;</code>.".into(), "UnmatchedOnMode")
                        .en("text mode", "<code>[on]</code> with no <code>[off]</code> open before it: nothing was off. \
                                          It stays as the command <code>&lt;mode-on/&gt;</code>.".into());
                    self.g(Self::at(d, tk));
                } else {
                    self.seg.pending_mode = Some(None);
                }
            }
            "modeUnclosed" => {
                self.g(Diag::new(
                    "note",
                    "modo texto",
                    "<code>[off]</code> sem <code>[on]</code>. Resto lido como prosa.".into(),
                    "UnclosedOffMode",
                )
                .en(
                    "text mode",
                    "<code>[off]</code> without <code>[on]</code>. The rest is read as prose."
                        .into(),
                ));
                /* the lexer writes the token at the end, empty: the span runs
                from the `[off]` left open to the end of the source */
                let from = self.tokens[..i]
                    .iter()
                    .rev()
                    .find(|t| t.k == "mode" && t.v.as_deref() == Some("OFF"))
                    .map_or(tk.s, |t| t.s);
                if let Some(d) = self.diags.last_mut() {
                    d.at = Some((from, tk.e));
                }
            }
            "raw" => {
                let id = self.add(Node {
                    literal: Some(true),
                    v: tk.v.clone(),
                    form: Some("raw".into()),
                    tok: Self::span(tk),
                    ..Default::default()
                });
                match self.seg.pending_mode {
                    Some(Some(m)) => self.tree.nodes[m].children.push(id),
                    _ => self.seg.children.push(id),
                }
            }
            "return" => self.seg.is_return = true,
            "text" => self.text(tk),
            _ => {}
        }
        i
    }
}

/// `bindingOf`: the name a command's operand literal gives its result, when
/// the command has both that literal and a bracketed nest. The literal is
/// marked as the binder.
pub fn binding_of<X: Clone>(tree: &mut Tree<X>, id: Id) -> Option<String> {
    let nd = &tree.nodes[id];
    if !nd.is_canonical() || nd.slot_name == Some(true) {
        return None;
    }
    let (mut lit, mut nest) = (None, false);
    for &c in &nd.children {
        let k = &tree.nodes[c];
        if k.is_literal()
            && k.form.as_deref() != Some("raw")
            && lit.is_none()
            && k.role.as_deref() != Some("result")
        {
            lit = Some(c);
        } else if k.is_canonical() && k.chain_element != Some(true) {
            nest = true;
        }
    }
    let lit = lit?;
    let v = js_trim(tree.nodes[lit].v.as_deref().unwrap_or(""));
    if !nest || v.is_empty() || !bind_name(&v) {
        return None;
    }
    tree.nodes[lit].is_binder = Some(true);
    Some(v)
}

/// `DEEP_INFERENCE`: the depth from which a composite with no operand asks.
pub const DEEP_INFERENCE: f64 = 5.0;

/// `deepInference(nd, opts)`: the deep-inference alarm (decided 2026-09-27).
/// A composite whose formula runs `DEEP_INFERENCE` levels or more, holding no
/// operand, where no frame and no ordered slot asks for one, answers its
/// depth: the alarm asks for the subject, GLOSSARY §0.3's word for the operand
/// of a formula. A chain link holds no operand of its own and is not asked.
pub fn deep_inference<X: Clone>(tree: &Tree<X>, id: Id, ctx: &Context) -> Option<f64> {
    let nd = &tree.nodes[id];
    let canonical = nd.canonical.as_deref().filter(|c| !c.is_empty())?;
    if nd.chain_element == Some(true) || nd.slot_name == Some(true) {
        return None;
    }
    /* SLOTS and FRAMES are plain objects: a name the prototype holds is in both */
    if get(SLOTS, canonical).is_some() || get(FRAMES, canonical).is_some() || inherited(canonical) {
        return None;
    }
    let e = entry_of(canonical, ctx)?;
    let depth = e.get("depth").and_then(Json::num)?;
    if e.get("species").and_then(Json::str) != Some("composite") || depth < DEEP_INFERENCE {
        return None;
    }
    if !tree.value_children(id).is_empty() {
        return None;
    }
    Some(depth)
}

/// `partOutsideBlock`: a part slices a block as a block slices a section
/// (decided 2026-11-11). One that no `[block` holds emits as written and asks
/// which block it slices. The body of a template definition is read where a
/// call expands it, and a chain link holds no operand of its own.
pub fn part_outside_block<X: Clone>(tree: &Tree<X>, id: Id) -> bool {
    let nd = &tree.nodes[id];
    if nd.canonical.as_deref() != Some("PT")
        || nd.chain_element == Some(true)
        || nd.slot_name == Some(true)
    {
        return false;
    }
    let mut p = nd.parent;
    while let Some(pid) = p {
        let up = &tree.nodes[pid];
        if up.canonical.as_deref() == Some("BLOCK") && up.chain_element != Some(true) {
            return false;
        }
        if up.is_template() && up.is_def == Some(true) {
            return false;
        }
        p = up.parent;
    }
    true
}

/// `unboundRefs`: the names a REF's literals write and nothing binds — a
/// reference is written `[ref'nome']`, and prose under REF is not a name
/// (decided 2026-09-27).
pub fn unbound_refs<X: Clone>(tree: &Tree<X>, id: Id, binds: &[String]) -> Vec<String> {
    let nd = &tree.nodes[id];
    if nd.canonical.as_deref() != Some("REF") {
        return Vec::new();
    }
    nd.children
        .iter()
        .map(|&c| &tree.nodes[c])
        .filter(|c| c.is_literal() && c.form.as_deref() != Some("raw") && c.is_binder != Some(true))
        .map(|c| js_trim(c.v.as_deref().unwrap_or("")))
        /* `binds` is a plain object: a member of the prototype is bound */
        .filter(|v| bind_name(v) && !binds.contains(v) && !inherited(v))
        .collect()
}

/// `checkReferences`: an unbound name asks, as `UndefinedVariable` does
/// inside the `[logic]` fence.
pub fn check_references<X: Clone>(tree: &Tree<X>, binds: &[String], g: &mut dyn FnMut(Diag)) {
    for id in tree
        .segments
        .iter()
        .flat_map(|sg| tree.walk(&sg.children))
        .collect::<Vec<_>>()
    {
        for v in unbound_refs(tree, id, binds) {
            g(Diag::new("ask", "referência solta",
                        format!("<code>{}</code> é referenciado e nunca ligado. Entrada externa, ou falta a ligação?", esc(&v)),
                        "UnboundReference")
                .en("unbound reference", format!("<code>{}</code> is referenced and never bound. External input, or a missing binding?", esc(&v)))
                .at(literal_at(tree, id, &v)));
        }
    }
}

/// The literal that writes `name` under a command, in the source; inside an
/// expanded body, the call.
fn literal_at<X: Clone>(tree: &Tree<X>, id: Id, name: &str) -> Option<(usize, usize)> {
    let at = tree.source_at(id);
    if tree.in_body(id) {
        return at;
    }
    tree.nodes[id]
        .children
        .iter()
        .map(|&c| &tree.nodes[c])
        .find(|c| c.is_literal() && js_trim(c.v.as_deref().unwrap_or("")) == name)
        .and_then(|c| c.tok.as_ref().map(|t| (t.s, t.e)))
        .or(at)
}

/// `insideDefinitions`: what a definition `[--name=…]` holds. The body
/// occurs where a call expands it, and that is where its result is named.
pub fn inside_definitions<X: Clone>(tree: &Tree<X>) -> Vec<bool> {
    let mut inside = vec![false; tree.nodes.len()];
    for id in tree.segments.iter().flat_map(|sg| tree.walk(&sg.children)) {
        let nd = &tree.nodes[id];
        if nd.is_template() && nd.is_def == Some(true) {
            for k in tree.walk(&nd.children) {
                inside[k] = true;
            }
        }
    }
    inside
}

/// `DuplicateBinding`: the second naming, where the name is written twice.
fn twice(name: &str) -> Diag {
    let name = esc(name);
    Diag::new(
        "fix",
        "nome repetido",
        format!(
            "<code>{name}</code> nomeia mais de um resultado — uma referência não pode dizer qual."
        ),
        "DuplicateBinding",
    )
    .en(
        "name bound twice",
        format!("<code>{name}</code> names more than one result — a reference cannot say which."),
    )
}

/// `collectBindings`: one name, one result, over the whole package. Read
/// inside a definition too, one call would name every result twice.
pub fn collect_bindings<X: Clone>(tree: &mut Tree<X>, g: &mut dyn FnMut(Diag)) -> Vec<String> {
    let mut order: Vec<String> = Vec::new();
    let mut marks: Vec<String> = Vec::new();
    let declared = inside_definitions(tree);
    let ids: Vec<Id> = tree
        .segments
        .iter()
        .flat_map(|sg| tree.walk(&sg.children))
        .collect();
    for id in ids {
        if declared[id] {
            continue;
        }
        let bound = binding_of(tree, id);
        /* an id names its element as a binding names its result, so the two
        share the names a PIN may write (EMS-004 ORD-0007, PY-1 a); one
        element may carry the same word as both */
        if let Some(mark) = tree.nodes[id].mark.clone() {
            if marks.contains(&mark) || order.contains(&mark) {
                g(twice(&mark).at(tree.source_at(id)));
            } else {
                marks.push(mark);
            }
        }
        let Some(name) = bound else {
            continue;
        };
        /* `binds` is a plain object: a member of the prototype is there already */
        let mine = tree.nodes[id].mark.as_deref() == Some(name.as_str());
        if order.contains(&name) || inherited(&name) || (marks.contains(&name) && !mine) {
            g(twice(&name)
                /* the second naming, where the conflict is written (D2 a) */
                .at(literal_at(tree, id, &name)));
        } else {
            order.push(name);
        }
    }
    order
}

/// `parse(input, opts)`.
pub fn parse(src: &str, o: &Opts) -> Result<Parse, Thrown> {
    let tokens = tokenize(src);
    let mut st = State {
        tokens: &tokens,
        o,
        tree: Tree {
            nodes: Vec::new(),
            segments: Vec::new(),
        },
        diags: Vec::new(),
        stack: Vec::new(),
        uid: 0,
        seg: Segment::default(),
        pending: None,
    };
    let mut i = 0;
    while i < tokens.len() {
        i = st.token(i) + 1;
    }
    st.close_seg("eof");
    let State {
        mut tree,
        mut diags,
        ..
    } = st;
    let ctx = o.ctx;
    let mut g = |d: Diag| diags.push(d);

    /* expansion first: every later pass must see the body, not the bare call */
    expand_invocations(
        &mut tree,
        ctx,
        o.session,
        &o.expanding,
        o.inherited,
        &mut g,
        &mut |body, sub: SubParse<Extra>| {
            /* the JS hands parse the registry alone, and the rules and the
            composition table fall to what the caller registered: the same
            stores, shared */
            let reg = o.registered;
            let sub_ctx = Context::shared(
                Some(Arc::clone(sub.templates)),
                reg.rules.clone(),
                reg.expansions.clone(),
            );
            let r = parse(
                body,
                &Opts {
                    ctx: &sub_ctx,
                    session: sub.session,
                    valency: sub.valency,
                    en: false,
                    expanding: sub.expanding,
                    registered: reg,
                    inherited: &sub.inherited,
                },
            )?;
            Ok(Parsed {
                tree: r.tree,
                gaps: r
                    .gaps
                    .into_iter()
                    .map(|p| Diag {
                        at: p.at,
                        code_first: p.code_first,
                        ..Diag::new(&p.sev, &p.lab, p.msg, &p.code)
                    })
                    .collect(),
            })
        },
    )?;

    let n = |t: &Tree<Extra>, id: Id| t.nodes[id].clone();
    let lower = |s: &Option<String>| js_str(s).to_lowercase();

    /* an empty template slot */
    for id in tree
        .segments
        .iter()
        .flat_map(|sg| tree.walk(&sg.children))
        .collect::<Vec<_>>()
    {
        if tree.nodes[id].canonical.as_deref() != Some("PH") {
            continue;
        }
        let kids = &tree.nodes[id].children;
        let name = kids
            .iter()
            .find(|&&c| tree.nodes[c].slot_name == Some(true))
            .map(|&c| {
                format!(
                    "<code>{}</code> ",
                    esc(&tree.nodes[c].raw.as_deref().unwrap_or("").to_lowercase())
                )
            });
        let q_id = kids.iter().copied().find(|&c| tree.nodes[c].is_literal());
        /* a hole a template call filled kept what it held, and asks nothing */
        if q_id.is_some_and(|c| {
            tree.nodes[c]
                .bound_slot
                .as_deref()
                .is_some_and(|s| !s.is_empty())
        }) {
            continue;
        }
        let q = q_id.map(|c| esc(tree.nodes[c].v.as_deref().unwrap_or("")));
        let name = name.unwrap_or_default();
        g(Diag::new(
            "ask",
            "casa vazia",
            format!(
                "{name}{}",
                q.clone().unwrap_or_else(|| "sem resposta".into())
            ),
            "PlaceholderPending",
        )
        .en(
            "empty field",
            format!("{name}{}", q.unwrap_or_else(|| "no answer".into())),
        )
        .at(tree.source_at(id)));
    }

    /* deep nesting in a long block */
    for sg in 0..tree.segments.len() {
        let mut deepest: Option<Id> = None;
        for id in tree.walk(&tree.segments[sg].children) {
            let Some(d) = tree.nodes[id].depth else {
                continue;
            };
            if deepest.is_none_or(|x| d > tree.nodes[x].depth.unwrap_or(0)) {
                deepest = Some(id);
            }
        }
        let Some(dn) = deepest else { continue };
        let depth = tree.nodes[dn].depth.unwrap_or(0);
        if depth < LIMITS.nesting {
            continue;
        }
        let (mut chain, mut p) = (Vec::new(), Some(dn));
        while let Some(pid) = p {
            if chain.len() >= 4 {
                break;
            }
            let c = &tree.nodes[pid].canonical;
            chain.insert(
                0,
                c.clone()
                    .filter(|c| !c.is_empty())
                    .unwrap_or_else(|| "?".into())
                    .to_lowercase(),
            );
            p = tree.nodes[pid].parent;
        }
        let path = chain
            .iter()
            .map(|x| format!("<code>[{}</code>", esc(x)))
            .collect::<Vec<_>>()
            .join(" › ");
        let levels = depth + 1;
        g(Diag::new("note", "muito fundo",
                    format!("{levels} níveis de aninhamento (…{path}). Cada <code>[</code> sem <code>]</code> entra dentro do anterior — \
                             se a intenção era sequência e não escopo, feche com <code>]</code> ou separe com <code>,</code>."), "DeepNesting")
            .en("very deep", format!("{levels} levels of nesting (…{path}). Every <code>[</code> without <code>]</code> goes inside the \
                                      previous one — if you meant a sequence and not a scope, close it with <code>]</code> or separate \
                                      with <code>,</code>."))
            .at(tree.source_at(dn)));
    }

    /* a SECTION, a BLOCK or a PT is named by a literal first */
    for id in tree
        .segments
        .iter()
        .flat_map(|sg| tree.walk(&sg.children))
        .collect::<Vec<_>>()
    {
        let nd = n(&tree, id);
        if !has_num(NAMED_STRUCT, &js_str(&nd.canonical)) || pins::is_nameless(&tree, id) {
            continue;
        }
        let first = nd.children.iter().map(|&c| &tree.nodes[c]).find(|c| {
            c.is_literal()
                || c.is_canonical()
                || c.logic.is_some()
                || c.is_template()
                || (c.text == Some(true) && c.v.as_deref().is_some_and(|v| !v.is_empty()))
        });
        if first.is_none_or(|f| !f.is_literal()) {
            let c = esc(&lower(&nd.canonical));
            g(Diag::new("fix", "sem nome",
                        format!("<code>[{c}</code> exige um nome literal como primeiro slot. Ex.: <code>[{c}'nome',…</code>."), "MissingStructName")
                .en("no name", format!("<code>[{c}</code> needs a literal name as its first slot. E.g. <code>[{c}'name',…</code>."))
                .at(tree.source_at(id)));
        }
    }

    /* a part outside a block */
    for id in tree
        .segments
        .iter()
        .flat_map(|sg| tree.walk(&sg.children))
        .collect::<Vec<_>>()
    {
        if !part_outside_block(&tree, id) {
            continue;
        }
        g(Diag::new("ask", "parte solta",
                    "<code>[pt</code> fatia um bloco, e nenhum <code>[block</code> a contém: <strong>the block it slices</strong>?".to_string(),
                    "PartOutsideBlock")
            .en("loose part", "<code>[pt</code> slices a block, and no <code>[block</code> holds it: <strong>the block it slices</strong>?".to_string())
            .at(tree.source_at(id)));
    }

    /* valency */
    if o.valency {
        for id in tree
            .segments
            .iter()
            .flat_map(|sg| tree.walk(&sg.children))
            .collect::<Vec<_>>()
        {
            let nd = n(&tree, id);
            if !nd.is_canonical() || nd.chain_element == Some(true) || nd.slot_name == Some(true) {
                continue;
            }
            let canonical = nd.canonical.clone().unwrap_or_default();
            let tier = nd.tier.as_deref().unwrap_or("");
            if canonical == "PH"
                || tier == "unknown"
                || tier == "empty"
                || pins::is_limit(&tree, id)
            {
                continue;
            }
            let c = esc(&canonical.to_lowercase());
            let got = tree.value_children(id).len();
            /* strict positional arity comes before the frame */
            if let Some(slots) = slots_of(&canonical) {
                let (len, named): (Option<usize>, &[&str]) = match slots {
                    Slots::Own(s) => (Some(s.len()), s),
                    Slots::Unnamed(l) => (l, &[]),
                };
                for k in got..len.unwrap_or(0) {
                    let slot = esc(named.get(k).copied().unwrap_or(""));
                    let l = len.unwrap_or(0);
                    g(Diag::new("ask", "falta operando",
                                format!("<code>[{c}</code> exige {l} termos, recebeu {got}. Falta <strong>{slot}</strong>."), "MissingOperand")
                        .en("operand missing", format!("<code>[{c}</code> takes {l} terms, got {got}. Missing <strong>{slot}</strong>."))
                        .at(tree.source_at(id)));
                }
                continue;
            }
            let Some(frame) = get(FRAMES, &canonical) else {
                if let Some(deep) = deep_inference(&tree, id, ctx) {
                    let pt = get(&derived().ptbr, &canonical)
                        .filter(|p| !p.is_empty())
                        .map_or(String::new(), |p| format!(" ({p})"));
                    let en = get(INSTR, &canonical)
                        .filter(|p| !p.is_empty())
                        .map_or(String::new(), |p| format!(" ({p})"));
                    let deep = number(deep);
                    g(Diag::new("ask", "inferência profunda",
                                format!("<code>[{c}</code>{pt} expande {deep} níveis: <strong>the subject</strong>?"), "DeepInference")
                        .en("deep inference", format!("<code>[{c}</code>{en} expands {deep} levels: <strong>the subject</strong>?"))
                        .at(tree.source_at(id)));
                }
                continue;
            };
            let want = frame.first().copied().unwrap_or("");
            if got == 0 {
                let pt = get(&derived().ptbr, &canonical)
                    .filter(|p| !p.is_empty())
                    .map_or(String::new(), |p| format!(" ({p})"));
                let en = get(INSTR, &canonical)
                    .filter(|p| !p.is_empty())
                    .map_or(String::new(), |p| format!(" ({p})"));
                let w = esc(&want.replacen('*', "", 1));
                g(Diag::new(
                    "ask",
                    "sem alvo",
                    format!("<code>[{c}</code>{pt}: <strong>{w}</strong>?"),
                    "UnfilledSlot",
                )
                .en(
                    "no target",
                    format!("<code>[{c}</code>{en}: <strong>{w}</strong>?"),
                )
                .at(tree.source_at(id)));
            } else if want.ends_with('*') && got == 1 {
                g(Diag::new(
                    "note",
                    "lista de um",
                    format!(
                        "<code>[{c}</code> aceita n itens, recebeu 1. Liste com <code>,</code>."
                    ),
                    "SingletonList",
                )
                .en(
                    "list of one",
                    format!(
                        "<code>[{c}</code> takes n items, got 1. List them with <code>,</code>."
                    ),
                )
                .at(tree.source_at(id)));
            }
        }
    }

    /* composition species: annotation only */
    if expansion_registry(ctx).is_some() {
        for id in tree
            .segments
            .iter()
            .flat_map(|sg| tree.walk(&sg.children))
            .collect::<Vec<_>>()
        {
            let Some(canonical) = tree.nodes[id].canonical.clone().filter(|c| !c.is_empty()) else {
                continue;
            };
            let Some(e) = entry_of(&canonical, ctx) else {
                continue;
            };
            let nd = &mut tree.nodes[id];
            nd.species = e.get("species").and_then(Json::str).map(str::to_string);
            nd.composition_depth = Some(e.get("depth").and_then(Json::num));
        }
    }

    check_rules(&tree, ctx, &mut g)?;
    check_template_constraints(&tree, ctx, &mut g)?;
    let bound = collect_bindings(&mut tree, &mut g);
    check_references(&tree, &bound, &mut g);
    pins::check_pins(&tree, &mut g);

    /* templates: a definition with no body, an invocation of nothing known */
    let mut defined: Vec<String> = Vec::new();
    let mut invoked: Vec<(String, Id)> = Vec::new();
    for id in tree
        .segments
        .iter()
        .flat_map(|sg| tree.walk(&sg.children))
        .collect::<Vec<_>>()
    {
        let nd = &tree.nodes[id];
        let Some(name) = nd.template.clone().filter(|t| !t.is_empty()) else {
            continue;
        };
        if nd.is_def == Some(true) {
            defined.push(name.to_lowercase());
            if nd.children.is_empty() {
                let t = esc(&name);
                g(Diag::new(
                    "fix",
                    "tpl vazio",
                    format!("<code>[--{t}=</code> sem corpo."),
                    "EmptyTemplateDefinition",
                )
                .en("empty tpl", format!("<code>[--{t}=</code> has no body."))
                .at(tree.source_at(id)));
            }
        } else {
            invoked.push((name, id));
        }
    }
    /* the registry of a body holds what the calling source defined */
    let known = |k: &str| {
        o.inherited.iter().any(|d| d.key == k)
            || match ctx.templates.get(k) {
                Some(v) => v.truthy(),
                None => inherited(k),
            }
    };
    for (name, id) in invoked {
        let low = name.to_lowercase();
        if defined.contains(&low) || inherited(&low) || known(&low) || known(&name) {
            continue;
        }
        let t = esc(&name);
        g(Diag::new("note", "tpl indefinido",
                    format!("<code>[--{t}</code> não definido aqui. TPL não persiste entre sessões. Redefina: <code>[--{t}=…</code>."), "UndefinedTemplate")
            .en("tpl undefined", format!("<code>[--{t}</code> is not defined here. TPL does not persist between sessions. \
                                          Redefine it: <code>[--{t}=…</code>."))
            .at(tree.source_at(id)));
    }

    let rank = |s: &str| {
        ["fix", "ask", "note"]
            .iter()
            .position(|r| *r == s)
            .unwrap_or(3)
    };
    diags.sort_by_key(|d| rank(&d.sev));
    let gaps = diags
        .into_iter()
        .map(|d| {
            let (lab, msg) = match (o.en, d.en_lab, d.en_msg) {
                (true, Some(l), Some(m)) => (
                    if l.is_empty() { d.lab } else { l },
                    if m.is_empty() { d.msg } else { m },
                ),
                (true, Some(l), None) => (if l.is_empty() { d.lab } else { l }, d.msg),
                (true, None, Some(m)) => (d.lab, if m.is_empty() { d.msg } else { m }),
                _ => (d.lab, d.msg),
            };
            Gap {
                plain: strip_tags(&msg),
                sev: d.sev,
                lab,
                msg,
                code: if d.code.is_empty() {
                    "Note".into()
                } else {
                    d.code
                },
                at: d.at,
                code_first: d.code_first,
            }
        })
        .collect();
    Ok(Parse { tree, gaps, tokens })
}
